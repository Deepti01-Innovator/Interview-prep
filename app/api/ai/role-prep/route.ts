import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { saveQuestions } from '@/lib/qbank';
import { loopFor, GENERIC_ROUNDS } from '@/lib/loops';


// Round-by-round prep for a company + role, always including questions one level above the role.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { profile } = g.member;
  const b = await req.json();
  const co = clip(b.company, 120).trim(), role = clip(b.role, 160).trim();
  if (!co || !role) return NextResponse.json({ error: 'Enter a company and a role' }, { status: 400 });
  const lp = loopFor(co);
  const technical = /engineer|developer|software|data scientist|sre|devops|\bml\b/i.test(role);
  try {
    const v: any = await askJSON(`You are an expert interview coach who knows how large companies hire${profile?.function_group ? ` in ${profile.function_group}` : ''}.
The candidate is interviewing for "${role}" at ${co}. Build a round-by-round prep plan, with questions for the role AND for exactly one level above it (for example Financial Analyst -> Finance Manager).
${lp ? `${co}'s interview process has these rounds, in order; use exactly these names: ${lp.rounds.map((r) => `${r[0]} (${r[1]}: ${r[2]})`).join('; ')}. ${lp.note}` : `Use the interview process ${co} typically runs for this kind of role, first screen to final round, naming rounds the way that company does (for example "Hiring manager screen", "Loop 2", "Superday", "Bar Raiser", "Panel"). 4 to 8 rounds. If the company is small or unknown, use: ${GENERIC_ROUNDS.join('; ')}.`}
${technical ? 'This is a technical role: the live exercise is a coding problem.' : 'For the live exercise, give a realistic case study or modeling exercise.'}
Use what is generally known about ${co}. Don't invent specific recent numbers or news.
JSON shape:
{"next_level":"title","company":{"business":"2 sentences","what_matters":["3"],"process":"1-2 sentences","culture":"1 sentence"},
"rounds":[{"round":"round name, in process order","who":"who runs it","purpose":"one sentence","questions":[{"q":"...","type":"Behavioral|Technical|Case|Leadership","level":"role|one level up","why":"..."}]}],
"exercise":{"title":"...","prompt":"full prompt with any data","deliverable":"...","time":"minutes","evaluation":["4"]},
"step_up":["4"],"stories":["3"],"ask_them":["3"]}
Give 5 questions per round, at least 2 one level up in the hiring manager and panel rounds.`, { maxTokens: 6000 });
    // Feed the company bank so it keeps growing
    await saveQuestions(co, role, profile?.function_group || null, (v.rounds || []).flatMap((r: any) => (r.questions || []).map((q: any) => ({ question: q.q, category: q.type, level: q.level, source: 'ai' as const }))));
    return NextResponse.json({ ...v, known: !!lp, note: lp?.note || '' });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
