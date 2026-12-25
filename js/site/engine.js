// The moving part, shared by the homepage and the project pages: the scroll picks a stop, one spring carries
// everything there (words, light, 3D), and each object has its own little story carried by a second spring.
import * as THREE from 'three';
import { createStage } from '../3d/stage.js';
import { createTicker } from '../lib/ticker.js';
import { loaded, making } from './objects.js';
import { oneByOne } from '../3d/textures.js';
import { FIRST_LIGHT } from './data.js';
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const spring = (val, vel, to, w, dt) => { const e = Math.exp(-w * dt), d = val - to, c = (vel + w * d) * dt; return [to + (d + c) * e, (vel - w * c) * e]; };
// Where somebody is on each page they have opened, for Back and for a reload. It is kept here, not in the browser's
// history: AdBlock adds its whole set of styles to the page again every time a page touches its history, and with a note at every stop (as it
// was) everything got slower the longer somebody stayed.
export const spot = { id: history.state?.id ?? 0, at: new Map(), note(n) { this.at.set(this.id, n); } };
try { spot.at = new Map(JSON.parse(sessionStorage.at || '[]')); if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') spot.at.delete(spot.id); } catch { /* no storage */ }
addEventListener('pagehide', () => { try { sessionStorage.at = JSON.stringify([...spot.at]); } catch { /* no storage */ } });
export const STEP = 0.65, still = matchMedia('(prefers-reduced-motion:reduce)');

// The 3D stage: made once, kept for the whole visit. A page change moves its canvas into the new page and swaps who
// drives it, so what stands on the stage never blinks and nothing is built twice.
let core = null;
const kept = new Map(), made = new Map();
export function getCore() {
  if (core) return core;
  const ticker = createTicker(), canvas = $('#three'), c = core = { ticker, canvas, deck: null, px: 0, py: 0 };
  ticker.add((now, ms) => (c.deck ? c.deck.move(now, ms) : false));   // before the stage's own job, so words and 3D agree
  const st = c.st = createStage(canvas, { maxDpr: 2, ticker }); keepUp(c);
  st.scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 2.3), rim = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-4, 7, 10); rim.position.set(8, 3, -4);
  st.scene.add(key, rim);
  st.add({ update: (now, ms) => (c.deck ? c.deck.draw(now, ms) : false) });
  return c;
}
// Any computer has to keep up. If the frames come too slowly while something moves, the 3D is drawn with fewer points (the words stay
// sharp) until they do. It changes when the scene stands still, or at once if it is really slow. If fewer points do not help, the
// graphics card is not what is slow, and the picture goes back to being sharp.
const SHARP = [2, 1.75, 1.5, 1.25, 1, 0.8, 0.65];
function keepUp(c) {
  const most = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(6.5e6 / (innerWidth * innerHeight))));
  let at = 0, gaps = [], want = false, before = 0, over = false; try { at = +sessionStorage.sharp || 0; } catch { /* no storage */ }
  const steps = [most, ...SHARP.filter((n) => n < most - 0.1)], set = (n) => { at = clamp(n, 0, steps.length - 1); c.st.setDpr(steps[at]); c.st.renderNow(); gaps = []; want = false; try { sessionStorage.sharp = at; } catch { /* no storage */ } };
  set(at);
  c.st.onFrame((now, gap) => {
    const moving = c.deck?.moving();
    if (want && (!moving || want > 45)) { before = want; set(at + 1); return; }
    if (over || !gap || !moving || building || gap > 250) return;
    if (gaps.push(gap) < 40) return;
    const mid = gaps.sort((a, b) => a - b)[20]; gaps = [];
    if (before && mid > before * 0.88) { over = true; set(at - 1); return; }
    before = 0; if (mid > 19 && at < steps.length - 1) want = mid;
  });
}
// an object, made and set up once; asked for again, it is the same one
export const keep3d = (name, make) => {
  if (!kept.has(name)) {
    const job = { name, loads: 0, pics: [] }; job.turn = new Promise((r) => { job.go = r; });
    making.job = job; const made3d = make(); making.job = null;
    const ready = made3d.then((it) => prepare(it, job)).then((it) => { made.set(name, it); return it; });
    kept.set(name, ready); jobs.set(name, job);
    job.over = ready.catch(() => { lost.add(name); }).then(() => { jobs.delete(name); });
    build();
  }
  return kept.get(name);
};
// Until somebody moves, everything is made together: the graphics card prepares it all at the same time, so fourteen objects
// take hardly longer than one. Once the page is in use they are made one by one, and only while nothing is moving.
const sent = new WeakSet(), jobs = new Map(), lost = new Set(), pause = (ms) => new Promise((r) => setTimeout(r, ms)); const root = document.documentElement, frame = () => new Promise((r) => requestAnimationFrame(r)), breathe = () => (used || root.classList.contains('opening') ? frame() : pause(0));
let building = false, used = false, first = false, drawing = false; const drawn = [];
async function build() {
  if (building) return; building = true;
  const c = getCore();
  await Promise.all([c.st.envReady, document.fonts.load('800 150px Archivo'), document.fonts.load('700 50px Atk')]).catch(() => {});
  while (jobs.size) {
    const d = c.deck; used = oneByOne.on ||= Boolean(d?.moving());
    const next = [...new Set([...(d?.order() || []), ...jobs.keys()])].map((n) => jobs.get(n)).find((j) => j && !j.loads && !j.begun);
    if (!next || d?.moving()) { await pause(12); continue; }
    next.begun = true; next.go(); next.over.then(() => c.deck?.grow());
    // the first is the name's board. What comes with it (the graphics card waking up) can hold the whole screen for a moment, so its letters start falling right after that
    if (used || !first) await next.over; else await pause(0);
    if (!first) { first = true; root.classList.add('falling'); }
  }
  building = false;
}
async function prepare(it, job) {
  const { st, ticker } = getCore(), R = st.renderer; it.s = it.to = it.rest ?? 0; it.v = 0;
  const work = it.g.updateMatrixWorld; it.g.updateMatrixWorld = function (f) { if (this.visible) work.call(this, f); };   // what is out of sight costs nothing
  await st.compile(it.g);
  // the pictures go to the graphics card and the object is drawn once, into a single pixel: its first real appearance then has nothing left to set up
  await new Promise((done, fail) => { drawn.push({ name: job.name, run: () => draw().then(done, fail) }); drawNext(); }); return it;
  async function draw() {
    const maps = [...job.pics, ...loaded.splice(0)]; it.g.traverse((o) => { maps.push(o.material?.map, o.material?.alphaMap); });
    let size = 0; for (const t of maps) if (t && !t.isVideoTexture && !sent.has(t)) { sent.add(t); R.initTexture(t); size += (t.image?.width || 0) * (t.image?.height || 0); if (used || size > 2.5e6) { size = 0; await breathe(); } }
    const shown = st.scene.children.filter((o) => o.isGroup && o.visible); shown.forEach((o) => { o.visible = false; });
    st.scene.add(it.g); it.g.visible = true;
    if (it.tick) { it.g.position.set(0, 0, 0); it.g.scale.setScalar(0.55); it.tick(it.s, { px: 0, py: 0, on: 0, d: 0 }); }
    R.setScissorTest(true); R.setScissor(0, 0, 1, 1); R.render(st.scene, st.camera); R.setScissorTest(false);
    it.g.visible = false; shown.forEach((o) => { o.visible = true; }); st.renderNow(); ticker.invalidate();
    await breathe();
  }
}
// one after the other, and whatever is nearest to what is on screen first
async function drawNext() {
  if (drawing) return; drawing = true;
  while (drawn.length) { const o = core.deck?.order() || [], at = (d) => (o.indexOf(d.name) + 1 || 99); drawn.sort((a, b) => at(a) - at(b)); await drawn.shift().run(); }
  drawing = false;
}

