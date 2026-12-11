// Draws the link preview (og.jpg, 1200x630) and the tab icon (fav512.png) for a couple's page.
// Usage: node render.js assets|story '<json spec>'  (called by build.py)
// story: story.jpg + story.mp4 (1080x1920) for Instagram/Facebook stories.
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


// Instagram story (1080x1920): looks like the couple's page "now playing". Content stays inside
// Instagram's safe area (y 250-1670); the empty band below is room for the link sticker.
function storyHtml(s) {
  const p = s.pal;
  const img = s.tinted
    ? `<div class="a" style="filter:grayscale(1) contrast(1.1) brightness(1.25)"></div><div class="t"></div>`
    : `<div class="a"></div>`;
  const lines = s.lines.map((l, i) => `<div class="ln" id="l${i}">${esc(l)}</div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${FONTS.replace('&display', '&family=Commissioner:wght@500;700&display')}<style>
html,body{margin:0}#st{position:relative;width:1080px;height:1920px;overflow:hidden;font-family:"EB Garamond",serif;color:#f2f0ea;
background:radial-gradient(90% 45% at 50% 0%,rgba(${rgb(p.WINE2)},.75),transparent 70%),radial-gradient(80% 40% at 100% 100%,rgba(${rgb(p.WINE)},.6),transparent 70%),${p.BG}}
.g{${GOLD}}
.pill{position:absolute;top:262px;left:50%;transform:translateX(-50%);font:700 30px Commissioner,sans-serif;color:${p.THEME};background:linear-gradient(100deg,#f7ead0,#d6b57e);padding:10px 26px;border-radius:999px;white-space:nowrap}
.cv{position:absolute;top:350px;left:120px;width:840px;height:840px;border-radius:44px;overflow:hidden;box-shadow:0 40px 90px -30px rgba(0,0,0,.8),0 0 0 2px rgba(230,207,159,.45)}
.a{position:absolute;inset:-2%;background:url('data:image/jpeg;base64,${fs.readFileSync(s.cover).toString('base64')}') ${s.focus}/cover;transform:scale(var(--z,1))}
.t{position:absolute;inset:0;background:linear-gradient(160deg,${p.TINT1},${p.TINT2} 75%);mix-blend-mode:multiply}
.f{position:absolute;inset:0;background:linear-gradient(180deg,rgba(${rgb(p.BG)},0) 50%,rgba(${rgb(p.BG)},.85))}
.ov{position:absolute;left:0;right:0;bottom:56px;text-align:center}
.sd{font:italic 500 124px/1 "EB Garamond",serif;filter:drop-shadow(0 4px 18px rgba(0,0,0,.5))}
.dt{font:600 52px "EB Garamond",serif;letter-spacing:.08em;margin-top:14px}
.nm{position:absolute;top:1222px;left:0;right:0;text-align:center;font:italic 500 82px/1.05 "EB Garamond",serif}
.pl{position:absolute;top:1318px;left:0;right:0;text-align:center;font:500 40px Commissioner,sans-serif;color:${p.SOFT}}
.lyr{position:absolute;top:1388px;left:110px;right:110px;height:130px}
.ln{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;font:500 56px/1.15 "EB Garamond",serif;opacity:0}
.bar{position:absolute;top:1540px;left:120px;right:120px;height:8px;border-radius:8px;background:rgba(242,240,234,.18)}
.bar i{position:absolute;left:0;top:0;bottom:0;border-radius:8px;background:linear-gradient(90deg,#f7ead0,#c9a66b);width:var(--w,0%)}
.bar b{position:absolute;top:50%;left:var(--w,0%);width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:#f7ead0;box-shadow:0 0 18px rgba(230,207,159,.7)}
.tm{position:absolute;top:1566px;left:120px;right:120px;display:flex;justify-content:space-between;font:500 30px Commissioner,sans-serif;color:${p.SOFT}}
.ct{position:absolute;top:1560px;left:50%;transform:translateX(-50%);width:120px;height:120px;border-radius:50%;background:linear-gradient(140deg,#f7ead0,#c9a66b);display:flex;align-items:center;justify-content:center;box-shadow:0 16px 40px -12px rgba(230,207,159,.6)}
.ct svg{width:52px;height:52px;fill:${p.THEME}}
.br{position:absolute;bottom:52px;left:0;right:0;text-align:center;font:italic 500 38px "EB Garamond",serif;opacity:.75}
</style></head><body><div id="st">
<div class="pill">${esc(s.badge)}</div>
<div class="cv">${img}<div class="f"></div><div class="ov"><div class="sd g">Save the date</div><div class="dt g">${esc(s.short)}</div></div></div>
<div class="nm g">${esc(s.names)}</div><div class="pl">${esc(s.place)}</div>
<div class="lyr">${lines}</div>
<div class="bar"><i></i><b></b></div><div class="tm"><span id="t0">0:00</span><span id="t1"></span></div>
<div class="ct"><svg viewBox="0 0 24 24" id="ic"><path d="M8 5v14l11-7z"/></svg></div>
<div class="br g">♪ Save the Song</div>
</div><script>
const CUES=${JSON.stringify(s.cues)}, SONG=${s.songDur}, PLAY='<path d="M8 5v14l11-7z"/>', PAUSE='<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>';
const mm=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
window.at=(t,still)=>{
  const st=document.getElementById('st');
  st.style.setProperty('--w',(100*t/SONG).toFixed(3)+'%');
  st.style.setProperty('--z',(1+0.06*t/${s.dur}).toFixed(4));
  document.getElementById('t0').textContent=mm(t); document.getElementById('t1').textContent='−'+mm(SONG-t);
  document.getElementById('ic').innerHTML=still?PLAY:PAUSE;
  CUES.forEach((c,i)=>{const n=CUES[i+1]??1e9;let o=0;
    if(still) o=i===${s.stillLine}?1:0; else if(t>=c&&t<n){o=Math.min(1,(t-c)/0.6,(n-t)/0.6);if(i===CUES.length-1)o=Math.min(1,(t-c)/0.6);}
    document.getElementById('l'+i).style.opacity=o;document.getElementById('l'+i).style.transform='translateY('+((1-o)*14)+'px)';});
};
</script></body></html>`;
}

async function story(s) {
  const { spawn } = require('child_process');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(storyHtml(s), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => at(0, true)); await page.waitForTimeout(200);
  await page.screenshot({ path: `${s.out}/story.jpg`, type: 'jpeg', quality: 90 });
  const fps = 24, n = Math.round(s.dur * fps);
  // no song file (a YouTube song): a silent video; the couple adds the song with Instagram's music sticker
  const audio = s.song ? ['-ss', String(s.songStart), '-t', String(s.dur), '-i', s.song,
    '-af', `afade=t=in:d=0.4,afade=t=out:st=${s.dur - 1.5}:d=1.5`] : [];
  const aout = s.song ? ['-c:a', 'aac', '-b:a', '160k', '-shortest'] : ['-an'];
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    ...audio,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(fps),
    ...aout, '-movflags', '+faststart', `${s.out}/story.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => at(t, false), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 88 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await done; await browser.close();
}

(async () => {
  const [kind, json] = process.argv.slice(2);
  if (kind === 'story') return story(JSON.parse(json));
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
