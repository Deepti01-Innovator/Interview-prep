import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { MemberProvider } from '@/components/member';
import { getMember } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, active } = await getMember();
  if (!user) redirect('/login');
  return (
    <MemberProvider value={{ id: user.id, email: user.email || '', profile, active }}>
      <div className="app">
        <Nav />
        <main>{children}</main>
      </div>
    </MemberProvider>
  );
}
