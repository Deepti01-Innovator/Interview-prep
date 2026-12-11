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
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <form onSubmit={send} className="card pad" style={{ width: 'min(420px,100%)', display: 'grid', gap: 12 }}>
        <span className="logo" style={{ padding: 0 }}>Offerpath</span>
        <h1 style={{ fontSize: 26 }}>Sign in or create an account</h1>
        <label><span className="lbl">Full name (new members)</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label><span className="lbl">Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
        {msg && <p className="busy" style={{ margin: 0 }}>{msg}</p>}
      </form>
    </div>
  );
}
