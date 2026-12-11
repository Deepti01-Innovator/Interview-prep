import { NextResponse } from 'next/server';
import { getMember, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Opens Stripe's customer portal so members can update cards or cancel.
export async function POST() {
  const { user } = await getMember();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const { data: sub } = await supabaseAdmin().from('subscriptions').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  if (!sub?.stripe_customer_id) return NextResponse.json({ error: 'No billing account yet' }, { status: 400 });
  const s = await stripe().billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${siteUrl()}/billing` });
  return NextResponse.json({ url: s.url });
}
