/**
 * Save the Song – Cloudflare Worker for savethesong.com
 *
 *   savethesong.com/...            -> the shop (landing, order form, thanks)
 *   www.savethesong.com/...        -> redirects to savethesong.com
 *   eleni-giorgos.savethesong.com  -> the couple's page (folder /eleni-giorgos/ of the site)
 *
 * The site itself stays on GitHub Pages; this only serves it under the brand domain.
 * Every new couple folder that gets pushed gets its own subdomain automatically.
 * Setup: backend/README.md → "Domain".
 */
const ROOT = 'savethesong.com';
const ORIGIN = 'https://skoutstudio.github.io/save-the-song/';
const RESERVED = new Set(['www', 'order', 'thanks', 'preview', 'generator', 'backend', 'music', 'api', 'mail']);

export default {
  async fetch(req) {
    const url = new URL(req.url);
    const host = url.hostname.toLowerCase();
    let sub = host.endsWith('.' + ROOT) ? host.slice(0, -ROOT.length - 1) : '';
    if (sub === 'www') return Response.redirect(`https://${ROOT}${url.pathname}${url.search}`, 301);
    if (sub && (RESERVED.has(sub) || !/^[a-z0-9-]+$/.test(sub))) return new Response('Not found', { status: 404 });

    const target = new URL(ORIGIN + (sub ? sub + '/' : '') + url.pathname.replace(/^\/+/, '') + url.search);
    const headers = new Headers();
    for (const h of ['range', 'if-none-match', 'if-modified-since', 'accept', 'accept-encoding', 'user-agent']) {
      const v = req.headers.get(h); if (v) headers.set(h, v);
    }
    const res = await fetch(target, { method: req.method === 'HEAD' ? 'HEAD' : 'GET', headers, redirect: 'manual' });

    // GitHub redirects (e.g. /order -> /order/) must point back to our domain, not to github.io
    const loc = res.headers.get('location');
    if (loc) {
      const l = new URL(loc, target);
      let path = l.pathname.startsWith('/save-the-song/') ? l.pathname.slice('/save-the-song'.length) : l.pathname;
      if (sub && path.startsWith('/' + sub + '/')) path = path.slice(sub.length + 1);
      return Response.redirect(`https://${host}${path}${l.search}`, res.status === 301 ? 301 : 302);
    }
    const out = new Response(res.body, res);
    out.headers.delete('x-github-request-id');
    return out;
  }
};
