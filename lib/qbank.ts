import Anthropic from '@anthropic-ai/sdk';
import { supabaseAdmin } from './supabase/server';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export const companyKey = (s: string) => s.toLowerCase().replace(/\b(inc|llc|ltd|corp|corporation|co)\b\.?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const questionKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);

export type BankRow = { question: string; category?: string; level?: string; source: 'web' | 'interview' | 'ai'; source_url?: string };

/** Adds questions to a company's bank, counting repeats instead of duplicating them. */
export async function saveQuestions(company: string, role: string, group: string | null, rows: BankRow[]) {
  const admin = supabaseAdmin();
  const ck = companyKey(company);
  let n = 0;
  for (const r of rows.slice(0, 40)) {
    const q = String(r.question || '').trim();
    if (q.split(/\s+/).length < 5 || q.length > 600) continue;
    const url = typeof r.source_url === 'string' && r.source_url.startsWith('https://') ? r.source_url.slice(0, 500) : '';
    const { error } = await admin.rpc('upsert_company_question', {
      p_company: company.trim().slice(0, 120), p_company_key: ck, p_role: role.slice(0, 160), p_level: (r.level || 'role').slice(0, 40),
      p_group: group, p_question: q, p_question_key: questionKey(q), p_category: (r.category || 'Behavioral').slice(0, 40),
      p_source: r.source, p_source_url: url,
    });
    if (!error) n++;
  }
  return n;
}

/**
 * Searches the web for interview questions reported for this role (and one level up) at this company,
 * and adds them to the company bank with their source links. Skips if researched in the last 7 days.
 */
export async function researchCompany(company: string, role: string, group: string | null, force = false) {
  const admin = supabaseAdmin();
  const ck = companyKey(company), rk = questionKey(role);
  if (!force) {
    const { data: run } = await admin.from('research_runs').select('ran_at').eq('company_key', ck).eq('role_key', rk).maybeSingle();
    if (run && Date.now() - new Date(run.ran_at).getTime() < 7 * 864e5) return { skipped: true, added: 0 };
  }

  const prompt = `Search the web for interview questions that candidates have reported being asked at ${company} for the role "${role}", and for the role one level above it (for example Financial Analyst -> Finance Manager). Look at interview-experience sites, forums, blogs and articles.
Only include questions that a source actually reports for ${company} or this role family. Rewrite each as a clean, generic question without names or confidential details.
When you are done searching, reply with ONLY a JSON object:
{"questions":[{"question":"...","category":"Behavioral|Technical|Case|Leadership","level":"role|one level up","source_url":"https://... the page that reported it"}]}
Return up to 25 questions.`;

  const messages: any[] = [{ role: 'user', content: prompt }];
  let text = '';
  for (let turn = 0; turn < 4; turn++) {
    const res: any = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      messages,
      tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6 }] as any,
    });
    text = res.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
    if (res.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: res.content }); // long search: let Claude continue
  }
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  let rows: BankRow[] = [];
  try { rows = JSON.parse(text.slice(s, e + 1)).questions.map((q: any) => ({ ...q, source: 'web' })); } catch { rows = []; }
  const added = await saveQuestions(company, role, group, rows);
  await admin.from('research_runs').upsert({ company_key: ck, role_key: rk, ran_at: new Date().toISOString(), found: added });
  return { skipped: false, added };
}
