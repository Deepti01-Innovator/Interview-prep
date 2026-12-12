'use client';
import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember, Paid, api, sc, fmtDate } from '@/components/member';
import Feedback from '@/components/Feedback';
import RolePrep from '@/components/RolePrep';

export default function Interview() {
  const m = useMember();
  const sb = supabaseBrowser();
  const [jobs, setJobs] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [hist, setHist] = useState<any[]>([]);
  const [jobId, setJobId] = useState('');
  const [showArch, setShowArch] = useState(false);
  const [starOnly, setStarOnly] = useState(false);
  const [question, setQuestion] = useState('');
  const [hint, setHint] = useState('');

  const load = async () => {
    const [{ data: j }, { data: p }, { data: h }] = await Promise.all([
      sb.from('jobs').select('*').order('applied_on', { ascending: false }),
      sb.from('prep_plans').select('*').order('created_at', { ascending: false }),
      sb.from('practice_sessions').select('*').order('created_at', { ascending: false }),
    ]);
    setJobs(j || []); setPlans(p || []); setHist(h || []);
    if (!jobId) setJobId((j || []).find((x: any) => x.status === 'Interviewing')?.id || j?.[0]?.id || '');
  };
  useEffect(() => {
    load();
    const q = new URLSearchParams(location.search).get('q');
    if (q) { setQuestion(q.slice(0, 600)); setTimeout(() => document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' }), 300); }
  }, []);

  const job = jobs.find((j) => j.id === jobId);
  const role = job ? `${job.title} at ${job.company} (${job.location})` : 'a senior role';
  const coOf = (id: string) => jobs.find((j) => j.id === id)?.company || '';
  const best = hist.reduce((b, p) => (p.score > (b?.score ?? -1) ? p : b), null as any);
  const label = (p: any) => (p === best ? ['Best answer', 'var(--green)'] : p.score < 65 ? ['Weak', '#d02a2a'] : p.score < 80 ? ['Solid', '#b07d00'] : ['Strong', 'var(--blue)']);

  const addPlan = async () => { if (!jobId) return; const { data } = await sb.from('prep_plans').insert({ job_id: jobId }).select().single(); if (data) setPlans([data, ...plans]); };
  const planAct = async (p: any, a: string) => {
    if (a === 'dup') { const { data } = await sb.from('prep_plans').insert({ job_id: p.job_id }).select().single(); if (data) setPlans([data, ...plans]); }
    if (a === 'arch') { await sb.from('prep_plans').update({ archived: !p.archived }).eq('id', p.id); setPlans(plans.map((x) => (x.id === p.id ? { ...x, archived: !x.archived } : x))); }
    if (a === 'del') { await sb.from('prep_plans').delete().eq('id', p.id); setPlans(plans.filter((x) => x.id !== p.id)); }
  };
  const toggleStar = async (p: any) => { setHist(hist.map((x) => (x.id === p.id ? { ...x, starred: !x.starred } : x))); await sb.from('practice_sessions').update({ starred: !p.starred }).eq('id', p.id); };
  const delSession = async (p: any) => { setHist(hist.filter((x) => x.id !== p.id)); await sb.from('practice_sessions').delete().eq('id', p.id); };

  return (
    <>
      <div className="ph"><h1>Interview prep</h1><p>Prep plans for every role, AI questions, a practice studio and your history.</p></div>
      <div className="grid">
        <div className="card stat"><span className="lbl">Interview sessions</span><b>{hist.length}</b><small>{hist.filter((h) => h.starred).length} starred{hist[0] ? ` · Last attempt ${fmtDate(hist[0].created_at)}` : ''}</small></div>
        <div className="card stat"><span className="lbl">Best score</span><b>{best?.score ?? '–'}</b><small>{best?.question?.slice(0, 60) || 'No sessions yet'}</small></div>
      </div>

      <div className="sec"><h2>Your prep plans</h2>
        <div className="row">
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={showArch} onChange={(e) => setShowArch(e.target.checked)} style={{ width: 20, minHeight: 20 }} /> <span className="lbl">Show archived</span></label>
          <select value={jobId} onChange={(e) => setJobId(e.target.value)} style={{ maxWidth: 320 }}>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select>
          <button className="btn" onClick={addPlan}>+ Add job</button>
        </div>
      </div>
      <div className="grid">
        {plans.filter((p) => showArch || !p.archived).map((p) => { const j = jobs.find((x) => x.id === p.job_id); if (!j) return null; return (
          <div key={p.id} className="card pad row" style={{ opacity: p.archived ? 0.55 : 1 }}>
            <div style={{ flex: 1 }}><b>{j.title}</b><br /><small className="busy" style={{ textTransform: 'uppercase' }}>{j.company}{p.archived ? ' · archived' : ''}</small></div>
            <button className="ghost" onClick={() => setJobId(j.id)}>Use</button>
            <button className="ghost" onClick={() => planAct(p, 'dup')} aria-label="Duplicate">⧉</button>
            <button className="ghost" onClick={() => planAct(p, 'arch')}>{p.archived ? 'Restore' : 'Archive'}</button>
            <button className="ghost" onClick={() => planAct(p, 'del')} aria-label="Delete">×</button>
          </div>); })}
        {!plans.length && <div className="card empty">Pick a job and press Add job to start a prep plan.</div>}
      </div>

      <Paid what="AI interview coaching">
        {jobs.length > 0 && <RolePrep jobs={jobs} onPractice={(q, h) => { setQuestion(q); setHint(h); document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' }); }} />}
        {!jobs.length && <RolePrep jobs={[]} onPractice={(q, h) => { setQuestion(q); setHint(h); document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' }); }} />}
        <Generator role={role} onPractice={(q, h) => { setQuestion(q); setHint(h); document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' }); }} />
        <Studio role={role} job={job} jobId={jobId} uid={m.id} question={question} setQuestion={setQuestion} hint={hint} setHint={setHint} onSaved={(s) => setHist([s, ...hist])} />
        <Patterns />
      </Paid>

      <div className="sec"><h2>Practice history</h2>
        <div className="row"><button className={`ghost ${!starOnly ? 'on' : ''}`} onClick={() => setStarOnly(false)}>All ({hist.length})</button><button className={`ghost ${starOnly ? 'on' : ''}`} onClick={() => setStarOnly(true)}>★ Starred ({hist.filter((h) => h.starred).length})</button></div>
      </div>
      <div className="list">
        {hist.filter((h) => !starOnly || h.starred).map((p) => { const [t, c] = label(p); return (
          <details key={p.id} className="card pad">
            <summary className="row">
              <div style={{ flex: '1 1 260px' }}><b>{p.question}</b><br /><small><b style={{ color: c }}>{t}</b> · <span className={`score ${sc(p.score)}`}>{p.score}/100</span> · {p.round} · {fmtDate(p.created_at)}</small></div>
              {coOf(p.job_id) && <span className="chip" style={{ borderColor: 'var(--pink)', color: 'var(--pink)' }}>{coOf(p.job_id)}</span>}
              <button className="ghost" onClick={(e) => { e.preventDefault(); toggleStar(p); }} aria-label="Star">{p.starred ? '★' : '☆'}</button>
              <button className="ghost" onClick={(e) => { e.preventDefault(); delSession(p); }} aria-label="Delete">×</button>
            </summary>
            <div style={{ marginTop: 12 }}><Feedback f={p.feedback} m={p.metrics} /></div>
          </details>); })}
        {!hist.length && <div className="card empty">No practice yet.</div>}
      </div>
    </>
  );
}

function Generator({ role, onPractice }: { role: string; onPractice: (q: string, hint: string) => void }) {
  const [type, setType] = useState('Mix of all');
  const [round, setRound] = useState('Hiring manager');
  const [count, setCount] = useState(8);
  const [jd, setJd] = useState('');
  const [out, setOut] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const go = async () => {
    setBusy('Writing your questions…');
    try { const r = await api('/api/ai/questions', { mode: 'set', role, type, round, count, jd }); setOut(r.questions || []); setBusy(''); } catch (e: any) { setBusy(e.message); }
  };
  return (
    <>
      <div className="sec"><h2>Generate interview questions</h2></div>
      <div className="card pad" style={{ display: 'grid', gap: 12 }}>
        <div className="grid">
          <label><span className="lbl">Question type</span><select value={type} onChange={(e) => setType(e.target.value)}>{['Mix of all', 'Behavioral', 'Technical / functional', 'Case and modeling', 'Leadership and strategy', 'Questions to ask them'].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label><span className="lbl">Round</span><select value={round} onChange={(e) => setRound(e.target.value)}>{['Recruiter screen', 'Hiring manager', 'Panel', 'Executive / final'].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label><span className="lbl">How many</span><select value={count} onChange={(e) => setCount(+e.target.value)}>{[5, 8, 12].map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
        <label><span className="lbl">Job description or notes (optional)</span><textarea value={jd} onChange={(e) => setJd(e.target.value)} /></label>
        <div className="row"><button className="btn" onClick={go}>Generate questions</button><span className="busy">{busy}</span></div>
        <div className="list">{out.map((q, i) => (
          <div key={i} className="card pad row"><div style={{ flex: '1 1 260px' }}><span className="badge">{q.category}</span><br /><b>{q.question}</b><p className="busy" style={{ margin: '4px 0 0' }}>{q.why}</p>{q.tip && <p className="busy" style={{ margin: '4px 0 0' }}><b>Tip:</b> {q.tip}</p>}</div><button className="ghost" onClick={() => onPractice(q.question, q.tip || '')}>Practice this</button></div>
        ))}</div>
      </div>
    </>
  );
}

function Studio({ role, job, jobId, uid, question, setQuestion, hint, setHint, onSaved }: any) {
  const [mode, setMode] = useState<'live' | 'file'>('live');
  const [answer, setAnswer] = useState('');
  const [transcript, setTranscript] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [dur, setDur] = useState(0);
  const [busy, setBusy] = useState('');
  const [qBusy, setQBusy] = useState('');
  const [result, setResult] = useState<any>(null);
  const [listening, setListening] = useState(false);
  const [consent, setConsent] = useState(false);
  const [shareQ, setShareQ] = useState(true);
  const [shareA, setShareA] = useState(false);
  const rec = useRef<any>(null);
  const t0 = useRef(0);
  const spoken = useRef(0);
  const speechOK = typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const toggleMic = () => {
    if (listening) { rec.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new SR(); r.continuous = true; r.interimResults = true; r.lang = 'en-US';
    const base = answer.trim();
    r.onresult = (e: any) => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript + ' '; setAnswer((base + ' ' + s).trim()); };
    r.onend = () => { setListening(false); spoken.current += (Date.now() - t0.current) / 1000; };
    t0.current = Date.now(); r.start(); rec.current = r; setListening(true);
  };

  const newQ = async (kind: 'surprise' | 'similar') => {
    if (kind === 'similar' && !question.trim()) return setQBusy('Pick or type a question first.');
    setQBusy(kind === 'similar' ? 'Writing a similar question…' : 'Picking a surprise…');
    try { const r = await api('/api/ai/questions', { mode: kind, role, base: question }); setQuestion(r.question.q); setHint(r.question.g ? 'A strong answer covers: ' + r.question.g : ''); setAnswer(''); setResult(null); setQBusy(''); }
    catch (e: any) { setQBusy(e.message); }
  };

  const pickFile = (f: File | null) => {
    setFile(f); setDur(0); if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFileUrl(f ? URL.createObjectURL(f) : '');
  };
  const loadTranscriptFile = async (f: File | null) => {
    if (!f) return;
    const t = await f.text();
    setTranscript(t.replace(/^WEBVTT.*$/m, '').split(/\r?\n/).filter((l) => !/^\d+$/.test(l.trim()) && !/-->/.test(l) && !/^(NOTE|STYLE)/.test(l)).join('\n').replace(/<[^>]+>/g, '').replace(/\n{2,}/g, '\n').trim());
  };
  const transcribe = async () => {
    if (!file) return;
    setBusy('Uploading recording…');
    const path = `${uid}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    const { error } = await supabaseBrowser().storage.from('recordings').upload(path, file);
    if (error) return setBusy(error.message);
    setBusy('Transcribing… this can take a minute for long interviews.');
    try { const r = await api('/api/transcribe', { path }); setTranscript(r.transcript); if (r.seconds) setDur(r.seconds); setBusy('Transcript ready. Review it, then analyze.'); }
    catch (e: any) { setBusy(e.message); }
  };

  const frames = async (): Promise<string[]> => {
    if (!file?.type.startsWith('video') || !fileUrl) return [];
    const v = document.createElement('video'); v.muted = true; v.src = fileUrl; v.preload = 'auto';
    await new Promise((r) => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 8000); });
    if (!isFinite(v.duration)) return [];
    const c = document.createElement('canvas'); const w = Math.min(640, v.videoWidth || 640);
    c.width = w; c.height = Math.round((w * (v.videoHeight || 360)) / (v.videoWidth || 640));
    const out: string[] = [];
    for (let i = 1; i <= 5; i++) {
      v.currentTime = (v.duration * i) / 6;
      await new Promise((r) => { v.onseeked = r; setTimeout(r, 4000); });
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      out.push(c.toDataURL('image/jpeg', 0.7));
    }
    return out;
  };

  const analyze = async () => {
    const live = mode === 'live';
    const text = (live ? answer : transcript).trim();
    if (text.split(/\s+/).length < 20) return setBusy(live ? 'Record or type a fuller answer first.' : 'Add the transcript first.');
    if (!live && !consent) return setBusy('Confirm you had consent to record this interview.');
    if (listening) rec.current?.stop();
    setResult(null);
    try {
      const fr = live ? [] : (setBusy('Taking a few frames from your video…'), await frames());
      setBusy('Claude is reviewing…');
      const r = await api('/api/ai/score-answer', { mode: live ? 'live' : 'recording', question: live ? question : `Interview recording review${file ? ': ' + file.name : ''}`, role, transcript: text, seconds: live ? spoken.current : dur, frames: fr, jobId: jobId || null,
        company: job?.company || '', roleTitle: job?.title || '', consent: live ? false : consent, shareQuestions: shareQ, shareAnswers: shareA });
      setResult(r); if (r.session) onSaved(r.session);
      setBusy(r.shared ? `Saved. ${r.shared} interviewer question${r.shared > 1 ? 's' : ''} added to the ${job?.company} question bank, anonymized.` : 'Saved to your practice history.');
    } catch (e: any) { setBusy(e.message); }
  };

  return (
    <>
      <div className="sec" id="studio"><h2>Practice studio</h2></div>
      <div className="card pad" style={{ display: 'grid', gap: 12 }}>
        <div className="tabs" style={{ margin: 0 }}><button className={mode === 'live' ? 'on' : ''} onClick={() => setMode('live')}>Answer a question</button><button className={mode === 'file' ? 'on' : ''} onClick={() => setMode('file')}>Upload a recording</button></div>
        {mode === 'live' ? <>
          <label><span className="lbl">Question</span><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Pick one, or type the question you're practicing" /></label>
          <div className="row"><button className="ghost" onClick={() => newQ('surprise')}>Surprise question</button><button className="ghost" onClick={() => newQ('similar')}>Ask me something similar</button><span className="busy">{qBusy}</span></div>
          {hint && <p className="busy" style={{ margin: 0 }}>{hint}</p>}
          {speechOK && <div><button className="btn" onClick={toggleMic} style={listening ? { background: '#c0072f' } : {}}>{listening ? 'Stop recording' : 'Record answer'}</button></div>}
          <label><span className="lbl">Your answer {speechOK ? '(speak or type)' : '(type it)'}</span><textarea value={answer} onChange={(e) => setAnswer(e.target.value)} style={{ minHeight: 150 }} /></label>
        </> : <>
          <label><span className="lbl">Interview recording, video or audio</span><input type="file" accept="video/*,audio/*" onChange={(e) => pickFile(e.target.files?.[0] || null)} /></label>
          {fileUrl && (file?.type.startsWith('video')
            ? <video src={fileUrl} controls style={{ width: '100%', maxHeight: 340, borderRadius: 10, background: '#000' }} onLoadedMetadata={(e) => setDur((e.target as HTMLVideoElement).duration || 0)} />
            : <audio src={fileUrl} controls style={{ width: '100%' }} onLoadedMetadata={(e) => setDur((e.target as HTMLAudioElement).duration || 0)} />)}
          {file && <div><button className="ghost" onClick={transcribe}>Transcribe recording</button></div>}
          <label><span className="lbl">Or load a transcript file from Zoom, Teams or Meet (.vtt, .srt, .txt)</span><input type="file" accept=".vtt,.srt,.txt,text/plain" onChange={(e) => loadTranscriptFile(e.target.files?.[0] || null)} /></label>
          <label><span className="lbl">Transcript</span><textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} style={{ minHeight: 150 }} /></label>
          <p className="busy" style={{ margin: 0 }}>Company for this interview: <b>{job ? `${job.title} · ${job.company}` : 'pick a job in Your prep plans above'}</b></p>
          <div style={{ display: 'grid', gap: 6 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 20, minHeight: 20 }} /> Everyone in this recording agreed to be recorded (required)</label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={shareQ} onChange={(e) => setShareQ(e.target.checked)} style={{ width: 20, minHeight: 20 }} /> Add the interviewer's questions to the {job?.company || 'company'} question bank (anonymized, no answers)</label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={shareA} onChange={(e) => setShareA(e.target.checked)} style={{ width: 20, minHeight: 20 }} /> Share my strongest answers anonymously as examples for members in my domain</label>
          </div>
        </>}
        <div className="row"><button className="btn" onClick={analyze}>Analyze with AI</button><span className="busy">{busy}</span></div>
        {result && <div className="card pad"><Feedback f={result.feedback} m={result.metrics} /></div>}
      </div>
    </>
  );
}

function Patterns() {
  const [v, setV] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const go = async () => { setBusy('Looking across your sessions…'); try { setV(await api('/api/ai/patterns')); setBusy(''); } catch (e: any) { setBusy(e.message); } };
  return (
    <details className="card pad" style={{ marginTop: 24 }} open>
      <summary><b style={{ fontSize: 17 }}>Performance patterns</b></summary>
      <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
        <div className="row"><button className="ghost" onClick={go}>Find my patterns with AI</button><span className="busy">{busy}</span></div>
        {v && <>
          <p style={{ margin: 0 }}><b>Trend:</b> {v.trend}</p>
          <div className="grid"><div><h4>Keeps going well</h4><ul className="tip">{(v.strengths || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div><div><h4>Keeps going wrong</h4><ul className="tip">{(v.patterns || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div></div>
          <p style={{ margin: 0 }}><b>Fix next:</b> {v.focus}</p>
          <div><h4>Drills</h4><ul className="tip">{(v.drills || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
        </>}
      </div>
    </details>
  );
}
