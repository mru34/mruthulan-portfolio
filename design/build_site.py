#!/usr/bin/env python3
"""Build every page of the site.

    python design/build_site.py        (needs Node 20 or newer: the page markup comes from js/site/pages.js)

Writes index.html, the six project pages, about.html, privacy.html, 404.html, llms.txt and sw.js, then stamps the
CSS and JS links (stamp_assets.py). Never edit the generated HTML.

What the pages say is in js/site/data.js (projects and awards) and js/site/pages.js (everything else). The browser
uses the same two files to change page without a reload, so the HTML and the live page cannot differ. Titles,
descriptions and what search engines read are here.
"""
import html
import re
import json
import hashlib
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://mruthulan.com'
RESUME_PATH = 'assets/Mruthulan-Senthil-Nathan-Resume.pdf'
RESUME = f'{RESUME_PATH}?v={hashlib.sha256((ROOT / RESUME_PATH).read_bytes()).hexdigest()[:12]}'
EMAIL = 'mruthulansenthilnathan@gmail.com'
LINKEDIN = 'https://www.linkedin.com/in/mruthulan/'
GITHUB = 'https://github.com/mru34'
# Gmail's compose window, not mailto: (which does nothing on a computer with no mail app set up)
GMAIL = f'https://mail.google.com/mail/?view=cm&fs=1&to={EMAIL}&su=Portfolio%20enquiry'


def e(s):
    return html.escape(str(s), quote=True)


# Each project page's title in search results, its description, and its line in llms.txt. Same order as the site.
PROJECTS = [
    dict(id='cue', slug='cue-slides', name='Cue Slides',
         line='An AI presentation maker that designs every slide from scratch and follows your voice.', result='Co-founder, 2026 to now',
         desc='Mruthulan Senthil Nathan co-founded Cue Slides, an AI presentation maker, with King Shelton in 2026. What it does and which parts Mruthulan works on.',
         og='An AI presentation maker whose slides follow your voice. Co-founded by Mruthulan and King Shelton.'),
    dict(id='signalbridge', slug='signalbridge', name='SignalBridge',
         line='After-hours chat for young people, with a consent step before a note goes to their youth worker.', result='Won Dell InnovateDash 2026',
         desc='SignalBridge: after-hours chat for young people, where nothing reaches a youth worker until they say yes. Won Dell InnovateDash 2026. How it works and what I built.',
         og='After-hours chat for young people, with a consent step before the handoff. Won Dell InnovateDash 2026.'),
    dict(id='meant', slug='meant', name='MEANT',
         line='Helps people who can’t rely on their speech keep up in a conversation, with replies they choose.', result='2nd runner-up, Dell InnovateFest 2026',
         desc='MEANT: an on-device communication assistant for people who can’t rely on their speech (AAC). 2nd runner-up at Dell InnovateFest 2026. How it works and what I did.',
         og='Suggests replies on the device, so people who use a word board keep their turn. 2nd runner-up, Dell InnovateFest 2026.'),
    dict(id='bhai', slug='better-call-bhai', name='Better Call Bhai',
         line='Online booking for a barbershop in Singapore.', result='Built alone, being tried out by the shop',
         desc='Better Call Bhai: a booking site I built alone for a barbershop in Singapore, now being tried out by the shop. How booking works and what I built.',
         og='A booking site for a Singapore barbershop, being tried out by the shop.'),
    dict(id='knowcad', slug='knowcad', name='KnowCad',
         line='An AI assistant for customer service that finds answers in long documents.', result='Won the Autodesk Singapore Hackathon 2026',
         desc='KnowCad: an AI assistant for customer service that finds the right page in long manuals. Won the Autodesk Singapore Hackathon 2026. What it does and what I did.',
         og='An AI assistant that finds the right page in long manuals. Won the Autodesk Singapore Hackathon 2026.'),
    dict(id='boss', slug='boss-breaker', name='Boss Breaker',
         line='A wellness app where finishing challenges lets you fight a boss.', result='Built alone',
         desc='Boss Breaker: a full-stack wellness game I built alone with JavaScript, Node.js and MySQL. Do challenges, earn points and fight a boss with everyone else.',
         og='A full-stack wellness game: do challenges, earn points, fight a boss together.'),
]
BY_ID = {p['id']: p for p in PROJECTS}


