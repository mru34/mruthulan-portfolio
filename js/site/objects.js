// The 3D for each project and each award. Every maker returns { g, turn, n, rest, tick(s, c) }:
// s is where the object is in its own little story (0 to n-1, a spring carries it). c.q is which scene of its page it is in,
// carried by the scroll: 0 the opening, 1 to 3 the three steps, 4 what I built, 5 the quote. c.E is how far it is from
// the stage: 1 not here yet, 0 here, -1 gone. Each project has its own way in, its own scenes and its own way out.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePhone, makeTablet, makeLaptop } from '../3d/devices.js';
import { loadTexture, screenGeometry, roundedRect, card } from '../3d/textures.js';

export const loaded = [];   // the pictures asked for later on, by nothing in particular; an object's own are in its job.pics (engine.js)
// Pictures download at once, all together; what is made from them waits for its turn (engine.js), so the page is never
// busy with several objects in one go. The turn belongs to whichever object was being asked for when its picture was.
export const making = { job: null };
export const myTurn = () => making.job?.turn;
const inTurn = (p) => { const job = making.job; if (!job) return p; job.loads++; const end = () => { job.loads--; }; p.then(end, end); return p.then(async (t) => { await job.turn; return t; }); };
const keep = (p) => { const list = making.job?.pics || loaded; return inTurn(p).then((t) => { list.push(t); return t; }); }, T = (n) => keep(loadTexture(`assets/3d/${n}.webp`)), M = (n) => keep(loadTexture(`assets/site/${n}.webp`));
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)), ease = (t) => t * t * (3 - 2 * t);
const std = (o) => new THREE.MeshStandardMaterial(o), lit = (o) => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const put = (o, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; };
const wrap = (...o) => { const g = new THREE.Group(); if (o.length) g.add(...o); return g; };
// one part's place in every scene: [x, y, z, rx, ry, rz, size]; between scenes it glides
const K = (L, q) => { const n = L.length - 1, i = Math.min(Math.floor(clamp(q, 0, n)), Math.max(0, n - 1)), f = ease(clamp(q - i)), a = L[i], b = L[i + 1] || a; return a.map((v, k) => v + (b[k] - v) * f); };
const go = (o, k, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => put(o, k[0] + x, k[1] + y, k[2] + z, k[3] + rx, k[4] + ry, k[5] + rz, Math.max(0.001, k[6]));
const near = (q, i) => ease(clamp(1 - Math.abs(q - i)));
// two things that swap places take turns, so that they never pass through each other: between scene i and the next, one goes first and the other after it
const soon = (q, i) => (q > i && q < i + 1 ? i + clamp((q - i) * 1.8) : q), late = (q, i) => (q > i && q < i + 1 ? i + clamp((q - i) * 1.8 - 0.8) : q);
// a soft light behind a card, in the project's colour: this is what says "look here"
function halo(w, h, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * (h + 1.4) / (w + 1.4)); const g = c.getContext('2d'), u = 256 / (w + 1.4), p = 0.7 * u;
  g.shadowColor = '#fff'; g.shadowBlur = p * 0.8; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(p, p, w * u, h * u, 0.14 * u); g.fill(); g.fill();
  const m = mesh(new THREE.PlaneGeometry(w + 1.4, h + 1.4), lit({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -0.06);
  m.glow = (o) => { m.material.opacity = o; m.visible = o > 0.01; }; return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = V(0, 0, 0), sc = V(1, 1, 1), up = new THREE.Matrix4();

// a device that steps through several screens, crossfading between neighbours
function screens(dev, tex) {
  const [front, next] = dev.screen.children;
  return (s) => { const i = clamp(Math.floor(s), 0, tex.length - 1), j = Math.min(i + 1, tex.length - 1); front.material.map = tex[i]; next.material.map = tex[j]; dev.mix(ease(clamp(s - i))); };
}
// many small blocks, each with its own piece of one picture on its face: two draw calls however many there are
function blocks(count, w, h, d, r, { map, cols, rows, inset = 0, fw = w, fh = h, body = {} }) {
  const b = new THREE.InstancedMesh(new RoundedBoxGeometry(w, h, d, 3, r), std({ roughness: 0.38, metalness: 0.05, ...body }), count);
  const geo = new THREE.PlaneGeometry(fw, fh), cell = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { cell[i * 2] = i % cols; cell[i * 2 + 1] = rows - 1 - Math.floor(i / cols); }
  geo.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
  const mat = lit({ map, transparent: true, depthWrite: false });
  mat.customProgramCacheKey = () => `blocks${cols}x${rows}i${inset}`;   // or three.js reuses one grid's shader for the other
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (cell + ${inset.toFixed(3)} + uv * ${(1 - 2 * inset).toFixed(3)}) / vec2(${cols}., ${rows}.);`);
  };
  const f = new THREE.InstancedMesh(geo, mat, count);
  b.frustumCulled = f.frustumCulled = false;
  const shade = new THREE.Color(); for (let i = 0; i < count; i++) f.setColorAt(i, shade.set(0xffffff));
  up.makeTranslation(0, 0, d / 2 + 0.004);
  const lift = up.clone();
  return { g: wrap(b, f), body: b, set(i, m) { b.setMatrixAt(i, m); f.setMatrixAt(i, tmp.multiplyMatrices(m, lift)); }, face(i, v) { f.setColorAt(i, shade.setScalar(v)); f.instanceColor.needsUpdate = true; }, done() { b.instanceMatrix.needsUpdate = f.instanceMatrix.needsUpdate = true; } };
}
const m4 = new THREE.Matrix4();
const pose = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m4.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.setScalar(s));

/* Cue Slides: the deck playing, the next slides waiting behind it, and the voice that moves them on */
export async function cue(video) {
  const stills = await Promise.all([0, 1, 2, 3, 4].map((i) => M(`cue60-${i}`))), CUT = [3.7, 8.1, 12.5, 16.9];
  const tex = new THREE.VideoTexture(video); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const w = 6.9, h = w * 9 / 16, edge = std({ color: 0x101012, metalness: 0.8, roughness: 0.25 }), box = new RoundedBoxGeometry(w + 0.1, h + 0.1, 0.16, 4, 0.08), face = screenGeometry(w, h, 0.14);
  const slab = (map, color) => wrap(new THREE.Mesh(box, edge), mesh(face, lit({ map, color }), 0, 0, 0.083));
  const main = slab(tex, 0xffffff), back = [1, 2].map((i) => slab(stills[i], i > 1 ? 0x8a8a8a : 0xb8b8b8));
  const N = 25, bars = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.075, 1, 4, 12), std({ color: 0xff5a26, roughness: 0.3, emissive: 0xff3c08, emissiveIntensity: 0.35 }), N);
  bars.frustumCulled = false;
  const dot = mesh(new THREE.SphereGeometry(0.34, 48, 32), std({ color: 0xff5a26, roughness: 0.2 }));
  const dull = print(960, 540, (g) => { g.fillStyle = '#e4e4e2'; g.fillRect(0, 0, 960, 540); g.fillStyle = '#6d7a90'; g.fillRect(0, 0, 960, 104); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 50px Atk'; g.fillText('Quarterly update', 48, 70); g.fillStyle = '#8d8d8b'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(66, 176 + i * 66, 8, 0, 7); g.fill(); g.fillRect(96, 166 + i * 66, 700 - ((i * 211) % 330), 20); } });
  const old = slab(dull, 0xd8d8d8), shine = halo(w, h, 0xff6a30); main.add(shine);
  // the film is loaded last, so until it is here its first slide stands in front of the empty screen
  const poster = mesh(face, lit({ map: stills[0] }), 0, 0, 0.09); main.add(poster);
  const at0 = [-0.35, 0.35, 0.8, 0, 0, 0, 1];
  const A = [at0, [-0.75, 1.75, 1.6, 0, 0.12, 0.05, 0.74], [0, 1.25, -0.6, -0.12, 0, 0, 0.94], [0.45, 0.95, 1.1, 0, -0.06, 0, 0.92], [-0.7, 0.3, 2.2, 0, 0.5, 0, 0.92]];
  const B = [[[0.4, 1.2, -0.9, 0, 0, 0, 1], [1.0, -0.85, 0.7, 0, -0.16, -0.06, 0.72], [0.9, 2.3, -3.4, -0.12, 0, 0, 0.86], [1.5, 2.2, -3, 0, -0.06, 0, 0.8], [0.9, 0.55, -0.7, 0, 0.5, 0, 0.92]],
    [[1.15, 2.05, -2.6, 0, 0, 0, 1], [-1.5, -2.75, -0.7, 0, 0.1, 0.04, 0.7], [1.6, 3.1, -6, -0.12, 0, 0, 0.8], [2.2, 3.1, -6, 0, -0.06, 0, 0.7], [2.5, 0.8, -3.6, 0, 0.5, 0, 0.92]]];
  return { g: wrap(main, ...back, old, bars, dot), turn: -0.3, x: 0.4, n: 3, rest: 0, tick(s, { q: v = 0, E = 0 }) {
    poster.visible = video.readyState < 2;
    // in: dealt out of a deck far away. out: each slide is flicked past you, one after the other
    const f = 0.6 + s * 0.3, t = video.currentTime, inn = Math.max(0, E), out = Math.max(0, -E), talk = near(v, 2), deal = near(v, 1), re = clamp(v - 2), fl = (i) => ease(clamp(out * 1.7 - i * 0.3));
    const now = CUT.filter((c) => t >= c).length; back.forEach((b, i) => { b.children[1].material.map = stills[(now + i + 1) % 5]; });   // always the next two decks, never the one that is playing
    go(main, K(A, v), fl(0) * 16, fl(0) * 9, fl(0) * 9 - inn * 26 + (v > 2 && v < 3 ? Math.sin(Math.PI * re) * 1.6 : 0), 0, (v > 2 && v < 3 ? ease(re) * Math.PI * 2 : 0) - fl(0) * 1.4, inn * 1.2);
    main.scale.multiplyScalar(Math.max(0.001, 1 - inn ** 4));
    shine.glow(0.5 * near(v, 3) * (v <= 3 ? 1 : 0.4) + 0.25 * deal);
    back.forEach((b, i) => { const k = K(B[i], v), o = fl(i + 1), g = v < 1 ? (f - 0.6) * (1 - v) * (i + 1) : 0; go(b, k, g * 0.75 + o * (15 - i * 4), g * 0.85 + o * (8 - i * 2), -g * 1.7 + o * (9 - i * 2.5) - inn * (30 + i * 6), 0, -o * 1.4, inn * (1.9 + i * 0.8)); b.scale.multiplyScalar(Math.max(0.001, 1 - inn ** 4)); b.children[1].material.color.setScalar(Math.min(1, (i ? 0.26 : 0.48) + deal * 0.8 + near(v, 4) * 0.3)); });
    // the old deck lies in front, grey and flat; the new one turns out of it
    const o3 = near(v, 3); old.visible = o3 > 0.01; put(old, -1.75, -2.1 - (1 - o3) * 3, 3.1, -0.1, 0.3, 0.05, 0.5 * Math.max(0.01, o3));
    const quiet = (1 - deal) * (1 - o3) * (1 - inn) * (1 - clamp(out * 2)), big = 1 + talk * 0.75, y0 = -2.75 + talk * 0.35;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), env = Math.sin(Math.PI * k), y = 0.12 + (0.75 + talk * 0.7) * env * Math.abs(Math.sin(t * 5.1 + i * 0.9) * 0.6 + Math.sin(t * 8.3 - i * 1.7) * 0.4);
      bars.setMatrixAt(i, m4.compose(at.set((-3.4 + k * 5.3) * (1 + talk * 0.12) - talk * 0.1, y0, 1.5 + talk * 1.2), q.identity(), sc.set(big * quiet + 0.001, y * quiet + 0.001, big * quiet + 0.001)));
    }
    bars.instanceMatrix.needsUpdate = true;
    put(dot, 2.55 + talk * 0.4, y0, 1.5 + talk * 1.2, 0, 0, 0, Math.max(0.001, quiet * (1 + talk * (0.35 + 0.12 * Math.sin(t * 5.1)))));
  } };
}

/* SignalBridge: a real bridge. The note only crosses from the phone to the worker once it is allowed to */
export async function signalbridge() {
  const [p1, p2, l1, l2, msg, ask] = await Promise.all(['sb-phone-consent', 'sb-phone-notified', 'sb-laptop-handoffs', 'sb-laptop-brief', 'sb-message', 'sb-consent-ask'].map(T));
  const ph = makePhone({ screen: p1, after: p2, shadow: false }), lap = makeLaptop({ screen: l1, after: l2, shadow: false });
  put(ph.group, -2.75, -1.0, 2.2, 0, 0.34, 0, 2.5); put(lap.group, 1.35, -2.2, -0.4, 0.12, -0.12, 0, 1.75);
  const curve = new THREE.CubicBezierCurve3(V(-2.75, 1.1, 2.2), V(-2.4, 4.1, 1.9), V(1.2, 4.1, 1), V(1.35, 1.6, 0.4)), N = 44, pts = curve.getSpacedPoints(N - 1);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 16, 12), lit({ color: 0xffffff }), N); beads.frustumCulled = false;
  const on = new THREE.Color(0x7dfff0), off = new THREE.Color(0x3d9c92), col = new THREE.Color();
  const note = card(2.7, 0.87, msg, msg), q1 = card(3.1, 0.615, ask, ask);
  const glowN = halo(2.7, 0.87, 0x35f0dc), glowQ = halo(3.1, 0.615, 0x35f0dc); note.add(glowN); q1.add(glowQ);
  const PH = [[-2.75, -1, 2.2, 0, 0.34, 0, 2.5], [0.75, -0.35, 2.6, 0, 0.2, 0, 3.35], [-1.75, 0.35, 1.2, 0, 0.42, 0, 2.7], [-4.6, 1.3, -3.6, 0, 0.5, 0, 2.5], [-2.5, 0.85, 1.4, 0, 0.3, 0.05, 2.1]];
  const LP = [[1.35, -2.2, -0.4, 0.12, -0.12, 0, 1.75], [3.6, -3.2, -6, 0.12, -0.6, 0, 1.6], [2.2, -1.2, -2.6, 0.12, -0.3, 0, 1.6], [0.35, -2.75, 1.1, 0.12, 0.06, 0, 2.45], [1.5, -3.0, 0.6, 0.16, -0.3, 0, 1.6]];
  const NT = [[0, 0, 0, 0, 0, 0, 0], [-1.85, 1.75, 4.4, 0, 0.16, -0.05, 1.32], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [1.4, 2.7, 1.8, 0, 0.1, -0.05, 1.15]];
  const free = [0, 1, 0, 0, 1];   // in these scenes the message floats on its own instead of riding the bridge
  return { g: wrap(ph.group, lap.group, beads, note, q1), turn: -0.22, x: 0.42, n: 3, rest: 1, tick(s, { q: v = 0, E = 0 }) {
    // in and out: the two sides start apart and meet, then part again; the laptop opens as it arrives
    const inn = Math.max(0, E), out = Math.max(0, -E), a = ease(clamp(s)), t = ease(clamp(s - 1));
    go(ph.group, K(PH, v > 3 ? late(v, 3) : soon(v, 2)), -inn * 5, -inn * 11 + out * 12, 0, 0, inn * 2.2 - out * 1.5);
    go(lap.group, K(LP, v > 3 ? soon(v, 3) : late(v, 2)), inn * 13 + out * 11, -out * 3, -out * 4, 0, -out * 0.8);
    lap.setOpen(clamp(1 - inn * 1.5) * (1 - 0.92 * near(v, 1)) * (v > 2 && v < 3 ? 1 - 0.5 * Math.sin(Math.PI * (v - 2)) : 1));
    const P = ph.group.position, L = lap.group.position, ps = ph.group.scale.x, ls = lap.group.scale.x, hop = 2.9 * (1 - out);
    curve.v0.set(P.x, P.y + 0.84 * ps, P.z); curve.v3.set(L.x, L.y + 2.17 * ls, L.z + 0.8); curve.v1.set(P.x + 0.35, curve.v0.y + hop, P.z - 0.3); curve.v2.set(L.x - 0.15, curve.v3.y + hop * 0.86, L.z + 1.4);
    const drawn = clamp(1.25 - inn * 1.6 - out * 1.6) * (1 - near(v, 1)), sent = Math.max(t, near(v, 3) * t);
    for (let i = 0; i < N; i++) { const k = i / (N - 1), hot = k <= sent && s > 1; beads.setMatrixAt(i, m4.compose(curve.getPoint(k, at), q.identity(), sc.setScalar(k < drawn ? (hot ? 1.5 : 1) : 0.001))); beads.setColorAt(i, col.copy(hot ? on : off)); }
    beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true;
    const pos = curve.getPoint(t, V(0, 0, 0)), i0 = Math.min(3, Math.floor(clamp(v, 0, 4))), w = free[i0] + (free[i0 + 1] - free[i0]) * ease(clamp(v - i0)), fr = NT[v > 2.5 ? 4 : 1], hide = clamp(1 - inn * 2 - out * 2.5);
    put(note, pos.x + (fr[0] - pos.x) * w, (pos.y + 0.35 + Math.sin(t * Math.PI) * 0.2) * (1 - w) + fr[1] * w, (pos.z + 0.35) * (1 - w) + fr[2] * w, 0, 0.12, (0.5 - t) * 0.1 * (1 - w) + fr[5] * w, Math.max(0.001, hide * ((1 - t * 0.12) * (1 - w) + fr[6] * w)));
    glowN.glow(0.75 * near(v, 1) + 0.6 * Math.sin(Math.PI * t));
    // the question: small under the phone at first, then the only thing that matters
    const ask1 = near(v, 2), o = Math.max(0.001, a * (1 - clamp(t * 5)) * (1 - near(v, 1)) * (1 - near(v, 3)) * hide); q1.visible = o > 0.01;
    put(q1, P.x + 0.65 + ask1 * 1.9, P.y - 0.84 * ps - (1 - a) * 0.5 + ask1 * 0.75, P.z + 1 + ask1 * 2.6, 0, 0.12, 0, o * (1 + ask1 * 0.62)); glowQ.glow(ask1 * 0.85);
    ph.mix(clamp(t * 2)); lap.mix(clamp(t * 2 - 1));
  } };
}

/* MEANT: the word board as a real set of keys. Press one and the other person's screen says it */
export async function meant() {
  const [words, ...say] = await Promise.all(['mt-words', 'mt-partner-wait', 'mt-partner-1', 'mt-partner-2', 'mt-partner-3', 'mt-partner-4'].map(T));
  const C = 8, R = 6, W = 0.86, H = 0.72;
  const keys = blocks(C * R, W - 0.07, H - 0.07, 0.36, 0.07, { map: words, cols: C, rows: R, inset: 0.05, fw: W - 0.12, fh: H - 0.12 });
  // each key's body is the colour of its picture, read off assets/3d/mt-words.webp
  const own = 'e5c766 e5c766 e5c766 e5c766 e5c766 e5c766 e5c766 e5c766 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a 699f7a d79a9a 699f7a 699f7a 699f7a 699f7a d79a9a d7c8e9 c7b5dd c7b5dd 699f7a a2d3cc edd6bb e4b587 e4b587 e4b587 e4b587 e4b587 e4b587 e4b587 e4b587 699f7a 699f7a 699f7a e0abaf e0abaf e0abaf aed1e8 e4b587'.split(' ').map((h) => new THREE.Color(`#${h}`)), tint = new THREE.Color();
  own.forEach((c, i) => keys.body.setColorAt(i, c));
  const tab = makeTablet({ screen: say[0], after: say[1], shadow: false }), show = screens(tab, say);
  put(tab.group, 0.75, 2.05, -1.1, 0, -0.06, 0, 1.95);
  put(keys.g, -0.2, -1.75, 1.1, -0.62, 0, 0, 1);
  const base = mesh(new RoundedBoxGeometry(C * W + 0.24, R * H + 0.24, 0.22, 4, 0.1), std({ color: 0x15171b, roughness: 0.5, metalness: 0.4 }), 0, 0, -0.26); keys.g.add(base);
  const TB = [[0.75, 2.05, -1.1, 0, -0.06, 0, 1.95], [0.15, 0.95, 2.2, 0, 0.12, 0, 2.75], [0.9, 3.0, -2.2, 0.06, -0.06, 0, 1.75], [3.3, 3.3, -9, 0.3, -0.5, 0.25, 1.5], [1.0, 2.65, -1.8, 0, -0.1, 0, 1.7]];
  const KB = [[-0.2, -1.75, 1.1, -0.62, 0, 0, 1], [0.2, -4.3, -1.6, -0.95, 0, 0, 0.95], [0.1, -1.15, 2.1, -0.42, 0, 0, 1.1], [0.1, -0.7, 1.9, -0.06, 0.16, 0, 1.1], [0, -1.7, 1.2, -0.5, 0.14, 0, 0.92]];
  const shut = new Float32Array(C * R).fill(1), glow = halo(6.3, 4.3, 0x6fb4ff); tab.group.add(glow); glow.scale.setScalar(0.37); glow.position.z = -0.12;
  return { g: wrap(tab.group, keys.g), turn: -0.27, x: 0.42, n: 5, rest: 1, tick(s, c) {
    // in: the keys drop into place one after another. out: they lift off again in a wave
    const v = c.q ?? 0, E = c.E ?? 0, inn = Math.max(0, E), out = Math.max(0, -E), pickW = near(v, 2), alone = near(v, 3), rows = near(v, 4);
    show(s); glow.glow(near(v, 1) * 0.55);
    go(tab.group, K(TB, v), 0, inn * 9 + out * 9, -out * 3, -inn * 0.8, 0, out * 0.5); go(keys.g, K(KB, v), 0, 0, 0, -out * 0.5);
    base.scale.setScalar(Math.max(0.001, 1 - clamp(inn * 1.4 + out * 1.4)));
    const f = s - Math.floor(s), hit = Math.sin(Math.PI * f), kx = Math.round(s) === 4 ? 1 : 0, sweep = (v - 2) * (C + 5) - 3;   // chicken rice, or duck rice
    for (let i = 0; i < C * R; i++) {
      const x = i % C, y = Math.floor(i / C), X = (x - (C - 1) / 2) * W, Y = ((R - 1) / 2 - y) * H, me = Math.hypot(x - kx, y - 4) < 0.5;
      const by = Math.exp(-((X - (c.px ?? 0) * 5) ** 2 + (Y - (c.py ?? 0) * 4) ** 2) / 2.2), far = Math.hypot(x - kx, y - 4), lag = (x + (R - 1 - y) * 1.3) / 14;
      const drop = ease(clamp(inn * 1.9 - lag * 0.9)), rise = ease(clamp(out * 1.9 - lag * 0.9)), run = v > 2 && v < 4 ? Math.exp(-((x + y * 0.4 - sweep) ** 2) / 1.4) * (v < 3 ? 1 : 0) : 0;
      const z = by * 0.3 * (c.on ?? 0) - (me ? hit * 0.26 : 0) + Math.sin(far * 1.1 - f * 9) * hit * 0.13 * (me ? 0 : 1) + (me ? pickW * 0.42 : 0) + run * 0.9 + rows * (R - 1 - y) * 0.42 + drop * 15 + rise * 17;
      keys.set(i, pose(X + rise * (x - 3.5) * 1.2, Y + drop * 5, z, drop * 2 - rise * 1.5, 0, rise * 0.8, me ? 1 + pickW * 0.16 : 1));
      const lum = 1 - pickW * (me ? 0 : 0.62); if (Math.abs(lum - shut[i]) > 0.004) { shut[i] = lum; keys.face(i, lum); keys.body.setColorAt(i, tint.copy(own[i]).multiplyScalar(lum)); keys.body.instanceColor.needsUpdate = true; }
    }
    keys.done();
  } };
}

/* Better Call Bhai: the day's times wind around the barber pole; the one you book turns gold */
function stripes() {
  const W = 256, H = 144, c = document.createElement('canvas'); c.width = W; c.height = 3 * H; const g = c.getContext('2d');
  for (let i = -6; i < 12; i++) { g.fillStyle = ['#f2efe6', '#e3b53a', '#151515'][((i % 3) + 3) % 3]; const y = i * 48; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + H); g.lineTo(W, y + H + 48); g.lineTo(0, y + 48); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.4); return t;
}
export async function bhai() {
  const [times, ...scr] = await Promise.all(['bb-times', 'bb-phone-1', 'bb-phone-2', 'bb-phone-3', 'bb-phone-4'].map(T));
  const ph = makePhone({ screen: scr[0], after: scr[1], shadow: false }), show = screens(ph, scr);
  const chrome = std({ color: 0xdadde2, metalness: 1, roughness: 0.12 }), gold = std({ color: 0xe3b53a, metalness: 1, roughness: 0.22 });
  const drum = mesh(new THREE.CylinderGeometry(0.66, 0.66, 5.6, 64, 1, true), std({ map: stripes(), roughness: 0.35 }));
  const glass = mesh(new THREE.CylinderGeometry(0.8, 0.8, 5.7, 64, 1, true), std({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false }));
  const parts = [];
  for (const s of [1, -1]) {
    parts.push(mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.26, 64), chrome, 0, s * 2.86), mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.09, 64), gold, 0, s * 2.7));
    const d = mesh(new THREE.SphereGeometry(0.86, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), chrome, 0, s * 2.98); if (s < 0) d.rotation.x = Math.PI; parts.push(d);
  }
  parts.push(mesh(new THREE.SphereGeometry(0.24, 32, 24), gold, 0, 4.0));
  const pole = put(wrap(drum, glass, ...parts), 1.15, 0, -0.4, 0, 0, -0.1);
  const taken = new Set([1, 4, 5, 9, 14]), CH = 10, N = 20;
  const pills = blocks(N, 1.3, 0.5, 0.16, 0.075, { map: times, cols: 4, rows: 5, fw: 1.3, fh: 0.52, body: { roughness: 0.3, metalness: 0.3 } });
  for (let i = 0; i < N; i++) pills.body.setColorAt(i, new THREE.Color(i === CH ? 0xf0bf3f : taken.has(i) ? 0x15130e : 0x3a3222));
  const gold2 = halo(1.3, 0.5, 0xffc83a), held = new THREE.Matrix4(), p0 = V(0, 0, 0), p1 = V(0, 0, 0), p2 = V(0, 0, 0), back = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qa = new THREE.Quaternion(), s0 = V(1, 1, 1);
  put(ph.group, -2.65, -0.35, 2.1, 0, 0.3, 0.03, 2.75);
  const PL = [[1.15, 0, -0.4, 0, 0, -0.1, 1], [3.3, 0.7, -4.2, 0, 0, -0.22, 1], [1.4, 0.3, -4.6, 0, 0, -0.04, 1.25], [2.5, 0.2, -1.6, 0, 0, -0.16, 0.95], [1.0, 0, -0.2, 0, 0, -0.42, 0.98], [0.9, -0.5, 1.7, 0, 0, -0.1, 1.3]];
  const PN = [[-2.65, -0.35, 2.1, 0, 0.3, 0.03, 2.75], [0.05, -0.1, 2.9, 0, 0.16, 0, 3.75], [-4.3, -1.6, -1.2, 0, 0.7, 0.1, 2.2], [-0.95, -0.1, 2.4, 0, 0.24, 0, 3.45], [-3.0, -0.5, 1.8, 0, 0.42, 0.06, 2.4], [-3.6, -1.6, -2.4, 0, 0.6, 0.1, 2.1]];
  return { g: wrap(pole, ph.group, pills.g, gold2), turn: -0.2, x: 0.43, n: 4, rest: 2, tick(s, { q: v = 0, E = 0, px = 0 }) {
    // in: the pole screws itself down from above and the times wind on. out: they unwind, and it spins back up
    const inn = Math.max(0, E), out = Math.max(0, -E), away = inn + out, grid = near(v, 2), won = near(v, 3), wide = near(v, 4), book = ease(clamp(s - 2));
    show(s); drum.rotation.y = -E * 9 + s * 1.3 + v * 2.6 + px * 0.6;
    go(pole, K(PL, v), 0, away * 13, 0); go(ph.group, K(PN, v > 2 ? late(v, 2) : soon(v, 1)), -inn * 3 - out * 2, -away * 12, 0, 0, inn * 1.6 - out * 1.2, 0); pole.updateMatrix(); back.copy(pole.matrix).invert();
    for (let i = 0; i < N; i++) {
      const me = i === CH, a = (i - CH) * 0.62 + (2 - s) * 0.9 * (1 - grid) + E * 7 + v * 0.5 * (1 - grid) + px * 0.35 + 0.2, r = 1.95 + (me ? 0.45 * ease(clamp(s - 1)) : 0) + away * 7 + wide * 0.8 - near(v, 1) * 0.5, high = 2.35 - i * 0.247, laps = Math.round(((i - CH) * 0.62 + 0.8) / (Math.PI * 2)) * Math.PI * 2;
      held.multiplyMatrices(pole.matrix, pose(Math.sin(a) * r, high, Math.cos(a) * r, 0, a, 0, me ? 1 + 0.3 * ease(clamp(s - 1)) : 1)); held.decompose(p0, q0, s0);
      // step two: the times leave the pole and line up as a day you can read; step three: only yours is left
      const col = i % 4, row = Math.floor(i / 4), lag = ease(clamp(grid * 1.5 - (col + row) * 0.07)); p1.set(-1.95 + col * 1.5, 1.75 - row * 0.86, 2.6 + (me ? 0.5 + book * 0.5 : 0)); qa.identity();
      if (lag) { p2.copy(p1).applyMatrix4(back); const a0 = a - laps, w = a0 + (Math.atan2(p2.x, p2.z) - a0) * lag, d = r + (Math.hypot(p2.x, p2.z) - r) * lag; p0.set(Math.sin(w) * d, high + (p2.y - high) * lag, Math.cos(w) * d).applyMatrix4(pole.matrix); } q0.slerp(qa, lag); let size = s0.x + ((me ? 1.12 + book * 0.14 : 1.04) - s0.x) * lag;
      if (me) { p1.set(1.55, 1.15, 4.3); p0.lerp(p1, won); q0.slerp(qa.setFromEuler(e.set(0, 0.1, -0.05)), won); size += (1.95 - size) * won; } else size *= 1 - won;
      pills.set(i, held.compose(p0, q0, s0.setScalar(Math.max(0.001, size))));
      if (me) { gold2.position.copy(p0); gold2.position.z -= 0.1; gold2.quaternion.copy(q0); gold2.scale.setScalar(Math.max(0.001, size)); }
    }
    gold2.glow((grid * 0.7 + won * 0.8) * (1 - away)); pills.done();
  } };
}

