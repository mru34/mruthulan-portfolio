// The About page: Mruthulan's own words, on the same stage as everything else.
import { $, $$, clamp, createDeck, poke, nextDeck } from './engine.js';
import { aboutStops } from './pages.js';
import * as O from './objects.js';
// what stands on the stage at each stop, by the name the engine keeps it under
export const ABOUT = [['award-me', () => O.award('me')], ['prizes', () => O.prizes()], ['award-booth', () => O.award('booth')], ['bhai', () => O.bhai()], ['cue', () => O.cue($('#film'))]];
export function about({ start = 0, quiet = false } = {}) {
  const N = aboutStops - 1, video = $('#film');
  const marks = $$('.idx button');
  const deck = createDeck({ n: N, start: Math.min(start, N), quiet, video, videoFrom: N - 1.6, videoUntil: N + 1, videoLight: $('.amb canvas'),
    lightAt: (i, p) => clamp(1 - Math.abs(i - p)) ** 0.8,
    onStop(n) { marks.forEach((m, i) => m.toggleAttribute('aria-current', i === n)); history.replaceState({ stop: n }, ''); },
    place(it, i, view) {
      if (view.rise && i !== Math.round(view.p)) { it.g.visible = false; return false; }
      const d = i - view.p + view.rise;
      if (it.award) { it.g.visible = Math.abs(d) < 0.995; if (it.g.visible) { it.g.scale.setScalar(1); it.tick(it.s, { ...view, d }); } } else O.seat(it, d, 0, view);
      return false;
    },
    onTap() { const it = deck.items[deck.cur]; if (deck.cur === N) nextDeck(video); poke(deck, it); } });
  deck.begin(ABOUT.map((a) => a[0]));
  const ready = (async () => {
    await Promise.all([deck.st.envReady, document.fonts.load('800 150px Archivo'), document.fonts.load('700 50px Atk')]);
    await Promise.all(ABOUT.map(([name, make], i) => deck.add(i, name, make)));
    return true;
  })();
  return { deck, ready, leave() { deck.close(); } };
}
