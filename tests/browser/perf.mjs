// Times every frame while the site is used: a wheel turned a notch at a time down the homepage and About, then page changes.
// Run it with nothing else going on. Slow means over 25 ms.   npm run perf        PHONE=1 npm run perf
import puppeteer from 'puppeteer-core';
const w = (ms) => new Promise((r) => setTimeout(r, ms)), U = process.env.URL || 'http://127.0.0.1:8000/';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport(process.env.PHONE ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { width: 1536, height: 730, deviceScaleFactor: 1.25 });
await p.goto(U); const held = await p.evaluate(async () => { while (!window.__ready) await new Promise((r) => setTimeout(r, 20)); await __ready; return Math.round(performance.now()); });
console.log(`ready after ${held} ms`);
await p.evaluate(() => { window.__f = []; let l = 0; (function t(n) { if (l) __f.push([n - l, __m.p]); l = n; requestAnimationFrame(t); })(0); });
async function time(name, act) {
  await p.evaluate(() => { __f.length = 0; }); await act(); await w(1500);
  const f = await p.evaluate(() => __f), s = f.map((x) => x[0]).sort((a, z) => a - z), slow = f.filter((x) => x[0] > 25);
  console.log(name.padEnd(30), `${String(f.length).padStart(4)} frames, usually ${s[s.length >> 1].toFixed(1)} ms, slow: ${slow.map((x) => `${Math.round(x[0])} at ${x[1].toFixed(2)}`).join(', ') || 'none'}`);
}
const wheel = (n) => async () => { await p.mouse.move(p.viewport().width * 0.6, 400); for (let i = 0; i < n; i++) { await p.mouse.wheel({ deltaY: 100 }); await w(150); } };
const at = (i) => p.evaluate((i) => scrollTo(0, i * __m.vh * __m.STEP), i).then(() => w(1300)), press = (s) => () => p.evaluate((s) => document.querySelector(s).click(), s);
await time('wheel down the homepage', wheel(50)); await at(3);
await time('home to MEANT', press('.say.now a.go')); await time('back', () => p.evaluate(() => history.back()));
await time('to About', press('.bar a[href$="about.html"]')); await time('wheel down About', wheel(24)); await at(3);
await time('About to Better Call Bhai', press('.say.now a.go')); await time('all work', press('[data-work]')); await time('to Contact', press('.bar a[href$="#contact"]'));
await b.close();
