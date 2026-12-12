'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Sign in with Google or Apple only. New users go on to payment, then choose their domain.
export default function Login() {
  const [busy, setBusy] = useState<'' | 'google' | 'apple'>('');
  const [err, setErr] = useState('');

  const go = async (provider: 'google' | 'apple') => {
    setBusy(provider); setErr('');
    const next = new URLSearchParams(location.search).get('next') || '/dashboard';
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) { setErr(error.message); setBusy(''); }
  };

  return (
    <div className="gate">
      <section className="gate-hero">
        <span className="logo" style={{ color: '#fff', padding: 0 }}>Offerpath</span>
        <div>
          <h1>Network<br />yourself.</h1>
          <p>Your next job comes through people. Meet members in your domain who can refer you, and walk into every interview ready.</p>
        </div>
        <div className="gate-pts">
          <span>Referrals from people in your domain</span>
          <span>AI interview practice and story scoring</span>
          <span>Every application tracked in one place</span>
        </div>
      </section>
      <section className="gate-side">
        <div style={{ width: 'min(400px,100%)', display: 'grid', gap: 12 }}>
          <span className="lbl">Step 1 of 3</span>
          <h2 style={{ fontSize: 28, fontWeight: 800 }}>Sign in</h2>
          <button className="oauth" onClick={() => go('google')} disabled={!!busy}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" /><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" /></svg>
            {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <button className="oauth apple" onClick={() => go('apple')} disabled={!!busy}>
            <svg width="16" height="18" viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 1.9 5.8 1 7.4c-1.9 3.3-.5 8.1 1.3 10.8.9 1.3 2 2.8 3.4 2.7 1.4-.1 1.9-.9 3.5-.9s2.1.9 3.5.9 2.3-1.3 3.2-2.6c1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2.1 1.1-3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3 1.1 0 2.3-.6 3-1.6z" /></svg>
            {busy === 'apple' ? 'Opening Apple…' : 'Continue with Apple'}
          </button>
          {err && <p className="err" style={{ margin: 0 }}>{err}</p>}
          <p className="busy" style={{ margin: 0, fontSize: 13 }}>Next: start your membership, free for 3 months, then choose your domain.</p>
        </div>
      </section>
    </div>
  );
}
