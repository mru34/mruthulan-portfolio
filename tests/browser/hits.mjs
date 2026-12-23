// which solid parts pass through each other, at every scroll position. PAGES=a,b W H MIN=depth
import puppeteer from 'puppeteer-core';
const E = process.env, pages = (E.PAGES || 'index.html,cue-slides.html,signalbridge.html,meant.html,better-call-bhai.html,knowcad.html,boss-breaker.html,about.html').split(',');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars'] });
setTimeout(() => { console.log('gave up'); process.exit(1); }, 100000);
async function one(url) {
  const p = await b.newPage(), out = [`== ${url}`]; p.on('pageerror', (e) => out.push('ERR ' + e.message));
  await p.setViewport({ width: +(E.W || 1920), height: +(E.H || 950) }); await p.goto('http://127.0.0.1:8000/' + url, { waitUntil: 'domcontentloaded' });
  await p.bringToFront();
  await p.waitForFunction(() => window.__m && __m.items.filter(Boolean).length > 0 && __m.open >= document.querySelectorAll('.say').length - 1, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 800));
  out.push(...await p.evaluate(async (MIN) => {
    const T = await import('three'), N = document.querySelectorAll('.say').length - 1, found = new Map(), cam = new T.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 200);
    const A = [new T.Vector3(), new T.Vector3(), new T.Vector3()], mm = new T.Matrix4(), wm = new T.Matrix4();
    const box = (geo, m) => {
      if (!geo.boundingBox) geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new T.Vector3()).applyMatrix4(m), s = bb.getSize(new T.Vector3()); m.extractBasis(...A);
      const ax = A.map((a, i) => { const l = a.length(); return { d: a.clone().divideScalar(l || 1), h: Math.max(l * s.getComponent(i) / 2, 0.004), l }; });
      return { c, ax, r: Math.hypot(...ax.map((a) => a.h)), big: Math.max(...ax.map((a) => a.h)) };
    };
    const t = new T.Vector3(), L = new T.Vector3();
    const depth = (p, q) => {   // how far two boxes are inside each other (0: apart)
      t.subVectors(q.c, p.c); if (t.length() > p.r + q.r) return 0; let best = 1e9;
      const axes = [...p.ax.map((a) => a.d), ...q.ax.map((a) => a.d)]; for (const a of p.ax) for (const c of q.ax) { L.crossVectors(a.d, c.d); if (L.lengthSq() > 1e-4) axes.push(L.clone().normalize()); }
      for (const d of axes) { const rp = p.ax.reduce((s, a) => s + a.h * Math.abs(a.d.dot(d)), 0), rq = q.ax.reduce((s, a) => s + a.h * Math.abs(a.d.dot(d)), 0), o = rp + rq - Math.abs(t.dot(d)); if (o <= 0) return 0; best = Math.min(best, o); }
      return best;
    };
    const parts = () => { const list = []; __m.items.forEach((it, i) => { if (!it || !it.g.visible || !it.g.parent) return; it.g.children.forEach((ch, k) => { const boxes = []; ch.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry || !o.material || o.material.transparent || o.material.opacity < 0.3) return;
      if (o.isInstancedMesh) { for (let n = 0; n < o.count; n++) { o.getMatrixAt(n, mm); wm.multiplyMatrices(o.matrixWorld, mm); const x = box(o.geometry, wm); if (x.big > 0.02) boxes.push(x); } } else { const x = box(o.geometry, o.matrixWorld); if (x.big > 0.02) boxes.push(x); } });
      if (boxes.length) list.push({ id: `${i}${'abcdefghijk'[k]}`, item: i, boxes }); }); }); return list; };
    let same = new Map();
    for (let q = 0; q <= N + 1e-6; q += 0.025) {
      __m.set(q); const list = parts();
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { let d = 0, n = 0; for (const x of list[i].boxes) for (const y of list[j].boxes) { const o = depth(x, y); if (o > MIN) { n++; d = Math.max(d, o); } } if (n) { const k = `${list[i].id}-${list[j].id}`; if (!found.has(k)) found.set(k, []); found.get(k).push([q, d, n]); } }
    }
    return [...found].map(([k, v]) => { const runs = []; for (const x of v) { const l = runs.at(-1); if (l && x[0] - l.b < 0.04) { l.b = x[0]; l.d = Math.max(l.d, x[1]); l.n = Math.max(l.n, x[2]); } else runs.push({ a: x[0], b: x[0], d: x[1], n: x[2] }); } return `${k}: ` + runs.map((r) => `${r.a.toFixed(2)}-${r.b.toFixed(2)} deep ${r.d.toFixed(2)} x${r.n}`).join(' | '); });
  }, +(E.MIN || 0.06)));
  await p.close(); return out.join('\n');
}
for (const u of pages) { try { console.log(await one(u)); } catch (e) { console.log('==', u, 'FAILED', e.message.slice(0, 160)); } }
await b.close(); process.exit();