/* KnowCad: a whole manual on a wheel. It spins, stops, and the right page stands up */
export async function knowcad() {
  const [page, found, ...scr] = await Promise.all(['kc-source-1', 'kc-source-2', 'kc-console-0', 'kc-console-1', 'kc-console-2', 'kc-console-3'].map(T));
  const N = 34, w = 2.9, h = 2.0, geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 + 0.75, 0);
  const plain = document.createElement('canvas'); plain.width = 300; plain.height = 260; const g = plain.getContext('2d');
  g.fillStyle = '#e9e6f6'; g.fillRect(0, 0, 300, 260); g.fillStyle = '#b9b2d8'; g.fillRect(24, 24, 90, 12); for (let i = 0; i < 9; i++) g.fillRect(24, 58 + i * 20, 250 - ((i * 53) % 90), 6);
  const pt = new THREE.CanvasTexture(plain); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
  const pages = new THREE.InstancedMesh(geo, std({ map: pt, side: THREE.DoubleSide, roughness: 0.8 }), N); pages.frustumCulled = false;
  const metal = std({ color: 0xbdb4ea, metalness: 1, roughness: 0.2 });
  const hub = mesh(new THREE.CylinderGeometry(0.62, 0.62, w + 0.5, 48), metal); hub.rotation.z = Math.PI / 2;
  const ends = [-1, 1].map((s) => { const m = mesh(new THREE.TorusGeometry(0.95, 0.12, 20, 64), metal, s * (w / 2 + 0.32)); m.rotation.y = Math.PI / 2; return m; });
  const hit = wrap(mesh(new RoundedBoxGeometry(2.36, 3.02, 0.05, 2, 0.02), std({ color: 0xffffff, roughness: 0.7 })), mesh(new THREE.PlaneGeometry(2.3, 2.96), lit({ map: found }), 0, 0, 0.03));
  const wheel = put(wrap(pages, hub, ...ends), 1.3, 0.0, -0.9, 0.12, -0.1, 0);
  const tab = makeTablet({ screen: scr[0], after: scr[1], shadow: false }), show = screens(tab, scr);
  put(tab.group, -1.15, -1.75, 2.3, -0.1, 0.12, 0, 1.75);
  const glow = halo(2.3, 2.96, 0xa28fff); hit.add(glow); glow.position.z = -0.05;
  const WH = [[1.3, 0, -0.9, 0.12, -0.1, 0, 1], [2.9, 2.6, -6.5, 0.12, -0.3, 0, 1], [0.35, -0.2, 0.4, 0.05, 0.3, 0, 1.42], [2.7, -0.9, -4.6, 0.12, -0.3, 0, 1.05], [1.15, -1.5, -0.6, 0.1, 1.15, 0, 1.45]];
  const TA = [[-1.15, -1.75, 2.3, -0.1, 0.12, 0, 1.75], [0.05, -0.1, 2.6, -0.04, 0.14, 0, 2.75], [-3.4, -4.1, 0.6, -0.3, 0.4, 0.1, 1.3], [-1.75, -2.5, 3.3, -0.14, 0.2, 0.03, 1.35], [-1.7, -2.2, 3.1, -0.1, 0.24, 0, 1.45]];
  const HT = [[1.75, 1.45, 1.9, -0.05, -0.1, -0.05, 1], [2.0, 1.5, 2.4, 0, 0, 0, 0.5], [0.5, 1.4, 4.6, -0.2, 0.2, 0, 0.5], [0.75, 0.75, 3.0, -0.02, 0.06, -0.03, 1.62], [0.9, 1.5, 1.6, -0.05, -0.12, 0.05, 0]];
  return { g: wrap(wheel, hit, tab.group), turn: -0.23, x: 0.42, n: 4, rest: 3, tick(s, { q: v = 0, E = 0, py = 0 }) {
    // in: the wheel rolls on from the right, pages flicking. out: it rolls away into the distance
    const inn = Math.max(0, E), out = Math.max(0, -E), fan = near(v, 4), run = v < 2 ? ease(clamp(v - 1)) : 1, one = near(v, 3), front = v < 1 ? 1 - ease(v) : v < 2 ? 0 : ease(clamp(v - 2));
    show(s); go(wheel, K(WH, late(v, 1)), inn * 15 + out * 5, out * 2, -out * 34, 0, 0, 0); wheel.scale.multiplyScalar(Math.max(0.001, 1 - out ** 3)); go(tab.group, K(TA, soon(v, 1)), -inn * 2, -inn * 10 - out * 9, 0, -out * 0.8, inn * 1.2);
    const turn = ease(clamp(s / 3)) * Math.PI * 3 + run * Math.PI * 4 + E * 9 + py * 0.25;
    // step two riffles through the whole manual; at the end the pages open out like a fan
    for (let i = 0; i < N; i++) { const u = i / N, round = u * Math.PI * 2 + turn, open = -1.25 + u * 2.5; pages.setMatrixAt(i, pose(0, 0, 0, round + (open - (round % (Math.PI * 2))) * fan)); }
    pages.instanceMatrix.needsUpdate = true;
    const u = ease(clamp(s - 2)) * clamp(1 - inn * 9) * clamp(1 - out * 2) * front; hit.visible = u > 0.01; const k = K(HT, soon(v, 3)); put(hit, k[0], k[1] - (1 - u) * 0.95, k[2] + (1 - u) * 0.5, k[3], k[4], k[5], Math.max(0.001, k[6] * (0.4 + u * 0.6) * clamp(u * 5))); glow.glow(one * 0.75 * u);
  } };
}

