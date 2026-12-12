// Offerpath extension popup. Talks to your Offerpath site with a personal token; never submits forms.
const $ = (id) => document.getElementById(id);
const msg = (t) => { $('msg').textContent = t; };
let cfg = { site: '', token: '' };

chrome.storage.local.get(['site', 'token'], (v) => {
  cfg = { site: v.site || '', token: v.token || '' };
  $('site').value = cfg.site; $('token').value = cfg.token;
  if (!cfg.site || !cfg.token) { $('setup').open = true; msg('Connect your account first.'); }
});

async function call(path, body) {
  if (!cfg.site || !cfg.token) throw new Error('Connect your account first (Connection settings).');
  const r = await fetch(cfg.site.replace(/\/$/, '') + '/api/ext/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

$('connect').onclick = async () => {
  const site = $('site').value.trim(), token = $('token').value.trim();
  if (!site.startsWith('https://') && !site.startsWith('http://localhost')) return msg('Use your site address starting with https://');
  cfg = { site, token }; chrome.storage.local.set(cfg);
  try { const r = await call('me'); msg(`Connected as ${r.name || 'member'}${r.domain ? ' · ' + r.domain : ''}.`); $('setup').open = false; }
  catch (e) { msg(e.message); }
};

const activeTab = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];

// ---------- Runs inside the job page: read the posting ----------
function readJob() {
  const out = { url: location.href, title: '', company: '', location: '', description: '' };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      let d = JSON.parse(s.textContent);
      const list = Array.isArray(d) ? d : d['@graph'] ? d['@graph'] : [d];
      const jp = list.find((x) => x && (x['@type'] === 'JobPosting' || (Array.isArray(x['@type']) && x['@type'].includes('JobPosting'))));
      if (jp) {
        out.title = jp.title || '';
        out.company = (jp.hiringOrganization && (jp.hiringOrganization.name || jp.hiringOrganization)) || '';
        const loc = Array.isArray(jp.jobLocation) ? jp.jobLocation[0] : jp.jobLocation;
        const a = loc && loc.address;
        out.location = a ? [a.addressLocality, a.addressRegion, a.addressCountry && (a.addressCountry.name || a.addressCountry)].filter(Boolean).join(', ') : (jp.jobLocationType === 'TELECOMMUTE' ? 'Remote' : '');
        const tmp = document.createElement('div'); tmp.innerHTML = jp.description || ''; out.description = tmp.textContent.slice(0, 12000);
        break;
      }
    } catch (e) { /* not JSON */ }
  }
  if (!out.description) {
    const sel = String(getSelection() || '').trim();
    const root = document.querySelector('main') || document.body;
    out.description = (sel.length > 200 ? sel : (root.innerText || root.textContent || '')).slice(0, 15000);
  }
  if (!out.title) out.title = '';
  return out;
}