// what is painted ahead of time is this faint: less than one step of a screen's brightness, so nobody can see it
// Out of sight the film idles at a sixteenth of its speed instead of stopping: Chrome puts a film that has been stopped for
// a while to sleep, and waking it held the page for a tenth of a second just as it came back into view.
export const run = (video, seen) => { if (!video.src || still.matches) return; video.playbackRate = seen ? 1 : 0.0625; if (video.paused && !document.hidden) video.play().catch(() => {}); };
export const FAINT = 0.0015;
// needs(i): the name of the object that stop i cannot do without. n: the last stop. start: the stop it opens at. quiet: opened from another page, so the warm-up waits until it has settled.
// lightAt(i, p): how much of light i shows. place(it, i, view): where an object stands.
export function createDeck({ n: N, lightAt, place, onStop, onWords, onTap, onTouch, onPast, video, videoFrom = -9, videoUntil = 1.6, videoLight, start = 0, quiet = false, needs = () => null }) {
  const c = getCore(), { st, ticker } = c, gone = new AbortController(), sig = { signal: gone.signal };
  const stageEl = $('.stage'), track = $('.track'), lights = [...$('.amb').children], says = $$('.say'), dusk = $('.dusk'), rides = $$('.ride').map((el) => [el, +el.dataset.i]), tap = $('.tap');
  let vh = 1, full = 1, x = start, p = start, v = 0, cur = -1, warm = -1, rise = 0, riseV = 0, riseTo = 0, px = c.px, py = c.py, on = 0, yaw = 0, yawV = 0, drag = null;
  const items = [];
  // While the wheel or a finger moves, the scene follows it without a break. When it stops, the scene carries on to the
  // next stop that way: the stage is pinned, so moving the scrollbar there is not seen, only the glide is.
  let endAt = 0, gliding = false, lastY = scrollY, turn = scrollY, way = 1, rest = 0, held = false, g1 = start;
  const goal = () => { if (still.matches) return Math.round(x); const i = Math.floor(x), f = x - i; return i + f + (f * f * (3 - 2 * f) - f) * 0.7; };
  const land = () => { if (held || gone.signal.aborted) return; const r = Math.round(x), n = Math.abs(x - r) < 0.05 ? r : way > 0 ? Math.ceil(x) : Math.floor(x); if (Math.abs(x - n) > 1e-3) to(n); };
  // which way somebody is going only changes once they have really turned back: a thumb rolls back a little as it lifts
  const read = () => { const y = scrollY; if ((y - turn) * way > 0) turn = y; else if (Math.abs(y - turn) > Math.max(24, vh * 0.05)) { way = -way; turn = y; } lastY = y; x = clamp(y / (vh * STEP), 0, open); clearTimeout(rest); rest = setTimeout(land, 250); ticker.invalidate(); };
  const size = () => { vh = stageEl.offsetHeight; full = Math.max(vh, $('.amb').offsetHeight); tall(); measure(); read(); };
  // on a phone the words stand under the object: where each stop's begin, so the object can keep clear of them (seat, objects.js)
  let tops = []; const measure = () => { if (innerWidth <= 820) tops = says.map((el) => el.offsetTop); ticker.invalidate(); };
  const room = () => { const i = Math.floor(p), a = tops[i] ?? vh * 0.55, b = tops[i + 1] ?? a, top = a + (b - a) * (p - i), unit = vh / 10.72, from = 66; return [5.36 - (from + top) / 2 / unit, Math.max(1, (top - from) / unit)]; };
  document.fonts.ready.then(() => { if (!gone.signal.aborted) measure(); });
  // The page is only as long as what is ready: it grows as the objects are made. Somebody who scrolls faster than that is
  // carried on as soon as the next one is here, and is never kept longer than four seconds.
  let open = start, target = null, pushed = 0, late = 0;
  const ok = (i) => { const n = needs(i); return !n || made.has(n) || lost.has(n); };
  const tall = () => { track.style.height = `${full + vh * open * STEP}px`; };   // full: the last stop has to be within reach when a phone's address bar is away
  const onward = (n) => { open = Math.min(N, n); tall(); clearTimeout(late); late = 0; const go = pushed && performance.now() - pushed < 4500; pushed = 0; root.classList.remove('filling'); if (go) to(Math.min(open, Math.round(x) + 1)); };
  const grow = () => { if (gone.signal.aborted) return; let n = open; while (n < N && ok(start) && ok(n + 1)) n++; if (n > open) onward(n); };
  const push = () => { if (open >= N || x < open - 0.02) return; pushed = performance.now(); root.classList.add('filling'); late ||= setTimeout(() => { if (!gone.signal.aborted) { onward(open + 1); grow(); } }, 4000); };
  const shown = () => lastY < vh * (1 + N * STEP);
  // only what has changed is written: the browser then has nothing to work out for the stops that are out of sight
  const set = (el, k, to) => { const was = el.was ||= {}; if (was[k] !== to) { was[k] = to; el.style[k] = to; } };
  const show = (el, o, ahead) => { set(el, 'visibility', o || ahead ? 'visible' : 'hidden'); set(el, 'opacity', String(ahead ? Math.max(o, FAINT) : o)); };   // ahead: painted before it is needed (done)
  function words() {
    lights.forEach((el, i) => show(el, lightAt(i, p), warm >= 0 && lightAt(i, warm) > 0));
    says.forEach((el, i) => { const d = i - p, o = clamp(1 - Math.abs(d) * 2.3); show(el, o, i === warm); if (o || i === warm) set(el, 'transform', `translate3d(0,${o ? clamp(d, -1, 1) * 110 : 30.4}px,0)`); });   // 30.4: words between two rows of the screen are drawn another way, which also has to be set up once
    for (const [el, i] of rides) { const at = i - p, d = Math.sign(at) * Math.min(1, Math.abs(at) * 1.9) ** 1.25, o = Math.abs(d) < 0.98; const ahead = i === warm && !o; show(el, +o, ahead); if (o || ahead) set(el, 'transform', `translate3d(0,${(ahead ? 0 : d) * full * 1.02}px,0)`); }
    if (dusk) show(dusk, clamp(p - N + 1)); onWords?.(p, show, warm >= 0);
    const n = Math.round(p);
    if (n !== cur) { cur = n; says.forEach((s, i) => { s.inert = i !== n; s.classList.toggle('now', i === n); }); onStop(n); if (innerWidth <= 820) setTimeout(() => { if (!gone.signal.aborted) measure(); }, 60); }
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
    if (p < N - 0.03 || Math.abs(rise) > 0.05) endAt = 0; else endAt ||= now;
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
    const small = innerWidth <= 820, halfW = 5.36 * st.view.w / st.view.h, view = { small, halfW, room: small ? room() : null, rise, p, px, py, on, yaw, now, ms };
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
    if (s && scrollY <= vh * STEP * N + 2) { const n = Math.round(x) + s; if (n >= 0 && n <= N) { e.preventDefault(); if (n > open) push(); else to(n); } else if (n > N && ended()) { e.preventDefault(); if (!e.repeat) onPast(); } }
  }, sig);
  // onPast: somebody who has arrived at the last stop scrolls on. It takes a new push: what is left of the one that
  // brought them there only gets weaker
  const ended = () => Boolean(onPast) && x > N - 0.02 && endAt > 0 && performance.now() - endAt > 200;
  let was = 0, push0 = 0;
  addEventListener('wheel', (e) => { if (e.ctrlKey) return; const t = performance.now(), fresh = t - was > 140 || e.deltaY > push0 * 1.4 + 2; was = t; push0 = e.deltaY; if (e.deltaY <= 0) return; push(); if (fresh && e.deltaY > 3 && ended()) onPast(); }, { passive: true, ...sig });
  let finger = 0; let past = false; addEventListener('touchstart', (e) => { finger = e.touches[0].clientY; past = ended(); }, { passive: true, ...sig }); addEventListener('touchend', (e) => { if (past && finger - e.changedTouches[0].clientY > 45) onPast(); past = false; }, { passive: true, ...sig }); addEventListener('touchmove', (e) => { if (finger - e.touches[0].clientY > 24) push(); }, { passive: true, ...sig });
  addEventListener('scroll', read, { passive: true, ...sig });
  addEventListener('touchstart', () => { held = true; }, { passive: true, ...sig });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { held = e.touches.length > 0; clearTimeout(rest); rest = setTimeout(land, 250); }, { passive: true, ...sig }); addEventListener('resize', size, sig); size();
  async function add(i, name, make) {
    const it = await keep3d(name, make);
    if (!gone.signal.aborted) { it.to = it.rest ?? 0; items[i] = it; ticker.invalidate(); }
    return it;
  }
  // Everything here has been made, but the browser has not painted the other stops' words and light yet, and the first time
  // costs it a frame or two. So each is painted once, too faint to see, one stop at a time and only while nothing moves;
  // the first page also draws the highlighter full and half way, so its first real stroke has nothing to set up.
  // done(3): the next three only, for the homepage to do while the name is still being looked at.
  const painted = new Set(); let queue = Promise.resolve();
  const done = (most = N + 1) => (queue = queue.then(() => paint(most)));
  async function paint(most) {
    const order = Array.from({ length: N + 1 }, (_, i) => i).sort((a, b) => (a < cur) - (b < cur) || Math.abs(a - cur) - Math.abs(b - cur)).filter((k) => k !== cur && !painted.has(k)).slice(0, most);
    for (const k of order) {
      for (let n = 0; n < 2 && !gone.signal.aborted;) { await pause(30); n = gliding || document.hidden ? 0 : n + 1; }
      if (gone.signal.aborted) return;
      if (k === cur) continue;
      warm = k; root.classList.toggle('inking', !quiet);
      for (const step of quiet ? ['', ''] : ['full', 'half', 'full']) { root.dataset.ink = step; words(); await frame(); if (gliding) break; painted.add(k); }
      root.dataset.ink = ''; root.classList.toggle('inking', false); warm = -1; if (!gone.signal.aborted) words();
    }
  }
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
