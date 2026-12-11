'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember, Paid, api, fmtDate } from '@/components/member';

// The database only returns members of your own function group who are paying,
// so this page simply shows whatever the query returns.
export default function Network() {
  const m = useMember();
  const sb = supabaseBrowser();
  const [people, setPeople] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [onlyMatch, setOnlyMatch] = useState(false);
  const [ask, setAsk] = useState<any>(null);
  const [tab, setTab] = useState<'people' | 'inbox' | 'sent'>('people');

  useEffect(() => {
    if (!m.active || !m.profile?.function_group) return;
    sb.from('profiles').select('id,full_name,function_group,title,company,years,refer_companies,linkedin,contact_email,bio,open_to_refer').neq('id', m.id).then(({ data }) => setPeople(data || []));
    sb.from('jobs').select('id,title,company,location').then(({ data }) => setJobs(data || []));
    sb.from('referral_requests').select('*').order('created_at', { ascending: false }).then(({ data }) => setReqs(data || []));
  }, []);

  const cos = useMemo(() => new Set(jobs.map((j) => j.company.toLowerCase().trim())), [jobs]);
  const hits = (p: any) => (p.refer_companies || []).filter((c: string) => cos.has(c.toLowerCase()));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.full_name || 'A member';
  const shown = people
    .filter((p) => !q || [p.full_name, p.title, p.company, p.bio, ...(p.refer_companies || [])].join(' ').toLowerCase().includes(q.toLowerCase()))
    .filter((p) => !onlyMatch || hits(p).length)
    .sort((a, b) => hits(b).length - hits(a).length);

  if (!m.profile?.function_group)
    return <><div className="ph"><h1>Your network</h1></div><div className="card pad">Choose your function group in <Link href="/profile">Profile</Link> to join the network.</div></>;

  const inbox = reqs.filter((r) => r.to_user === m.id);
  const sent = reqs.filter((r) => r.from_user === m.id);
  const setStatus = async (id: string, status: string) => {
    setReqs(reqs.map((r) => (r.id === id ? { ...r, status } : r)));
    await sb.from('referral_requests').update({ status }).eq('id', id);
  };

  return (
    <>
      <div className="ph"><h1>Your network</h1><p>Paying members in {m.profile.function_group}, where they work, and where they can refer you.</p></div>
      <Paid what="the referral network">
        <div className="tabs">
          <button className={tab === 'people' ? 'on' : ''} onClick={() => setTab('people')}>Members ({people.length})</button>
          <button className={tab === 'inbox' ? 'on' : ''} onClick={() => setTab('inbox')}>Requests to me ({inbox.filter((r) => r.status === 'pending').length})</button>
          <button className={tab === 'sent' ? 'on' : ''} onClick={() => setTab('sent')}>Sent ({sent.length})</button>
        </div>

        {tab === 'people' && <>
          <div className="row" style={{ marginBottom: 12 }}>
            <input type="search" placeholder="Search name, company, title…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={onlyMatch} onChange={(e) => setOnlyMatch(e.target.checked)} style={{ width: 22, minHeight: 22 }} /> Can refer me at my target companies</label>
          </div>
          <div className="mgrid">
            {shown.map((p) => (
              <div key={p.id} className="card pad" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                <div><b>{p.full_name || 'Member'}</b><br /><small className="busy">{p.title} · {p.company}{p.years ? ` · ${p.years} yrs` : ''}</small></div>
                {p.bio && <small className="busy">{p.bio}</small>}
                {!!p.refer_companies?.length && <div><span className="lbl">Can refer at</span><div className="chips">{p.refer_companies.map((c: string) => <span key={c} className={`chip ${cos.has(c.toLowerCase()) ? 'hit' : ''}`}>{c}</span>)}</div></div>}
                {!!hits(p).length && <small style={{ color: 'var(--pink)', fontWeight: 700 }}>Matches {hits(p).length} compan{hits(p).length > 1 ? 'ies' : 'y'} in your tracker</small>}
                <div className="row">
                  {p.open_to_refer && <button className="btn" onClick={() => setAsk(p)}>Ask for referral</button>}
                  {p.linkedin?.startsWith('https://') && <a className="ghost" href={p.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
                </div>
              </div>
            ))}
            {!shown.length && <div className="card empty">No members match yet.</div>}
          </div>
        </>}

        {tab === 'inbox' && <div className="list">
          {inbox.map((r) => (
            <div key={r.id} className="card pad" style={{ display: 'grid', gap: 8 }}>
              <div><b>{nameOf(r.from_user)}</b> asks for a referral for <b>{r.role_title}</b> at <b>{r.company}</b> <span className="busy">· {fmtDate(r.created_at)}</span></div>
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.message}</p>
              <div className="row"><span className="chip">{r.status}</span>
                {r.status === 'pending' && <><button className="btn" onClick={() => setStatus(r.id, 'accepted')}>Accept</button><button className="ghost" onClick={() => setStatus(r.id, 'declined')}>Decline</button></>}
                {r.status === 'accepted' && <button className="btn" onClick={() => setStatus(r.id, 'referred')}>Mark as referred</button>}
              </div>
            </div>
          ))}
          {!inbox.length && <div className="card empty">No requests yet.</div>}
        </div>}

        {tab === 'sent' && <div className="list">
          {sent.map((r) => <div key={r.id} className="card pad"><b>{r.role_title}</b> at {r.company} → {nameOf(r.to_user)} <span className="chip">{r.status}</span> <span className="busy">{fmtDate(r.created_at)}</span></div>)}
          {!sent.length && <div className="card empty">You haven't sent any requests.</div>}
        </div>}

        {ask && <AskDialog person={ask} jobs={jobs} hits={hits(ask)} onClose={() => setAsk(null)} onSent={(r) => { setReqs([r, ...reqs]); setAsk(null); setTab('sent'); }} />}
      </Paid>
    </>
  );
}

function AskDialog({ person, jobs, hits, onClose, onSent }: any) {
  const m = useMember();
  const sorted = [...jobs].sort((a, b) => Number(hits.includes(b.company)) - Number(hits.includes(a.company)));
  const [jobId, setJobId] = useState(sorted[0]?.id || '');
  const job = jobs.find((j: any) => j.id === jobId);
  const [company, setCompany] = useState(job?.company || person.company);
  const [role, setRole] = useState(job?.title || '');
  const first = (person.full_name || 'there').split(' ')[0];
  const [msg, setMsg] = useState(`Hi ${first},\n\nI saw you can refer at ${company}. I'm applying for the ${role || '[role]'} role there and would be grateful if you'd consider referring me. Happy to send my resume and a short summary of fit.\n\nThank you!\n${m.profile?.full_name || ''}`);
  const [busy, setBusy] = useState('');

  const pick = (id: string) => { setJobId(id); const j = jobs.find((x: any) => x.id === id); if (j) { setCompany(j.company); setRole(j.title); } };
  const draft = async () => {
    setBusy('Drafting…');
    try { const r = await api('/api/ai/referral-draft', { recipientName: person.full_name, recipientTitle: person.title, recipientCompany: person.company, roleTitle: role, company }); setMsg(r.message); setBusy(''); }
    catch (e: any) { setBusy(e.message); }
  };
  const send = async () => {
    setBusy('Sending…');
    const { data, error } = await supabaseBrowser().from('referral_requests').insert({ to_user: person.id, company, role_title: role, message: msg }).select().single();
    if (error) setBusy(error.message); else onSent(data);
  };

  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: '#0007', display: 'grid', placeItems: 'center', padding: 16, zIndex: 50 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card pad" style={{ width: 'min(560px,100%)', display: 'grid', gap: 10 }}>
        <h3 style={{ fontSize: 20 }}>Ask {person.full_name || 'this member'} for a referral</h3>
        {!!jobs.length && <label><span className="lbl">From your tracker</span><select value={jobId} onChange={(e) => pick(e.target.value)}>{sorted.map((j: any) => <option key={j.id} value={j.id}>{j.title} · {j.company}</option>)}</select></label>}
        <div className="grid"><label><span className="lbl">Company</span><input value={company} onChange={(e) => setCompany(e.target.value)} /></label><label><span className="lbl">Role</span><input value={role} onChange={(e) => setRole(e.target.value)} /></label></div>
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} style={{ minHeight: 200 }} maxLength={2000} />
        <span className="busy">{busy}</span>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="ghost" onClick={onClose}>Cancel</button><button className="ghost" onClick={draft}>Draft with AI</button><button className="btn" onClick={send} disabled={!role || !company}>Send request</button></div>
      </div>
    </div>
  );
}
