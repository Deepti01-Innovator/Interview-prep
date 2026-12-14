'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { api, fmtDate, today } from '@/components/member';
import ApplicationsList from '@/components/ApplicationsList';
import { loopFor, GENERIC_ROUNDS } from '@/lib/loops';

const STAGES = ['Interested', 'Applied', 'Recruiter', 'HM 1', 'HM 2', 'HM 3', 'Panel', 'Case / exercise', 'Offer', 'Closed'];
const ROUNDS = ['Recruiter', 'HM 1', 'HM 2', 'HM 3', 'Panel', 'Case / exercise'];
const OUTCOMES = ['Scheduled', 'Waiting', 'Passed', 'Failed'];
const OC: Record<string, string> = { Passed: 'b-ok', Failed: 'b-no', Scheduled: 'b-st', Waiting: 'b-pa' };
const stageOf = (j: any) => j.stage || ({ Interested: 'Interested', Applied: 'Applied', Interviewing: 'Recruiter', Offer: 'Offer', Rejected: 'Closed' } as any)[j.status] || 'Applied';
const statusFor = (s: string) => (s === 'Interested' ? 'Interested' : s === 'Applied' ? 'Applied' : s === 'Offer' ? 'Offer' : s === 'Closed' ? 'Rejected' : 'Interviewing');

