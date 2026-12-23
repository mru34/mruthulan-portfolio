// Bakes the screenshots on the project pages into their frames: round corners, the device's edge and a thin light line, as one picture
// with clear corners (assets/site/f-*.webp). Rounded live by CSS, the first one held a new visitor's browser for 0.3 to 0.8 s.
// Run: node design/frames.mjs <folder>, then save each PNG as a .webp
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const out = process.argv[2], px = 760, KIND = {
  tablet: ['border:14px solid #17191d;border-radius:28px', px, ['media/meant-shot-1', 'media/meant-shot-2', 'media/meant-shot-3']],
  phones: ['border:7px solid #1b1b1d;border-radius:34px', 306, ['3d/bb-phone-1', '3d/bb-phone-3', '3d/bb-phone-4']],
  plain: ['border-radius:16px', px, ['site/s-bx-dash', 'site/s-bx-raid', 'site/s-bx-tasks', 'site/s-sb-brief', 'site/s-sb-chat', 'site/s-sb-note']] };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), p = await b.newPage();
await p.setViewport({ width: 1000, height: 1000, deviceScaleFactor: 2 });
for (const [css, w, files] of Object.values(KIND)) for (const f of files) {
  const wide = f.endsWith('s-sb-chat') ? 340 : w, src = `data:image/webp;base64,${fs.readFileSync(`assets/${f}.webp`).toString('base64')}`;
  await p.setContent(`<style>body{margin:0;background:transparent}i{display:inline-block;padding:1px}img{display:block;box-sizing:border-box;width:${wide}px;box-shadow:0 0 0 1px rgba(255,255,255,.14);${css}}</style><i><img src="${src}"></i>`);
  await p.$eval('img', (e) => e.decode()); await (await p.$('i')).screenshot({ path: `${out}/f-${f.split('/').pop()}.png`, omitBackground: true });
}
await b.close();
