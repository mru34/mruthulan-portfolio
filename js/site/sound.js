// Small sounds, made by the browser itself (no files). Off until somebody turns them on with the speaker in the menu, and only
// ever an answer to a press or a key: nothing here plays by itself. The choice is kept for the next visit.
let ctx = null, on = false, hiss = null;
try { on = localStorage.sound === 'on'; } catch { /* no storage */ }
const button = () => document.querySelector('.snd');
const label = () => { const b = button(); if (!b) return; b.setAttribute('aria-pressed', on); b.title = on ? 'Turn sounds off' : 'Turn sounds on'; };
const wake = () => {
  if (!ctx) {
    ctx = new AudioContext(); hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
};
const out = (at, long, loud) => { const g = ctx.createGain(), t = ctx.currentTime + at; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); g.connect(ctx.destination); return [g, t]; };
const tone = (from, to, long, loud = 0.08, at = 0, type = 'sine') => { const [g, t] = out(at, long, loud), o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long); o.connect(g); o.start(t); o.stop(t + long); };
const noise = (freq, long, loud = 0.1, at = 0, to = freq) => { const [g, t] = out(at, long, loud), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = hiss; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + long); n.connect(f).connect(g); n.start(t); n.stop(t + long); };
const SOUNDS = {
  flap: () => { noise(1900, 0.045, 0.22); noise(900, 0.05, 0.14, 0.03); },
  flaps: () => { for (let i = 0; i < 7; i++) noise(1500 + Math.random() * 900, 0.04, 0.13, i * 0.045); },
  cue: () => noise(500, 0.26, 0.16, 0, 2600),                                             // a slide goes past
  signalbridge: () => { tone(620, 640, 0.09, 0.07); tone(930, 940, 0.16, 0.07, 0.08); },  // a message arrives
  meant: () => { noise(2400, 0.03, 0.16); tone(330, 320, 0.12, 0.08, 0.01, 'triangle'); },  // a key goes down
  bhai: () => { noise(4600, 0.05, 0.16); noise(5600, 0.06, 0.16, 0.11); },                // scissors
  knowcad: () => { for (let i = 0; i < 4; i++) noise(2600 + i * 300, 0.05, 0.1, i * 0.06); },  // pages
  boss: () => { tone(170, 45, 0.24, 0.3); noise(700, 0.1, 0.2); },                        // a hit
  award: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.4, 0.05, i * 0.07, 'triangle')),
};
export const sound = (name) => { if (!on) return; try { wake(); SOUNDS[name]?.(); } catch { /* no audio here */ } };
document.addEventListener('click', (e) => { if (!e.target.closest('.snd')) return; on = !on; try { localStorage.sound = on ? 'on' : 'off'; } catch { /* no storage */ } label(); sound('flaps'); });
label();
