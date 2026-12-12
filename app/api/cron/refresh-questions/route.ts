import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { researchCompany, companyKey } from '@/lib/qbank';

export const maxDuration = 300;

// Runs weekly (see vercel.json). Researches the companies members are actively applying to,
// so the bank keeps growing without anyone pressing a button.
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const admin = supabaseAdmin();
  const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const { data: jobs } = await admin.from('jobs').select('company,title,user_id,status,applied_on')
    .in('status', ['Applied', 'Interviewing']).gte('applied_on', since).limit(2000);

  // Most-wanted company + role pairs first
  const tally = new Map<string, { company: string; role: string; n: number; user: string }>();
  for (const j of jobs || []) {
    const k = companyKey(j.company) + '|' + j.title.toLowerCase().trim();
    const t = tally.get(k) || { company: j.company, role: j.title, n: 0, user: j.user_id };
    t.n++; tally.set(k, t);
  }
  const top = [...tally.values()].sort((a, b) => b.n - a.n).slice(0, Number(process.env.CRON_RESEARCH_LIMIT || 10));
  const out: any[] = [];
  for (const t of top) {
    const { data: p } = await admin.from('profiles').select('function_group').eq('id', t.user).maybeSingle();
    try { out.push({ ...t, ...(await researchCompany(t.company, t.role, p?.function_group || null)) }); }
    catch { out.push({ ...t, error: true }); }
  }
  return NextResponse.json({ researched: out.length, results: out.map(({ user, ...r }) => r) });
}
