/* DAILY FUEL sign-up, shared by the home page form and the first-session player (Dec 12).
   Same Mailchimp audience, form id and tags as today's home page modal; SOURCE = first touch (same rule as index.html).
   Uses Mailchimp's post-json (JSONP) so we know whether it worked. GA4 sign_up + the Google Ads conversion fire only on success.
   Nothing personal goes to GA4: only the method name. */
window.FFTCSignup = (() => {
  const MC = 'https://hopeinatx.us20.list-manage.com/subscribe/post-json?u=08c28cafddc184dc979b74298&id=6951e60d22&f_id=007b59eef0';
  const TAGS = '4217686,4217630,4217688,4217687';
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
  function send(fname, email, method) {
    return new Promise(resolve => {
      const cb = 'fftcmc' + Date.now();
      const s = document.createElement('script');
      let doneT;
      const finish = ok => {
        clearTimeout(doneT); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove();
        if (ok && typeof gtag === 'function') {
          gtag('event', 'sign_up', { method });
          gtag('event', 'conversion', { send_to: 'AW-16954441745/ueitCMiawLEdEJGAwZQ_' });
        }
        resolve(ok);
      };
      window[cb] = r => finish(!!r && (r.result === 'success' || /already subscribed/i.test(r.msg || '')));
      s.onerror = () => finish(false);
      doneT = setTimeout(() => finish(false), 15000);
      s.src = MC + '&FNAME=' + encodeURIComponent(fname) + '&EMAIL=' + encodeURIComponent(email) +
        '&tags=' + TAGS + '&SOURCE=' + encodeURIComponent(source()) + '&c=' + cb;
      document.head.appendChild(s);
    });
  }
  const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  return { send, okEmail };
})();
