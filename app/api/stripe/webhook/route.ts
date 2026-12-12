import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase/server';

// Stripe tells us when subscriptions start, renew, fail or cancel. This is the
// only place membership status is written, so access always matches billing.
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: 'Bad signature' }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const save = async (s: Stripe.Subscription) => {
    const userId = (s.metadata?.user_id as string) || null;
    const customer = typeof s.customer === 'string' ? s.customer : s.customer.id;
    const periodEnd = (s as any).current_period_end ?? (s as any).items?.data?.[0]?.current_period_end;
    const row = {
      stripe_customer_id: customer,
      stripe_subscription_id: s.id,
      status: s.status,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    if (userId) await admin.from('subscriptions').upsert({ user_id: userId, ...row });
    else await admin.from('subscriptions').update(row).eq('stripe_customer_id', customer);
  };

  switch (event.type) {
    case 'checkout.session.completed': {
      const cs = event.data.object as Stripe.Checkout.Session;
      if (cs.subscription) await save(await stripe().subscriptions.retrieve(cs.subscription as string));
      break;
    }
    case 'customer.subscription.created': {
      const s = event.data.object as Stripe.Subscription;
      // 1-year membership: 3 free months + 9 paid, then it ends unless the member re-joins.
      const months = Number(process.env.MEMBERSHIP_TERM_MONTHS ?? 12);
      if (months > 0 && !s.cancel_at) {
        const end = new Date(s.start_date * 1000);
        end.setMonth(end.getMonth() + months);
        const updated = await stripe().subscriptions.update(s.id, { cancel_at: Math.floor(end.getTime() / 1000) });
        await save(updated);
      } else await save(s);
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await save(event.data.object as Stripe.Subscription);
      break;
  }
  return NextResponse.json({ received: true });
}
