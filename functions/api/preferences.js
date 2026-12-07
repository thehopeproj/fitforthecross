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
    'Access-Control-Allow-Origin': '*',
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

async function getMember(email, apiKey) {
  const res = await fetch(
    `https://${MC_SERVER}.api.mailchimp.com/3.0/search-members?query=${encodeURIComponent(email)}&list_id=${LIST_ID}`,
    { headers: mcHeaders(apiKey) }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.exact_matches?.members?.[0] || null;
}

async function handlePreferences(request, env) {
  const apiKey = env.MAILCHIMP_API_KEY;
  if (!apiKey) return json({ error: 'Server misconfiguration' }, 500);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const email = url.searchParams.get('email');
    if (!email) return json({ error: 'Missing email' }, 400);

    const member = await getMember(email, apiKey);
    if (!member) return json({ error: 'Subscriber not found' }, 404);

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
    const { email, tag, active } = body;
    if (!email || !tag || active === undefined) return json({ error: 'Missing fields' }, 400);
    if (!PREF_TAGS.includes(tag)) return json({ error: 'Invalid tag' }, 400);

    const member = await getMember(email, apiKey);
    if (!member) return json({ error: 'Subscriber not found' }, 404);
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
