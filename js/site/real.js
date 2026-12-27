// Real things: a phone and a laptop, with metal, glass, keys and a status bar, showing the real apps.
import { THREE, RoundedBoxGeometry, canvas, texture, img, blank } from './core.js';
export const metal = (c, r = 0.34) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r }), black = new THREE.MeshPhysicalMaterial({ color: '#050507', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
// only the reflections of a sheet of glass, laid over the picture
export const glass = () => new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.12, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false });
export const lit = () => new THREE.MeshBasicMaterial({ map: blank, toneMapped: false });
export const round = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
export const face = (w, h, r) => { const g = new THREE.ShapeGeometry(round(w, h, r), 16), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; };
export const put = (g, ge, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = false; g.add(o); return o; };

const PW = 1.43, PH = 2.95, frame = new THREE.ExtrudeGeometry(round(PW - 0.05, PH - 0.05, 0.2), { depth: 0.09, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 6, curveSegments: 20 }), rimGeo = face(PW - 0.035, PH - 0.035, 0.212), screenGeo = face(PW - 0.105, PH - 0.105, 0.18);
export function phone(colour = '#8f8b86') {
  const g = new THREE.Group(), m = metal(colour, 0.3), scr = lit(); put(g, frame, m, 0, 0, -0.09); put(g, rimGeo, black, 0, 0, 0.0365, false); put(g, screenGeo, scr, 0, 0, 0.038, false);
  const island = put(g, face(0.36, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: '#000' }), 0, PH / 2 - 0.145, 0.0395, false); island.renderOrder = 1; const gl = put(g, rimGeo, glass(), 0, 0, 0.041, false); gl.renderOrder = 2;
  for (const [x, y, h] of [[-1, 0.86, 0.13], [-1, 0.55, 0.24], [-1, 0.24, 0.24], [1, 0.5, 0.38]]) put(g, new RoundedBoxGeometry(0.03, h, 0.055, 3, 0.012), m, x * (PW / 2 + 0.004), y, -0.045);
  g.userData.screen = scr; return g; }

const LW = 3.86, LH = 2.5;
export function laptop() {
  const g = new THREE.Group(), alu = metal('#c9ccd1', 0.38), keyM = new THREE.MeshPhysicalMaterial({ color: '#17181b', roughness: 0.62 }), base = new THREE.Group(), lid = new THREE.Group(), scr = lit(); g.add(base, lid);
  const slab = put(base, new RoundedBoxGeometry(LW, 0.11, 2.62, 6, 0.05), alu, 0, -0.055, 1.31); slab.receiveShadow = true; put(base, new RoundedBoxGeometry(LW * 0.86, 0.012, 1.18, 3, 0.005), new THREE.MeshPhysicalMaterial({ color: '#0e0f11', roughness: 0.7 }), 0, 0.001, 0.86, false);
  const cap = new RoundedBoxGeometry(1, 0.03, 0.17, 3, 0.012), rows = [14, 14, 14, 13, 12, 9], keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.2, 0.03, 0.165, 3, 0.013), keyM, 80), d = new THREE.Object3D(); let n = 0; const wide = LW * 0.83;
  rows.forEach((c, r) => { let x = -wide / 2; const unit = wide / c; for (let i = 0; i < c; i++) { const sp = r === 5 ? [1, 1, 1, 1.2, 4.6, 1.2, 1, 1, 1][i] / 13 : 1 / c, w = wide * sp; d.position.set(x + w / 2, 0.018, 0.4 + r * 0.187); d.scale.set((w - 0.028) / 0.2, 1, r === 0 ? 0.62 : 1); d.updateMatrix(); keys.setMatrixAt(n++, d.matrix); x += w; } void unit; }); keys.count = n; base.add(keys); void cap;
  put(base, new RoundedBoxGeometry(1.42, 0.01, 0.86, 3, 0.004), metal('#bfc2c8', 0.3), 0, 0.002, 2.03, false); put(base, new THREE.CylinderGeometry(0.045, 0.045, LW * 0.8, 24), metal('#54575d', 0.4), 0, 0.02, 0.03).rotation.z = Math.PI / 2;
  put(lid, new RoundedBoxGeometry(LW, LH, 0.06, 6, 0.028), alu, 0, LH / 2, -0.03); put(lid, face(LW - 0.03, LH - 0.03, 0.09), black, 0, LH / 2, 0.0015, false); put(lid, face(LW - 0.17, (LW - 0.17) / 1.6, 0.03), scr, 0, LH / 2 + 0.02, 0.003, false); const gl = put(lid, face(LW - 0.03, LH - 0.03, 0.09), glass(), 0, LH / 2, 0.005, false); gl.renderOrder = 2; lid.rotation.x = -0.28; lid.position.y = 0.02;
  g.userData.screen = scr; g.userData.lid = lid; return g; }

