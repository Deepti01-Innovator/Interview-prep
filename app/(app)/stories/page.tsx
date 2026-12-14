'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Paid, api, sc } from '@/components/member';
import { DIMS, ANCHORS, BANDS, bandOf, gates, type Ratings } from '@/lib/scoring';

function StoryFit({ s, onTitle }: { s: any; onTitle?: (t: string) => void }) {
  const f = s.fit;
  if (!f) return null;
  const titles = [f.title, ...(f.alt_titles || [])].filter(Boolean);
  return (
    <div className="card pad" style={{ display: 'grid', gap: 10, border: '2px solid var(--pink)' }}>
      <div><span className="lbl">Suggested title</span><div className="row" style={{ marginTop: 4 }}>{titles.map((t: string) => <button key={t} className="ghost" onClick={() => onTitle?.(t)}>{t}</button>)}</div></div>
      {!!f.themes?.length && <div><span className="lbl">What it shows</span><div className="chips" style={{ marginTop: 4 }}>{f.themes.map((t: string) => <span key={t} className="chip">{t}</span>)}</div></div>}
      <div><span className="lbl">Questions this story answers ({(f.answers || []).length})</span>
        <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>{(f.answers || []).map((a: any, i: number) => (
          <div key={i} style={{ background: 'var(--side)', borderRadius: 8, padding: '10px 12px', display: 'grid', gap: 4 }}>
            <div className="row"><span className={`chipb ${a.fit === 'Strong' ? 'b-ok' : 'b-st'}`}>{a.fit} fit</span><b style={{ flex: '1 1 220px' }}>{a.q}</b><Link className="ghost" href={`/interview?q=${encodeURIComponent(a.q)}`}>Practice</Link></div>
            {a.tweak && <small className="busy">{a.tweak}</small>}
          </div>))}</div>
      </div>
    </div>
  );
}

function StoryResult({ s }: { s: any }) {
  const r: Ratings = s.ratings;
  const b = bandOf(s.score);
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="row" style={{ gap: 18 }}>
        <div><span className="lbl">Story score</span><div className="big"><span className={`score ${sc(s.score)}`} style={{ fontSize: 'inherit', padding: '2px 10px' }}>{s.score}</span><small style={{ fontSize: 16, color: 'var(--mute)' }}> / 100</small></div></div>
        <div><span className={`chipb ${b.cls}`}>{b.name}</span><br /><small className="busy">{b.desc}</small></div>
        {s.summary && <p style={{ flex: '1 1 260px', margin: 0 }}>{s.summary}</p>}
      </div>
      <div><h4 style={{ marginBottom: 6 }}>Requirements for a final story</h4>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 4 }}>{gates(r, s.score).map((g) => <li key={g.label}><b style={{ color: g.ok ? 'var(--green)' : '#d02a2a' }}>{g.ok ? '✓' : '✗'}</b> {g.label}</li>)}</ul></div>
      <div className="scroll"><table>
        <thead><tr><th>Dimension</th><th>Rating</th><th>Points</th><th>Evidence and how to improve</th></tr></thead>
        <tbody>{DIMS.map((d) => { const v = r[d.key]?.score ?? 0; const a = ANCHORS[v]; return (
          <tr key={d.key}>
            <td><b>{d.name}</b>{!!d.gate && <><br /><small style={{ color: v >= d.gate ? 'var(--green)' : '#d02a2a', fontWeight: 700 }}>Gate ≥ {d.gate}</small></>}</td>
            <td><span className={`chipb ${a.cls}`}>{v}/4 {a.name}</span></td>
            <td>{((d.weight * v) / 4).toFixed(1)} / {d.weight}</td>
            <td>{r[d.key]?.evidence && <div className="busy" style={{ fontSize: 13 }}>“{r[d.key].evidence}”</div>}{v < 4 && r[d.key]?.improve}</td>
          </tr>); })}</tbody>
      </table></div>
    </div>
  );
}

