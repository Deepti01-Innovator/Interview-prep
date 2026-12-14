'use client';
import { useEffect, useRef, useState } from 'react';
import { Paid, api, sc, useMember } from '@/components/member';
import { pyBoot, pyRun, PY_RUN, SQL_RUN, SQL_SEED_EMP, SQL_SEED_ORD } from '@/lib/pyrunner';

type Mode = 'js' | 'py' | 'sql' | 'case';
type Prob = { id?: string; mode: Mode; seed?: string; expectRows?: any[][]; title: string; level?: string; prompt: string; fn?: string; starter?: string; tests?: { args: any[]; expect: any }[]; evaluation?: string[]; gen?: boolean };
const PROBS: Prob[] = [
  { id: 'rev', mode: 'js', title: 'Monthly revenue rollup', level: 'Easy', fn: 'monthlyRevenue', prompt: 'Given orders {date:"YYYY-MM-DD", amount, status:"paid"|"refunded"}, return an object mapping "YYYY-MM" to the total of paid amounts, rounded to 2 decimals.', starter: 'function monthlyRevenue(orders) {\n  // your code\n}\n', tests: [{ args: [[{ date: '2026-01-05', amount: 100, status: 'paid' }, { date: '2026-01-20', amount: 50.5, status: 'paid' }, { date: '2026-02-01', amount: 30, status: 'refunded' }, { date: '2026-02-03', amount: 20, status: 'paid' }]], expect: { '2026-01': 150.5, '2026-02': 20 } }, { args: [[]], expect: {} }] },
  { id: 'topk', mode: 'js', title: 'Top K frequent items', level: 'Medium', fn: 'topK', prompt: 'Return the k most frequent values in nums, most frequent first; break ties by the smaller value.', starter: 'function topK(nums, k) {\n  // your code\n}\n', tests: [{ args: [[1, 1, 1, 2, 2, 3], 2], expect: [1, 2] }, { args: [[4, 4, 5, 5, 6], 2], expect: [4, 5] }, { args: [[7], 1], expect: [7] }] },
  { id: 'merge', mode: 'js', title: 'Merge overlapping intervals', level: 'Medium', fn: 'merge', prompt: 'Merge overlapping [start, end] intervals and return them sorted by start. Touching intervals merge.', starter: 'function merge(intervals) {\n  // your code\n}\n', tests: [{ args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expect: [[1, 6], [8, 10], [15, 18]] }, { args: [[[1, 4], [4, 5]]], expect: [[1, 5]] }, { args: [[]], expect: [] }] },
  { id: 'paren', mode: 'js', title: 'Valid brackets', level: 'Easy', fn: 'isValid', prompt: 'Return true if every bracket in s ((), [], {}) is closed in the right order.', starter: 'function isValid(s) {\n  // your code\n}\n', tests: [{ args: ['()[]{}'], expect: true }, { args: ['(]'], expect: false }, { args: ['{[]}'], expect: true }, { args: ['(('], expect: false }] },
  { id: 'pyrev', mode: 'py', title: 'Monthly revenue rollup', level: 'Easy', fn: 'monthly_revenue', prompt: 'Given a list of orders as dicts {"date": "YYYY-MM-DD", "amount": float, "status": "paid" | "refunded"}, return a dict mapping "YYYY-MM" to the total of paid amounts, rounded to 2 decimals.', starter: 'def monthly_revenue(orders):\n    # your code\n    pass\n', tests: [{ args: [[{ date: '2026-01-05', amount: 100, status: 'paid' }, { date: '2026-01-20', amount: 50.5, status: 'paid' }, { date: '2026-02-01', amount: 30, status: 'refunded' }, { date: '2026-02-03', amount: 20, status: 'paid' }]], expect: { '2026-01': 150.5, '2026-02': 20 } }, { args: [[]], expect: {} }] },
  { id: 'pytopk', mode: 'py', title: 'Top K frequent items', level: 'Medium', fn: 'top_k', prompt: 'Return the k most frequent values in nums, most frequent first; break ties by the smaller value.', starter: 'def top_k(nums, k):\n    # your code\n    pass\n', tests: [{ args: [[1, 1, 1, 2, 2, 3], 2], expect: [1, 2] }, { args: [[4, 4, 5, 5, 6], 2], expect: [4, 5] }, { args: [[7], 1], expect: [7] }] },
  { id: 'pymov', mode: 'py', title: 'Moving average of revenue', level: 'Easy', fn: 'moving_average', prompt: 'Given a list of numbers and a window size w, return the averages of each full window, rounded to 2 decimals.', starter: 'def moving_average(values, w):\n    # your code\n    pass\n', tests: [{ args: [[10, 20, 30, 40], 2], expect: [15, 25, 35] }, { args: [[1, 2, 3], 3], expect: [2] }, { args: [[5], 2], expect: [] }] },
  { id: 'sql1', mode: 'sql', title: 'Second-highest salary by department', level: 'Medium', prompt: 'Table employees(id, name, department, salary). Return each department and its second-highest distinct salary, ordered by department (NULL if there is none).', starter: '-- your SQL (SQLite)\nSELECT ', seed: SQL_SEED_EMP, expectRows: [['Eng', 150], ['Finance', 90], ['Sales', null]] },
  { id: 'sql2', mode: 'sql', title: 'Monthly paid revenue', level: 'Easy', prompt: 'Table orders(id, order_date "YYYY-MM-DD", amount, status). Return month ("YYYY-MM") and total paid amount, ordered by month.', starter: '-- your SQL (SQLite)\nSELECT ', seed: SQL_SEED_ORD, expectRows: [['2026-01', 150.5], ['2026-02', 20], ['2026-03', 75.25]] },
  { id: 'case1', mode: 'case', title: 'Forecast miss', level: 'Medium', prompt: 'Q3 revenue came in at $48.2M vs a $52.0M plan. New business $9.1M (plan $11.5M), expansion $6.4M (plan $6.0M), renewals $32.7M (plan $34.5M). Churned ARR $2.9M vs $1.6M planned.\n\nWalk the CFO through what happened, what is recurring, and what you would change in the Q4 forecast. Show your numbers.', starter: 'Your answer:\n' },
];
const canon = (v: any) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o: any, k) => ((o[k] = x[k]), o), {}) : x));