/* Boss Breaker: the game's own dragon, rebuilt in cubes. Each challenge card you throw knocks it apart */
export async function boss() {
  const [data, ...cardsT] = await Promise.all([fetch('assets/site/dragon.json').then((r) => r.json()), ...[1, 3, 4, 5].map((i) => T(`bx-card-${i}`))]);
  const u = 0.142, n = data.px.length, rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ roughness: 0.6, metalness: 0, envMapIntensity: 0.7 }), n); cubes.frustumCulled = false;
  const at0 = data.px.map(([x, y, c, d], i) => { cubes.setColorAt(i, new THREE.Color(`#${c}`).offsetHSL(0, -0.2, -0.02).multiplyScalar(0.86)); return { x: (x - data.w / 2) * u, y: (data.h / 2 - y) * u, d: 0.5 + d * 0.42, a: rnd(i, 1) * 6.283, r: 0.6 + rnd(i, 2) * 2.4, z: 0.5 + rnd(i, 3) * 3, t: (rnd(i, 4) - 0.5) * 5 }; });
  const beast = put(wrap(cubes), 1.2, -0.6, -0.6);
  const cards = cardsT.map((m) => { const b = mesh(new THREE.ExtrudeGeometry(roundedRect(1.75, 2.46, 0.12), { depth: 0.05, bevelEnabled: false }), std({ color: 0x14161f, roughness: 0.5 }), 0, 0, -0.05); return wrap(b, mesh(screenGeometry(1.75, 2.46, 0.12), lit({ map: m }), 0, 0, 0.004)); });
  const HP = 14, bar = new THREE.InstancedMesh(new RoundedBoxGeometry(0.29, 0.34, 0.2, 2, 0.04), std({ roughness: 0.5, envMapIntensity: 0.3 }), HP), red = new THREE.Color(0xd81f08), gone = new THREE.Color(0x3a1108), white = new THREE.Color(0xffe2b0), flash = new THREE.Color(); bar.frustumCulled = false;
  for (let i = 0; i < HP; i++) bar.setMatrixAt(i, pose(1.2 + (i - (HP - 1) / 2) * 0.35, 3.45, 0));
  let was = '';
  const BE = [[1.2, -0.6, -0.6, 0, 0, 0, 1], [0.9, 2.0, -8, 0, -0.2, 0, 1], [0.7, -0.7, 0.6, 0, 0.1, 0, 1.22], [0.5, -0.5, -0.4, 0, 0, 0, 1.05], [0.1, -0.4, -0.4, 0, 0.5, 0, 1.08]];
  const glow = halo(1.75, 2.46, 0xff7a3a); cards[0].add(glow); glow.position.z = -0.12;
  return { g: wrap(beast, bar, ...cards), turn: -0.24, x: 0.42, n: 4, rest: 0, tick(s, { q: v = 0, E = 0 }) {
    // in: the dragon builds itself out of loose blocks. out: it falls apart on the floor
    const inn = Math.max(0, E), out = Math.max(0, -E), hand = near(v, 1), gang = near(v, 3), apart = near(v, 4), duel = near(v, 2);
    const k = Math.floor(clamp(s, 0, 2.999)), f = clamp(s - k), b = (f > 0.35 ? Math.sin(((f - 0.35) / 0.65) * Math.PI) : 0) + inn * 3.2, key = `${b.toFixed(3)} ${out.toFixed(3)} ${apart.toFixed(3)}`;
    go(beast, K(BE, v), f > 0.35 && f < 0.6 ? Math.sin(f * 90) * 0.06 : 0);
    if (key !== was) {
      was = key;
      at0.forEach((o, i) => { const dn = out * out * (9 + o.r * 5); cubes.setMatrixAt(i, m4.compose(at.set(o.x * (1 + out * 0.9) + Math.cos(o.a) * o.r * b, o.y + Math.sin(o.a) * o.r * b - dn, o.z * b + (o.d - 0.7) * apart * 1.7), q.setFromEuler(e.set(o.t * (b + out * 1.5), o.t * (b + out), 0)), sc.set(u * 0.96, u * 0.96, u * o.d * 2 * (1 - apart * 0.5)).multiplyScalar(Math.max(0.001, 1 - inn ** 3)))); });
      cubes.instanceMatrix.needsUpdate = true;
    }
    const left = HP * (1 - (k + clamp((f - 0.35) * 4)) * 0.29), hurt = f > 0.35 ? 1 - (f - 0.35) / 0.65 : 0, show = Math.max(0.001, (1 - hand) * (1 - apart) * (1 - clamp(inn * 6 + out * 2)));
    for (let i = 0; i < HP; i++) { bar.setColorAt(i, i < left ? red : i < left + 4.1 && hurt > 0.02 ? flash.copy(gone).lerp(white, hurt) : gone); bar.setMatrixAt(i, pose(1.0 + (i - (HP - 1) / 2) * 0.35 * (1 + duel * 0.15), 3.45 + duel * 0.35, duel, 0, 0, 0, show * (1 + duel * 0.15))); }
    bar.instanceColor.needsUpdate = bar.instanceMatrix.needsUpdate = true;
    glow.glow(hand * 0.8);
    cards.forEach((m, i) => {
      const j = i - s, fly = (i === k ? clamp(f / 0.4) : i < k ? 1 : 0) * (1 - hand) * (1 - gang), a = clamp(j, 0, 3);   // the front card is thrown, the rest move up
      let x = -2.5 + a * 0.62 + fly * 3.4, y = -1.75 + a * 0.12 + Math.sin(fly * Math.PI / 2) * 1.6, z = 2.8 - a * 0.28 - fly * 2.4, ry = fly * 5, rz = 0.16 - a * 0.13, size = 1 - fly * 0.35;
      const to = (w, X, Y, Z, RY, RZ, Q) => { x += (X - x) * w; y += (Y - y) * w; z += (Z - z) * w; ry += (RY - ry) * w; rz += (RZ - rz) * w; size += (Q - size) * w; };
      const n0 = i - 1.5, w = v * 1.5 + i * Math.PI / 2;
      to(hand, n0 * 1.75 + 0.1, -0.35 - n0 * n0 * 0.22 + (i ? 0 : 0.55), 3.2 + (i ? -i * 0.1 : 0.7), 0.05, -n0 * 0.13, i ? 1 : 1.16);     // a hand of cards, the first one lifted
      const wx = (x - 0.4) / 3.5, wz = (z - 0.6) / 2.9, w0 = Math.atan2(wz, wx), r0 = Math.hypot(wx, wz), wa = w0 + (w - (i > 1 ? Math.PI * 2 : 0) - w0) * gang, wr = Math.max(0.95, r0 + (1 - r0) * gang) + apart * 0.6;
      to(gang, x, Math.sin(w * 2) * 0.7 - 1.2, z, -Math.cos(w) * 0.7, 0, 0.72); if (gang) { const g = clamp(gang * 5); x += (Math.cos(wa) * wr * 3.5 + 0.4 - x) * g; z += (Math.sin(wa) * wr * 2.9 + 0.6 - z) * g; }              // everyone's card, all round one boss
      m.visible = fly < 0.98 && apart < 0.98;
      put(m, x - inn * (8 + i * 2), y - inn * 5 - out * 17 - clamp(apart * 2.4) * 9, z, 0, ry + inn * 3, rz, Math.max(0.001, size));
    });
  } };
}