// a web page the way a phone shows it: the time and battery on top, the page below
export const onPhone = (u, bg = '#0b0b0d') => async () => { const i = await img(u); return canvas((x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 104, W, (W * i.height) / i.width); x.fillStyle = '#fff'; x.font = '600 34px "Albert Sans", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('9:41', 128, 66);
  for (let k = 0; k < 4; k++) { x.beginPath(); x.roundRect(584 + k * 11, 60 - k * 5.5, 7.5, 8 + k * 5.5, 2); x.fill(); } x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2.5; x.beginPath(); x.roundRect(652, 42, 50, 25, 8); x.stroke(); x.beginPath(); x.roundRect(656, 46, 36, 17, 5); x.fill(); x.fillRect(705, 50, 3, 9); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.roundRect(W / 2 - 130, H - 24, 260, 8, 4); x.fill(); }, 768, 1662); };
// Boss Breaker's own screen, without its cartoon picture: the paper dragon is the boss here
export const raid = async () => { const i = await img('studio/boss-screen.webp'); return canvas((x) => x.drawImage(i, 0, 0, 1600, 1000)); };
// the note the young person reads, on real paper
export const letter = async () => { await document.fonts.load('400 37px "Albert Sans"').catch(() => {}); return canvas((x) => { const F = '"Albert Sans", Arial, sans-serif'; x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, 1600, 1000); let n = 5; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5200; i++) { x.fillStyle = rnd() > 0.5 ? 'rgba(90,70,40,.035)' : 'rgba(255,255,255,.5)'; x.fillRect(rnd() * 1600, rnd() * 1000, 1 + rnd() * 3, 1 + rnd() * 2); }
  x.fillStyle = '#23243a'; x.font = `400 62px ${F}`; x.fillText('“I don’t want to go', 96, 150); x.fillText('school tomorrow.”', 96, 226); x.fillStyle = '#d9d5cc'; x.fillRect(96, 290, 830, 2); const p = (h, l, y) => { x.fillStyle = '#7b7787'; x.font = `400 32px ${F}`; x.fillText(h, 96, y); x.fillStyle = '#23243a'; x.font = `400 37px ${F}`; l.forEach((t, i) => x.fillText(t, 96, y + 52 + i * 49)); }; p('What happened tonight', ['Cyberbullying involving edited', 'photos in a class group chat.'], 356); p('How you were feeling', ['Embarrassed, worried about school,', 'and reluctant to repeat the story.'], 574); p('What comes next', ['Open with a safety check, and plan', 'a same-day follow-up.'], 792); }); };
export const SCREENS = { signalbridge: [onPhone('site/s-sb-chat.webp', '#0b1413'), onPhone('3d/sb-phone-notified.webp', '#0b1413')], bhai: [onPhone('3d/bb-phone-2.webp'), onPhone('3d/bb-phone-1.webp'), onPhone('3d/bb-phone-3.webp'), onPhone('3d/bb-phone-4.webp')] };
export const show = (thing, t) => { const m = thing.userData.screen; if (t && m.map !== t) m.map = t; };
const plain = (c) => async () => canvas((x) => { x.fillStyle = c; x.fillRect(0, 0, 160, 100); }, 160, 100);
export const cloth = plain('#ecd9b0'), mat = plain('#ff8264'); // the barber's cloth, and the sheet the paper dragon was folded from
