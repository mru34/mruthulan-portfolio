// The homepage: the name, six projects and three awards on one stage.
import { Vector2 } from 'three';
import { $, $$, clamp, createDeck, poke, nextDeck } from './engine.js';
import { createBoard } from './board.js';
import * as O from './objects.js';
import { P, A } from './data.js';
import { ways } from './pages.js';
export function home({ start = 0, quiet = false, onStep } = {}) {
const amb = $('.amb'), video = $('#film'), small = innerWidth <= 820, L = P.length, N = L + A.length + 1;
const idx = $('.idx'), marks = $$('button', idx);
let board = null, last = null;
const deck = createDeck({ n: N, start, quiet, video, videoLight: amb.children[1],
  lightAt: (i, p) => (i === 0 ? 1 : i === 1 && p < 1 ? 0.3 + 0.7 * p : clamp(1 - Math.abs(i - p)) ** 0.8),
  onWords(p, faint, warm) { faint(idx, clamp(p * 2 - 0.6)); idx.style.visibility = p < 0.3 && !warm ? 'hidden' : ''; },
  onStop(n) { marks.forEach((m, i) => m.toggleAttribute('aria-current', i === (n === N ? L + 1 : Math.min(n - 1, L))));
    if (last) spell(n === N ? 'EMAIL ME' : null); if (n) typed.clear(); history.replaceState({ stop: n }, ''); },
  place(it, i, view) {
    const { small, halfW, p, px, py, yaw, now, ms, rise } = view, here = Math.round(p), foot = i === 1 && here === 0;
    // changing pages: only what is on screen leaves, and only what was asked for arrives; the two signs hang from above
    if (rise && i !== here && !foot) { it.g.visible = false; return false; }
    const d = i - p + (foot ? Math.abs(rise) : i === 0 || i === N ? -Math.abs(rise) : rise); it.g.visible = Math.abs(d) < 0.995 || (foot && d < 1.75);
    if (!it.g.visible) return false;
    if (i === N) {   // the last scene: the same flaps, now a sign that spells whichever way you point at
      const s = Math.min((small ? 1.72 : 1.12) * halfW / last.size.w, 5 / last.size.h);
      it.g.scale.setScalar(s); it.g.position.set(0, (small ? 1.9 : 1.55) - d * 10, 0); it.g.rotation.x = d * 0.9; last.lean(px + yaw * 3, py);
      return last.update(now, ms);
    }
    if (i === 0) {
      const s = Math.min((small ? 1.72 : 1.5) * halfW / board.size.w, 5 / board.size.h);
      it.g.scale.setScalar(s); it.g.position.set(0, (small ? 1.5 : 1.35) - d * 10, 0); it.g.rotation.x = d * 0.9; board.lean(px + yaw * 3, py);
      return board.update(now, ms);
    }
    if (it.award) { it.g.scale.setScalar(1); it.tick(it.s, { ...view, d }); return false; }
    if (i === 1 && d > 0) {   // Cue waits at the foot of the first screen and comes straight up
      it.g.visible = true; it.g.scale.setScalar(small ? halfW * 1.78 / 9.4 : Math.min(1, halfW / 8.6)); it.g.position.set(small ? 0 : halfW * (it.x + 0.02), (small ? 2.45 : 0) - d * (small ? 6.6 : 6.9), -d * 2); it.g.rotation.set(d * 0.5 - py * 0.05, it.turn + d * 0.7 + px * 0.13 + yaw, 0); it.tick(it.s, { ...view, d });
    } else O.seat(it, d, 0, view);
    return false;
  },
  // the flaps turn under a finger or the mouse as it passes over them; a tap ripples out from where it landed
  onTouch(e, kind) { if (deck.cur !== 0 || !board || typed.n) return; if (kind === 'up') board.hover(-1); else if (e.pointerType !== 'mouse' || kind === 'move') board.hover(tileAt(e)); deck.ticker.invalidate(); },
  onTap(e) { if (deck.cur === N) { last?.ripple(Math.max(0, last.pick(deck.st.camera, tileXY(e)))); deck.ticker.invalidate(); } else if (deck.cur === 0) { typed.clear(); board?.ripple(tileAt(e)); deck.ticker.invalidate(); } else if (small || e.clientX > innerWidth * 0.42) act(); } });
const ndc = new Vector2(), tileXY = (e) => ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / deck.st.view.h) * 2), tileAt = (e) => board.pick(deck.st.camera, tileXY(e));
// null: the sign is blank, waiting for you to arrive. The top row says hello, the bottom row says how.
let said = '';
const spell = (how) => {
  const t = how === null ? ' '.repeat(16) : `SAYHELLO${how}`; if (t === said) return;
  for (let i = 0; i < last.count; i++) if (t[i] !== said[i]) last.type(i, t[i], 1 + (i % 8) * 26 + (i > 7 && !said.trim() ? 260 : 0));
  said = t; deck.ticker.invalidate();
};
$$('.bye .ico').forEach((a, i) => { for (const t of ['pointerenter', 'focus']) a.addEventListener(t, () => { if (last && deck.cur === N) spell(ways[i][2]); }); });
const act = () => { const i = deck.cur, it = deck.items[i]; if (i === 0) board?.ripple(0); else { if (i === 1) nextDeck(video); poke(deck, it); } deck.ticker.invalidate(); };
document.addEventListener('click', (e) => { const t = e.target.closest('[data-to]'); if (!t && e.target.closest('[data-act]')) act(); }, { signal: deck.signal });

