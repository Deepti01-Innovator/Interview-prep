import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';

// AI mock interview: set up interviewers, decide follow-ups, and score the whole interview.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const co = clip(b.company, 120) || 'the company', role = clip(b.role, 160) || 'the role', type = clip(b.type, 60);
  try {
    if (b.action === 'setup') {
      const n = Math.min(10, Math.max(3, Number(b.count) || 6));
      const v = await askJSON(`Set up a realistic mock interview. Company: ${co}. Role: ${role}. Round: ${type}.
Create ${/panel/i.test(type) ? '3 interviewers with different roles (hiring manager, a peer, a cross-functional partner)' : '1 interviewer who would run this round'}, each with a made-up name and a job title at ${co}.
Plan ${n} questions in the order a real interviewer would ask them${b.up ? ', including 1-2 that test readiness for one level above the role' : ''}.${/case|exercise/i.test(type) ? ' The first question presents a full case or live exercise with any data needed.' : ''}
JSON shape: {"panel":[{"name":"...","title":"..."}],"opening":"1-2 sentence opening","questions":[{"text":"...","who":0}]}`, { maxTokens: 2000 });
      return NextResponse.json(v);
    }
    if (b.action === 'followup') {
      const v = await askJSON(`You are ${clip(b.interviewer, 160)} at ${co}, interviewing a candidate for ${role} (${type}).
You asked: "${clip(b.question, 800)}"
They answered: "${clip(b.answer, 3000)}"
Would a real interviewer ask one short follow-up to probe something vague or missing (numbers, their personal role, a tradeoff, the result)? Only if it adds real value.
JSON shape: {"followup":"question or empty string","ack":"brief acknowledgement, 3-8 words"}`, { maxTokens: 300 });
      return NextResponse.json(v);
    }
    if (b.action === 'score') {
      const qa: { q: string; a: string; follow?: boolean }[] = (b.qa || []).slice(0, 20);
      const f: any = await askJSON(`You are a demanding but kind interview coach. Score this mock ${type} for ${role} at ${co}.
${qa.map((x, i) => `Q${i + 1}${x.follow ? ' (follow-up)' : ''}: ${clip(x.q, 800)}\nA: ${clip(x.a, 3000)}`).join('\n\n')}
JSON shape: {"overall":0-100,"summary":"two sentences","verdict":"Would likely pass|Borderline|Would likely not pass","scores":{"structure":0-10,"content":0-10,"clarity":0-10,"impact":0-10,"delivery":0-10},"strengths":["3"],"improvements":["3-4"],"questions":[{"question":"...","score":0-100,"feedback":"...","better":"short model answer outline"}]}`, { maxTokens: 5000 });
      const { data: row } = await supabaseAdmin().from('practice_sessions').insert({
        user_id: g.member.user.id, job_id: b.jobId || null, kind: 'mock',
        question: `Mock ${type}: ${role} at ${co}`, round: /recruit/i.test(type) ? 'Round 1' : 'Full interview',
        score: Math.max(0, Math.min(100, Math.round(Number(f.overall) || 0))), feedback: f,
        transcript: qa.map((x) => `Q: ${x.q}\nA: ${x.a}`).join('\n\n'), company: co,
        recording_path: typeof b.recordingPath === 'string' && b.recordingPath.startsWith(g.member.user.id + '/') ? b.recordingPath : null,
      }).select().single();
      return NextResponse.json({ feedback: f, session: row });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
