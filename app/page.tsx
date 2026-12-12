import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// The site opens on the sign-in page; signed-in members go straight to their dashboard
// (the middleware sends them to payment or domain selection first if those steps aren't done).
export default async function Home() {
  const { data: { user } } = await supabaseServer().auth.getUser();
  redirect(user ? '/dashboard' : '/login');
}
