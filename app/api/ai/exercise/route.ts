import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';

// Coding, SQL and case exercises: generate one for a role, or review a submission like an interviewer.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const mode = ['js', 'sql', 'case'].includes(b.mode) ? b.mode : 'case';
  const role = clip(b.role, 200) || 'the target role';
  try {
    if (b.action === 'generate') {
      const diff = clip(b.difficulty, 20) || 'Medium';
      const v = await askJSON(mode === 'js'
        ? `Write a ${diff} coding interview problem in JavaScript, the kind asked for ${role}. JSON shape: {"title":"...","prompt":"...","fn":"functionName","starter":"function functionName(args) {\\n  // your code\\n}\\n","tests":[{"args":[...],"expect":...}]} with 4 correct tests. Double-check every expected value.`
        : mode === 'sql'
          ? `Write a ${diff} SQL interview problem for ${role}, with the table schema in the prompt. JSON shape: {"title":"...","prompt":"..."}`
          : `Write a ${diff} live case or modeling exercise for ${role}, as a real interviewer would give it, with all numbers needed. JSON shape: {"title":"...","prompt":"...","evaluation":["4 things scored"]}`);
      return NextResponse.json(v);
    }
    const v: any = await askJSON(`You are a senior interviewer reviewing a ${mode === 'js' ? 'JavaScript coding' : mode === 'sql' ? 'SQL' : 'case / modeling'} exercise. Time used: ${Number(b.minutesUsed) || '?'} of ${Number(b.minutes) || '?'} minutes.
Problem: ${clip(b.title, 200)}\n${clip(b.prompt, 6000)}
${b.tests ? `Test results: ${clip(b.tests, 200)}` : ''}
<answer>
${clip(b.answer, 12000)}
</answer>
JSON shape: {"score":0-100,"verdict":"Strong hire|Hire|Borderline|No hire","correct":"...","complexity":"...","strengths":["2-3"],"improvements":["3"],"interviewer_view":"2 sentences","better":"better solution or model answer outline","followups":["2 follow-up questions"]}`, { maxTokens: 4000 });
    await supabaseAdmin().from('practice_sessions').insert({
      user_id: g.member.user.id, kind: 'exercise', question: `${mode === 'js' ? 'Coding' : mode === 'sql' ? 'SQL' : 'Case'}: ${clip(b.title, 200)}`,
      round: 'Full interview', score: Math.max(0, Math.min(100, Math.round(Number(v.score) || 0))),
      feedback: { overall: v.score, summary: v.interviewer_view, strengths: v.strengths, improvements: v.improvements, stronger: v.better },
      transcript: clip(b.answer, 8000),
    });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
