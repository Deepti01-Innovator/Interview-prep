import { NextResponse } from 'next/server';
import { getMember, supabaseAdmin } from '@/lib/supabase/server';
import { hashToken, newToken } from '@/lib/ext';

// Creates a token for the browser extension. It is shown once; only its hash is stored.
export async function POST() {
  const { user, active } = await getMember();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!active) return NextResponse.json({ error: 'An active membership is required' }, { status: 402 });
  const token = newToken();
  await supabaseAdmin().from('extension_tokens').insert({ user_id: user.id, token_hash: hashToken(token) });
  return NextResponse.json({ token });
}