export default function Stories() {
  const sb = supabaseBrowser();
  const [tab, setTab] = useState<'build' | 'bank' | 'how'>('build');
  const [stories, setStories] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [cur, setCur] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [filter, setFilter] = useState<'all' | 'final' | 'draft'>('all');

  const load = async () => { const { data } = await sb.from('stories').select('*').order('created_at', { ascending: false }); setStories(data || []); };
  useEffect(() => { load(); }, []);

  const analyze = async () => {
    if (body.trim().split(/\s+/).length < 40) return setBusy('Paste a fuller story, at least a short paragraph.');
    setBusy('Claude is scoring your story on 9 dimensions…');
    try { const r = await api('/api/ai/score-story', { id: cur?.id, title, body }); setCur(r.story); if (!title.trim() && r.story?.title) setTitle(r.story.title); setDirty(false); load();
      setBusy(r.gates.every((g: any) => g.ok) ? 'All requirements met. You can save this as final.' : 'Saved as a draft. Fix the ✗ items and analyze again to unlock Save final story.'); }
    catch (e: any) { setBusy(e.message); }
  };
  const finalize = async () => {
    try { await api(`/api/stories/${cur.id}/final`); setBusy('Saved as a final story.'); setCur({ ...cur, is_final: true }); load(); } catch (e: any) { setBusy(e.message); }
  };
  const open = (s: any) => { setCur(s); setTitle(s.title); setBody(s.body); setDirty(false); setTab('build'); };
  const del = async (s: any) => { await sb.from('stories').delete().eq('id', s.id); setStories(stories.filter((x) => x.id !== s.id)); if (cur?.id === s.id) setCur(null); };
  const [drafts, setDrafts] = useState<any[]>([]);
  const draftFromAnswers = async () => {
    setBusy('Reading your interview answers and drafting stories…');
    try { const r = await api('/api/ai/story-from-answers', {}); setDrafts(r.stories || []); setBusy(r.stories?.length ? 'Pick a draft, fill the [add: …] gaps, then analyze it.' : 'No strong experiences found yet.'); }
    catch (e: any) { setBusy(e.message); }
  };
  const canFinal = cur && !dirty && !cur.is_final && gates(cur.ratings, cur.score).every((g) => g.ok);
  const fin = stories.filter((s) => s.is_final).length;

  return (
    <>
      <div className="ph"><h1>Master story builder</h1><p>Paste a story, get an AI score on 9 dimensions, and save it as final once it clears every requirement. Aim for 7 final stories.</p></div>
      <div className="tabs">
        <button className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>Builder</button>
        <button className={tab === 'bank' ? 'on' : ''} onClick={() => setTab('bank')}>Story bank ({fin})</button>
        <button className={tab === 'how' ? 'on' : ''} onClick={() => setTab('how')}>How scoring works</button>
      </div>

      {tab === 'build' && <Paid what="AI story scoring">
        <div style={{ display: 'grid', gap: 10 }}>
          <input placeholder="Story title, e.g. Rebuilt the ARR forecast" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
          <textarea placeholder="Paste your story here to receive feedback and suggestions for improvement" value={body} onChange={(e) => { setBody(e.target.value); setDirty(true); }} style={{ minHeight: 220 }} />
          <div className="row">
            <button className="btn" onClick={analyze}>Analyze story</button>
            <button className="ghost" onClick={draftFromAnswers}>Draft from my interview answers</button>
            {cur && <button className="btn" disabled={!canFinal} onClick={finalize}>{cur.is_final ? 'Final ✓' : 'Save final story'}</button>}
            {cur && <button className="ghost" onClick={() => { setCur(null); setTitle(''); setBody(''); setBusy(''); }}>New story</button>}
            <span className="busy">{dirty && cur ? 'Story changed. Analyze again before saving as final.' : busy}</span>
          </div>
          {!!drafts.length && <div className="list">{drafts.map((d, i) => (
            <div key={i} className="card pad" style={{ display: 'grid', gap: 6 }}>
              <b>{d.title}</b><small className="busy">Based on: {d.based_on}</small>
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{String(d.story || '').slice(0, 320)}…</p>
              {!!d.missing?.length && <small className="busy">Add before scoring: {d.missing.join('; ')}</small>}
              <div><button className="ghost" onClick={() => { setCur(null); setTitle(d.title); setBody(d.story); setDirty(true); setDrafts([]); }}>Use this draft</button></div>
            </div>))}</div>}
          {cur && <StoryFit s={cur} onTitle={async (t) => { setTitle(t); await sb.from('stories').update({ title: t }).eq('id', cur.id); setCur({ ...cur, title: t }); load(); }} />}
          {cur && <div className="card pad"><StoryResult s={cur} /></div>}
        </div>
      </Paid>}

      {tab === 'bank' && <>
        <div className="row" style={{ marginBottom: 12 }}>{(['all', 'final', 'draft'] as const).map((k) => <button key={k} className={`ghost ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{k === 'all' ? `All (${stories.length})` : k === 'final' ? `Final (${fin})` : `Drafts (${stories.length - fin})`}</button>)}</div>
        <div className="list">
          {stories.filter((s) => filter === 'all' || (filter === 'final') === s.is_final).map((s) => { const b = bandOf(s.score); return (
            <details key={s.id} className="card pad">
              <summary className="row">
                <div style={{ flex: '1 1 260px' }}><b>{s.title}</b> <span className={`chipb ${s.is_final ? 'b-ok' : 'b-mi'}`}>{s.is_final ? 'Final' : 'Draft'}</span> <span className={`chipb ${b.cls}`}>{s.score} · {b.name}</span><br /><small className="busy">{s.body.slice(0, 160)}{s.body.length > 160 ? '…' : ''}</small></div>
                <button className="ghost" onClick={(e) => { e.preventDefault(); open(s); }}>Open in builder</button>
                <button className="ghost" onClick={(e) => { e.preventDefault(); del(s); }} aria-label="Delete">×</button>
              </summary>
              <div style={{ marginTop: 12, display: 'grid', gap: 12 }}><StoryFit s={s} /><StoryResult s={s} /></div>
            </details>); })}
          {!stories.length && <div className="card empty">No stories yet.</div>}
        </div>
      </>}

      {tab === 'how' && <div style={{ display: 'grid', gap: 12 }}>
        <details className="card pad" open><summary><b style={{ fontSize: 17 }}>Score bands</b></summary>
          <div className="grid" style={{ marginTop: 10 }}>{BANDS.map((b) => <div key={b.name} className="row card pad" style={{ background: 'var(--side)' }}><span className={`chipb ${b.cls}`}>{b.name}</span><span><b>{b.range}</b><br /><small className="busy">{b.desc}</small></span></div>)}</div></details>
        <details className="card pad" open><summary><b style={{ fontSize: 17 }}>The 9 dimensions</b></summary>
          <div className="scroll" style={{ marginTop: 10 }}><table><thead><tr><th>Dimension</th><th>Weight</th><th>Gate</th></tr></thead>
            <tbody>{DIMS.map((d) => <tr key={d.key}><td><b>{d.name}</b><br /><small className="busy">{d.desc}{d.gate ? ` Required ≥ ${d.gate}/4.` : ''}</small></td><td>{d.weight}</td><td>{d.gate ? <span className="chip">Required ≥ {d.gate}/4</span> : '—'}</td></tr>)}</tbody></table></div></details>
        <details className="card pad" open><summary><b style={{ fontSize: 17 }}>0–4 scale anchors</b></summary>
          <div className="grid" style={{ marginTop: 10 }}>{ANCHORS.map((a, i) => <div key={a.name} className="row card pad" style={{ background: 'var(--side)' }}><span className={`chipb ${a.cls}`}>{i} · {a.name}</span><small>{a.desc}</small></div>)}</div></details>
        <details className="card pad" open><summary><b style={{ fontSize: 17 }}>Requirements to save a final story</b></summary>
          <p>To save a story as final you need an overall score of <b>85 or higher</b>, <b>and</b> four key dimensions (Current State, Stakeholder Management, Prioritization & Tradeoffs, Conflict) each rated <b>3 or above</b>, <b>and</b> Reflection rated at least <b>1</b>. All requirements must be met at the same time.</p>
          <p className="busy" style={{ margin: 0 }}>Each dimension earns weight × rating ÷ 4, scaled to 100. A 3/4 everywhere produces 75, not 85, because Strong means 75% of the available points. Reaching 85 takes enough 4/4 ratings as well as passing every gate.</p></details>
      </div>}
    </>
  );
}
