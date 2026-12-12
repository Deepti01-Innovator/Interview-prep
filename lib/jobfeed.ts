import { supabaseAdmin } from './supabase/server';
import { companyKey } from './qbank';

// Job feed. Sources that allow this kind of access:
//   * public job-board APIs of Greenhouse, Lever and Ashby (the careers pages most companies use)
//   * optionally, a licensed job-search API (JSearch on RapidAPI) for broad search by title and location
// LinkedIn has no public jobs API and its terms forbid scraping, so it is not a source.

type Posting = { source: string; company: string; title: string; location: string; url: string; posted_at: string | null };

const get = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

const fromGreenhouse = async (company: string, token: string): Promise<Posting[]> =>
  ((await get(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs`)).jobs || []).map((j: any) => ({
    source: 'greenhouse', company, title: j.title, location: j.location?.name || '', url: j.absolute_url, posted_at: j.first_published || j.updated_at || null,
  }));
const fromLever = async (company: string, token: string): Promise<Posting[]> =>
  ((await get(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`)) || []).map((j: any) => ({
    source: 'lever', company, title: j.text, location: j.categories?.location || '', url: j.hostedUrl, posted_at: j.createdAt ? new Date(j.createdAt).toISOString() : null,
  }));
const fromAshby = async (company: string, token: string): Promise<Posting[]> =>
  ((await get(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`)).jobs || []).map((j: any) => ({
    source: 'ashby', company, title: j.title, location: j.location || '', url: j.jobUrl, posted_at: j.publishedAt || null,
  }));
const READERS: Record<string, (c: string, t: string) => Promise<Posting[]>> = { greenhouse: fromGreenhouse, lever: fromLever, ashby: fromAshby };

/** Finds which careers platform a company uses, by trying likely board names. Cached for 30 days. */
export async function boardFor(company: string) {
  const admin = supabaseAdmin();
  const key = companyKey(company);
  const { data: known } = await admin.from('company_boards').select('*').eq('company_key', key).maybeSingle();
  if (known && (known.ats !== 'none' || Date.now() - new Date(known.checked_at).getTime() < 30 * 864e5)) return known;
  const slugs = [...new Set([key.replace(/ /g, ''), key.replace(/ /g, '-')])];
  for (const ats of ['greenhouse', 'lever', 'ashby']) {
    for (const token of slugs) {
      try { const jobs = await READERS[ats](company, token); if (jobs.length) { const row = { company_key: key, company, ats, token, checked_at: new Date().toISOString() }; await admin.from('company_boards').upsert(row); return row; } } catch { /* try next */ }
    }
  }
  const none = { company_key: key, company, ats: 'none', token: null, checked_at: new Date().toISOString() };
  await admin.from('company_boards').upsert(none);
  return none;
}

async function fromJSearch(query: string, location: string): Promise<Posting[]> {
  if (!process.env.JSEARCH_API_KEY) return [];
  const q = encodeURIComponent(`${query}${location ? ' in ' + location : ''}`);
  const j = await get(`https://jsearch.p.rapidapi.com/search?query=${q}&page=1&num_pages=1&date_posted=today`, {
    headers: { 'X-RapidAPI-Key': process.env.JSEARCH_API_KEY, 'X-RapidAPI-Host': 'jsearch.p.rapidapi.com' },
  });
  return (j.data || []).map((x: any) => ({
    source: 'jsearch', company: x.employer_name, title: x.job_title,
    location: [x.job_city, x.job_state, x.job_country].filter(Boolean).join(', '), url: x.job_apply_link, posted_at: x.job_posted_at_datetime_utc || null,
  }));
}

const matches = (p: Posting, s: any) => {
  const t = p.title.toLowerCase();
  const words = String(s.keywords).toLowerCase().split(/[^a-z0-9&+]+/).filter((w: string) => w.length > 2);
  if (!words.every((w: string) => t.includes(w))) return false;
  if (s.location) {
    const locs = String(s.location).toLowerCase().split(',').map((x: string) => x.trim()).filter(Boolean);
    const pl = p.location.toLowerCase();
    if (!locs.some((l: string) => pl.includes(l) || (l === 'remote' && pl.includes('remote')))) return false;
  }
  if (p.posted_at && s.posted_within_minutes) {
    const age = (Date.now() - new Date(p.posted_at).getTime()) / 60000;
    if (age > Math.max(s.posted_within_minutes, 15) && s.posted_within_minutes < 1440) return false; // short windows: only very fresh posts
  }
  return true;
};

/** One run of the feed: fetch postings, store new ones, match them to saved searches, email alerts. */
export async function runFeed() {
  const admin = supabaseAdmin();
  const { data: searches } = await admin.from('saved_searches').select('*');
  const active = [];
  for (const s of searches || []) { const { data: ok } = await admin.rpc('is_active', { uid: s.user_id }); if (ok) active.push(s); }
  if (!active.length) return { searches: 0, new: 0, matched: 0 };

  const companies = [...new Set(active.flatMap((s: any) => s.companies || []).map((c: string) => c.trim()).filter(Boolean))].slice(0, 200);
  const postings: Posting[] = [];
  for (const c of companies) {
    try { const b: any = await boardFor(c); if (b.ats && b.ats !== 'none') postings.push(...await READERS[b.ats](c, b.token)); } catch { /* skip company */ }
  }
  for (const s of active.slice(0, 50)) { try { postings.push(...await fromJSearch(s.keywords, s.location)); } catch { /* skip */ } }

  // Store only postings we haven't seen; those are the "new" ones
  let fresh: any[] = [];
  const valid = postings.filter((p) => p.url?.startsWith('https://') && p.title);
  for (let i = 0; i < valid.length; i += 500) {
    const { data } = await admin.from('job_postings').upsert(valid.slice(i, i + 500), { onConflict: 'url', ignoreDuplicates: true }).select();
    fresh = fresh.concat(data || []);
  }

  let matched = 0;
  const perUser = new Map<string, any[]>();
  for (const s of active) {
    const hits = fresh.filter((p) => (!s.companies?.length || s.companies.some((c: string) => companyKey(c) === companyKey(p.company)) || p.source === 'jsearch') && matches(p, s));
    if (!hits.length) continue;
    await admin.from('job_matches').upsert(hits.map((p) => ({ user_id: s.user_id, search_id: s.id, posting_id: p.id })), { onConflict: 'user_id,posting_id', ignoreDuplicates: true });
    matched += hits.length;
    if (s.email_alerts) perUser.set(s.user_id, [...(perUser.get(s.user_id) || []), ...hits]);
  }
  if (process.env.RESEND_API_KEY) {
    for (const [uid, hits] of perUser) {
      const { data: u } = await admin.auth.admin.getUserById(uid);
      if (!u?.user?.email) continue;
      const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
      await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.ALERT_FROM_EMAIL || 'Offerpath <alerts@offerpath.app>', to: u.user.email,
          subject: `${hits.length} new job${hits.length > 1 ? 's' : ''} matching your search`,
          html: hits.slice(0, 20).map((p) => `<p><a href="${esc(p.url)}">${esc(p.title)}</a> · ${esc(p.company)} · ${esc(p.location)}</p>`).join(''),
        }),
      }).catch(() => {});
    }
  }
  return { searches: active.length, new: fresh.length, matched };
}
