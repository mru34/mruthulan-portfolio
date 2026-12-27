// One project page (or About) as a set in the studio: the project's own objects on the floor, acting out its story as you scroll.
import { THREE, clamp, mix, smooth, soft, still } from './core.js';
import { mover, view, blend, VIA } from './world.js';
import * as T from './props.js';
import * as B from './bits.js';
import { BUILD } from './sets.js';
import { PAGES, TITLE } from './words.js';

export function project(S, KEY) {
const D = PAGES[KEY], N = D.stops.length, root = document.documentElement, PI = Math.PI, H = PI / 2, el = S.words(KEY), g = new THREE.Group(), v = view(), wake = S.wake;

const mv = mover(el, S.tall), { st, secs, dots } = mv, boxes = secs.map((s) => s.querySelector('.box')), $$ = (s) => [...el.querySelectorAll(s)], say = (k, t) => { const e = secs[k].querySelector('.say'); if (e) e.textContent = t; }, used = (k) => secs[k].querySelector('.hint')?.classList.add('used');
const W = { el, g, st, view: v, title: TITLE[KEY], away: false, debug: {} }; let set = null, things = [], over = null;

/* ---------- where things are at every step ---------- */
const TR = [], E1 = new THREE.Euler(0, 0, 0, 'YXZ'), pose = (a) => { if (a.on) return { ...a, p: new THREE.Vector3(), q: new THREE.Quaternion().setFromEuler(E1.set(a.rx || 0, a.ry || 0, a.rz || 0)), s: a.s || 1 }; const [x, y, z, rx = 0, ry = 0, rz = 0, s = 1] = a; return { p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromEuler(E1.set(rx, ry, rz)), s }; };
// keys: { step: [x, y, z, tilt, turn, roll, size] }. A pose can carry its phone version as .t
const track = (o, keys, { from = [0, 0, 0], to = [0, 0, 0], lift = 0.9, a = 0, b = 1, name } = {}) => { if (!o.parent) g.add(o); const k = Object.keys(keys).map(Number).sort((x, y) => x - y).map((n) => { const v = keys[n], w = Array.isArray(v) ? v : v.w; return { n, ghost: !w.on && Math.abs(w[0]) >= 12, w: pose(w), t: pose(Array.isArray(v) ? v : v.t) }; }), off = (e, d, n) => ({ n, ghost: 1, w: { ...e.w, p: e.w.p.clone().add(d) }, t: { ...e.t, p: e.t.p.clone().add(d) } }); if (k[0].n > 0) k.unshift(off(k[0], new THREE.Vector3(...from), k[0].n - 1)); const l = k[k.length - 1]; if (l.n < N - 1) k.push(off(l, new THREE.Vector3(...to), l.n + 1)); const t = { o, k, lift, a, b, up: T.spring(0, 8), name, w: 0 }; TR.push(t); return t; };
// something that stands on the title's letters: { on: [which letters], h: its height, if its middle is its origin }
const sit = (P) => { if (P.on && P.l !== L) { P.l = L; let x = 0, y = -9, z = 0; for (const i of P.on) { const m = L.all[i], a = m.userData.at; x += a.x / P.on.length; y = Math.max(y, a.y + m.geometry.boundingBox.max.y); z = -0.065 * L.s; } P.p.set(x + (P.dx || 0), y + (P.h || 0) * 0.5 * P.s + 0.01, z + (P.dz || 0)); } return P; };
const place = (p) => { const v = st.tall ? 't' : 'w'; let live = false; for (const t of TR) { const k = t.k; if (T.step(t.up, st.dt)) live = true; if (p < k[0].n || p > k[k.length - 1].n || k.some((x) => x.ghost && Math.abs(p - x.n) < 1e-3)) { t.o.visible = false; continue; } t.o.visible = true; let i = 0; while (i < k.length - 2 && p >= k[i + 1].n) i++; if (k.length === 1) { t.o.position.copy(sit(k[0][v]).p); t.o.quaternion.copy(k[0][v].q); t.o.scale.setScalar(k[0][v].s); continue; } const A = k[i], Z = k[i + 1]; if (A.ghost && Z.ghost) { t.o.visible = false; continue; } const gap = Z.n - A.n, f0 = clamp(p - (gap > 1 ? Z.n - 1 : A.n)), f = clamp((f0 - (A.ghost ? 0.15 : 0)) / (A.ghost || Z.ghost ? 0.85 : 1)) /* what leaves goes first, what arrives waits for it */, e = Z.ghost ? soft(f) : soft(clamp((f - t.a) / (t.b - t.a))), P = sit(A[v]), Q = Z[v];
    t.o.position.lerpVectors(P.p, Q.p, e); const far = P.p.distanceTo(Q.p); if (A[v].on) t.o.position.y = mix(P.p.y + 0.3 * smooth(f0 / 0.12), Q.p.y, soft(clamp((f0 - 0.45) / 0.55))); /* nothing comes down from the title before its letters have gone */ t.o.position.y += Math.sin(e * PI) * t.lift * Math.min(1, far / 4) + t.up.x * 0.75; t.o.quaternion.slerpQuaternions(P.q, Q.q, e); t.o.scale.setScalar(mix(P.s, Q.s, e)); t.w = i && e < 0.5 ? 1 : e; } return live; };

/* ---------- the title ---------- */
const TI = {}, big = (tall) => [(tall && D.title.tall) || D.title.wide, tall ? D.title.tw || 8.2 : D.title.w || 15], title = async (tall) => (TI[tall] ??= await B.letters(...big(tall), D.stops[0].dk, S.rest)); let L = null, room4 = B.size(...big(st.tall));
// how the letters leave, a different way for every project
const LEAVE = { part: (m, i, e, u) => { const s = u.at.x < 0 ? -1 : 1; m.position.x = u.at.x + s * e * e * 13; }, tip: (m, i, e, u) => { const f = clamp(e / 0.55); m.rotation.x = -H * 0.985 * f * f; m.position.x = u.at.x - smooth((e - 0.45) / 0.55) * 15; }, slide: (m, i, e, u) => { m.position.x = u.at.x - e * e * 22; m.rotation.y = -e * 0.5; }, twirl: (m, i, e, u) => { m.rotation.y = e * e * PI * 1.5; m.position.z = u.at.z - e * 6 - e * e * 32; }, shelve: (m, i, e, u) => { m.rotation.y = H * smooth(e * 1.6); m.position.x = u.at.x - smooth(e * 1.7 - 0.7) * 19; }, knock: (m, i, e, u) => { const r = e * e; m.position.set(u.at.x * (1 + e * 2.6), u.at.y + Math.sin(Math.min(1, e * 1.15) * PI) * 3.2, -e * (i % 2 ? 11 : 20)); m.rotation.set(-r * 5, r * 1.8 * Math.cos(i * 3), r * 1.9 * Math.sin(i * 5)); }, rise: (m, i, e, u) => { m.position.y = u.at.y + e * e * 10; } };
const spell = (p) => { const n = L.all.length, go = LEAVE[D.title.leave]; L.g.visible = p < 0.74; if (!L.g.visible) return; L.all.forEach((m, i) => { const u = m.userData, k = D.title.leave === 'part' || D.title.leave === 'knock' ? 1 - Math.min(1, Math.abs(u.at.x) / (room4.width / 2)) : i / n /* whoever is nearest the way out goes first, so no letter has to pass another */, e = clamp((p / 0.68 - k * 0.34) / 0.66); m.position.copy(u.at); m.rotation.set(0, 0, 0); if (e > 0) go(m, i, e, u); }); };

/* ---------- the camera: frames whatever a step is about in the space its words leave free ---------- */
const TV = Math.tan((S.cam.fov * PI) / 360), fit = D.stops.map(() => ({})), KEYS = ['x', 'y', 'z', 'd', 'el', 'yaw', 'sx', 'sy']; let vw = S.vw, vh = S.vh;
const frames = () => {
  D.stops.forEach((s, k) => { const c = { ...s.cam, ...(st.tall ? s.tall : 0) }, b = boxes[k], bt = b.offsetTop - (b.offsetTop && getComputedStyle(b).transform !== 'none' ? b.offsetHeight / 2 : 0); let x0 = 0.035, x1 = 0.945, y0 = 0.1, y1 = 0.95; if (!k) { x1 = 0.965; if (st.tall && !c.at0) c.at = [0, (room4.height + (c.top || 0)) / 2, 0]; if (st.tall) { c.w = room4.width * 1.08; c.h = (room4.height + (c.top || 0)) * 1.04; } y1 = (bt - 24) / vh; } else if (st.tall) y1 = (bt - 12) / vh; else if (s.t === 'r') x1 = b.offsetLeft / vw - 0.03; else x0 = (s.next ? 0.52 : (b.offsetLeft + b.offsetWidth) / vw + 0.02); if (st.tall) { x0 = 0.02; x1 = 0.98; y0 = 0.085; }
    const fw = Math.max(0.2, x1 - x0), fh = Math.max(0.18, y1 - y0); Object.assign(fit[k], { x: c.at[0], y: c.at[1], z: c.at[2], el: ((c.el ?? 8) * PI) / 180, yaw: c.yaw || 0, d: Math.max(c.w / (2 * TV * (vw / vh) * fw), c.h / (2 * TV * fh)), sx: x0 + x1 - 1, sy: 1 - y0 - y1 }); }); };
const SKY = { sky: ['#7fabf2', '#d4e4fe'], pale: ['#8fb6f5', '#e2edff'], violet: ['#8f9ff2', '#dfe2ff'], deep: ['#1b3da6', '#3f6ce4'] }, ROOM = D.stops.map((s) => SKY[s.room].map((c) => new THREE.Color(c))), C = {}, dim = D.stops.map((s) => (s.room === 'deep' ? 0.42 : 0));
const aim = () => { const i = Math.min(N - 2, Math.floor(st.p + 1e-4)), f = clamp(st.p - i), e = mix(smooth(f), soft(f), 0.4), a = fit[i], b = fit[i + 1], hop = Math.sin(f * PI); for (const k of KEYS) C[k] = k === 'd' ? Math.exp(mix(Math.log(a.d), Math.log(b.d), e)) : mix(a[k], b[k], e); C.d *= 1 + hop * 0.14; const el = clamp(C.el - st.my * 0.045 + st.q * 0.05, 0.05, H - 0.001), yaw = C.yaw + st.mx * (i || f ? 0.1 : 0.13) + (i || f ? st.q * 0.2 : 0);
  Object.assign(v, { x: C.x + g.position.x, y: C.y, z: C.z + g.position.z, d: C.d, el, yaw, sx: C.sx, sy: C.sy }); const c0 = ROOM[i], c1 = ROOM[i + 1], turn = (dim[i] > 0) !== (dim[i + 1] > 0), dk = mix(dim[i], dim[i + 1], e), sl = smooth((C.el - 0.45) / 0.5);
  blend(v.edge, c0[0], c1[0], VIA[0], e, turn); blend(v.lit, c0[1], c1[1], VIA[1], e, turn); v.glow = mix(1, 0.55, clamp((C.el / PI) * 4.5)); v.sun = mix(1.6, 0.6, dk); v.env = mix(0.74, 0.4, dk); v.paper = mix(mix(0.8, 0.5, sl), 0.8, dk); v.floor = mix(0.26, 0.55, smooth(dk * 2)); v.dark = dk > 0.3; v.near = 0.25; v.f1 = 1.9; v.box = clamp(C.d * 0.6, 8, 26); v.oz = mix(10, -8, sl); v.mir = mix(st.tall ? 0.2 : 0.36, 0.16, smooth(C.el * 1.3)); };


const DO = {}, TAP = [], named = {}, lists = D.stops.map((s, k) => (s.list ? { k, li: [...secs[k].querySelectorAll('li')], on: -1, held: -1 } : null)).filter(Boolean);

const next = D.stops.find((s) => s.next)?.next; W.next = next; W.wants = () => (st.p > N - 3.5 && next ? [next, 'home'] : ['home', next].filter(Boolean)); const stepY = (k) => (k > 0 ? mv.stops[k][0] + Math.min(vh * 0.2, (mv.stops[k][1] - mv.stops[k][0]) / 2) : 0); W.top = (sec) => (sec ? stepY(secs.findIndex((s) => s.id === sec || s.querySelector(`[id="${CSS.escape(sec)}"]`))) : 0);
W.measure = (w, h, tall) => { vw = w; vh = h; const was = st.tall; mv.measure(vh, tall); room4 = B.size(...big(tall)); if (L && was !== tall) title(tall).then((l) => { if (st.tall !== tall) return; if (!l.g.parent) g.add(l.g); L.g.visible = false; L = l; wake(); }); frames(); };
W.place = (y) => { mv.jump(y); aim(); };
W.step = (dt, y, mx, my) => { let live = mv.step(dt, y, mx, my); if (set) { spell(st.p); if (place(st.p)) live = true; pointed(st.p); if (set.tick(st.dt, st.p)) live = true; B.shades(things); } aim(); return live; };

/* ---------- build this page's set ---------- */
W.build = async () => { things = B.into(g); const l = await title(st.tall); g.add(l.g); L = l;
const made = await BUILD[KEY]({ track: (o, k, x) => { const t = track(o, k, x); if (x?.name) named[x.name] = t; return t; }, st, L, letters: () => L, say, on: (n, f) => (DO[n] = f), tap: (o, k, f) => TAP.push({ o, k, f }), wake, input: () => el.querySelector('.find input'), secs, q: (s) => el.querySelector(s), rest: S.rest }); set = made; W.debug.set = set;
};
$$('[data-do]').forEach((b) => b.addEventListener('click', () => { const r = DO[b.dataset.do]?.(b.dataset.arg, b); if (b.dataset.arg !== undefined && r !== false) $$(`[data-do="${b.dataset.do}"]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); used(+b.dataset.k); wake(); }));
lists.forEach((l) => l.li.forEach((e, i) => { e.addEventListener('pointerenter', (v) => { if (v.pointerType === 'mouse') { l.held = i; wake(); } }); e.addEventListener('pointerleave', () => { l.held = -1; wake(); }); }));
const pointed = (p) => { const near = Math.round(p); lists.forEach((l) => { const here = near === l.k && Math.abs(p - l.k) < 0.3, i = here ? (l.held >= 0 ? l.held : Math.min(l.li.length - 1, Math.floor(clamp((st.q + 0.5) * 1.02) * l.li.length))) : -1; if (i === l.on) return; l.on = i; l.li.forEach((e, j) => e.classList.toggle('on', j === i)); }); const l = lists.find((x) => x.on >= 0), up = l ? D.stops[l.k].keys[l.on] : []; for (const n in named) named[n].up.to = up.includes(n) ? 1 : 0; };

/* ---------- hands ---------- */
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), pick = () => { const k = Math.round(st.p), l = TAP.filter((t) => t.k === k || t.k.includes?.(k)); if (!l.length) return null; ray.setFromCamera(v2.set(S.x, S.y), S.cam); const h = ray.intersectObjects(l.map((t) => t.o).filter((o) => o.visible), true).find((x) => x.object.visible); if (!h) return null; let o = h.object; while (o) { const t = l.find((x) => x.o === o); if (t) return { t, h }; o = o.parent; } return null; };

let down = null; W.down = (e) => { down = e.button || e.target.closest?.('a,button,input') ? null : [e.clientX, e.clientY, pick()]; }; W.up = (e) => { const d = down; down = null; if (e.type !== 'pointerup' || !d || !d[2] || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 9) return; const k = Math.round(st.p); d[2].t.f(d[2].h, k); used(k); wake(); };
W.move = (e) => { if (e.pointerType !== 'mouse' || !set) return; const h = e.target.closest?.('a,button,input') ? null : pick(); if (!!h !== over || !root.style.cursor !== !h) { over = !!h; root.style.cursor = over ? 'pointer' : ''; } };
const jump = (k) => scrollTo({ top: stepY(k), behavior: still ? 'auto' : 'smooth' }); dots.forEach((d, k) => d.addEventListener('click', (e) => { e.preventDefault(); jump(k); }));
Object.assign(W.debug, { C, fit, TR, named, DO, TAP, jump }); Object.defineProperty(W.debug, 'L', { get: () => L }); Object.defineProperty(W.debug, 'secT', { get: () => mv.stops });
return W; }
