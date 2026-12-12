import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

// Tailors a resume to a job, using what the member actually said in real interviews and final stories as evidence.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb } = g.member;
  const b = await req.json();
  const resume = clip(b.resume, 15000).trim();
  if (resume.split(/\s+/).length < 60) return NextResponse.json({ error: 'Paste your full resume first' }, { status: 400 });

  const [{ data: sessions }, { data: stories }] = await Promise.all([
    sb.from('practice_sessions').select('question,transcript').not('transcript', 'is', null).order('created_at', { ascending: false }).limit(8),
    sb.from('stories').select('title,body').eq('is_final', true).limit(7),
  ]);
  const evidence = [
    ...(sessions || []).map((s: any) => `Interview answer (${clip(s.question, 120)}): ${clip(s.transcript, 1500)}`),
    ...(stories || []).map((s: any) => `Master story "${s.title}": ${clip(s.body, 1500)}`),
  ].join('\n\n');

  try {
    const v = await askJSON(`You are an expert resume writer and recruiter. Tailor this resume for ${clip(b.role, 300)}.
${b.jd ? 'Job description:\n' + clip(b.jd, 10000) : ''}
${evidence ? `What the candidate has said in their own real interviews and master stories. Use it to strengthen bullets with the real numbers and outcomes they stated:\n<evidence>\n${clip(evidence, 14000)}\n</evidence>` : ''}
Resume:
<resume>
${resume}
</resume>
Never invent experience, employers, numbers or credentials. Only reword, reorder and emphasize, using the resume and the evidence; where a number would help but is missing, write [add number]. Rewrite the 5-7 bullets that matter most.
JSON shape: {"match":0-100,"verdict":"one sentence","summary":"2-3 sentence tailored summary","bullets":[{"before":"...","after":"..."}],"missing_keywords":["..."],"tips":["3 improvements"],"from_interviews":["facts taken from their interviews or stories, each saying where it came from"],"company_insight":"what this company values right now and how the resume should reflect it","variants":[{"name":"Impact-led","summary":"..."},{"name":"Leadership-led","summary":"..."},{"name":"Domain-depth","summary":"..."}],"suggestions":["4 ways to make it more real and specific for this company"]}`, { maxTokens: 4000 });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
