import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

// Career path, job fit, cover letter and application pack. Uses the member's resume plus what they said in real interviews.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb, profile } = g.member;
  const b = await req.json();
  const resume = clip(b.resume, 12000).trim();
  if (resume.split(/\s+/).length < 60) return NextResponse.json({ error: 'Paste your resume first' }, { status: 400 });

  const [{ data: sessions }, { data: stories }] = await Promise.all([
    sb.from('practice_sessions').select('question,transcript').not('transcript', 'is', null).order('created_at', { ascending: false }).limit(6),
    sb.from('stories').select('title,body').eq('is_final', true).limit(5),
  ]);
  const evidence = [...(sessions || []).map((s: any) => `Interview answer (${clip(s.question, 100)}): ${clip(s.transcript, 1000)}`),
    ...(stories || []).map((s: any) => `Story "${s.title}": ${clip(s.body, 1000)}`)].join('\n\n').slice(0, 6000);

  let job: any = null;
  if (b.jobId) ({ data: job } = await sb.from('jobs').select('*').eq('id', b.jobId).single());
  const ctx = job ? `Job: ${job.title} at ${job.company}${job.location ? ` (${job.location})` : ''}.${job.jd ? `\nJob description:\n${clip(job.jd, 8000)}` : ''}` : '';
  const base = `${ctx}\n<resume>\n${resume}\n</resume>${evidence ? `\nWhat they said in real interviews and master stories (real facts you may use):\n<evidence>\n${evidence}\n</evidence>` : ''}\nUse only real facts; never invent. Mark anything the candidate must supply as [fill in].`;

  try {
    if (b.action === 'path') {
      const { data: jobs } = await sb.from('jobs').select('title,company').limit(20);
      const v = await askJSON(`You are a career strategist. ${profile?.function_group ? `Domain: ${profile.function_group}.` : ''} Jobs they're tracking: ${(jobs || []).map((j: any) => `${j.title} at ${j.company}`).join('; ')}
${base}
JSON shape: {"level_now":"...","aligned":[{"title":"...","why":"..."}],"stretch":[{"title":"...","gap":"..."}],"avoid":["..."],"path":["4-5 steps to the next level in 12-18 months"],"search_terms":["6 titles to search"]}`);
      return NextResponse.json(v);
    }
    if (!job) return NextResponse.json({ error: 'Pick a job' }, { status: 400 });
    if (b.action === 'fit') {
      const v = await askJSON(`You are a recruiter for ${job.company}. Assess this candidate's fit.\n${base}
JSON shape: {"fit":"Aligned|Stretch|Reach","score":0-100,"why":"...","strengths":["3"],"gaps":["3"],"close_gaps":["3"],"better_titles":["0-3"]}`);
      await sb.from('jobs').update({ fit: v }).eq('id', job.id);
      return NextResponse.json(v);
    }
    if (b.action === 'cover') {
      const v: any = await askJSON(`Write a cover letter under 300 words, specific to ${job.company}'s business and this role. Confident, warm, no cliches.\n${base}
JSON shape: {"letter":"...","angle":"one sentence","alt_opening":"alternative first paragraph"}`);
      await sb.from('jobs').update({ cover_letter: v.letter }).eq('id', job.id);
      return NextResponse.json(v);
    }
    if (b.action === 'pack') {
      const v = await askJSON(`Build a ready-to-submit application pack.\n${base}
JSON shape: {"summary":"...","bullets":["6"],"cover_letter":"under 250 words","answers":[{"q":"Why do you want to work at ${job.company}?","a":"..."},{"q":"Tell us about a relevant accomplishment","a":"..."},{"q":"Why are you a fit for this role?","a":"..."},{"q":"Salary expectations","a":"[fill in] plus one line of advice"},{"q":"Work authorization","a":"[fill in]"}],"checklist":["5"]}`, { maxTokens: 4000 });
      await sb.from('jobs').update({ app_pack: v }).eq('id', job.id);
      return NextResponse.json(v);
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
