// ---------------------------------------------------------------------------
// tools/smoke.mjs — integration smoke test:
// boots the REAL app (main.js) against Dawn's null backend with DOM shims,
// pumps a few full frames (shadow pass + main pass + all draw calls) and
// reports any validation errors. Catches API misuse that shader-only checks
// can't see.
// Run: node tools/smoke.mjs
// ---------------------------------------------------------------------------

import { create, globals } from 'webgpu';
Object.assign(globalThis, globals);

const dawn = create(['backend=null']);

let failures = 0;
const ok = (cond, msg) => {
  if (!cond) { failures++; console.error('  ✗ FAIL:', msg); }
  else console.log('  ✓', msg);
};

// ---- DOM shims -------------------------------------------------------------
function makeEl(id) {
  return {
    id,
    style: {},
    dataset: {},
    value: id === 'sldDensity' ? '90' : '26',
    textContent: '',
    innerHTML: '',
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {},
    setPointerCapture() {},
  };
}
const els = new Map();
const getEl = (id) => {
  if (!els.has(id)) els.set(id, makeEl(id));
  return els.get(id);
};

const frameState = { n: 0, max: 4 };
globalThis.requestAnimationFrame = (cb) => {
  if (frameState.n < frameState.max) {
    frameState.n++;
    setTimeout(() => cb(performance.now()), 0);
  }
};
globalThis.window = {
  devicePixelRatio: 1,
  addEventListener() {},
};
globalThis.document = {
  getElementById: getEl,
  querySelectorAll: () => [],
  body: { classList: { toggle() {} } },
};
globalThis.history = { replaceState() {} };
globalThis.location = { hash: '#s=424242' };

// canvas + webgpu context shim backed by Dawn
const fakeCanvas = {
  width: 0, height: 0, clientWidth: 960, clientHeight: 540,
  getContext(type) { return type === 'webgpu' ? fakeCtx : null; },
  addEventListener() {},
  setPointerCapture() {},
};
let swapTex = null;
const fakeCtx = {
  configure() {},
  getCurrentTexture() {
    if (!swapTex) {
      swapTex = dawnDevice.createTexture({
        size: [960, 540], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
    }
    return swapTex;
  },
};
getEl('view'); // pre-create? main uses $('view') -> map to fakeCanvas:
els.set('view', Object.assign(getEl('view'), fakeCanvas));

Object.defineProperty(globalThis, 'navigator', {
  value: {
    gpu: {
      requestAdapter: (o) => dawn.requestAdapter(o),
      getPreferredCanvasFormat: () => 'bgra8unorm',
    },
  },
  configurable: true,
  writable: true,
});

let dawnDevice = null;
const origRequestAdapter = dawn.requestAdapter.bind(dawn);
dawn.requestAdapter = async (o) => {
  const a = await origRequestAdapter(o);
  const d = await a.requestDevice();
  dawnDevice = d;
  return Object.assign(Object.create(Object.getPrototypeOf(a)), a, {
    requestDevice: async () => d,
  });
};

// ---- boot the real app -------------------------------------------------------
console.log('\n[smoke] booting real app on Dawn null backend');
await import('../src/main.js');

// let the rAF pump run
await new Promise((r) => setTimeout(r, 400));

// pop any validation errors the app pushed
const err = await dawnDevice.popErrorScope();
if (err) {
  failures++;
  console.error('  ✗ FAIL validation error:\n', err.message.split('\n').slice(0, 25).join('\n'));
} else {
  console.log('  ✓ no WebGPU validation errors across', frameState.n, 'frames');
}

// sanity: world got built
const { hashSeed } = await import('../src/rng.js');
ok(frameState.n >= 2, `render loop pumped ${frameState.n} frames`);

console.log(failures === 0 ? '\n✓ SMOKE PASSED' : `\n✗ ${failures} SMOKE FAILURES`);
process.exit(failures === 0 ? 0 : 1);