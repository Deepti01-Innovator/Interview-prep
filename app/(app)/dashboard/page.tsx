'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember } from '@/components/member';
import { QUESTIONS } from '@/lib/content';

const TARGET = 10;

// Home: next steps, four big actions, a few numbers, and today's practice for the member's domain.
export default function Home() {
  const m = useMember();
  const [d, setD] = useState<{ jobs: any[]; practice: any[]; stories: any[] } | null>(null);
  useEffect(() => {
    const sb = supabaseBrowser();
    Promise.all([
      sb.from('jobs').select('id,status,applied_on,fit,cover_letter,app_pack'),
      sb.from('practice_sessions').select('score,created_at').order('created_at', { ascending: false }).limit(20),
      sb.from('stories').select('is_final'),
    ]).then(([j, p, s]) => setD({ jobs: j.data || [], practice: p.data || [], stories: s.data || [] }));
  }, []);

  const name = (m.profile?.full_name || '').split(' ')[0];
  const hour = new Date().getHours();
  const jobs = d?.jobs || [], practice = d?.practice || [], stories = d?.stories || [];
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = jobs.filter((j) => new Date(j.applied_on + 'T12:00:00') >= monday).length;
  const recent = practice.slice(0, 5);
  const avg = recent.length ? Math.round(recent.reduce((a, p) => a + p.score, 0) / recent.length) : null;
  const finals = stories.filter((s) => s.is_final).length;
  const steps: [boolean, string, string, string, string][] = [
    [!!m.profile?.resume_path, 'Upload your resume', '/profile', 'Upload', 'Update'],
    [jobs.length > 0, 'Add a job you want', '/jobs', 'Add', 'Add another'],
    [jobs.some((j) => j.fit || j.cover_letter || j.app_pack), 'Check your fit for a job', '/jobs', 'Check', 'Check another'],
    [stories.length > 0, 'Write your first interview story', '/stories', 'Write', 'Write another'],
    [practice.length > 0, 'Do a practice interview', '/mock', 'Start', 'Practice again'],
  ];
  const done = steps.filter((s) => s[0]).length;
  const tiles: [string, string, string][] = [
    ['/jobs', 'Find jobs and apply', 'Check your fit, get a cover letter and an application pack.'],
    ['/pipeline', 'Track my applications', 'See every job by interview round, with notes.'],
    ['/mock', 'Practice an interview', 'An AI interviewer asks questions and scores you.'],
    ['/resume', 'Improve my resume', 'Tailor it to a company in a minute.'],
  ];

  return (
    <>
      <span className="lbl">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
      <h1 style={{ fontSize: 'clamp(26px,3vw,34px)', fontWeight: 800, margin: '2px 0 20px' }}>Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}{name ? `, ${name}` : ''}</h1>

      {d && <div className="card pad" style={{ marginBottom: 18 }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>{done === steps.length ? 'Keep going' : 'Your next steps'} <small className="busy">· {done} of {steps.length} done</small></h2>
        {steps.map(([ok, label, href, cta, again], i) => (
          <Link key={label} href={href} className="row" style={{ padding: '10px 4px', borderTop: i ? '1px solid var(--line)' : 0, textDecoration: 'none', color: 'var(--ink)' }}>
            <span style={{ width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14, border: ok ? 0 : '2px solid var(--line)', background: ok ? 'var(--pink)' : 'transparent', color: ok ? '#fff' : 'inherit' }}>{ok ? '✓' : i + 1}</span>
            <span style={{ flex: 1 }}>{label}</span>
            <b style={{ color: 'var(--pink)', fontSize: 14 }}>{ok ? again : cta} →</b>
          </Link>
        ))}
      </div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14, marginBottom: 18 }}>
        {tiles.map(([href, t, s]) => (
          <Link key={href} href={href} className="card" style={{ padding: 20, display: 'grid', gap: 6, textDecoration: 'none', color: 'var(--ink)' }}>
            <b style={{ fontSize: 18 }}>{t}</b><span className="busy">{s}</span>
          </Link>
        ))}
      </div>

      <div className="grid" style={{ marginBottom: 18 }}>
        <div className="card stat"><span className="lbl">This week</span><b>{week}<small style={{ fontSize: 15 }}> / {TARGET}</small></b><small>{week >= TARGET ? 'Weekly target hit' : `${TARGET - week} more to hit target`}</small></div>
        <div className="card stat"><span className="lbl">Interviews</span><b>{jobs.filter((j) => j.status === 'Interviewing').length}</b><small>active now</small></div>
        <div className="card stat"><span className="lbl">Practice score</span><b>{avg ?? '–'}</b><small>{avg === null ? 'No practice yet' : `Average of last ${recent.length}`}</small></div>
        <div className="card stat"><span className="lbl">Final stories</span><b>{finals}<small style={{ fontSize: 15 }}> / 7</small></b><small>{finals >= 7 ? 'Fully prepped' : `${7 - finals} to go`}</small></div>
      </div>

      <DomainPanel domain={m.profile?.function_group} />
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
    <div className="card pad" style={{ display: 'grid', gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><span className="lbl">Your domain</span><h2 style={{ fontSize: 17, fontWeight: 800 }}>{domain} · today's practice</h2></div>
        <Link className="ghost" href="/questions">All {domain} questions</Link>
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
