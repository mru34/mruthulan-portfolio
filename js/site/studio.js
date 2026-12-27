// A photo studio: soft boxes for metal and glass to reflect, one seamless coloured room, a floor with a satin shine, and smooth shadows.
import { THREE } from './core.js';
// the library takes 5 noisy samples of each shadow, which looks grainy on paper and on the floor; those get 16
const SMOOTH = (() => { const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('shadow = ('), b = c.indexOf('* 0.2;', a); return a > 0 && b > 0 ? c.slice(0, a) + 'shadow = 0.0; for (int i = 0; i < 16; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 16, phi) * radius, shadowCoord.z)); shadow *= 0.0625;' + c.slice(b + 6) : c; })();
export const smoothShade = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SMOOTH); }; m.customProgramCacheKey = () => 'smooth'; return m; };
const quad = new THREE.PlaneGeometry(2, 2), GRAIN = 'float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5;}';

export function light(R, scene, { floor = '#7ea6ee', wall = '#cfe0fc', top = '#eef4ff', card = '#0b1a44', only = false } = {}) {
  const S = new THREE.Scene(), C = (c) => ({ value: new THREE.Color(c) });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: C(floor), b: C(wall), c: C(top) }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,c;varying vec3 d;void main(){float y=normalize(d).y;vec3 k=y<0.?mix(b*.55,a*.6,smoothstep(0.,-.35,y)):mix(b*.62,c*.8,smoothstep(0.,.8,y));gl_FragColor=vec4(k,1.);}' })));
  const box = (x, y, z, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 1, 0); S.add(m); };
  box(-15, 17, -7, 17, 11, 6.5); box(19, 9, 5, 3.2, 22, 7); box(-20, 6, 9, 2, 20, 4); box(3, 8, 24, 16, 9, 1.5); // key, two strips, fill
  for (const [x, z] of [[23, -4], [-22, 1], [9, 26]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 30), new THREE.MeshBasicMaterial({ color: card, side: THREE.DoubleSide })); m.position.set(x, 6, z); m.lookAt(0, 4, 0); S.add(m); } // dark cards, so chrome has edges
  const rt = (GEN ??= new THREE.PMREMGenerator(R)).fromScene(S, 0.012, 0.1, 100, { size: 128 }), t = rt.texture; t.__rt = rt; if (!only) scene.environment = t; return t; }
// the same light, worked out beforehand by bakelight.mjs: colour on top, strength below
export const baked = async (u) => { const i = new Image(); i.src = u; await i.decode(); const w = i.width, h = i.height / 2, c = document.createElement('canvas'); c.width = w; c.height = h * 2; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, w, h * 2).data, f = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat; for (let k = 0; k < w * h; k++) { const s = 2 ** (d[(k + w * h) * 4] - 128) / 255, o = k * 4; f[o] = H(d[o] * s); f[o + 1] = H(d[o + 1] * s); f[o + 2] = H(d[o + 2] * s); f[o + 3] = 15360; } const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.needsUpdate = true; return t; };
let GEN = null; export const lightDone = () => { GEN?.dispose(); GEN = null; };

export function room(scene) {
  const u = { inv: { value: new THREE.Matrix4() }, cw: { value: new THREE.Matrix4() }, ro: { value: new THREE.Vector3() }, at: { value: new THREE.Vector3() }, edge: { value: new THREE.Color() }, lit: { value: new THREE.Color() }, size: { value: 8 }, glow: { value: 1 } };
  const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'uniform mat4 inv,cw;varying vec3 d;void main(){vec4 v=inv*vec4(position.xy,1.,1.);d=(cw*vec4(v.xyz/v.w,0.)).xyz;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `uniform vec3 ro,at,edge,lit;uniform float size,glow;varying vec3 d;${GRAIN}
void main(){vec3 r=normalize(d);float dn=-r.y;vec2 h=ro.xz+r.xz*(ro.y/max(dn,1e-3))-at.xz;float pool=exp(-dot(h,h)/(size*size))*smoothstep(0.,.16,dn);
vec3 c=normalize(at-ro);float a=max(0.,1.-dot(r,c));float halo=exp(-a*9.)*glow;float k=1.-(1.-pool)*(1.-halo*.82);
gl_FragColor=vec4(mix(edge,lit,k),1.);
#include <colorspace_fragment>
gl_FragColor.rgb+=grain(gl_FragCoord.xy)/170.;}` })); m.frustumCulled = false; m.renderOrder = -20; m.layers.set(1); m.raycast = () => {}; scene.add(m); return u; }

// the floor's reflection: the same scene seen from below the floor, a little out of focus
export function mirror(R, scene, cam) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), eye = new THREE.PerspectiveCamera(), S = new THREE.Matrix4().makeScale(1, -1, 1), px = new THREE.Vector2(), u = { map: { value: rt.texture }, res: { value: px }, power: { value: 0.3 }, ro: { value: new THREE.Vector3() }, far: { value: 40 } };
  rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace; // drawn exactly like the page itself, so both share the same programs
  const m = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 w;void main(){w=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform sampler2D map;uniform vec2 res;uniform vec3 ro;uniform float power;varying vec3 w;
void main(){vec2 q=gl_FragCoord.xy/res;q.x=1.-q.x;vec2 e=vec2(3.2)/res;vec4 c=vec4(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=textureLod(map,q+vec2(cos(a),sin(a))*e*(i%2==0?1.:2.2),1.6);}c*=.125;
float f=pow(1.-clamp(normalize(ro-w).y,0.,1.),2.2);float k=power*(.22+.78*f);gl_FragColor=vec4(c.rgb*k,c.a*k);}` })); m.rotation.x = -Math.PI / 2; m.renderOrder = -10; m.layers.set(1); m.raycast = () => {}; scene.add(m); eye.matrixWorldAutoUpdate = false;
  return { u, mesh: m, draw() { if (!m.visible) return; R.getDrawingBufferSize(px); const w = px.x >> 1, h = px.y >> 1; if (rt.width !== w || rt.height !== h) rt.setSize(w, h); cam.updateMatrixWorld(); u.ro.value.copy(cam.position); eye.matrixWorld.multiplyMatrices(S, cam.matrixWorld); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.copy(cam.projectionMatrix); const p = eye.projectionMatrix.elements; p[0] *= -1; p[4] *= -1; p[8] *= -1; p[12] *= -1; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); R.setRenderTarget(rt); R.clear(); R.render(scene, eye); R.setRenderTarget(null); } }; }
