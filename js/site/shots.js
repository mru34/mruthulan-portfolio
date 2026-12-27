// The pictures: large enough to read, and never cut through a face or a sentence.
import { canvas, cover, card, img } from './core.js';
import { letter, cloth, mat } from './real.js';
const deck = (p) => (p + 3) % 5; // the first deck sits on the middle panel
const fill = (bg, u, top = 0, s = 1) => async () => { const i = await img(u); return canvas((x) => { x.fillStyle = bg; x.fillRect(0, 0, 1600, 1000); const w = 1600 * s, h = (w * i.height) / i.width; x.imageSmoothingQuality = 'high'; x.drawImage(i, (1600 - w) / 2, -top, w, h); }); };
export const phones = (...l) => async () => { const a = await Promise.all(l.map((n) => img(`3d/bb-phone-${n}.webp`))); return canvas((x) => { x.fillStyle = '#eadcc0'; x.fillRect(0, 0, 2000, 1000); a.forEach((i, k) => card(x, i, 120 + k * 480, 70, 400, 866, 46)); }, 2000, 1000); };
export const PICS = {
  cue: [async () => { const a = await Promise.all([0, 1, 2, 3, 4].map((i) => img(`site/cue60-${i}.webp`))); return canvas((x) => { x.imageSmoothingQuality = 'high'; for (let p = 0; p < 5; p++) cover(x, a[deck(p)], p * 1024, 0, 1024, 640); }, 5120, 640); }],
  signalbridge: [letter, letter],
  meant: [async () => { const i = await img('3d/mt-words.webp'), k = i.width / 1000; return canvas((x) => { x.imageSmoothingQuality = 'high'; for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { const X = c * 256, Y = r * 213.34, sx = (3 + 125.1 * c) * k, sy = (3 + 104.5 * r) * k; x.drawImage(i, sx + 12 * k, sy + 3 * k, 3 * k, 3 * k, X, Y, 257, 214); x.drawImage(i, sx + 9 * k, sy + 5 * k, 100 * k, 87 * k, X + 19, Y + 11, 218, 191); } }, 2048, 1280); }, fill('#f6f2e8', 'media/meant-shot-1.webp'), fill('#f6f2e8', 'media/meant-shot-3.webp')],
  bhai: [cloth],
  knowcad: [async () => canvas((x) => { let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { const X = c * 256, Y = r * 340; x.fillStyle = '#6a57d6'; x.fillRect(X, Y, 256, 340); x.fillStyle = '#f7f5ff'; x.fillRect(X + 4, Y + 4, 248, 332); x.fillStyle = '#8f83d8'; x.fillRect(X + 26, Y + 26, 70 + rnd() * 60, 9); x.fillStyle = '#c3bce0'; for (let y = 58; y < 305; y += 17) if (rnd() > 0.14) x.fillRect(X + 26, Y + y, 90 + rnd() * 114, 6); } }, 2048, 2040)],
  boss: [mat],
  awards: [async () => { const a = await Promise.all(['3d/aw-win-signalbridge-award.webp', 'media/win-knowcad-team.webp', 'media/win-meant-handover.webp'].map(img)); return canvas((x) => { x.imageSmoothingQuality = 'high'; a.forEach((i, k) => cover(x, i, k * 1360, 0, 1360, 1020, 0.3)); }, 4080, 1020); }] };
