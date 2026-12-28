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
  const okEmail = e => /^[^\s@,;:<>()\[\]\\"]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(e) && !/\.\.|^\.|\.@/.test(e);
  const gt = (n, p) => { if (typeof gtag === 'function') gtag('event', n, p); };

  // fallback: Mailchimp's form endpoint (JSONP), the way every form worked before Dec 14
  function jsonp(email, sfx) {
    return new Promise(resolve => {
      const cb = 'fftcmc' + Date.now(), s = document.createElement('script');
      let t;
      const fin = ok => { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); resolve(ok); };
      window[cb] = r => fin(!!r && (r.result === 'success' || /already subscribed/i.test(r.msg || '')));
      s.onerror = () => fin(false);
      t = setTimeout(() => fin(false), 15000);
      s.src = MC + '&EMAIL=' + encodeURIComponent(email) + '&tags=' + TAGS + '&SOURCE=' + encodeURIComponent(source() + (sfx || '')) + '&c=' + cb;
      document.head.appendChild(s);
    });
  }

  const st = { t: '', method: '', sent2: false, named: false, timer: 0 };
  const fire = (n, d) => document.dispatchEvent(new CustomEvent('fftc:' + n, { detail: d }));

  // step 1: email. Resolves 'ok' | 'bad' (Mailchimp refused the address) | 'fail'
  async function join(email, method, sfx) { // sfx: added to SOURCE (e.g. ' / today')
    let res = 'fail';
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'email', email, method, source: (source() + (sfx || '')).slice(0, 250) }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok && d.t) { st.t = d.t; res = 'ok'; } else if (d.error === 'email') res = 'bad'; else if (d.why) console.warn('FFTC sign-up refused:', d.why);
    } catch (e) {}
    if (res === 'fail' && await jsonp(email, sfx)) res = 'ok'; // site function unreachable: still sign them up
    if (res === 'ok') {
      if (st.hold) { const h = st.hold; st.hold = null; await h(); } // the sending fill finishes first (MIN_FILL), then the next screen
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
  /* Dec 22 home sign-up (Trey 3:52 PM; SOCIAL MEDIA 3:53 designs): mount(form, {v2:'hero'|'stack'|'panel'|'phone'}).
     1 sending: the button fills with orange while the request is out. 2 "You're in." + first name. 3 the welcome.
     'panel' (the top bar): the bar keeps its email box; steps 2 and 3 open in a panel under the bar,
     the welcome stays PANEL_MS, then the panel slides up and the bar tucks away. Pages without v2 are unchanged. */
  const PANEL_MS = 8000;
  const MIN_FILL = 1200; // the sending fill always shows at least this long (Trey, Dec 22), email and name alike
  const wait = ms => new Promise(r => setTimeout(r, RM() ? 0 : ms));
  const CK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.3l2.6 2.6L11 4.5" fill="none" stroke="#141211" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const RM = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const v2css = document.createElement('style');
  v2css.textContent = [
    '.m-send{position:relative}.m-send input{opacity:.55}',
    '.m-send button{position:relative;overflow:hidden;opacity:1!important}',
    '.m-send button::before{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);background:#FF5300;transition:width .1s linear}',
    /* solid, hard-edged fill: no highlight, no gradient, no blur (Trey 4:20 PM) */
    '.m-send button>.m-lb{position:relative;z-index:1}',
    '.m-send.m-or button{background:#B83A00!important;box-shadow:none!important}',
    '.m-x .m-eye{display:flex;align-items:center;gap:12px;font:800 34px/.9 LS;letter-spacing:.01em;text-transform:uppercase;color:#f1efe6}',
    '.m-x i.m-c{width:30px;height:30px;border-radius:50%;background:#FF5300;display:inline-flex;align-items:center;justify-content:center;flex:none}',
    '.m-x i.m-c svg{width:18px;height:18px}',
    '.m-x .m-q{margin-top:12px;font:700 20px/1.3 Body;color:#f1efe6}',
    '.m-x .m-f{display:flex;flex-direction:row;margin-top:12px;width:min(560px,100%);height:64px;border:1.5px solid rgba(241,239,230,.85);border-radius:14px;overflow:hidden;background:rgba(241,239,230,.07)}',
    '.m-x .m-f input{flex:1;min-width:0;width:auto;height:100%;margin:0;border:0;border-radius:0;background:none;padding:0 20px;font:500 17px Body;color:#f1efe6;outline:none;box-shadow:none}',
    '.m-x .m-f input::placeholder{color:rgba(241,239,230,.55)}',
    '.m-x .m-f button{height:100%;width:var(--bw,238px);margin:0;border-radius:0;flex:none;border:0;padding:0 20px;background:#FF5300;color:#141211;font:700 14px Body;letter-spacing:1.4px;text-transform:uppercase;cursor:pointer}',
    '.m-x .m-f button:hover{background:#FF6A1F}',
    '.m-x .m-skip{display:block;width:min(560px,100%);margin-top:12px;padding:0;border:0;background:none;text-align:right;font:500 15px Body;color:rgba(241,239,230,.72);text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.m-x .m-skip:hover{color:#f1efe6}',
    '.m-x .m-done{font:700 28px/1.25 Body;color:#f1efe6;text-wrap:balance}.m-x .m-done b{color:#FF5300;font-weight:700}',
    '.m-x .m-ck{display:flex;align-items:center;gap:12px;margin-top:12px;font:500 18px/1.4 Body;color:#E6E3D9}.m-x .m-done+.m-ck{margin-top:16px}',
    '.m-x .m-ck i.m-c{width:22px;height:22px}.m-x .m-ck i.m-c svg{width:13px;height:13px}',
    '.m-x.m-in{animation:mFade .3s ease both}@keyframes mFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
    /* stacked (bottom form): full width of the column */
    '.m-stack .m-eye{font-size:40px}.m-stack .m-f{display:block;width:100%;height:auto;border:0;border-radius:0;overflow:visible;background:none}',
    '.m-stack .m-f input{display:block;width:100%;height:64px;border:1.5px solid rgba(241,239,230,.85);border-radius:14px;background:rgba(241,239,230,.07)}',
    '.m-stack .m-f button{display:block;width:100%;height:64px;margin-top:12px;border-radius:14px}.m-stack .m-skip{width:100%}',
    /* phones (body.mo), the bottom form (SOCIAL MEDIA 4:28 PM, Trey 4:27): stacked, phone sizes, Skip left-aligned */
    '.m-ph .m-eye{font-size:34px}.m-ph .m-q{margin-top:16px}',
    '.m-ph .m-f input{height:var(--ctl,56px);padding:0 16px;font-size:16px}',
    '.m-ph .m-f button{height:var(--ctl,56px);font:700 16px Body;letter-spacing:1.2px}',
    '.m-ph .m-skip{width:auto;margin-top:0;padding:13px 0;text-align:left;font-size:16px;line-height:18px}',
    '.m-ph .m-done{font-size:26px}.m-ph .m-ck{font-size:17px}',
    /* the top-bar panel */
    '.m-pan{position:absolute;left:0;right:0;z-index:2;padding:28px 32px 32px;background:#141211;border:1px solid rgba(241,239,230,.1);border-top:0;border-radius:0 0 16px 16px;box-shadow:0 24px 48px rgba(0,0,0,.45);overflow:hidden;transform-origin:top;animation:mDown .25s ease both}',
    '.m-pan.m-up{animation:mUp .25s ease both}@keyframes mDown{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}@keyframes mUp{to{opacity:0;transform:translateY(-12px)}}',
    '.m-pan .m-done{font-size:24px;padding-right:40px}.m-pan .m-eye{padding-right:40px}.m-pan .m-f,.m-pan .m-skip{width:100%}',
    '.m-pan .m-xb{position:absolute;top:16px;right:16px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(241,239,230,.25);background:rgba(241,239,230,.06);color:#f1efe6;font:400 20px/1 Body;display:grid;place-items:center;cursor:pointer;padding:0}',
    '.m-pan .m-xb:hover{background:rgba(241,239,230,.14)}',
    '.m-pan .m-tl{position:absolute;left:0;bottom:0;height:3px;width:100%;background:#FF5300;transform-origin:left}',
    '.m-dim{opacity:.4;pointer-events:none}',
    '@media (prefers-reduced-motion:reduce){.m-x.m-in,.m-pan,.m-pan.m-up{animation:none}.m-send button::before{transition:none}}'
  ].join('');
  document.head.appendChild(v2css);

  // sending: fill creeps toward 90% while the request is out, snaps to full on success
  function sending(box, on, ok) {
    const f = box.form, b = f.querySelector('button');
    if (on) {
      box.lbl = b.innerHTML;
      b.style.width = b.getBoundingClientRect().width + 'px'; // same width as before the click (Trey)
      b.innerHTML = '<span class="m-lb">Signing you up\u2026</span>';
      f.classList.add('m-send');
      box.t0 = Date.now(); f.style.setProperty('--p', '0%');
      box.fill = setInterval(() => { const p = 92 * (1 - Math.exp(-(Date.now() - box.t0) / 500)); f.style.setProperty('--p', p.toFixed(1) + '%'); }, 50);
      return Promise.resolve();
    }
    clearInterval(box.fill);
    if (ok) { f.style.setProperty('--p', '100%'); return new Promise(r => setTimeout(r, RM() ? 0 : 280)); }
    f.classList.remove('m-send'); b.innerHTML = box.lbl; b.style.width = ''; return Promise.resolve();
  }
  function endSend(box) { const f = box.form; clearInterval(box.fill); f.classList.remove('m-send'); f.style.removeProperty('--p'); if (box.lbl != null) f.querySelector('button').innerHTML = box.lbl; f.querySelector('button').style.width = ''; }

  function v2html(stage, fname, box) {
    if (stage === 'ask') return '<div class="m-eye"><i class="m-c">' + CK + '</i>You\u2019re in.</div>' +
      '<p class="m-q">What\u2019s your first name?</p>' +
      '<form class="m-f" novalidate><input name="fname" placeholder="First name" aria-label="First name" autocomplete="given-name" maxlength="40"><button type="submit">Continue</button></form>' +
      '<button type="button" class="m-skip">Skip for now</button>';
    return '<p class="m-done">We\u2019re so excited you\u2019re here' + (fname ? (box && box.v2 === 'phone' ? ',\u00a0<b>' : ', <b>') + esc(fname) + '.</b>' : '.') + '</p>' +
      '<p class="m-ck"><i class="m-c">' + CK + '</i><span>A welcome from Coach Trey is on its way to your inbox.</span></p>' +
      '<p class="m-ck"><i class="m-c">' + CK + '</i><span>Your first DAILY\u00a0FUEL arrives tomorrow morning.</span></p>';
  }
  async function fillRun(f) {
    if (!f || f.classList.contains('m-send')) return false;
    const pb = { form: f };
    f.classList.add('m-or'); f.querySelector('button').disabled = true;
    await sending(pb, true);
    await wait(MIN_FILL);
    clearInterval(pb.fill); f.style.setProperty('--p', '100%');
    await wait(280);
    return true;
  }
  function wire(el) {
    // Continue shows the same "Signing you up…" fill (at least MIN_FILL), then the welcome (Trey, Dec 22)
    const f = el.querySelector('.m-f');
    // Skip shows the same fill on the Continue button, then the welcome without a name (Trey, Dec 22)
    const go = async v => { if (await fillRun(f)) name(v); };
    if (f) f.addEventListener('submit', e => { e.preventDefault(); go(f.fname.value); });
    const k = el.querySelector('.m-skip'); if (k) k.addEventListener('click', () => { if (f) go(''); else name(''); });
  }
  // in place (hero, bottom): the wrapper's height glides while the new step fades in
  function v2place(box, stage, fname) {
    const wrap = box.form.parentElement, h0 = wrap.offsetHeight;
    endSend(box);
    box.form.hidden = true; if (box.err) box.err.hidden = true; if (box.vm) box.vm.hidden = true;
    let nx = box.nx;
    if (!nx) { nx = box.nx = document.createElement('div'); box.form.after(nx); }
    nx.className = 'nx m-x m-in' + (box.v2 === 'stack' ? ' m-stack' : box.v2 === 'phone' ? ' m-stack m-ph' : '');
    nx.dataset.stage = stage;
    if (box.bw) nx.style.setProperty('--bw', box.bw + 'px');
    nx.innerHTML = v2html(stage, fname, box); wire(nx);
    if (stage === 'ask' && box.mine) { const i = nx.querySelector('input'); if (i) i.focus({ preventScroll: true }); }
    const h1 = wrap.offsetHeight;
    if (!RM() && wrap.animate && h0 !== h1) { wrap.style.overflow = 'hidden'; const a = wrap.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: 'ease' }); a.onfinish = a.oncancel = () => { wrap.style.overflow = ''; }; }
    if (box.onstage) box.onstage(stage, nx, fname);
  }
  // the top bar: a panel under it
  function v2panel(box, stage, fname) {
    const bar = box.form.closest('.sbar'), sb = box.form.parentElement;
    endSend(box);
    if (box.vm) box.vm.hidden = true;
    if (!box.mine) { box.form.classList.add('m-dim'); if (bar) bar.classList.add('m-gone'); return; } // joined elsewhere: the bar just tucks away
    if (box.closed) return;
    box.form.classList.add('m-dim');
    let pn = box.nx;
    if (!pn) {
      pn = box.nx = document.createElement('div'); pn.className = 'm-x m-pan'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', 'Sign-up');
      sb.appendChild(pn);
      if (bar) { bar.classList.add('m-pin'); pn.style.top = 'calc(100% + ' + (bar.offsetHeight - sb.offsetTop - sb.offsetHeight) + 'px)'; }
    }
    pn.dataset.stage = stage;
    pn.innerHTML = '<button type="button" class="m-xb" aria-label="Close">\u00d7</button>' + v2html(stage, fname, box) + (stage === 'done' ? '<span class="m-tl"></span>' : '');
    wire(pn);
    if (stage === 'ask') { const i = pn.querySelector('input'); if (i) i.focus({ preventScroll: true }); }
    const shut = () => {
      if (box.closed) return; box.closed = true; clearTimeout(box.pt); if (box.ta) box.ta.cancel();
      const go = () => { pn.remove(); if (bar) { bar.classList.remove('m-pin'); bar.classList.add('m-gone'); } };
      if (RM()) go(); else { pn.classList.add('m-up'); setTimeout(go, 250); }
    };
    pn.querySelector('.m-xb').addEventListener('click', shut);
    if (stage === 'done') {
      const tl = pn.querySelector('.m-tl');
      if (tl.animate && !RM()) {
        box.ta = tl.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: PANEL_MS, easing: 'linear', fill: 'forwards' });
        box.ta.onfinish = shut;
        pn.addEventListener('mouseenter', () => box.ta.pause()); pn.addEventListener('mouseleave', () => { if (!box.closed) box.ta.play(); });
      } else box.pt = setTimeout(shut, PANEL_MS);
    }
    if (box.onstage) box.onstage(stage, pn, fname);
  }

  function render(box, stage, fname) {
  if (box.v2) return box.v2 === 'panel' ? v2panel(box, stage, fname) : v2place(box, stage, fname);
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
  document.addEventListener('fftc:joined', () => boxes.forEach(b => {
    if (b.nx) return;
    render(b, 'ask');
  }));
  document.addEventListener('fftc:named', e => boxes.forEach(b => render(b, 'done', e.detail.fname)));

  function mount(form, o) {
    if (!form) return;
    const box = { form, err: o.err, onstage: o.onstage, v2: o.v2 || '', fx: !!o.fill };
    if (box.fx) form.classList.add('m-or'); // fill only (the player): orange button, its own screens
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
      const fl = box.v2 || box.fx;
      if (box.v2) { box.mine = true; box.bw = box.v2 === 'hero' ? b.offsetWidth : 0; boxes.forEach(x => { if (x !== box) x.mine = false; }); }
      if (fl) {
        await sending(box, true);
        st.hold = async () => { await wait(Math.max(0, MIN_FILL - (Date.now() - box.t0))); clearInterval(box.fill); box.form.style.setProperty('--p', '100%'); await wait(280); };
      }
      const r = await join(v, o.method, o.suffix);
      st.hold = null;
      busy = false; b.disabled = false;
      if (fl && r !== 'ok') sending(box, false, false);
      if (box.fx && r === 'ok') endSend(box);
      if (r === 'ok') { const f = box.nx && box.nx.querySelector('input'); if (f) f.focus({ preventScroll: true }); }
      else if (r === 'bad') { bad(true); m.focus(); }
      else if (box.err) box.err.hidden = false;
    });
  }

  // old call (email + name together), kept for any page that still uses it
  async function send(fname, email, method) { const r = await join(email, method); if (r === 'ok') name(fname); return r === 'ok'; }
  return { join, name, mount, send, okEmail, fill: fillRun };
})();
