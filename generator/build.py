#!/usr/bin/env python3
"""Save the Song by Skout Studio: build a couple's page from an order file.

    python3 generator/build.py generator/orders/emma-james.json

Reads the order (JSON), writes <slug>/ at the repo root (served by GitHub Pages) with index.html, cover.jpg,
artwork.jpg, og.jpg, favicon.ico, favicon-32.png, save-the-date.ics, song.mp3,
story.jpg + story.mp4 (Instagram story; order "story": false skips them).
Needs: Python 3.9+, Pillow, ffprobe, node + playwright (for og.jpg and favicon).
"""
import json
import colorsys
import re, sys, shutil, subprocess, datetime as dt, html, pathlib
from zoneinfo import ZoneInfo
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
DOMAIN = 'savethesong.com'
BRAND_URL = f'https://{DOMAIN}/'  # landing page that the credit line on every couple page links to
# each couple gets https://<slug>.savethesong.com/ (Cloudflare Worker, backend/worker.js);
# pages built into a subfolder ("out", e.g. the order-form previews) live at savethesong.com/<out>/<slug>/

PALETTES = {
    #          bg        card      wine      wine2     theme     toast     lyrics    soft      tint1     tint2
    'navy':  ['#060b1a', '#0e1730', '#1c3a7a', '#2a54a8', '#0b1630', '#14203f', '#0f2252', '#a9b3c9', '#9db8ea', '#2346a8'],
    'sage':  ['#08130e', '#11231a', '#2c4a3b', '#4c735e', '#10241a', '#17291f', '#1d3a2c', '#b8c4ba', '#c9dccf', '#3d6650'],
    'rose':  ['#160a0f', '#28141d', '#6b3448', '#a35a72', '#22101a', '#2f1823', '#3a1a28', '#d3bcc4', '#f0c9d4', '#8e3d5a'],
    'wine':  ['#13060a', '#2a0f17', '#6a1830', '#9c2a48', '#1e0a10', '#2e121b', '#3d0f1e', '#cfb3ba', '#f0b8c4', '#7a1a34'],
    'black': ['#0a0a0b', '#18181b', '#3a3a3f', '#5f5f66', '#121214', '#1f1f23', '#242428', '#bdbdc4', '#e8e8ec', '#55555c'],
    'plum':    ['#15061a', '#280e30', '#621c7a', '#882aa8', '#270b30', '#34143f', '#410f52', '#c1a9c9', '#d79dea', '#8723a8'],
    'lilac':   ['#0e0917', '#1c132b', '#422a6c', '#5d3d95', '#1a112a', '#251a39', '#2a1948', '#b6aec4', '#bca9de', '#593794'],
    'teal':    ['#071719', '#102b2e', '#216d75', '#3096a2', '#0d2b2e', '#16393d', '#12494f', '#abc5c7', '#a1dfe6', '#2a95a1'],
    'emerald': ['#071911', '#102e20', '#21754e', '#30a26d', '#0d2e1f', '#163d2b', '#124f33', '#abc7ba', '#a1e6c6', '#2aa169'],
    'olive':   ['#161808', '#282c12', '#656e28', '#8c983a', '#282b10', '#353a19', '#434a17', '#c2c5ad', '#d9e0a7', '#8a9734'],
    'gold':    ['#181308', '#2d2411', '#715825', '#9b7a37', '#2c220f', '#3b2f18', '#4b3916', '#c6bdac', '#e2cea5', '#9b7730'],
    'terra':   ['#180c08', '#2d1811', '#733823', '#9f5033', '#2d160e', '#3c2117', '#4d2314', '#c7b3ab', '#e4b4a3', '#9e4b2d'],
    'mocha':   ['#150f0b', '#281e16', '#634833', '#88654a', '#271c14', '#34281f', '#412e20', '#c1b8b1', '#d7c1b0', '#876144'],
}
def photo_palette(hue, sat):
    # "From your photo" in the order form: the navy palette turned to the photo's main hue (same maths as order/index.html)
    out = []
    for c in PALETTES['navy']:
        h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
        out.append('#' + ''.join('%02x' % round(x * 255) for x in colorsys.hls_to_rgb(float(hue) / 360 % 1, l, min(1, s * float(sat)))))
    return out


KEYS = ['BG', 'CARD', 'WINE', 'WINE2', 'THEME', 'TOAST', 'LYR', 'SOFT', 'TINT1', 'TINT2']