// Runs the candidate's JavaScript in a Web Worker with a 3-second limit, so the page can't hang.
function runTests(code: string, fn: string, tests: Prob['tests']): Promise<any> {
  return new Promise((res) => {
    const src = `onmessage=e=>{const{code,fn,tests}=e.data;let f;try{f=new Function(code+';return '+fn+';')()}catch(err){postMessage({error:'Code error: '+err.message});return}
const canon=${canon.toString()};const out=[];for(const t of tests){try{const got=f(...JSON.parse(JSON.stringify(t.args)));out.push({ok:canon(got)===canon(t.expect),got:JSON.stringify(got)})}catch(err){out.push({ok:false,got:'Error: '+err.message})}}postMessage({out})}`;
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    const to = setTimeout(() => { w.terminate(); res({ error: 'Timed out after 3 seconds. Check for an infinite loop.' }); }, 3000);
    w.onmessage = (e) => { clearTimeout(to); w.terminate(); res(e.data); };
    w.onerror = (e) => { clearTimeout(to); w.terminate(); res({ error: e.message || 'Code error' }); };
    w.postMessage({ code, fn, tests });
  });
}

export default function Coding() {
  const m = useMember();
  const [mode, setMode] = useState<Mode>('js');
  const [pick, setPick] = useState('rev');
  const [diff, setDiff] = useState('Medium');
  const [mins, setMins] = useState(30);
  const [p, setP] = useState<Prob | null>(null);
  const [code, setCode] = useState('');
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [tests, setTests] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const [chat, setChat] = useState<{ who: string; text: string }[]>([]);
  const [ask, setAsk] = useState('');
  const talk = async (text: string, hint = false) => {
    if (!p || !text.trim()) return;
    const next = [...chat, { who: 'You', text }];
    setChat(next); setAsk('');
    try { const r = await api('/api/ai/exercise', { action: 'chat', mode: p.mode, title: p.title, prompt: p.prompt, seed: p.seed, answer: code, chat: next, hint }); setChat([...next, { who: 'Interviewer', text: r.reply || 'Make a reasonable assumption and state it.' }]); }
    catch { setChat([...next, { who: 'Interviewer', text: '(The interviewer could not answer just now.)' }]); }
  };
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  useEffect(() => { setPick(PROBS.find((x) => x.mode === mode)?.id || ''); }, [mode]);

  const load = (x: Prob) => { setChat([]); setP(x); setCode(x.starter || ''); setT0(Date.now()); setTests(null); setReview(null); if (x.mode === 'py' || x.mode === 'sql') pyBoot().catch(() => {}); };
  const gen = async () => {
    setBusy('Writing an exercise for your target role…');
    try {
      const v = await api('/api/ai/exercise', { action: 'generate', mode, difficulty: diff, role: m.profile?.title ? `${m.profile.title} (${m.profile.function_group || ''})` : m.profile?.function_group });
      const x: Prob = { mode, gen: true, level: diff, title: v.title, prompt: v.prompt, fn: v.fn, evaluation: v.evaluation, starter: v.starter || (mode === 'sql' ? '-- your SQL (SQLite)\nSELECT ' : 'Your answer:\n') };
      // Run the AI's reference solution to compute expected answers, so generated tests are checked, not trusted
      if ((mode === 'js' || mode === 'py') && v.solution && Array.isArray(v.tests)) {
        setBusy('Checking the tests against a reference solution…');
        const blank = v.tests.map((t: any) => ({ args: t.args, expect: null }));
        const r = mode === 'js' ? await runTests(v.solution, v.fn, blank) : await pyRun({ script: PY_RUN, code: v.solution, fn: v.fn, tests: blank }, 20000);
        if (r && !r.error && r.out.every((o: any) => !/^Error/.test(o.got))) x.tests = v.tests.map((t: any, i: number) => ({ args: t.args, expect: JSON.parse(r.out[i].got) }));
      }
      if (mode === 'sql' && v.seed && v.solution) {
        x.seed = v.seed; setBusy('Checking the expected result…');
        const r = await pyRun({ script: SQL_RUN, code: v.solution.replace(/;\s*$/, ''), seed: v.seed, expect: null }, 20000);
        if (r && !r.error) x.expectRows = r.rows;
      }
      load(x); setBusy('');
    }
    catch (e: any) { setBusy(e.message); }
  };
  const run = async () => {
    if (!p) return null;
    let r: any = null;
    if (p.mode === 'js' && p.tests && p.fn) r = await runTests(code, p.fn, p.tests);
    else if (p.mode === 'py' && p.tests && p.fn) { setTests({ loading: true }); r = await pyRun({ script: PY_RUN, code, fn: p.fn, tests: p.tests }); }
    else if (p.mode === 'sql') { setTests({ loading: true }); r = await pyRun({ script: SQL_RUN, code: code.replace(/;\s*$/, ''), seed: p.seed || '', expect: p.expectRows ?? null }); r = r && { ...r, sql: true }; }
    setTests(r); return r;
  };
  const submit = async () => {
    if (!p) return;
    const r = p.mode !== 'case' ? await run() : null;
    setBusy('Reviewing like an interviewer would…');
    try {
      const v = await api('/api/ai/exercise', { action: 'review', mode: p.mode, title: p.title, prompt: p.prompt, answer: code, minutes: mins, minutesUsed: Math.round((Date.now() - t0) / 60000), chat, tests: !r || r.error ? '' : r.sql ? (r.ok === null ? 'query ran' : r.ok ? 'query returned the correct rows' : 'query returned incorrect rows') : `${r.out.filter((x: any) => x.ok).length}/${r.out.length} passed` });
      setReview(v); setBusy('Saved to your practice history.');
    } catch (e: any) { setBusy(e.message); }
  };
  const left = p ? Math.max(0, mins * 60 - Math.round((now - t0) / 1000)) : 0;

  return (
    <>
      <div className="ph"><h1>Coding and live exercises</h1><p>Practice the technical round under time: JavaScript problems with tests that run here, SQL, or a case and modeling exercise, reviewed by AI like an interviewer.</p></div>
      <Paid what="coding and case exercises">
        <div className="card pad" style={{ display: 'grid', gap: 12 }}>
          <div className="grid">
            <label><span className="lbl">Exercise type</span><select value={mode} onChange={(e) => setMode(e.target.value as any)}><option value="js">Coding: JavaScript (runs here)</option><option value="py">Coding: Python (runs here)</option><option value="sql">SQL (runs here on SQLite)</option><option value="case">Case / modeling (AI-reviewed)</option></select></label>
            <label><span className="lbl">Problem</span><select value={pick} onChange={(e) => setPick(e.target.value)}>{PROBS.filter((x) => x.mode === mode).map((x) => <option key={x.id} value={x.id}>{x.title} · {x.level}</option>)}</select></label>
            <label><span className="lbl">Difficulty (generated)</span><select value={diff} onChange={(e) => setDiff(e.target.value)}>{['Easy', 'Medium', 'Hard'].map((x) => <option key={x}>{x}</option>)}</select></label>
            <label><span className="lbl">Time limit</span><select value={mins} onChange={(e) => setMins(+e.target.value)}>{[20, 30, 45].map((x) => <option key={x} value={x}>{x} minutes</option>)}</select></label>
          </div>
          <div className="row"><button className="btn" onClick={() => { const x = PROBS.find((y) => y.id === pick); if (x) load(x); }}>Start exercise</button><button className="ghost" onClick={gen}>Generate one for my target role</button><span className="busy">{busy}</span></div>
        </div>
        {p && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 14, marginTop: 16 }}>
          <div className="card pad" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <span className="lbl">{p.mode === 'js' ? 'Coding · JavaScript' : p.mode === 'py' ? 'Coding · Python' : p.mode === 'sql' ? 'SQL · SQLite' : 'Case / modeling'}{p.level ? ` · ${p.level}` : ''}{p.gen ? ' · AI-generated' : ''}</span>
            <h3 style={{ fontSize: 19 }}>{p.title}</h3><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{p.prompt}</p>
            {p.tests && <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--side)', padding: 10, borderRadius: 8, fontSize: 13 }}>{p.tests.slice(0, 2).map((t) => `${p.fn}(${t.args.map((a) => JSON.stringify(a)).join(', ')}) → ${JSON.stringify(t.expect)}`).join('\n')}</pre>}
            {p.seed && <details><summary><b>Table data</b></summary><pre style={{ whiteSpace: 'pre-wrap', background: 'var(--side)', padding: 10, borderRadius: 8, fontSize: 13 }}>{p.seed}</pre></details>}
            {(p.mode === 'py' || p.mode === 'sql') && <p className="busy" style={{ margin: 0, fontSize: 13 }}>Runs in your browser with real Python (Pyodide). The first run takes a few seconds to load.</p>}
            {!!p.evaluation?.length && <div><b>How it's scored</b><ul className="tip">{p.evaluation.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          </div>
          <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 20, color: left < 120 ? '#d02a2a' : undefined }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left</b><span className="row">{p.mode !== 'case' && <button className="ghost" onClick={run}>{p.mode === 'sql' ? 'Run query' : 'Run tests'}</button>}<button className="btn" onClick={submit}>Submit for review</button></span></div>
            <textarea ref={area} value={code} spellCheck={false} onChange={(e) => setCode(e.target.value)} style={{ minHeight: 340, font: '14px/1.5 ui-monospace,Menlo,Consolas,monospace', tabSize: 2 }}
              onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const t = e.currentTarget, s = t.selectionStart; const v = code.slice(0, s) + '  ' + code.slice(t.selectionEnd); setCode(v); requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 2; }); } }} />
            <div className="card pad" style={{ display: 'grid', gap: 8 }}>
              <b>Ask the interviewer</b>
              <span className="busy" style={{ fontSize: 13 }}>Like a real live exercise: ask clarifying questions, check assumptions, ask for data, or ask for a hint. How you communicate counts in the review.</span>
              <div style={{ display: 'grid', gap: 6, maxHeight: 260, overflow: 'auto', fontSize: 14 }}>
                {chat.map((m, i) => <div key={i} style={{ background: m.who === 'You' ? 'var(--pinks)' : 'var(--side)', borderRadius: 8, padding: '8px 10px', justifySelf: m.who === 'You' ? 'end' : 'start', maxWidth: '90%' }}><b>{m.who}:</b> {m.text}</div>)}
                {!chat.length && <span className="busy" style={{ fontSize: 13 }}>No questions yet.</span>}
              </div>
              <div className="row"><input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); talk(ask); } }} placeholder="e.g. Can the input be empty?" style={{ flex: '1 1 220px' }} /><button className="btn" onClick={() => talk(ask)}>Ask</button><button className="ghost" onClick={() => talk('Could I get a hint?', true)}>Hint</button></div>
            </div>
            {tests?.loading && <div className="card pad busy">Running…</div>}
            {tests?.sql && !tests.error && <div className="card pad" style={{ fontSize: 14, display: 'grid', gap: 8 }}>
              <b style={{ color: tests.ok === false ? '#d02a2a' : tests.ok ? 'var(--green)' : undefined }}>{tests.ok === null || tests.ok === undefined ? 'Query ran' : tests.ok ? '✓ Correct result' : '✗ Result does not match the expected rows'} <span className="busy">· {tests.count} rows</span></b>
              <div className="scroll"><table><thead><tr>{tests.cols.map((c: string) => <th key={c}>{c}</th>)}</tr></thead><tbody>{tests.rows.map((r: any[], i: number) => <tr key={i}>{r.map((x, k) => <td key={k}>{x === null ? <i>NULL</i> : String(x)}</td>)}</tr>)}</tbody></table></div>
            </div>}
            {tests && !tests.loading && !tests.sql && <div className="card pad" style={{ fontSize: 14 }}>{tests.error ? <b style={{ color: '#d02a2a' }}>{tests.error}</b> : <><b>{tests.out.filter((x: any) => x.ok).length} of {tests.out.length} tests passed</b>{tests.out.map((x: any, i: number) => <div key={i}><b style={{ color: x.ok ? 'var(--green)' : '#d02a2a' }}>{x.ok ? '✓' : '✗'}</b> {p.fn}({p.tests![i].args.map((a) => JSON.stringify(a)).join(', ')}) → expected {JSON.stringify(p.tests![i].expect)}{x.ok ? '' : `, got ${x.got}`}</div>)}</>}</div>}
            {tests?.stdout && <details><summary className="lbl">Printed output</summary><pre style={{ whiteSpace: 'pre-wrap', background: 'var(--side)', padding: 10, borderRadius: 8, fontSize: 13 }}>{tests.stdout}</pre></details>}
            {review && <div className="card pad" style={{ display: 'grid', gap: 8 }}>
              <div className="row"><span className={`score ${sc(+review.score)}`} style={{ fontSize: 22, padding: '2px 10px' }}>{+review.score || 0}</span><span className={`chipb ${/no/i.test(review.verdict) ? 'b-no' : /border/i.test(review.verdict) ? 'b-pa' : 'b-ok'}`}>{review.verdict}</span></div>
              <p style={{ margin: 0 }}><b>Correctness:</b> {review.correct}</p><p style={{ margin: 0 }}><b>{p.mode === 'case' ? 'Rigor' : 'Complexity'}:</b> {review.complexity}</p><p style={{ margin: 0 }}>{review.interviewer_view}</p>
              <div className="grid"><div><h4>Strengths</h4><ul className="tip">{(review.strengths || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div><div><h4>Improve</h4><ul className="tip">{(review.improvements || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div></div>
              <div><h4>Better {p.mode === 'case' ? 'answer' : 'solution'}</h4><pre style={{ whiteSpace: 'pre-wrap', background: 'var(--side)', padding: 10, borderRadius: 8, fontSize: 13 }}>{review.better}</pre></div>
              <div><h4>Likely follow-ups</h4><ul className="tip">{(review.followups || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
            </div>}
          </div>
        </div>}
      </Paid>
    </>
  );
}
