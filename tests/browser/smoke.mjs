// Uses the whole site in a real browser, the way a visitor would. About a minute.
//   python -m http.server 8000      (in another window, from the repo root)
//   npm run smoke                   ONLY=phone npm run smoke   (just the scenarios whose name contains "phone")
//   URL=https://mruthulan.com/ npm run smoke                   (the live site)
import puppeteer from 'puppeteer-core';
import { P } from '../../js/site/data.js';
const U = process.env.URL || 'http://127.0.0.1:8000/', LIVE = !/127\.0\.0\.1|localhost/.test(U);
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const DESK = { width: 1536, height: 730 }, PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
let failed = 0;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });

async function open(path = 'index.html', { view = DESK, js = true, reduced = false, before, ready = true, block, quiet = false } = {}) {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.bad = []; p.asked = [];
  p.on('pageerror', (e) => { if (!quiet) p.bad.push(String(e.stack || e).slice(0, 200)); });
  p.on('response', (r) => { if (r.status() > 399) p.bad.push(`${r.status()} ${r.url()}`); });
  p.on('request', (r) => p.asked.push(r.url()));
  await p.setJavaScriptEnabled(js); await p.setViewport(view);
  if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (before) await p.evaluateOnNewDocument(before);
  if (block) { await p.setRequestInterception(true); p.on('request', (r) => { if (!block.test(r.url())) r.continue(); }); }   // never answered
  await p.goto(U + path, { waitUntil: 'domcontentloaded' });
  if (ready) await Promise.race([p.evaluate(async () => { while (!window.__ready) await new Promise((r) => setTimeout(r, 20)); await __ready; }), w(25000).then(() => { throw new Error(`${path} never finished loading`); })]);
  p.at = (i, ms = 1300) => p.evaluate((i) => scrollTo(0, i * __m.vh * __m.STEP), i).then(() => w(ms));
  p.state = () => p.evaluate(() => ({ page: location.pathname.split('/').pop().replace(/\.html$/, '') || 'index', stop: __m.cur, title: document.title, same: window.__same, canvases: document.querySelectorAll('#three').length, ghosts: document.querySelectorAll('.ghost').length, over: document.documentElement.scrollWidth - innerWidth }));
  p.done = async () => { const bad = p.bad; await ctx.close(); return bad; };
  return p;
}

