// Uses the whole site in a real browser, the way a visitor would. About a minute.
//   python design/serve.py          (in another window)
//   npm run smoke                   ONLY=phone npm run smoke   (just the scenarios whose name contains "phone")
//   URL=https://mruthulan.com/ npm run smoke                   (the live site)
import puppeteer from 'puppeteer-core';
import { PAGES, HOME, NAMES, TITLE } from '../../js/site/words.js';
const U = process.env.URL || 'http://127.0.0.1:8000/', LIVE = !/127\.0\.0\.1|localhost/.test(U), SLUGS = Object.keys(PAGES), w = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1536, height: 730 }, PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
let failed = 0; const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'] });
setTimeout(() => { console.log('✗ gave up'); process.exit(1); }, 170000);

async function open(path = 'index.html', { view = DESK, js = true, reduced = false, before, ready = true, block, quiet = false } = {}) {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.bad = []; p.asked = [];
  p.on('pageerror', (e) => { if (!quiet) p.bad.push(String(e.stack || e).slice(0, 200)); }); p.on('response', (r) => { if (r.status() > 399) p.bad.push(`${r.status()} ${r.url()}`); }); p.on('request', (r) => p.asked.push(r.url()));
  await p.setJavaScriptEnabled(js); await p.setViewport(view); if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); if (before) await p.evaluateOnNewDocument(before);
  if (block) { await p.setRequestInterception(true); p.on('request', (r) => { if (!block.test(r.url())) r.continue(); }); } // blocked: it simply never answers
  p.ready = () => p.waitForFunction(() => document.documentElement.classList.contains('ready'), { timeout: 40000 }); await p.goto(U + path, { waitUntil: 'domcontentloaded' }); if (ready) await p.ready();
  // resting: the page asked for is the one in front, and nothing is on its way
  // (the page's title changes last, once the camera has come to rest)
  p.rest = (key) => p.waitForFunction((key, title) => { const f = document.querySelectorAll('.world:not(.aside)'); return !/\bgoing\b/.test(document.documentElement.className) && f.length === 1 && f[0].dataset.key === key && document.title === title; }, { timeout: 15000 }, key, TITLE[key]).then(() => w(300), () => {});
  p.state = () => p.evaluate(() => { const f = document.querySelector('.world:not(.aside)'), y = scrollY + innerHeight / 2; let at = ''; for (const s of f.querySelectorAll('main>section')) if (s.offsetTop <= y) at = s.id; return { page: f.dataset.key, at, title: document.title, path: location.pathname.split('/').pop().replace(/\.html$/, '') || 'index', same: window.__same, over: document.documentElement.scrollWidth - innerWidth }; });
  p.to = (id, ms = 900) => p.evaluate((id) => { const s = document.querySelector(`.world:not(.aside) [id="${id}"]`), v = innerHeight; scrollTo({ top: s.offsetTop + Math.max(0, Math.min(v * 0.25, (s.offsetHeight - v) / 2)), behavior: 'instant' }); }, id).then(() => w(ms));
  p.press = (q) => p.evaluate((q) => { const e = document.querySelector(`.world:not(.aside) ${q}`); e.click(); }, q); p.done = async () => { const bad = p.bad; await ctx.close(); return bad; }; return p;
}

