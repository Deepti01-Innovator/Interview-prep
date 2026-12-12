import { NextResponse } from 'next/server';
import { getMember, supabaseAdmin } from '@/lib/supabase/server';
import { stripe, siteUrl } from '@/lib/stripe';

// Starts a $200/month subscription checkout for the signed-in user.
export async function POST() {
  const { user } = await getMember();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });

  const admin = supabaseAdmin();
  const { data: sub } = await admin.from('subscriptions').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  let customer = sub?.stripe_customer_id;
  if (!customer) {
    const c = await stripe().customers.create({ email: user.email, metadata: { user_id: user.id } });
    customer = c.id;
    await admin.from('subscriptions').upsert({ user_id: user.id, stripe_customer_id: customer, status: 'inactive' });
  }

  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    customer,
    line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
    client_reference_id: user.id,
    payment_method_collection: 'always',
    subscription_data: {
      metadata: { user_id: user.id },
      // Launch offer: first 3 months free, then $200 a month
      trial_period_days: Number(process.env.FREE_TRIAL_DAYS ?? 90) || undefined,
    },
    allow_promotion_codes: true,
    success_url: `${siteUrl()}/billing?success=1`,
    cancel_url: `${siteUrl()}/billing?canceled=1`,
  });
  return NextResponse.json({ url: session.url });
}
