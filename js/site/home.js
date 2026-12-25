// The homepage: the name, six projects and three awards on one stage.
import { Vector2 } from 'three';
import { $, $$, clamp, createDeck, poke, nextDeck, spot } from './engine.js';
import { createBoard } from './board.js';
import * as O from './objects.js';
import { P, A } from './data.js';
import { ways } from './pages.js';
import { sound } from './sound.js';
import { pressed, fifth, wink } from './extras.js';
export function home({ start = 0, quiet = false, onStep } = {}) {
const amb = $('.amb'), video = $('#film'), small = innerWidth <= 820, L = P.length, N = L + A.length + 1;
const idx = $('.idx'), marks = $$('button', idx);
let board = null, last = null;
// the name opens as flaps drawn by the page itself (css/site.css), which need nothing loaded. The 3D board takes their place
// once they have all landed, or as soon as somebody does anything
const root = document.documentElement, flaps = $('.flaps'); let opening = Boolean(flaps) && !quiet && !start;
const opened = () => { if (!opening || !board) return; opening = false; const out = () => { flaps.remove(); root.classList.remove('opening', 'falling'); deck.done(3); };
  if (deck.p > 0.002) out(); else flaps.animate({ opacity: [1, 1, 0] }, { duration: 420, fill: 'forwards' }).finished.then(out, out); deck.ticker.invalidate(); };
if (!opening) { flaps?.remove(); root.classList.remove('opening', 'falling'); }
const names = ['board', ...P.map((p) => p.make), ...A.map((a) => `award-${a.k}`), 'sign'];
const deck = createDeck({ n: N, start, quiet, needs: (i) => names[i], video, videoFrom: 0.02, videoLight: amb.children[1],
  lightAt: (i, p) => clamp(1 - Math.abs(i - p)) ** 0.8,
  onWords(p, show, ahead) { show(idx, clamp(p * 2 - 0.6), ahead); },
  onStop(n) { marks.forEach((m, i) => m.toggleAttribute('aria-current', i === (n === N ? L + 1 : Math.min(n - 1, L))));
    if (last) spell(n === N ? 'EMAIL ME' : null); if (n) typed.clear(); spot.note(n); },
  place(it, i, view) {
    const { small, halfW, p, px, py, yaw, now, ms, rise } = view, here = Math.round(p);
    // changing pages: only what is on screen leaves, and only what was asked for arrives; the two signs hang from above
    if (rise && i !== here) { it.g.visible = false; return false; }
    const d = i - p + (i === 0 || i === N ? -Math.abs(rise) : rise); it.g.visible = Math.abs(d) < 0.995;
    if (!it.g.visible) return false;
    if (i === N) {   // the last scene: the same flaps, now a sign that spells whichever way you point at
      const s = Math.min((small ? 1.72 : 1.12) * halfW / last.size.w, 5 / last.size.h);
      it.g.scale.setScalar(s); it.g.position.set(0, (small ? 1.9 : 1.55) - d * 16, 0); it.g.rotation.x = d * 0.9; last.lean(px + yaw * 3, py);
      return last.update(now, ms);
    }
    if (i === 0) {
      if (opening) { if (p < 0.002) { it.g.visible = false; return false; } opened(); }
      const s = Math.min((small ? 1.72 : 1.5) * halfW / board.size.w, 5 / board.size.h);
      it.g.scale.setScalar(s); it.g.position.set(0, (small ? 1.5 : 1.35) - d * 14, 0); it.g.rotation.x = d * 0.9; board.lean(px + yaw * 3, py);
      return board.update(now, ms);
    }
    if (it.award) { it.g.scale.setScalar(1); it.tick(it.s, { ...view, d }); return false; }
    return O.seat(it, d, 0, view);
  },
  // the flaps turn under a finger or the mouse as it passes over them; a tap ripples out from where it landed
  onTouch(e, kind) { opened(); if (deck.cur !== 0 || !board || typed.n) return; if (kind === 'up') board.hover(-1); else if (e.pointerType !== 'mouse' || kind === 'move') board.hover(tileAt(e)); deck.ticker.invalidate(); },
  onTap(e) { if (deck.cur === N) { last?.ripple(Math.max(0, last.pick(deck.st.camera, tileXY(e)))); sound('flaps'); if (last && fifth('sign')) { spell('  SOON  ', 'SEE YOU '); setTimeout(() => { if (deck.cur === N) spell('EMAIL ME'); }, 2600); } deck.ticker.invalidate(); } else if (deck.cur === 0) { typed.clear(); sound('flaps'); board?.ripple(tileAt(e)); deck.ticker.invalidate(); } else if (small || e.clientX > innerWidth * 0.42) act(); } });
const ndc = new Vector2(), tileXY = (e) => ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / deck.st.view.full) * 2), tileAt = (e) => board.pick(deck.st.camera, tileXY(e));
// null: the sign is blank, waiting for you to arrive. The top row says hello, the bottom row says how.
let said = '';
const spell = (how, top = 'SAYHELLO') => {
  const t = how === null ? ' '.repeat(16) : top + how; if (t === said) return;
  for (let i = 0; i < last.count; i++) if (t[i] !== said[i]) last.type(i, t[i], 1 + (i % 8) * 26 + (i > 7 && !said.trim() ? 260 : 0));
  said = t; deck.ticker.invalidate();
};
$$('.bye .ico').forEach((a, i) => { for (const t of ['pointerenter', 'focus']) a.addEventListener(t, () => { if (last && deck.cur === N) spell(ways[i][2]); }); });
const act = () => { const i = deck.cur, it = deck.items[i]; if (i === 0) board?.ripple(0); else { if (i === 1) nextDeck(video); poke(deck, it); if (i < N) pressed(deck, it, P[i - 1]?.id || 'award'); } deck.ticker.invalidate(); };
document.addEventListener('click', (e) => { const t = e.target.closest('[data-to]'); if (!t && e.target.closest('[data-act]')) act(); }, { signal: deck.signal });

