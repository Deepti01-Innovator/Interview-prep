import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { QUESTIONS } from '@/lib/content';

// mode: "set" (a list for a role), "surprise" (one curveball), "similar" (a variant of a question)
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const role = clip(b.role, 300) || 'a senior finance role';
  const shape = '{"q":"the question","c":"Behavioral|Technical|Case|Leadership|Ask them","t":"short topic","g":"one sentence: what a strong answer covers"}';

  try {
    if (b.mode === 'similar') {
      const v = await askJSON(`You are an interviewer for ${role}. The candidate just practiced: "${clip(b.base, 600)}".
Write ONE new question that tests the same skill from a different angle, phrased the way a different interviewer would, so a memorized answer won't fit. Make it specific to the role.
JSON shape: ${shape}`, { maxTokens: 400 });
      return NextResponse.json({ question: v });
    }
    if (b.mode === 'surprise') {
      const seen = [...QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 5).map((q) => q.q);
      const v = await askJSON(`You are a sharp interviewer for ${role}. Ask ONE surprise question the candidate probably hasn't prepared for: a realistic curveball, a probing follow-up, or a role-specific scenario. Not a cliche.
Don't repeat these: ${JSON.stringify(seen)}
JSON shape: ${shape}`, { maxTokens: 400 });
      return NextResponse.json({ question: v });
    }
    const n = Math.min(12, Math.max(3, Number(b.count) || 8));
    const v = await askJSON(`You are an expert interview coach. Write ${n} realistic interview questions for ${role}.
Round: ${clip(b.round, 60)}. Type: ${clip(b.type, 60)}.
${b.jd ? 'Job description and notes:\n' + clip(b.jd, 12000) : ''}
Make them specific to the company and role. If the type is "Questions to ask them", write smart questions for the candidate to ask instead.
JSON shape: {"questions":[{"category":"...","question":"...","why":"what the interviewer is testing","tip":"how to answer well"}]}`);
    return NextResponse.json(v);
  } catch (e) {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
