import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

// Imports a job from pasted posting text (from LinkedIn, a company site or any job board).
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const text = clip(b.text, 15000).trim();
  if (text.split(/\s+/).length < 30) return NextResponse.json({ error: 'Paste the full posting text' }, { status: 400 });
  try {
    const v: any = await askJSON(`Extract the job from this posting text. Use only what it says.\n<posting>\n${text}\n</posting>\nJSON shape: {"title":"...","company":"...","location":"location or Remote, or empty","jd":"responsibilities and requirements, up to 400 words"}`, { maxTokens: 1200 });
    if (!v.title || !v.company) return NextResponse.json({ error: "Couldn't find the title and company" }, { status: 400 });
    const url = typeof b.url === 'string' && b.url.startsWith('https://') ? b.url.slice(0, 1000) : '';
    const { data } = await g.member.sb.from('jobs').insert({ title: clip(v.title, 200), company: clip(v.company, 120), location: clip(v.location, 160), jd: clip(v.jd, 12000), url, status: 'Interested', stage: 'Interested' }).select().single();
    return NextResponse.json({ job: data });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
