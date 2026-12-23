// DAILY FUEL sign-up, two steps (Dec 14, MAILCHIMP 12:30 option 2 + APP ROADMAP 12:40).
// step "email": add the member the moment the email is sent (SOURCE + the three FUEL tags). Returns a short-lived signed ticket.
// step "name":  with that ticket, set FNAME + SUBJOPEN (if a name was given) and add the FFTC - ATHLETE tag,
//               which starts the welcome journey. Sent when the name is answered or skipped, after ~1 min, or on leaving the page.
// The Mailchimp key stays server-side (env.MAILCHIMP_API_KEY, same as /api/preferences). Nothing here goes to GA4.
const LIST_ID = '6951e60d22';
const MC = 'https://us20.api.mailchimp.com/3.0';
const TAG_IDS = [4217686, 4217630, 4217688, 4217687]; // same four tags the site's Mailchimp form sends
const WELCOME_TAG = 'FFTC - ATHLETE';
const TICKET_MS = 6 * 60 * 60 * 1000;

const ORIGINS = ['https://fitforthecross.com', 'https://www.fitforthecross.com'];
function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}
const out = (req, data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) } });

const mc = (key, path, method = 'GET', body) =>
  fetch(MC + path, {
    method,
    headers: { Authorization: 'Basic ' + btoa('fftc:' + key), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

async function md5(s) {
  const b = await crypto.subtle.digest('MD5', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function hmac(key, s) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('fftc-subscribe:' + key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
}
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

// ticket = payload.sig ; payload = email|new(1/0)|timestamp
async function makeTicket(key, email, isNew) {
  const p = b64([email, isNew ? 1 : 0, Date.now()].join('|'));
  return p + '.' + (await hmac(key, p));
}
async function readTicket(key, t) {
  if (typeof t !== 'string' || t.length > 600 || !t.includes('.')) return null;
  const [p, sig] = t.split('.');
  if ((await hmac(key, p)) !== sig) return null;
  const [email, n, ts] = unb64(p).split('|');
  if (!email || Date.now() - +ts > TICKET_MS) return null;
  return { email, isNew: n === '1' };
}

let tagNames = null; // tag id -> name, looked up once per worker
async function welcomeTagId(key) {
  if (!tagNames) {
    tagNames = {};
    await Promise.all(TAG_IDS.map(async id => {
      const r = await mc(key, `/lists/${LIST_ID}/segments/${id}?fields=id,name`);
      if (r.ok) tagNames[id] = (await r.json()).name;
    }));
  }
  const id = TAG_IDS.find(id => tagNames[id] === WELCOME_TAG) || null;
  if (Object.keys(tagNames).length < TAG_IDS.length) tagNames = null; // a lookup failed: try again next time
  return id;
}

// DF-NEW (MAILCHIMP Dec 21 10:25, Trey's go 10:19): until the end of Dec 31 (Central), a BRAND-NEW member gets the
// tag DF-NEW instead of DAILY-FUEL, so December's scheduled DAILY FUEL (sent to DAILY-FUEL) skips them and they get
// MAILCHIMP's own DF-NEW sends with the notes. From Jan 1 this switches itself off. MAILCHIMP adds DAILY-FUEL to DF-NEW on Dec 31.
const DF_NEW_UNTIL = 20270101;
const DAILY_TAG = 'DAILY-FUEL';
const addTag = (key, id, email) => mc(key, `/lists/${LIST_ID}/segments/${id}/members`, 'POST', { email_address: email });

// JOINED (MERGE10): the sign-up date in Central time as a number, YYYYMMDD (APP ROADMAP Dec 16, Track 3).
// Set only when a brand-new member is created; never overwritten, never sent to GA4.
const centralDate = () => +new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replace(/-/g, '');

const okEmail = e => typeof e === 'string' && e.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
const cleanName = n => (typeof n === 'string' ? n : '').replace(/[\u0000-\u001f<>"{}|*\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const cleanText = (s, n) => (typeof s === 'string' ? s : '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);

async function stepEmail(req, key, body) {
  const email = (body.email || '').trim().toLowerCase();
  if (!okEmail(email)) return out(req, { ok: false, error: 'email' }, 400);
  const hash = await md5(email);
  const g = await mc(key, `/lists/${LIST_ID}/members/${hash}?fields=status`);
  let isNew = false;
  if (g.status === 404) {
    const r = await mc(key, `/lists/${LIST_ID}/members`, 'POST', {
      email_address: email,
      status: 'subscribed',
      merge_fields: { SOURCE: cleanText(body.source, 250) || 'direct', JOINED: centralDate() },
    });
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      return out(req, { ok: false, error: /fake|invalid/i.test(e.detail || '') ? 'email' : 'mc', why: cleanText(((e.title || '') + ': ' + (e.detail || '') + (e.errors ? ' ' + JSON.stringify(e.errors) : '')).replace(/[^\s@]+@[^\s@]+/g, '[address]'), 300) }, 400); // why: Mailchimp's short error title (no address), for debugging
    }
    isNew = true;
  } else if (g.ok) {
    const { status } = await g.json();
    // someone who left the list comes back only by confirming by email (Mailchimp's rule); everyone else is already in
    if (status === 'unsubscribed' || status === 'cleaned') await mc(key, `/lists/${LIST_ID}/members/${hash}`, 'PATCH', { status: 'pending' });
  } else return out(req, { ok: false, error: 'mc', why: 'lookup ' + g.status }, 502);
  // the three FUEL tags now (so nobody misses tomorrow's email); the welcome tag waits for the name step
  const w = await welcomeTagId(key);
  const dfNew = isNew && centralDate() < DF_NEW_UNTIL;
  const daily = dfNew ? TAG_IDS.find(id => tagNames && tagNames[id] === DAILY_TAG) : null;
  if (dfNew && !daily) return out(req, { ok: false, error: 'mc' }, 502); // can't tell which tag is DAILY-FUEL: don't guess
  await Promise.all([
    ...TAG_IDS.filter(id => id !== w && id !== daily).map(id => addTag(key, id, email)),
    ...(dfNew ? [mc(key, `/lists/${LIST_ID}/members/${hash}/tags`, 'POST', { tags: [{ name: 'DF-NEW', status: 'active' }] })] : []),
  ]);
  return out(req, { ok: true, t: await makeTicket(key, email, isNew) });
}

async function stepName(req, key, body) {
  const tk = await readTicket(key, body.t);
  if (!tk) return out(req, { ok: false, error: 'ticket' }, 400);
  const hash = await md5(tk.email);
  const name = cleanName(body.fname);
  if (name) {
    // only fill a name for a brand-new sign-up, or a member who has no name yet (so a stranger can't rename someone)
    let may = tk.isNew;
    if (!may) {
      const g = await mc(key, `/lists/${LIST_ID}/members/${hash}?fields=merge_fields.FNAME`);
      may = g.ok && !((await g.json()).merge_fields?.FNAME || '').trim();
    }
    if (may) await mc(key, `/lists/${LIST_ID}/members/${hash}`, 'PATCH', { merge_fields: { FNAME: name, SUBJOPEN: name + ", today's" } });
  }
  const w = await welcomeTagId(key);
  if (w) await addTag(key, w, tk.email);
  return out(req, { ok: true });
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request) });
  if (request.method !== 'POST') return out(request, { ok: false }, 405);
  const key = env.MAILCHIMP_API_KEY;
  if (!key) return out(request, { ok: false, error: 'config' }, 500);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return out(request, { ok: false }, 400); }
  try {
    if (body.step === 'email') return await stepEmail(request, key, body);
    if (body.step === 'name') return await stepName(request, key, body);
  } catch (e) { return out(request, { ok: false, error: 'mc' }, 502); }
  return out(request, { ok: false }, 400);
}
