'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import Link from 'next/link';
import { useMember, fmtDate, today } from '@/components/member';
import { QUESTIONS } from '@/lib/content';

const STATUSES = ['Interested', 'Applied', 'Interviewing', 'Offer', 'Rejected'];
const TARGET = 10;

export default function Dashboard() {
  const m = useMember();
  const sb = supabaseBrowser();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState('');
  const [fs, setFs] = useState('');
  const [form, setForm] = useState({ title: '', company: '', location: '', status: 'Applied', applied_on: today(), notes: '' });

  const load = async () => {
    const { data } = await sb.from('jobs').select('*').order('applied_on', { ascending: false });
    setJobs(data || []);
    setLoaded(true);
  };
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data } = await sb.from('jobs').insert(form).select().single();
    if (data) setJobs([data, ...jobs]);
    setForm({ ...form, title: '', company: '', location: '', notes: '' });
  };
  const patch = async (id: string, change: any) => {
    setJobs(jobs.map((j) => (j.id === id ? { ...j, ...change } : j)));
    await sb.from('jobs').update(change).eq('id', id);
  };
  const del = async (id: string) => {
    setJobs(jobs.filter((j) => j.id !== id));
    await sb.from('jobs').delete().eq('id', id);
  };

  // Weekly counts for the last 12 weeks
  const weeks = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const end = new Date(now); end.setDate(now.getDate() - 7 * (11 - i));
      const start = new Date(end); start.setDate(end.getDate() - 7);
      const n = jobs.filter((j) => { const d = new Date(j.applied_on + 'T12:00:00'); return d > start && d <= end; }).length;
      return { label: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), n };
    });
  }, [jobs]);
  const last4 = weeks.slice(-4).reduce((a, w) => a + w.n, 0) / 4;
  const max = Math.max(TARGET, ...weeks.map((w) => w.n));
  const interviewing = jobs.filter((j) => j.status === 'Interviewing');
  const shown = jobs.filter((j) => (!fs || j.status === fs) && (!q || `${j.title} ${j.company} ${j.location} ${j.notes}`.toLowerCase().includes(q.toLowerCase())));
  const name = (m.profile?.full_name || '').split(' ')[0];
  const h = new Date().getHours();

  return (
    <>
      <h1 style={{ fontSize: 'clamp(26px,3.4vw,38px)', fontWeight: 800, margin: '4px 0 20px' }}>
        Good {h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}{name ? `, ${name}` : ''} <span style={{ color: 'var(--mute)', fontWeight: 600 }}>— here's where you stand.</span>
      </h1>
      <div className="grid">
        <div className="card stat"><span className="lbl">Applications, 12 weeks</span><b>{weeks.reduce((a, w) => a + w.n, 0)}</b><small>{jobs.length} tracked in total</small></div>
        <div className="card stat"><span className="lbl">Last 4 weeks</span><b>{last4.toFixed(1)}</b><small>per week · target {TARGET}</small></div>
        <div className="card stat"><span className="lbl">Active interviews</span><b>{interviewing.length}</b><small>{interviewing.map((j) => j.company).join(', ') || 'None yet'}</small></div>
        <div className="card stat"><span className="lbl">Membership</span><b style={{ fontSize: 22 }}>{m.active ? 'Active' : 'Not active'}</b><small>{m.profile?.function_group || 'Set your function in Profile'}</small></div>
      </div>

      <DomainPanel domain={m.profile?.function_group} />

      <div className="sec"><h2>Weekly applications</h2></div>
      <div className="card pad">
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(12,minmax(0,1fr))`, gap: 6, alignItems: 'end', height: 160 }}>
          {weeks.map((w) => (
            <div key={w.label} title={`${w.label}: ${w.n}`} style={{ display: 'grid', alignContent: 'end', height: '100%', gap: 4 }}>
              <div style={{ height: `${(w.n / max) * 130}px`, background: w.n >= TARGET ? 'var(--green)' : 'var(--pink)', borderRadius: 4, minHeight: w.n ? 4 : 0 }} />
              <small style={{ fontSize: 11, color: 'var(--mute)', textAlign: 'center' }}>{w.label}</small>
            </div>
          ))}
        </div>
        {last4 < TARGET && loaded && <p className="warn" style={{ marginBottom: 0 }}>Your last 4 weeks averaged <b>{last4.toFixed(1)}</b> a week, below the {TARGET} a week target. Submit <b>{Math.ceil(TARGET - last4)}</b> more this week to get back on pace.</p>}
      </div>

      <div className="sec"><h2>Add a job</h2></div>
      <form onSubmit={add} className="card pad grid">
        <input required placeholder="Job title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input required placeholder="Company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
        <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <input type="date" required value={form.applied_on} onChange={(e) => setForm({ ...form, applied_on: e.target.value })} />
        <button className="btn">+ Add job</button>
      </form>

      <div className="sec"><h2>Applications</h2>
        <div className="row" style={{ flex: '1 1 400px', justifyContent: 'flex-end' }}>
          <input type="search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 280 }} />
          <select value={fs} onChange={(e) => setFs(e.target.value)} style={{ maxWidth: 180 }}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
      </div>
      <div className="card scroll">
        <table>
          <thead><tr><th>Job title</th><th>Company</th><th>Location</th><th>Status</th><th>Date applied</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {shown.map((j) => (
              <tr key={j.id}>
                <td style={{ color: 'var(--pink)', fontWeight: 700 }}>{j.title}</td><td>{j.company}</td><td>{j.location}</td>
                <td><select value={j.status} onChange={(e) => patch(j.id, { status: e.target.value })} style={{ minHeight: 34, padding: '4px 8px' }}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(j.applied_on)}</td>
                <td><input defaultValue={j.notes} placeholder="Add note…" onBlur={(e) => e.target.value !== j.notes && patch(j.id, { notes: e.target.value })} style={{ border: 0, minWidth: 160 }} /></td>
                <td><button className="ghost" onClick={() => del(j.id)} aria-label="Delete job">×</button></td>
              </tr>
            ))}
            {loaded && !shown.length && <tr><td colSpan={7} className="empty">No applications yet. Add your first one above.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Today's practice for the member's domain: two domain questions and one general one, rotating daily.
function DomainPanel({ domain }: { domain?: string }) {
  if (!domain) return null;
  const day = Math.floor(Date.now() / 864e5);
  const pick = (a: typeof QUESTIONS, n: number) => (a.length ? Array.from({ length: Math.min(n, a.length) }, (_, i) => a[(day + i * 3) % a.length]) : []);
  const qs = [...pick(QUESTIONS.filter((q) => q.f === domain), 2), ...pick(QUESTIONS.filter((q) => q.f === 'All' && q.c !== 'Ask them'), 1)];
  return (
    <div className="card pad" style={{ marginTop: 18, display: 'grid', gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><span className="lbl">Your domain</span><h2 style={{ fontSize: 17, fontWeight: 800 }}>{domain} · today's practice</h2></div>
        <div className="row"><Link className="ghost" href="/questions">All {domain} questions</Link><Link className="ghost" href="/network">{domain} network</Link></div>
      </div>
      <div className="grid">
        {qs.map((q) => (
          <div key={q.q} className="card pad" style={{ background: 'var(--side)', display: 'grid', gap: 8, alignContent: 'space-between' }}>
            <span className="chip" style={{ justifySelf: 'start' }}>{q.c} · {q.t}</span>
            <b>{q.q}</b>
            <Link className="btn" style={{ justifySelf: 'start' }} href={`/interview?q=${encodeURIComponent(q.q)}`}>Practice</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
