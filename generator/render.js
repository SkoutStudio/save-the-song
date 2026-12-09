// Draws the link preview (og.jpg, 1200x630) and the tab icon (fav512.png) for a couple's page.
// Usage: node render.js assets '<json spec>'  (called by build.py)
const { chromium } = require('playwright');
const fs = require('fs');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const FONTS = '<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,500;0,600;1,500&family=Noto+Serif+Display:ital,wght@1,300&display=swap" rel="stylesheet">';
const GOLD = 'background:linear-gradient(100deg,#f7ead0,#e6cf9f 45%,#c9a66b);-webkit-background-clip:text;background-clip:text;color:transparent';

function ogHtml(s) {
  const p = s.pal;
  const img = s.tinted
    ? `<div class="a" style="filter:grayscale(1) contrast(1.1) brightness(1.25)"></div><div class="t"></div>`
    : `<div class="a"></div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${FONTS}<style>
body{margin:0}#og{width:1200px;height:630px;display:flex;background:${p.THEME};overflow:hidden}
.ph{position:relative;width:630px;height:630px;border-right:3px solid #c9a66b;overflow:hidden}
.a{position:absolute;inset:0;background:url('data:image/jpeg;base64,${fs.readFileSync(s.cover).toString('base64')}') ${s.focus}/cover}
.t{position:absolute;inset:0;background:linear-gradient(160deg,${p.TINT1},${p.TINT2} 75%);mix-blend-mode:multiply}
.r{flex:1;display:flex;flex-direction:column;justify-content:center;text-align:center;font-family:"EB Garamond",serif;
background:radial-gradient(80% 70% at 50% 0%,rgba(${rgb(p.WINE2)},.6),transparent 70%),${p.THEME}}
.g{${GOLD}}.sd{font:italic 500 96px/1 "EB Garamond",serif}.dt{font:600 40px "EB Garamond",serif;letter-spacing:.08em;margin-top:18px}
.nm{font:italic 500 34px "EB Garamond",serif;color:#f2f0ea;margin-top:26px;opacity:.9}.pl{font:500 26px "EB Garamond",serif;color:${p.SOFT};margin-top:4px}
</style></head><body><div id="og"><div class="ph">${img}</div><div class="r"><div class="sd g">Save the<br>date</div>
<div class="dt g">${esc(s.short)}</div><div class="nm">${esc(s.names)}</div><div class="pl">${esc(s.place)}</div></div></div></body></html>`;
}

function favHtml(s) {
  const [a, b] = s.initials.map(esc);
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${FONTS}<style>html,body{margin:0;background:transparent}</style></head><body>
<svg id="fav" width="512" height="512" viewBox="0 0 1000 1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#fbf1dd"/><stop offset=".5" stop-color="#e6cf9f"/><stop offset="1" stop-color="#c9a66b"/></linearGradient></defs>
<circle cx="500" cy="500" r="490" fill="${s.pal.THEME}"/><circle cx="500" cy="500" r="430" fill="none" stroke="url(#g)" stroke-width="12"/>
<text x="500" y="640" text-anchor="middle" font-family="Noto Serif Display" font-style="italic" font-weight="300" font-size="470" fill="url(#g)">${a}<tspan font-family="EB Garamond" font-size="270" dx="-6" dy="-50">&amp;</tspan><tspan dx="-6" dy="50">${b}</tspan></text></svg></body></html>`;
}

(async () => {
  const [kind, json] = process.argv.slice(2);
  if (kind !== 'assets') throw new Error('usage: node render.js assets <json>');
  const s = JSON.parse(json);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 700 } });
  for (const [html, sel, file, opts] of [
    [ogHtml(s), '#og', 'og.jpg', { type: 'jpeg', quality: 86 }],
    [favHtml(s), '#fav', 'fav512.png', { omitBackground: true }],
  ]) {
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.locator(sel).screenshot({ path: `${s.out}/${file}`, ...opts });
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
