/* Save the Song · step counting with Meta Pixel.
 * OFF until PIXEL_ID is filled in. Then a small consent bar appears, and the pixel loads only after "OK".
 * Events: PageView, ViewContent (order form), Step2, Step3, PhotoAdded, InitiateCheckout (sent to pay), Purchase (thanks page).
 */
(function () {
  var PIXEL_ID = '';   // e.g. '123456789012345' from Meta Events Manager
  var q = [], on = false;
  window.track = function (name, data) {
    if (!PIXEL_ID) return;
    var std = /^(PageView|ViewContent|InitiateCheckout|Purchase|Lead)$/.test(name);
    if (on) window.fbq(std ? 'track' : 'trackCustom', name, data || {}); else q.push([std ? 'track' : 'trackCustom', name, data || {}]);
  };
  if (!PIXEL_ID) return;
  function load() {
    if (on) return; on = true;
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL_ID); window.fbq('track', 'PageView');
    q.forEach(function (a) { window.fbq(a[0], a[1], a[2]); }); q = [];
  }
  var c = null; try { c = localStorage.getItem('sts-consent'); } catch (e) {}
  if (c === 'yes') return load();
  if (c === 'no') return;
  function bar() {
    var el = document.documentElement.getAttribute('data-l') !== 'en';
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookies');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99;max-width:520px;margin:0 auto;background:#0e1730;color:#f2f0ea;border:1px solid rgba(230,207,159,.35);border-radius:14px;padding:12px 14px;font:14px/1.4 Commissioner,system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.4)';
    d.innerHTML = '<span style="flex:1">' + (el ? 'Μετράμε ανώνυμα τις επισκέψεις για να βελτιώνουμε τη σελίδα και τις διαφημίσεις μας (Meta).' : 'We count visits anonymously to improve this page and our ads (Meta).') + '</span>'
      + '<button type="button" data-v="no" style="background:none;border:1px solid rgba(230,207,159,.35);color:#f2f0ea;border-radius:999px;padding:8px 12px;font:inherit;cursor:pointer">' + (el ? 'Όχι' : 'No') + '</button>'
      + '<button type="button" data-v="yes" style="background:#e6cf9f;border:0;color:#0b1630;border-radius:999px;padding:8px 14px;font:600 14px Commissioner,sans-serif;cursor:pointer">OK</button>';
    d.addEventListener('click', function (e) { var v = e.target.getAttribute('data-v'); if (!v) return;
      try { localStorage.setItem('sts-consent', v); } catch (x) {} d.remove(); if (v === 'yes') load(); });
    document.body.appendChild(d);
  }
  if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
})();
