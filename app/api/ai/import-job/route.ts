import { NextResponse } from 'next/server';
import { requirePaidMember } from '@/lib/ai';
import { readJob, JobLinkError } from '@/lib/readjob';

// Imports a job from a pasted link (company careers page, Greenhouse, Lever, Ashby, Workday, most job boards)
// or from pasted posting text. LinkedIn links need the posting text or the browser extension.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json().catch(() => ({}));
  try {
    const j = await readJob({ url: b.url, text: b.text });
    const { data, error } = await g.member.sb.from('jobs').insert({
      title: j.title, company: j.company, location: j.location, jd: j.jd, url: j.url, apply_url: j.apply_url,
      salary: j.salary, employment_type: j.employment_type, seniority: j.seniority, skills: j.skills, posted_on: j.posted_on,
      status: 'Interested', stage: 'Interested',
    }).select().single();
    if (error) return NextResponse.json({ error: 'Could not save the job' }, { status: 500 });
    return NextResponse.json({ job: data });
  } catch (e) {
    if (e instanceof JobLinkError) return NextResponse.json({ error: e.message }, { status: 400 });
    return NextResponse.json({ error: "Couldn't read that posting. Try again, or paste the posting text." }, { status: 502 });
  }
}