# ------------------------------------------------------------------ shared parts

_MARKUP = None


def markup():
    """The inside of every page, from js/site/pages.js (through design/prerender.mjs)."""
    global _MARKUP
    if _MARKUP is None:
        out = subprocess.run(['node', str(ROOT / 'design' / 'prerender.mjs')], cwd=ROOT, capture_output=True, check=True)
        # the résumé's address carries a hash of the file, so a new one is never hidden by an old copy
        _MARKUP = json.loads(out.stdout.decode('utf-8').replace(RESUME_PATH, RESUME))
    return _MARKUP


def og_image(path):
    """The link-preview card for a page: its own card if it has one (made by portfolio-tools/card-shots/og.mjs),
    else the home card. The query string changes with the picture, so LinkedIn and others fetch it again."""
    import hashlib
    card = ROOT / 'assets' / 'og' / f"{(path[:-5] if path.endswith('.html') else '') or 'home'}.jpg"
    if not card.exists():
        card = ROOT / 'assets' / 'og' / 'home.jpg'
    return f"{SITE}/assets/og/{card.name}?v={hashlib.sha1(card.read_bytes()).hexdigest()[:8]}"


def module_map():
    """The site's ES modules. Every module URL carries a hash of the file's contents (?v=…), so a browser
    never mixes modules from two releases (GitHub Pages lets them be cached for ten minutes)."""
    import hashlib
    imports = {}
    for f in sorted((ROOT / 'js').rglob('*.js')):
        rel = f.relative_to(ROOT).as_posix()
        if rel in ('js/script.js', 'js/analytics.js'):
            continue
        h = hashlib.sha1(f.read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]
        imports[f'./{rel}'] = f'./{rel}?v={h}'
        if rel.startswith('js/vendor/three/addons/'):
            imports['three/addons/' + rel.removeprefix('js/vendor/three/addons/')] = f'./{rel}?v={h}'
    imports['three'] = imports['./js/vendor/three/three.module.min.js']
    return imports


# Everything the first screen needs, listed in the <head> so it all downloads at once: found one import at a time, each
# module cost one more round trip.
STARTUP_MODULES = ['js/site/start.js', 'js/site/app.js']
STATIC_IMPORT = re.compile(r"""(?:^|[;\s}])(?:import|export)\s*(?:[^'"()]*?\sfrom\s*)?['"]([^'"]+)['"]""")


def early_pictures(page):
    """The 3D's pictures, asked for from the page's first line rather than once the scripts have run (js/3d/textures.js
    picks them up). The homepage asks for all of them, any other page for its own."""
    source = (ROOT / 'js/site/objects.js').read_text(encoding='utf-8')
    named = re.findall(r"'([a-z]+[0-9]*-?[a-z0-9-]*)'", source) + [f'cue60-{i}' for i in range(5)] + [f'bx-card-{i}' for i in (1, 3, 4, 5)]
    paths = [f'assets/{d}/{n}.webp' for n in dict.fromkeys(named) for d in ('3d', 'site') if (ROOT / f'assets/{d}/{n}.webp').exists()]
    own = {'cue': ('cue60',), 'signalbridge': ('sb-',), 'meant': ('mt-',), 'bhai': ('bb-',), 'knowcad': ('kc-',), 'boss': ('bx-',), 'about': ('me', 'booth', 'bb-', 'cue60')}.get(
        next((q['id'] for q in PROJECTS if page == f"{q['slug']}.html"), page.removesuffix('.html')))
    first = lambda p: not p.split('/')[-1].startswith('cue60')
    paths = sorted((p for p in paths if own is None or p.split('/')[-1].startswith(own)), key=first)
    return ('\n  <script>if(!document.documentElement.classList.contains("plain")){window.__got={};for(const u of ' + json.dumps(paths, separators=(',', ':'))
            + '){(__got[u]=fetch(u,{priority:"low"}).then(r=>{if(!r.ok)throw Error(u);return r.blob()}).then(b=>createImageBitmap(b,{imageOrientation:"flipY",premultiplyAlpha:"none"}))).catch(()=>{})}}</script>')