/* the name is a keyboard's worth of flaps: type, and it spells it; stop, and it turns back into the name */
const typed = { n: 0, timer: 0,
  clear() { clearTimeout(this.timer); if (!this.n || !board) return; this.n = 0; for (let i = 0; i < board.count; i++) board.home(i, 1 + i * 22); deck.ticker.invalidate(); },
  key(ch) {
    if (this.n === 0) for (let i = 1; i < board.count; i++) board.type(i, ' ', i * 14);
    if (this.n >= board.count) { for (let i = 1; i < board.count; i++) board.type(i, ' ', i * 14); this.n = 0; }
    board.type(this.n++, ch); this.wait();
  },
  back() { board.type(--this.n, ' '); if (this.n === 0) { this.n = 1; this.clear(); } else this.wait(); },
  wait() { clearTimeout(this.timer); this.timer = setTimeout(() => this.clear(), 2600); deck.ticker.invalidate(); } };
addEventListener('keydown', (e) => {
  if (deck.cur !== 0 || !board || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea')) return;
  const onButton = e.target.closest?.('a,button');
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
const names = ['board', ...P.map((p) => p.make), ...A.map((a) => `award-${a.k}`), 'sign'];
deck.begin(names); board = deck.items[0]?.board ?? null; last = deck.items[N]?.board ?? null; if (last) { said = last.said || ''; spell(start === N ? 'EMAIL ME' : null); }
const ready = (async () => {
  await Promise.all([document.fonts.load('800 150px Archivo'), document.fonts.load('700 50px Atk'), deck.st.envReady]);
  const sign = deck.add(0, 'board', async () => { const b = await createBoard({ rows: small ? [{ text: 'MRUTHULAN', color: 'gold' }, { text: 'SENTHIL', color: 'white' }, { text: 'NATHAN', color: 'white' }] : [{ text: 'MRUTHULAN', color: 'gold' }, { text: 'SENTHIL NATHAN', color: 'white' }] }); return { g: b.group, board: b }; });
  const named = sign.then((it) => { board = it.board; $('.flaps')?.remove(); });
  // what is on screen first, then the rest
  const all = [...P.map((p, i) => [i + 1, p.make, () => O[p.make](video)]), ...A.map((a, i) => [L + 1 + i, `award-${a.k}`, () => O.award(a.k)]), [N, 'sign', async () => { const b = await createBoard({ rows: [{ text: 'SAY HELLO', color: 'gold' }, { text: 'LINKEDIN', color: 'white' }] }); return { g: b.group, board: b }; }]].sort((a, b) => Math.abs(a[0] - start) - Math.abs(b[0] - start));
  await Promise.all([named, ...all.map((a) => deck.add(...a).then((it) => { onStep?.(); if (a[1] === 'sign') { last = it.board; spell(deck.cur === N ? 'EMAIL ME' : null); } }))]);
  return true;
})();
return { deck, ready, held: (id) => (P[deck.cur - 1]?.id === id), leave() { clearTimeout(typed.timer); if (last) last.said = said; deck.close(); } };
}
