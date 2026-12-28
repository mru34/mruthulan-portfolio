// The picture that shows when a page is shared (LinkedIn, WhatsApp…): each page's own first screen, 1200 x 630.
//   node design/og.mjs      then python design/build_site.py      (needs Chrome and `python design/serve.py`)
import puppeteer from 'puppeteer-core'; import { PAGES } from '../js/site/words.js';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--use-angle=d3d11'] });
await Promise.all([['home', ...Object.keys(PAGES).slice(0, 3)], Object.keys(PAGES).slice(3)].map(async (l) => { const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 1200, height: 630 });
  for (const key of l) { await p.goto(`http://127.0.0.1:8000/${key === 'home' ? 'index' : key}.html`); await p.waitForFunction(() => document.documentElement.classList.contains('ready')); await p.addStyleTag({ content: '.back,.me,.dots,header nav,.act,.hint,.analytics-banner{display:none!important}' }); await new Promise((r) => setTimeout(r, 2200)); await p.screenshot({ path: `assets/og/${key}.jpg`, type: 'jpeg', quality: 88 }); } }));
await b.close();
