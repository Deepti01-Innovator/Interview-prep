'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

// Five sections in the menu; pages inside a section are tabs at the top of the page.
export const SECTIONS: { key: string; label: string; href: string; icon: string; tabs: [string, string][] }[] = [
  { key: 'home', label: 'Home', href: '/dashboard', icon: '<path d="M3 11l9-7 9 7v9H3z"/>', tabs: [['/dashboard', 'Home']] },
  { key: 'jobs', label: 'Jobs', href: '/jobs', icon: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3"/>', tabs: [['/jobs', 'Find jobs & apply'], ['/pipeline', 'My applications']] },
  { key: 'practice', label: 'Practice', href: '/interview', icon: '<path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>', tabs: [['/interview', 'Interview prep'], ['/mock', 'Mock interview'], ['/questions', 'Question bank'], ['/coding', 'Coding & cases']] },
  { key: 'profile', label: 'Resume & stories', href: '/resume', icon: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>', tabs: [['/resume', 'Resume'], ['/stories', 'My stories']] },
  { key: 'network', label: 'Network', href: '/network', icon: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 3-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 010 7M18 14c2 .8 3.5 3 3.5 6"/>', tabs: [['/network', 'Network']] },
  { key: 'account', label: 'Account', href: '/profile', icon: '', tabs: [['/profile', 'Profile'], ['/billing', 'Membership']] },
];
export const sectionOf = (path: string) => SECTIONS.find((s) => s.tabs.some(([h]) => path.startsWith(h))) || SECTIONS[0];

export default function Nav() {
  const path = usePathname();
  const cur = sectionOf(path);
  const signOut = async () => { await supabaseBrowser().auth.signOut(); location.href = '/login'; };
  return (
    <aside className="side" style={{ display: 'flex', flexDirection: 'column' }}>
      <Link href="/dashboard" className="logo">Offerpath</Link>
      <nav className="nav" style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
        {SECTIONS.filter((s) => s.icon).map((s) => (
          <Link key={s.key} href={s.href} className={cur.key === s.key ? 'on' : ''} style={{ fontSize: 16 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: s.icon }} />
            {s.label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <Link href="/profile" className={cur.key === 'account' ? 'on' : ''} style={{ fontSize: 14, color: 'var(--mute)' }}>Profile &amp; membership</Link>
        <a href="#" onClick={(e) => { e.preventDefault(); signOut(); }} style={{ fontSize: 14, color: 'var(--mute)' }}>Sign out</a>
      </nav>
    </aside>
  );
}

export function SectionTabs() {
  const path = usePathname();
  const cur = sectionOf(path);
  if (cur.tabs.length < 2) return null;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0 0 18px', borderBottom: '1px solid var(--line)' }}>
      {cur.tabs.map(([href, label]) => {
        const on = path.startsWith(href);
        return <Link key={href} href={href} style={{ padding: '10px 14px', fontWeight: 700, textDecoration: 'none', color: on ? 'var(--pink)' : 'var(--mute)', borderBottom: `3px solid ${on ? 'var(--pink)' : 'transparent'}`, marginBottom: -1 }}>{label}</Link>;
      })}
    </div>
  );
}
