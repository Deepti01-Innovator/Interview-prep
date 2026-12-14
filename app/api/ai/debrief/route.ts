import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember } from '@/lib/ai';

// Explains why a round passed or failed and what to change next time. Saves the debrief on the round.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb } = g.member;
  const { roundId } = await req.json();
  const { data: r } = await sb.from('interview_rounds').select('*').eq('id', roundId).single();
  if (!r) return NextResponse.json({ error: 'Round not found' }, { status: 404 });
  const [{ data: job }, { data: earlier }, { data: prac }] = await Promise.all([
    sb.from('jobs').select('title,company').eq('id', r.job_id).single(),
    sb.from('interview_rounds').select('stage,outcome,notes').eq('job_id', r.job_id).lt('round_date', r.round_date).order('round_date'),
    sb.from('practice_sessions').select('question,score,feedback').eq('job_id', r.job_id).order('created_at', { ascending: false }).limit(4),
  ]);
  const tone = r.outcome === 'Failed' ? 'Explain the most likely reasons it failed, honestly but kindly.' : r.outcome === 'Passed' ? 'Explain what most likely worked, so they repeat it.' : 'Assess how it likely went.';
  try {
    const d = await askJSON(`You are an experienced interview coach. Debrief this interview round.
Role: ${job?.title} at ${job?.company}. Round: ${r.name || r.stage}${r.interviewer ? ` with ${r.interviewer}` : ''}. Outcome: ${r.outcome}.
Candidate's notes: ${r.notes || '(none)'}
Earlier rounds: ${JSON.stringify((earlier || []).map((x: any) => ({ ...x, notes: String(x.notes).slice(0, 400) })))}
Practice results for this job: ${JSON.stringify((prac || []).map((p: any) => ({ question: p.question, score: p.score, summary: p.feedback?.summary, improvements: p.feedback?.improvements })))}
${tone} Be specific to the notes; if they are thin, say what to capture next time.
JSON shape: {"why":["3 likely reasons"],"do_next":["3-4 specific changes"],"next_focus":"what the next round will test and how to prepare","prepare":["4 questions to prepare"],"email":"short ${r.outcome === 'Failed' ? 'note asking for feedback and keeping the door open' : 'thank-you note'}"}`);
    await sb.from('interview_rounds').update({ debrief: d }).eq('id', r.id);
    return NextResponse.json(d);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