def startup_modules(imap):
    """The startup modules and every module they import statically, as their hashed URLs."""
    import posixpath
    bare = {k: v.split('?')[0].removeprefix('./') for k, v in imap.items() if not k.startswith('./')}
    seen, todo = [], list(STARTUP_MODULES)
    while todo:
        rel = todo.pop(0)
        if rel in seen:
            continue
        seen.append(rel)
        for spec in STATIC_IMPORT.findall((ROOT / rel).read_text(encoding='utf-8')):
            if spec in bare:
                todo.append(bare[spec])
            elif spec.startswith('.'):
                todo.append(posixpath.normpath(posixpath.join(posixpath.dirname(rel), spec)))
    return [imap['./' + r] for r in seen]


# The pages arrive as plain reading pages (class "plain": the words and pictures one under another). This takes the
# class off before anything is drawn when the browser can do the 3D one, and leaves it for data saver or an old phone.
CAN_3D = ("(()=>{const c=navigator.connection,d=navigator.deviceMemory;if('WebGL2RenderingContext' in window&&!(c&&c.saveData)"
          "&&!(typeof d==='number'&&d<2)&&window.HTMLScriptElement&&HTMLScriptElement.supports&&HTMLScriptElement.supports('importmap')"
          "&&!/[?&]plain\\b/.test(location.search))document.documentElement.classList.remove('plain')})()")
FONTS = ('archivo-latin', 'atkinson-hyperlegible-400-latin', 'atkinson-hyperlegible-700-latin')


def head(title, desc, path, og_title=None, og_desc=None, ld=None, noindex=False, prefix='', live=False, html_style=''):
    """live: one of the pages with a stage (js/site/app.js). The others are plain text."""
    canonical = f'{SITE}/{path}'
    image = og_image(path)
    meta_robots = '\n  <meta name="robots" content="noindex">' if noindex else ''
    ld_html = f'\n  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ''
    fonts = ''.join(f'\n  <link rel="preload" href="{prefix}assets/fonts/{f}.woff2" as="font" type="font/woff2" crossorigin>' for f in FONTS)
    # a page with a stage carries its stylesheet, so it is drawn without waiting for one more file; its
    # url(../assets/...) paths resolve the same from the site's root
    style = (f'<style>{(ROOT / "css/site.css").read_text(encoding="utf-8").strip()}</style>' if live
             else f'<link rel="stylesheet" href="{prefix}css/site.css">')
    mods = ''
    if live:
        imap = module_map()
        preload = ''.join(f'\n  <link rel="modulepreload" href="{u}">' for u in startup_modules(imap))
        mods = (f'\n  <script>{CAN_3D}</script>'
                f'\n  <script type="importmap">{json.dumps({"imports": imap}, separators=(",", ":"))}</script>{preload}'
                '\n  <link rel="preload" href="assets/3d/env.bin.gz" as="fetch" crossorigin>'
                + early_pictures(path) +
                f'\n  <script type="module" src="{imap["./js/site/start.js"]}"></script>')
    st = f' style="{html_style}"' if html_style else ''
    return f"""<!doctype html>
<html lang="en"{' class="plain"' if live else ''}{st}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#0C0C0D">{meta_robots}
  <meta name="description" content="{e(desc)}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{e(og_title or title)}">
  <meta property="og:description" content="{e(og_desc or desc)}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{image}">
  <title>{e(title)}</title>
  <link rel="icon" href="{prefix}assets/favicon.svg" type="image/svg+xml">{fonts}
  {style}{mods}
  <script src="{prefix}js/script.js" defer></script>
  <script src="{prefix}js/analytics.js" defer></script>{ld_html}
</head>"""


ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>'


SPEAKER = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>'
           '<path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="m15.5 9.5 5 5m0-5-5 5"/></svg>')


def header(prefix='', project=None, back=False, sounds=False):
    away = f'index.html#{project}' if project else 'index.html'
    snd = f'<button class="snd" type="button" aria-pressed="false" aria-label="Sounds" title="Turn sounds on">{SPEAKER}</button>' if sounds else ''
    return f"""<a class="skip" href="#main">Skip to content</a>
<header class="bar"><div><a class="back" href="{prefix}{away}"{'' if project or back else ' hidden'}>{ARROW}<span>Back</span></a><a class="me" href="{prefix}index.html">Mruthulan</a></div><nav aria-label="Main"><a href="{prefix}index.html#{project or 'cue'}" data-work>Work</a><a href="{prefix}index.html#awards">Awards</a><a href="{prefix}about.html">About</a><a href="{prefix}index.html#contact">Contact</a><a class="cv" href="{prefix}{RESUME}" target="_blank" rel="noopener" data-event="resume_click">Résumé</a>{snd}</nav></header>"""


