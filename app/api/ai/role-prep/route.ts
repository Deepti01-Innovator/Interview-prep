import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

// Company + role prep that always covers the role AND one level above it.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { profile } = g.member;
  const b = await req.json();
  const co = clip(b.company, 120).trim();
  const role = clip(b.role, 160).trim();
  if (!co || !role) return NextResponse.json({ error: 'Enter a company and a role' }, { status: 400 });
  try {
    const v = await askJSON(`You are an expert interview coach who knows how large companies hire${profile?.function_group ? ` in ${profile.function_group}` : ''}.
The candidate is interviewing for "${role}" at ${co}. Prepare them for that role AND for exactly one level above it, so they come across as ready to grow. Examples: Financial Analyst -> Finance Manager, Senior Analyst -> Manager, Software Engineer -> Senior Software Engineer, Manager -> Senior Manager or Director.
Use what is generally known about ${co}: business model, segments, how it makes money, and how its interviews usually run. Don't invent specific recent numbers or news.
JSON shape:
{"next_level":"title",
"company":{"business":"2 sentences","what_matters":["3 items"],"process":"1-2 sentences on the usual interview loop","culture":"1 sentence"},
"levels":[{"title":"${role}","focus":"1 sentence","skills":["4"],"questions":[{"q":"...","type":"Behavioral|Technical|Case","why":"..."}]},
          {"title":"next level","focus":"1 sentence","skills":["4"],"questions":[{"q":"...","type":"Behavioral|Technical|Case|Leadership","why":"..."}]}],
"step_up":["4 ways to show next-level readiness"],"stories":["3 master stories to have ready"],"ask_them":["3 questions to ask"]}
Give 6 questions per level, specific to ${co} and the role.`, { maxTokens: 4000 });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
