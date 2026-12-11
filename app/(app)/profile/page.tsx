'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember } from '@/components/member';
import { FUNCTION_GROUPS } from '@/lib/scoring';

export default function Profile() {
  const m = useMember();
  const router = useRouter();
  const p = m.profile || {};
  const locked = !!p.function_group;
  const [f, setF] = useState({
    full_name: p.full_name || '', function_group: p.function_group || '', title: p.title || '', company: p.company || '',
    years: p.years || 0, refer: (p.refer_companies || []).join(', '), linkedin: p.linkedin || '', contact_email: p.contact_email || '',
    bio: p.bio || '', open_to_refer: p.open_to_refer ?? true,
  });
  const [msg, setMsg] = useState('');
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const li = f.linkedin.trim();
    if (li && !li.startsWith('https://')) return setMsg('LinkedIn must start with https://');
    if (!locked && f.function_group && !confirm(`Join the ${f.function_group} group? You can't change it later without contacting support.`)) return;
    const { error } = await supabaseBrowser().from('profiles').update({
      full_name: f.full_name.trim(), function_group: f.function_group || null, title: f.title.trim(), company: f.company.trim(),
      years: Number(f.years) || 0, refer_companies: f.refer.split(',').map((x: string) => x.trim()).filter(Boolean).slice(0, 15),
      linkedin: li, contact_email: f.contact_email.trim(), bio: f.bio.trim().slice(0, 400), open_to_refer: f.open_to_refer,
    }).eq('id', m.id);
    setMsg(error ? error.message : 'Saved.');
    if (!error) router.refresh();
  };

  return (
    <>
      <div className="ph"><h1>Your profile</h1><p>Members of your function group see this profile in the network.</p></div>
      <form onSubmit={save} className="card pad" style={{ display: 'grid', gap: 12, maxWidth: 820 }}>
        <div className="grid">
          <label><span className="lbl">Full name</span><input required value={f.full_name} onChange={set('full_name')} /></label>
          <label><span className="lbl">Function group {locked && '(locked)'}</span>
            <select required value={f.function_group} onChange={set('function_group')} disabled={locked}>
              <option value="">Choose…</option>{FUNCTION_GROUPS.map((g) => <option key={g}>{g}</option>)}
            </select></label>
          <label><span className="lbl">Current title</span><input value={f.title} onChange={set('title')} /></label>
          <label><span className="lbl">Current company</span><input value={f.company} onChange={set('company')} /></label>
          <label><span className="lbl">Years of experience</span><input type="number" min={0} max={60} value={f.years} onChange={set('years')} /></label>
        </div>
        <label><span className="lbl">Companies where you can refer people (comma separated)</span><input value={f.refer} onChange={set('refer')} /></label>
        <div className="grid">
          <label><span className="lbl">LinkedIn URL</span><input type="url" value={f.linkedin} onChange={set('linkedin')} placeholder="https://www.linkedin.com/in/…" /></label>
          <label><span className="lbl">Contact email (shown to your group)</span><input type="email" value={f.contact_email} onChange={set('contact_email')} /></label>
        </div>
        <label><span className="lbl">Short intro</span><textarea maxLength={400} value={f.bio} onChange={set('bio')} /></label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={f.open_to_refer} onChange={set('open_to_refer')} style={{ width: 22, minHeight: 22 }} /> I'm open to giving referrals</label>
        <div className="row"><button className="btn">Save profile</button><span className="busy">{msg}</span></div>
      </form>
    </>
  );
}
