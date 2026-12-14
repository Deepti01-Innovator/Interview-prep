import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { askJSON, clip } from './ai';

// Reads a job posting from a link the member pasted.
//   * Greenhouse, Lever, Ashby and Workday links: read from the platform's public job API (exact fields).
//   * Any other careers page: the page's schema.org JobPosting data, or else its text, with AI pulling out the fields.
//   * LinkedIn: not read. Its terms forbid other sites from reading its pages, so the member uses the
//     browser extension's "Save this job" on the posting, or pastes the text.

export type ReadJob = {
  title: string; company: string; location: string; jd: string; url: string;
  salary: string; employment_type: string; seniority: string; skills: string[]; posted_on: string | null; apply_url: string;
};

export class JobLinkError extends Error {}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', hellip: '…' };
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16) || 32);
  if (k.startsWith('#')) return String.fromCodePoint(parseInt(k.slice(1), 10) || 32);
  return ENT[k] ?? m;
});
/** HTML to readable text, keeping paragraphs and bullets. */
export const htmlText = (html: string) => decode(
  decode(String(html || '')) // some APIs escape the HTML once
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|ul|ol|tr|section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '),
).replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// ---------- Safe fetching: public https sites only ----------
const privateIp = (ip: string) => {
  if (ip.includes(':')) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
};
async function checkHost(u: URL) {
  if (u.protocol !== 'https:') throw new JobLinkError('Use a link that starts with https://');
  if (u.port && u.port !== '443') throw new JobLinkError("That link can't be read.");
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new JobLinkError("That link can't be read.");
  const addrs = await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new JobLinkError("That website couldn't be found. Check the link.");
  if (addrs.some((a) => privateIp(a.address))) throw new JobLinkError("That link can't be read.");
}
const UA = 'Mozilla/5.0 (compatible; OfferpathJobReader/1.0; reads one posting a member pasted)';
async function fetchPublic(raw: string, accept = 'text/html,application/json'): Promise<{ text: string; url: string; type: string }> {
  let u = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await checkHost(u);
    const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': UA, accept, 'accept-language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(12000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location')!, u); continue; }
    if (r.status === 401 || r.status === 403 || r.status === 429 || r.status === 999) throw new JobLinkError("That site didn't let us read the page. Copy the posting text and paste it instead, or use the browser extension's \"Save this job\".");
    if (r.status === 404 || r.status === 410) throw new JobLinkError('That posting was not found. It may have closed.');
    if (!r.ok) throw new JobLinkError(`That site answered with an error (${r.status}). Paste the posting text instead.`);
    const reader = r.body?.getReader();
    let size = 0; const parts: Uint8Array[] = [];
    while (reader) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 3_000_000) { reader.cancel(); break; } parts.push(value); }
    return { text: new TextDecoder().decode(Buffer.concat(parts)), url: u.toString(), type: r.headers.get('content-type') || '' };
  }
  throw new JobLinkError('That link redirects too many times.');
}
const getJSON = async (url: string) => JSON.parse((await fetchPublic(url, 'application/json')).text);

// ---------- Job platforms with public APIs ----------
const iso = (v: any) => { const d = v ? new Date(typeof v === 'number' ? v : String(v)) : null; return d && !isNaN(+d) ? d.toISOString().slice(0, 10) : null; };
const empty = (url: string): ReadJob => ({ title: '', company: '', location: '', jd: '', url, salary: '', employment_type: '', seniority: '', skills: [], posted_on: null, apply_url: url });
const titleCase = (s: string) => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

