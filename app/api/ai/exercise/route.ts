import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';

// Coding, SQL and case exercises: generate one for a role, or review a submission like an interviewer.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const mode = ['js', 'py', 'sql', 'case'].includes(b.mode) ? b.mode : 'case';
  const role = clip(b.role, 200) || 'the target role';
  try {
    if (b.action === 'chat') {
      const chat = (Array.isArray(b.chat) ? b.chat : []).slice(-20).map((m: any) => `${m.who === 'You' ? 'Candidate' : 'Interviewer'}: ${clip(m.text, 600)}`).join('\n');
      const v: any = await askJSON(`You are the interviewer running a live ${mode === 'case' ? 'case / modeling' : mode === 'sql' ? 'SQL' : 'coding'} exercise. Stay in character.
Exercise: ${clip(b.title, 200)}\n${clip(b.prompt, 5000)}
${b.seed ? 'Tables:\n' + clip(b.seed, 2000) : ''}
Candidate's current work:\n${clip(b.answer, 4000)}
Conversation so far:\n${chat}
${b.hint ? 'The candidate asked for a hint. Give one small nudge toward the next step, not the solution.' : "Answer the candidate's latest question the way a real interviewer would: clarify requirements, confirm or set assumptions, give data if asked (realistic and consistent). Do not write the solution or code."}
JSON shape: {"reply":"1-3 sentences"}`, { maxTokens: 400 });
      return NextResponse.json(v);
    }
    if (b.action === 'generate') {
      const diff = clip(b.difficulty, 20) || 'Medium';
      // The page runs "solution" to compute expected answers, so generated tests are verified.
      const v = await askJSON(mode === 'js'
        ? `Write a ${diff} coding interview problem in JavaScript, the kind asked for ${role}. JSON shape: {"title":"...","prompt":"...","fn":"functionName","starter":"function functionName(args) {\\n  // your code\\n}\\n","solution":"a correct reference solution defining the same function","tests":[{"args":[...]}]} with 4 tests.`
        : mode === 'py'
          ? `Write a ${diff} coding interview problem in Python, the kind asked for ${role}. JSON shape: {"title":"...","prompt":"...","fn":"function_name","starter":"def function_name(args):\\n    # your code\\n    pass\\n","solution":"a correct reference solution defining the same function","tests":[{"args":[...]}]} with 4 tests.`
        : mode === 'sql'
          ? `Write a ${diff} SQL interview problem for ${role} that runs on SQLite. JSON shape: {"title":"...","prompt":"the question, naming tables and columns","seed":"CREATE TABLE ...; INSERT INTO ... VALUES ...; (8-20 realistic rows)","solution":"a correct single SELECT statement"}`
          : `Write a ${diff} live case or modeling exercise for ${role}, as a real interviewer would give it, with all numbers needed. JSON shape: {"title":"...","prompt":"...","evaluation":["4 things scored"]}`);
      return NextResponse.json(v);
    }
    const v: any = await askJSON(`You are a senior interviewer reviewing a ${mode === 'js' ? 'JavaScript coding' : mode === 'py' ? 'Python coding' : mode === 'sql' ? 'SQL' : 'case / modeling'} exercise. Time used: ${Number(b.minutesUsed) || '?'} of ${Number(b.minutes) || '?'} minutes.
Problem: ${clip(b.title, 200)}\n${clip(b.prompt, 6000)}
${b.tests ? `Test results: ${clip(b.tests, 200)}` : ''}
${Array.isArray(b.chat) && b.chat.length ? `Their conversation with you during the exercise (communication and clarifying questions count; hints lower the score slightly):\n${b.chat.slice(-20).map((m: any) => `${m.who}: ${clip(m.text, 400)}`).join('\n')}` : 'They asked no clarifying questions.'}
<answer>
${clip(b.answer, 12000)}
</answer>
JSON shape: {"score":0-100,"verdict":"Strong hire|Hire|Borderline|No hire","correct":"...","complexity":"...","strengths":["2-3"],"improvements":["3"],"interviewer_view":"2 sentences","better":"better solution or model answer outline","followups":["2 follow-up questions"]}`, { maxTokens: 4000 });
    await supabaseAdmin().from('practice_sessions').insert({
      user_id: g.member.user.id, kind: 'exercise', question: `${mode === 'js' || mode === 'py' ? 'Coding' : mode === 'sql' ? 'SQL' : 'Case'}: ${clip(b.title, 200)}`,
      round: 'Full interview', score: Math.max(0, Math.min(100, Math.round(Number(v.score) || 0))),
      feedback: { overall: v.score, summary: v.interviewer_view, strengths: v.strengths, improvements: v.improvements, stronger: v.better },
      transcript: clip(b.answer, 8000),
    });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
