// The moving part, shared by the homepage and the project pages: the scroll picks a stop, one spring carries
// everything there (words, light, 3D), and each object has its own little story carried by a second spring.
import * as THREE from 'three';
import { createStage } from '../3d/stage.js';
import { createTicker } from '../lib/ticker.js';
import { loaded } from './objects.js';
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const spring = (val, vel, to, w, dt) => { const e = Math.exp(-w * dt), d = val - to, c = (vel + w * d) * dt; return [to + (d + c) * e, (vel - w * c) * e]; };
export const STEP = 0.65, still = matchMedia('(prefers-reduced-motion:reduce)');

// The 3D stage: made once, kept for the whole visit. A page change moves its canvas into the new page and swaps who
// drives it, so what stands on the stage never blinks and nothing is built twice.
let core = null;
const kept = new Map(), made = new Map();
export function getCore() {
  if (core) return core;
  const ticker = createTicker(), canvas = $('#three'), c = core = { ticker, canvas, deck: null, px: 0, py: 0 };
  ticker.add((now, ms) => (c.deck ? c.deck.move(now, ms) : false));   // before the stage's own job, so words and 3D agree
  const st = c.st = createStage(canvas, { maxDpr: 2, ticker });
  st.scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 2.3), rim = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-4, 7, 10); rim.position.set(8, 3, -4);
  st.scene.add(key, rim);
  st.add({ update: (now, ms) => (c.deck ? c.deck.draw(now, ms) : false) });
  return c;
}
// an object, made and set up once; asked for again, it is the same one
export const keep3d = (name, make) => { if (!kept.has(name)) kept.set(name, prepare(make).then((it) => { made.set(name, it); return it; })); return kept.get(name); };
async function prepare(make) {
  const { st, ticker } = getCore(), it = await make(); it.s = it.to = it.rest ?? 0; it.v = 0;
  await st.compile(it.g);
  it.g.traverse((o) => { for (const t of [o.material?.map, o.material?.alphaMap]) if (t && !t.isVideoTexture) st.renderer.initTexture(t); });
  while (loaded.length) { st.renderer.initTexture(loaded.pop()); await new Promise((r) => requestAnimationFrame(r)); }
  // drawn once now, into a single pixel: its first real appearance then has nothing left to set up
  st.scene.add(it.g);
  if (it.tick) { it.g.position.set(0, 0, 0); it.g.scale.setScalar(0.55); it.tick(it.s, { px: 0, py: 0, on: 0, d: 0 }); }
  const R = st.renderer; R.setScissorTest(true); R.setScissor(0, 0, 1, 1); R.render(st.scene, st.camera); R.setScissorTest(false);
  it.g.visible = false; st.renderNow(); ticker.invalidate();
  await new Promise((r) => requestAnimationFrame(r));
  return it;
}

