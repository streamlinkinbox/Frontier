import * as THREE from 'three';

/* ============================================================================
   FX: animated lightning bolts (screen-space-ish geometry ribbons), sky dome
   and atmospheric backdrop.
   ========================================================================== */

/* -------------------------------------------------------------------- sky -- */
export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(4000, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uFlashDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
      uStorm: { value: 1 },
      uHorizon: { value: new THREE.Color(0x6b7a84) },
      uZenith: { value: new THREE.Color(0x181d24) },
      uSea: { value: new THREE.Color(0x1a262c) },
      uWind: { value: new THREE.Vector2(1, 0.5) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vDir;
      uniform float uTime,uFlash,uStorm;
      uniform vec3 uHorizon,uZenith,uSea,uFlashDir;
      uniform vec2 uWind;

      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<6;i++){s+=vnoise(p)*a;p*=2.07;a*=0.5;}return s;}

      void main(){
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        float horizon = smoothstep(0.0, 0.30, up);

        // base gradient
        vec3 col = mix(uHorizon, uZenith, pow(horizon, 0.75));

        // --- cloud deck: project onto a dome plane ------------------------
        vec2 cuv = d.xz / max(up + 0.16, 0.06);
        vec2 drift = uWind * uTime * 0.006;
        float n1 = fbm(cuv * 0.55 + drift);
        float n2 = fbm(cuv * 1.35 - drift*1.7 + 4.2);
        float n3 = fbm(cuv * 3.1 + drift*2.6 + 9.1);
        float cloud = n1*0.55 + n2*0.3 + n3*0.15;

        // boiling motion: second sample offset in time
        float n1b = fbm(cuv*0.55 + drift + vec2(uTime*0.004, -uTime*0.003));
        cloud = mix(cloud, cloud*0.6 + n1b*0.4, 0.5);

        float cover = smoothstep(0.26, 0.68, cloud);
        float density = smoothstep(0.40, 0.95, cloud);

        vec3 cloudDark  = vec3(0.028,0.034,0.044);
        vec3 cloudMid   = vec3(0.105,0.120,0.140);
        vec3 cloudLight = vec3(0.40,0.430,0.455);

        vec3 cloudCol = mix(cloudDark, cloudMid, cover);
        cloudCol = mix(cloudCol, cloudLight, pow(density,2.0)*0.55);

        // light break: brighter patch where the storm thins (sun behind)
        float brk = smoothstep(0.62,0.85, fbm(cuv*0.9 + 12.0));
        cloudCol += vec3(0.20,0.19,0.16) * brk * 0.55;

        // horizon haze
        float hz = 1.0 - smoothstep(0.0, 0.22, up);
        col = mix(col, uHorizon * 1.05, hz*0.75);

        col = mix(col, cloudCol, cover * mix(0.55, 0.92, uStorm));

        // underneath the sea line
        col = mix(col, uSea, smoothstep(0.0, -0.10, d.y));

        // --- lightning illumination --------------------------------------
        float flashDir = max(dot(d, normalize(uFlashDir)), 0.0);
        col += vec3(0.45,0.55,0.85) * min(uFlash,1.6) * (0.10 + pow(flashDir, 3.0) * 0.85);
        // brighter core of the cloud where the bolt is
        col += vec3(0.55,0.62,0.8) * min(uFlash,1.6) * pow(flashDir, 12.0) * 1.1;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  mesh.rotation.y = -2.15;   // line the visual clouds up with the env map
  scene.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------- bolt -- */
// Builds a jagged polyline from cloud base to sea level, rendered as additive
// ribbon quads so it has real thickness in the sky.
export class LightningBolt {
  constructor(scene) {
    this.scene = scene;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aT;
        attribute float aSide;
        varying float vT;
        varying float vSide;
        void main(){
          vT = aT; vSide = aSide;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying float vT;
        varying float vSide;
        uniform float uOpacity;
        void main(){
          float core = pow(1.0 - abs(vSide), 3.0);
          vec3 c = mix(vec3(0.55,0.68,1.0), vec3(1.0,1.0,1.0), core);
          gl_FragColor = vec4(c * (0.6 + core*2.0), uOpacity * (0.35 + core*0.9) * (1.0 - vT*0.35));
        }
      `,
    });
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.bolts = [];
    this.life = 0;
  }

  /** Generate a fresh strike near `dir` (a world direction from camera). */
  generate(originFar, height = 900, spread = 900) {
    this.group.clear();
    const main = this._buildBolt(originFar, height, spread, 0.9);
    this.group.add(main);
    // 1-3 forks
    const forks = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < forks; i++) {
      const f = this._buildBolt(originFar, height * (0.4 + Math.random() * 0.5), spread * 0.6, 0.5);
      this.group.add(f);
    }
    this.group.visible = true;
    this.life = 1;
  }

  _buildBolt(origin, height, spread, widthScale) {
    const pts = [];
    const segs = 26;
    let x = origin.x + (Math.random() - 0.5) * spread * 0.3;
    let z = origin.z + (Math.random() - 0.5) * spread * 0.3;
    const y0 = origin.y + height * 0.55;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = y0 - t * height;
      x += (Math.random() - 0.5) * 26 * (0.4 + t);
      z += (Math.random() - 0.5) * 26 * (0.4 + t);
      pts.push(new THREE.Vector3(x, y, z));
    }
    // build ribbon
    const pos = [];
    const aT = [];
    const aSide = [];
    const idx = [];
    let v = 0;
    const camDir = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const nxt = pts[Math.min(i + 1, pts.length - 1)];
      const prv = pts[Math.max(i - 1, 0)];
      const dir = new THREE.Vector3().subVectors(nxt, prv).normalize();
      // camera-facing perpendicular
      camDir.subVectors(new THREE.Vector3(0, p.y, 0), p).normalize();
      const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize();
      if (perp.lengthSq() < 0.01) perp.set(1, 0, 0);
      const w = (7.0 + 2.0 * Math.sin(i)) * widthScale * (1 - i / pts.length * 0.55);
      for (const s of [-1, 1]) {
        pos.push(p.x + perp.x * w * s, p.y + perp.y * w * s, p.z + perp.z * w * s);
        aT.push(i / pts.length);
        aSide.push(s);
      }
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(aSide, 1));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.mat);
    m.frustumCulled = false;
    m.renderOrder = -50;
    return m;
  }

  update(dt, intensity) {
    if (this.life > 0) {
      this.life -= dt * 7.5;
      if (this.life <= 0) { this.life = 0; this.group.visible = false; }
    }
    this.mat.uniforms.uOpacity.value = Math.max(0, Math.min(1.4, intensity)) * (0.35 + 0.65 * (this.life > 0 ? 1 : 0));
  }
}