export default function Pipeline() {
  const sb = supabaseBrowser();
  const [jobs, setJobs] = useState<any[]>([]);
  const [rounds, setRounds] = useState<any[]>([]);
  const [pos, setPos] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);

  const load = async () => {
    const [{ data: j }, { data: r }] = await Promise.all([sb.from('jobs').select('*').order('applied_on', { ascending: false }), sb.from('interview_rounds').select('*').order('round_date')]);
    setJobs(j || []); setRounds(r || []);
  };
  useEffect(() => { load(); }, []);

  const move = async (j: any, s: string) => {
    setJobs(jobs.map((x) => (x.id === j.id ? { ...x, stage: s, status: statusFor(s) } : x)));
    await sb.from('jobs').update({ stage: s, status: statusFor(s) }).eq('id', j.id);
    if (ROUNDS.includes(s) && !rounds.some((r) => r.job_id === j.id && r.stage === s)) {
      const { data } = await sb.from('interview_rounds').insert({ job_id: j.id, stage: s, round_date: today() }).select().single();
      if (data) setRounds((rs) => [...rs, data]);
    }
  };

  const vis = jobs.filter((j) => (!pos || j.title === pos) && (!q || `${j.title} ${j.company}`.toLowerCase().includes(q.toLowerCase())));
  const passed = rounds.filter((r) => r.outcome === 'Passed').length, failed = rounds.filter((r) => r.outcome === 'Failed').length;
  const titles = useMemo(() => [...new Set(jobs.map((j) => j.title))], [jobs]);
  const stats: [string, string | number][] = [
    ['In pipeline', jobs.filter((j) => !['Interested', 'Closed'].includes(stageOf(j))).length],
    ['Offers', jobs.filter((j) => stageOf(j) === 'Offer').length],
    ['Round pass rate', passed + failed ? Math.round((passed / (passed + failed)) * 100) + '%' : '–'],
  ];
  const cur = jobs.find((j) => j.id === open);

  return (
    <>
      <div className="ph"><h1>My applications</h1><p>Every job by interview round. Click a card to add notes or get an AI debrief.</p></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))', gap: 8, marginBottom: 16 }}>
        {stats.map(([l, v]) => <div key={l} className="card" style={{ padding: '10px 12px' }}><b style={{ fontSize: 24, display: 'block' }}>{v}</b><span className="busy">{l}</span></div>)}
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <select value={pos} onChange={(e) => setPos(e.target.value)} style={{ maxWidth: 280 }}><option value="">All positions</option>{titles.map((t) => <option key={t}>{t}</option>)}</select>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company or role…" style={{ maxWidth: 280 }} />
      </div>
      <div style={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(220px,1fr)', gap: 10, overflowX: 'auto', paddingBottom: 8 }}>
        {STAGES.map((s) => { const js = vis.filter((j) => stageOf(j) === s); return (
          <div key={s} onDragOver={(e) => drag && e.preventDefault()} onDrop={() => { const j = jobs.find((x) => x.id === drag); setDrag(null); if (j) move(j, s); }}
            style={{ background: 'var(--side)', border: '1px solid var(--line)', borderRadius: 12, padding: 10, minHeight: 220, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <b style={{ fontSize: 14, display: 'flex', justifyContent: 'space-between' }}>{s}<span className="busy">{js.length}</span></b>
            {js.map((j) => { const last = rounds.filter((r) => r.job_id === j.id).slice(-1)[0]; const i = STAGES.indexOf(s); return (
              <div key={j.id} draggable onDragStart={() => setDrag(j.id)} onClick={() => setOpen(j.id)} className="card" style={{ padding: 10, cursor: 'pointer', display: 'grid', gap: 4, fontSize: 14 }}>
                <b>{j.title}</b><small className="busy">{j.company}</small>
                {last && <span className={`chipb ${OC[last.outcome]}`} style={{ justifySelf: 'start', fontSize: 12 }}>{last.name || last.stage} · {last.outcome}</span>}
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <button className="ghost" disabled={i === 0} onClick={(e) => { e.stopPropagation(); move(j, STAGES[i - 1]); }} aria-label="Move back">‹</button>
                  <button className="ghost" disabled={i === STAGES.length - 1} onClick={(e) => { e.stopPropagation(); move(j, STAGES[i + 1]); }} aria-label="Move forward">›</button>
                </div>
              </div>); })}
          </div>); })}
      </div>

      <div className="sec"><h2>All applications</h2></div>
      <ApplicationsList />

      <div className="sec"><h2>By position</h2></div>
      <div className="card scroll"><table>
        <thead><tr><th>Position</th><th>Total</th><th>Applied</th><th>Interviewing</th><th>Furthest round</th><th>Offers</th><th>Closed</th></tr></thead>
        <tbody>{titles.map((t) => { const js = jobs.filter((j) => j.title === t); const far = Math.max(-1, ...js.map((j) => (stageOf(j) === 'Closed' ? -1 : STAGES.indexOf(stageOf(j)))));
          return <tr key={t}><td><b>{t}</b><br /><small className="busy">{[...new Set(js.map((j) => j.company))].join(', ')}</small></td><td>{js.length}</td><td>{js.filter((j) => stageOf(j) === 'Applied').length}</td><td>{js.filter((j) => ROUNDS.includes(stageOf(j))).length}</td><td>{far >= 0 ? STAGES[far] : '–'}</td><td>{js.filter((j) => stageOf(j) === 'Offer').length}</td><td>{js.filter((j) => stageOf(j) === 'Closed').length}</td></tr>; })}</tbody>
      </table></div>

      {cur && <JobDrawer job={cur} rounds={rounds.filter((r) => r.job_id === cur.id)} onClose={() => setOpen(null)} onMove={(s) => move(cur, s)}
        onJob={(c) => { setJobs(jobs.map((x) => (x.id === cur.id ? { ...x, ...c } : x))); sb.from('jobs').update(c).eq('id', cur.id); }}
        onRounds={(fn) => setRounds(fn)} />}
    </>
  );
}

function JobDrawer({ job, rounds, onClose, onMove, onJob, onRounds }: { job: any; rounds: any[]; onClose: () => void; onMove: (s: string) => void; onJob: (c: any) => void; onRounds: (fn: (r: any[]) => any[]) => void }) {
  const sb = supabaseBrowser();
  const [busy, setBusy] = useState('');
  const patch = async (r: any, c: any) => { onRounds((rs) => rs.map((x) => (x.id === r.id ? { ...x, ...c } : x))); await sb.from('interview_rounds').update(c).eq('id', r.id); };
  const add = async () => {
    const last = rounds.slice(-1)[0]; const nx = ROUNDS[Math.min(ROUNDS.length - 1, last ? ROUNDS.indexOf(last.stage) + 1 : 0)];
    const lp = loopFor(job.company);
    const { data } = await sb.from('interview_rounds').insert({ job_id: job.id, stage: nx, round_date: today(), name: lp ? (lp.rounds[Math.min(lp.rounds.length - 1, rounds.length + 1)] || [''])[0] : '' }).select().single();
    if (data) { onRounds((rs) => [...rs, data]); onMove(nx); }
  };
  const del = async (r: any) => { onRounds((rs) => rs.filter((x) => x.id !== r.id)); await sb.from('interview_rounds').delete().eq('id', r.id); };
  const debrief = async (r: any) => {
    setBusy('Writing your debrief…');
    try { const d = await api('/api/ai/debrief', { roundId: r.id }); onRounds((rs) => rs.map((x) => (x.id === r.id ? { ...x, debrief: d } : x))); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };
  return (
    <div role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, background: '#0007', display: 'grid', placeItems: 'center', padding: 16, zIndex: 50 }}>
      <div className="card pad" style={{ width: 'min(780px,100%)', maxHeight: '90vh', overflow: 'auto', display: 'grid', gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div><h3 style={{ fontSize: 20 }}>{job.title}</h3><span className="busy">{job.company}{job.location ? ` · ${job.location}` : ''} · applied {fmtDate(job.applied_on)} {job.url?.startsWith('https://') && <a href={job.url} target="_blank" rel="noopener noreferrer">Job posting</a>}</span></div>
          <label><span className="lbl">Current round</span><select value={stageOf(job)} onChange={(e) => onMove(e.target.value)}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <JobDetails job={job} />
        <label><span className="lbl">Job notes</span><textarea defaultValue={job.notes} onBlur={(e) => e.target.value !== job.notes && onJob({ notes: e.target.value })} style={{ minHeight: 60 }} /></label>
        <h4>Rounds</h4>
        {rounds.map((r) => (
          <div key={r.id} className="card pad" style={{ display: 'grid', gap: 8 }}>
            <div className="row">
              <input list={`rn-${job.id}`} defaultValue={r.name} placeholder="Round name" onBlur={(e) => e.target.value !== r.name && patch(r, { name: e.target.value })} style={{ flex: '1 1 160px' }} />
              <datalist id={`rn-${job.id}`}>{(loopFor(job.company)?.rounds.map((x) => x[0]) || GENERIC_ROUNDS).map((x) => <option key={x} value={x} />)}</datalist>
              <select value={r.stage} onChange={(e) => patch(r, { stage: e.target.value })} style={{ maxWidth: 170 }} aria-label="Pipeline column">{ROUNDS.map((s) => <option key={s}>{s}</option>)}</select>
              <input type="date" value={r.round_date} onChange={(e) => patch(r, { round_date: e.target.value })} style={{ maxWidth: 170 }} />
              <select value={r.outcome} onChange={(e) => patch(r, { outcome: e.target.value })} style={{ maxWidth: 150 }}>{OUTCOMES.map((s) => <option key={s}>{s}</option>)}</select>
              <input defaultValue={r.interviewer} placeholder="Interviewer(s)" onBlur={(e) => patch(r, { interviewer: e.target.value })} style={{ flex: '1 1 160px' }} />
              <button className="ghost" onClick={() => del(r)} aria-label="Delete round">×</button>
            </div>
            <textarea defaultValue={r.notes} placeholder="Notes: questions asked, how it went, what they emphasized" onBlur={(e) => e.target.value !== r.notes && patch(r, { notes: e.target.value })} style={{ minHeight: 70 }} />
            <div className="row">
              <button className="ghost" onClick={() => debrief(r)}>{r.outcome === 'Failed' ? 'Why did this fail? AI debrief' : r.outcome === 'Passed' ? 'Why did this pass? AI debrief' : 'AI debrief'}</button>
              <Link className="ghost" href={`/interview?company=${encodeURIComponent(job.company)}&role=${encodeURIComponent(job.title)}`}>Prep questions for the next round</Link>
              <Link className="ghost" href={`/mock?job=${job.id}&round=${encodeURIComponent(r.stage)}`}>Mock this round</Link>
            </div>
            {r.debrief && <div className="card pad" style={{ background: 'var(--side)', display: 'grid', gap: 6, fontSize: 14 }}>
              <b>Why it went this way</b><ul className="tip">{(r.debrief.why || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              <b>Do differently next time</b><ul className="tip">{(r.debrief.do_next || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              {r.debrief.next_focus && <p style={{ margin: 0 }}><b>Next round focus:</b> {r.debrief.next_focus}</p>}
              {!!r.debrief.prepare?.length && <><b>Questions to prepare</b><ul className="tip">{r.debrief.prepare.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>}
              {r.debrief.email && <details><summary><b>Follow-up email draft</b></summary><p style={{ whiteSpace: 'pre-line', margin: '6px 0 0' }}>{r.debrief.email}</p></details>}
            </div>}
          </div>
        ))}
        {!rounds.length && <p className="busy" style={{ margin: 0 }}>No rounds yet.</p>}
        <div className="row" style={{ justifyContent: 'space-between' }}><button className="ghost" onClick={add}>+ Add round</button><span className="busy">{busy}</span><button className="btn" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

function JobDetails({ job }: { job: any }) {
  const facts = [job.salary, job.employment_type, job.seniority && `${job.seniority} level`, job.posted_on && `posted ${fmtDate(job.posted_on)}`].filter(Boolean);
  if (!facts.length && !job.skills?.length && !job.jd) return null;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {!!facts.length && <div className="chips">{facts.map((f: string) => <span key={f} className="chip">{f}</span>)}</div>}
      {!!job.skills?.length && <div><span className="lbl">Skills they ask for</span><div className="chips" style={{ marginTop: 4 }}>{job.skills.map((s: string) => <span key={s} className="chip">{s}</span>)}</div></div>}
      {job.jd && <details><summary className="lbl" style={{ cursor: 'pointer' }}>Job description</summary><div style={{ whiteSpace: 'pre-wrap', marginTop: 8, maxHeight: 360, overflow: 'auto', fontSize: 14, lineHeight: 1.55 }}>{job.jd}</div></details>}
      {job.apply_url?.startsWith('https://') && job.apply_url !== job.url && <a href={job.apply_url} target="_blank" rel="noopener noreferrer">Apply page</a>}
    </div>
  );
}
