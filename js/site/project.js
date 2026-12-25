// One project's page. The whole page is one stage, like the homepage: every stop says one thing, the words stay on
// the left, the picture stays on the right, and one spring carries all of it from the first stop to the last.
import { $, $$, clamp, createDeck, poke, jumpDeck, nextDeck, spot } from './engine.js';
import * as O from './objects.js';
import { projectStops } from './pages.js';
import { pressed } from './extras.js';
import { sound } from './sound.js';
export function project(id, { start = 0, quiet = false, onPast } = {}) {
const { me, next, stops, tabs, N } = projectStops(id), isCue = me.id === 'cue';
const video = isCue ? $('#film') : null;

const pick = $$('[data-pic]'), pics = $$('.pics img'), marks = $$('.idx button');
const choose = (i) => { pick.forEach((a, j) => a.toggleAttribute('aria-current', j === i)); pics.forEach((a, j) => a.classList.toggle('on', j === i)); };
pick.forEach((b, i) => ['pointerenter', 'focus', 'click'].forEach((t) => b.addEventListener(t, () => choose(i))));

// the stops the object stands at, as runs: between runs it leaves over the top and comes back from below
const runs = []; stops.forEach((s, i) => { if (!s.obj) return; const r = runs.at(-1); if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]); });
const away = (p) => runs.map(([a, b]) => (p < a ? a - p : p > b ? b - p : 0)).reduce((m, d) => (Math.abs(d) < Math.abs(m) ? d : m), 9);
// which scene the object is in, read off the scroll; past the end of a run it holds the last one while it leaves
const sceneAt = (p) => { const [a, b] = runs.reduce((m, r) => { const far = ([u, w]) => Math.max(u - p, p - w, 0); return far(r) < far(m) ? r : m; }), x = clamp(p, a, b), i = Math.min(Math.floor(x), Math.max(a, b - 1)), f = x - i, s0 = stops[i].scene || 0, s1 = stops[Math.min(b, i + 1)].scene || 0; return s0 + (s1 - s0) * f; };
const lightI = [...$('.amb').children].map((el) => (el.dataset.i ? +el.dataset.i : -1));
let own = null;
const deck = createDeck({ n: N, start: Math.min(start, N), quiet, onPast, needs: (i) => (stops[i].obj ? me.make : stops[i].item ? `award-${stops[i].item}` : null), video, videoLight: isCue ? $('.amb canvas') : null, videoUntil: runs[0][1] + 0.6,
  lightAt: (i, p) => (lightI[i] < 0 ? 1 : clamp(1 - Math.abs(lightI[i] - p)) ** 0.8),
  onStop(n) {
    marks.forEach((m, i) => m.toggleAttribute('aria-current', n >= tabs[i].from && n <= tabs[i].to));
    if (own && stops[n].obj) poke(deck, own, stops[n].state ?? own.rest);
    $$('.told').forEach((t) => { t.textContent = ''; }); spot.note(n);
  },
  place(it, i, view) {
    const { p } = view;
    if (it.award && view.rise && i !== Math.round(p)) { it.g.visible = false; return false; }
    if (it.award) { const d = i - p + view.rise; it.g.visible = Math.abs(d) < 0.995; if (it.g.visible) { it.g.scale.setScalar(1); it.tick(it.s, { ...view, d }); } return false; }
    return O.seat(it, away(p) + view.rise, sceneAt(p), view);
  },
  onTap() { const it = deck.items[deck.cur]; if (it?.award) { poke(deck, it); pressed(deck, it, 'award'); } else if (stops[deck.cur].obj) act(); else if (pics.length) choose((pics.findIndex((m) => m.classList.contains('on')) + 1) % pics.length); } });
const act = () => { if (isCue) nextDeck(video); poke(deck, own); pressed(deck, own, me.id); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (!b) return;
  const a = b.dataset.do, told = b.parentElement.nextElementSibling; told.textContent = ''; if (a !== 'act') sound(me.id);
  if (a === 'act') act(); else if (/^deck/.test(a)) jumpDeck(video, +a.slice(4)); else if (isNaN(a)) told.textContent = a; else poke(deck, own, +a);
}, { signal: deck.signal });
deck.begin(stops.map((s, i) => (i ? s.item && `award-${s.item}` : me.make))); own = deck.items[0] ?? null;
const ready = (async () => {
  const rest = stops.map((s, i) => s.item && (() => deck.add(i, `award-${s.item}`, () => O.award(s.item))));
  own = await deck.add(0, me.make, () => O[me.make]($('#film')));
  if (stops[deck.cur].obj) poke(deck, own, stops[deck.cur].state ?? own.rest);
  await Promise.all([...rest.map((add) => add && add()), ...pics.map((m) => m.decode().catch(() => {}))]);
  return true;
})();
return { deck, ready, me, next, atStart: () => deck.cur === 0, atEnd: () => deck.cur === N, leave() { deck.close(); } };
}
