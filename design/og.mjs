// The picture that shows when a page is shared (LinkedIn, WhatsApp…): each page's own first screen, 1200 x 630.
//   node design/og.mjs      then python design/build_site.py      (needs Chrome and a server on :8000)
import puppeteer from 'puppeteer-core'; import { P } from '../js/site/data.js';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 630 });
for (const [name, path] of [['home', 'index.html'], ['about', 'about.html'], ...P.map((q) => [q.slug, `${q.slug}.html`])]) {
  await p.goto(`http://127.0.0.1:8000/${path}`); await p.evaluate(async () => { while (!window.__ready) await new Promise((r) => setTimeout(r, 20)); await __ready; });
  await p.addStyleTag({ content: '.back{display:none!important}.idx,.bar nav,.load,.hint,.row,.sm,.skip{visibility:hidden!important}' });
  await p.evaluate(() => { const v = document.querySelector('#film'); v.pause(); v.currentTime = 1.5; }); await new Promise((r) => setTimeout(r, 1500));
  await p.screenshot({ path: `assets/og/${name}.jpg`, type: 'jpeg', quality: 88 });
}
await b.close();