/* ------------------------------------------------------------------ awards: the photo, and the thing we took home */
function feather(l, r, t, b) {   // how the photo melts into the page on each side (parts of its size)
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'), im = g.createImageData(256, 192);
  for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) { const u = x / 255, v = y / 191, k = ease(clamp(u / l)) * ease(clamp((1 - u) / r)) * ease(clamp(v / t)) * ease(clamp((1 - v) / b)) * 255, i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
async function photo(name, [x, y, w, h], W, color = 0xffffff) {   // the crop, in parts of the picture
  const t = await M(name), H = W * (h * t.image.height) / (w * t.image.width), geo = new THREE.PlaneGeometry(W, H), uv = geo.attributes.uv, a = new Float32Array(uv.array);
  for (let i = 0; i < 4; i++) uv.setXY(i, x + uv.getX(i) * w, 1 - y - h + uv.getY(i) * h);
  geo.setAttribute('uv1', new THREE.BufferAttribute(a, 2));
  const al = feather(0.34, 0.02, 0.14, 0.16); al.channel = 1;
  const m = mesh(geo, lit({ map: t, alphaMap: al, transparent: true, depthWrite: false, color }), 0, 0, -1.5); m.userData.a = W / H; return m;
}
function print(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function headset() {
  const black = std({ color: 0x23252a, roughness: 0.42, metalness: 0.35 }), soft = std({ color: 0x0d0e10, roughness: 0.85 }), steel = std({ color: 0xc9ccd2, metalness: 1, roughness: 0.18 }), g = new THREE.Group();
  const arc = (r, t, m, z) => { const o = mesh(new THREE.TorusGeometry(r, t, 20, 72, Math.PI * 1.06), m); o.rotation.z = -Math.PI * 0.03; o.scale.z = z; return o; };
  g.add(arc(1.32, 0.1, black, 2.6), arc(1.2, 0.09, soft, 2.8));
  for (const s of [-1, 1]) {
    const cup = put(wrap(), s * 1.27, -0.55, 0, 0, 0, s * -0.1);
    const shell = mesh(new THREE.SphereGeometry(0.66, 48, 32), black, s * 0.1); shell.scale.set(0.38, 1.12, 0.95);
    const ring = mesh(new THREE.TorusGeometry(0.4, 0.035, 16, 64), steel, s * 0.33); ring.rotation.y = Math.PI / 2; ring.scale.y = 1.12;
    const pad = mesh(new THREE.TorusGeometry(0.46, 0.19, 24, 64), soft, -s * 0.12); pad.rotation.y = Math.PI / 2; pad.scale.y = 1.14;
    const arm = mesh(new THREE.CapsuleGeometry(0.07, 0.6, 6, 16), steel, s * 0.06, 0.78);
    cup.add(shell, ring, pad, arm); g.add(cup);
  }
  const mic = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.35, -0.85, 0.2), V(-1.25, -1.35, 0.75), V(-0.75, -1.5, 1.15), V(-0.35, -1.45, 1.3)]), 40, 0.045, 12), black);
  g.add(mic, mesh(new THREE.SphereGeometry(0.12, 24, 16), soft, -0.33, -1.45, 1.3));
  return g;
}
function plaque() {
  const face = print(640, 640, (g) => { const s = g.createRadialGradient(260, 220, 40, 320, 320, 330); s.addColorStop(0, '#ffffff'); s.addColorStop(1, '#c6cfdf'); g.fillStyle = s; g.fillRect(0, 0, 640, 640); g.fillStyle = '#1c3f7d'; g.font = '700 54px Atk'; g.fillText('Dell InnovateFest', 320, 215); g.font = '800 128px Archivo'; g.fontStretch = 'condensed'; g.fillText('2ND', 320, 345); g.fillText('RUNNER-UP', 320, 455); });
  const disc = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.34, 96), std({ color: 0xdfe9ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.72 })); disc.rotation.x = Math.PI / 2;
  return wrap(disc, mesh(new THREE.CircleGeometry(1.32, 96), std({ map: face, roughness: 0.25 }), 0, 0, 0.18), mesh(new THREE.TorusGeometry(1.5, 0.05, 20, 128), std({ color: 0xffffff, metalness: 1, roughness: 0.08 }), 0, 0, 0.16), mesh(new RoundedBoxGeometry(1.9, 0.3, 0.9, 4, 0.08), std({ color: 0x15171c, metalness: 0.6, roughness: 0.25 }), 0, -1.58, 0));
}
function cube() {
  const mark = print(512, 512, (g) => { g.fillStyle = '#fff'; g.font = '800 190px Archivo'; g.fontStretch = 'condensed'; g.fillText('1ST', 256, 250); g.font = '700 46px Atk'; g.fillText('Autodesk Hackathon', 256, 330); g.fillText('2026', 256, 386); });
  const glass = std({ color: 0x9fc4ff, roughness: 0.02, metalness: 0.25, transparent: true, opacity: 0.24, depthWrite: false }), s = 2.1, outer = new RoundedBoxGeometry(s, s, s, 5, 0.09), inside = mesh(outer, glass.clone()); inside.material.side = THREE.BackSide; inside.renderOrder = 1;
  const text = mesh(new THREE.PlaneGeometry(1.9, 1.9), lit({ map: mark, transparent: true, depthWrite: false, side: THREE.DoubleSide })); text.renderOrder = 2;
  const out = mesh(outer, glass); out.renderOrder = 3;
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s - 0.05, s - 0.05, s - 0.05)), new THREE.LineBasicMaterial({ color: 0xdcebff, transparent: true, opacity: 0.8 }));
  return wrap(inside, text, out, lines);
}
// The photo fills the right of the screen, edge to edge, whatever the screen's shape; on a phone it fills the top.
// `mid` is where the people are across the picture, so a phone keeps them in the middle.
const AW = { sb: ['sb-award-dim', [0.1, 0, 0.8, 1], headset, -0.45, 0.55, 0.62, -0.155, -2.3, 0.7], mt: ['mt-stage', [0.05, 0.185, 0.82, 0.805], plaque, 0.3, 0.48, 0.67], kc: ['kc-cubes', [0.1, 0, 0.8, 1], cube, 0.5, 0.52, 0.67, -0.27, -2.9, 0.7], me: ['me', [0, 0.02, 1, 0.9], null, 0, 0.5, 0.5], booth: ['booth', [0.02, 0, 0.96, 1], null, 0, 0.5, 0.67], win: ['kc-win', [0.1, 0, 0.88, 1], null, 0, 0.6, 0.52] };
export const award = async (which) => {
  const [name, crop, make, tilt, mid, wide, hx, hy = -2.75, k0 = 0.8] = AW[which], pic = await photo(name, crop, 1), hold = make ? wrap(make()) : wrap(), a = pic.userData.a;
  return { g: wrap(pic, hold), turn: 0, n: 2, rest: 0, award: true, tick(s, { px = 0, py = 0, d = 0, yaw = 0, halfW = 8.6, small = false }) {
    const VH = 11.53, VW = halfW * 2.15, w = small ? VW * 1.2 : Math.min(VH * 1.03 * a, VW * wide), h = w / a, far = Math.abs(d), here = 1 - ease(clamp(far * 1.9 - 0.1));   // the view, at the photo's depth
    pic.material.opacity = here; pic.visible = here > 0.003; pic.scale.setScalar(w * (1 + d * 0.07));   // the photo settles in and the last one lets go, in place
    pic.position.set((small ? (0.5 - mid) * w : VW / 2 - w / 2 + 0.05) - px * 0.12, small ? VH / 2 - h / 2 - 0.6 : which === 'sb' ? 0.22 : (VH - h) * 0.12, -1.5);
    const k = small ? k0 * 0.62 : k0, x = small ? halfW - 1.3 : hx ? hx * halfW : halfW - w * 0.8 + 1.5, y = small ? VH / 2 - h - 0.35 : hy, g = ease(clamp(far * 2)); hold.visible = far < 0.5;
    // the headset is lowered in, the plaque spins like a coin, the glass cube tumbles
    if (which === 'sb') put(hold, x, y + (d > 0 ? g * 11 : -g * 10), 2, 0.08 - py * 0.25 + d * 0.8, tilt + px * 0.6 + yaw * 2 + s * Math.PI * 2, d * 0.7, k);
    else if (which === 'mt') put(hold, x, y - g * 8, 2, 0.08 - py * 0.25, tilt + px * 0.6 + yaw * 2 + s * Math.PI * 2 - d * 12, 0, k);
    else put(hold, x - g * 12, y - g * 3, 2 + g * 3, 0.08 - py * 0.25 - d * 4, tilt + px * 0.6 + yaw * 2 + s * Math.PI * 2 - d * 3, d * 5, k);
  } };
};
// everything we took home, side by side: each comes in from its own side and leaves the same way
export async function prizes() {
  const three = [headset(), plaque(), cube()].map((o) => wrap(o)), AT = [[-2.9, 1.35, 0.95, 0.5, 9, 7], [2.5, 1.55, 1, -0.28, 12, 0], [0.2, -2.1, 1.02, 0.6, 3, -10]];
  return { g: wrap(...three), turn: 0, x: 0.42, n: 2, rest: 0, tick(s, { E = 0, px = 0, py = 0 }) {
    three.forEach((o, i) => { const [x, y, k, t, fx, fy] = AT[i], e = Math.abs(E), late = e * (1 + i * 0.25); put(o, x + fx * late * (i ? 1 : -1), y + fy * late, i * 0.4, 0.1 - py * 0.2 + E * 1.2, t + px * 0.5 + s * Math.PI * 2 + E * 3, i === 2 ? E : 0, k); });
  } };
}
// Puts a project's object on the stage: where it stands and how big. It has left by the time the next one comes, so two never share the stage. How it comes, goes and moves in between is its own.
export function seat(it, d, v, view) {
  const { small, halfW, px, py, yaw, room } = view, far = Math.abs(d), E = Math.sign(d) * clamp((far - 0.03) / 0.49) ** 1.5;
  it.g.visible = far < 0.52; if (!it.g.visible) return;
  // on a phone it has the room between the menu and the words: as wide as the screen, but no taller than that
  // (room: that space in the scene's own units, [middle, height]; engine.js measures it, because some words are longer than others)
  it.g.scale.setScalar(small ? Math.min(halfW * 1.78 / 9.4, 0.52, room[1] / 7.4) : Math.min(1, halfW / 8.6));
  it.g.position.set(small ? 0 : halfW * (it.x + 0.02), small ? Math.max(2.3, room[0]) : 0, 0);
  it.g.rotation.set(-py * 0.05, it.turn + px * 0.13 + yaw, 0);
  it.tick(it.s, { ...view, d, q: v, E });
  if (!it.trick) return false;
  const k = it.trick, t = ((k.from ||= view.now), (view.now - k.from) / 1400);
  if (t >= 1) { it.trick = null; return true; }   // one more frame, to put it back
  TRICKS[k.name]?.(it.g, t); return true;
}
// five quick presses (extras.js): t goes from 0 to 1, and at both ends the object is exactly where it was
const round = (t) => ease(t) * Math.PI * 2;
const TRICKS = {
  cue(g, t) { g.rotation.z -= round(t); },
  signalbridge(g, t) { const k = 1 - t; g.position.x += Math.sin(t * 75) * 0.14 * k; g.rotation.z += Math.sin(t * 60) * 0.05 * k; },
  meant(g, t) { g.position.y += Math.abs(Math.sin(t * Math.PI * 3)) * 1.1 * (1 - t); },
  bhai(g, t) { g.rotation.y += round(t) * 3; },
  knowcad(g, t) { g.rotation.x += round(t); },
  boss(g, t) { const k = Math.sin(t * Math.PI); g.scale.multiplyScalar(1 + k * 0.16); g.position.x += Math.sin(t * 90) * 0.12 * k; g.rotation.z += Math.sin(t * 70) * 0.05 * k; },
};
