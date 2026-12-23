// A phone whose address bar slides away as you scroll down and comes back as you scroll up, and a thumb that swipes. Chrome's own
// phone mode has no such bar, so 100svh (the height with the bar showing) is written into the CSS as a number and the window is
// made taller and shorter the way the bar would.
//   node tests/browser/phone.mjs           PAGE=meant.html PHONE=iphone SHOTS=folder BASE=http://127.0.0.1:8000
// It fails if a swipe down ever ends further up, if a swipe goes nowhere, or if anything but the stage shows at the bottom.
import puppeteer from 'puppeteer-core';
const PHONES = { iphone: [393, 659, 745, 3], pixel: [412, 732, 788, 2.6], small: [360, 560, 616, 2] };   // width, height with the bar, height without it
const BASE = process.env.BASE || 'http://127.0.0.1:8000', PAGES = (process.env.PAGE || 'index.html,meant.html').split(','), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const EDGE = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let failed = 0;

async function visit(b, phone, page) {
  const [w, low, high, dpr] = PHONES[phone], p = await b.newPage(), cdp = await p.createCDPSession(); let bar = true, told = [];
  const say = (ok, t) => { if (!ok) { failed++; told.push(t); } };
  const size = (h) => cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await size(low);
  await p.setRequestInterception(true);
  p.on('request', async (r) => { if (!/\.css(\?|$)|\.html|\/$/.test(r.url()) || !r.url().startsWith(BASE)) return r.continue(); const a = await fetch(r.url()); r.respond({ status: a.status, contentType: a.headers.get('content-type'), body: (await a.text()).replace(/([\d.]+)(s?)vh\b/g, (_, n, s) => `${(n * (s ? low : high)) / 100}px`) }); });
  p.on('pageerror', (e) => say(false, `error: ${e.message}`));
  await p.goto(`${BASE}/${page}`, { waitUntil: 'domcontentloaded' });
  // EARLY=1: a phone a quarter as fast, and a thumb that does not wait for the page to load. It may have to wait, but never goes back
  if (process.env.EARLY) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.waitForFunction((early) => (early ? window.__m : window.__whole), { timeout: 15000 }, process.env.EARLY || '').catch(() => say(false, 'never finished loading'));
  if (!(await p.evaluate(() => Boolean(window.__m)))) { failed++; console.log(`✗ ${phone} ${page}: did not start. ${told.join('; ')}`); await p.close(); return; }
  const setBar = async (on) => { if (bar === on) return; bar = on; await size(on ? low : high); };
  const state = () => p.evaluate(() => ({ p: +__m.p.toFixed(2), y: Math.round(scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight), page: location.pathname.split('/').pop() || 'index.html', gap: Math.round(innerHeight - Math.max(...['.amb', '#three', '.shade'].map((s) => document.querySelector(s).getBoundingClientRect().bottom), 0)), squash: +(((c) => (c.width / c.height) / (c.offsetWidth / c.offsetHeight))(document.querySelector('#three'))).toFixed(3), wide: document.documentElement.scrollWidth - innerWidth }));
  // dy: how far the thumb goes (up the screen is positive: the page scrolls down). back: the wobble as it lifts
  const swipe = async (dy, { ms = 130, back = 0 } = {}) => {
    const x = w * 0.55, y0 = dy > 0 ? low * 0.72 : low * 0.32, n = Math.max(4, Math.round(ms / 16)), at = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await at('touchStart', y0); for (let i = 1; i <= n; i++) { await at('touchMove', y0 - (dy * i) / n); await wait(12); if (i === Math.ceil(n / 2)) await setBar(dy < 0); }
    if (back) { for (let i = 1; i <= 3; i++) { await at('touchMove', y0 - dy + (back * i) / 3); await wait(30); } }
    await at('touchEnd');
  };
  const steps = [];
  if (process.env.EARLY) {
    let best = 0; for (let i = 0; i < 9; i++) { await swipe(220); for (let t = 0; t < 8; t++) { await wait(110); const s = await state(); if (s.page !== page) break; if (s.p < best - 0.6) say(false, `went back from ${best} to ${s.p}`); best = Math.max(best, s.p); } steps.push(best); }
    await wait(5000); const e = await state(); say(e.page !== page || (e.p >= best - 0.05 && Math.abs(e.p - Math.round(e.p)) < 0.03), `came to rest at ${e.p} after ${best}`);
    console.log(`${told.length ? '✗' : '✓'} ${phone} ${page}, swiping while it loads: ${steps.join(' ')}, rests at ${e.p}`); for (const t of new Set(told)) console.log(`    ${t}`); await p.close(); return;
  }
  for (const [name, dy, o] of [['flick', 220, {}], ['short flick', 90, {}], ['slow drag', 260, { ms: 600 }], ['drag, thumb wobbles back', 240, { ms: 400, back: 14 }], ['short drag, wobble', 120, { ms: 250, back: 10 }], ...Array.from({ length: 8 }, () => ['flick', 220, {}])]) {
    const a = await state(); await swipe(dy, o); let top = a.p; for (let t = 0; t < 12; t++) { await wait(100); top = Math.max(top, (await state()).p); }
    const c = await state(); if (c.page !== a.page) { steps.push(`-> ${c.page}`); break; }
    steps.push(`${name}: ${a.p}>${c.p}`); say(c.p > a.p + 0.5 || a.y >= a.max - 1, `${name} from ${a.p} got to ${top}, ended at ${c.p}`);
    say(c.gap <= 0, `a ${c.gap}px strip below the stage`); say(Math.abs(c.squash - 1) < 0.01, `the 3D is stretched ${c.squash}`); say(c.wide <= 0, `${c.wide}px too wide`);
    if (process.env.SHOTS && (steps.length === 1 || steps.length === 6)) await p.screenshot({ path: `${process.env.SHOTS}/${phone}-${page.split('.')[0]}-${steps.length}.png` });
    if (a.y >= a.max - 1 && c.p === a.p) { steps.push(`end, at ${a.p} of ${await p.evaluate(() => __m.open)}`); break; }
  }
  if ((await state()).page === page) for (const [name, dy, o] of [['up', -220, {}], ['up, wobble', -200, { ms: 300, back: -12 }]]) { const a = await state(); await swipe(dy, o); await wait(1300); const c = await state(); steps.push(`${name}: ${a.p}>${c.p}`); say(c.p < a.p - 0.5, `${name} from ${a.p} ended at ${c.p}`); say(c.gap <= 0, `a ${c.gap}px strip below the stage`); }
  const e = await state(); say(Math.abs(e.p - Math.round(e.p)) < 0.03 || e.page !== page, `rests between two stops, at ${e.p}`);
  console.log(`${told.length ? '✗' : '✓'} ${phone} ${page}: ${steps.join(', ')}`); for (const t of new Set(told)) console.log(`    ${t}`);
  await p.close();
}
await Promise.all((process.env.PHONE || Object.keys(PHONES).join()).split(',').map(async (phone) => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'], defaultViewport: null });
  try { for (const page of PAGES) await visit(b, phone, page); } finally { await b.close(); }
}));
process.exit(failed ? 1 : 0);
