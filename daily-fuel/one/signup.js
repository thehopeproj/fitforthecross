/* DAILY FUEL sign-up, shared by every form on the home page and the first-session player.
   Dec 14 rebuild (SOCIAL MEDIA 12:05, APP ROADMAP 11:31/12:40, MAILCHIMP 12:30):
   - ONE field (email). /api/subscribe adds the member the moment it is sent (SOURCE + FUEL tags).
   - Then the same spot asks "What's your name?". The name (or a skip, a 1-minute wait, or leaving the page)
     sends step 2: FNAME + SUBJOPEN and the FFTC - ATHLETE tag that starts the welcome emails.
   - If /api/subscribe can't be reached, it falls back to Mailchimp's form endpoint (email only, all tags at once).
   GA4: sign_up {method} on success (+ the Google Ads conversion), name_given {method, given}. Never a name or an email. */
window.FFTCSignup = (() => {
  const API = '/api/subscribe';
  const MC = 'https://hopeinatx.us20.list-manage.com/subscribe/post-json?u=08c28cafddc184dc979b74298&id=6951e60d22&f_id=007b59eef0';
  const TAGS = '4217686,4217630,4217688,4217687';
  const WAIT = 60000;
  function source() {
    const p = new URLSearchParams(location.search);
    let src = '';
    if (p.get('utm_source')) src = [p.get('utm_source'), p.get('utm_medium'), p.get('utm_campaign')].filter(Boolean).join(' / ');
    else if (p.has('gclid') || p.has('gbraid') || p.has('wbraid')) src = 'google / cpc';
    else if (document.referrer) {
      try { const h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== location.hostname.replace(/^www\./, '')) src = h + ' / referral'; } catch (e) {}
    }
    let saved = '';
    try { saved = localStorage.getItem('fftc_source') || ''; } catch (e) {}
    if (!saved && src) { try { localStorage.setItem('fftc_source', src); } catch (e) {} }
    return (saved || src || 'direct').slice(0, 250);
  }
  source(); // record first touch on page load, like index.html
  const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const gt = (n, p) => { if (typeof gtag === 'function') gtag('event', n, p); };

  // fallback: Mailchimp's form endpoint (JSONP), the way every form worked before Dec 14
  function jsonp(email) {
    return new Promise(resolve => {
      const cb = 'fftcmc' + Date.now(), s = document.createElement('script');
      let t;
      const fin = ok => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); resolve(ok); };
      window[cb] = r => fin(!!r && (r.result === 'success' || /already subscribed/i.test(r.msg || '')));
      s.onerror = () => fin(false);
      t = setTimeout(() => fin(false), 15000);
      s.src = MC + '&EMAIL=' + encodeURIComponent(email) + '&tags=' + TAGS + '&SOURCE=' + encodeURIComponent(source()) + '&c=' + cb;
      document.head.appendChild(s);
    });
  }

  const st = { t: '', method: '', sent2: false, named: false, timer: 0 };
  const fire = (n, d) => document.dispatchEvent(new CustomEvent('fftc:' + n, { detail: d }));

  // step 1: email. Resolves 'ok' | 'bad' (Mailchimp refused the address) | 'fail'
  async function join(email, method) {
    let res = 'fail';
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'email', email, method, source: source() }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok && d.t) { st.t = d.t; res = 'ok'; } else if (d.error === 'email') res = 'bad';
    } catch (e) {}
    if (res === 'fail' && await jsonp(email)) res = 'ok'; // site function unreachable: still sign them up
    if (res === 'ok') {
      st.method = method;
      gt('sign_up', { method });
      gt('conversion', { send_to: 'AW-16954441745/ueitCMiawLEdEJGAwZQ_' });
      clearTimeout(st.timer);
      if (st.t) st.timer = setTimeout(() => step2('', false), WAIT); // nobody waits long for a welcome
      fire('joined', { method });
    }
    return res;
  }
  function step2(fname, beacon) {
    if (!st.t || (!fname && st.sent2)) return;
    st.sent2 = true; clearTimeout(st.timer);
    const body = JSON.stringify({ step: 'name', t: st.t, fname });
    if (beacon && navigator.sendBeacon) navigator.sendBeacon(API, new Blob([body], { type: 'application/json' }));
    else fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
  addEventListener('pagehide', () => { if (st.t && !st.sent2) step2('', true); });

  // step 2: the name ('' = skipped). A name typed after the 1-minute send still goes through.
  function name(fname) {
    fname = (fname || '').trim().slice(0, 40);
    if (st.named) return;
    st.named = true;
    step2(fname, false);
    gt('name_given', { method: st.method, given: fname ? 'yes' : 'no' });
    fire('named', { fname });
  }

  /* mount(form, {method, err, onstage}): wires a one-field form (an email input + a submit button).
     After step 1 the form is hidden and a .nx block takes its place (data-stage ask|done);
     every mounted form on the page follows along, so the hero, bar and bottom always agree. */
  const boxes = [];
  const BAD = 'Please enter a valid email address.';
  // default look, so every page that mounts a form shows it; pages can restyle .vmsg
  const css = document.createElement('style');
  css.textContent = '.vmsg{margin-top:10px;font-weight:700;font-size:15px;line-height:1.35;color:#FF5300}.vmsg[hidden]{display:none!important}form.bad input[type=email]{border-color:#FF5300!important}';
  document.head.appendChild(css);
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MSG = 'Look for Coach Trey in your inbox tomorrow morning.';
  function render(box, stage, fname) {
    box.form.hidden = true;
    if (box.err) box.err.hidden = true;
    if (box.vm) box.vm.hidden = true;
    let nx = box.nx;
    if (!nx) { nx = box.nx = document.createElement('div'); nx.className = 'nx'; box.form.after(nx); }
    nx.dataset.stage = stage;
    if (stage === 'ask') {
      nx.innerHTML = '<p class="nx-q"><b>Welcome to DAILY&nbsp;FUEL.</b> <span>What&rsquo;s your name?</span></p>' +
        '<form class="nx-f" novalidate><input name="fname" placeholder="First name" aria-label="First name" autocomplete="given-name" maxlength="40"><button type="submit">Done</button></form>' +
        '<p class="nx-m">' + MSG + '</p>';
      nx.querySelector('form').addEventListener('submit', e => { e.preventDefault(); name(e.target.fname.value); });
    } else {
      nx.innerHTML = '<p class="nx-m nx-w">' + (fname ? '<b>Welcome, ' + esc(fname) + '.</b> ' : '') + MSG + '</p>';
    }
    if (box.onstage) box.onstage(stage, nx, fname);
  }
  document.addEventListener('fftc:joined', () => boxes.forEach(b => { if (!b.nx) render(b, 'ask'); }));
  document.addEventListener('fftc:named', e => boxes.forEach(b => render(b, 'done', e.detail.fname)));

  function mount(form, o) {
    if (!form) return;
    const box = { form, err: o.err, onstage: o.onstage };
    boxes.push(box);
    const m = form.querySelector('input[type=email]'), b = form.querySelector('button');
    // a bad or empty email: orange border + one message (Trey, Dec 14 2:38 PM). "That didn't go through" stays for failed sends only.
    let vm = o.vmsg;
    if (!vm) { vm = document.createElement('p'); vm.className = 'vmsg'; form.after(vm); }
    vm.id = vm.id || 'vm' + boxes.length; vm.hidden = true; vm.setAttribute('role', 'alert');
    vm.textContent = BAD; box.vm = vm;
    m.setAttribute('aria-describedby', vm.id);
    const bad = on => { form.classList.toggle('bad', on); m.setAttribute('aria-invalid', on ? 'true' : 'false'); vm.hidden = !on; if (on && box.err) box.err.hidden = true; };
    m.addEventListener('input', () => { if (form.classList.contains('bad')) bad(false); });
    let busy = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      const v = m.value.trim();
      if (!okEmail(v)) { bad(true); m.focus(); return; }
      bad(false);
      busy = true; b.disabled = true; if (box.err) box.err.hidden = true;
      const r = await join(v, o.method);
      busy = false; b.disabled = false;
      if (r === 'ok') { const f = box.nx && box.nx.querySelector('input'); if (f) f.focus({ preventScroll: true }); }
      else if (r === 'bad') { bad(true); m.focus(); }
      else if (box.err) box.err.hidden = false;
    });
  }

  // old call (email + name together), kept for any page that still uses it
  async function send(fname, email, method) { const r = await join(email, method); if (r === 'ok') name(fname); return r === 'ok'; }
  return { join, name, mount, send, okEmail };
})();
