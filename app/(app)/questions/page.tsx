'use client';
import { useMemo, useState } from 'react';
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

  return (
    <>
      <div className="ph"><h1>Question bank</h1><p>Technical, behavioral, case and leadership questions, with what a strong answer covers.</p></div>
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
    </>
  );
}
