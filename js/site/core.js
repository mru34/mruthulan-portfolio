// Small things every file needs: three.js, a few curves, and how a picture is loaded, drawn and handed to the 3D.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, soft = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const img = (u) => new Promise((ok, no) => { const i = new Image(); i.src = `assets/${u}`; i.decode().then(() => ok(i), no); });
export const canvas = (draw, w = 1600, h = 1000) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }; // drawn by the processor: on the graphics chip a first visit froze for 3 seconds
export const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const cover = (x, i, X = 0, Y = 0, W = 1600, H = 1000, top = 0) => { const s = Math.max(W / i.width, H / i.height), w = W / s, h = H / s; x.drawImage(i, (i.width - w) / 2, (i.height - h) * top, w, h, X, Y, W, H); };
export const card = (x, i, X, Y, W, H, r) => { x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.beginPath(); x.roundRect(X, Y, W, H, r); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(X, Y, W, H, r); x.clip(); cover(x, i, X, Y, W, H); x.restore(); };
export const blank = texture(canvas(() => {}, 4, 4)); // holds a picture's place, so its material is ready before the picture is

// a browser that would have to draw the 3D without a graphics chip gets the plain page instead: this throws, and start.js shows it
export function stage() {
  const R = new THREE.WebGLRenderer({ canvas: document.querySelector('#stage'), antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.debug.checkShaderErrors = false; // checking makes the browser wait for each one
  return { R, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(28, 1, 0.1, 120) };
}
export const sunlight = (scene, pos, power, box = 8, size = 2048) => { const s = new THREE.DirectionalLight('#fff', power); s.position.set(...pos); s.castShadow = true; s.shadow.mapSize.set(size, size); s.shadow.radius = 8; s.shadow.normalBias = 0.03; s.shadow.bias = -0.0003; Object.assign(s.shadow.camera, { left: -box, right: box, top: box * 0.7, bottom: -box * 0.7, near: 1, far: 26 }); scene.add(s); return s; };
