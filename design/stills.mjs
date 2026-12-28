// The pictures that stand in for the 3D until it is ready: what every page opens with (the homepage's sculpture, a project's
// name with its objects) without the background, once for wide screens and once for upright ones, and the colour of the room
// behind it. A page shows its picture with its first words and the 3D takes over in the same place, so nobody waits.
//   node design/stills.mjs      then python design/stills.py, then python design/build_site.py
// Run it again after changing the first step of a page, its light or its camera. Needs Chrome and `python design/serve.py`.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { PAGES } from '../js/site/words.js';
const OUT = 'tmp/stills', H = 16; fs.mkdirSync(OUT, { recursive: true }); // how much of the world is photographed, in its own units; PX dots to one of them
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--use-angle=d3d11'] });
const size = {}, jobs = ['home', ...Object.keys(PAGES)].flatMap((key) => [[key, 'wide', 1536, 800], [key, 'tall', 390, 760]]);
const one = async ([key, name, width, height]) => { const p = await (await b.createBrowserContext()).newPage(), W = key === 'home' && name === 'wide' ? 30 : 22, PX = key === 'home' ? (name === 'wide' ? 84 : 118) : name === 'wide' ? 90 : 118; await p.setViewport({ width, height }); 
  // js/site/app.js sets window.__d right after it has drawn the 3D for the first time, before anything has moved: that moment is the picture
  await p.evaluateOnNewDocument((W, H, PX) => { let d; Object.defineProperty(window, '__d', { get: () => d, set(v) { d = v; if (window.__pic) return; const { R, scene, cam, M, V } = d, room = scene.children.find((o) => o.renderOrder === -20), out = document.createElement('canvas'), shot = (w, h) => { out.width = w; out.height = h; out.getContext('2d').drawImage(R.domElement, 0, 0); return out.toDataURL('image/png'); };
    R.setPixelRatio(1); const s = scene.children.filter((o) => o !== room && o.visible), h = Math.round((96 * innerHeight) / innerWidth); R.setSize(96, h, false); s.forEach((o) => (o.visible = false)); R.render(scene, cam); const sky = shot(96, h); s.forEach((o) => (o.visible = true));
    room.visible = false; R.setSize(W * PX, H * PX, false); cam.fov = (Math.atan(H / 2 / V.d) * 360) / Math.PI; cam.aspect = W / H; cam.updateProjectionMatrix(); M.draw(); R.render(scene, cam); window.__pic = { pic: shot(W * PX, H * PX), sky, room: d.cur.debug.fit ? [d.cur.debug.fit[0].w, d.cur.debug.fit[0].h] : 0 }; } }); }, W, H, PX);
  await p.goto(`http://127.0.0.1:8000/${key === 'home' ? 'index' : key}.html`); await p.waitForFunction(() => window.__pic); const { pic, sky, room } = await p.evaluate(() => __pic);
  for (const [k, d] of [['', pic], ['-sky', sky]]) fs.writeFileSync(`${OUT}/${key}-${name}${k}.png`, Buffer.from(d.split(',')[1], 'base64')); size[`${key}-${name}`] = { W, H, PX, room }; await p.close(); };
await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); })); fs.writeFileSync(`${OUT}/size.json`, JSON.stringify(size)); await b.close(); console.log('photographed; now python design/stills.py'); process.exit(0);
