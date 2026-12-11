import { NextResponse } from 'next/server';
import { getMember, supabaseAdmin } from '@/lib/supabase/server';
import { passesFinal, type Ratings } from '@/lib/scoring';

// Marks a story final only if its server-computed score clears every gate.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const { user, active } = await getMember();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!active) return NextResponse.json({ error: 'An active membership is required' }, { status: 402 });
  const admin = supabaseAdmin();
  const { data: s } = await admin.from('stories').select('*').eq('id', params.id).eq('user_id', user.id).single();
  if (!s) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!passesFinal(s.ratings as Ratings, s.score)) return NextResponse.json({ error: 'This story does not meet every requirement yet' }, { status: 400 });
  await admin.from('stories').update({ is_final: true }).eq('id', s.id);
  return NextResponse.json({ ok: true });
}
