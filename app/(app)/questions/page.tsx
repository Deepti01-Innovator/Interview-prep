'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import Link from 'next/link';
import { QUESTIONS, type BankQuestion } from '@/lib/content';
import { useMember, api } from '@/components/member';

export default function Questions() {
  const m = useMember();
  const [q, setQ] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState(m.profile?.function_group || '');
  const [l, setL] = useState('');
  const [fresh, setFresh] = useState<BankQuestion[]>([]);
  const [busy, setBusy] = useState('');
  const role = m.profile?.title ? `${m.profile.title} (${m.profile.function_group || ''})` : m.profile?.function_group || 'a senior role';

  const cats = [...new Set(QUESTIONS.map((x) => x.c))];
  const funcs = [...new Set(QUESTIONS.map((x) => x.f))].filter((x) => x !== 'All');
  const shown = useMemo(() => QUESTIONS.filter((x) => (!c || x.c === c) && (!f || x.f === f || x.f === 'All') && (!l || x.l === l || x.l === 'All') && (!q || `${x.q} ${x.t} ${x.g}`.toLowerCase().includes(q.toLowerCase()))), [q, c, f, l]);

  const ai = async (mode: 'surprise' | 'similar', base = '') => {
    if (!m.active) return setBusy('AI questions are for members.');
    setBusy(mode === 'similar' ? 'Writing a similar question…' : 'Picking a surprise…');
    try { const r = await api('/api/ai/questions', { mode, role, base }); setFresh([{ ...r.question, f: 'All', l: 'All' }, ...fresh]); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };

  const Card = ({ x, isAI }: { x: BankQuestion; isAI?: boolean }) => (
    <div className="card pad" style={{ display: 'grid', gap: 6, border: isAI ? '2px solid var(--pink)' : undefined }}>
      <div className="row" style={{ gap: 6 }}><span className="badge">{x.c}</span>{x.t && <span className="chip">{x.t}</span>}{x.f !== 'All' && <span className="chip">{x.f}</span>}{x.l !== 'All' && <span className="chip">{x.l}</span>}{isAI && <span className="chip hit">AI</span>}</div>
      <b>{x.q}</b>
      {x.g && <details><summary style={{ color: 'var(--pink)', fontWeight: 700, fontSize: 14 }}>What a strong answer covers</summary><p className="busy" style={{ margin: '6px 0 0' }}>{x.g}</p></details>}
      <div className="row"><Link className="btn" href={`/interview?q=${encodeURIComponent(x.q)}`}>Practice</Link><button className="ghost" onClick={() => ai('similar', x.q)}>Similar question</button></div>
    </div>
  );

  const [tab, setTab] = useState<'company' | 'bank'>('company');
  return (
    <>
      <div className="ph"><h1>Question bank</h1><p>Questions by company, from real member interviews and web research, plus a core bank with what a strong answer covers.</p></div>
      <div className="tabs"><button className={tab === 'company' ? 'on' : ''} onClick={() => setTab('company')}>By company</button><button className={tab === 'bank' ? 'on' : ''} onClick={() => setTab('bank')}>Core bank</button></div>
      {tab === 'company' ? <CompanyBank active={m.active} /> : <>
      <div className="row" style={{ marginBottom: 12 }}>
        <input type="search" placeholder="Search questions…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        <select value={c} onChange={(e) => setC(e.target.value)} style={{ maxWidth: 180 }}><option value="">All categories</option>{cats.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={f} onChange={(e) => setF(e.target.value)} style={{ maxWidth: 200 }}><option value="">All functions</option>{funcs.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={l} onChange={(e) => setL(e.target.value)} style={{ maxWidth: 160 }}><option value="">All levels</option>{['Mid', 'Senior', 'Executive'].map((x) => <option key={x}>{x}</option>)}</select>
      </div>
      <div className="row" style={{ marginBottom: 12 }}><button className="btn" onClick={() => ai('surprise')}>Surprise me</button><span className="busy">{busy}</span></div>
      <div className="list" style={{ marginBottom: 12 }}>{fresh.map((x, i) => <Card key={'f' + i} x={x} isAI />)}</div>
      <p className="busy">{shown.length} questions</p>
      <div className="list">{shown.map((x) => <Card key={x.q} x={x} />)}</div>
      </>}
    </>
  );
}

// Company questions grow from real member interviews and weekly web research.
function CompanyBank({ active }: { active: boolean }) {
  const sb = supabaseBrowser();
  const [jobs, setJobs] = useState<any[]>([]);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [examples, setExamples] = useState<any[]>([]);
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => { sb.from('jobs').select('company,title,status').order('applied_on', { ascending: false }).then(({ data }) => {
    setJobs(data || []); const j = (data || []).find((x: any) => x.status === 'Interviewing') || data?.[0]; if (j) { setCompany(j.company); setRole(j.title); } }); }, []);
  const load = async (c = company) => {
    if (!c.trim()) return;
    const key = c.toLowerCase().replace(/\b(inc|llc|ltd|corp|corporation|co)\b\.?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const [{ data: q }, { data: ex }] = await Promise.all([
      sb.from('company_questions').select('*').eq('company_key', key).order('interview_count', { ascending: false }).order('times_seen', { ascending: false }).limit(200),
      sb.from('answer_examples').select('id,company,role,question,answer,score,created_at').ilike('company', c.trim()).order('score', { ascending: false }).limit(20),
    ]);
    setRows(q || []); setExamples(ex || []);
  };
  useEffect(() => { if (company && active) load(company); }, [company]);
  const research = async () => {
    setBusy(`Searching the web for ${role} interview questions at ${company}… this can take a minute.`);
    try { const r = await api('/api/ai/research-questions', { company, role }); await load(); setBusy(r.skipped ? 'Researched in the last 7 days; showing the latest.' : `Added ${r.added} questions from the web.`); }
    catch (e: any) { setBusy(e.message); }
  };
  if (!active) return <div className="card pad">Company question banks are for members.</div>;
  const shown = rows.filter((r) => !src || r.source === src);
  const exFor = (q: string) => examples.filter((e) => e.question.toLowerCase().slice(0, 40) === q.toLowerCase().slice(0, 40));
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="row">
        <input list="cos" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company, e.g. Google" style={{ maxWidth: 260 }} />
        <datalist id="cos">{[...new Set(jobs.map((j) => j.company))].map((c) => <option key={c} value={c} />)}</datalist>
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role, e.g. Financial Analyst" style={{ maxWidth: 260 }} />
        <button className="btn" onClick={research} disabled={!company || !role}>Research this company</button>
      </div>
      <span className="busy">{busy}</span>
      <div className="row">
        <button className={`ghost ${!src ? 'on' : ''}`} onClick={() => setSrc('')}>All ({rows.length})</button>
        <button className={`ghost ${src === 'interview' ? 'on' : ''}`} onClick={() => setSrc('interview')}>From real interviews ({rows.filter((r) => r.source === 'interview').length})</button>
        <button className={`ghost ${src === 'web' ? 'on' : ''}`} onClick={() => setSrc('web')}>From the web ({rows.filter((r) => r.source === 'web').length})</button>
      </div>
      <div className="list">
        {shown.map((r) => (
          <div key={r.id} className="card pad" style={{ display: 'grid', gap: 6 }}>
            <div className="row" style={{ gap: 6 }}>
              <span className="badge">{r.category}</span>
              {r.interview_count > 0 && <span className="chip hit">Asked in {r.interview_count} real interview{r.interview_count > 1 ? 's' : ''}</span>}
              {r.source === 'web' && r.source_url?.startsWith('https://') && <a className="chip" href={r.source_url} target="_blank" rel="noopener noreferrer">From the web · {new URL(r.source_url).hostname.replace('www.', '')}</a>}
              {r.level === 'one level up' && <span className="chip">One level up</span>}
              {r.role && <span className="chip">{r.role}</span>}
            </div>
            <b>{r.question}</b>
            {exFor(r.question).slice(0, 1).map((e) => <details key={e.id}><summary style={{ color: 'var(--pink)', fontWeight: 700, fontSize: 14 }}>How a member answered ({e.score}/100)</summary><p className="busy" style={{ margin: '6px 0 0', whiteSpace: 'pre-line' }}>{e.answer}</p></details>)}
            <div className="row"><Link className="btn" href={`/interview?q=${encodeURIComponent(r.question)}`}>Practice</Link></div>
          </div>
        ))}
        {!shown.length && <div className="card empty">No questions for {company || 'this company'} yet. Press Research this company, or upload a real interview to add the interviewer's questions.</div>}
      </div>
      {!!examples.length && <details className="card pad"><summary><b>Strong real answers at {company} ({examples.length})</b></summary><div className="list" style={{ marginTop: 10 }}>{examples.map((e) => <div key={e.id} className="card pad"><b>{e.question}</b> <span className="score s-hi">{e.score}</span><p className="busy" style={{ margin: '6px 0 0', whiteSpace: 'pre-line' }}>{e.answer}</p></div>)}</div></details>}
    </div>
  );
}
