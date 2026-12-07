// Same logic as the live thehopeproject.co worker (_worker.js), moved Dec 7, 2026.
const LIST_ID = '6951e60d22';
const MC_SERVER = 'us20';
const PREF_TAGS = ['DAILY-FUEL', 'WEEKLY-FUEL', 'MONTHLY-FUEL'];

function mcHeaders(apiKey) {
  return {
    'Authorization': `Basic ${btoa('anystring:' + apiKey)}`,
    'Content-Type': 'application/json',
  };
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': 'https://fitforthecross.com',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  });
}

// Privacy (Trey, Dec 7): answer only when the email AND that member's Mailchimp unique ID (*|UNIQID|*) match.
// Anything else gets the same neutral answer, so the API can't be used to check who's subscribed.
const NEUTRAL = { error: 'Open this page from your newest FUEL email' };

async function getMember(email, apiKey, id) {
  if (!email || !id || !/^[0-9a-f]{6,20}$/i.test(id)) return null;
  const res = await fetch(
    `https://${MC_SERVER}.api.mailchimp.com/3.0/search-members?query=${encodeURIComponent(email)}&list_id=${LIST_ID}`,
    { headers: mcHeaders(apiKey) }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const m = data.exact_matches?.members?.[0];
  return m && m.unique_email_id === id ? m : null;
}

async function handlePreferences(request, env) {
  const apiKey = env.MAILCHIMP_API_KEY;
  if (!apiKey) return json({ error: 'Server misconfiguration' }, 500);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const member = await getMember(url.searchParams.get('email'), apiKey, url.searchParams.get('id'));
    if (!member) return json(NEUTRAL, 404);

    const res = await fetch(
      `https://${MC_SERVER}.api.mailchimp.com/3.0/lists/${LIST_ID}/members/${member.id}/tags`,
      { headers: mcHeaders(apiKey) }
    );
    if (!res.ok) return json({ error: 'Could not load tags' }, 500);

    const data = await res.json();
    const activeTags = (data.tags || []).map(t => t.name);
    const prefs = {};
    for (const tag of PREF_TAGS) prefs[tag] = activeTags.includes(tag);
    return json({
      prefs,
      fname: member.merge_fields?.FNAME || '',
      lname: member.merge_fields?.LNAME || '',
    }, 200);
  }

  if (request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
    const { email, id, tag, active } = body;
    if (!tag || active === undefined || !PREF_TAGS.includes(tag)) return json({ error: 'Invalid request' }, 400);

    const member = await getMember(email, apiKey, id);
    if (!member) return json(NEUTRAL, 404);
    const hash = member.id;

    const res = await fetch(
      `https://${MC_SERVER}.api.mailchimp.com/3.0/lists/${LIST_ID}/members/${hash}/tags`,
      {
        method: 'POST',
        headers: mcHeaders(apiKey),
        body: JSON.stringify({ tags: [{ name: tag, status: active ? 'active' : 'inactive' }] }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return json({ error: err.detail || 'Mailchimp error' }, 500);
    }
    return json({ ok: true }, 200);
  }

  return json({ error: 'Method not allowed' }, 405);
}

export async function onRequest(context) {
  return handlePreferences(context.request, context.env);
}
