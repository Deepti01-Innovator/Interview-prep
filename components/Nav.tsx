'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

const LINKS: [string, string, boolean?][] = [
  ['/dashboard', 'Application tracker'],
  ['/pipeline', 'Pipeline'],
  ['/jobs', 'Jobs'],
  ['/network', 'Network'],
  ['/resume', 'Resume'],
  ['#', 'Interview'],
  ['/interview', 'Interview prep', true],
  ['/stories', 'Master story builder', true],
  ['/questions', 'Question bank', true],
  ['/mock', 'AI mock interview', true],
  ['/coding', 'Coding and exercises', true],
  ['#', 'Account'],
  ['/profile', 'Profile', true],
  ['/billing', 'Membership', true],
];

export default function Nav() {
  const path = usePathname();
  const signOut = async () => { await supabaseBrowser().auth.signOut(); location.href = '/'; };
  return (
    <aside className="side">
      <Link href="/dashboard" className="logo">Offerpath</Link>
      <nav className="nav">
        {LINKS.map(([href, label, sub], i) =>
          href === '#' ? <div key={i} className="grp">{label}</div> :
          <Link key={href} href={href} className={`${sub ? 'sub' : ''} ${path.startsWith(href) ? 'on' : ''}`}>{label}</Link>
        )}
        <a href="#" onClick={(e) => { e.preventDefault(); signOut(); }} className="sub">Sign out</a>
      </nav>
    </aside>
  );
}