async function fromPlatform(u: URL): Promise<Partial<ReadJob> | null> {
  const host = u.hostname.toLowerCase();
  const path = u.pathname.split('/').filter(Boolean);
  // Greenhouse: boards.greenhouse.io/{board}/jobs/{id}, job-boards.greenhouse.io/{board}/jobs/{id}, or ?for={board}&token={id}
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const i = path.indexOf('jobs');
    const board = i > 0 ? path[i - 1] : u.searchParams.get('for');
    const id = i >= 0 ? path[i + 1] : u.searchParams.get('token');
    if (board && id && /^\d+$/.test(id)) {
      const j = await getJSON(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${id}?pay_transparency=true`);
      const pay = (j.pay_input_ranges || []).map((p: any) => `${p.title ? p.title + ': ' : ''}${p.currency_type || ''} ${(p.min_cents / 100).toLocaleString()}–${(p.max_cents / 100).toLocaleString()}`.trim()).join('; ');
      return { title: j.title, company: j.company_name || titleCase(board), location: j.location?.name || '', jd: htmlText(j.content), posted_on: iso(j.first_published || j.updated_at), salary: pay, apply_url: j.absolute_url || u.toString() };
    }
  }
  // Lever: jobs.lever.co/{company}/{id}
  if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') {
    const [co, id] = path;
    if (co && id) {
      const api = host === 'jobs.eu.lever.co' ? 'api.eu.lever.co' : 'api.lever.co';
      const j = await getJSON(`https://${api}/v0/postings/${encodeURIComponent(co)}/${encodeURIComponent(id)}`);
      const lists = (j.lists || []).map((l: any) => `${l.text}\n${htmlText(l.content)}`).join('\n\n');
      const s = j.salaryRange;
      return {
        title: j.text, company: titleCase(co), location: j.categories?.location || (j.categories?.allLocations || []).join(', '),
        jd: [j.descriptionPlain || htmlText(j.description), lists, j.additionalPlain || htmlText(j.additional)].filter(Boolean).join('\n\n'),
        employment_type: j.categories?.commitment || '', posted_on: iso(j.createdAt), apply_url: j.applyUrl || j.hostedUrl || u.toString(),
        salary: s ? `${s.currency || ''} ${Number(s.min).toLocaleString()}–${Number(s.max).toLocaleString()}${s.interval ? ' ' + s.interval.replace(/-/g, ' ') : ''}`.trim() : '',
      };
    }
  }
  // Ashby: jobs.ashbyhq.com/{org}/{id}
  if (host === 'jobs.ashbyhq.com') {
    const [org, id] = path;
    if (org && id) {
      const b = await getJSON(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(org)}?includeCompensation=true`);
      const j = (b.jobs || []).find((x: any) => x.id === id || String(x.jobUrl || '').includes(id));
      if (!j) throw new JobLinkError('That posting was not found. It may have closed.');
      return { title: j.title, company: titleCase(org), location: [j.location, ...(j.secondaryLocations || []).map((l: any) => l.location)].filter(Boolean).join(' · '), jd: j.descriptionPlain || htmlText(j.descriptionHtml),
        employment_type: j.employmentType || '', posted_on: iso(j.publishedAt), salary: j.compensation?.compensationTierSummary || j.compensation?.scrapeableCompensationSalarySummary || '', apply_url: j.applyUrl || j.jobUrl || u.toString() };
    }
  }
  // Workday: {tenant}.wd{n}.myworkdayjobs.com/{lang?}/{site}/job/{...}
  const wd = host.match(/^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/);
  if (wd) {
    const p = /^[a-z]{2}-[A-Z]{2}$/.test(path[0] || '') ? path.slice(1) : path;
    const i = p.indexOf('job');
    if (i > 0) {
      const j = await getJSON(`https://${host}/wday/cxs/${wd[1]}/${p[0]}/${p.slice(i).map(encodeURIComponent).join('/')}`);
      const info = j.jobPostingInfo || {};
      return { title: info.title, company: j.hiringOrganization?.name || titleCase(wd[1]), location: [info.location, ...(info.additionalLocations || [])].filter(Boolean).join(' · '),
        jd: htmlText(info.jobDescription), employment_type: info.timeType || '', posted_on: iso(info.startDate), apply_url: info.externalUrl || u.toString() };
    }
  }
  return null;
}