const tests = {
  async 'changing pages'(ok) {
    const p = await open(); await p.evaluate(() => { window.__same = 1; });
    const step = async (name, act, page, stop) => { await act(); await w(1700); const r = await p.state(); ok(name, r.page === page && r.stop === stop && r.same && r.canvases === 1 && !r.ghosts && r.over <= 0, JSON.stringify(r)); };
    const see = () => p.click('.say.now a.go'), js = (f) => () => p.evaluate(f), about = js(() => document.querySelector('.bar a[href$="about.html"]').click());
    await p.at(3); await step('home to MEANT', see, 'meant', 0);
    await step('back', js(() => history.back()), 'index', 3);
    await step('forward', js(() => history.forward()), 'meant', 0);
    await step('Back goes to the same project', () => p.click('.back'), 'index', 3); ok('no Back at home', await p.$eval('.back', (e) => e.hidden));
    await p.at(6); await step('home to Boss Breaker', see, 'boss-breaker', 0);
    await p.at(await p.evaluate(() => document.querySelectorAll('.say').length - 1)); await step('next project', () => p.click('.next a'), 'cue-slides', 0);
    const end = () => p.evaluate(() => scrollTo(0, 1e6)).then(() => w(2400)), roll = async (n, d) => { for (let i = 0; i < n; i++) { await p.mouse.wheel({ deltaY: d }); await w(16); } };
    await end(); await p.mouse.move(700, 400); await step('scrolling on opens the next project, once', () => roll(8, 60), 'signalbridge', 0);
    await end(); await step('so does the down arrow', () => p.keyboard.press('ArrowDown'), 'meant', 0); await step('Escape goes back', () => p.keyboard.press('Escape'), 'index', 3);
    await p.at(1); await step('home to Cue', see, 'cue-slides', 0);
    await p.at(7).catch(() => {}); await step('Contact, from a project', js(() => document.querySelector('.bar a[href$="#contact"]').click()), 'index', 10);
    await p.at(7); await step('an award to its project', see, 'signalbridge', 0);
    await step('project to About', about, 'about', 0);
    await p.at(3); await step('About to Better Call Bhai', see, 'better-call-bhai', 0);
    ok('no errors', !(await p.done()).length, p.bad.join());
  },
  async 'opening an address'(ok) {
    const want = [['index.html#awards', 7], ['index.html#contact', 10], ['index.html#knowcad', 5], ['index.html#work-mt', 3], ['index.html#experience', 1], ['meant.html#press', 7], ['meant.html#credits', 5], ['about.html', 0]];
    await Promise.all(want.slice(0, 4).map(go)); await Promise.all(want.slice(4).map(go));
    async function go([path, stop]) { const p = await open(path); await w(1500); const r = await p.state(), seen = await p.evaluate(() => { const el = document.querySelector('.say.now'); return getComputedStyle(el).opacity > 0.9 && __m.items[__m.cur]?.g.visible !== false; }); ok(path, r.stop === stop && seen, JSON.stringify({ ...r, seen })); await p.done(); }
    const p = await open('better-call-bhai.html'); await p.click('.back'); await w(3500); const r = await p.state();
    ok('straight to a project, then home', r.page === 'index' && r.stop === 4 && await p.evaluate(() => __m.items[4]?.g.visible), JSON.stringify(r));
    await p.reload(); await p.evaluate(async () => { while (!window.__ready) await new Promise((r) => setTimeout(r, 20)); await __ready; }); ok('reload stays there', (await p.state()).stop === 4); await p.done();
  },
  async 'project pages'(ok) {
    await Promise.all(P.slice(0, 3).map(one)); await Promise.all(P.slice(3).map(one));
    async function one({ id, slug, title }) {
      const p = await open(`${slug}.html`), n = await p.$$eval('.idx button', (a) => a.length); let tabs = true;
      const go = async (i) => { await p.evaluate((i) => document.querySelectorAll('.idx button')[i].click(), i); await w(1300); };
      for (let i = 0; i < n; i++) { await go(i); tabs = tabs && await p.evaluate((i) => document.querySelectorAll('.idx button')[i].hasAttribute('aria-current'), i); }
      ok(`${title}: every tab`, tabs);
      const pk = await p.$$('.pick button'); if (pk.length) { await go(2); await pk[1].click(); await w(300); ok(`${title}: screens switch`, await p.evaluate(() => document.querySelectorAll('.pics img')[1].classList.contains('on'))); }
      if (id === 'cue') { await p.at(1); const t = []; for (const k of [3, 1]) { await p.click(`[data-do="deck${k}"]`); await w(900); t.push(await p.evaluate(() => document.querySelector('#film').currentTime)); } ok('Cue: picks a deck', t[0] > 12.4 && t[0] < 14.5 && t[1] > 3.6 && t[1] < 5.5, t.join()); }
      if (id === 'signalbridge') { await p.at(2); await p.click('[data-do="2"]'); await w(200); ok('SignalBridge: shares the note', await p.evaluate(() => __m.items[0].to) === 2); }
      ok(`${title}: no errors`, !(await p.done()).length, p.bad.join());
    }
  },
  async 'loading'(ok) {   // the page can be scrolled long before everything is here, and the rest finishes by itself
    for (const path of ['index.html', 'meant.html', 'about.html']) {
      const p = await open(path, { ready: false }), t = await p.evaluate(async () => { while (!(window.__m?.open > 0)) await new Promise((r) => setTimeout(r, 20)); return Math.round(performance.now()); });
      const early = await p.evaluate(() => !window.__whole); await p.mouse.move(700, 300); await p.mouse.wheel({ deltaY: 300 }); await w(1500);
      ok(`${path} scrolls early`, early && t < 8000 && (await p.state()).stop >= 1, `${early} ${t}`);
      ok(`${path} finishes by itself`, await p.evaluate(() => Promise.race([__ready.then(() => window.__whole && __m.open === document.querySelectorAll('.say').length - 1), new Promise((r) => setTimeout(r, 11000, false))]))); await p.done(); }
  },
  async 'the opening'(ok) {   // the name falls into place, then the 3D board stands there instead; nothing else is on the first screen
    let p = await open('index.html', { ready: false }); ok('the letters start as flaps', await p.evaluate(() => document.querySelectorAll('.flaps s').length === 44));
    await p.waitForFunction(() => window.__m?.items[0] && !document.querySelector('.flaps'), { timeout: 15000 }); await w(300);
    ok('the 3D board takes over', await p.evaluate(() => __board() === 'MRUTHULAN / SENTHIL NATHAN' && __m.items[0].g.visible && !/opening|falling/.test(document.documentElement.className)));
    ok('and nothing else is there', await p.evaluate(() => __m.items.every((it, i) => !i || !it || !it.g.visible) && [...document.querySelectorAll('.amb>*')].slice(1).every((e) => getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).opacity < 0.01))); await p.done();
    p = await open('index.html', { ready: false }); await p.waitForFunction(() => window.__m?.open > 0, { timeout: 15000 }); await p.keyboard.press('ArrowDown'); await w(1500); ok('scrolling does not wait for it', (await p.state()).stop === 1 && !await p.$('.flaps')); await p.done();
    p = await open('index.html#awards', { ready: false }); await w(3000); ok('it is not played further down', !await p.$('.flaps') && await p.evaluate(() => !document.documentElement.classList.contains('opening'))); await p.done();
  },
  async 'the name board'(ok) {
    const p = await open(); await p.keyboard.type('HEY'); await w(900); ok('typing spells', (await p.evaluate(() => __board())).includes('HEY'));
    await w(4000); ok('it turns back into the name', (await p.evaluate(() => __board())).includes('MRUTHULAN')); await p.keyboard.press('ArrowDown'); await w(1200); ok('arrow keys move on', (await p.state()).stop === 1); await p.done();
  },
  async 'the first screen'(ok) {   // who, what for, and a way on, for somebody in a hurry
    let p = await open(); ok('the goal and the resume', await p.evaluate(() => /internship/.test(document.querySelector('.say.now').textContent) && /Resume\.pdf/.test(document.querySelector('.say.now a.alt').href)));
    await p.click('.say.now a.go'); await w(1600); ok('See my work', (await p.state()).stop === 1); await p.done();
    for (const width of [390, 360]) for (const path of ['index.html', 'signalbridge.html']) { p = await open(path, { view: { ...PHONE, width } }); const r = await p.evaluate(() => { const box = [...document.querySelectorAll('.bar .me,.bar .back,.bar nav>*')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()); return { cv: document.querySelector('.bar .cv').offsetWidth > 0, apart: box.every((b, i) => !i || b.left - box[i - 1].right >= 4), inside: box.at(-1).right <= innerWidth }; }); ok(`the menu on a ${width} phone, ${path}`, r.cv && r.apart && r.inside, JSON.stringify(r)); await p.done(); }
  },
  async 'extras'(ok) {   // secret words, five presses, sounds, and the recordings of the live apps
    const p = await open('index.html', { before: () => { window.__sounds = 0; for (const K of [AudioBufferSourceNode, OscillatorNode]) { const f = K.prototype.start; K.prototype.start = function (...a) { window.__sounds++; return f.apply(this, a); }; } } });
    const board = () => p.evaluate(() => __board()), wink = () => p.evaluate(() => document.querySelector('.wink')?.textContent || ''), heard = () => p.evaluate(() => __sounds);
    await p.keyboard.type('HIRE ME'); await w(2300); ok('HIRE ME gets an answer', (await board()).includes('GOOD IDEA'), await board()); await w(4700); ok('and the name comes back', (await board()).includes('MRUTHULAN'), await board());
    ok('silent until asked', await heard() === 0); await p.click('.snd'); await w(1000); const h = await heard(); ok('the speaker turns sounds on', h > 0 && await p.$eval('.snd', (e) => e.getAttribute('aria-pressed')) === 'true');
    for (let n = 1; n <= P.length; n++) { await p.at(n); const before = await p.evaluate((n) => __m.items[n].g.rotation.toArray().slice(0, 3).join(), n); for (let i = 0; i < 5; i++) { await p.click('.say.now [data-act]'); await w(60); } const t = await wink(); await w(400); const mid = await p.evaluate((n) => Boolean(__m.items[n].trick), n); await w(1500); ok(`${P[n - 1].title}: five presses`, t && mid && await p.evaluate((n) => !__m.items[n].trick, n), `${t} ${mid} ${before}`); }
    ok('presses are heard', await heard() > h); await p.at(7); for (let i = 0; i < 5; i++) await p.mouse.click(1000, 300); await w(100); ok('an award: confetti', Boolean(await p.$('.confetti i'))); await w(1900); ok('which goes away', !await p.$('.confetti'));
    await p.evaluate(() => __go('better-call-bhai.html')); await w(1700); await p.click('[data-film]'); await w(1500); const film = () => p.evaluate(() => { const v = document.querySelector('dialog[open] video'); return v ? v.currentTime : -1; }); ok('the recording plays', await film() > 0.3, await film());
    await p.keyboard.press('ArrowDown'); await w(400); ok('the arrow keys leave the page behind alone', (await p.evaluate(() => scrollY)) === 0); await p.mouse.wheel({ deltaY: 400 }); await w(600); ok('and so does the wheel', (await p.evaluate(() => scrollY)) === 0); await p.keyboard.press('Escape'); await w(1200); const s = await p.state(); ok('Escape closes only the recording', await film() === -1 && s.page === 'better-call-bhai', JSON.stringify(s));
    ok('no errors', !(await p.done()).length, p.bad.join());
  },
  async 'a phone'(ok) {
    const p = await open('index.html', { view: PHONE }), T = p.touchscreen, clip = { x: 0, y: 210, width: 390, height: 190 }, pic = () => p.screenshot({ encoding: 'base64', clip });
    const swipe = async (x0, y0, x1, y1, mid) => { await T.touchStart(x0, y0); for (let i = 1; i <= 10; i++) { await T.touchMove(x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await w(16); } await mid?.(); await T.touchEnd(); };
    await w(600); let a = await pic(); await swipe(60, 250, 340, 270, async () => ok('a swipe turns the letters', a !== await pic())); ok('and does not scroll', await p.evaluate(() => scrollY) === 0);
    await w(2200); const t = await (await p.$('.typeit')).boundingBox(); await T.tap(t.x + t.width / 2, t.y + t.height / 2); await w(200); await p.keyboard.type('hey'); await w(900); ok('tap, then type', (await p.evaluate(() => __board())).includes('HEY')); await w(4000);
    await swipe(200, 640, 200, 180); await w(1200); ok('swiping up moves on', (await p.state()).stop >= 1);
    await p.at(2); const y = () => p.evaluate(() => __m.items[2].g.rotation.y), y0 = await y(); let y1; await swipe(80, 330, 330, 330, async () => { await w(60); y1 = await y(); }); ok('a drag turns the 3D', Math.abs(y1 - y0) > 0.3);
    await p.evaluate(() => __go('meant.html')); await w(1500); await p.evaluate(() => scrollTo(0, 1e6)); await w(2400); await swipe(200, 640, 200, 300); await w(1700); const s = await p.state(); ok('swiping on opens the next project', s.page === 'better-call-bhai' && s.stop === 0, JSON.stringify(s)); 
    ok('no errors', !(await p.done()).length, p.bad.join());
  },
  async 'everything fits'(ok) {
    const sizes = [[390, 844], [375, 667], [1366, 650], [1920, 950]], pages = ['index.html', 'about.html', ...P.map((p) => `${p.slug}.html`)];
    await Promise.all(sizes.map(async ([width, height]) => { const small = width < 800, out = [];
      const p = await open(pages[0], { view: { width, height, isMobile: small, hasTouch: small } });
      for (const path of pages) { if (path !== pages[0]) { await p.evaluate((path) => __go(path), path); await w(300); }
        // each stop's words, where they rest: under the bar, above the bottom menu, inside the sides
        out.push(...await p.evaluate(() => { const bad = [], foot = document.querySelector('.idx'), end = getComputedStyle(foot).display === 'none' ? innerHeight : foot.getBoundingClientRect().top; [...document.querySelectorAll('.say')].filter((s) => !s.closest('[aria-hidden]')).forEach((s, i) => { __m.set(i); const r = [...s.querySelectorAll('h1,h2,p,a,button,li,blockquote,.nm')].filter((e) => e.offsetWidth > 2).map((e) => e.getBoundingClientRect()), top = Math.min(...r.map((x) => x.top)), bottom = Math.max(...r.map((x) => x.bottom)), side = Math.max(...r.map((x) => x.right)); if (top < 60 || bottom > end + 1 || side > innerWidth) bad.push(`${location.pathname.slice(1)} stop ${i}: ${Math.round(top)} to ${Math.round(bottom)} of ${Math.round(end)}, right ${Math.round(side)}`); }); return bad; })); }
      ok(`${width} x ${height}`, !out.length, out.join(' | ')); await p.done(); }));
  },
  async 'without the 3D'(ok) {
    const words = (p) => p.evaluate(() => [...document.querySelectorAll('.say')].filter((s) => { const c = getComputedStyle(s); return c.opacity > 0.9 && c.visibility === 'visible' && c.position === 'static' && s.offsetHeight > 20; }).length + '/' + document.querySelectorAll('.say').length + (document.documentElement.scrollHeight > 3000 ? '' : ' short'));
    const film = (p) => p.asked.some((u) => u.includes('.mp4'));
    let p = await open('index.html', { js: false, ready: false }); ok('no JavaScript', await words(p) === '11/11', await words(p)); await p.done();
    p = await open('meant.html', { quiet: true, ready: false, before: () => { HTMLCanvasElement.prototype.getContext = () => null; } }); await w(1500); ok('no WebGL', await words(p) === await p.evaluate(() => { const n = document.querySelectorAll('.say').length; return `${n}/${n}`; }), await words(p)); await p.mouse.wheel({ deltaY: 600 }); await w(400); ok('and it scrolls', await p.evaluate(() => scrollY) > 300); await p.done();
    p = await open('about.html', { ready: false, before: () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true } }); } }); await w(4000); ok('data saver', await words(p) === '5/5' && !film(p) && !p.asked.some((u) => /assets\/3d\/[a-z]+-/.test(u)), await words(p)); await p.done();
  },
  async 'less motion'(ok) { const p = await open('index.html', { reduced: true }); await p.at(4, 200); const r = await p.evaluate(() => __m.p); ok('goes straight to the stop', r === 4, r); await p.evaluate(() => __go('about.html')); await w(300); ok('and to the page', (await p.state()).page === 'about'); await p.done(); },
  async 'a stuck download'(ok) { const p = await open('index.html', { ready: false, block: /sb-phone-consent/ }); await w(6000); await p.mouse.move(700, 300); for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: 300 }); await w(1000); } ok('a picture that never comes does not stop the page', (await p.state()).stop >= 3, JSON.stringify(await p.state())); await p.done(); },
  async 'analytics'(ok) {
    const p = await open(), google = () => p.asked.some((u) => /googletagmanager|google-analytics/.test(u)); await p.at(1); ok('asks, and has loaded nothing yet', Boolean(await p.$('.analytics-banner')) && !google());
    if (!LIVE) { await p.click('.analytics-deny'); await w(300); ok('No means no', !google() && !await p.$('.analytics-banner')); } await p.done();
  },
  async 'plain pages'(ok) { for (const [path, h] of [['privacy.html', 'A simple choice'], ['404.html', 'This page went missing']]) { const p = await open(path, { ready: false }); await w(500); ok(path, (await p.$eval('h1', (e) => e.textContent)).startsWith(h) && !(p.bad.length), p.bad.join()); await p.click('.bar .me'); await w(1500); ok(`${path} leads home`, await p.evaluate(() => document.title === 'Mruthulan Senthil Nathan | Co-founder of Cue Slides')); await p.done(); } },
};
const todo = Object.entries(tests).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY)); const t0 = Date.now();
// two scenarios at a time
await Promise.all([0, 1].map(async () => { while (todo.length) { const [name, run] = todo.shift(), lines = [], ok = (n, v, x = '') => { if (!v) failed++; lines.push(`  ${v ? '✓' : '✗'} ${n}${v ? '' : `   ${x}`}`); }; try { await run(ok); } catch (e) { ok('finished', false, String(e.stack || e).slice(0, 400)); } console.log(`${name}\n${lines.join('\n')}`); } }));
await b.close(); console.log(`${failed ? `✗ ${failed} failed` : '✓ all passed'} in ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(failed ? 1 : 0);
