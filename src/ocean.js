import * as THREE from 'three';
import { CFG } from './config.js';

/* ============================================================================
   Storm ocean.

   A bank of Gerstner waves evaluated identically on the GPU (vertex shader)
   and the CPU (JS mirror) so the ship floats on exactly the surface you see.

   Geometry is a radial grid centred under the ship: rings grow quadratically
   so we get sub-metre detail at the player's feet and a 9 km horizon from a
   single ~90k triangle mesh.
   ========================================================================== */

const G = 9.81;

// dir: XZ direction, len: wavelength (m), amp: m, steep: 0..1
const WAVES = [
  { dir: [0.98, 0.20], len: 196, amp: 5.30, steep: 0.66, speed: 1.00, phase: 0.0 },
  { dir: [0.78, -0.62], len: 121, amp: 3.10, steep: 0.62, speed: 1.12, phase: 1.7 },
  { dir: [0.34, 0.94], len: 74, amp: 1.72, steep: 0.56, speed: 1.30, phase: 3.1 },
  { dir: [0.12, 0.99], len: 44, amp: 0.92, steep: 0.46, speed: 1.52, phase: 0.6 },
  { dir: [0.90, -0.44], len: 26, amp: 0.48, steep: 0.38, speed: 1.75, phase: 4.4 },
  { dir: [0.55, 0.84], len: 15, amp: 0.24, steep: 0.30, speed: 2.0, phase: 2.2 },
];

const N = WAVES.length;

const W = WAVES.map((w) => {
  const d = Math.hypot(w.dir[0], w.dir[1]);
  const k = (2 * Math.PI) / w.len;
  return {
    dx: w.dir[0] / d,
    dz: w.dir[1] / d,
    k,
    omega: Math.sqrt(G * k) * w.speed,
    amp: w.amp,
    steep: w.steep,
    phase: w.phase,
    q: w.steep / (k * w.amp * N),
  };
});

/** CPU surface sample, matching the GPU exactly. */
export function sampleOcean(x, z, t, out) {
  let px = x, py = 0, pz = z;
  let nx = 0, ny = 1, nz = 0;
  let crest = 0;
  for (let i = 0; i < N; i++) {
    const w = W[i];
    const f = w.k * (w.dx * x + w.dz * z) - w.omega * t + w.phase;
    const s = Math.sin(f), c = Math.cos(f);
    px += w.q * w.amp * w.dx * c;
    pz += w.q * w.amp * w.dz * c;
    py += w.amp * s;
    const wa = w.k * w.amp;
    nx -= w.dx * wa * c;
    nz -= w.dz * wa * c;
    ny -= w.q * wa * s;
    crest += w.amp * s;
  }
  if (out) {
    out.y = py;
    out.nx = nx; out.ny = ny; out.nz = nz;
    out.crest = crest;
  }
  return py;
}

/** Surface height only (fast path for physics). */
export function surfaceY(x, z, t) {
  let py = 0;
  for (let i = 0; i < N; i++) {
    const w = W[i];
    py += w.amp * Math.sin(w.k * (w.dx * x + w.dz * z) - w.omega * t + w.phase);
  }
  return py;
}

const waveGLSL = /* glsl */ `
  uniform vec4 uWaveDir[${N}]; // xy = dir, z = k, w = omega
  uniform vec4 uWaveAmp[${N}]; // x = amp, y = steep, z = q, w = phase
  uniform float uTime;

  struct WaveSample { vec3 pos; vec3 nrm; vec3 base; float crest; float steep; float jac; };

  WaveSample sampleOcean(vec3 base) {
    WaveSample o;
    vec3 p = base;
    vec3 n = vec3(0.0, 1.0, 0.0);
    float crest = 0.0;
    float steep = 0.0;
    float jxx = 1.0, jzz = 1.0, jxz = 0.0;
    for (int i = 0; i < ${N}; i++) {
      vec4 D = uWaveDir[i];
      vec4 A = uWaveAmp[i];
      float f = D.z * (D.x * base.x + D.y * base.z) - D.w * uTime + A.w;
      float s = sin(f);
      float c = cos(f);
      float wa = A.x * D.z;
      p.x += A.z * A.x * D.x * c;
      p.z += A.z * A.x * D.y * c;
      p.y += A.x * s;
      n.x -= D.x * wa * c;
      n.z -= D.y * wa * c;
      n.y -= A.z * wa * s;
      crest += A.x * s;
      steep += A.z * wa * s;
      // Jacobian of the horizontal displacement (for crest pinching / foam)
      jxx -= A.z * wa * D.x * D.x * s;
      jzz -= A.z * wa * D.y * D.y * s;
      jxz -= A.z * wa * D.x * D.y * s;
    }
    o.pos = p;
    o.base = base;
    o.nrm = normalize(n);
    o.crest = crest;
    o.steep = steep;
    o.jac = jxx * jzz - jxz * jxz;
    return o;
  }
`;

