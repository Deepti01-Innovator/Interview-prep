import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember } from '@/lib/ai';

// Looks across a member's recent practice sessions for recurring strengths and weaknesses.
export async function POST() {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb } = g.member;
  const { data } = await sb.from('practice_sessions').select('question,round,score,feedback,created_at').order('created_at', { ascending: false }).limit(15);
  if (!data || data.length < 2) return NextResponse.json({ error: 'Do at least two practice sessions first' }, { status: 400 });
  const rows = data.map((p: any) => ({ question: p.question, round: p.round, score: p.score, date: p.created_at.slice(0, 10), summary: p.feedback?.summary, improvements: p.feedback?.improvements }));
  try {
    const v = await askJSON(`You are an interview coach. Here are a candidate's practice sessions, newest first:
${JSON.stringify(rows)}
Find patterns: what keeps going well, what keeps going wrong, and whether scores trend up. Quote the data.
JSON shape: {"trend":"one sentence","strengths":["2-3"],"patterns":["3 recurring weaknesses with evidence"],"focus":"the single most important fix","drills":["3 practice questions targeting the weakest area"]}`);
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
