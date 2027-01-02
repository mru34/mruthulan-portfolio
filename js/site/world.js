// What every page in the studio shares: how the scroll is followed, and the list of numbers that describe a picture.
import { THREE, clamp, mix, smooth, still } from './core.js';

// one picture: where the camera looks (x, y, z), from how far (d), how high (el), from which side (yaw), where that lands on screen (sx, sy), and the light
export const view = () => ({ x: 0, y: 0, z: 0, d: 20, el: 0.15, yaw: 0, sx: 0, sy: 0, near: 0.3, far: 6, f0: 1.3, f1: 1.8, glow: 1, sun: 1.6, env: 0.74, paper: 0.6, floor: 0.26, mir: 0.3, box: 12, ox: -10, oz: 0, rad: 8, dark: false, edge: new THREE.Color(), lit: new THREE.Color() });
const NUM = Object.keys(view()).filter((k) => typeof view()[k] === 'number'), VIA = [new THREE.Color('#2a5fe0'), new THREE.Color('#5f92fb')];
export const blend = (out, a, b, m, e, d) => { out.copy(a).lerp(b, e); if (d) out.lerp(m, 2 * e * (1 - e) * 1.25); return out; }; // light to dark goes through a clear blue, never through grey
export const between = (o, a, b, e, hop = 0) => { for (const k of NUM) o[k] = mix(a[k], b[k], e); o.d = Math.exp(mix(Math.log(a.d), Math.log(b.d), e)) * (1 + Math.sin(clamp(e) * Math.PI) * hop); o.dark = (e < 0.5 ? a : b).dark; const d = a.dark !== b.dark; blend(o.edge, a.edge, b.edge, VIA[0], e, d); blend(o.lit, a.lit, b.lit, VIA[1], e, d); return o; };
export { VIA };

// the 3D takes over from a finished picture of itself (design/stills.mjs), so it starts exactly as in that picture and only then begins to move
export const calm = (st) => smooth((st.open - 0.35) / 1.2);

// the scroll, followed like a weight on a spring: it eases in as well as out
export function mover(el, tall) {
  const secs = [...el.querySelectorAll('main > section')], ins = secs.map((s) => s.querySelector('.in')), dots = [...el.querySelectorAll('.dots a')], n = secs.length;
  const st = { p: 0, q: 0, v: 0, mx: 0, my: 0, dt: 0.016, t: 0, open: 0, hero: 0, fly: 0, tall }; let stops = secs.map(() => [0, 0]), pv = 0, a = 0, b = 0, at = -1, seen = -1, rest = 0;
  const where = (y) => { for (let k = 0; k < n; k++) { const [s, e] = stops[k]; if (y <= e) { if (y >= s || !k) return [k, e > s ? clamp((y - s) / (e - s)) - 0.5 : 0]; const c = stops[k - 1][1]; const f = (y - c) / (s - c), w = stops[k - 1]; return [k - 1 + f, f < 0.5 ? (w[1] > w[0] ? 0.5 : f) : e > s ? -0.5 : f - 1]; } } return [n - 1, 0.5]; };
  const words = () => { ins.forEach((e, k) => { const v = st.tall ? +(Math.round(a) === k) /* css/site.css fades it */ : smooth(1 - (Math.abs(a - k) - 0.1) / 0.26); if (e.v !== v) { e.v = v; e.style.transitionDelay = st.tall && v ? '.07s' : ''; e.style.opacity = v; e.style.visibility = v < 0.01 ? 'hidden' : ''; } }); const k = Math.round(st.p); if (k !== at) { at = k; el.dataset.at = k; dots.forEach((d, i) => (i === k ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'))); } };
  return { st, secs, ins, dots, n, where, get stops() { return stops; },
    measure(vh, tall) { st.tall = tall; stops = secs.map((e) => [e.offsetTop, Math.max(e.offsetTop, e.offsetTop + e.offsetHeight - vh)]); },
    jump(y) { [a, b] = where(y); st.p = still ? Math.round(a) : a; st.q = b; pv = 0; words(); }, // be there already
    middle: (k) => (k ? (stops[k][0] + stops[k][1]) / 2 : 0),
    step(dt, y, mx, my) { st.dt = dt; st.open += dt; if (!still) st.t += dt; if (y !== null) { [a, b] = where(y); rest = y === seen ? rest + dt : 0; seen = y; } st.home = st.tall && rest > 0.12 && Math.round(a) === 0; const go = st.tall && rest > 0.12 ? Math.round(a) : a; /* an upright page can stop anywhere: the 3D then goes on to the nearest step, the page itself stays */ const k2 = still ? 1 : 1 - Math.exp(-dt * 6);
      if (still) { st.p = Math.round(a); pv = 0; } else { const x = st.p - go, e = Math.exp(-8 * dt), j = (pv + 8 * x) * dt; st.p = clamp(go + (x + j) * e, 0, n - 1); pv = (pv - 8 * j) * e; if (Math.abs(st.p - go) < 2e-4 && Math.abs(pv) < 1e-3) { st.p = go; pv = 0; } }
      st.q += (b - st.q) * k2; st.mx += (mx - st.mx) * k2; st.my += (my - st.my) * k2;
      for (const k of ['p', 'q', 'mx', 'my']) if (!Number.isFinite(st[k])) st[k] = 0; if (!Number.isFinite(pv)) pv = 0; // one bad number would otherwise turn every later picture black
      words(); return st.p !== go || (st.tall && rest < 0.2) || Math.abs(b - st.q) + Math.abs(mx - st.mx) + Math.abs(my - st.my) > 0.003 || st.open < 1.5; } };
}
