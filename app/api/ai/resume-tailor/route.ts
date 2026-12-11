import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const resume = clip(b.resume, 15000).trim();
  if (resume.split(/\s+/).length < 60) return NextResponse.json({ error: 'Paste your full resume first' }, { status: 400 });
  try {
    const v = await askJSON(`You are an expert resume writer and recruiter. Tailor this resume for ${clip(b.role, 300)}.
${b.jd ? 'Job description:\n' + clip(b.jd, 10000) : ''}
Resume:
"""${resume}"""
Never invent experience, employers, numbers or credentials. Only reword, reorder and emphasize; where a number would help but is missing, write [add number]. Rewrite the 5-7 bullets that matter most.
JSON shape: {"match":0-100,"verdict":"one sentence","summary":"2-3 sentence tailored summary","bullets":[{"before":"...","after":"..."}],"missing_keywords":["..."],"tips":["3 improvements"]}`);
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
