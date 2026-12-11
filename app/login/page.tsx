'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const next = new URLSearchParams(location.search).get('next') || '/dashboard';
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`, data: name ? { full_name: name } : undefined },
    });
    setBusy(false);
    setMsg(error ? error.message : 'Check your email for a sign-in link.');
  };

  return (
    <div className="gate">
      <section className="gate-hero">
        <span className="logo" style={{ color: '#fff', padding: 0 }}>Offerpath</span>
        <div>
          <h1>Network<br />yourself.</h1>
          <p>Your next job comes through people. Meet members in your function who can refer you, and walk into every interview ready.</p>
        </div>
        <div className="gate-pts">
          <span>Referrals from people in your function</span>
          <span>AI interview practice and story scoring</span>
          <span>Every application tracked in one place</span>
        </div>
      </section>
      <section className="gate-side">
        <form onSubmit={send} style={{ width: 'min(400px,100%)', display: 'grid', gap: 12 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800 }}>Sign in</h2>
          <label><span className="lbl">Full name (new members)</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          <label><span className="lbl">Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
          {msg && <p className="busy" style={{ margin: 0 }}>{msg}</p>}
        </form>
      </section>
    </div>
  );
}
