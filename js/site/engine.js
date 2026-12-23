// The moving part, shared by the homepage and the project pages: the scroll picks a stop, one spring carries
// everything there (words, light, 3D), and each object has its own little story carried by a second spring.
import * as THREE from 'three';
import { createStage } from '../3d/stage.js';
import { createTicker } from '../lib/ticker.js';
import { loaded, making } from './objects.js';
import { FIRST_LIGHT } from './data.js';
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
export const keep3d = (name, make) => {
  if (!kept.has(name)) {
    const job = { name, loads: 0 }; job.turn = new Promise((r) => { job.go = r; });
    making.job = job; const made3d = make(); making.job = null;
    const ready = made3d.then(prepare).then((it) => { made.set(name, it); return it; });
    kept.set(name, ready); jobs.set(name, job);
    job.over = ready.catch(() => { lost.add(name); }).then(() => { jobs.delete(name); });
    build();
  }
  return kept.get(name);
};
// One object is made at a time: first what this page needs next, and only while nothing on it is moving. So the page can
// be used long before everything is here.
const jobs = new Map(), lost = new Set(); let building = false;
async function build() {
  if (building) return; building = true;
  const c = getCore(), pause = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all([c.st.envReady, document.fonts.load('800 150px Archivo'), document.fonts.load('700 50px Atk')]).catch(() => {});
  while (jobs.size) {
    const d = c.deck, here = [...new Set([...(d?.order() || []), ...jobs.keys()])].map((n) => jobs.get(n)).filter((j) => j && !j.loads);
    if (!here.length || d?.moving()) { await pause(30); continue; }
    here[0].go(); await here[0].over; c.deck?.grow();
  }
  building = false;
}
async function prepare(it) {
  const { st, ticker } = getCore(); it.s = it.to = it.rest ?? 0; it.v = 0;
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

// what is painted ahead of time is this faint: less than one step of a screen's brightness, so nobody can see it
// Out of sight the film idles at a sixteenth of its speed instead of stopping: Chrome puts a film that has been stopped for
// a while to sleep, and waking it held the page for a tenth of a second just as it came back into view.
export const run = (video, seen) => { if (!video.src || still.matches) return; video.playbackRate = seen ? 1 : 0.0625; if (video.paused && !document.hidden) video.play().catch(() => {}); };
export const FAINT = 0.0015;
// needs(i): the name of the object that stop i cannot do without. n: the last stop. start: the stop it opens at. quiet: opened from another page, so the warm-up waits until it has settled.
// lightAt(i, p): how much of light i shows. place(it, i, view): where an object stands.
export function createDeck({ n: N, lightAt, place, onStop, onWords, onTap, onTouch, video, videoFrom = -9, videoUntil = 1.6, videoLight, start = 0, quiet = false, needs = () => null }) {
  const c = getCore(), { st, ticker } = c, gone = new AbortController(), sig = { signal: gone.signal };
  const stageEl = $('.stage'), track = $('.track'), lights = [...$('.amb').children], says = $$('.say'), dusk = $('.dusk'), rides = $$('.ride').map((el) => [el, +el.dataset.i]), tap = $('.tap');
  let vh = 1, x = start, p = start, v = 0, cur = -1, warm = quiet ? 0 : 14, rise = 0, riseV = 0, riseTo = 0, px = c.px, py = c.py, on = 0, yaw = 0, yawV = 0, drag = null;
  const items = [];
  // While the wheel or a finger moves, the scene follows it without a break. When it stops, the scene carries on to the
  // next stop that way: the stage is pinned, so moving the scrollbar there is not seen, only the glide is.
  let gliding = false, lastY = scrollY, way = 1, rest = 0, held = false, g1 = start;
  const goal = () => { if (still.matches) return Math.round(x); const i = Math.floor(x), f = x - i; return i + f + (f * f * (3 - 2 * f) - f) * 0.7; };
  const land = () => { if (held || gone.signal.aborted) return; const r = Math.round(x), n = Math.abs(x - r) < 0.05 ? r : way > 0 ? Math.ceil(x) : Math.floor(x); if (Math.abs(x - n) > 1e-3) to(n); };
  const read = () => { const y = scrollY; if (y !== lastY) way = y > lastY ? 1 : -1; lastY = y; x = clamp(y / (vh * STEP), 0, N); clearTimeout(rest); rest = setTimeout(land, 250); ticker.invalidate(); };
  const size = () => { vh = stageEl.offsetHeight; tall(); read(); };
  // The page is only as long as what is ready: it grows as the objects are made. Somebody who scrolls faster than that is
  // carried on as soon as the next one is here, and is never kept longer than four seconds.
  let open = start, target = null, pushed = 0, late = 0;
  const ok = (i) => { const n = needs(i); return !n || made.has(n) || lost.has(n); };
  const tall = () => { track.style.height = `${vh * (1 + open * STEP)}px`; };
  const root = document.documentElement;
  const onward = (n) => { open = Math.min(N, n); tall(); clearTimeout(late); late = 0; const go = pushed && performance.now() - pushed < 4500; pushed = 0; root.classList.remove('filling'); if (go) to(Math.min(open, Math.round(x) + 1)); };
  const grow = () => { if (gone.signal.aborted) return; let n = open; while (n < N && ok(start) && ok(n + 1)) n++; if (n > open) onward(n); };
  const push = () => { if (open >= N || x < open - 0.02) return; pushed = performance.now(); root.classList.add('filling'); late ||= setTimeout(() => { if (!gone.signal.aborted) onward(open + 1); }, 4000); };
  const shown = () => scrollY < vh * (1 + N * STEP);
  const faint = (el, o) => { el.style.opacity = warm ? Math.max(o, FAINT) : o; };   // while loading, hidden things are painted once, too faint to see
  function words() {
    lights.forEach((el, i) => faint(el, lightAt(i, p)));
    says.forEach((el, i) => { const d = i - p, o = clamp(1 - Math.abs(d) * 2.3); el.style.visibility = o || warm ? '' : 'hidden'; faint(el, o); el.style.transform = `translate3d(0,${clamp(d, -1, 1) * 110}px,0)`; });
    for (const [el, i] of rides) { const d = i - p, o = Math.abs(d) < 0.98; el.style.visibility = o || warm ? '' : 'hidden'; el.style.opacity = warm && !o ? FAINT : 1; el.style.transform = `translate3d(0,${(warm && !o ? 0 : d) * vh * 1.02}px,0)`; }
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
    const rest = Math.abs(p - g) < 4e-4 && Math.abs(v) < 2e-3; gliding = !rest || Boolean(rise) || Boolean(drag);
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
  c.deck = { move, draw, grow, moving: () => gliding, order: () => [target ?? cur, ...Array.from({ length: N + 1 }, (_, i) => i).sort((a, b) => (a < cur) - (b < cur) || Math.abs(a - cur) - Math.abs(b - cur))].map(needs).filter(Boolean) };
  if (video) {
    let frames = 0; const live = videoLight?.getContext('2d', { alpha: false }); if (live) { live.imageSmoothingQuality = 'high'; FIRST_LIGHT.forEach((k, i) => { live.fillStyle = k; live.fillRect(i % 5, Math.floor(i / 5), 1, 1); }); if (video.readyState > 1) live.drawImage(video, 0, 0, 5, 3); }
    const frame = () => { if (gone.signal.aborted) return; if (shown() && p < videoUntil + 0.4 && p > videoFrom - 0.4) { if (live && frames++ % 5 === 0) { live.globalAlpha = frames < 7 ? 1 : 0.22; live.drawImage(video, 0, 0, 5, 3); } ticker.invalidate(); } video.requestVideoFrameCallback?.(frame); };
    video.requestVideoFrameCallback?.(frame);
    const playing = () => { const y = scrollY / (vh * STEP), go = shown() && y < videoUntil && y > videoFrom && !document.hidden; run(video, go); };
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
    if (s && scrollY <= vh * STEP * N + 2) { const n = Math.round(x) + s; if (n >= 0 && n <= N) { e.preventDefault(); if (n > open) push(); else to(n); } }
  }, sig);
  addEventListener('wheel', (e) => { if (e.deltaY > 0 && !e.ctrlKey) push(); }, { passive: true, ...sig });
  let finger = 0; addEventListener('touchstart', (e) => { finger = e.touches[0].clientY; }, { passive: true, ...sig }); addEventListener('touchmove', (e) => { if (finger - e.touches[0].clientY > 24) push(); }, { passive: true, ...sig });
  addEventListener('scroll', read, { passive: true, ...sig });
  addEventListener('touchstart', () => { held = true; }, { passive: true, ...sig });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { held = e.touches.length > 0; clearTimeout(rest); rest = setTimeout(land, 250); }, { passive: true, ...sig }); addEventListener('resize', size, sig); size();
  async function add(i, name, make) {
    const it = await keep3d(name, make);
    if (!gone.signal.aborted) { it.to = it.rest ?? 0; items[i] = it; ticker.invalidate(); }
    return it;
  }
  // the highlighter is drawn once at full and once half way, unseen, so its first real stroke has nothing to set up
  async function ink() {
    root.classList.add('inking');
    for (const step of ['full', 'half', 'full']) { root.dataset.ink = step; for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); }
    delete root.dataset.ink; root.classList.remove('inking');
  }
  async function done() {
    if (gone.signal.aborted) return true;
    if (quiet) {   // the first page did most of this for the whole visit; here the other stops are painted once, unseen, while nothing moves
      for (let n = 0; n < 4 && !gone.signal.aborted;) { await new Promise((r) => setTimeout(r, 50)); n = gliding ? 0 : n + 1; }
      if (gone.signal.aborted) return true;
      warm = 1; words(); for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r)); warm = 0; if (!gone.signal.aborted) words(); return true;
    }
    await ink();
    while (warm > 0 && !gone.signal.aborted) { await new Promise((r) => requestAnimationFrame(r)); warm--; const home = p; p += warm && p < N ? 0.0006 * (1 + (warm % 3)) : 0; words(); p = home; } words(); return true; }
  window.__m = { get cur() { return cur; }, get rise() { return rise; }, set(n) { p = n; v = 0; words(); st.renderNow(); }, get p() { return p; }, get open() { return open; }, STEP, get vh() { return vh; }, items };
  return { st, ticker, items, add, done, to, signal: gone.signal, 
    // what is already made is on stage at once, in the same frame as the new words
    begin(names) { names.forEach((name, i) => { const it = made.get(name); if (it) { it.to = it.rest ?? 0; items[i] = it; } }); if (quiet) { to(start); read(); words(); } grow(); },
    get moving() { return gliding; }, get open() { return open; },
    // a stop further on than the page is long: its object is made next, then the page goes there
    async reach(n) { if (n <= open) return; target = n; root.classList.add('filling'); const t = performance.now(); while (!ok(n) && performance.now() - t < 4000 && !gone.signal.aborted) await new Promise((r) => setTimeout(r, 30)); target = null; root.classList.remove('filling'); if (n > open) { open = n; tall(); } },
    // the page is closing: what is on stage leaves the way it would if you scrolled on
    exit() { riseTo = -0.95; rise = rise || -1e-3; ticker.invalidate(); },
    // straight to a stop, without passing the ones between
    hop(n) { x = p = g1 = n; v = 0; to(n); lastY = scrollY; words(); },
    lift(n) { riseTo = 0; rise = n; riseV = 0; ticker.invalidate(); }, close() { gone.abort(); clearTimeout(rest); clearTimeout(late); root.classList.remove('filling'); if (video) run(video, false); }, get cur() { return cur; }, get p() { return p; }, shown };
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