export class Ocean {
  constructor(renderer, scene, foamTex) {
    this.renderer = renderer;

    const dirs = W.map((w) => new THREE.Vector4(w.dx, w.dz, w.k, w.omega));
    const amps = W.map((w) => new THREE.Vector4(w.amp, w.steep, w.q, w.phase));

    this.uniforms = {
      uWaveDir: { value: dirs },
      uWaveAmp: { value: amps },
      uTime: { value: 0 },
      uShipPos: { value: new THREE.Vector3() },
      uShipDir: { value: new THREE.Vector3(1, 0, 0) },
      uStorm: { value: 1 },
      uSunDir: { value: new THREE.Vector3(-0.30, 0.30, -0.90).normalize() },
      uFoamTex: { value: foamTex },
      uDeepColor: { value: new THREE.Color(0x040c0d) },
      uShallowColor: { value: new THREE.Color(0x123039) },
      uFogColor: { value: new THREE.Color(0x3d4d57) },
      uFlash: { value: 0 },
      uFoamAmount: { value: 1.0 },
    };

    const geo = buildRadialGrid(9000, 220, 168);
    this.geometry = geo;

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.FrontSide,
      vertexShader: /* glsl */ `
        precision highp float;
        ${waveGLSL}
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying float vCrest;
        varying float vSteep;
        varying float vJac;
        varying vec3 vBase;

        void main() {
          vec4 world0 = modelMatrix * vec4(position, 1.0);
          WaveSample s = sampleOcean(world0.xyz);
          vWorld = s.pos;
          vNormalW = s.nrm;
          vCrest = s.crest;
          vSteep = s.steep;
          vJac = s.jac;
          vBase = world0.xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(s.pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform float uStorm;
        uniform float uFlash;
        uniform vec3 uSunDir;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFogColor;
        uniform vec3 uShipPos;
        uniform vec3 uShipDir;
        uniform float uFoamAmount;
        uniform sampler2D uFoamTex;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying float vCrest;
        varying float vSteep;
        varying float vJac;
        varying vec3 vBase;

        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vnoise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        float fbm(vec2 p){
          float s=0.0,a=0.5;
          for(int i=0;i<5;i++){ s+=vnoise(p)*a; p*=2.03; a*=0.5; }
          return s;
        }
        // cheaper variant for detail that is only used as a normal perturbation
        float fbm3(vec2 p){
          float s=0.0,a=0.55;
          for(int i=0;i<3;i++){ s+=vnoise(p)*a; p*=2.07; a*=0.5; }
          return s;
        }

        void main(){
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorld);
          float dist = length(cameraPosition - vWorld);

          // ---------- micro ripple detail -----------------------------------
          float detailFade = clamp(60.0/(dist+8.0), 0.0, 1.0);
          vec2 uvA = vWorld.xz * 0.085 + vec2(uTime*0.05, uTime*0.03);
          vec2 uvB = vWorld.xz * 0.34  - vec2(uTime*0.11, -uTime*0.07);
          float e = 0.4;
          vec2 uvAe = uvA + vec2(e, 0.0), uvAz = uvA + vec2(0.0, e);
          float hA = fbm3(uvA), hAx = fbm3(uvAe), hAz = fbm3(uvAz);
          float hB = fbm3(uvB), hBx = fbm3(uvB + vec2(e, 0.0)), hBz = fbm3(uvB + vec2(0.0, e));
          vec3 detail = vec3(-(hAx-hA)*0.45 - (hBx-hB)*0.22, 0.0, -(hAz-hA)*0.45 - (hBz-hB)*0.22);
          detail *= mix(0.30, 1.0, uStorm) * detailFade;
          N = normalize(N + detail);

          // ---------- water body --------------------------------------------
          float facing = max(dot(N, V), 0.0);
          float fres = pow(1.0 - facing, 4.0);
          float crestK = clamp(vCrest*0.10+0.5, 0.0, 1.0);
          vec3 body = mix(uDeepColor, uShallowColor, pow(crestK,1.8));

          vec3 L = normalize(uSunDir);
          // back-lit translucency through thin crests
          float thin = smoothstep(0.25, 0.95, vCrest*0.12+0.5);
          float back = pow(max(dot(-V, L),0.0), 2.0) * max(dot(N,L),0.0);
          body += vec3(0.02,0.085,0.08) * back * 2.2 * thin;

          // ---------- reflections -------------------------------------------
          vec3 R = reflect(-V, N);
          float upness = clamp(R.y, 0.0, 1.0);
          vec3 sky = mix(vec3(0.155,0.185,0.205), vec3(0.030,0.042,0.055), smoothstep(0.0,0.65,upness));
          float cl = vnoise(R.xz*2.2 + vec2(uTime*0.004, 0.0))*0.6 + vnoise(R.xz*5.3)*0.4;
          sky *= mix(0.55, 1.45, cl);
          float spec  = pow(max(dot(R, L), 0.0), 420.0);
          float spec2 = pow(max(dot(R, L), 0.0), 60.0)*0.05;

          vec3 col = body*(1.0-fres*0.92) + sky*(fres*0.95 + 0.03);
          col += vec3(0.42,0.50,0.55) * spec * 0.75;
          col += vec3(0.05,0.08,0.09) * spec2;

          // ---------- foam ---------------------------------------------------
          // crest pinching: where the displaced surface compresses, water tears
          float pinch = smoothstep(0.52, 0.10, vJac);
          vec2 fuv = vWorld.xz * 0.11;
          float f1 = fbm3(fuv + vec2(uTime*0.013,uTime*0.021));
          float f2 = fbm3(fuv*3.4 - vec2(uTime*0.05,0.0));
          float lace = f1*0.62 + f2*0.42;
          lace = smoothstep(0.18, 0.92, lace);
          float caps = smoothstep(0.68, 0.95, lace + pinch*0.22) * smoothstep(0.25,0.8,uStorm);
          caps *= smoothstep(0.10, 0.55, pinch*0.55 + vSteep*0.35 + 0.02);

          // wake / churn around the hull
          vec3 rel = vWorld - uShipPos;
          vec3 fwd = normalize(uShipDir);
          float along  = dot(rel, fwd);
          float across = dot(rel, vec3(-fwd.z, 0.0, fwd.x));
          float hullHalf = 15.5;
          float side = exp(-pow((abs(across)-hullHalf)/6.5, 2.0));
          float fore = smoothstep(0.0, 22.0, along);
          float aft  = smoothstep(0.0, 40.0, -along);
          float wake = side * mix(0.20, 0.85, max(fore, aft*0.7));
          wake += exp(-pow(across/(9.0+max(0.0,-along)*0.10), 2.0)) * smoothstep(30.0, 130.0, -along) * 0.55;
          wake *= 0.25 + lace*1.1;
          wake *= smoothstep(6.0, 30.0, abs(across)) * smoothstep(-118.0, 120.0, along);
          wake = clamp(wake,0.0,1.0);

          float foam = clamp(caps*0.9 + wake*0.85, 0.0, 1.0) * uFoamAmount;
          // structural foam texture to break up the analytic mask
          float laceTex = texture2D(uFoamTex, vWorld.xz*0.035 + vec2(uTime*0.01)).a;
          float laceTex2 = texture2D(uFoamTex, vWorld.xz*0.13 - vec2(uTime*0.02)).a;
          foam *= smoothstep(0.15, 0.85, laceTex*0.7 + laceTex2*0.5);

          vec3 foamCol = vec3(0.58,0.65,0.69) * (0.42 + 0.55*max(dot(N,L),0.0));
          foamCol += vec3(0.06,0.08,0.09)*uFlash;
          col = mix(col, foamCol, clamp(foam*0.9,0.0,1.0));

          // ---------- fog / lightning ---------------------------------------
          col += min(uFlash,1.4) * vec3(0.10,0.13,0.20) * (0.4 + fres*2.0);

          float fogF = 1.0 - exp(-pow(dist*0.0013, 1.7));
          vec3 fogc = uFogColor * (1.0 + min(uFlash,1.5)*0.5);
          // haze layer sitting on the water
          col = mix(col, fogc, clamp(fogF, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    scene.add(this.mesh);
    this.material = mat;
  }

  /** Swap to a cheaper mesh when the renderer is struggling. */
  setResolution(level) {
    const [rings, segs] = level >= 2 ? [120, 104] : level === 1 ? [168, 132] : [220, 168];
    if (this._res === rings) return;
    this._res = rings;
    const old = this.mesh.geometry;
    this.mesh.geometry = buildRadialGrid(9000, rings, segs);
    old.dispose();
  }

  update(t, shipWorld, shipDir, flash) {
    this.uniforms.uTime.value = t;
    if (shipWorld) this.uniforms.uShipPos.value.copy(shipWorld);
    if (shipDir) this.uniforms.uShipDir.value.copy(shipDir);
    this.uniforms.uFlash.value = flash;
    // keep the dense part of the grid under the ship
    if (shipWorld) {
      this.mesh.position.x = Math.round(shipWorld.x / 8) * 8;
      this.mesh.position.z = Math.round(shipWorld.z / 8) * 8;
    }
  }
}

/* ------------------------------------------------------- radial wave grid -- */
// Concentric rings, radius growing quadratically: dense at the centre,
// enormous at the rim, so one mesh covers the whole visible sea.
function buildRadialGrid(radius, rings, segments) {
  const verts = [];
  const uvs = [];
  const idx = [];

  // centre vertex
  verts.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  // a tiny inner disc so triangles near the camera aren't degenerate
  const r0 = 0.5;
  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    // quadratic + a small linear term keeps mid-field resolution usable
    const rr = radius * (Math.pow(f, 2.6) * 0.92 + f * 0.08);
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      verts.push(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      uvs.push(0.5 + Math.cos(a) * f * 0.5, 0.5 + Math.sin(a) * f * 0.5);
    }
  }

  // centre fan
  for (let s = 0; s < segments; s++) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % segments);
    idx.push(0, b, a);
  }
  // rings
  for (let r = 0; r < rings - 1; r++) {
    const base0 = 1 + r * segments;
    const base1 = 1 + (r + 1) * segments;
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments;
      const a = base0 + s, b = base0 + s1;
      const c = base1 + s, d = base1 + s1;
      idx.push(a, d, c, a, b, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
