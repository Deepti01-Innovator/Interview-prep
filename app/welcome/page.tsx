'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { FUNCTION_GROUPS } from '@/lib/scoring';

const HINT: Record<string, string> = {
  'Finance': 'FP&A, strategic finance, accounting',
  'Tech / Engineering': 'Software, infrastructure, platform',
  'Operations': 'Supply chain, process, bizops',
  'Product': 'Product management and strategy',
  'Data & Analytics': 'Analytics, data science, BI',
  'Marketing': 'Growth, brand, product marketing',
  'Sales': 'AE, sales leadership, GTM',
  'People / HR': 'Recruiting, HRBP, people ops',
  'Legal': 'Counsel, compliance, contracts',
};

// Step 3: choose a domain. It sets the network you join and the questions you see.
export default function Welcome() {
  const [pick, setPick] = useState('');
  const [msg, setMsg] = useState('');
  const save = async () => {
    const sb = supabaseBrowser();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return (location.href = '/login');
    const { error } = await sb.from('profiles').update({ function_group: pick }).eq('id', user.id);
    if (error) return setMsg(error.message);
    location.href = '/dashboard';
  };
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: 'min(640px,100%)', display: 'grid', gap: 14 }}>
        <span className="lbl">Step 3 of 3 · Your domain</span>
        <h1 style={{ fontSize: 'clamp(28px,4vw,40px)', fontWeight: 800 }}>Choose your domain</h1>
        <p className="busy" style={{ margin: 0, fontSize: 16 }}>Your dashboard, questions and network are set up for this domain, and you'll meet members in the same domain. You can't change it later without contacting support.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8 }}>
          {FUNCTION_GROUPS.map((g) => (
            <button key={g} onClick={() => setPick(g)} className="card" style={{ textAlign: 'left', padding: 14, minHeight: 68, display: 'grid', gap: 2, fontWeight: 700, border: pick === g ? '2px solid var(--pink)' : undefined, background: pick === g ? 'var(--pinks)' : undefined }}>
              {g}<small className="busy" style={{ fontWeight: 500, fontSize: 13 }}>{HINT[g]}</small>
            </button>
          ))}
        </div>
        <button className="btn" disabled={!pick} onClick={save}>Go to my dashboard</button>
        {msg && <p className="err">{msg}</p>}
      </div>
    </div>
  );
}
