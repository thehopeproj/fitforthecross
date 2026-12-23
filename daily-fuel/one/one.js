/* ONE VIDEO first session player (Dec 12).
   One Stream video: warm-up → Gratitude → wrap-up → closing screen, all timed inside the video (VIDEO 14:30).
   Page: X, captions, the 5A pill (play/pause, scrub, time, CC), then the sign-up form over the closing frame.
   Two ways in: the home page (any link to /start/ opens this over the page, sound on the tap)
   or /start/ itself (arrival screen 7, then the same player).
   PROTOTYPE: the form posts nothing; no GA4. Time marks only go to the console until the real sign-up is wired. */
(() => {
  const ME = document.currentScript;
  const CFG = {
    stream: 'https://customer-jjfzxadb1d7p720a.cloudflarestream.com',
    hls: 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js',
    id: ME.dataset.id,
    dur: parseFloat(ME.dataset.dur) || 766.5,
    base: ME.src.replace(/[^/]*$/, ''),
    mode: ME.dataset.mode || 'home', // 'home' (over the page) or 'start' (arrival first, X goes home)
    // v0.19 time marks (VIDEO 14:30), anonymous
    marks: { warmup_end: 370.4, practice_start: 371.9, chime: 551.9, wrapup_start: 553.7, amen: 764.5, fade_out: 765.5 }
  };
  const DESK = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1)').matches && matchMedia('(hover:hover)').matches;
  // INSIDE THE PHONE (home page, computers, Dec 13): data-inline = the hero phone's screen; the player lives there instead of over the page
  const HOST = ME.dataset.inline && matchMedia('(min-width:1100px)').matches ? document.querySelector(ME.dataset.inline) : null;
  // GA4 (v0.19/v0.20): anonymous only. Never put names, emails or form text in here.
  const ev = (name, p) => {
    const q = Object.assign({ session_id: 'first-session', entry: CFG.mode === 'start' ? 'direct' : 'home' }, p || {});
    try { if (typeof gtag === 'function') gtag('event', 'guided_' + name, q); } catch (e) {}
    try { console.log('[one]', name, q); } catch (e) {}
  };
  const IC = {
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>'
  };

  /* ---------- build the layer ---------- */
  const O = document.createElement('div');
  O.className = 'o1';
  O.setAttribute('role', 'dialog');
  O.setAttribute('aria-label', 'Your first fuel session');
  O.innerHTML =
    '<div class="dimbg" data-a="close"></div>' +
    '<div class="box">' +
      '<video playsinline webkit-playsinline preload="none"' + (HOST ? ' poster="' + CFG.base + 'poster.jpg"' : '') + '></video>' +
      '<div class="post" style="background-image:url(' + CFG.base + 'poster.jpg)"></div>' +
      '<div class="hit" data-a="tap"></div>' +
      '<button class="snd" data-a="unmute">' + (DESK ? 'Click' : 'Tap') + ' for sound</button>' +
      '<div class="cap" aria-live="off"><p><span></span></p></div>' +
      '<div class="pill"><button class="pp" data-a="toggle" aria-label="Pause">' + IC.pause + '</button>' +
        '<div class="tk" role="slider" aria-label="Position"><b></b></div><span class="rem">0:00 / ' + fmt(CFG.dur) + '</span>' +
        '<button class="ccb" data-a="cc" aria-label="Captions">CC</button></div>' +
      '<div class="lay e2" id="o1form">' +
        '<div class="hd"><h2>Your soul will be hungry again <em>tomorrow.</em></h2></div>' +
        '<div class="bt"><form novalidate class="ef">' +
          '<input id="o1e" name="email" type="email" autocomplete="email" inputmode="email" placeholder="Your email address" aria-label="Email">' +
          '<button class="btn" type="submit">Sign up for DAILY\u00a0FUEL</button>' +
        '</form>' +
        '<p class="fine err" hidden>That didn\u2019t go through. Please check your email address and try again.</p>' +
        '<p class="proto">Prototype: nothing is sent.</p>' +
        '<p class="fine foot">One email each morning, plus a few extras from Coach Trey. Free. Unsubscribe anytime. <a href="/privacy/" target="_blank" rel="noopener">Privacy policy</a></p>' +
        '<button class="wa" data-a="again">Watch again</button>' +
      '</div></div>' +
      '<div class="lay e2" id="o1done"></div>' +
    '</div>' +
    '<button class="x" data-a="close" aria-label="Close">' + IC.x + '</button>';
  const $ = s => O.querySelector(s);
  const V = $('video'), POST = $('.post'), PP = $('.pp'), TK = $('.tk'), TB = $('.tk b'), REM = $('.rem'), CCB = $('.ccb'), CAP = $('.cap'), CAPT = $('.cap span');
  const FORM = $('#o1form'), DONE = $('#o1done'), WAB = FORM.querySelector('.wa');
  if (HOST) O.classList.add('inl');
  function mount() { if (!O.isConnected) { if (!V.poster) V.poster = CFG.base + 'poster.jpg'; (HOST || document.body).appendChild(O); } } // phones: the poster loads only when the session opens
  const state = () => { document.body.classList.toggle('one-on', O.classList.contains('on')); };

  /* ---------- AFTER A TRY (APP ROADMAP 10:25 AM, Dec 15; home page, phones + tablets only): the phone remembers that the
     session was started (TRY seconds or more) and where it stopped, so the page's bottom bar can switch to "Sign up" +
     "Keep watching" and a reload resumes. Stored on the device only (fftc_o1); nothing identifies a person. ---------- */
  const TRY = 30; // seconds watched before the bar switches; one number, easy to change
  const MEM = !HOST && CFG.mode === 'home';
  const KEY = 'fftc_o1';
  let mem = {};
  if (MEM) try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { mem = {}; }
  let resumeAt = MEM && mem.t > 0 && !mem.done ? mem.t : 0;
  function save(o) {
    if (!MEM) return;
    const was = !!(mem.tried || mem.done);
    Object.assign(mem, o);
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {}
    if (!was && (mem.tried || mem.done)) document.dispatchEvent(new CustomEvent('fftc:tried'));
  }
  const partial = () => MEM && mem.tried && !mem.done && !signed;

  function fmt(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  const dur = () => (V.duration && isFinite(V.duration)) ? V.duration : CFG.dur;

  /* ---------- video source (Stream HLS; Safari plays it natively) ---------- */
  const NATIVE = !!V.canPlayType('application/vnd.apple.mpegurl');
  let hls = null, srcSet = false, hlsP = null, prepP = null;
  const URL_ = () => CFG.stream + '/' + CFG.id + '/manifest/video.m3u8';
  function loadHls() { return hlsP || (hlsP = new Promise((ok, no) => { if (window.Hls) return ok(); const s = document.createElement('script'); s.src = CFG.hls; s.onload = ok; s.onerror = no; document.head.appendChild(s); })); }
  function prepare() {
    if (prepP) return prepP;
    if (!CFG.id) return Promise.resolve();
    srcSet = true; mount();
    V.preload = 'auto';
    const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('local'); // preview only: Stream plays on fitforthecross.com only
    if (LOCAL) { V.src = LOCAL; return (prepP = Promise.resolve()); }
    if (NATIVE) { V.src = URL_(); return (prepP = Promise.resolve()); }
    return prepP = loadHls().then(() => {
      if (!window.Hls || !Hls.isSupported()) { V.src = URL_(); return; }
      hls = new Hls({ capLevelToPlayerSize: true, startLevel: -1, maxBufferLength: 6 }); // small head start until they press play
      hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) ev('video_error', { type: e.type }); });
      hls.loadSource(URL_()); hls.attachMedia(V);
    }).catch(() => ev('video_error', { type: 'hls_load' }));
  }

  /* ---------- captions: phones ON, computers OFF, remembered (fftc_cc, shared with GUIDED) ---------- */
  let CC = !DESK, CAPS = [];
  try { const c = localStorage.getItem('fftc_cc'); if (c) CC = c !== '0'; } catch (e) {}
  function vttTime(t) { const p = t.trim().split(':').map(parseFloat); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
  fetch(CFG.base + 'first-session.vtt').then(r => r.ok ? r.text() : '').then(txt => {
    txt.replace(/\r/g, '').split(/\n\n+/).forEach(b => {
      const L = b.split('\n'), i = L.findIndex(l => l.includes('-->'));
      if (i < 0) return;
      const [a, z] = L[i].split('-->'), text = L.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
      if (text) CAPS.push({ a: vttTime(a), z: vttTime(z.trim().split(/\s+/)[0]), text });
    });
  }).catch(() => {});
  function drawCap(t) {
    const c = CC && CAPS.find(c => t >= c.a && t < c.z), text = c ? c.text : '';
    if (CAPT.textContent !== text) CAPT.textContent = text;
    CAP.classList.toggle('on', !!text);
  }
  CCB.classList.toggle('on', CC);

  /* ---------- controls: the pill shows while paused, and for 3.5 s after a tap while playing ---------- */
  // inside the hero phone (computers): 2 s, and it stays while the mouse is on the pill (Trey, Dec 13)
  let hideT = null, onPill = false;
  function ctl(on) {
    clearTimeout(hideT);
    O.classList.toggle('ctl', on);
    if (on && !V.paused && !onPill) hideT = setTimeout(() => O.classList.remove('ctl'), HOST ? 2000 : 3500);
  }
  if (HOST) {
    const P = O.querySelector('.pill');
    P.addEventListener('mouseenter', () => { onPill = true; if (O.classList.contains('ctl')) clearTimeout(hideT); });
    P.addEventListener('mouseleave', () => { onPill = false; if (O.classList.contains('ctl')) ctl(true); });
  }
  function setPP() { PP.innerHTML = V.paused ? IC.play : IC.pause; PP.setAttribute('aria-label', V.paused ? 'Play' : 'Pause'); }
  function draw() {
    if (drag) return; // while dragging, the finger/mouse owns the scrubber (Trey, Dec 13: it was snapping back)
    const t = pend != null ? pend : (V.currentTime || 0), d = dur();
    TB.style.width = Math.min(100, t / d * 100) + '%';
    REM.textContent = fmt(t) + ' / ' + fmt(d);
    drawCap(t);
  }

  /* ---------- play with sound; fall back to muted + TAP FOR SOUND; then to the paused pill ---------- */
  function play() {
    POST.classList.add('off');
    V.muted = false;
    if (hls) hls.config.maxBufferLength = 30;
    const p = V.play();
    if (!p) return;
    p.then(() => { O.classList.remove('muted'); setPP(); }).catch(() => {
      V.muted = true;
      V.play().then(() => { O.classList.add('muted'); setPP(); }).catch(() => { setPP(); ctl(true); });
    });
  }
  function unmute() { V.muted = false; O.classList.remove('muted'); if (V.currentTime < 10) V.currentTime = 0; V.play().catch(() => {}); ev('control', { control: 'unmute' }); }

  /* ---------- the end: the form fades in over the closing frame ---------- */
  let atForm = false, signed = false, formHow = '';
  function showForm(how) {
    if (atForm) return;
    atForm = true; formHow = how; V.pause(); ctl(false);
    if (how === 'end' || how === 'scrub') save({ done: 1, t: 0 });
    MF.method = how === 'bar' ? 'after_try' : 'first_session'; // GA4 sign_up method: through the bar's button vs the session
    WAB.textContent = partial() ? 'Keep watching' : 'Watch again';
    O.classList.add('form'); O.classList.remove('muted');
    (signed ? DONE : FORM).classList.add('on');
    ev('form_shown', { how });
  }
  function again() {
    const keep = partial() && formHow === 'bar';
    atForm = false;
    FORM.classList.remove('on'); DONE.classList.remove('on'); O.classList.remove('form');
    if (keep) { seekResume(); if (srcSet) play(); else prepare().then(play); ctl(false); ev('keep_watching', { from: 'form', at: Math.round(V.currentTime || 0) }); return; }
    V.currentTime = 0; play(); ev('control', { control: 'watch_again' });
  }
  // a reload or a return visit: start where they stopped
  function seekResume() {
    if (!resumeAt) return;
    const t = resumeAt; resumeAt = 0;
    if (V.readyState >= 1) V.currentTime = t; else V.addEventListener('loadedmetadata', () => { V.currentTime = t; }, { once: true });
  }

  /* ---------- time marks (v0.19, anonymous; console only in the prototype) ---------- */
  const hit = {};
  V.addEventListener('timeupdate', () => {
    draw();
    const t = V.currentTime;
    if (MEM && t >= TRY && t < dur() - 1 && (!mem.tried || Math.abs(t - (mem.t || 0)) >= 5)) save({ tried: 1, t: Math.floor(t) });
    for (const k in CFG.marks) if (!hit[k] && t >= CFG.marks[k] && t < CFG.marks[k] + 5) { hit[k] = 1; ev('mark', { mark: k, captions_on: CC, sound_on: !V.muted }); }
    if (t >= dur() - 0.35) showForm('end');
  });
  V.addEventListener('ended', () => { ev('finished', { how: scrubbed ? 'scrubbed' : 'played' }); showForm('end'); });
  V.addEventListener('play', setPP);
  V.addEventListener('pause', setPP);
  V.addEventListener('loadedmetadata', draw);

  /* ---------- scrub (drag or tap the orange line); scrubbing to the last second = the form ---------- */
  let drag = false, pend = null; // pend = where a drag let go, until the video has got there
  V.addEventListener('seeked', () => { pend = null; draw(); });
  function seekX(x) {
    const r = TK.getBoundingClientRect(), d = dur();
    const to = Math.max(0, Math.min(d, (x - r.left) / r.width * d));
    TB.style.width = to / d * 100 + '%'; REM.textContent = fmt(to) + ' / ' + fmt(d);
    return to;
  }
  TK.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = true; TK.classList.add('drag'); TK.setPointerCapture(e.pointerId); seekX(e.clientX); clearTimeout(hideT); });
  TK.addEventListener('pointermove', e => { if (drag) { e.preventDefault(); const to = seekX(e.clientX); if (V.fastSeek) V.fastSeek(Math.min(to, dur() - 0.5)); } });
  const endDrag = e => {
    if (!drag) return; drag = false; TK.classList.remove('drag');
    const to = seekX(e.clientX);
    scrubbed = true; ev('control', { control: 'scrub' });
    if (to >= dur() - 1) { V.currentTime = Math.max(0, dur() - 0.2); showForm('scrub'); return; }
    pend = to; V.currentTime = to; ctl(true);
  };
  TK.addEventListener('pointerup', endDrag);
  TK.addEventListener('pointercancel', endDrag);

  /* ---------- open / close ---------- */
  let opened = false, scrubbed = false;
  // phones and tablets (full-screen player on the home page): the phone's Back gesture closes it (APP ROADMAP 4:30 PM, Dec 14)
  const BACK = !HOST && CFG.mode !== 'start';
  function hist(on) {
    if (!BACK) return;
    if (on && !(history.state && history.state.o1)) history.pushState({ o1: 1 }, '');
    else if (!on && history.state && history.state.o1) history.back();
  }
  if (BACK) addEventListener('popstate', () => { if (O.classList.contains('on')) close('back'); });
  function open(src) {
    if (!CFG.id) return false;
    mount();
    O.classList.add('on'); state();
    if (HOST) { if (scrollY > 0) scrollTo({ top: 0, behavior: 'smooth' }); } // lower buttons: back up to the hero phone
    else document.documentElement.style.overflow = 'hidden';
    hist(true);
    if (atForm && (formHow === 'button' || formHow === 'bar') && !signed) { atForm = false; FORM.classList.remove('on'); O.classList.remove('form'); } // came for the form, now wants the video
    if (!atForm && V.currentTime >= dur() - 1) V.currentTime = 0;
    if (!atForm && !(V.currentTime > 0)) seekResume();
    ev(opened ? 'reopen' : 'open', { from: src, at: Math.round(V.currentTime || 0) });
    opened = true;
    if (atForm) return true;
    if (srcSet && (NATIVE || hls || V.src)) play(); // inside the tap, so sound is allowed
    else prepare().then(play); // not loaded yet (fast tap): Safari attaches at once; Chrome keeps the tap's permission
    ctl(false);
    return true;
  }
  function close(why) {
    V.pause();
    if (MEM && !atForm && V.currentTime >= TRY && V.currentTime < dur() - 1) save({ tried: 1, t: Math.floor(V.currentTime) });
    ev('close', { why, at: Math.round(V.currentTime || 0), form: atForm, signed });
    if (CFG.mode === 'start') { location.href = '/?utm_source=first_session&utm_medium=referral&utm_campaign=front_door&utm_content=' + why; return; }
    O.classList.remove('on'); state();
    document.documentElement.style.overflow = '';
    hist(false);
    // iOS Safari (Trey's iPhone, Dec 15): after the scroll lock (and a keyboard) the page's bottom bar could be drawn above
    // where it takes taps, so its buttons did nothing. Drop focus and nudge the scroll so Safari puts fixed things back.
    if (!HOST) {
      const a = document.activeElement; if (a && a.blur && O.contains(a)) a.blur();
      const y = scrollY;
      setTimeout(() => { scrollTo(0, y + 1); scrollTo(0, y); dispatchEvent(new Event('resize')); }, 80);
    }
    if (atForm && !signed) { atForm = false; FORM.classList.remove('on'); O.classList.remove('form'); } // X on the form = back to the demo
    if (signed) { atForm = false; signed = false; O.classList.remove('signed'); DONE.classList.remove('on'); O.classList.remove('form'); V.currentTime = 0; } // next open starts fresh
  }

  O.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    switch (a.dataset.a) {
      case 'tap': if (O.classList.contains('muted')) unmute(); else if (O.classList.contains('ctl') || V.paused) { if (V.paused) play(); else ctl(false); } else ctl(true); break;
      case 'toggle': if (V.paused) { play(); ctl(true); } else { V.pause(); ctl(true); ev('control', { control: 'pause' }); } break;
      case 'unmute': unmute(); break;
      case 'cc': CC = !CC; try { localStorage.setItem('fftc_cc', CC ? '1' : '0'); } catch (_) {} CCB.classList.toggle('on', CC); drawCap(V.currentTime || 0); ctl(true); ev('control', { control: CC ? 'captions_on' : 'captions_off' }); break;
      case 'again': again(); break;
      case 'done': close('done'); break;
      case 'close': if (a.classList.contains('dimbg') && !DESK) break; close('x'); break;
    }
  });
  // the sign-up form on its own (the cream "Sign up for DAILY FUEL" buttons)
  function formOnly(how) {
    if (!CFG.id) return false;
    mount(); O.classList.add('on'); state();
    if (HOST) { if (scrollY > 0) scrollTo({ top: 0, behavior: 'smooth' }); } else document.documentElement.style.overflow = 'hidden';
    hist(true);
    if (!atForm) showForm(how === 'bar' ? 'bar' : 'button');
    return true;
  }
  // the bar's "Keep watching": open and carry on where they stopped
  function resume() { const ok = open('bar_keep'); ev('keep_watching', { from: 'bar', at: Math.round(V.currentTime || resumeAt || 0) }); return ok; }
  window.FFTCOne = { open, form: formOnly, resume, tried: () => !!(MEM && (mem.tried || mem.done) && !mem.signed), signed: () => !!(MEM && mem.signed) };
  // inside the phone: moving the mouse over it brings the pill up
  if (HOST) O.addEventListener('mousemove', () => { if (O.classList.contains('on') && !atForm) ctl(true); });
  // inside the phone: scrolling the hero out of view pauses it
  if (HOST && 'IntersectionObserver' in window) {
    let seen = false;
    new IntersectionObserver(e => { const v = e[0].isIntersecting; if (seen && !v && O.classList.contains('on') && !V.paused && !atForm) { V.pause(); ctl(true); } seen = v; }, { threshold: .3 }).observe(HOST);
  }
  addEventListener('keydown', e => {
    if (!O.classList.contains('on') || /INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) return;
    if (e.key === 'Escape') close('x');
    else if (e.key === ' ' && !atForm) { e.preventDefault(); $('.pp').click(); }
  });
  // leaving the tab pauses it with the pill showing
  document.addEventListener('visibilitychange', () => { if (document.hidden && O.classList.contains('on') && !V.paused && !atForm) { V.pause(); ctl(true); } });

  /* ---------- the form: LIVE (data-live="1" + signup.js) posts to Mailchimp, method first_session; otherwise a prototype that sends nothing ---------- */
  const LIVE = ME.dataset.live === '1' && window.FFTCSignup;
  var MF = { method: 'first_session', err: $('.err') };
  // touch screens: when the name or welcome screen appears, put the player back at the top so the whole screen shows, X included
  const TOUCH = matchMedia('(pointer:coarse)').matches;
  function settle() {
    const a = document.activeElement; if (a && a.blur && O.contains(a) && a.tagName === 'INPUT') a.blur();
    setTimeout(() => { O.querySelectorAll('.lay').forEach(l => { l.scrollTop = 0; }); const y = scrollY; scrollTo(0, y + 1); scrollTo(0, y); }, 120);
  }
  if (LIVE) { const p = $('.proto'); if (p) p.remove(); }
  // after the email: name step, then welcome (SOCIAL MEDIA 12:05 words). Follows a sign-up from any form on the page.
  const WA = '<button class="wa" data-a="again">Watch again</button>';
  const MSG = 'Look for Coach Trey in your inbox tomorrow morning.';
  const esc = t => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Dec 22 end screens (SOCIAL MEDIA 4:06 PM, Trey 4:05; button Trey 4:09): his face on top, headline at the top of the dark area,
     form anchored at the bottom, all sized from the screen (one.css .e2). Continue and Skip show the same "Signing you up…" fill. */
  const CK = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.3l2.6 2.6L11 4.5" fill="none" stroke="#141211" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const FINE = '<p class="fine foot">One email each morning, plus a few extras from Coach Trey. Free. Unsubscribe anytime. <a href="/privacy/" target="_blank" rel="noopener">Privacy policy</a></p>';
  const WP = { label: 'Get your free wallpaper', href: '/wallpapers/' }; // welcome button (APP ROADMAP 4:11 PM)
  function stage(st, fname) {
    signed = true; O.classList.add('signed');
    if (st === 'ask') {
      DONE.innerHTML = '<div class="hd"><div class="yi2"><i class="ck">' + CK + '</i>You\u2019re in.</div><h2 class="q">What\u2019s your first name?</h2></div>' +
        '<div class="bt"><form novalidate class="nf"><input id="o1n" name="fname" autocomplete="given-name" placeholder="First name" aria-label="First name" maxlength="40"><button class="btn" type="submit">Continue</button></form>' +
        FINE + '<button class="wa sk" type="button">Skip for now</button></div>';
      const nf = DONE.querySelector('form');
      const go = async v => {
        if (LIVE) { if (FFTCSignup.fill && !(await FFTCSignup.fill(nf))) return; FFTCSignup.name(v); }
        else stage('done', v.trim());
      };
      nf.addEventListener('submit', e => { e.preventDefault(); go(e.target.fname.value); });
      DONE.querySelector('.sk').addEventListener('click', () => go(''));
      // touch screens (Trey's iPhone, Dec 23): the keyboard closing on the first tap could swallow it, so Continue and Skip answer when the finger lifts
      if (TOUCH) {
        nf.querySelector('button').addEventListener('touchend', e => { e.preventDefault(); go(nf.fname.value); });
        DONE.querySelector('.sk').addEventListener('touchend', e => { e.preventDefault(); go(''); });
      }
    } else {
      const lg = fname && fname.length > 12 ? ' class="l2"' : fname && fname.length > 7 ? ' class="l1"' : ''; // long names: a step smaller so the screen still fits
      DONE.innerHTML = '<div class="hd"><h2' + lg + '>' + (fname ? 'We\u2019re so excited you\u2019re here, <em>' + esc(fname) + '.</em>' : 'We\u2019re so excited you\u2019re <em>here.</em>') + '</h2>' +
        '<p class="ln"><i class="ck">' + CK + '</i><span>A welcome from Coach Trey is on its way to your inbox.</span></p>' +
        '<p class="ln"><i class="ck">' + CK + '</i><span>Your first DAILY\u00a0FUEL arrives tomorrow morning.</span></p></div>' +
        '<div class="bt"><a class="btn cr" href="' + WP.href + '">' + WP.label + '</a>' + '<button class="wa" data-a="done">Close this window</button>' + '</div>'; // Trey, Dec 23 7:00 AM: the welcome's way out
      DONE.querySelector('a.btn').addEventListener('click', () => { if (typeof gtag === 'function') gtag('event', 'wallpaper_click', { method: 'first_session', transport_type: 'beacon' }); });
    }
    if (atForm) { FORM.classList.remove('on'); DONE.classList.add('on'); }
    // Dec 23 (Trey's iPhone): no automatic cursor on touch screens; it opened the keyboard and Safari slid the player up, hiding the X
    if (st === 'ask' && atForm && O.classList.contains('on') && !TOUCH) { const f = $('#o1n'); if (f) f.focus({ preventScroll: true }); }
    if (TOUCH && O.classList.contains('on')) settle(); // the keyboard closes and the screen sits whole, on the name step and the welcome
  }
  if (LIVE) {
    document.addEventListener('fftc:joined', () => { save({ signed: 1 }); stage('ask'); });
    document.addEventListener('fftc:named', e => stage('done', e.detail.fname));
    MF.fill = true; FFTCSignup.mount($('#o1form form'), MF);
  } else {
    $('#o1form form').addEventListener('submit', e => {
      e.preventDefault();
      const m = $('#o1e');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.value.trim())) { m.classList.add('bad'); return m.focus(); }
      ev('signup_prototype', {}); stage('ask');
    });
  }

  /* ---------- wiring ---------- */
  if (CFG.mode === 'start') {
    const A = document.createElement('div');
    A.className = 'a1';
    A.innerHTML = '<div class="ph"></div><div class="gr"></div><div class="wm">DAILY FUEL</div>' +
      '<div class="b"><div class="eyb">Your first fuel session</div><h1>Grateful</h1><div class="tl">God is so good.</div><div class="dr"></div>' +
      '<button class="btn" id="a1go">Let’s get started →</button></div>';
    document.body.appendChild(A);
    prepare(); // load while they read, so the tap starts it with sound
    A.querySelector('#a1go').addEventListener('click', () => open('arrival'));
  } else {
    // home page: every "Try a fuel session" link to /start/ opens the player over the page
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="/start/"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (open('home')) e.preventDefault();
    });
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-one="form"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (formOnly()) e.preventDefault();
    });
    // load the session only on intent (pointer or finger on a way in, or the demo has run its course), not on every page view
    const INTENT = 'a[href^="/start/"],[data-one]' + (ME.dataset.inline ? ',' + ME.dataset.inline : '');
    const want = e => { if (e.target.closest && e.target.closest(INTENT)) { prepare(); off(); } };
    const off = () => ['pointerover', 'touchstart', 'focusin'].forEach(t => document.removeEventListener(t, want, true));
    ['pointerover', 'touchstart', 'focusin'].forEach(t => document.addEventListener(t, want, { capture: true, passive: true }));
    if (HOST) setTimeout(() => { if (document.visibilityState === 'visible') { prepare(); off(); } }, 25000); // demo ends on the button
  }
})();
