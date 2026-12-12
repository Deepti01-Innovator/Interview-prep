import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';
import { saveQuestions } from '@/lib/qbank';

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
JSON shape: {"overall":0-100,"summary":"two sentences","scores":{"structure":0-10,"content":0-10,"clarity":0-10,"impact":0-10,"delivery":0-10},${images.length ? '"presence":"two sentences",' : ''}"strengths":["3 specific points"],"improvements":["3-4 actionable fixes"],${isLive ? '"stronger":"outline of a stronger answer in 4-6 short lines"' : '"questions":[{"question":"the interviewer\'s question as asked","generic":"the same question rewritten generically, with no names, numbers or confidential details","category":"Behavioral|Technical|Case|Leadership","score":0-100,"feedback":"...","better":"how they could have answered it better: a short model answer outline using their real experience","answer_excerpt":"the candidate\'s answer condensed to 80-150 words, first person, with names of people and companies removed"}]'}}
${isLive ? '' : 'List every distinct question the interviewer asked, in order.'}`, { images, maxTokens: isLive ? 3000 : 6000 });

    const score = Math.max(0, Math.min(100, Math.round(Number(f.overall) || 0)));
    const { data: row } = await supabaseAdmin().from('practice_sessions').insert({
      user_id: user.id,
      job_id: b.jobId || null,
      question: clip(b.question, 600) || (isLive ? 'Practice answer' : 'Interview recording review'),
      round: isLive ? 'Round 1' : 'Full interview',
      score, feedback: f, metrics,
      transcript, company: clip(b.company, 120) || null,
    }).select().single();

    // Real interviews grow the company bank: the interviewer's questions, anonymized.
    let shared = 0;
    const company = clip(b.company, 120).trim();
    const qs = Array.isArray(f.questions) ? f.questions : [];
    if (!isLive && company && b.consent && b.shareQuestions !== false && qs.length) {
      shared = await saveQuestions(company, clip(b.roleTitle, 160), g.member.profile?.function_group || null,
        qs.map((q: any) => ({ question: String(q.generic || q.question || ''), category: q.category, level: 'role', source: 'interview' as const })));
    }
    // Opt-in: strong real answers become anonymized examples for members in the same domain.
    if (!isLive && b.consent && b.shareAnswers && qs.length) {
      const strong = qs.filter((q: any) => Number(q.score) >= 80 && q.answer_excerpt);
      if (strong.length) await supabaseAdmin().from('answer_examples').insert(strong.slice(0, 6).map((q: any) => ({
        user_id: user.id, company, role: clip(b.roleTitle, 160), function_group: g.member.profile?.function_group || null,
        question: clip(q.generic || q.question, 600), answer: clip(q.answer_excerpt, 2500), score: Math.round(Number(q.score)),
      })));
    }
    return NextResponse.json({ feedback: f, metrics, session: row, shared });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