# Cue's film, for the slides on its screen. Loaded by js/site/app.js, never for the plain page.
VIDEO = '<video id="film" data-src="assets/site/cue60.mp4" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>'


CUE = 'https://cueslides.com/'
NAME = 'Mruthulan Senthil Nathan'
UPDATED = '2026-12-26'   # for the sitemap: change it when the words on the pages change, not for a small fix
CUE_LINE = ('Cue Slides (cueslides.com), or Cue for short, is an AI presentation maker. Give it a prompt, a document '
            'or an old deck and it designs a slide deck that moves like film, then follows your voice as you present.')

# Who Mruthulan is, for search engines and AI agents: structured data in each page's <head>.
# The pages say the same in words (js/site/data.js, js/site/pages.js): Google wants the two to match.
# The Cue Slides nodes reuse cueslides.com's own @ids (its homepage carries the same Organization and founders),
# so both sites describe one company and one person.
ME = {'@type': 'Person', '@id': f'{SITE}/#me', 'name': 'Mruthulan Senthil Nathan',
      'alternateName': ['Mruthulan', 'Senthil Nathan Mruthulan', 'Mru'], 'url': f'{SITE}/',
      'jobTitle': ['Co-founder of Cue Slides', 'Software developer', 'IT student'],
      'description': ('Mruthulan Senthil Nathan is a co-founder of Cue Slides, an AI presentation maker, and a Year 2 '
                      'IT student at Singapore Polytechnic who builds full-stack products.'),
      'image': f'{SITE}/assets/site/me.webp',
      'worksFor': {'@id': f'{CUE}#org'},
      'affiliation': {'@type': 'CollegeOrUniversity', 'name': 'Singapore Polytechnic'},
      'address': {'@type': 'PostalAddress', 'addressCountry': 'SG'},
      'sameAs': [LINKEDIN, GITHUB]}
CUE_ORG = {'@type': 'Organization', '@id': f'{CUE}#org', 'name': 'Cue Slides',
           'alternateName': ['Cue', 'CueSlides'], 'url': CUE, 'description': CUE_LINE, 'foundingDate': '2026',
           'founder': [{'@id': f'{SITE}/#me'}, {'@id': f'{CUE}#king'}],
           'sameAs': ['https://www.linkedin.com/company/cueslides/', 'https://x.com/cueslides']}
CUE_KING = {'@type': 'Person', '@id': f'{CUE}#king', 'name': 'King Shelton', 'alternateName': 'Shelton', 'jobTitle': 'Co-founder of Cue Slides',
            'url': 'https://kingshelton.com/',
            'sameAs': ['https://kingshelton.com/', 'https://www.linkedin.com/in/kingshelton/'], 'worksFor': {'@id': f'{CUE}#org'}}


def person_ld(page=None):
    """The person graph; `page` adds the page itself (a ProfilePage about Mruthulan) for the About page."""
    graph = [ME, CUE_ORG, CUE_KING]
    if page:
        graph.insert(0, {'@type': 'ProfilePage', '@id': f'{SITE}/{page}', 'url': f'{SITE}/{page}',
                         'mainEntity': {'@id': f'{SITE}/#me'}})
    return {'@context': 'https://schema.org', '@graph': graph}


