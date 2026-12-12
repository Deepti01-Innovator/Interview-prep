import { sc } from './member';

const DIMS = ['Structure', 'Content', 'Clarity', 'Impact', 'Delivery'];

/** Renders AI feedback on an answer or interview. All values are rendered as text. */
export default function Feedback({ f, m }: { f: any; m?: any }) {
  if (!f) return null;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="row" style={{ gap: 18 }}>
        <div><span className="lbl">Overall</span><div className="big"><span className={`score ${sc(f.overall)}`} style={{ fontSize: 'inherit', padding: '2px 10px' }}>{Number(f.overall) || 0}</span><small style={{ fontSize: 16, color: 'var(--mute)' }}> / 100</small></div></div>
        <p style={{ flex: '1 1 260px', margin: 0 }}>{f.summary}</p>
      </div>
      {m && <div className="grid">
        <div className="card pad"><span className="lbl">Words</span><br /><b>{m.words}</b></div>
        {!!m.wpm && <div className="card pad"><span className="lbl">Pace</span><br /><b>{m.wpm} wpm</b></div>}
        {!!m.secs && <div className="card pad"><span className="lbl">Length</span><br /><b>{Math.floor(m.secs / 60)}:{String(m.secs % 60).padStart(2, '0')}</b></div>}
        <div className="card pad"><span className="lbl">Filler words</span><br /><b>{m.fill}</b></div>
      </div>}
      <div className="bars">{DIMS.map((k) => { const v = Number(f.scores?.[k.toLowerCase()]) || 0; return <div key={k} className="bar"><span className="busy">{k}</span><span className="tr"><i style={{ width: `${v * 10}%` }} /></span><b>{v}/10</b></div>; })}</div>
      {f.presence && <div><h4>Camera presence</h4><p style={{ margin: 0 }}>{f.presence}</p></div>}
      <div className="grid">
        <div><h4>What went well</h4><ul className="tip">{(f.strengths || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
        <div><h4>Fix next time</h4><ul className="tip">{(f.improvements || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
      </div>
      {!!f.questions?.length && <div><h4>Question by question</h4><div className="list">{f.questions.map((q: any, i: number) => <div key={i} className="card pad"><b>{q.question}</b> <span className={`score ${sc(q.score)}`}>{Number(q.score) || 0}</span><br /><small className="busy">{q.feedback}</small>{q.better && <div style={{ marginTop: 6, fontSize: 14 }}><b>Better answer:</b> {q.better}</div>}</div>)}</div></div>}
      {f.stronger && <div><h4>A stronger answer would</h4><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{f.stronger}</p></div>}
    </div>
  );
}
