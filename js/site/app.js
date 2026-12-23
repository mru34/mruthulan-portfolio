// Opens the page the address names, and changes pages without leaving: the 3D stage stays, the words change around it.
// Every page still has its own address, opens on its own, and works with back, forward and open in new tab.
import { $, $$, getCore, keep3d, still } from './engine.js';
import { home } from './home.js';
import { project } from './project.js';
import { about, ABOUT } from './about.js';
import { P, A } from './data.js';
import * as O from './objects.js';
import { homeMain, projectMain, projectStops, aboutMain } from './pages.js';
const root = document.documentElement, main = $('main'), EASE = 'cubic-bezier(.3,.7,.1,1)', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const homeStop = { '': 0, awards: P.length + 1, contact: P.length + A.length + 1, work: 1, experience: 1, results: P.length + 1, wins: P.length + 1, 'work-sb': 2, 'work-mt': 3, 'work-bb': 4, 'work-kc': 5, 'work-bx': 6, ...Object.fromEntries(P.map((p, i) => [p.id, i + 1])) };
// '/' and '/index.html' are the homepage; '/meant.html' (or '/meant') is a project; anything else is a normal link
const parse = (url) => {
  const u = new URL(url, location.href), page = u.pathname.replace(/^\//, '').replace(/\.html$/, '');
  if (u.origin !== location.origin) return null;
  if (page === '' || page === 'index') return { kind: 'home', hash: u.hash.slice(1) };
  if (page === 'about') return { kind: 'about' };
  const p = P.find((q) => q.slug === page);
  return p ? { kind: 'project', id: p.id, hash: u.hash.slice(1) } : null;
};
// the stop an address opens at: /#awards, /meant.html#press
const stopOf = (to) => (to.kind === 'home' ? homeStop[to.hash] ?? 0 : to.kind === 'project' && to.hash ? Math.max(0, projectStops(to.id).stops.findIndex((s) => s.id === to.hash || s.html.includes(`id="${to.hash}"`))) : 0);
getCore();   // throws if the browser gives no WebGL, before anything is touched: start.js then shows the plain page
history.scrollRestoration = 'manual';
let view = null, busy = false;

const dress = (to) => {
  const p = P.find((q) => q.id === to.id);
  document.body.classList.toggle('pg', Boolean(p));
  document.title = p ? `${p.title} — Mruthulan` : to.kind === 'about' ? 'About — Mruthulan' : 'Mruthulan Senthil Nathan';
  root.style.cssText = p ? `--bg:${p.c[2]};--c:${p.c[0]}` : '';
  const work = $('[data-work]'); work.textContent = p ? 'All work' : 'Work'; work.href = `index.html#${p ? p.id : 'cue'}`;
};
function show(to, opts) {
  const canvas = getCore().canvas;
  dress(to);
  if (opts.quiet) {   // coming from another page: this one's words take the old one's place, round the same canvas
    main.innerHTML = to.kind === 'home' ? homeMain() : to.kind === 'about' ? aboutMain() : projectMain(to.id);
    $('#three', main).replaceWith(canvas); if (!opts.flaps) $('.flaps')?.remove();
  }
  // the anchors are for the plain page. Here the browser's own jump to one would nudge the scroll off its stop
  $$('.say[id], .say [id]').forEach((el) => { el.id = ''; });
  if (to.kind === 'home') view = { ...to, ...home(opts) };
  else if (to.kind === 'about') view = { ...to, ...about(opts) };
  else view = { ...to, ...project(to.id, opts) };
}

const play = (el, frames, o) => (el && !still.matches ? el.animate(frames, { easing: EASE, fill: 'backwards', ...o }) : null);
// a copy of what is on screen, left behind to fade while the new page is already in place under it
function ghost(els) {
  const g = document.createElement('div'); g.className = 'ghost'; g.setAttribute('aria-hidden', 'true');
  for (const el of els) { if (!el) continue; const c = el.cloneNode(true); c.inert = true; g.append(c); }
  $$('[id]', g).forEach((n) => n.removeAttribute('id')); return g;
}
const now = () => $('.say.now'), nameOf = (say) => $('.nm', say || document.createElement('i'));

async function cross(change) {
  const fade = { duration: 240, fill: 'both', easing: 'ease-in' }, left = [];
  view.deck.exit();
  for (const el of [now(), $('.idx'), ...$$('.ride')]) left.push(play(el, [{ opacity: el?.style.opacity || 1 }, { opacity: 0 }], fade));
  left.push(play(now()?.firstElementChild, [{ translate: '0 0' }, { translate: '0 -36px' }], fade));
  await wait(still.matches ? 0 : 270);
  const amb = $('.amb'), light = ghost([amb]), was = $('canvas', amb), copy = $('canvas', light);
  if (was) copy.getContext('2d').drawImage(was, 0, 0);
  change(); left.forEach((f) => f?.cancel());
  $('.amb').append(light);
  if (!still.matches) view.deck.lift(0.67);
  [...(now()?.firstElementChild.children || [])].forEach((el, k) => play(el, [{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], { duration: 620, delay: 90 + k * 55 }));
  play($('.idx'), [{ opacity: 0 }, { opacity: $('.idx').style.opacity || 1 }], { duration: 500, delay: 200 });
  const dim = play(light, [{ opacity: 1 }, { opacity: 0 }], { duration: 760, fill: 'both', easing: 'ease-in-out' });
  await Promise.all([dim?.finished, wait(still.matches ? 0 : 760)]); light.replaceWith();
}
// within a page: next door is a glide; further away goes straight there
async function jump(n) {
  if (busy) return; const d = view.deck, far = Math.abs(n - d.p);
  if (far < 1.3) { d.to(n); return; }
  busy = true; try { await cross(() => d.hop(n)); } finally { busy = false; }
}

async function go(url, { push = true, stop } = {}) {
  const to = parse(url), from = view; if (!to || busy) return;
  const start = stop ?? stopOf(to);
  if (push) history.pushState({ stop: start }, '', url);
  busy = true;
  try {
    // the same object is on stage in both: it stays where it is, only the words change
    const held = (from.kind === 'home' && to.kind === 'project' && from.held(to.id) && start === 0) || (from.kind === 'project' && to.kind === 'home' && from.atStart() && homeStop[from.id] === start);
    const nextOne = from.kind === 'project' && to.kind === 'project' && from.atEnd() && from.next.id === to.id;
    if (held || nextOne) {
      const say = now(), nm = nameOf(say), box = nm.getBoundingClientRect(), theme = held ? '' : [...$('.amb').children].at(-1), left = ghost([say, $('.idx')]), light = theme ? ghost([theme]) : null;
      const ghostName = $('.nm', left); ghostName.style.visibility = 'hidden';
      if (held && from.kind === 'project') left.className += ` f-${from.id}`;
      left.lastChild.style.font = getComputedStyle($('.idx')).font;
      from.leave(); show(to, { start, quiet: true });
      if (light) { light.firstChild.style.opacity = 1; $('.amb').append(light); }
      $('.stage').append(left);
      const into = now(), name = nameOf(into), b = name.getBoundingClientRect();
      play(name, [{ transform: `translate(${box.left - b.left}px,${box.top - b.top}px) scale(${box.height / b.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: nextOne ? 900 : 700 });
      [...into.firstElementChild.children].filter((el) => el !== name).forEach((el, i) => play(el, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 130 + i * 55 }));
      play($('.idx'), [{ opacity: 0 }, { opacity: $('.idx').style.opacity || 1 }], { duration: 500, delay: 200 });
      if (nextOne) view.deck.lift(0.67);
      const out = play(left, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'both', easing: 'ease-out' });
      const dim = light && play(light, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, fill: 'both', easing: 'ease-in-out' });
      await Promise.all([out?.finished, dim?.finished, wait(still.matches ? 0 : 750)]); left.remove(); light?.remove();
    } else {
      // anywhere else: what is on stage leaves the way it would if you scrolled on, and the next page arrives from below,
      // while one light turns into the other. Nothing goes blank in between.
      await cross(() => { from.leave(); show(to, { start, quiet: true, flaps: false }); });
    }
    main.focus({ preventScroll: true });
  } finally { busy = false; }
  const mine = view; mine.ready.then(() => wait(250)).then(() => { if (view === mine) return mine.deck.done(); });
}

document.addEventListener('click', (e) => { const t = e.target.closest('[data-to]'); if (t) { e.stopPropagation(); jump(+t.dataset.to); } }, true);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]'), to = a && parse(a.href);
  if (!to || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  e.preventDefault();
  if (to.kind === 'home' && view.kind === 'home') { jump(homeStop[to.hash] ?? 0); return; }
  if (to.kind === view.kind && view.id === to.id) return;
  go(a.href);
});
addEventListener('popstate', async (e) => { while (busy) await wait(40); const to = parse(location.href); if (!to || (to.kind === view.kind && to.id === view.id)) return; go(location.href, { push: false, stop: e.state?.stop }); });

main.tabIndex = -1;
const first = parse(location.href) || { kind: 'home', hash: '' };
const start = history.state?.stop ?? stopOf(first);
// the first load: the page holds still until everything can move without a hitch, with a line to say how far it is
const bar = document.createElement('div'), total = P.length + A.length + 1; let steps = 0, tried = 0;
bar.className = 'load'; bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Loading'); document.body.append(bar);
const hold = (e) => { if (e.type === 'keydown' && !/^(Arrow|Page|Home|End| $)/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.deltaY > 0 || e.type !== 'wheel') tried = performance.now(); };
const HOLD = ['wheel', 'touchmove', 'keydown']; HOLD.forEach((t) => addEventListener(t, hold, { passive: false, capture: true }));
show(first, { start, onStep() { bar.style.setProperty('--done', 0.06 + 0.84 * ++steps / total); } });
if (start) view.deck.to(start);
// the first page also paints one of each kind of thing the project pages show, too faint to see: the browser learns how once
async function rehearse() {
  if (first.kind !== 'home') return view.deck.done();
  const el = document.createElement('div'); el.className = 'pg'; el.setAttribute('aria-hidden', 'true'); el.inert = true; el.style.cssText = 'position:absolute;inset:0;opacity:.004;pointer-events:none';
  el.innerHTML = ['', 'tablet', 'phones'].map((k) => `<div class="ride"><div class="pics ${k}"><img class="on" src="assets/media/meant-shot-1.webp" alt=""></div></div>`).join('') + ['meant', 'boss', 'signalbridge', 'knowcad'].map((k) => `<div class="f-${k}"><div class="did now"><h2>What I built</h2><ul><li style="--k:#e6c765"><span>Aa</span></li></ul></div></div>`).join('')
    // and every project's opening words, a little off their size, the way they arrive
    + P.map((q) => `<div class="f-${q.id}"><div class="say now first" style="transform:translateY(9.5px) scale(.97)"><div>${projectStops(q.id).stops[0].html}</div></div></div>`).join('');
  $('.stage').append(el); el.append(ghost([$('.amb'), now()])); await Promise.all($$('.pics img', el).map((i) => i.decode().catch(() => {})));
  await view.deck.done(); el.replaceWith();
}
// About's own pieces are made with the rest, so the first visit to it has nothing left to build
const spare = async () => { for (const [name, make] of ABOUT) await keep3d(name, make); };
// Cue's film is the biggest file, so it is asked for once the rest is here. Starting to play it costs the browser a few
// frames, so the page waits for its first pictures (not for the whole file), but never long
const film = $('#film');
const roll = () => { film.preload = 'auto'; film.src = film.dataset.src; return Promise.race([wait(2500), new Promise((r) => { film.addEventListener('canplay', r, { once: true }); })]).then(() => wait(120)); };
const loadedAll = Promise.all([view.ready, first.kind === 'home' ? spare() : 0]).then(roll).then(rehearse).catch((e) => { console.error(e); });
// however slow the connection, the page is never held longer than this
window.__ready = Promise.race([loadedAll.then(() => { window.__whole = true; }), wait(12000)]).then(() => {
  HOLD.forEach((t) => removeEventListener(t, hold, { capture: true })); bar.style.setProperty('--done', 1); bar.style.opacity = 0; setTimeout(() => bar.remove(), 600);
  if (performance.now() - tried < 600 && view.kind === 'home' && view.deck.cur === 0) view.deck.to(1);   // they were already trying to scroll
});
// opened on another page first: the homepage's pieces are made one by one, only while nothing is moving
const calm = async () => { let n = 0; while (n < 6) { await wait(60); n = getCore().ticker.running || busy ? 0 : n + 1; } };
window.__ready.then(async () => { if (first.kind === 'home') return; for (const [name, make] of [...P.map((p) => [p.make, () => O[p.make]($('#film'))]), ...A.map((q) => [`award-${q.k}`, () => O.award(q.k)]), ...ABOUT]) { await calm(); await keep3d(name, make); } });
window.__go = go;