# /llms.txt: a plain-text summary of the site for AI agents (llmstxt.org).
def build_llms():
    work = '\n'.join(f"- [{p['name']}]({SITE}/{p['slug']}.html): {p['line']} {p['result']}." for p in PROJECTS if p['id'] != 'cue')
    return f"""# Mruthulan Senthil Nathan

> Mruthulan Senthil Nathan is a co-founder of Cue Slides, an AI presentation maker, and a Year 2 IT student at Singapore Polytechnic who builds full-stack products. Based in Singapore. Open to a year-long software engineering internship in 2027/28.

## Cue Slides

- Mruthulan co-founded Cue Slides in 2026 with King Shelton (https://kingshelton.com/).
- {CUE_LINE}
- Website: {CUE}
- What Mruthulan works on there: {SITE}/cue-slides.html
- About Cue, for AI agents: {CUE}llms.txt

## Projects

{work}

## Links

- Portfolio: {SITE}/
- About: {SITE}/about.html
- Résumé (PDF): {SITE}/{RESUME_PATH}
- LinkedIn: {LINKEDIN}
- GitHub: {GITHUB}
"""

# ------------------------------------------------------------------ pages

def stage_page(head_html, body, project=None, back=False):
    cls = ' class="pg"' if project else ''
    return f"""{head_html}
<body{cls}>
{header(project=project, back=back, sounds=True)}
<main id="main">{body}</main>
{VIDEO}
</body>
</html>
"""


def build_home():
    return stage_page(head(f'{NAME} | Co-founder of Cue Slides',
                           'Mruthulan Senthil Nathan is a co-founder of Cue Slides and a Year 2 IT student at Singapore Polytechnic who builds full-stack products. Six projects, three hackathon awards.',
                           '', og_desc='Co-founder of Cue Slides. Six projects, what I built on each, and three hackathon awards.', ld=person_ld(), live=True),
                      markup()['home'])


def build_project(p):
    page = next(q for q in markup()['projects'] if q['id'] == p['id'])
    url = f"{SITE}/{p['slug']}.html"
    if p['id'] == 'cue':
        ld = person_ld()
        ld['@graph'].insert(0, {'@type': 'WebPage', '@id': url, 'url': url, 'name': 'Cue Slides', 'about': {'@id': f'{CUE}#org'}, 'author': {'@id': f'{SITE}/#me'}})
    else:
        ld = {'@context': 'https://schema.org', '@type': 'CreativeWork', 'name': p['name'], 'description': p['og'], 'url': url,
              'author': {'@type': 'Person', '@id': f'{SITE}/#me', 'name': 'Mruthulan Senthil Nathan', 'url': f'{SITE}/'}}
    # js/site/app.js writes the same titles when it changes page without loading one
    title = f"{p['name']}, co-founded by {NAME}" if p['id'] == 'cue' else f"{p['name']} | {NAME}"
    return stage_page(head(title, p['desc'], f"{p['slug']}.html", og_desc=p['og'], ld=ld, live=True,
                           html_style=f"--bg:{page['c'][2]};--c:{page['c'][0]}"), page['html'], project=p['id'])


def build_about():
    return stage_page(head(f'About {NAME} | Co-founder of Cue Slides',
                           'Mruthulan Senthil Nathan: co-founder of Cue Slides and IT student at Singapore Polytechnic, looking for a year-long software engineering internship in 2027/28.',
                           'about.html', ld=person_ld('about.html'), live=True), markup()['about'], back=True)


def build_privacy():
    return f"""{head('Privacy & analytics — Mruthulan', 'How analytics works on Mruthulan’s portfolio and how to change your choice.', 'privacy.html')}
<body>
{header(back=True)}
<main id="main">
    <div class="text">
      <h1>A simple choice about analytics.</h1>
      <p>This portfolio loads Google Analytics 4 only when you answer “Yes” to the analytics question. It helps me understand which work people read and how they find the site.</p>
      <section>
        <h2>What is measured</h2>
        <p>Google Analytics may collect page views, approximate location, referral source, browser and device information, and interactions such as outbound clicks, which project you open, and whether you used the contact options. Nothing you type is sent. It uses cookies or similar browser identifiers. I use aggregate reports to improve the site, and I do not ask you to create an account here.</p>
      </section>
      <section>
        <h2>Your choice</h2>
        <p>The analytics script does not load until you opt in. Your choice is saved in this browser so you are not asked on every page. If you decline, the site still works normally. You can change your choice at any time.</p>
        <p id="analytics-status" aria-live="polite">Checking your choice…</p>
        <div class="row"><button class="go" id="analytics-change" type="button">Change analytics choice</button></div>
      </section>
      <section>
        <h2>Fonts</h2>
        <p>The typefaces are served from this site, so loading a page makes no request to a font service.</p>
      </section>
      <section>
        <h2>More information</h2>
        <p>Analytics data is processed by Google. Read <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google’s privacy policy ↗</a> for details. For questions about this site, email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
      </section>
    </div>
</main>
</body>
</html>
"""


