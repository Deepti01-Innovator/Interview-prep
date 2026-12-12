'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useMember } from '@/components/member';
import { FUNCTION_GROUPS } from '@/lib/scoring';
import { api } from '@/components/member';

export default function Profile() {
  const m = useMember();
  const router = useRouter();
  const p = m.profile || {};
  const locked = !!p.function_group;
  const [f, setF] = useState({
    full_name: p.full_name || '', function_group: p.function_group || '', title: p.title || '', company: p.company || '',
    years: p.years || 0, refer: (p.refer_companies || []).join(', '), linkedin: p.linkedin || '', contact_email: p.contact_email || '',
    bio: p.bio || '', open_to_refer: p.open_to_refer ?? true,
    phone: p.phone || '', location: p.location || '', website: p.website || '', work_authorization: p.work_authorization || '',
    needs_sponsorship: p.needs_sponsorship === true ? 'yes' : p.needs_sponsorship === false ? 'no' : '', salary_expectation: p.salary_expectation || '',
  });
  const [resumeMsg, setResumeMsg] = useState(p.resume_path ? `Current resume: ${String(p.resume_path).split('/').pop()}` : 'No resume uploaded yet.');
  const [token, setToken] = useState('');
  const uploadResume = async (file: File | null) => {
    if (!file) return;
    if (file.size > 5e6) return setResumeMsg('Use a file under 5 MB.');
    const path = `${m.id}/${file.name.replace(/[^\w.-]/g, '_')}`;
    const sb = supabaseBrowser();
    const { error } = await sb.storage.from('resumes').upload(path, file, { upsert: true });
    if (error) return setResumeMsg(error.message);
    await sb.from('profiles').update({ resume_path: path }).eq('id', m.id);
    setResumeMsg(`Uploaded ${file.name}. The browser extension attaches it to applications.`);
  };
  const makeToken = async () => { try { const r = await api('/api/ext/token'); setToken(r.token); } catch (e: any) { setToken(''); setMsg(e.message); } };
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
      phone: f.phone.trim(), location: f.location.trim(), website: f.website.trim().startsWith('https://') ? f.website.trim() : '',
      work_authorization: f.work_authorization.trim(), needs_sponsorship: f.needs_sponsorship === 'yes' ? true : f.needs_sponsorship === 'no' ? false : null,
      salary_expectation: f.salary_expectation.trim(),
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
        <h2 style={{ fontSize: 18, marginTop: 8 }}>Application details</h2>
        <p className="busy" style={{ margin: 0 }}>Used by the browser extension to fill job applications. Only you see these.</p>
        <div className="grid">
          <label><span className="lbl">Phone</span><input value={f.phone} onChange={set('phone')} autoComplete="tel" /></label>
          <label><span className="lbl">Location</span><input value={f.location} onChange={set('location')} placeholder="City, State" /></label>
          <label><span className="lbl">Website or portfolio</span><input type="url" value={f.website} onChange={set('website')} placeholder="https://…" /></label>
          <label><span className="lbl">Work authorization</span><input value={f.work_authorization} onChange={set('work_authorization')} placeholder="e.g. US citizen, green card, H-1B" /></label>
          <label><span className="lbl">Need visa sponsorship?</span><select value={f.needs_sponsorship} onChange={set('needs_sponsorship')}><option value="">Prefer to answer myself</option><option value="no">No</option><option value="yes">Yes</option></select></label>
          <label><span className="lbl">Salary expectation</span><input value={f.salary_expectation} onChange={set('salary_expectation')} placeholder="Leave blank to answer yourself" /></label>
        </div>
        <div className="row"><button className="btn">Save profile</button><span className="busy">{msg}</span></div>
      </form>

      <div className="card pad" style={{ display: 'grid', gap: 10, maxWidth: 820, marginTop: 16 }}>
        <h2 style={{ fontSize: 18 }}>Resume file</h2>
        <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => uploadResume(e.target.files?.[0] || null)} />
        <span className="busy">{resumeMsg}</span>
      </div>

      <div className="card pad" style={{ display: 'grid', gap: 10, maxWidth: 820, marginTop: 16 }}>
        <h2 style={{ fontSize: 18 }}>Connect the browser extension</h2>
        <p style={{ margin: 0 }}>The Offerpath extension fills job applications (Greenhouse, Lever, Ashby, Workday and most others) with your details, resume and application pack, and saves jobs from any job page. You always review and submit yourself.</p>
        <div className="row"><button type="button" className="btn" onClick={makeToken}>Create a connection token</button></div>
        {token && <div className="card pad" style={{ background: 'var(--side)', display: 'grid', gap: 6 }}>
          <span className="lbl">Paste this into the extension's Connection settings, with your site address. It's shown only once.</span>
          <code style={{ wordBreak: 'break-all' }}>{token}</code>
          <div><button type="button" className="ghost" onClick={() => navigator.clipboard.writeText(token)}>Copy token</button></div>
        </div>}
      </div>
    </>
  );
}
