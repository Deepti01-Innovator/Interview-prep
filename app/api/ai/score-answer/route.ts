import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';

const FILLERS = ['um', 'uh', 'like', 'you know', 'basically', 'actually', 'sort of', 'kind of', 'i mean'];

// Scores one practice answer or a whole interview transcript, and saves the session.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { user } = g.member;
  const b = await req.json();
  const transcript = clip(b.transcript, 40000).trim();
  if (transcript.split(/\s+/).length < 20) return NextResponse.json({ error: 'Transcript is too short' }, { status: 400 });

  const isLive = b.mode !== 'recording';
  const secs = Math.max(0, Number(b.seconds) || 0);
  const words = transcript.split(/\s+/).filter(Boolean).length;
  const lo = ' ' + transcript.toLowerCase().replace(/[^a-z' ]/g, ' ') + ' ';
  const fill = FILLERS.reduce((a, f) => a + (lo.split(' ' + f + ' ').length - 1), 0);
  const metrics = { words, secs: Math.round(secs), wpm: secs > 20 ? Math.round(words / (secs / 60)) : 0, fill };
  const images = Array.isArray(b.frames)
    ? b.frames.filter((f: string) => typeof f === 'string' && f.startsWith('data:image/jpeg;base64,')).slice(0, 5)
        .map((f: string) => ({ media_type: 'image/jpeg' as const, data: f.split(',')[1] }))
    : [];

  try {
    const f: any = await askJSON(`You are a demanding but kind interview coach.
${isLive ? `The candidate practiced one answer.\nQuestion: ${clip(b.question, 600) || '(infer it)'}` : 'This is the transcript of an interview. Identify the main questions and the candidate\'s answers.'}
Role: ${clip(b.role, 300)}.
Measured: ${words} words${metrics.wpm ? `, ${metrics.wpm} words per minute` : ''}, ${fill} filler words.
${images.length ? `${images.length} video frames are attached in time order. Judge camera presence only from them: framing, eye line, lighting, background, posture. Never comment on appearance, age, gender or ethnicity.` : ''}
Transcript:
"""${transcript}"""
Score fairly against what a hiring manager for this role expects.
JSON shape: {"overall":0-100,"summary":"two sentences","scores":{"structure":0-10,"content":0-10,"clarity":0-10,"impact":0-10,"delivery":0-10},${images.length ? '"presence":"two sentences",' : ''}"strengths":["3 specific points"],"improvements":["3-4 actionable fixes"],${isLive ? '"stronger":"outline of a stronger answer in 4-6 short lines"' : '"questions":[{"question":"...","score":0-100,"feedback":"..."}]'}}`, { images });

    const score = Math.max(0, Math.min(100, Math.round(Number(f.overall) || 0)));
    const { data: row } = await supabaseAdmin().from('practice_sessions').insert({
      user_id: user.id,
      job_id: b.jobId || null,
      question: clip(b.question, 600) || (isLive ? 'Practice answer' : 'Interview recording review'),
      round: isLive ? 'Round 1' : 'Full interview',
      score, feedback: f, metrics,
    }).select().single();
    return NextResponse.json({ feedback: f, metrics, session: row });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
