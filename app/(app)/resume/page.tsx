'use client';
import { useEffect, useState } from 'react';
import { RESUMES, type SampleResume } from '@/lib/content';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Paid, api, sc } from '@/components/member';

const asText = (r: SampleResume) => [r.name, r.contact, '', 'SUMMARY', r.summary, '', 'EXPERIENCE', ...r.jobs.flatMap((j) => [`${j.t}, ${j.co} (${j.d})`, ...j.b.map((x) => '• ' + x), '']), 'SKILLS', r.skills, '', 'EDUCATION', r.edu].join('\n');

export default function Resume() {
  const [tab, setTab] = useState<'samples' | 'tailor'>('samples');
  const [i, setI] = useState(0);
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobId, setJobId] = useState('');
  const [resume, setResume] = useState('');
  const [jd, setJd] = useState('');
  const [out, setOut] = useState<any>(null);
  const [busy, setBusy] = useState('');
  useEffect(() => { supabaseBrowser().from('jobs').select('id,title,company,location').then(({ data }) => { setJobs(data || []); setJobId(data?.[0]?.id || ''); }); }, []);
  const r = RESUMES[i];

  const tailor = async () => {
    const j = jobs.find((x) => x.id === jobId);
    setBusy('Claude is tailoring your resume…');
    try { setOut(await api('/api/ai/resume-tailor', { resume, jd, role: j ? `${j.title} at ${j.company} (${j.location})` : 'the target role' })); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };

  return (
    <>
      <div className="ph"><h1>Resume</h1><p>Sample resumes by function, and an AI tailor that rewrites yours for a specific job.</p></div>
      <div className="tabs"><button className={tab === 'samples' ? 'on' : ''} onClick={() => setTab('samples')}>Samples</button><button className={tab === 'tailor' ? 'on' : ''} onClick={() => setTab('tailor')}>Tailor my resume</button></div>
      {tab === 'samples' ? <>
        <p className="busy">Sample resumes with made-up people and companies, written to show strong structure and bullets.</p>
        <div className="row" style={{ marginBottom: 10 }}>{RESUMES.map((x, k) => <button key={k} className={`ghost ${k === i ? 'on' : ''}`} onClick={() => setI(k)}>{x.f}: {x.role}</button>)}</div>
        <div className="row" style={{ marginBottom: 10 }}><button className="ghost" onClick={() => navigator.clipboard.writeText(asText(r))}>Copy text</button><button className="ghost" onClick={() => { setResume(asText(r)); setTab('tailor'); }}>Tailor this to a job</button></div>
        <div className="paper">
          <h3>{r.name}</h3><div style={{ color: '#555', margin: '2px 0 12px' }}>{r.role} · {r.contact}</div>
          <h4>Summary</h4><div>{r.summary}</div>
          <h4>Experience</h4>{r.jobs.map((j) => <div key={j.t}><div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}><b>{j.t}, {j.co}</b><span>{j.d}</span></div><ul>{j.b.map((b) => <li key={b}>{b}</li>)}</ul></div>)}
          <h4>Skills</h4><div>{r.skills}</div><h4>Education</h4><div>{r.edu}</div>
        </div>
      </> : <Paid what="AI resume tailoring">
        <div className="card pad" style={{ display: 'grid', gap: 12 }}>
          <p className="busy" style={{ margin: 0 }}>The tailor also reads what you said in your recorded interviews and your final master stories, so bullets use your real numbers.</p>
          <label><span className="lbl">Your resume (paste the text)</span><textarea value={resume} onChange={(e) => setResume(e.target.value)} style={{ minHeight: 220 }} /></label>
          <label><span className="lbl">Target job</span><select value={jobId} onChange={(e) => setJobId(e.target.value)}>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></label>
          <label><span className="lbl">Job description (optional)</span><textarea value={jd} onChange={(e) => setJd(e.target.value)} /></label>
          <div className="row"><button className="btn" onClick={tailor}>Tailor with AI</button><span className="busy">{busy}</span></div>
          {out && <div className="card pad" style={{ display: 'grid', gap: 14 }}>
            <div className="row" style={{ gap: 16 }}><div><span className="lbl">Match</span><div className="big"><span className={`score ${sc(out.match)}`} style={{ fontSize: 'inherit', padding: '2px 10px' }}>{Number(out.match) || 0}</span></div></div><p style={{ flex: '1 1 240px', margin: 0 }}>{out.verdict}</p></div>
            {!!out.from_interviews?.length && <div><h4>Taken from your real interviews and stories</h4><ul className="tip">{out.from_interviews.map((x: string, k: number) => <li key={k}>{x}</li>)}</ul></div>}
            {out.company_insight && <div><h4>What this company values</h4><p style={{ margin: 0 }}>{out.company_insight}</p></div>}
            {!!out.variants?.length && <div><h4>Three ways to pitch yourself</h4><div className="grid">{out.variants.map((x: any, k: number) => <div key={k} className="card pad" style={{ background: 'var(--side)' }}><b>{x.name}</b><br />{x.summary}</div>)}</div></div>}
            {!!out.suggestions?.length && <div><h4>Make it more real for this company</h4><ul className="tip">{out.suggestions.map((t: string, k: number) => <li key={k}>{t}</li>)}</ul></div>}
            <div><h4>Tailored summary</h4><p style={{ margin: 0 }}>{out.summary}</p></div>
            <div><h4>Rewritten bullets</h4><div className="grid">{(out.bullets || []).map((b: any, k: number) => <div key={k} className="card pad" style={{ background: 'var(--side)' }}><s className="busy">{b.before}</s><br /><b>{b.after}</b></div>)}</div></div>
            <div className="grid"><div><h4>Keywords to add, if true</h4><div className="chips">{(out.missing_keywords || []).map((k: string) => <span key={k} className="chip">{k}</span>)}</div></div><div><h4>Improvements</h4><ul className="tip">{(out.tips || []).map((t: string, k: number) => <li key={k}>{t}</li>)}</ul></div></div>
          </div>}
        </div>
      </Paid>}
    </>
  );
}
