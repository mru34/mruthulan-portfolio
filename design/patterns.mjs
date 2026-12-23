// Bakes the faint pattern behind each project into a picture (assets/site/bg-*.webp). Drawn live from CSS
// gradients and masks, each one froze a new visitor's browser for up to half a second the first time it came on screen.
// Run: node design/patterns.mjs <folder>, then save each PNG as a .webp
import puppeteer from 'puppeteer-core';
const out = process.argv[2], M = 'radial-gradient(60% 75% at 70% 46%,#000,transparent)';
const TILE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='84'%3E%3Crect x='6' y='6' width='84' height='72' rx='14'/%3E%3C/svg%3E")`;
const K = {
  signalbridge: 'background:repeating-radial-gradient(circle at 70% 46%,transparent 0 58px,rgba(190,255,246,.17) 58px 60px)',
  meant: `background:linear-gradient(rgba(255,255,255,.1) 0 0) 0 0/96px 84px;mask:${TILE},${M};mask-composite:intersect`,
  bhai: 'background:repeating-linear-gradient(-52deg,rgba(255,230,160,.12) 0 46px,transparent 46px 92px,rgba(0,0,0,.2) 92px 138px)',
  knowcad: 'background:repeating-linear-gradient(transparent 0 38px,rgba(220,212,255,.16) 38px 40px)',
  boss: 'background:conic-gradient(rgba(255,225,205,.11) 25%,transparent 0 50%,rgba(255,225,205,.11) 0 75%,transparent 0) 0 0/72px 72px' };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), p = await b.newPage();
await p.setViewport({ width: 1920, height: 1000 });
for (const [k, css] of Object.entries(K)) { await p.setContent(`<style>body{margin:0;background:transparent}i{display:block;width:1920px;height:1000px;mask:${M};${css}}</style><i></i>`); await p.screenshot({ path: `${out}/bg-${k}.png`, omitBackground: true }); }
await b.close();
