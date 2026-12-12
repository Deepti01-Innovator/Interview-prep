import { askJSON, clip } from './ai';
import { supabaseAdmin } from './supabase/server';

export type QA = { q: string; a: string; follow?: boolean };

/** Scores a mock interview and saves it to the member's practice history. Shared by voice and video interviews. */
export async function scoreInterview(userId: string, o: { type: string; company: string; role: string; qa: QA[]; jobId?: string | null; kind?: string; recordingPath?: string | null }) {
  const qa = o.qa.slice(0, 30);
  const f: any = await askJSON(`You are a demanding but kind interview coach. Score this mock ${o.type} for ${o.role} at ${o.company}.
${qa.map((x, i) => `Q${i + 1}${x.follow ? ' (follow-up)' : ''}: ${clip(x.q, 800)}\nA: ${clip(x.a, 3000)}`).join('\n\n')}
JSON shape: {"overall":0-100,"summary":"two sentences","verdict":"Would likely pass|Borderline|Would likely not pass","scores":{"structure":0-10,"content":0-10,"clarity":0-10,"impact":0-10,"delivery":0-10},"strengths":["3"],"improvements":["3-4"],"questions":[{"question":"...","score":0-100,"feedback":"...","better":"short model answer outline"}]}`, { maxTokens: 5000 });
  const { data: row } = await supabaseAdmin().from('practice_sessions').insert({
    user_id: userId, job_id: o.jobId || null, kind: o.kind || 'mock',
    question: `Mock ${o.type}: ${o.role} at ${o.company}`, round: /recruit/i.test(o.type) ? 'Round 1' : 'Full interview',
    score: Math.max(0, Math.min(100, Math.round(Number(f.overall) || 0))), feedback: f,
    transcript: qa.map((x) => `Q: ${x.q}\nA: ${x.a}`).join('\n\n'), company: o.company,
    recording_path: o.recordingPath || null,
  }).select().single();
  return { feedback: f, session: row };
}

/** Turns a video-avatar transcript (assistant = interviewer, user = candidate) into question/answer pairs.
 *  Each candidate turn answers the interviewer turn just before it; consecutive candidate turns are joined. */
export function transcriptToQA(turns: { role: string; content: string }[]): QA[] {
  const out: QA[] = [];
  let q = '';
  let qIndex = -1;
  for (const t of turns || []) {
    const text = String(t.content || '').trim();
    if (!text) continue;
    if (t.role === 'assistant') { q = text; qIndex = -1; continue; }
    if (t.role !== 'user' || !q) continue;
    if (qIndex >= 0) out[qIndex].a += ' ' + text;
    else { out.push({ q, a: text }); qIndex = out.length - 1; }
  }
  return out.filter((x) => x.a.split(/\s+/).length >= 3);
}
