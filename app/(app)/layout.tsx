import { redirect } from 'next/navigation';
import Nav, { SectionTabs } from '@/components/Nav';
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
        <main>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'baseline', marginBottom: 6, fontSize: 15 }}>
            <b>Signed in as {profile?.full_name || user.email}</b>
            {profile?.function_group && <span className="busy">· {profile.function_group}</span>}
          </div>
          <SectionTabs />
          {children}
        </main>
      </div>
    </MemberProvider>
  );
}
