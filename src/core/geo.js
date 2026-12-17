// ============================================================
// Geometry helpers — everything stays INDEXED with aBirth/aWindow
// attributes so meshes can be merged and revealed progressively.
//
//   aBirth  : progress value at which the triangle appears
//   aWindow : 0 = stays forever; >0 = visible only within
//             [aBirth, aBirth + aWindow]
//
// The birth shader collapses triangles to a degenerate point
// (zero area ⇒ not rasterised, also correct in shadow passes).
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYERS } from './palette.js';

const _unitBox = new THREE.BoxGeometry(1, 1, 1);
const _unitCyl = new THREE.CylinderGeometry(1, 1, 1, 7, 1, false);
const _unitPlane = new THREE.PlaneGeometry(1, 1);
const _unitCircle = new THREE.CircleGeometry(1, 24);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

function place(g, xf) {
  if (!xf) return g;
  _e.set(xf.rx || 0, xf.ry || 0, xf.rz || 0);
  _q.setFromEuler(_e);
  _v.set(xf.x || 0, xf.y || 0, xf.z || 0);
  _s.set(xf.sx ?? 1, xf.sy ?? 1, xf.sz ?? 1);
  _m.compose(_v, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

/** attach birth/window attributes (keeps geometry indexed) */
export function tag(g, birth, win = 0) {
  const n = g.attributes.position.count;
  const b = new Float32Array(n).fill(birth);
  const w = new Float32Array(n).fill(win);
  g.setAttribute('aBirth', new THREE.BufferAttribute(b, 1));
  g.setAttribute('aWindow', new THREE.BufferAttribute(w, 1));
  return g;
}

/** box: width/height/depth centred at xf */
export function B(w, h, d, xf, birth = 0, win = 0) {
  const g = _unitBox.clone();
  place(g, xf ? { ...xf, sx: (xf.sx ?? 1) * w, sy: (xf.sy ?? 1) * h, sz: (xf.sz ?? 1) * d } : { sx: w, sy: h, sz: d });
  return tag(g, birth, win);
}

/** vertical cylinder (radius r, height h) centred at xf */
export function C(r, h, xf, birth = 0, win = 0) {
  const g = _unitCyl.clone();
  place(g, xf ? { ...xf, sx: (xf.sx ?? 1) * r, sy: (xf.sy ?? 1) * h, sz: (xf.sz ?? 1) * r } : { sx: r, sy: h, sz: r });
  return tag(g, birth, win);
}

/** flat plane in XZ (rotated -90° about X) */
export function P(w, d, xf, birth = 0, win = 0) {
  const g = _unitPlane.clone();
  place(g, { rx: -Math.PI / 2, ...(xf || {}), sx: (xf?.sx ?? 1) * w, sy: (xf?.sy ?? 1) * d });
  return tag(g, birth, win);
}

/** flat disc in XZ */
export function D(r, xf, birth = 0, win = 0) {
  const g = _unitCircle.clone();
  place(g, { rx: -Math.PI / 2, ...(xf || {}), sx: (xf?.sx ?? 1) * r, sy: (xf?.sy ?? 1) * r });
  return tag(g, birth, win);
}

/** bent rebar / cable: polyline tube */
export function bent(points, radius, birth = 0, win = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const g = new THREE.TubeGeometry(curve, Math.max(4, points.length * 3), radius, 5, false);
  return tag(g, birth, win);
}

/** a short bent rebar dowel sticking out of a break, growing upward with a lean */
export function dowel(x, y, z, len, leanX, leanZ, birth = 0, win = 0, r = 0.025) {
  const mid = [x + leanX * len * 0.45, y + len * 0.55, z + leanZ * len * 0.45];
  const tip = [x + leanX * len, y + len, z + leanZ * len];
  return bent([[x, y, z], mid, tip], r, birth, win);
}

// ------------------------------------------------------------
// layer accumulator
// ------------------------------------------------------------
export class Layers {
  constructor() {
    this.map = new Map();
  }
  add(key, geo) {
    if (!geo) return;
    let a = this.map.get(key);
    if (!a) this.map.set(key, (a = []));
    a.push(geo);
  }
  addAll(key, geos) {
    for (const g of geos) this.add(key, g);
  }
  build() {
    const out = new Map();
    for (const [k, list] of this.map) {
      if (!list.length) continue;
      let g = null;
      try {
        g = mergeGeometries(list, false);
      } catch (e) {
        console.warn('merge failed for', k, e);
      }
      if (g) {
        g.computeBoundingSphere();
        out.set(k, g);
      }
      for (const x of list) x.dispose();
    }
    this.map.clear();
    return out;
  }
}

// ------------------------------------------------------------
// materials with progressive-reveal injection
// ------------------------------------------------------------
const _progCache = new WeakMap();

function injectBirth(shader, uniforms, force) {
  shader.uniforms.uProgress = uniforms.progress;
  let pre = 'attribute float aBirth;\nattribute float aWindow;\nuniform float uProgress;\n';
  let logic =
    'if (uProgress < aBirth || (aWindow > 0.0 && uProgress > aBirth + aWindow)) transformed = vec3(0.0);';
  if (force) {
    shader.uniforms.uForce = uniforms.force;
    pre += 'uniform float uForce;\n';
    logic =
      'bool hide = uProgress < aBirth || (aWindow > 0.0 && uProgress > aBirth + aWindow);\n' +
      '\t\tif (uForce > 0.5) hide = false;\n' +
      '\t\tif (hide) transformed = vec3(0.0);';
  }
  shader.vertexShader = pre + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\n\t' + logic
  );
}

/** attach progressive reveal to any material */
export function applyBirth(mat, uniforms, force = false) {
  mat.onBeforeCompile = (shader) => injectBirth(shader, uniforms, force);
  mat.customProgramCacheKey = () => (force ? 'birthF' : 'birthN');
  return mat;
}

export function makeDepthMaterial(uniforms) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  applyBirth(d, uniforms, false);
  d.customProgramCacheKey = () => 'birthDepth';
  return d;
}

export function createLayerMaterial(key, style = {}) {
  const def = LAYERS[key];
  let mat;
  if (def.physical) {
    mat = new THREE.MeshPhysicalMaterial({
      color: style.glassTint ?? def.color,
      transparent: true,
      opacity: def.opacity,
      roughness: def.roughness,
      metalness: def.metalness,
      envMapIntensity: def.envInt ?? 1,
      side: THREE.FrontSide,
      depthWrite: false,
    });
  } else {
    const params = {
      color: def.color,
      roughness: def.roughness,
      metalness: def.metalness,
    };
    if (def.emissive !== undefined) {
      params.emissive = def.emissive;
      params.emissiveIntensity = def.emissiveIntensity;
    }
    mat = new THREE.MeshStandardMaterial(params);
  }
  if (key === 'glass' && style.glassTint !== undefined) mat.color.set(style.glassTint);
  if (key === 'panel' && style.panelColor !== undefined) mat.color.set(style.panelColor);
  if (key === 'metal' && style.frameColor !== undefined) mat.color.set(style.frameColor);
  if (key === 'lobbyFloor' && style.lobbyTint !== undefined) mat.color.set(style.lobbyTint);
  mat.name = key;
  return mat;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}
