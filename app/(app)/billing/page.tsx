'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember, api, fmtDate } from '@/components/member';

export default function Billing() {
  const m = useMember();
  const [sub, setSub] = useState<any>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get('success')) { setNote('Payment received. Setting up your membership…'); setTimeout(() => (location.href = '/welcome'), 4000); }
    if (p.get('canceled')) setNote('Checkout canceled. You have not been charged.');
    supabaseBrowser().from('subscriptions').select('*').eq('user_id', m.id).maybeSingle().then(({ data }) => setSub(data));
  }, []);

  const go = async (url: string) => {
    setBusy(true); setErr('');
    try { const r = await api(url); location.href = r.url; } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  return (
    <>
      <div className="ph">{!m.active && <span className="lbl">Step 2 of 3 · Membership</span>}<h1>{m.active ? 'Membership' : 'Start your membership'}</h1><p>Free for 3 months, then $200 a month. A 1-year membership; the referral network is the main benefit.</p></div>
      {note && <p className="warn">{note}</p>}
      <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', overflow: 'hidden' }}>
        <div style={{ background: 'var(--pink)', color: '#fff', padding: 26, display: 'grid', gap: 8, alignContent: 'start' }}>
          <b style={{ opacity: 0.9 }}>Offerpath Member</b>
          <h2 style={{ fontSize: 'clamp(28px,4vw,40px)', fontWeight: 800 }}>Get referred, not filtered out</h2>
          <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }}>Free<small style={{ fontSize: 18, fontWeight: 600 }}> for 3 months</small></div>
          <span>Then $200 a month · 1-year membership (3 free + 9 paid months). No charge until your free months end.</span>
          <div className="row" style={{ marginTop: 10 }}>
            {m.active
              ? <button className="btn" style={{ background: '#fff', color: 'var(--pink)' }} disabled={busy} onClick={() => go('/api/stripe/portal')}>Manage billing</button>
              : <button className="btn" style={{ background: '#fff', color: 'var(--pink)' }} disabled={busy} onClick={() => go('/api/stripe/checkout')}>{busy ? 'Opening checkout…' : 'Start 3 months free'}</button>}
          </div>
          {err && <p style={{ margin: 0 }}>{err}</p>}
        </div>
        <div style={{ padding: 26 }}>
          <b>Everything in the plan</b>
          <ul className="tip" style={{ marginTop: 8 }}>
            <li><b>Referral network</b> of people in your function, with where each can refer you</li>
            <li>Matches to companies in your tracker, and referral requests with AI drafts</li>
            <li>AI interview questions, surprise questions and similar-question practice</li>
            <li>AI scoring of answers and full interview recordings</li>
            <li>9-dimension master story scoring and a story bank</li>
            <li>Question bank, sample resumes and AI resume tailoring</li>
          </ul>
          <p className="busy" style={{ marginTop: 14 }}>
            {m.active ? (sub?.status === 'trialing' ? `You're in your free months${sub?.current_period_end ? `; the first $200 charge is on ${fmtDate(sub.current_period_end)}` : ''}.` : `Your membership is active${sub?.current_period_end ? ` and renews ${fmtDate(sub.current_period_end)}` : ''}.`) : sub?.status && sub.status !== 'inactive' ? `Status: ${sub.status}.` : 'You are not a member yet.'}
          </p>
        </div>
      </div>
    </>
  );
}