EL_DAYS = ['Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο', 'Κυριακή']
EL_MONTHS = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου',
             'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου']
EN_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
             'September', 'October', 'November', 'December']

TEXT = {
    'el': dict(
        LOCALE='el_GR', KEEP='Κράτα τη μέρα!', BADGE='Νέα κυκλοφορία', LIKE='Μου αρέσει', HOWFAR='Πόσο απέχει η μέρα',
        TODAY='σήμερα', FROMSTART='Από την αρχή', PLAY='Αναπαραγωγή', PAUSE='Παύση', NEXT='Επόμενο',
        NEXTMSG='Το επόμενο κομμάτι παίζει live, {mid_date}!', REPEAT='Επανάληψη', SHARE='Μοιράσου το',
        ADDCAL='Πρόσθεσέ το στο ημερολόγιό σου', LYRICS='Στίχοι', UNTIL='Μέχρι τη μεγάλη μας μέρα',
        DAYS='μέρες', HOURS='ώρες', MIN='λεπτά', SEC='δευτ.', WITHLOVE='Με αγάπη,',
        NOTE='…Οι υπόλοιποι στίχοι θα είναι η ιστορία που θα γράψουμε μαζί.',
        LOVEYOU='Κι εμείς σε αγαπάμε!', COPIED='Ο σύνδεσμος αντιγράφηκε',
        COPYMANUAL='Αντέγραψε τον σύνδεσμο από τη γραμμή διευθύνσεων', NOBACK='Δεν υπάρχει γυρισμός πια!',
        REPON='Επανάληψη; Μία φορά, για πάντα', REPOFF='Χωρίς επανάληψη', CANTPLAY='Δεν ήταν δυνατή η αναπαραγωγή',
        CALTITLE='Γάμος · {names}',
        TAPYT='Πατήστε ▶ πάνω στο βίντεο για να ξεκινήσει το τραγούδι', TAPSP='Πατήστε ▶ στον player του Spotify για να ξεκινήσει το τραγούδι', OURSONG='Το τραγούδι μας',
        BACK='Πίσω στο Save the Song',
        SAMPLE='Δείγμα · <a href="{link}" target="_top"><img src="https://savethesong.com/brand/mark.svg" alt="" width="15" height="15" style="vertical-align:-3px;margin-right:4px"><b>Save the Song</b></a> by Skout Studio · <a href="{link}" target="_top">Θέλεις το δικό σου;</a>',
        CREDIT='Φτιαγμένο με <a href="{link}" target="_top"><img src="https://savethesong.com/brand/mark.svg" alt="" width="15" height="15" style="vertical-align:-3px;margin-right:4px"><b>Save the Song</b></a> · <a href="{link}" target="_top">Θέλετε κι εσείς;</a>',
        SENDTO='Στείλ’ το στους δικούς σου',
        LYRICS_DEFAULT=['Έχουμε κάτι όμορφο να σου πούμε.', 'Παντρευόμαστε!', '{long_date}, {place_phrase}.',
                        'Θέλουμε γύρω μας όλους όσους αγαπάμε,', 'όπως κι εσένα.'],
        HIDDEN=['κι από εκεί και πέρα', 'η ιστορία συνεχίζεται'],
    ),
    'en': dict(
        LOCALE='en_US', KEEP='Save the date!', BADGE='New release', LIKE='Like', HOWFAR='How far away the day is',
        TODAY='today', FROMSTART='From the start', PLAY='Play', PAUSE='Pause', NEXT='Next',
        NEXTMSG='The next track plays live on {mid_date}!', REPEAT='Repeat', SHARE='Share',
        ADDCAL='Add it to your calendar', LYRICS='Lyrics', UNTIL='Until our big day',
        DAYS='days', HOURS='hours', MIN='min', SEC='sec', WITHLOVE='With love,',
        NOTE='…The rest of the lyrics will be the story we write together.',
        LOVEYOU='We love you too!', COPIED='Link copied',
        COPYMANUAL='Copy the link from the address bar', NOBACK='No going back now!',
        REPON='On repeat? Once, forever', REPOFF='Repeat off', CANTPLAY='Could not play the song',
        CALTITLE="{names}' wedding",
        TAPYT='Tap ▶ on the video to start the song', TAPSP='Tap ▶ on the Spotify player to start the song', OURSONG='Our song',
        BACK='Back to Save the Song',
        SAMPLE='Sample · <a href="{link}" target="_top"><img src="https://savethesong.com/brand/mark.svg" alt="" width="15" height="15" style="vertical-align:-3px;margin-right:4px"><b>Save the Song</b></a> by Skout Studio · <a href="{link}" target="_top">Want your own?</a>',
        CREDIT='Made with <a href="{link}" target="_top"><img src="https://savethesong.com/brand/mark.svg" alt="" width="15" height="15" style="vertical-align:-3px;margin-right:4px"><b>Save the Song</b></a> · <a href="{link}" target="_top">Want one too?</a>',
        SENDTO='Send it to your people',
        LYRICS_DEFAULT=['We have something beautiful to tell you.', "We're getting married!",
                        '{long_date}, {place_phrase}.', 'We want everyone we love around us,', 'and that includes you.'],
        HIDDEN=['and from there on', 'the story continues'],
    ),
}