// ---------- Any other careers page ----------
function jsonLd(html: string): any | null {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const b of blocks) {
    try {
      const v = JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/gi, '').trim());
      const all = (Array.isArray(v) ? v : [v]).flatMap((x: any) => (x && x['@graph']) || [x]);
      const jp = all.find((x: any) => x && (x['@type'] === 'JobPosting' || (Array.isArray(x['@type']) && x['@type'].includes('JobPosting'))));
      if (jp) return jp;
    } catch { /* next block */ }
  }
  return null;
}
const ldPlace = (loc: any): string => (Array.isArray(loc) ? loc : [loc]).filter(Boolean).map((l: any) => {
  const a = l.address || {};
  return typeof a === 'string' ? a : [a.addressLocality, a.addressRegion, a.addressCountry?.name || a.addressCountry].filter(Boolean).join(', ');
}).filter(Boolean).join(' · ');
const ldPay = (s: any): string => {
  if (!s) return '';
  const v = s.value || {};
  const n = (x: any) => (x == null || x === '' ? '' : Number(x).toLocaleString());
  const range = v.minValue != null || v.maxValue != null ? [n(v.minValue), n(v.maxValue)].filter(Boolean).join('–') : n(v.value ?? (typeof s.value === 'number' ? s.value : ''));
  return range ? `${s.currency || ''} ${range}${v.unitText ? ' per ' + String(v.unitText).toLowerCase() : ''}`.trim() : '';
};
const meta = (html: string, name: string) => decode(html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']*)`, 'i'))?.[1] || '');

async function fromPage(raw: string): Promise<{ job: Partial<ReadJob>; text: string; finalUrl: string }> {
  const page = await fetchPublic(raw);
  if (/linkedin\.com$/i.test(new URL(page.url).hostname)) throw new JobLinkError(LINKEDIN);
  if (page.type.includes('json')) return { job: {}, text: page.text.slice(0, 20000), finalUrl: page.url };
  const jp = jsonLd(page.text);
  if (jp) {
    const org = typeof jp.hiringOrganization === 'string' ? jp.hiringOrganization : jp.hiringOrganization?.name;
    const remote = jp.jobLocationType === 'TELECOMMUTE' ? 'Remote' : '';
    return {
      job: { title: decode(jp.title || ''), company: decode(org || ''), location: [ldPlace(jp.jobLocation), remote].filter(Boolean).join(' · '), jd: htmlText(jp.description),
        employment_type: [].concat(jp.employmentType || []).join(', ').replace(/_/g, ' ').toLowerCase(), posted_on: iso(jp.datePosted), salary: ldPay(jp.baseSalary), apply_url: jp.url || page.url,
        skills: [].concat(jp.skills || []).map(String).slice(0, 15) },
      text: '', finalUrl: page.url,
    };
  }
  const main = page.text.match(/<main[\s\S]*?<\/main>/i)?.[0] || page.text.match(/<body[\s\S]*<\/body>/i)?.[0] || page.text;
  const text = [meta(page.text, 'og:title') || decode(page.text.match(/<title>([^<]*)/i)?.[1] || ''), meta(page.text, 'og:site_name'), htmlText(main)].filter(Boolean).join('\n');
  if (text.split(/\s+/).length < 60) throw new JobLinkError("We couldn't read the posting on that page (it may need a sign-in or load in a way we can't read). Copy the posting text and paste it instead.");
  return { job: {}, text: text.slice(0, 20000), finalUrl: page.url };
}

export const LINKEDIN = "LinkedIn doesn't allow other websites to read its pages, so we can't open LinkedIn links. Instead: on the LinkedIn posting, click the Offerpath browser extension and \"Save this job\" (it reads the page you're looking at), or copy the posting text and paste it here. If the posting has \"Apply on company website\", paste that link instead and we'll read it.";

/** AI fills the fields the source didn't give (and all of them for pasted text). */
async function complete(job: Partial<ReadJob>, text: string): Promise<Partial<ReadJob>> {
  const source = text || `${job.title || ''}\n${job.company || ''}\n${job.location || ''}\n${job.jd || ''}`;
  const v: any = await askJSON(`Extract this job posting into fields. Use only what the posting says; leave a field empty if it isn't there.
<posting>
${clip(source, 18000)}
</posting>
JSON shape: {"title":"job title","company":"hiring company","location":"city/region, or Remote, or empty","salary":"pay range as written, or empty","employment_type":"full-time, part-time, contract, internship, or empty","seniority":"entry, mid, senior, lead, manager, director or executive","skills":["up to 12 key skills or tools it asks for"],"posted_on":"YYYY-MM-DD or empty"${text ? ',"jd":"the full job description in plain text: about the role, responsibilities, requirements and qualifications, benefits. Keep the posting\'s own wording and bullets; leave out page menus, cookie notices and similar clutter"' : ''}}`, { maxTokens: text ? 6000 : 800 });
  const pick = (a: any, b: any) => (a && String(a).trim() ? a : b || '');
  return {
    title: pick(job.title, v.title), company: pick(job.company, v.company), location: pick(job.location, v.location), jd: pick(job.jd, v.jd),
    salary: pick(job.salary, v.salary), employment_type: pick(job.employment_type, v.employment_type), seniority: pick(job.seniority, v.seniority),
    skills: job.skills?.length ? job.skills : Array.isArray(v.skills) ? v.skills.map(String).slice(0, 12) : [],
    posted_on: job.posted_on || iso(v.posted_on), apply_url: job.apply_url,
  };
}

/** Reads a job from a pasted link, or from pasted text (or both). */
export async function readJob({ url, text }: { url?: string; text?: string }): Promise<ReadJob> {
  const link = String(url || '').trim();
  const pasted = String(text || '').trim();
  let base: Partial<ReadJob> = {};
  let pageText = '';
  let finalUrl = '';
  if (link) {
    let u: URL;
    try { u = new URL(link); } catch { throw new JobLinkError('That doesn\'t look like a link. It should start with https://'); }
    if (/(^|\.)linkedin\.com$|^lnkd\.in$/i.test(u.hostname)) {
      if (pasted.split(/\s+/).length < 30) throw new JobLinkError(LINKEDIN);
    } else if (!pasted || pasted.split(/\s+/).length < 30) {
      const p = await fromPlatform(u).catch((e) => { if (e instanceof JobLinkError) throw e; return null; });
      if (p && p.title) { base = p; finalUrl = u.toString(); }
      else { const r = await fromPage(link); base = r.job; pageText = r.text; finalUrl = r.finalUrl; }
    }
  }
  if (pasted.split(/\s+/).length >= 30) pageText = pasted;
  if (!base.title && !pageText) throw new JobLinkError('Paste a job link, or the posting text.');
  const job = await complete(base, pageText);
  const safe = (s: string) => (s && s.startsWith('https://') ? s.slice(0, 1000) : '');
  const out: ReadJob = { ...empty(''), ...job } as ReadJob;
  out.url = safe(link && !/linkedin\.com|lnkd\.in/i.test(link) ? finalUrl || link : link) || '';
  out.apply_url = safe(String(job.apply_url || '')) || out.url;
  out.title = clip(out.title, 200); out.company = clip(out.company, 120); out.location = clip(out.location, 160); out.jd = clip(out.jd, 20000);
  out.salary = clip(out.salary, 160); out.employment_type = clip(String(out.employment_type || '').replace(/([a-z])([A-Z])/g, '$1-$2').replace(/^./, (c) => c.toUpperCase()), 60); out.seniority = clip(out.seniority, 40);
  out.skills = (out.skills || []).map((s) => clip(s, 60)).filter(Boolean).slice(0, 15);
  if (!out.title || !out.company) throw new JobLinkError("Couldn't find the job title and company. Paste the posting text instead.");
  return out;
}
