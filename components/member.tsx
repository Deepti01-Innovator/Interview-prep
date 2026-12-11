'use client';
import { createContext, useContext } from 'react';
import Link from 'next/link';

export type Member = { id: string; email: string; profile: any; active: boolean };
const Ctx = createContext<Member | null>(null);

export function MemberProvider({ value, children }: { value: Member; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useMember = () => useContext(Ctx)!;

/** Shows children to paying members, and an upgrade card to everyone else. */
export function Paid({ children, what = 'this feature' }: { children: React.ReactNode; what?: string }) {
  const m = useMember();
  if (m.active) return <>{children}</>;
  return (
    <div className="card pad" style={{ display: 'grid', gap: 10, justifyItems: 'start', background: 'linear-gradient(135deg,var(--pinks),var(--card))' }}>
      <h2 style={{ fontSize: 22 }}>Members get {what}</h2>
      <p style={{ margin: 0 }}>Join for $200 a month to unlock the referral network and every AI coaching tool.</p>
      <Link className="btn" href="/billing">See membership</Link>
    </div>
  );
}

/** POST JSON to one of our API routes; throws the server's error message. */
export async function api<T = any>(url: string, body: unknown = {}): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}

export const sc = (v: number) => (v >= 75 ? 's-hi' : v >= 60 ? 's-mid' : 's-lo');
export const fmtDate = (s: string) => new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
