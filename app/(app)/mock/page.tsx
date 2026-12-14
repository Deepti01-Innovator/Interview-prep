'use client';
import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember, Paid, api } from '@/components/member';
import Feedback from '@/components/Feedback';
import Avatar from '@/components/Avatar';
import { loopFor } from '@/lib/loops';

const TYPES = ['Recruiter screen', 'Hiring manager', 'Panel (3 interviewers)', 'Case study / live exercise'];
type Turn = { who: string; text: string };

// AI mock video interview: AI interviewers speak (browser voices), the candidate answers on camera,
// speech is transcribed in the browser, and the recording is saved privately with the scored result.
export default function Mock() {
  const m = useMember();
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobId, setJobId] = useState('');
  const [type, setType] = useState('Hiring manager');
  const [count, setCount] = useState(6);
  const [up, setUp] = useState(true);
  const [useCam, setUseCam] = useState(true);
  const [busy, setBusy] = useState('');
  const [S, setS] = useState<any>(null); // session
  const [answer, setAnswer] = useState('');
  const [talking, setTalking] = useState(-1);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [videoOK, setVideoOK] = useState(false);
  const [style, setStyle] = useState<'video' | 'voice'>('voice');
  const [vi, setVi] = useState<{ id: string; url: string; interviewer: string } | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const rec = useRef<any>(null);
  const voices = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    supabaseBrowser().from('jobs').select('id,title,company,status').order('applied_on', { ascending: false }).then(({ data }) => {
      setJobs(data || []);
      const p = new URLSearchParams(location.search);
      const j = (data || []).find((x: any) => x.id === p.get('job')) || (data || []).find((x: any) => x.status === 'Interviewing') || data?.[0];
      if (j) setJobId(j.id);
      const r = p.get('round') || '';
      if (r) setType(/recruit/i.test(r) ? 'Recruiter screen' : /panel/i.test(r) ? 'Panel (3 interviewers)' : /case|exercise/i.test(r) ? 'Case study / live exercise' : 'Hiring manager');
    });
    fetch('/api/video-interview/available').then((r) => r.json()).then((j) => { setVideoOK(!!j.available); if (j.available) setStyle('video'); }).catch(() => {});
    const loadV = () => { voices.current = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en')); };
    loadV(); speechSynthesis.onvoiceschanged = loadV;
    return () => { stream.current?.getTracks().forEach((t) => t.stop()); speechSynthesis.cancel(); };
  }, []);

  const say = (text: string, who: number) => new Promise<void>((res) => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const vs = voices.current; if (vs.length) u.voice = vs[(who * 3) % vs.length];
    u.rate = 1; setTalking(who);
    u.onend = u.onerror = () => { setTalking(-1); res(); };
    speechSynthesis.speak(u);
  });

  const startVideo = async () => {
    const j = jobs.find((x) => x.id === jobId);
    setBusy('Connecting you to your interviewer…'); setResult(null);
    try { const r = await api('/api/video-interview/start', { company: j?.company, role: j?.title, type, count, up, jobId: j?.id || null }); setVi(r); setBusy(''); }
    catch (e: any) { setBusy(e.message); }
  };
  const finishVideo = async () => {
    if (!vi) return;
    setBusy('Ending the call and scoring your interview… this can take a minute.');
    const j = jobs.find((x) => x.id === jobId);
    for (let k = 0; k < 24; k++) {
      try {
        const r = await api(`/api/video-interview/${vi.id}/finish`);
        if (r.ready) { setVi(null); if (r.error) { setBusy(r.error); return; } setResult({ ...r, type, co: j?.company || '' }); setBusy('Saved to your practice history.'); return; }
      } catch (e: any) { setBusy(e.message); return; }
      await new Promise((res) => setTimeout(res, 5000));
    }
    setVi(null); setBusy('Your score will appear in Interview prep → Practice history once the transcript is ready.');
  };

  const start = async () => {
    if (style === 'video') return startVideo();
    const j = jobs.find((x) => x.id === jobId);
    setBusy('Setting up your interviewers…'); setResult(null);
    try {
      if (useCam) {
        try {
          stream.current = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: true });
          if (video.current) { video.current.srcObject = stream.current; video.current.play().catch(() => {}); }
          chunks.current = [];
          recorder.current = new MediaRecorder(stream.current);
          recorder.current.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
          recorder.current.start(1000);
        } catch { setUseCam(false); }
      }
      const v = await api('/api/ai/mock', { action: 'setup', company: j?.company, role: j?.title, type, count, up });
      const s = { co: j?.company || 'the company', role: j?.title || 'the role', jobId: j?.id, panel: (v.panel || []).slice(0, 3), plan: v.questions || [], i: 0, cur: { text: v.opening, who: 0, follow: false }, tx: [{ who: v.panel?.[0]?.name || 'Interviewer', text: v.opening }] as Turn[], qa: [] as any[], follows: 0 };
      setS(s); setBusy('');
      await say(v.opening, 0);
      next(s);
    } catch (e: any) { setBusy(e.message); }
  };

  const next = async (s: any) => {
    if (s.i >= s.plan.length) return finish(s);
    const q = s.plan[s.i];
    const n = { ...s, i: s.i + 1, cur: { text: q.text, who: Math.min(q.who || 0, s.panel.length - 1), follow: false }, tx: [...s.tx, { who: s.panel[Math.min(q.who || 0, s.panel.length - 1)]?.name, text: q.text }] };
    setS(n); setAnswer('');
    await say(q.text, n.cur.who);
  };

  const mic = () => {
    if (listening) { rec.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setBusy('Speech-to-text needs Chrome or Edge; you can type your answer.'); return; }
    speechSynthesis.cancel();
    const r = new SR(); r.continuous = true; r.interimResults = true; r.lang = 'en-US';
    const base = answer.trim();
    r.onresult = (e: any) => { let t = ''; for (let k = 0; k < e.results.length; k++) t += e.results[k][0].transcript + ' '; setAnswer((base + ' ' + t).trim()); };
    r.onend = () => setListening(false);
    r.start(); rec.current = r; setListening(true);
  };

  // The candidate talks to the interviewer: a question gets an answer, and the same question stays open.
  const askInterviewer = async (text: string) => {
    if (!S || !text.trim()) return;
    rec.current?.stop();
    const tx = [...S.tx, { who: 'You', text }];
    setS({ ...S, tx }); setAnswer('');
    try {
      const r = await api('/api/ai/mock', { action: 'reply', company: S.co, role: S.role, type, interviewer: `${S.panel[S.cur.who]?.name}, ${S.panel[S.cur.who]?.title}`, question: S.cur.text, transcript: tx });
      if (r.reply) { setS((s: any) => s && ({ ...s, tx: [...s.tx, { who: s.panel[s.cur.who]?.name || 'Interviewer', text: r.reply }] })); await say(r.reply, S.cur.who); }
    } catch { setBusy('The interviewer could not answer just now.'); }
  };
  const done = async () => {
    if (!answer.trim()) return;
    if (/\?\s*$/.test(answer.trim()) && answer.trim().split(/\s+/).length <= 30) return askInterviewer(answer.trim());
    rec.current?.stop();
    const s = { ...S, tx: [...S.tx, { who: 'You', text: answer }], qa: [...S.qa, { q: S.cur.text, a: answer, follow: S.cur.follow }] };
    setS(s);
    if (!s.cur.follow && s.follows < Math.ceil(s.plan.length / 2)) {
      try {
        const v = await api('/api/ai/mock', { action: 'followup', company: s.co, role: s.role, type, interviewer: `${s.panel[s.cur.who]?.name}, ${s.panel[s.cur.who]?.title}`, question: s.cur.text, answer });
        if (v.followup) {
          const t = (v.ack ? v.ack + ' ' : '') + v.followup;
          const n = { ...s, follows: s.follows + 1, cur: { text: t, who: s.cur.who, follow: true }, tx: [...s.tx, { who: s.panel[s.cur.who]?.name, text: t }] };
          setS(n); setAnswer(''); await say(t, n.cur.who); return;
        }
      } catch { /* continue */ }
    }
    next(s);
  };

  const finish = async (s: any) => {
    speechSynthesis.cancel();
    setBusy('Scoring your interview…');
    let recordingPath: string | null = null;
    if (recorder.current && recorder.current.state !== 'inactive') {
      await new Promise<void>((res) => { recorder.current!.onstop = () => res(); recorder.current!.stop(); });
      stream.current?.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks.current, { type: recorder.current.mimeType || 'video/webm' });
      const path = `${m.id}/mock-${Date.now()}.webm`;
      const { error } = await supabaseBrowser().storage.from('recordings').upload(path, blob, { contentType: blob.type });
      if (!error) recordingPath = path;
    }
    try {
      const r = await api('/api/ai/mock', { action: 'score', company: s.co, role: s.role, type, qa: s.qa, jobId: s.jobId, recordingPath });
      setResult({ ...r, type, co: s.co }); setBusy(recordingPath ? 'Saved with your video to your practice history.' : 'Saved to your practice history.');
    } catch (e: any) { setBusy(e.message); }
    setS(null);
  };

  return (
    <>
      <div className="ph"><h1>AI mock interview</h1><p>An AI recruiter, hiring manager or panel interviews you on camera for a specific company and role, asks follow-ups, then scores every answer and shows a better one.</p></div>
      <Paid what="AI mock interviews">
        {vi && <div className="card pad" style={{ display: 'grid', gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>Live interview with {vi.interviewer}</b><button className="btn" onClick={finishVideo}>End interview and score</button></div>
          <iframe src={vi.url} allow="camera; microphone; autoplay; fullscreen; display-capture" style={{ width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 12, background: '#000' }} title="Video interview" />
          <span className="busy">{busy}</span>
        </div>}
        {!S && !vi && <div className="card pad" style={{ display: 'grid', gap: 12 }}>
          <div className="grid">
            <label><span className="lbl">Job</span><select value={jobId} onChange={(e) => setJobId(e.target.value)}>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></label>
            <label><span className="lbl">Interviewer</span><select value={type} onChange={(e) => setType(e.target.value)}>
              {(() => { const lp = loopFor(jobs.find((x) => x.id === jobId)?.company); return lp ? <optgroup label={`${lp.name} process`}>{lp.rounds.map((r) => <option key={r[0]} value={`${lp.name}: ${r[0]}`}>{r[0]}</option>)}</optgroup> : null; })()}
              <optgroup label="General">{TYPES.map((t) => <option key={t}>{t}</option>)}</optgroup>
            </select></label>
            <label><span className="lbl">Questions</span><select value={count} onChange={(e) => setCount(+e.target.value)}>{[4, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
            <label><span className="lbl">One-level-up questions</span><select value={up ? '1' : '0'} onChange={(e) => setUp(e.target.value === '1')}><option value="1">Yes</option><option value="0">No</option></select></label>
          </div>
          {videoOK && <div className="row">
            <button type="button" className={`ghost ${style === 'video' ? 'on' : ''}`} onClick={() => setStyle('video')}>Realistic video interviewer</button>
            <button type="button" className={`ghost ${style === 'voice' ? 'on' : ''}`} onClick={() => setStyle('voice')}>Illustrated interviewers (voice)</button>
          </div>}
          {style === 'video' && <p className="busy" style={{ margin: 0 }}>A lifelike AI interviewer joins a video call with you, asks the questions out loud and follows up, like a real video interview. Allow your camera and microphone when asked. Panel rounds use one interviewer who leads the panel.</p>}
          {style === 'voice' && <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={useCam} onChange={(e) => setUseCam(e.target.checked)} style={{ width: 20, minHeight: 20 }} /> Record my camera and microphone (saved privately to your account)</label>}
          <div className="row"><button className="btn" onClick={start}>Start interview</button><span className="busy">{busy}</span></div>
          <p className="busy" style={{ margin: 0, fontSize: 13 }}>The interviewers are AI characters with made-up names and use your browser's voices. Speech-to-text works in Chrome and Edge; you can always type.</p>
        </div>}

        <div className="card pad" style={{ display: S ? 'grid' : 'none', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12, alignItems: 'center' }}>
            <div className="row" style={{ justifyContent: 'center', gap: 18, padding: 14, background: 'var(--side)', borderRadius: 14 }}>
              {(S?.panel || []).map((p: any, i: number) => (
                <div key={i} style={{ display: 'grid', justifyItems: 'center', gap: 4, textAlign: 'center', width: 120 }}>
                  <Avatar i={i} name={p.name} talking={talking === i} />
                  <b style={{ fontSize: 14 }}>{p.name}</b><small className="busy">{p.title}</small>
                </div>
              ))}
            </div>
            <video ref={video} muted playsInline style={{ width: '100%', borderRadius: 12, background: '#000', display: useCam ? 'block' : 'none', transform: 'scaleX(-1)' }} />
          </div>
          <p className="busy" style={{ textAlign: 'center', margin: 0 }}>Question {Math.min(S?.i || 0, S?.plan.length || 0)} of {S?.plan.length}{S?.cur.follow ? ' · follow-up' : ''}</p>
          <p style={{ fontSize: 20, fontWeight: 700, textAlign: 'center', margin: 0 }}>{S?.cur.text}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="ghost" onClick={() => S && say(S.cur.text, S.cur.who)}>Repeat question</button>
            <button className="btn" onClick={mic} style={listening ? { background: '#c0072f' } : {}}>{listening ? 'Stop' : 'Answer with mic'}</button>
          </div>
          <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer appears here as you speak, or type it" style={{ minHeight: 120 }} />
          <p className="busy" style={{ textAlign: 'center', margin: 0, fontSize: 13 }}>You can talk to the interviewer: ask a clarifying question, ask for data, or ask them to repeat. Say or type it, then press Ask the interviewer.</p>
          <div className="row" style={{ justifyContent: 'center' }}><button className="btn" onClick={done}>Done answering</button><button className="ghost" onClick={() => askInterviewer(answer)}>Ask the interviewer</button><button className="ghost" onClick={() => S && finish({ ...S, qa: answer.trim() ? [...S.qa, { q: S.cur.text, a: answer }] : S.qa })}>End and score</button></div>
          <details><summary className="lbl">Transcript so far</summary><div className="list" style={{ marginTop: 8 }}>{(S?.tx || []).map((t: Turn, i: number) => <div key={i} style={{ background: 'var(--side)', borderRadius: 8, padding: '8px 10px', fontSize: 14 }}><b style={{ color: 'var(--pink)' }}>{t.who}:</b> {t.text}</div>)}</div></details>
        </div>

        {result && <div className="card pad" style={{ marginTop: 16, display: 'grid', gap: 12 }}>
          <div className="row"><h2 style={{ fontSize: 20 }}>{result.type} at {result.co}</h2>{result.feedback?.verdict && <span className={`chipb ${/not/i.test(result.feedback.verdict) ? 'b-no' : /border/i.test(result.feedback.verdict) ? 'b-pa' : 'b-ok'}`}>{result.feedback.verdict}</span>}</div>
          <Feedback f={result.feedback} />
        </div>}
      </Paid>
    </>
  );
}
