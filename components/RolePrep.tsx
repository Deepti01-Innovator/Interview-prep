'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from './member';

// Round-by-round prep for a role at a company, plus the level above it.
export default function RolePrep({ jobs, onPractice }: { jobs: any[]; onPractice: (q: string, hint: string) => void }) {
  const first = jobs.find((j) => j.status === 'Interviewing') || jobs[0];
  const [co, setCo] = useState(first?.company || '');
  const [role, setRole] = useState(first?.title || '');
  const [v, setV] = useState<any>(null);
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState('');
  useEffect(() => { const p = new URLSearchParams(location.search); if (p.get('company')) setCo(p.get('company')!); if (p.get('role')) setRole(p.get('role')!); }, []);

  const go = async () => {
    if (!co.trim() || !role.trim()) return setBusy('Enter a company and a role.');
    setBusy(`Building your round-by-round prep for ${role} at ${co}…`);
    try { setV(await api('/api/ai/role-prep', { company: co, role })); setTab(0); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };
  const cur = v && tab < (v.rounds || []).length ? v.rounds[tab] : null;
  const job = jobs.find((j) => j.company === co && j.title === role);

  return (
    <>
      <div className="sec"><h2>Prepare for a role at a company</h2></div>
      <div className="card pad" style={{ display: 'grid', gap: 14, border: '2px solid var(--pink)' }}>
        <p style={{ margin: 0 }}>Questions for every round (recruiter, hiring manager 1, 2 and 3, panel, and the live exercise) for this role <b>and the level above it</b>.</p>
        <div className="grid">
          <label><span className="lbl">From your tracker (optional)</span>
            <select onChange={(e) => { const j = jobs.find((x) => x.id === e.target.value); if (j) { setCo(j.company); setRole(j.title); } }} defaultValue="">
              <option value="">Type your own below</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}
            </select></label>
          <label><span className="lbl">Company</span><input value={co} onChange={(e) => setCo(e.target.value)} placeholder="e.g. Google" /></label>
          <label><span className="lbl">Role</span><input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Financial Analyst" /></label>
        </div>
        <div className="row"><button className="btn" onClick={go}>Prepare me for every round</button><span className="busy">{busy}</span></div>
        {v && <div style={{ display: 'grid', gap: 16 }}>
          <div className="row" style={{ fontWeight: 800 }}><span className="chip" style={{ padding: '8px 14px' }}>{role}</span>→<span className="chip hit" style={{ padding: '8px 14px' }}>{v.next_level}</span><small className="busy" style={{ fontWeight: 500 }}>at {co}</small></div>
          <div className="card pad" style={{ display: 'grid', gap: 8 }}>
            <b>{co} interview process</b>
            <div className="row" style={{ gap: 6 }}>{(v.rounds || []).map((r: any, i: number) => <span key={i} className="row" style={{ gap: 6 }}>{i > 0 && <span className="busy">→</span>}<span className="chip">{r.round}</span></span>)}</div>
            <span className="busy" style={{ fontSize: 13 }}>{v.note ? v.note + ' ' : ''}This is the usual process; your recruiter will confirm the exact rounds for your role.</span>
          </div>
          <div className="card pad" style={{ display: 'grid', gap: 8 }}>
            <h3 style={{ fontSize: 17 }}>{co} at a glance</h3><p style={{ margin: 0 }}>{v.company?.business}</p><p className="busy" style={{ margin: 0 }}>{v.company?.process} {v.company?.culture}</p>
            <div><b>What this team likely cares about</b><ul className="tip">{(v.company?.what_matters || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            <p className="busy" style={{ margin: 0, fontSize: 13 }}>AI-written from general knowledge. Check recent earnings and news before the interview.</p>
          </div>
          <div className="row">{[...(v.rounds || []).map((r: any) => r.round), 'Live exercise'].map((t: string, i: number) => <button key={i} className={`ghost ${tab === i ? 'on' : ''}`} onClick={() => setTab(i)}>{t}</button>)}</div>
          {cur ? <div className="card pad" style={{ display: 'grid', gap: 10 }}>
            <div><h3 style={{ fontSize: 18 }}>{cur.round}</h3><p className="busy" style={{ margin: '2px 0 0' }}>{cur.who} · {cur.purpose}</p></div>
            {(cur.questions || []).map((q: any, i: number) => (
              <div key={i} style={{ background: 'var(--side)', borderRadius: 8, padding: '10px 12px', display: 'grid', gap: 4 }}>
                <div className="row" style={{ gap: 6 }}><span className="badge">{q.type}</span>{q.level === 'one level up' && <span className="chip hit">One level up · {v.next_level}</span>}</div>
                <b>{q.q}</b><small className="busy">{q.why}</small>
                <button className="ghost" style={{ justifySelf: 'start' }} onClick={() => onPractice(q.q, `${cur.round} at ${co}. Tests: ${q.why}`)}>Practice</button>
              </div>
            ))}
            <div><Link className="btn" href={`/mock?${job ? `job=${job.id}&` : ''}round=${encodeURIComponent(cur.round)}`}>Mock this round with AI interviewers</Link></div>
          </div> : <div className="card pad" style={{ display: 'grid', gap: 10 }}>
            <span className="lbl">Live exercise · {v.exercise?.time} minutes</span><h3 style={{ fontSize: 18 }}>{v.exercise?.title}</h3>
            <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{v.exercise?.prompt}</p><p style={{ margin: 0 }}><b>Deliverable:</b> {v.exercise?.deliverable}</p>
            <div><b>How it's scored</b><ul className="tip">{(v.exercise?.evaluation || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            <div><Link className="btn" href="/coding">Practice in Coding and exercises</Link></div>
          </div>}
          <div className="grid">
            <div><h4>Show you're ready for the next level</h4><ul className="tip">{(v.step_up || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            <div><h4>Stories to have ready</h4><ul className="tip">{(v.stories || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul><h4 style={{ marginTop: 10 }}>Ask them</h4><ul className="tip">{(v.ask_them || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
          </div>
        </div>}
      </div>
    </>
  );
}
