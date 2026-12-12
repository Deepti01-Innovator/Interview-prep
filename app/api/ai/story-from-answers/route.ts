import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { DIMS } from '@/lib/scoring';

// Drafts master stories from what the member actually said in their recorded interviews and practice.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb } = g.member;
  const b = await req.json().catch(() => ({}));
  const { data } = await sb.from('practice_sessions').select('question,transcript,company,score').not('transcript', 'is', null).order('created_at', { ascending: false }).limit(10);
  const src = (data || []).filter((d: any) => d.transcript?.trim());
  if (!src.length) return NextResponse.json({ error: 'Practice an answer or upload an interview first; stories are drafted from what you said.' }, { status: 400 });
  const material = src.map((d: any, i: number) => `--- Session ${i + 1} (${d.company || 'no company'}; question: ${d.question}) ---\n${clip(d.transcript, 4000)}`).join('\n\n');
  try {
    const v = await askJSON(`You are a behavioral-interview coach. Below are transcripts of a candidate's real interviews and practice answers.
Find the strongest real experiences they described and turn up to 3 of them into master stories, written in first person, 200-350 words each.
Use ONLY facts, numbers and events the candidate actually said. Where a detail is missing, write [add: what's needed] instead of inventing it.
Cover these dimensions where the material allows: ${DIMS.map((d) => d.name).join(', ')}. Make Current State, Stakeholder Management, Prioritization & Tradeoffs, Conflict and Reflection explicit, because a final story needs them.
${b.focus ? `Prefer experiences about: ${clip(b.focus, 200)}` : ''}
Transcripts:
${material}
JSON shape: {"stories":[{"title":"...","story":"...","based_on":"which session(s) and what was said","missing":["details to add before scoring"],"answers":["3 interview questions this story can answer"]}]}`, { maxTokens: 5000 });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
