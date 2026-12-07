const LIST_ID = '6951e60d22';
const MC_SERVER = 'us20';
const PREF_TAGS = ['DAILY-FUEL', 'WEEKLY-FUEL', 'MONTHLY-FUEL'];

// Pure-JS MD5 for subscriber hash (Web Crypto doesn't support MD5)
function md5(str) {
  function safeAdd(x, y) { const lsw = (x & 0xffff) + (y & 0xffff); return (((x >> 16) + (y >> 16) + (lsw >> 16)) << 16) | (lsw & 0xffff); }
  function bitRotateLeft(num, cnt) { return (num << cnt) | (num >>> (32 - cnt)); }
  function md5cmn(q, a, b, x, s, t) { return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b); }
  function md5ff(a, b, c, d, x, s, t) { return md5cmn((b & c) | (~b & d), a, b, x, s, t); }
  function md5gg(a, b, c, d, x, s, t) { return md5cmn((b & d) | (c & ~d), a, b, x, s, t); }
  function md5hh(a, b, c, d, x, s, t) { return md5cmn(b ^ c ^ d, a, b, x, s, t); }
  function md5ii(a, b, c, d, x, s, t) { return md5cmn(c ^ (b | ~d), a, b, x, s, t); }

  const encoded = unescape(encodeURIComponent(str));
  const len8 = encoded.length;
  const len32 = len8 >> 2;
  const extra = len8 % 4;
  const M = new Array(len32 + (extra ? 1 : 0) + 2).fill(0);
  for (let i = 0; i < len8; i++) M[i >> 2] |= encoded.charCodeAt(i) << ((i % 4) * 8);
  M[len8 >> 2] |= 0x80 << ((len8 % 4) * 8);
  M[M.length - 1] = len8 * 8;

  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
  for (let i = 0; i < M.length; i += 16) {
    const [aa, bb, cc, dd] = [a, b, c, d];
    a = md5ff(a,b,c,d,M[i],7,-680876936); d = md5ff(d,a,b,c,M[i+1],12,-389564586); c = md5ff(c,d,a,b,M[i+2],17,606105819); b = md5ff(b,c,d,a,M[i+3],22,-1044525330);
    a = md5ff(a,b,c,d,M[i+4],7,-176418897); d = md5ff(d,a,b,c,M[i+5],12,1200080426); c = md5ff(c,d,a,b,M[i+6],17,-1473231341); b = md5ff(b,c,d,a,M[i+7],22,-45705983);
    a = md5ff(a,b,c,d,M[i+8],7,1770035416); d = md5ff(d,a,b,c,M[i+9],12,-1958414417); c = md5ff(c,d,a,b,M[i+10],17,-42063); b = md5ff(b,c,d,a,M[i+11],22,-1990404162);
    a = md5ff(a,b,c,d,M[i+12],7,1804603682); d = md5ff(d,a,b,c,M[i+13],12,-40341101); c = md5ff(c,d,a,b,M[i+14],17,-1502002290); b = md5ff(b,c,d,a,M[i+15],22,1236535329);
    a = md5gg(a,b,c,d,M[i+1],5,-165796510); d = md5gg(d,a,b,c,M[i+6],9,-1069501632); c = md5gg(c,d,a,b,M[i+11],14,643717713); b = md5gg(b,c,d,a,M[i],20,-373897302);
    a = md5gg(a,b,c,d,M[i+5],5,-701558691); d = md5gg(d,a,b,c,M[i+10],9,38016083); c = md5gg(c,d,a,b,M[i+15],14,-660478335); b = md5gg(b,c,d,a,M[i+4],20,-405537848);
    a = md5gg(a,b,c,d,M[i+9],5,568446438); d = md5gg(d,a,b,c,M[i+14],9,-1019803690); c = md5gg(c,d,a,b,M[i+3],14,-187363961); b = md5gg(b,c,d,a,M[i+8],20,1163531501);
    a = md5gg(a,b,c,d,M[i+13],5,-1444681467); d = md5gg(d,a,b,c,M[i+2],9,-51403784); c = md5gg(c,d,a,b,M[i+7],14,1735328473); b = md5gg(b,c,d,a,M[i+12],20,-1926607734);
    a = md5hh(a,b,c,d,M[i+5],4,-378558); d = md5hh(d,a,b,c,M[i+8],11,-2022574463); c = md5hh(c,d,a,b,M[i+11],16,1839030562); b = md5hh(b,c,d,a,M[i+14],23,-35309556);
    a = md5hh(a,b,c,d,M[i+1],4,-1530992060); d = md5hh(d,a,b,c,M[i+4],11,1272893353); c = md5hh(c,d,a,b,M[i+7],16,-155497632); b = md5hh(b,c,d,a,M[i+10],23,-1094730640);
    a = md5hh(a,b,c,d,M[i+13],4,681279174); d = md5hh(d,a,b,c,M[i],11,-358537222); c = md5hh(c,d,a,b,M[i+3],16,-722521979); b = md5hh(b,c,d,a,M[i+6],23,76029189);
    a = md5hh(a,b,c,d,M[i+9],4,-640364487); d = md5hh(d,a,b,c,M[i+12],11,-421815835); c = md5hh(c,d,a,b,M[i+15],16,530742520); b = md5hh(b,c,d,a,M[i+2],23,-995338651);
    a = md5ii(a,b,c,d,M[i],6,-198630844); d = md5ii(d,a,b,c,M[i+7],10,1126891415); c = md5ii(c,d,a,b,M[i+14],15,-1416354905); b = md5ii(b,c,d,a,M[i+5],21,-57434055);
    a = md5ii(a,b,c,d,M[i+12],6,1700485571); d = md5ii(d,a,b,c,M[i+3],10,-1894986606); c = md5ii(c,d,a,b,M[i+10],15,-1051523); b = md5ii(b,c,d,a,M[i+1],21,-2054922799);
    a = md5ii(a,b,c,d,M[i+8],6,1873313359); d = md5ii(d,a,b,c,M[i+15],10,-30611744); c = md5ii(c,d,a,b,M[i+6],15,-1560198380); b = md5ii(b,c,d,a,M[i+13],21,1309151649);
    a = md5ii(a,b,c,d,M[i+4],6,-145523070); d = md5ii(d,a,b,c,M[i+11],10,-1120210379); c = md5ii(c,d,a,b,M[i+2],15,718787259); b = md5ii(b,c,d,a,M[i+9],21,-343485551);
    a = safeAdd(a, aa); b = safeAdd(b, bb); c = safeAdd(c, cc); d = safeAdd(d, dd);
  }

  return [a, b, c, d].map(n => {
    let hex = '';
    for (let j = 0; j < 4; j++) hex += ('0' + ((n >> (j * 8)) & 0xff).toString(16)).slice(-2);
    return hex;
  }).join('');
}

