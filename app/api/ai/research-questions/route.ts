import { NextResponse } from 'next/server';
import { requirePaidMember, clip } from '@/lib/ai';
import { researchCompany } from '@/lib/qbank';

export const maxDuration = 300;

// A member asks to research a company + role. Results go into the shared company bank.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const b = await req.json();
  const company = clip(b.company, 120).trim(), role = clip(b.role, 160).trim();
  if (!company || !role) return NextResponse.json({ error: 'Enter a company and a role' }, { status: 400 });
  try {
    const r = await researchCompany(company, role, g.member.profile?.function_group || null);
    return NextResponse.json(r);
  } catch {
    return NextResponse.json({ error: 'Research failed, try again later' }, { status: 502 });
  }
}
