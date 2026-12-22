// Works out the studio light the 3D reflects (three.js's RoomEnvironment, prefiltered) once, here, and saves it as
// assets/3d/env.bin.gz. On a visitor's first visit this took their browser about 2.5 s; the file loads in a moment.
//   node design/bake_env.mjs        (only after changing three.js or the light; needs Chrome and a server on :8000)
import puppeteer from 'puppeteer-core'; import { gzipSync } from 'node:zlib'; import { writeFileSync } from 'node:fs';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage(); await p.goto('http://127.0.0.1:8000/privacy.html');
const size = +(process.argv[2] || 256);
const out = await p.evaluate(async (size) => {
  const s = document.createElement('script'); s.type = 'importmap'; s.textContent = '{"imports":{"three":"/js/vendor/three/three.module.min.js"}}'; document.head.append(s);
  const THREE = await import('three'), { RoomEnvironment } = await import('/js/vendor/three/addons/environments/RoomEnvironment.js');
  const r = new THREE.WebGLRenderer(), g = new THREE.PMREMGenerator(r), t = g.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size }), w = t.width, h = t.height;
  const half = new Uint16Array(w * h * 4); await r.readRenderTargetPixelsAsync(t, 0, 0, w, h, half);
  // three half floats become three bytes and a shared exponent (the Radiance .hdr way), one plane each, and each byte is kept
  // as its difference from the one before it, which packs much smaller. js/3d/stage.js reads it back
  const n = w * h, planes = new Uint8Array(n * 4); let max = 0;
  for (let i = 0; i < n; i++) {
    const c = [0, 1, 2].map((k) => Math.max(0, THREE.DataUtils.fromHalfFloat(half[i * 4 + k]))), m = Math.max(...c); max = Math.max(max, m);
    let e = Math.max(0, Math.floor(Math.log2(m || 1e-9)) + 16), d = 2 ** (e - 23); if (Math.round(m / d) > 255) { e++; d *= 2; }
    c.forEach((x, k) => { planes[i + k * n] = Math.round(x / d); }); planes[i + 3 * n] = e;
  }
  for (let i = n * 4 - 1; i > 0; i--) planes[i] -= planes[i - 1];
  let bin = ''; for (let i = 0; i < planes.length; i += 8192) bin += String.fromCharCode(...planes.subarray(i, i + 8192));
  return { w, h, max, data: btoa(bin) };
}, size);
await b.close();
const z = gzipSync(Buffer.from(out.data, 'base64'), { level: 9 });
if (process.argv[3] !== 'dry') writeFileSync('assets/3d/env.bin.gz', z);
console.log(`${out.w} x ${out.h}, brightest ${out.max.toFixed(1)}, ${(z.length / 1024).toFixed(0)} KB`);
