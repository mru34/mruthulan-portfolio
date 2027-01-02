// Draws favicon.ico (older browsers) and assets/apple-touch-icon.png (phone home screens) from assets/favicon.svg.
// After changing the svg: node design/icons.mjs, then python design/build_site.py
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const svg = readFileSync('assets/favicon.svg', 'utf8');
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);   // these two cannot switch: the black one, with its white edge
const png = async (art, size) => {
  await p.setViewport({ width: size, height: size });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
  return Buffer.from(await p.screenshot({ omitBackground: true }));
};
// phones paint a see-through icon black, so theirs gets a white square and some room around the letter
writeFileSync('assets/apple-touch-icon.png', await png(svg.replace('viewBox="0 0 64 64"', 'viewBox="-24 -22 112 112" style="background:#fff"'), 180));
const sizes = [16, 32, 48], pics = [];
for (const s of sizes) pics.push(await png(svg, s));
await b.close();
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((s, i) => {
  const o = 6 + 16 * i; head[o] = head[o + 1] = s;
  head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pics[i].length, o + 8); head.writeUInt32LE(at, o + 12);
  at += pics[i].length;
});
writeFileSync('favicon.ico', Buffer.concat([head, ...pics]));