/* the name is a keyboard's worth of flaps: type, and it spells it; stop, and it turns back into the name */
// some words get an answer: nine letters, then seven, then six (on a computer the last two share a row)
const ANSWERS = { HIRE: ['GOOD IDEA', '  EMAIL', ' ME   '], HELLO: ['HEY THERE', 'NICE TO', 'MEET U'], DRAGON: ['  RAWR   ', ' SCROLL', 'DOWN  '], HAIRCUT: [' BOOKED  ', 'SEE YOU', 'AT 3PM'], MRU: ['THATS ME ', 'SHORTER', 'IS OK '] };
ANSWERS.HIREME = ANSWERS.HIRE; ANSWERS.HI = ANSWERS.HELLO;
const typed = { n: 0, timer: 0, word: '',
  clear() { clearTimeout(this.timer); this.word = ''; if (!this.n || !board) return; this.n = 0; for (let i = 0; i < board.count; i++) board.home(i, 1 + i * 22); deck.ticker.invalidate(); },
  answer(a) { sound('flaps'); [...a.join('')].forEach((ch, i) => board.type(i, ch, 1 + i * 22)); this.n = board.count; wink('You found one.'); this.timer = setTimeout(() => this.clear(), 3400); deck.ticker.invalidate(); },
  key(ch) {
    sound('flap'); this.word += ch.trim();
    if (this.n === 0) for (let i = 1; i < board.count; i++) board.type(i, ' ', i * 14);
    if (this.n >= board.count) { for (let i = 1; i < board.count; i++) board.type(i, ' ', i * 14); this.n = 0; this.word = ch.trim(); }
    board.type(this.n++, ch); this.wait();
  },
  back() { sound('flap'); this.word = this.word.slice(0, -1); board.type(--this.n, ' '); if (this.n === 0) { this.n = 1; this.clear(); } else this.wait(); },
  wait() { clearTimeout(this.timer); const a = ANSWERS[this.word]; this.timer = setTimeout(() => (a && deck.cur === 0 ? this.answer(a) : this.clear()), a ? 1100 : 2600); deck.ticker.invalidate(); } };
addEventListener('keydown', (e) => {
  if (deck.cur !== 0 || !board || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea')) return;
  opened(); const onButton = e.target.closest?.('a,button');
  if (/^[a-z0-9.\-/]$/i.test(e.key)) { typed.key(e.key.toUpperCase()); e.preventDefault(); }
  else if (typed.n && e.key === ' ' && !onButton) { typed.key(' '); e.preventDefault(); }
  else if (typed.n && e.key === 'Backspace') { typed.back(); e.preventDefault(); }
  else if (typed.n && (e.key === 'Escape' || (e.key === 'Enter' && !onButton))) typed.clear();
}, { signal: deck.signal });
// on a phone the keyboard comes up from a hidden field, and what is typed there goes to the board
const field = $('#type');
$('.typeit')?.addEventListener('click', () => { field.value = '-'; field.focus({ preventScroll: true }); });
field?.addEventListener('input', (e) => { if (e.inputType === 'deleteContentBackward') { if (typed.n) typed.back(); } else for (const c of (e.data || '').slice(-1)) if (/[a-z0-9.\-/ ]/i.test(c)) typed.key(c.toUpperCase()); field.value = '-'; });
window.__board = () => board.text();
deck.begin(names); board = deck.items[0]?.board ?? null; last = deck.items[N]?.board ?? null; if (last) { said = last.said || ''; spell(start === N ? 'EMAIL ME' : null); }
const ready = (async () => {
  const sign = deck.add(0, 'board', async () => { await O.myTurn(); const b = await createBoard({ rows: small ? [{ text: 'MRUTHULAN', color: 'gold' }, { text: 'SENTHIL', color: 'white' }, { text: 'NATHAN', color: 'white' }] : [{ text: 'MRUTHULAN', color: 'gold' }, { text: 'SENTHIL NATHAN', color: 'white' }] }); return { g: b.group, board: b }; });
    const named = sign.then((it) => { board = it.board; if (opening) { root.classList.add('falling'); Promise.all(flaps.getAnimations({ subtree: true }).map((a) => a.finished)).catch(() => {}).then(opened); } });
  // asked for in this order: what is on screen first, then the rest
  const all = [...P.map((p, i) => [i + 1, p.make, () => O[p.make](video)]), ...A.map((a, i) => [L + 1 + i, `award-${a.k}`, () => O.award(a.k)]), [N, 'sign', async () => { await O.myTurn(); const b = await createBoard({ rows: [{ text: 'SAY HELLO', color: 'gold' }, { text: 'LINKEDIN', color: 'white' }] }); return { g: b.group, board: b }; }]].sort((a, b) => Math.abs(a[0] - start) - Math.abs(b[0] - start));
  await Promise.all([named, ...all.map((a) => deck.add(...a).then((it) => { onStep?.(); if (a[1] === 'sign') { last = it.board; spell(deck.cur === N ? 'EMAIL ME' : null); } }))]);
  return true;
})();
return { deck, ready, held: (id) => (P[deck.cur - 1]?.id === id), leave() { clearTimeout(typed.timer); if (last) last.said = said; deck.close(); } };
}
