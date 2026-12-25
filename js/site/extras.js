// What is there for whoever keeps playing: five quick presses on anything on the stage and it does something it normally would not.
import { $, still } from './engine.js';
import { sound } from './sound.js';
const WORDS = {
  cue: 'Do a barrel roll.', signalbridge: 'Okay, okay. One message at a time.', meant: 'Boing.', bhai: 'Hold still, please.',
  knowcad: 'You’ve lost my page.', boss: 'Now you’ve made it angry.', award: 'Five taps. You deserve one too.',
};
let last = '', times = [];
// a line at the top of the stage for a moment
export function wink(text) {
  $('.wink')?.remove(); const el = document.createElement('p'); el.className = 'wink'; el.setAttribute('role', 'status'); $('.stage')?.append(el);
  el.textContent = text; setTimeout(() => el.remove(), 2600);
}
function confetti() {
  if (still.matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 32; i++) {
    const el = document.createElement('i'), a = (i / 32) * Math.PI * 2, far = 120 + Math.random() * 220; el.style.background = ['#e8b64c', '#f6f5f2', '#b9553a', '#4cad86'][i % 4]; box.append(el);
    el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far - 90}px) rotate(${far}deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(a) * far * 1.2}px,${Math.sin(a) * far + 260}px) rotate(${far * 3}deg)`, opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' });
  }
  $('.stage').append(box); setTimeout(() => box.remove(), 1600);
}
// five presses on the same thing, none more than 0.7 s after the one before
export const fifth = (name) => {
  const t = performance.now(); if (name !== last || t - (times.at(-1) || 0) > 700) times = [];
  last = name; times.push(t); if (times.length < 5) return false; times = []; return true;
};
// somebody pressed the object (or its button): its sound, and on the fifth press its trick (TRICKS in objects.js)
export function pressed(deck, it, name) {
  sound(name); if (!it || !fifth(name)) return;
  wink(WORDS[name]); if (name === 'award') { confetti(); return; }
  if (!still.matches) { it.trick = { name, from: 0 }; deck.ticker.invalidate(); }
}