def build_404():
    links = ''.join(f'<a class="go alt" href="/{p["slug"]}.html">{e(p["name"])}</a>' for p in PROJECTS[:3])
    return f"""{head('Page not found — Mruthulan', 'This page does not exist.', '404.html', noindex=True, prefix='/')}
<body>
{header('/', back=True)}
<main id="main">
    <div class="text">
      <h1>This page went missing.</h1>
      <p>The work is still here. Head back to the start, or go straight to a project.</p>
      <div class="row"><a class="go" href="/">Back to the start</a>{links}</div>
    </div>
</main>
</body>
</html>
"""


def build_sitemap():
    urls = [''] + [f"{p['slug']}.html" for p in PROJECTS] + ['about.html', 'privacy.html']
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + ''.join(f'  <url><loc>{SITE}/{u}</loc><lastmod>{UPDATED}</lastmod></url>\n' for u in urls) + '</urlset>\n')


def write(name, text):
    (ROOT / name).write_text(text, encoding='utf-8', newline='\n')
    print(f'wrote {name:24} {len(text):7} bytes')


# The service worker (sw.js, at the root so it covers every page). It keeps what the site loads in the browser, so a
# return visit draws the page and its 3D from there, with no download and no check with the server (GitHub Pages
# lets the browser keep a file only ten minutes, then asks about every one again). Pages always come from the
# network first (a release shows at once; the copy is for offline). Everything else comes from the browser's copy:
# its version is a hash of every file under css/, js/ and assets/, so a release that changes any of them is a new
# worker, which drops the old copies (each page load asks for it: script.js). The résumé, the video (asked for in
# pieces) and the worker itself are never kept. Not on localhost (the copy would hide edits while working, and the
# tests drive pages that must load fresh) unless the page has ?sw=on.
def build_sw():
    import hashlib
    h = hashlib.sha1()
    for d in ('css', 'js', 'assets'):
        for f in sorted((ROOT / d).rglob('*')):
            if f.is_file():
                h.update(f.relative_to(ROOT).as_posix().encode())
                h.update(f.read_bytes().replace(b'\r\n', b'\n'))
    return f"""// Generated by design/build_site.py (build_sw): keeps the site's files in the browser for instant return visits.
const CACHE = 'site-{h.hexdigest()[:12]}';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {{
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
}})()));
self.addEventListener('fetch', (e) => {{
  const r = e.request;
  const url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin || r.headers.has('range') || url.pathname.endsWith('.pdf') || url.pathname === '/sw.js') return;
  e.respondWith(r.mode === 'navigate' ? fromNetwork(r) : fromCopy(r));
}});
// a page: the network's, kept for offline; offline, the kept one (or the homepage)
async function fromNetwork(r) {{
  const cache = await caches.open(CACHE);
  try {{
    const res = await fetch(r);
    if (res.ok) cache.put(r, res.clone());
    return res;
  }} catch (err) {{
    return (await cache.match(r, {{ ignoreSearch: true }})) || (await cache.match('/')) || Response.error();
  }}
}}
// a file: the kept copy, or the network's, then kept. Fetched past the browser's own ten-minute cache (checked with
// the server), or a copy from before a release would be kept until the next one
async function fromCopy(r) {{
  const cache = await caches.open(CACHE);
  const kept = await cache.match(r);
  if (kept) return kept;
  const res = await fetch(r, {{ cache: 'no-cache' }});
  if (res.ok && res.type === 'basic') cache.put(r, res.clone());
  return res;
}}
"""


if __name__ == '__main__':
    write('index.html', build_home())
    for proj in PROJECTS:
        write(f"{proj['slug']}.html", build_project(proj))
    write('about.html', build_about())
    write('privacy.html', build_privacy())
    write('404.html', build_404())
    write('llms.txt', build_llms())
    write('sitemap.xml', build_sitemap())
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import stamp_assets
    stamp_assets.main()
    write('sw.js', build_sw())   # last: its version covers the stamped files
