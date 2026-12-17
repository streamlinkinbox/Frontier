import * as THREE from 'three';

/** Procedural gradient sky with sun disc and haze — no textures. */
export function makeSky(opts = {}) {
  const uniforms = {
    uTop: { value: new THREE.Color(opts.top ?? 0x4d81ad) },
    uHorizon: { value: new THREE.Color(opts.horizon ?? 0xe6cba1) },
    uSunColor: { value: new THREE.Color(opts.sunColor ?? 0xffe6bd) },
    uSunDir: { value: (opts.sunDir ?? new THREE.Vector3(0.45, 0.55, 0.5)).clone().normalize() },
    uHaze: { value: opts.haze ?? 0.55 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop, uHorizon, uSunColor, uSunDir;
      uniform float uHaze;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        float grad = pow(h, 0.75);
        vec3 col = mix(uHorizon, uTop, clamp(grad * 1.15 - 0.08, 0.0, 1.0));
        float sd = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sd, 460.0) * 2.4;
        col += uSunColor * pow(sd, 18.0) * 0.22 * uHaze;
        col += uSunColor * pow(sd, 3.0) * 0.06 * uHaze;
        // horizon dust band
        float band = smoothstep(0.16, 0.0, abs(vDir.y));
        col = mix(col, uHorizon * 1.06, band * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1400, 40, 24), mat);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Volumetric-ish suspended particles (dust / marine snow). Pure shader, no sprites.
 */
export function makeParticles(opts = {}) {
  const count = opts.count ?? 2200;
  const range = opts.range ?? new THREE.Vector3(220, 90, 220);
  const min = opts.min ?? new THREE.Vector3(-110, -6, -110);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let s = 12345;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = min.x + rand() * range.x;
    positions[i * 3 + 1] = min.y + rand() * range.y;
    positions[i * 3 + 2] = min.z + rand() * range.z;
    seeds[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: opts.size ?? 1.6 },
    uColor: { value: new THREE.Color(opts.color ?? 0xffffff) },
    uOpacity: { value: opts.opacity ?? 0.5 },
    uDrift: { value: (opts.drift ?? new THREE.Vector3(0.06, -0.02, 0.03)).clone() },
    uMin: { value: min.clone() },
    uRange: { value: range.clone() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: opts.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime, uSize;
      uniform vec3 uDrift, uMin, uRange;
      varying float vAlpha;
      void main() {
        vec3 p = position + uDrift * uTime * (0.35 + 0.9 * aSeed);
        p = mod(p - uMin, uRange) + uMin;
        p.x += sin(uTime * 0.35 + aSeed * 21.0) * 0.6;
        p.y += cos(uTime * 0.28 + aSeed * 13.0) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (260.0 / max(0.001, -mv.z)) * (0.35 + aSeed * 1.2);
        gl_Position = projectionMatrix * mv;
        vAlpha = 0.25 + 0.75 * aSeed;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d);
        if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.02, r) * vAlpha * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'particles';
  points.frustumCulled = false;
  points.userData.uniforms = uniforms;
  return points;
}

/** Additive light shafts for the underwater scene. */
export function makeGodRays(opts = {}) {
  const count = opts.count ?? 12;
  const group = new THREE.Group();
  group.name = 'god-rays';
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(opts.color ?? 0x9fd8e0) },
      uOpacity: { value: opts.opacity ?? 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float vertical = smoothstep(1.0, 0.35, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
        float streak = 0.55 + 0.45 * sin(vUv.x * 18.0 + uTime * 0.35 + hash(vUv * 9.0) * 6.28);
        float flick = 0.65 + 0.35 * sin(uTime * 0.5 + vUv.y * 5.0);
        float a = edge * vertical * streak * flick * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  for (let i = 0; i < count; i++) {
    const w = (opts.minWidth ?? 6) + Math.random() * (opts.width ?? 16);
    const h = (opts.height ?? 90) + Math.random() * 40;
    const geo = new THREE.PlaneGeometry(w, h, 1, 1);
    const m = new THREE.Mesh(geo, mat.clone());
    m.material.uniforms.uTime = mat.uniforms.uTime;
    m.material.uniforms.uColor = mat.uniforms.uColor;
    m.material.uniforms.uOpacity = { value: (opts.opacity ?? 0.22) * (0.4 + Math.random()) };
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * (opts.spread ?? 70);
    m.position.set(Math.cos(a) * r, (opts.baseY ?? 22) + Math.random() * 30, Math.sin(a) * r);
    m.rotation.y = a + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    m.rotation.z = (Math.random() - 0.5) * 0.18;
    group.add(m);
  }
  group.userData.baseMaterial = mat;
  return group;
}

/** Rim-lit fog cards used for distant haze in the desert. */
export function makeHazeCards(color = 0xe4cba6) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 120), mat);
    m.position.set(0, 12 + i * 6, -300 - i * 90);
    group.add(m);
  }
  return group;
}
