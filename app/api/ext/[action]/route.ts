import { readJob, JobLinkError } from '@/lib/readjob';
import { supabaseAdmin } from '@/lib/supabase/server';
import { askJSON, clip } from '@/lib/ai';
import { companyKey } from '@/lib/qbank';
import { CORS, extJson, extUser } from '@/lib/ext';

export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }

// GET /api/ext/me: check the connection.
export async function GET(req: Request, { params }: { params: { action: string } }) {
  const uid = await extUser(req);
  if (!uid) return extJson({ error: 'Not connected. Create a new token on your Profile page.' }, 401);
  if (params.action !== 'me') return extJson({ error: 'Unknown action' }, 404);
  const { data: p } = await supabaseAdmin().from('profiles').select('full_name,function_group').eq('id', uid).single();
  return extJson({ ok: true, name: p?.full_name, domain: p?.function_group });
}

export async function POST(req: Request, { params }: { params: { action: string } }) {
  const uid = await extUser(req);
  if (!uid) return extJson({ error: 'Not connected. Create a new token on your Profile page.' }, 401);
  const admin = supabaseAdmin();
  const b = await req.json().catch(() => ({}));

  // Save the job on the page the member is looking at (any job site; they click the button).
  if (params.action === 'save-job') {
    let j;
    try {
      j = await readJob({ text: [b.title, b.company, b.location, b.description].filter(Boolean).join('\n'), url: '' });
    } catch (e) {
      return extJson({ error: e instanceof JobLinkError ? "Couldn't find the job title and company on this page." : "Couldn't read this page. Try again." }, 400);
    }
    const url = typeof b.url === 'string' && b.url.startsWith('https://') ? b.url.slice(0, 1000) : '';
    const { data, error } = await admin.from('jobs').insert({ user_id: uid, title: j.title, company: j.company, location: j.location, jd: j.jd, url, apply_url: url,
      salary: j.salary, employment_type: j.employment_type, seniority: j.seniority, skills: j.skills, posted_on: j.posted_on, status: 'Interested', stage: 'Interested' }).select('id,title,company').single();
    if (error) return extJson({ error: 'Could not save the job' }, 500);
    return extJson({ ok: true, job: data });
  }

  // Everything needed to fill an application form. The member reviews and submits it themselves.
  if (params.action === 'fill') {
    const [{ data: p }, { data: u }] = await Promise.all([admin.from('profiles').select('*').eq('id', uid).single(), admin.auth.admin.getUserById(uid)]);
    const name = String(p?.full_name || '').trim().split(/\s+/);
    const url = String(b.url || '');
    const { data: jobs } = await admin.from('jobs').select('id,title,company,url,cover_letter,app_pack').eq('user_id', uid).order('applied_on', { ascending: false }).limit(200);
    const ck = companyKey(String(b.company || ''));
    const job = (jobs || []).find((j: any) => j.url && url && (url.startsWith(j.url) || j.url.startsWith(url.split('?')[0])))
      || (ck ? (jobs || []).find((j: any) => companyKey(j.company) === ck) : null) || null;
    let resume_url: string | null = null;
    if (p?.resume_path) {
      const { data: s } = await admin.storage.from('resumes').createSignedUrl(p.resume_path, 600);
      resume_url = s?.signedUrl || null;
    }
    return extJson({
      profile: {
        first_name: name[0] || '', last_name: name.slice(1).join(' '), full_name: p?.full_name || '', email: p?.contact_email || u?.user?.email || '',
        phone: p?.phone || '', location: p?.location || '', linkedin: p?.linkedin || '', website: p?.website || '',
        current_company: p?.company || '', current_title: p?.title || '', work_authorization: p?.work_authorization || '',
        needs_sponsorship: p?.needs_sponsorship, salary_expectation: p?.salary_expectation || '',
      },
      job: job ? { id: job.id, title: job.title, company: job.company } : null,
      cover_letter: job?.app_pack?.cover_letter || job?.cover_letter || '',
      answers: job?.app_pack?.answers || [],
      resume_url, resume_name: p?.resume_path ? String(p.resume_path).split('/').pop() : null,
    });
  }
  return extJson({ error: 'Unknown action' }, 404);
}