// ---------- Runs inside the application page: fill the form ----------
async function fillForm(d) {
  const P = d.profile || {};
  const T = (el) => String((el && (el.innerText || el.textContent)) || '');
  const labelOf = (el) => {
    const bits = [el.getAttribute('aria-label'), el.placeholder, el.name, el.id, el.getAttribute('data-automation-id'), el.getAttribute('autocomplete')];
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) bits.push(T(l)); }
    const wrap = el.closest('label, .field, .application-question, li, [class*="field"], [class*="Field"], fieldset, div');
    if (wrap) { const l = wrap.querySelector('label, legend, .application-label, [class*="label"], [class*="Label"]'); if (l) bits.push(T(l)); }
    return bits.filter(Boolean).join(' ').toLowerCase();
  };
  const setVal = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('blur', { bubbles: true }));
    el.style.outline = '2px solid #149443'; el.style.outlineOffset = '1px';
  };
  const yes = (v) => v === true ? 'yes' : v === false ? 'no' : '';
  const answerFor = (lab) => {
    const A = d.answers || [];
    const pick = (re) => (A.find((a) => re.test(String(a.q).toLowerCase())) || {}).a || '';
    if (/cover letter/.test(lab)) return d.cover_letter || '';
    if (/why .*(work|join|interest)|why (do|are) you|interest(ed)? in/.test(lab)) return pick(/why/);
    if (/accomplish|achievement|proud|example of/.test(lab)) return pick(/accomplish/);
    if (/fit|qualif|why should|relevant experience|tell us about yourself/.test(lab)) return pick(/fit/);
    if (/salary|compensation|pay expectation/.test(lab)) return P.salary_expectation || '';
    return '';
  };
  const RULES = [
    [/first.?name|given.?name|firstname|legalname.*first/, P.first_name],
    [/last.?name|family.?name|surname|lastname|legalname.*last/, P.last_name],
    [/^(?!.*(company|employer|school|reference)).*\b(full.?name|your name)\b/, P.full_name],
    [/e-?mail/, P.email],
    [/phone|mobile|tel\b/, P.phone],
    [/linkedin/, P.linkedin],
    [/website|portfolio|github|personal (site|url)/, P.website],
    [/current (company|employer)|^company$|org(anization)?\b/, P.current_company],
    [/current (title|role|position)|job title/, P.current_title],
    [/location|city|where are you (based|located)|address/, P.location],
    [/authori[sz]ed|work authori[sz]ation|legally (able|eligible)|right to work/, P.work_authorization || ''],
    [/sponsor/, yes(P.needs_sponsorship)],
  ];
  let filled = 0, resume = false;
  const fields = [...document.querySelectorAll('input, textarea, select')].filter((el) => {
    if (el.disabled || el.readOnly) return false;
    const t = (el.type || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'checkbox', 'radio', 'password', 'search'].includes(t)) return false;
    const r = el.getBoundingClientRect(); return t === 'file' || (r.width > 0 && r.height > 0);
  });
  for (const el of fields) {
    const lab = labelOf(el);
    if (el.type === 'file') {
      if (!resume && d.resume_url && /resume|cv|curriculum/.test(lab) && !/cover/.test(lab)) {
        try {
          const blob = await (await fetch(d.resume_url)).blob();
          const dt = new DataTransfer(); dt.items.add(new File([blob], d.resume_name || 'resume.pdf', { type: blob.type || 'application/pdf' }));
          el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); resume = true; filled++;
        } catch (e) { /* upload manually */ }
      }
      continue;
    }
    if (el.value && String(el.value).trim()) continue; // never overwrite
    let v = '';
    if (el.tagName === 'TEXTAREA') v = answerFor(lab);
    if (!v) for (const [re, val] of RULES) { if (val && re.test(lab)) { v = String(val); break; } }
    if (!v && el.tagName !== 'SELECT') v = answerFor(lab);
    if (!v) continue;
    if (el.tagName === 'SELECT') {
      const want = v.toLowerCase();
      const opt = [...el.options].find((o) => o.text.trim().toLowerCase() === want) || [...el.options].find((o) => o.text.toLowerCase().startsWith(want) && want.length > 1);
      if (opt) { setVal(el, opt.value); filled++; }
      continue;
    }
    setVal(el, v); filled++;
  }
  // Yes/no radio questions about authorization and sponsorship
  for (const [re, val] of [[/authori[sz]ed|legally|right to work/, P.work_authorization ? 'yes' : ''], [/sponsor/, yes(P.needs_sponsorship)]]) {
    if (!val) continue;
    for (const g of document.querySelectorAll('fieldset, [role="radiogroup"], .application-question, li')) {
      const txt = T(g.querySelector('legend, label, .application-label') || g).toLowerCase();
      if (!re.test(txt)) continue;
      const radio = [...g.querySelectorAll('input[type="radio"]')].find((r) => { const l = T(r.closest('label') || (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`))) || r.value; return String(l).trim().toLowerCase().startsWith(val); });
      if (radio && !g.querySelector('input[type="radio"]:checked')) { radio.click(); filled++; }
      break;
    }
  }
  return { filled, resume };
}

$('save').onclick = async () => {
  try {
    msg('Reading this page…');
    const tab = await activeTab();
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readJob });
    msg('Saving…');
    const r = await call('save-job', result);
    msg(`Saved: ${r.job.title} at ${r.job.company}.`);
  } catch (e) { msg(e.message); }
};

$('fill').onclick = async () => {
  try {
    msg('Getting your details…');
    const tab = await activeTab();
    let page = {};
    try { [{ result: page }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readJob }); } catch (e) { page = { url: tab.url }; }
    const data = await call('fill', { url: tab.url, company: page.company || '', title: page.title || '' });
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: fillForm, args: [data] });
    const n = res.reduce((a, r) => a + ((r.result && r.result.filled) || 0), 0);
    const up = res.some((r) => r.result && r.result.resume);
    msg(n ? `Filled ${n} field${n > 1 ? 's' : ''}${up ? ', including your resume' : ''}${data.job ? ` using your pack for ${data.job.company}` : ''}. Review them, then submit.` : 'No matching fields found on this page. Open the application form and try again.');
  } catch (e) { msg(e.message); }
};