// n: the last stop. start: the stop it opens at. quiet: opened from another page, so the warm-up waits until it has settled.
// lightAt(i, p): how much of light i shows. place(it, i, view): where an object stands.
export function createDeck({ n: N, lightAt, place, onStop, onWords, onTap, onTouch, video, videoFrom = -9, videoUntil = 1.6, videoLight, start = 0, quiet = false }) {
  const c = getCore(), { st, ticker } = c, gone = new AbortController(), sig = { signal: gone.signal };
  const stageEl = $('.stage'), track = $('.track'), lights = [...$('.amb').children], says = $$('.say'), dusk = $('.dusk'), rides = $$('.ride').map((el) => [el, +el.dataset.i]), tap = $('.tap');
  let vh = 1, x = start, p = start, v = 0, cur = -1, warm = quiet ? 0 : 14, rise = 0, riseV = 0, riseTo = 0, px = c.px, py = c.py, on = 0, yaw = 0, yawV = 0, drag = null;
  const items = [];
  // While the wheel or a finger moves, the scene follows it without a break. When it stops, the scene carries on to the
  // next stop that way: the stage is pinned, so moving the scrollbar there is not seen, only the glide is.
  let lastY = scrollY, way = 1, rest = 0, held = false, g1 = start;
  const goal = () => { if (still.matches) return Math.round(x); const i = Math.floor(x), f = x - i; return i + f + (f * f * (3 - 2 * f) - f) * 0.7; };
  const land = () => { if (held || gone.signal.aborted) return; const r = Math.round(x), n = Math.abs(x - r) < 0.05 ? r : way > 0 ? Math.ceil(x) : Math.floor(x); if (Math.abs(x - n) > 1e-3) to(n); };
  const read = () => { const y = scrollY; if (y !== lastY) way = y > lastY ? 1 : -1; lastY = y; x = clamp(y / (vh * STEP), 0, N); clearTimeout(rest); rest = setTimeout(land, 250); ticker.invalidate(); };
  const size = () => { vh = stageEl.offsetHeight; track.style.height = `${vh * (1 + N * STEP)}px`; read(); };
  const shown = () => scrollY < vh * (1 + N * STEP);
  const faint = (el, o) => { el.style.opacity = warm ? Math.max(o, 0.004) : o; };   // while loading, hidden things are painted once, too faint to see
  function words() {
    lights.forEach((el, i) => faint(el, lightAt(i, p)));
    says.forEach((el, i) => { const d = i - p, o = clamp(1 - Math.abs(d) * 2.3); el.style.visibility = o || warm ? '' : 'hidden'; faint(el, o); el.style.transform = `translate3d(0,${clamp(d, -1, 1) * 110}px,0)`; });
    for (const [el, i] of rides) { const d = i - p, o = Math.abs(d) < 0.98; el.style.visibility = o || warm ? '' : 'hidden'; el.style.opacity = warm && !o ? 0.004 : 1; el.style.transform = `translate3d(0,${(warm && !o ? 0 : d) * vh * 1.02}px,0)`; }
    if (dusk) faint(dusk, clamp(p - N + 1)); onWords?.(p, faint, warm);
    const n = Math.round(p);
    if (n !== cur) { cur = n; says.forEach((s, i) => { s.inert = i !== n; s.classList.toggle('now', i === n); }); onStop(n); }
  }
  const settle = (it, dt) => {
    if (still.matches) { it.s = it.to; it.v = 0; return false; }
    [it.s, it.v] = spring(it.s, it.v, it.to, 5.2, dt);
    if (Math.abs(it.s - it.to) < 1e-3 && Math.abs(it.v) < 5e-3) { it.s = it.to; it.v = 0; return false; }
    return true;
  };
  const move = (now, ms) => {
    const dt = Math.min(ms, 34) / 1000, g = goal();
    if (still.matches) { p = g; v = 0; } else { g1 += (g - g1) * (1 - Math.exp(-15 * dt)); if (Math.abs(g - g1) < 1e-4) g1 = g; [p, v] = spring(p, v, g1, 8.2, dt); }
    const rest = Math.abs(p - g) < 4e-4 && Math.abs(v) < 2e-3;
    if (rest) { p = g; v = 0; }
    let busy = !rest;
    if (!drag) { [yaw, yawV] = spring(yaw, yawV, 0, 6, dt); if (Math.abs(yaw) < 1e-3 && Math.abs(yawV) < 1e-2) yaw = yawV = 0; else busy = true; }
    if (rise) { [rise, riseV] = spring(rise, riseV, riseTo, riseTo ? 11 : 5.4, dt); if (!riseTo && Math.abs(rise) < 6e-4) rise = riseV = 0; busy = true; }
    for (const it of items) if (it) busy = settle(it, dt) || busy;
    words();
    return busy;
  };
  const draw = (now, ms) => {
    if (!shown()) return false;
    const mouse = !still.matches && (drag || st.pointer.type === 'mouse') && st.pointer.inside, tx = mouse ? st.pointer.nx : 0, ty = mouse ? st.pointer.ny : 0, k = 1 - Math.exp(-ms / 130);
    px += (tx - px) * k; py += (ty - py) * k; on += ((mouse ? 1 : 0) - on) * k; c.px = px; c.py = py;
    const small = innerWidth <= 820, halfW = 5.36 * st.view.w / st.view.h, view = { small, halfW, rise, p, px, py, on, yaw, now, ms };
    let busy = false;
    items.forEach((it, i) => { if (it) busy = place(it, i, view) || busy; });
    return busy || Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002;
  };
  for (const it of st.scene.children) if (it.isGroup) it.visible = false;
  c.deck = { move, draw };
  if (video) {
    let frames = 0; const live = videoLight?.getContext('2d', { alpha: false }); if (live) live.imageSmoothingQuality = 'high';
    const frame = () => { if (gone.signal.aborted) return; if (shown() && p < videoUntil + 0.4 && p > videoFrom - 0.4) { if (live && frames++ % 5 === 0) { live.globalAlpha = frames < 7 ? 1 : 0.22; live.drawImage(video, 0, 0, 5, 3); } ticker.invalidate(); } video.requestVideoFrameCallback?.(frame); };
    video.requestVideoFrameCallback?.(frame);
    const playing = () => { const y = scrollY / (vh * STEP), go = shown() && y < videoUntil && y > videoFrom && !document.hidden; if (go && video.paused && video.src && !still.matches) video.play().catch(() => {}); else if (!go && !video.paused) video.pause(); };
    addEventListener('scroll', playing, { passive: true, ...sig }); document.addEventListener('visibilitychange', playing, sig); video.addEventListener('loadeddata', () => { playing(); ticker.invalidate(); }, sig); playing();
  }
  // a finger or the mouse: a sideways drag turns what is on stage, a tap plays it; up and down still scrolls
  tap.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: yaw, moved: false }; onTouch?.(e, 'down'); ticker.invalidate(); });
  tap.addEventListener('pointermove', (e) => {
    onTouch?.(e, 'move');
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.hypot(dx, e.clientY - drag.y) > 8) { drag.moved = true; tap.setPointerCapture(e.pointerId); }
    if (drag.moved && !still.matches) { yaw = drag.from + clamp(dx / 420, -1.1, 1.1); yawV = 0; ticker.invalidate(); }
  });
  const drop = (e) => { if (!drag || drag.id !== e.pointerId) return; const t = !drag.moved && e.type === 'pointerup'; drag = null; if (t) onTap?.(e); onTouch?.(e, 'up'); ticker.invalidate(); };
  tap.addEventListener('pointerup', drop); tap.addEventListener('pointercancel', drop);
  const to = (n) => scrollTo({ top: n * vh * STEP, behavior: 'instant' });
  addEventListener('keydown', (e) => {
    const s = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (s && scrollY <= vh * STEP * N + 2) { const n = Math.round(x) + s; if (n >= 0 && n <= N) { e.preventDefault(); to(n); } }
  }, sig);
  addEventListener('scroll', read, { passive: true, ...sig });
  addEventListener('touchstart', () => { held = true; }, { passive: true, ...sig });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { held = e.touches.length > 0; clearTimeout(rest); rest = setTimeout(land, 250); }, { passive: true, ...sig }); addEventListener('resize', size, sig); size();
  async function add(i, name, make) {
    const it = await keep3d(name, make);
    if (!gone.signal.aborted) { it.to = it.rest ?? 0; items[i] = it; ticker.invalidate(); }
    return it;
  }
  async function done() {
    if (gone.signal.aborted) return true;
    if (quiet) return true;   // the first page already did this for the whole visit
    // the highlighter is drawn once at full and once half way, unseen, so its first real stroke has nothing to set up
    const root = document.documentElement; root.classList.add('inking');
    for (const step of ['full', 'half', 'full']) { root.dataset.ink = step; for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); }
    delete root.dataset.ink; root.classList.remove('inking');
    while (warm > 0 && !gone.signal.aborted) { await new Promise((r) => requestAnimationFrame(r)); warm--; const home = p; p += warm && p < N ? 0.0006 * (1 + (warm % 3)) : 0; words(); p = home; } words(); return true; }
  window.__m = { get cur() { return cur; }, get rise() { return rise; }, set(n) { p = n; v = 0; words(); st.renderNow(); }, get p() { return p; }, STEP, get vh() { return vh; }, items };
  return { st, ticker, items, add, done, to, signal: gone.signal, 
    // what is already made is on stage at once, in the same frame as the new words
    begin(names) { names.forEach((name, i) => { const it = made.get(name); if (it) { it.to = it.rest ?? 0; items[i] = it; } }); if (quiet) { to(start); read(); words(); } },
    // the page is closing: what is on stage leaves the way it would if you scrolled on
    exit() { riseTo = -0.95; rise = rise || -1e-3; ticker.invalidate(); },
    // straight to a stop, without passing the ones between
    hop(n) { x = p = g1 = n; v = 0; to(n); lastY = scrollY; words(); },
    lift(n) { riseTo = 0; rise = n; riseV = 0; ticker.invalidate(); }, close() { gone.abort(); clearTimeout(rest); if (video) video.pause(); }, get cur() { return cur; }, get p() { return p; }, shown };
}
export const poke = (deck, it, state) => { if (!it) return; it.to = state ?? (it.to >= it.n - 1 ? 0 : it.to + 1); deck.ticker.invalidate(); };
const CUTS = [0, 3.7, 8.1, 12.5, 16.9];   // where each deck begins in assets/site/cue60.mp4
// a server that cannot send part of a file (the local one) leaves a video unable to skip: then it is played from memory
export const jumpDeck = async (video, i) => {
  const s = video.seekable, at = CUTS[i] + 0.05;
  if (video.readyState && !(s.length && s.end(s.length - 1) > at) && !video.src.startsWith('blob:')) {
    const file = await (await fetch(video.src)).blob();
    await new Promise((r) => { video.addEventListener('loadeddata', r, { once: true }); video.src = URL.createObjectURL(file); });
    if (!still.matches) video.play().catch(() => {});
  }
  video.currentTime = at;
};
export const nextDeck = (video) => jumpDeck(video, Math.max(0, CUTS.findIndex((t) => t > video.currentTime + 0.3)));
