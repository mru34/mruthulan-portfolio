// One renderer, one fixed canvas behind the page, and the environment the studio light reflects. It draws as
// one job of the page's single frame loop (js/lib/ticker.js), only when something changed (scroll, pointer,
// a spring still settling), so nothing moves by itself and a phone is not kept busy. The lights belong to
// the world's rig (js/3d/world.js), which travels with the camera.
import * as THREE from 'three';
import { worldPerPixel, rectToWorld } from '../lib/fit.js';
import { get } from './textures.js';

export const FOV = 30;
export const CAM_Z = 20;

// Compiles what `obj` draws, the way three's compileAsync does (in parallel, off the page's thread, through
// KHR_parallel_shader_compile), but asks whether the shaders are ready only after a pause. On Windows the question
// is answered only once the shader is done, so asked at once (as compileAsync does) it held the page for the whole
// compile: 150-190 ms as the page opened, more on a slower laptop or a first visit, and again in every room built.
// (The commands go to the GPU at once too: left in the page's command buffer, the compile began only when asked.)
export function compileQuietly(renderer, obj, camera, target = null) {
  const waiting = renderer.compile(obj, camera, target);
  renderer.getContext().flush();   // sent to the GPU now, so it compiles during the pause, not when asked
  return new Promise((resolve) => {
    const check = () => {
      for (const m of waiting) { const p = renderer.properties.get(m).currentProgram; if (p === undefined || p.isReady()) waiting.delete(m); }
      if (waiting.size === 0) resolve(); else setTimeout(check, 50);
    };
    setTimeout(check, 150);
  });
}

// The studio light the scenes reflect: a room, already worked out (design/bake_env.mjs) and kept in a file. Made in the
// browser it took about 2.5 s of a first visit, most of it compiling shaders that were never used again. If the file
// cannot be read, it is made here after all.
async function environment(renderer, scene) {
  try {
    const res = await get('assets/3d/env.bin.gz');
    const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = b.length / 4, w = Math.sqrt(n * 3 / 4), h = n / w, px = new Uint32Array(n);
    if (!Number.isInteger(w) || !Number.isInteger(h)) throw new Error('not the light');
    for (let i = 1; i < b.length; i++) b[i] += b[i - 1];
    // RGB9_E5: three nine-bit numbers and one exponent, four bytes a point, which the graphics card reads as it is
    for (let i = 0; i < n; i++) px[i] = ((b[i + 3 * n] << 27) | (b[i + 2 * n] << 19) | (b[i + n] << 10) | (b[i] << 1)) >>> 0;
    const t = new THREE.DataTexture(px, w, h, THREE.RGBFormat, THREE.UnsignedInt5999Type, THREE.CubeUVReflectionMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter);
    t.colorSpace = THREE.LinearSRGBColorSpace; t.generateMipmaps = false; t.needsUpdate = true;
    renderer.initTexture(t);
    scene.environment = t;
  } catch {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'), pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
}

// failIfMajorPerformanceCaveat: a computer with no working graphics card would draw every point on its processor, several seconds behind
// the scroll. The browser says so here, and the visitor gets the plain page instead (js/site/start.js), which is clean and quick.
export function createStage(canvas, { maxDpr = 2, ticker } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.environmentIntensity = 0.45;
  const envReady = environment(renderer, scene);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  camera.position.set(0, 0, CAM_Z);

  const view = { w: 1, h: 1, k: 1 };
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, inside: false, type: '' };
  const parts = new Set();
  const hooks = new Set();
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  let stopped = false;

  // frame hooks get the real time since the previous frame, or null after an idle pause (not a slow frame)
  let onError = (err) => { throw err; };
  ticker.add((now, dt, gap) => {
    if (stopped) return false;
    let busy = false;
    try {
      for (const p of parts) busy = p.update(now, dt) || busy;
      renderer.render(scene, camera);
    } catch (err) {
      stopped = true;   // a scene that throws stops the 3D; the page goes on (home.js shows the stills)
      onError(err);
      return false;
    }
    for (const h of hooks) h(now, gap);
    return busy;
  });
  const invalidate = ticker.invalidate;
  // view.h: the height with a phone's address bar showing, which everything is placed by. view.full: down to behind the bar, all of which is
  // drawn. Neither changes as the bar comes and goes, so there is nothing to make again then.
  let last = '';
  function resize() {
    view.w = window.innerWidth;
    view.full = canvas.offsetHeight || window.innerHeight;
    view.h = Math.min(view.full, document.querySelector('.stage')?.offsetHeight || view.full);
    const size = [view.w, view.h, view.full, dpr].join(); if (size === last) return; last = size;
    renderer.setPixelRatio(dpr);
    renderer.setSize(view.w, view.full, false);
    camera.aspect = view.w / view.h;
    if (view.full > view.h) camera.setViewOffset(view.w, view.h, 0, 0, view.w, view.full); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    view.k = worldPerPixel(FOV, CAM_Z, view.h);
    invalidate();
  }

  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = (e.clientX / view.w) * 2 - 1;
    pointer.ny = -((e.clientY / view.h) * 2 - 1);
    pointer.inside = true;
    pointer.type = e.pointerType;
    invalidate();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; invalidate(); });
  resize();

  return {
    renderer, scene, camera, view, pointer,
    envReady,   // resolves once the studio light's reflections exist: build no scene before it
    add(part) { parts.add(part); invalidate(); },
    remove(part) { parts.delete(part); invalidate(); },
    onFrame(fn) { hooks.add(fn); return () => hooks.delete(fn); },
    compile: (obj, target = scene) => compileQuietly(renderer, obj, camera, target),
    invalidate,
    boxToWorld: (el) => rectToWorld(el.getBoundingClientRect(), view.w, view.h, view.k),
    setDpr(n) { dpr = Math.min(window.devicePixelRatio || 1, n); resize(); },
    // draw right now, outside the loop: the first frame of a scene, and stills
    renderNow() {
      if (stopped) return;
      for (const p of parts) p.update(performance.now(), 16);
      renderer.render(scene, camera);
    },
    stop() { stopped = true; },
    set onError(fn) { onError = fn; },
  };
}