def rgb(h):
    h = h.lstrip('#')
    return ','.join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)],
                         capture_output=True, text=True, check=True).stdout
    return float(out)


def auto_cues(seconds, step):
    """Lines 0-4 once, then 0,1,3,4 again and again; the next line every `step` seconds."""
    order, cues, t, k = [0, 1, 2, 3, 4], [], 0.0, 0
    while t < seconds - 4:
        cues.append([round(t, 2), order[k] if k < 5 else [0, 1, 3, 4][(k - 5) % 4]])
        t += step; k += 1
    return cues


def dates(o, lang):
    d = dt.date.fromisoformat(o['date'])
    if lang == 'el':
        long_ = f"{EL_DAYS[d.weekday()]} {d.day} {EL_MONTHS[d.month - 1]} {d.year}"
        mid = f"{d.day} {EL_MONTHS[d.month - 1]} {d.year}"
    else:
        long_ = f"{EN_DAYS[d.weekday()]}, {EN_MONTHS[d.month - 1]} {d.day}, {d.year}"
        mid = f"{EN_MONTHS[d.month - 1]} {d.day}, {d.year}"
    parts = (f'{d.month:02d}', f'{d.day:02d}') if o.get('date_order') == 'mdy' else (f'{d.day:02d}', f'{d.month:02d}')
    short = f"{parts[0]} · {parts[1]} · {d.year}"
    dot = f"{parts[0]}.{parts[1]}.{d.year}"
    ms = f"{parts[0]}.{parts[1]}.{str(d.year)[2:]}"
    return d, long_, mid, short, dot, ms


