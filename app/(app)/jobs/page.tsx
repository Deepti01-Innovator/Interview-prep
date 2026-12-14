'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember, Paid, api, fmtDate, today } from '@/components/member';

const FIT: Record<string, string> = { Aligned: 'b-ok', Stretch: 'b-pa', Reach: 'b-no' };
const AGES: [string, number][] = [['10 minutes', 10], ['1 hour', 60], ['24 hours', 1440], ['7 days', 10080]];

export default function Jobs() {
  const m = useMember();
  const sb = supabaseBrowser();
  const [tab, setTab] = useState<'fit' | 'alerts'>('fit');
  const [jobs, setJobs] = useState<any[]>([]);
  const [resume, setResume] = useState('');
  const [path, setPath] = useState<any>(null);
  const [out, setOut] = useState<{ kind: string; job: any; v: any } | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    sb.from('jobs').select('*').order('applied_on', { ascending: false }).then(({ data }) => setJobs(data || []));
    try { setResume(localStorage.getItem('op-resume') || ''); } catch { /* storage off */ }
  }, []);
  const saveResume = (v: string) => { setResume(v); try { localStorage.setItem('op-resume', v); } catch { /* storage off */ } };

  const run = async (action: string, job?: any) => {
    setBusy(action === 'path' ? 'Reading your resume…' : action === 'fit' ? 'Checking your fit…' : action === 'cover' ? 'Writing your cover letter…' : 'Building your application pack…');
    try {
      const v = await api('/api/ai/jobs', { action, resume, jobId: job?.id });
      if (action === 'path') setPath(v); else setOut({ kind: action, job, v });
      if (action === 'fit') setJobs(jobs.map((j) => (j.id === job.id ? { ...j, fit: v } : j)));
      setBusy('');
    } catch (e: any) { setBusy(e.message); }
  };
  const markApplied = async (j: any) => {
    await sb.from('jobs').update({ stage: 'Applied', status: 'Applied', applied_on: today() }).eq('id', j.id);
    setJobs(jobs.map((x) => (x.id === j.id ? { ...x, stage: 'Applied', status: 'Applied' } : x))); setBusy(`${j.company} moved to Applied.`);
  };
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => setBusy('Copied.'), () => setBusy('Copy blocked by the browser.'));
  const list = jobs.filter((j) => ['Interested', 'Applied'].includes(j.status) || j.fit);

  return (
    <>
      <div className="ph"><h1>Jobs</h1><p>Roles you're aligned to, your fit for each job, cover letters, application packs and alerts within minutes of a new posting.</p></div>
      <div className="tabs"><button className={tab === 'fit' ? 'on' : ''} onClick={() => setTab('fit')}>Fit and apply</button><button className={tab === 'alerts' ? 'on' : ''} onClick={() => setTab('alerts')}>Job alerts</button></div>
      <Paid what="job fit, cover letters and alerts">
        {tab === 'fit' ? <>
          <div className="card pad" style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
            <label><span className="lbl">Your resume (saved on this device)</span><textarea value={resume} onChange={(e) => saveResume(e.target.value)} style={{ minHeight: 140 }} /></label>
            <div className="row"><button className="btn" onClick={() => run('path')}>Show roles I'm aligned to</button><span className="busy">{busy}</span></div>
            {path && <div style={{ display: 'grid', gap: 10 }}>
              <p style={{ margin: 0 }}><b>Where you are:</b> {path.level_now}</p>
              <div className="grid">
                <div><h4>Aligned now</h4><ul className="tip">{(path.aligned || []).map((x: any, i: number) => <li key={i}><b>{x.title}</b>: {x.why}</li>)}</ul></div>
                <div><h4>Stretch</h4><ul className="tip">{(path.stretch || []).map((x: any, i: number) => <li key={i}><b>{x.title}</b>: {x.gap}</li>)}</ul></div>
              </div>
              <div><h4>Your path to the next level</h4><ol className="tip">{(path.path || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ol></div>
              <div><h4>Search for these titles</h4><div className="chips">{(path.search_terms || []).map((x: string) => <span key={x} className="chip">{x}</span>)}</div></div>
            </div>}
          </div>
          <ImportJob onAdded={(j) => setJobs([j, ...jobs])} />
          <div className="list">
            {list.map((j) => (
              <div key={j.id} className="card pad row">
                <div style={{ flex: '1 1 240px' }}><b>{j.title}</b> {j.fit && <span className={`chipb ${FIT[j.fit.fit]}`}>{j.fit.fit} · {j.fit.score}</span>}<br /><small className="busy">{j.company}{j.location ? ` · ${j.location}` : ''} · {j.status}</small></div>
                <button className="ghost" onClick={() => run('fit', j)}>{j.fit ? 'Fit and path' : 'Check fit'}</button>
                <button className="ghost" onClick={() => run('cover', j)}>Cover letter</button>
                <button className="btn" onClick={() => run('pack', j)}>Application pack</button>
              </div>
            ))}
            {!list.length && <div className="card empty">Add jobs you're interested in on the dashboard, then check your fit here.</div>}
          </div>
          {out && <div className="card pad" style={{ marginTop: 16, display: 'grid', gap: 12 }}>
            <h3 style={{ fontSize: 18 }}>{out.kind === 'fit' ? 'Fit' : out.kind === 'cover' ? 'Cover letter' : 'Application pack'} · {out.job.title}, {out.job.company}</h3>
            {out.kind === 'fit' && <>
              <span className={`chipb ${FIT[out.v.fit]}`} style={{ justifySelf: 'start' }}>{out.v.fit} · {out.v.score}</span><p style={{ margin: 0 }}>{out.v.why}</p>
              <div className="grid"><div><h4>Where you match</h4><ul className="tip">{(out.v.strengths || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div><div><h4>Gaps</h4><ul className="tip">{(out.v.gaps || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div></div>
              <div><h4>How to close the gaps</h4><ul className="tip">{(out.v.close_gaps || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            </>}
            {out.kind === 'cover' && <>
              <p className="busy" style={{ margin: 0 }}>{out.v.angle}</p>
              <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{out.v.letter}</p>
              <div className="row"><button className="ghost" onClick={() => copy(out.v.letter)}>Copy</button></div>
            </>}
            {out.kind === 'pack' && <>
              <div className="row">{out.job.url?.startsWith('https://') ? <a className="btn" href={out.job.url} target="_blank" rel="noopener noreferrer">Open the application</a> : <span className="busy">Add the posting link to open the application from here.</span>}<button className="ghost" onClick={() => markApplied(out.job)}>Mark as applied</button></div>
              <p className="busy" style={{ margin: 0 }}>Review everything, fill in the [fill in] parts, then paste into the application and submit it yourself.</p>
              <div><h4>Resume summary</h4><p style={{ margin: 0 }}>{out.v.summary}</p><button className="ghost" onClick={() => copy(out.v.summary)}>Copy</button></div>
              <div><h4>Tailored bullets</h4><ul className="tip">{(out.v.bullets || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul><button className="ghost" onClick={() => copy((out.v.bullets || []).map((x: string) => '• ' + x).join('\n'))}>Copy</button></div>
              <div><h4>Cover letter</h4><p style={{ whiteSpace: 'pre-line', margin: 0 }}>{out.v.cover_letter}</p><button className="ghost" onClick={() => copy(out.v.cover_letter)}>Copy</button></div>
              <div><h4>Application questions</h4>{(out.v.answers || []).map((x: any, i: number) => <div key={i} style={{ marginBottom: 8 }}><b>{x.q}</b><p style={{ whiteSpace: 'pre-line', margin: '4px 0' }}>{x.a}</p><button className="ghost" onClick={() => copy(x.a)}>Copy</button></div>)}</div>
              <div><h4>Before you submit</h4><ul className="tip">{(out.v.checklist || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            </>}
          </div>}
        </> : <Alerts />}
      </Paid>
    </>
  );
}

function Alerts() {
  const sb = supabaseBrowser();
  const [searches, setSearches] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [f, setF] = useState({ keywords: '', location: '', age: 10, companies: '' });
  const load = async () => {
    const [{ data: s }, { data: mm }] = await Promise.all([
      sb.from('saved_searches').select('*').order('created_at', { ascending: false }),
      sb.from('job_matches').select('id,created_at,dismissed,job_postings(title,company,location,url,posted_at,source)').eq('dismissed', false).order('created_at', { ascending: false }).limit(100),
    ]);
    setSearches(s || []); setMatches(mm || []);
  };
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await sb.from('saved_searches').insert({ keywords: f.keywords.trim(), location: f.location.trim(), posted_within_minutes: f.age, companies: f.companies.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 50) });
    setF({ ...f, keywords: '' }); load();
  };
  const del = async (id: string) => { await sb.from('saved_searches').delete().eq('id', id); load(); };
  const dismiss = async (id: string) => { setMatches(matches.filter((x) => x.id !== id)); await sb.from('job_matches').update({ dismissed: true }).eq('id', id); };
  const track = async (p: any) => { await sb.from('jobs').insert({ title: p.title, company: p.company, location: p.location, url: p.url, status: 'Interested', stage: 'Interested', applied_on: today() }); };
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <form onSubmit={add} className="card pad" style={{ display: 'grid', gap: 10 }}>
        <p style={{ margin: 0 }}>New postings are checked every 10 minutes on the careers pages of the companies you watch (Greenhouse, Lever, Ashby) and through a job-search service, and emailed to you as they appear. LinkedIn isn't a source: it has no public jobs feed and doesn't allow automated collection.</p>
        <div className="grid">
          <label><span className="lbl">Keywords or title</span><input required value={f.keywords} onChange={(e) => setF({ ...f, keywords: e.target.value })} placeholder="e.g. FP&A Manager" /></label>
          <label><span className="lbl">Location (comma separated)</span><input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="e.g. San Francisco, Remote" /></label>
          <label><span className="lbl">Posted within</span><select value={f.age} onChange={(e) => setF({ ...f, age: +e.target.value })}>{AGES.map(([l, v]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label><span className="lbl">Companies to watch</span><input value={f.companies} onChange={(e) => setF({ ...f, companies: e.target.value })} placeholder="e.g. Google, NVIDIA, OpenAI" /></label>
        </div>
        <div><button className="btn">Save search</button></div>
      </form>
      <div className="list">{searches.map((s) => <div key={s.id} className="card pad row"><div style={{ flex: '1 1 240px' }}><b>{s.keywords}</b><br /><small className="busy">{s.location || 'Any location'} · within {AGES.find((a) => a[1] === s.posted_within_minutes)?.[0] || s.posted_within_minutes + ' min'}{s.companies?.length ? ` · watching ${s.companies.join(', ')}` : ''}</small></div><button className="ghost" onClick={() => del(s.id)}>Delete</button></div>)}</div>
      <div className="sec" style={{ margin: '8px 0 0' }}><h2>New matches</h2><span className="busy">Refreshes every minute</span></div>
      <div className="list">
        {matches.map((x) => { const p = x.job_postings; if (!p) return null; return (
          <div key={x.id} className="card pad row">
            <div style={{ flex: '1 1 260px' }}><b>{p.title}</b><br /><small className="busy">{p.company} · {p.location || 'Location not listed'} · found {fmtDate(x.created_at)} · via {p.source}</small></div>
            <a className="btn" href={p.url} target="_blank" rel="noopener noreferrer">View posting</a>
            <button className="ghost" onClick={() => track(p)}>Track</button>
            <button className="ghost" onClick={() => dismiss(x.id)}>Dismiss</button>
          </div>); })}
        {!matches.length && <div className="card empty">No new matches yet. Matches appear within about 10 minutes of a posting going live.</div>}
      </div>
    </div>
  );
}

function ImportJob({ onAdded }: { onAdded: (j: any) => void }) {
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState('');
  const [working, setWorking] = useState(false);
  const [showText, setShowText] = useState(false);
  const linkedin = /linkedin\.com|lnkd\.in/i.test(url);
  const enoughText = text.trim().split(/\s+/).length >= 30;
  const go = async () => {
    setWorking(true); setBusy(url ? 'Reading the posting from the link…' : 'Reading the posting…');
    try { const r = await api('/api/ai/import-job', { text: showText ? text : '', url }); onAdded(r.job); setText(''); setUrl(''); setShowText(false); setBusy(`Added ${r.job.title} at ${r.job.company}, with the full job description.`); }
    catch (e: any) { setBusy(e.message); if (/paste/i.test(e.message)) setShowText(true); }
    setWorking(false);
  };
  return (
    <div className="card pad" style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
      <b style={{ fontSize: 17 }}>Add a job from a link</b>
      <p className="busy" style={{ margin: 0 }}>Paste the link to any job posting: a company careers page, Greenhouse, Lever, Ashby, Workday or most job boards. We fill in the title, company, location, pay, job type, level, skills and the full job description.</p>
      <input type="url" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://… job posting link" />
      {linkedin && <div className="note">LinkedIn doesn't allow other websites to read its pages. On the LinkedIn posting, click the Offerpath browser extension and "Save this job", or copy the posting text into the box below. If it says "Apply on company website", paste that link instead.</div>}
      {(showText || linkedin) ? <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the job posting text" style={{ minHeight: 110 }} />
        : <button className="link" style={{ justifySelf: 'start' }} onClick={() => setShowText(true)}>Or paste the posting text instead</button>}
      <div className="row"><button className="btn" onClick={go} disabled={working || (linkedin ? !enoughText : !url && !enoughText)}>{working ? 'Reading…' : 'Add job'}</button><span className="busy" role="status">{busy}</span></div>
    </div>
  );
}