const tests = {
  async 'changing pages'(ok) {
    const p = await open(); await p.evaluate(() => { window.__same = 1; });
    const step = async (name, act, page, at) => { await act(); await p.rest(page); const r = await p.state(); ok(name, r.page === page && (!at || r.at === at) && r.same && r.over <= 0 && r.title === TITLE[page] && r.path === (page === 'home' ? 'index' : page), JSON.stringify(r)); }, js = (f) => () => p.evaluate(f), see = (id) => () => p.press(`#${id} [data-event="case_open"]`);
    await p.to('meant'); await step('home to MEANT', see('meant'), 'meant'); await step('back', js(() => history.back()), 'home', 'meant'); await step('forward', js(() => history.forward()), 'meant');
    await step('Back goes to the same project', () => p.click('.back'), 'home', 'meant'); ok('no Back at home', !await p.$eval('.back', (e) => e.offsetWidth));
    await p.to('boss'); await step('home to Boss Breaker', see('boss'), 'boss-breaker'); await p.evaluate(() => scrollTo(0, 1e6)); await w(1200); await step('next project', () => p.press('a.nx'), PAGES['boss-breaker'].stops.find((s) => s.next).next);
    const end = () => p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })).then(() => w(1300)), roll = async (n, d) => { for (let i = 0; i < n; i++) { await p.mouse.wheel({ deltaY: d }); await w(16); } }, after = async () => PAGES[(await p.state()).page].stops.find((s) => s.next).next;
    await p.mouse.move(700, 400); await end(); let n = await after(); await step('scrolling on opens the next project, once', () => roll(8, 60), n); await end(); n = await after(); await step('so does the down arrow', () => p.keyboard.press('ArrowDown'), n);
    await step('Escape goes back', () => p.keyboard.press('Escape'), 'home', HOME.find((h) => h[4] === n)[0]);
    await step('Contact, from the top menu', js(() => { document.querySelector('header a[href$="#contact"]').click(); return new Promise((r) => setTimeout(r, 1800)); }), 'home', 'contact'); await p.to('awards'); await step('an award to its project', () => p.press('.aw li a'), 'signalbridge'); await step('project to About', js(() => document.querySelector('header a[href$="about.html"]').click()), 'about'); await step('Mruthulan leads home', () => p.click('header .me'), 'home', 'top');
    ok('no errors', !p.bad.length, p.bad.join()); await p.done();
  },
  async 'opening an address'(ok) {
    const want = [['index.html#awards', 'awards'], ['index.html#contact', 'contact'], ['index.html#work-mt', 'meant'], ['index.html#experience', 'cue'], ['index.html#wins', 'awards'], ['meant.html#press', 'press'], ['meant.html#credits', 'meant-4']];
    for (const l of [want.slice(0, 4), want.slice(4)]) await Promise.all(l.map(async ([path, at]) => { const p = await open(path); await w(400); const r = await p.state(); ok(path, r.at === at && !p.bad.length, JSON.stringify(r) + p.bad); await p.done(); }));
    const p = await open('better-call-bhai.html'); await p.click('.back'); await p.rest('home'); let r = await p.state(); ok('straight to a project, then home', r.at === 'bhai', JSON.stringify(r)); await p.reload(); await p.ready(); r = await p.state(); ok('reload stays there', r.at === 'bhai', JSON.stringify(r)); await p.done();
  },
  async 'every button'(ok) {
    for (const l of [['home', ...SLUGS.slice(0, 3)], SLUGS.slice(3)]) await Promise.all(l.map(async (key) => { const p = await open(key === 'home' ? 'index.html' : `${key}.html`), ids = await p.$$eval('.world:not(.aside) main>section', (a) => a.map((s) => s.id)); let n = 0;
      for (const id of ids) { const k = await p.$$eval(`.world:not(.aside) [id="${id}"] button`, (a) => a.length); if (!k) continue; await p.to(id, 700); for (let i = 0; i < k; i++) { await p.evaluate((id, i) => document.querySelectorAll(`.world:not(.aside) [id="${id}"] button`)[i].click(), id, i); await w(260); n++; } }
      if (!LIVE) { const late = await p.evaluate(() => window.__d.T.LATE); ok(`${key}: every picture was ready made (design/bake.mjs)`, !late.length, late.join()); } const r = await p.state(); ok(`${key}: ${n} buttons`, r.page === key && !p.bad.length, JSON.stringify(r) + p.bad.join()); await p.done(); }));
  },
  async 'the first screen'(ok) { // who, what for, and a way on, for somebody in a hurry
    const p = await open(); ok('the goal and the résumé', await p.evaluate(() => { const h = document.querySelector('.hero'); return /internship/.test(h.textContent) && /Resume\.pdf/.test(h.querySelector('.two').href); })); await p.press('.hero .act a'); await w(1800); ok('See my work', (await p.state()).at === 'cue'); await p.done();
  },
  async 'the words come first'(ok) { for (const path of ['index.html', 'meant.html']) { const p = await open(path, { ready: false, block: /site\/app\.js/ }); await w(1500); ok(`${path}: words without the 3D`, await p.evaluate(() => { const e = document.querySelector('.world .lead p'), r = e.getBoundingClientRect(); return document.documentElement.classList.contains('on') && getComputedStyle(e.closest('.world')).opacity > 0.9 && r.top > 0 && r.bottom < innerHeight; })); await w(1600); ok(`${path}: and the name`, await p.evaluate(() => getComputedStyle(document.querySelector('.world h1')).opacity > 0.9)); await p.mouse.move(700, 300); await p.mouse.wheel({ deltaY: 500 }); await w(300); ok(`${path}: it scrolls already`, await p.evaluate(() => scrollY) > 300); await p.done(); } },
  async 'the recordings'(ok) {
    const p = await open('better-call-bhai.html'), film = () => p.evaluate(() => document.querySelector('dialog[open] video')?.currentTime ?? -1); ok('nothing is loaded before', !p.asked.some((u) => /\.mp4/.test(u))); await p.press('[data-film]'); await w(1500); ok('it plays', await film() > 0.3, await film());
    const y = await p.evaluate(() => scrollY); await p.keyboard.press('ArrowDown'); await p.mouse.move(700, 300); await p.mouse.wheel({ deltaY: 400 }); await w(500); ok('the page behind stays put', await p.evaluate(() => scrollY) === y); await p.keyboard.press('Escape'); await w(500); ok('Escape closes only the recording', await film() === -1 && (await p.state()).page === 'better-call-bhai'); await p.done();
  },
  async 'a phone'(ok) {
    const p = await open('index.html', { view: PHONE }), T = p.touchscreen, swipe = async (y0, y1) => { await T.touchStart(200, y0); for (let i = 1; i <= 10; i++) { await T.touchMove(200, y0 + ((y1 - y0) * i) / 10); await w(16); } await T.touchEnd(); };
    await swipe(640, 180); await w(1200); ok('swiping up moves on', await p.evaluate(() => scrollY) > 200); await p.to('meant'); await p.press('#meant [data-event="case_open"]'); await p.rest('meant'); await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })); await w(1500); await swipe(640, 300); const n = PAGES.meant.stops.find((s) => s.next).next; await p.rest(n); ok('swiping on opens the next project', (await p.state()).page === n);
    const small = await p.evaluate(() => [...document.querySelectorAll('header a,.world:not(.aside) :is(a,button)')].filter((e) => e.offsetWidth && !e.closest('p:not(.foot)')).map((e) => [e.textContent.trim(), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 40)); ok('everything to tap is big enough', !small.length, JSON.stringify(small)); ok('no errors', !p.bad.length, p.bad.join()); await p.done();
  },
  async 'everything fits'(ok) {
    const sizes = [[390, 844], [360, 640], [1280, 640], [1920, 950], [820, 1180]]; for (const l of [sizes.slice(0, 3), sizes.slice(3)]) await Promise.all(l.map(async ([width, height]) => { const small = width < 800, out = []; const c = await b.createBrowserContext(), p = await c.newPage(); await p.setViewport({ width, height, isMobile: small, hasTouch: small });
      await p.setRequestInterception(true); p.on('request', (r) => (/site\/(app|start)\.js/.test(r.url()) ? r.abort() : r.continue())); // only the words: the 3D has its own test (hits.mjs)
      for (const key of ['home', ...SLUGS]) { await p.goto(U + (key === 'home' ? 'index.html' : `${key}.html`), { waitUntil: 'load' }); await p.waitForFunction(() => document.documentElement.classList.contains('on')); out.push(...await p.evaluate(async () => { const bad = [], cap = document.querySelector('header').getBoundingClientRect(); if (document.documentElement.scrollWidth > innerWidth) bad.push('too wide');
        for (const s of document.querySelectorAll('.world main>section')) { const v = innerHeight; scrollTo({ top: s.offsetTop + Math.max(0, Math.min(v * 0.25, (s.offsetHeight - v) / 2)), behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(r)); for (const e of s.querySelectorAll('h2,p,a,button,li,blockquote')) { if (!e.offsetWidth || e.classList.contains('say') || getComputedStyle(e).visibility === 'hidden' || e.closest('.sr')) continue; const r = e.getBoundingClientRect(); if (r.width < 3) continue; if (r.top < cap.bottom - 24 || r.bottom > v + 1 || r.left < -1 || r.right > innerWidth + 1) bad.push(`${s.id}: ${e.textContent.slice(0, 24)} ${Math.round(r.top)}-${Math.round(r.bottom)} of ${v}`); } } return bad; })); }
      ok(`${width} x ${height}`, !out.length, out.slice(0, 12).join(' | ')); await c.close(); }));
  },
  async 'without the 3D'(ok) {
    const words = (p) => p.evaluate(() => { const l = [...document.querySelectorAll('.world main>section')], seen = l.filter((s) => { const e = s.querySelector('h1,h2:not(.sr),blockquote,p,.nx'), c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.visibility === 'visible' && getComputedStyle(s.closest('.world')).opacity > 0.9 && r.width > 10 && getComputedStyle(s.querySelector('.in')).position === 'static'; }); return document.documentElement.classList.contains('plain') && seen.length === l.length && document.documentElement.scrollHeight > innerHeight * 2; });
    let p = await open('index.html', { js: false, ready: false }); ok('no JavaScript', await words(p)); ok('with the pictures', await p.$$eval('.flat', (a) => a.every((i) => i.offsetWidth > 100))); await p.done();
    p = await open('meant.html', { quiet: true, ready: false, before: () => { HTMLCanvasElement.prototype.getContext = () => null; } }); await w(2500); ok('no graphics chip', await words(p)); await p.mouse.move(600, 300); await p.mouse.wheel({ deltaY: 600 }); await w(400); ok('and it scrolls', await p.evaluate(() => scrollY) > 300); await p.done();
    p = await open('about.html', { ready: false, before: () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true } }); } }); await w(2500); ok('data saver', await words(p) && !p.asked.some((u) => /studio\/|three\.module/.test(u) && !/modulepreload/.test(u) && /baked|light-|letters/.test(u)), p.asked.filter((u) => /studio/.test(u)).join()); await p.done();
    p = await open('signalbridge.html?plain', { ready: false, view: PHONE }); await w(500); ok('asked for with ?plain, on a phone', await words(p) && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.done();
  },
  async 'less motion'(ok) { const p = await open('index.html', { reduced: true }); await p.to('bhai', 300); await p.press('#bhai [data-event="case_open"]'); await w(900); ok('goes straight to the page', (await p.state()).page === 'better-call-bhai' && !p.bad.length, p.bad.join()); await p.done(); },
  async 'a stuck download'(ok) { const f = (JSON.parse((await (await fetch(U + 'index.html')).text()).match(/for\(const f of (\[.*?\])\)/)[1]))[4], p = await open('index.html', { ready: false, block: new RegExp(f) }); await w(9000); await p.mouse.move(700, 300); for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: 300 }); await w(300); } const r = await p.state(); ok('a picture that never comes does not stop the page', r.at !== 'top' && await p.evaluate(() => document.documentElement.classList.contains('on')), JSON.stringify(r)); await p.done(); },
  async 'analytics'(ok) {
    const p = await open(), google = () => p.asked.some((u) => /googletagmanager|google-analytics/.test(u)); await p.to('cue'); ok('asks, and has loaded nothing yet', Boolean(await p.$('.analytics-banner')) && !google()); if (!LIVE) { await p.click('.analytics-deny'); await w(300); ok('No means no', !google() && !await p.$('.analytics-banner')); } await p.done();
  },
  async 'plain pages'(ok) { for (const [path, h] of [['privacy.html', 'A simple choice'], ['404.html', 'This page went missing']]) { const p = await open(path, { ready: false }); await w(500); ok(path, (await p.$eval('h1', (e) => e.textContent)).replace(/\s+/g, ' ').startsWith(h) && !p.bad.length, p.bad.join()); await p.click('header .me, header .back'); await p.ready(); ok(`${path} leads home`, (await p.state()).page === 'home'); await p.done(); } },
};
const todo = Object.entries(tests).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY)), t0 = Date.now();
// two scenarios at a time
await Promise.all([0, 1].map(async () => { while (todo.length) { const [name, run] = todo.shift(), lines = [], ok = (n, v, x = '') => { if (!v) failed++; lines.push(`  ${v ? '✓' : '✗'} ${n}${v ? '' : `   ${x}`}`); }; try { await run(ok); } catch (e) { ok('finished', false, String(e.stack || e).slice(0, 400)); } console.log(`${name}\n${lines.join('\n')}`); } }));
await b.close(); console.log(`${failed ? `✗ ${failed} failed` : '✓ all passed'} in ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(failed ? 1 : 0);