function getSubscriberHash(email) {
  return md5(email.trim().toLowerCase());
}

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

export async function onRequest(context) {
  const { request, env } = context;
  const apiKey = env.MAILCHIMP_API_KEY;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  if (!apiKey) {
    return json({ error: 'Server misconfiguration' }, 500);
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const email = url.searchParams.get('email');
    if (!email) return json({ error: 'Missing email' }, 400);

    const hash = getSubscriberHash(email);
    const res = await fetch(
      `https://${MC_SERVER}.api.mailchimp.com/3.0/lists/${LIST_ID}/members/${hash}/tags`,
      { headers: mcHeaders(apiKey) }
    );

    if (!res.ok) return json({ error: 'Subscriber not found', mc: res.status }, 404);

    const data = await res.json();
    const activeTags = (data.tags || []).map(t => t.name);
    const prefs = {};
    for (const tag of PREF_TAGS) {
      prefs[tag] = activeTags.includes(tag);
    }
    return json(prefs, 200);
  }

  if (request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

    const { email, tag, active } = body;
    if (!email || !tag || active === undefined) return json({ error: 'Missing fields' }, 400);
    if (!PREF_TAGS.includes(tag)) return json({ error: 'Invalid tag' }, 400);

    const hash = getSubscriberHash(email);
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
