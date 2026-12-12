'use client';
import { useState } from 'react';
import { api } from './member';

// Prepare for a role at a company, plus the level above it.
export default function RolePrep({ jobs, onPractice }: { jobs: any[]; onPractice: (q: string, hint: string) => void }) {
  const first = jobs.find((j) => j.status === 'Interviewing') || jobs[0];
  const [co, setCo] = useState(first?.company || '');
  const [role, setRole] = useState(first?.title || '');
  const [v, setV] = useState<any>(null);
  const [busy, setBusy] = useState('');

  const go = async () => {
    if (!co.trim() || !role.trim()) return setBusy('Enter a company and a role.');
    setBusy(`Building your ${role} prep for ${co}…`);
    try { setV(await api('/api/ai/role-prep', { company: co, role })); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };

  return (
    <>
      <div className="sec"><h2>Prepare for a role at a company</h2></div>
      <div className="card pad" style={{ display: 'grid', gap: 14, border: '2px solid var(--pink)' }}>
        <p style={{ margin: 0 }}>Name the company and role. You get a company brief and questions for that role <b>and the level above it</b>, so you interview like someone ready to grow.</p>
        <div className="grid">
          <label><span className="lbl">From your tracker (optional)</span>
            <select onChange={(e) => { const j = jobs.find((x) => x.id === e.target.value); if (j) { setCo(j.company); setRole(j.title); } }} defaultValue="">
              <option value="">Type your own below</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}
            </select></label>
          <label><span className="lbl">Company</span><input value={co} onChange={(e) => setCo(e.target.value)} placeholder="e.g. Google" /></label>
          <label><span className="lbl">Role you're interviewing for</span><input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Financial Analyst" /></label>
        </div>
        <div className="row"><button className="btn" onClick={go}>Prepare me for this role and one level up</button><span className="busy">{busy}</span></div>
        {v && <div style={{ display: 'grid', gap: 16 }}>
          <div className="row" style={{ fontWeight: 800 }}>
            <span className="chip" style={{ padding: '8px 14px' }}>{v.levels?.[0]?.title || role}</span>→
            <span className="chip hit" style={{ padding: '8px 14px' }}>{v.next_level || v.levels?.[1]?.title}</span>
            <small className="busy" style={{ fontWeight: 500 }}>at {co}</small>
          </div>
          <div className="card pad" style={{ display: 'grid', gap: 8 }}>
            <h3 style={{ fontSize: 17 }}>{co} at a glance</h3>
            <p style={{ margin: 0 }}>{v.company?.business}</p>
            <p className="busy" style={{ margin: 0 }}>{v.company?.process} {v.company?.culture}</p>
            <div><b>What this team likely cares about</b><ul className="tip">{(v.company?.what_matters || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            <p className="busy" style={{ margin: 0, fontSize: 13 }}>AI-written from general knowledge. Check recent earnings and news before the interview.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 14 }}>
            {(v.levels || []).slice(0, 2).map((l: any, li: number) => (
              <div key={li} className="card pad" style={{ display: 'grid', gap: 10, alignContent: 'start', border: li ? '2px solid var(--pink)' : undefined }}>
                <span className="lbl">{li ? 'One level up' : 'Your role'}</span>
                <h3 style={{ fontSize: 18 }}>{l.title}</h3>
                <p className="busy" style={{ margin: 0 }}>{l.focus}</p>
                <div className="chips">{(l.skills || []).map((s: string) => <span key={s} className="chip">{s}</span>)}</div>
                {(l.questions || []).map((q: any, qi: number) => (
                  <div key={qi} style={{ background: 'var(--side)', borderRadius: 8, padding: '10px 12px', display: 'grid', gap: 4 }}>
                    <span className="badge" style={{ justifySelf: 'start' }}>{q.type}</span>
                    <b>{q.q}</b><small className="busy">{q.why}</small>
                    <button className="ghost" style={{ justifySelf: 'start' }} onClick={() => onPractice(q.q, `${l.title} question at ${co}. Tests: ${q.why}`)}>Practice</button>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="grid">
            <div><h4>Show you're ready for the next level</h4><ul className="tip">{(v.step_up || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            <div><h4>Stories to have ready</h4><ul className="tip">{(v.stories || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              <h4 style={{ marginTop: 10 }}>Ask them</h4><ul className="tip">{(v.ask_them || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
          </div>
        </div>}
      </div>
    </>
  );
}
