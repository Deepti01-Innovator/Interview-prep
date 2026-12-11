import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';

export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { profile } = g.member;
  const b = await req.json();
  try {
    const v: any = await askJSON(`Write a short, warm, specific referral request (under 130 words, plain text, no subject line) from ${profile?.full_name || 'a member'} (${profile?.title || ''}) to a fellow member of a professional referral network.
Recipient: ${clip(b.recipientName, 100)}, ${clip(b.recipientTitle, 150)} at ${clip(b.recipientCompany, 150)}.
Role being applied for: ${clip(b.roleTitle, 200)} at ${clip(b.company, 150)}.
Make it easy to say yes: offer to send a resume and a 3-line fit summary.
JSON shape: {"message":"..."}`, { maxTokens: 600 });
    return NextResponse.json(v);
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