def youtube(o):
    """The couple's song played by an official embed: {"kind": "sp"|"yt", "id", "start"}, or None for an mp3.
    Spotify: "spotify" (track id or link) or a song link on open.spotify.com / spotify.link.
    YouTube: "youtube" (video id or link) or a song link on youtube.com / youtu.be."""
    song = str(o.get('song', ''))
    v = o.get('spotify') or (song if 'spotify' in song else None)
    if v:
        if 'spotify.link' in v:   # short share link -> follow the redirect once
            import urllib.request
            v = urllib.request.urlopen(urllib.request.Request(v, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20).geturl()
        m = re.search(r'track[/:]([A-Za-z0-9]{22})', v) or re.fullmatch(r'([A-Za-z0-9]{22})', v)
        if not m:
            sys.exit(f'not a Spotify track link: {v}')
        return {'kind': 'sp', 'id': m.group(1), 'start': int(o.get('sp_start') or 0)}
    v = o.get('youtube') or (song if 'youtu' in song else None)
    if not v:
        return None
    m = re.search(r'(?:v=|youtu\.be/|shorts/|embed/|live/)([\w-]{11})', v) or re.fullmatch(r'([\w-]{11})', v)
    if not m:
        sys.exit(f'not a YouTube link: {v}')
    t = re.search(r'[?&]t=(\d+)', v)
    return {'kind': 'yt', 'id': m.group(1), 'start': int(o.get('yt_start') or (t.group(1) if t else 0))}


def render(kind, args):
    subprocess.run(['node', str(HERE / 'render.js'), kind] + [str(a) for a in args], check=True)

RESERVED = {'www', 'order', 'thanks', 'preview', 'generator', 'backend', 'music', 'api', 'mail'}


def free_slug(o, order_path):
    """Two couples can share names: never overwrite another couple's page.
    The same couple (same wedding date) keeps its link on a rebuild; anyone else gets
    <slug>-<year>, then <slug>-<ddmm>, then <slug>-2, -3... The chosen slug is saved back into the order."""
    slug = o['slug']
    if '/' in slug or o.get('out', '.') not in ('.', ''):
        return slug
    d = dt.date.fromisoformat(o['date'])
    base = slug
    tries = [base, f'{base}-{d.year}', f'{base}-{d.day:02d}{d.month:02d}'] + [f'{base}-{n}' for n in range(2, 100)]
    for c in tries:
        if c in RESERVED:
            continue
        ics = ROOT / c / 'save-the-date.ics'
        if not (ROOT / c).exists() or (ics.exists() and f'UID:{c}-{d:%Y%m%d}@' in ics.read_text(encoding='utf-8')):
            break
    if c != slug:
        print(f'!! {slug}.{DOMAIN} is taken by another couple -> using {c}.{DOMAIN}')
        o['slug'] = c
        order_path.write_text(json.dumps(o, ensure_ascii=False, indent=2), encoding='utf-8')
    return c


def build(order_path):
    order_path = pathlib.Path(order_path).resolve()
    o = json.loads(order_path.read_text(encoding='utf-8'))
    lang = o.get('lang', 'el'); T = TEXT[lang]
    slug = free_slug(o, order_path)
    out = (ROOT / o.get('out', '.') / slug)
    out.mkdir(parents=True, exist_ok=True)
    if o.get('base_url'):
        url = f"{o['base_url']}{slug}/"
    elif '/' in slug or o.get('out', '.') not in ('.', ''):   # e.g. preview/el-navy
        sub = '/'.join(x for x in [o.get('out', '.').strip('./'), slug] if x)
        url = f"{BRAND_URL}{sub}/"
    else:
        url = f"https://{slug}.{DOMAIN}/"
    names = f"{o['names'][0]} & {o['names'][1]}"
    place = o['place']
    place_phrase = o.get('place_phrase') or (f'in {place}' if lang == 'en' else place)
    d, long_date, mid_date, short_date, dot_date, ms_date = dates(o, lang)
    tz = ZoneInfo(o.get('timezone', 'Europe/Athens'))
    wedding = dt.datetime.combine(d, dt.time.fromisoformat(o.get('time', '00:00')), tz)
    start = dt.datetime.combine(dt.date.fromisoformat(o.get('start') or dt.date.today().isoformat()), dt.time(0), tz)
    pal = dict(zip(KEYS, photo_palette(o.get('palette_hue', 220), o.get('palette_sat', 1)) if o.get('palette') == 'photo' else PALETTES[o.get('palette', 'navy')]))
    tinted = o.get('cover_style', 'natural') == 'tinted'
    focus = o.get('photo_focus', '50% 50%')
    v = o.get('version', 1)

    # photo -> square cover + lock-screen artwork
    src = (order_path.parent / o['photo']).resolve()
    im = Image.open(src).convert('RGB')
    w, h = im.size; s = min(w, h)
    fx, fy = (float(p.strip('%')) / 100 for p in focus.split())
    box = (round((w - s) * fx), round((h - s) * fy))
    im = im.crop((box[0], box[1], box[0] + s, box[1] + s))
    im.resize((min(s, 1200),) * 2, Image.LANCZOS).save(out / 'cover.jpg', quality=86, optimize=True, progressive=True)
    im.resize((512, 512), Image.LANCZOS).save(out / 'artwork.jpg', quality=85)

    # song + lyric timing: an mp3 we host, or the couple's song played by YouTube's own player
    # a song requested by link ("song": URL or title): use the audio file saved next to the order (song.mp3/m4a/…),
    # cut to start at "song_start"; with no file, a Spotify/YouTube link falls back to the official embed
    start_at = float(o.get('song_start') or 0)
    req = str(o.get('song', ''))
    if req and not (order_path.parent / req).is_file():
        files = [f for f in order_path.parent.iterdir() if f.stem.startswith('song') and f.suffix.lower() in ('.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg', '.opus', '.webm')]
        if files:
            o = {**o, 'song': files[0].name}
        elif not re.search(r'spotify|youtu', req):
            sys.exit(f'song "{req}": save the audio as song.mp3 next to {order_path.name}')
    yt = youtube(o)
    if yt:
        (out / 'song.mp3').unlink(missing_ok=True)
        cues = o.get('cues') or auto_cues(o.get('yt_dur', 30 if yt['kind'] == 'sp' else 240), o.get('cue_step', 6 if yt['kind'] == 'sp' else 8))
    else:
        song = (order_path.parent / o['song']).resolve()
        if start_at:
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(start_at), '-i', str(song), '-vn',
                            '-af', 'afade=t=in:d=0.6', '-codec:a', 'libmp3lame', '-b:a', '160k', str(out / 'song.mp3')], check=True)
        elif song.suffix.lower() == '.mp3':
            shutil.copyfile(song, out / 'song.mp3')
        else:  # e.g. an m4a recorded on a phone
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(song), '-vn', '-codec:a', 'libmp3lame',
                            '-b:a', '128k', str(out / 'song.mp3')], check=True)
        cues = o.get('cues') or auto_cues(duration(out / 'song.mp3'), o.get('cue_step', 7.5))

    lyr = o.get('lyrics') or T['LYRICS_DEFAULT']
    lyr = [l.format(long_date=long_date, place_phrase=place_phrase, place=place, names=names) for l in lyr]
    e = html.escape
    lis = [('      <li class="on">' if i == 0 else '      <li>') + e(l) + '</li>' for i, l in enumerate(lyr)]
    lis += [f'      <li class="hid">{e(l)}</li>' for l in T['HIDDEN']]

    cover_css = ('' if tinted else '.cover img{filter:none}.cover .tint{display:none}') + \
                f'\n.cover img{{object-position:{focus}}}'
    # credit line on every page: the guests are the next customers (order "credit": false hides it)
    link = e(f"{BRAND_URL}?ref={'sample-' if o.get('sample') else ''}{slug}&utm_source=couple-page")
    if o.get('sample'):
        byline = f'  <p class="by">{T["SAMPLE"].format(link=link)}</p>\n'
        # samples opened from savethesong.com: a way back (hidden inside the landing page's phone frame)
        byline += (f'  <a class="back" id="stsBack" href="{e(BRAND_URL)}" target="_top" hidden>'
                   f'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg><img src="https://savethesong.com/brand/mark.svg" alt="" width="18" height="18">{e(T["BACK"])}</a>\n'
                   '  <style>.back{position:fixed;left:50%;transform:translateX(-50%);top:max(10px,env(safe-area-inset-top));z-index:50;display:flex;align-items:center;gap:5px;'
                   'padding:7px 14px 7px 10px;border-radius:999px;background:rgba(10,10,12,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);'
                   'border:1px solid rgba(230,207,159,.45);color:#f7ead0;font:600 13px Commissioner,system-ui,sans-serif;text-decoration:none;white-space:nowrap}.back[hidden]{display:none}</style>\n'
                   '  <script>if (window.top === window) document.getElementById("stsBack").hidden = false;</script>\n')
    elif o.get('credit', True):
        byline = f'  <p class="by">{T["CREDIT"].format(link=link)}</p>\n'
    else:
        byline = ''

    J = lambda x: json.dumps(x, ensure_ascii=False)
    caltitle = o.get('calendar_title') or T['CALTITLE'].format(names=names)
    end = d + dt.timedelta(days=1)
    sub = {
        'LANG': lang, 'NAMES': e(names), 'PLACE': e(place), 'URL': url, 'V': v, 'LOCALE': T['LOCALE'],
        'LONG_DATE': e(long_date), 'SHORT_DATE': short_date, 'DOT_DATE': dot_date,
        'COVER_CSS': cover_css, 'BYLINE': byline, 'LYRICS': '\n'.join(lis),
        'WEDDING_ISO': wedding.isoformat(timespec='seconds'), 'START_ISO': start.isoformat(timespec='seconds'),
        'CUES': json.dumps(cues, separators=(',', ':')), 'J_YT': J(yt),
        'YTCARD': ('  <div class="spc" id="ytc"><div id="ytp"></div></div>' if yt and yt['kind'] == 'sp' else
                   f'  <div class="ytc" id="ytc"><div class="ytl">♪ <b>{e(T["OURSONG"])}</b></div>'
                   f'<div class="ytw"><div id="ytp"></div></div></div>' if yt else
                   # order-form previews: a hidden card for the couple's own song (?yt=<id>&s=<start>)
                   f'  <div class="ytc" id="ytc" hidden><div class="ytl">♪ <b>{e(T["OURSONG"])}</b></div>'
                   f'<div class="ytw"><div id="ytp"></div></div></div>' if o['slug'].startswith('preview/') else ''),
        'J_PVYT': J(bool(not yt and o['slug'].startswith('preview/'))),
        'J_DAYS': J(T['DAYS']), 'J_MSTITLE': J(f'Save the date · {ms_date}'), 'J_NAMES': J(names), 'J_PLACE': J(place),
        'J_CALTITLE': J(caltitle), 'J_CALDATES': J(f'{d:%Y%m%d}/{end:%Y%m%d}'), 'J_CALDETAILS': J(f'Save the date! {names}'),
        'J_SHARETITLE': J(f'{names} · Save the date'), 'J_SHARETEXT': J(f'{T["KEEP"]} {dot_date} · {place}'),
    }
    for k in ['LOVEYOU', 'COPIED', 'COPYMANUAL', 'NOBACK', 'REPON', 'REPOFF', 'CANTPLAY', 'PAUSE', 'PLAY', 'TAPYT', 'TAPSP']:
        sub['J_' + k] = J(T[k])
    for k in ['KEEP', 'BADGE', 'LIKE', 'HOWFAR', 'TODAY', 'FROMSTART', 'PLAY', 'NEXT', 'REPEAT', 'SHARE', 'ADDCAL',
              'LYRICS', 'UNTIL', 'DAYS', 'HOURS', 'MIN', 'SEC', 'WITHLOVE', 'NOTE', 'SENDTO']:
        sub['T_' + k] = e(T[k])
    sub['T_NEXTMSG'] = e(T['NEXTMSG'].format(mid_date=mid_date))
    for k, val in pal.items():
        sub['P_' + k] = val; sub['R_' + k] = rgb(val)

    page = (HERE / 'template.html').read_text(encoding='utf-8')
    for k, val in sub.items():
        page = page.replace('{{' + k + '}}', str(val))
    if '{{' in page:
        sys.exit('unfilled placeholder: ' + page[page.index('{{'):page.index('{{') + 40])
    (out / 'index.html').write_text(page, encoding='utf-8')

    # calendar file (CRLF, as calendars expect)
    ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Save the Song//Skout Studio//' + lang.upper(),
           'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', f'UID:{slug}-{d:%Y%m%d}@savethesong',
           f'DTSTAMP:{dt.datetime.now(dt.timezone.utc):%Y%m%dT%H%M%SZ}',
           f'DTSTART;VALUE=DATE:{d:%Y%m%d}', f'DTEND;VALUE=DATE:{end:%Y%m%d}',
           f'SUMMARY:{caltitle}', f'LOCATION:{place}', f'DESCRIPTION:Save the date! {names}\\n{url}',
           f'URL:{url}', 'END:VEVENT', 'END:VCALENDAR']
    (out / 'save-the-date.ics').write_bytes(('\r\n'.join(ics) + '\r\n').encode('utf-8'))

    # link preview + tab icon, drawn in a headless browser
    initials = o.get('initials') or [o['names'][0][0], o['names'][1][0]]
    spec = dict(out=str(out), cover=str(out / 'cover.jpg'), tinted=tinted, focus=focus,
                pal=pal, names=names, place=place, short=short_date, initials=initials)
    render('assets', [json.dumps(spec, ensure_ascii=False)])
    fav = Image.open(out / 'fav512.png').convert('RGBA')
    fav.save(out / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    fav.resize((32, 32), Image.LANCZOS).save(out / 'favicon-32.png')
    (out / 'fav512.png').unlink()
    # Instagram story: story.jpg + story.mp4 with the song and the first three lyric lines
    if o.get('story', True):
        first = {}
        for t, i in cues:
            first.setdefault(i, t)
        lt = [first.get(i, i * 7.5) for i in range(3)]
        dur = round(min(lt[2] + 6, 25), 2)
        story = dict(out=str(out), cover=str(out / 'cover.jpg'), tinted=tinted, focus=focus, pal=pal, names=names,
                     place=place, short=short_date, badge=T['BADGE'], lines=lyr[:3], cues=lt, stillLine=2,
                     song='' if yt else str(out / 'song.mp3'), songStart=0,
                     songDur=o.get('yt_dur', 240) if yt else round(duration(out / 'song.mp3'), 2), dur=dur)
        render('story', [json.dumps(story, ensure_ascii=False)])
    print(f'built {out.relative_to(ROOT)}  ->  {url}')


if __name__ == '__main__':
    for p in sys.argv[1:] or sys.exit(__doc__):
        build(p)
