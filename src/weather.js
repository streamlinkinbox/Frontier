import * as THREE from 'three';
import { CFG } from './config.js';
import { softDot } from './textures.js';

/* ============================================================================
   Weather systems: driving rain, sea spray, big-wave splash bursts with
   pooled deck water, lightning, funnel smoke and low fog banks.
   ========================================================================== */

const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------- rain -- */
export class Rain {
  constructor(scene, count = 19000, radius = 40) {
    this.count = count;
    this.radius = radius;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * radius * 2;
      pos[i * 3 + 1] = Math.random() * radius * 1.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * radius * 2;
      seed[i] = Math.random() * 100;
      spd[i] = 0.75 + Math.random() * 0.5;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSpd', new THREE.BufferAttribute(spd, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uWind: { value: new THREE.Vector3(0.72, -0.1, 0.68) },
      uRadius: { value: radius },
      uCount: { value: count },
      uGust: { value: 0.8 },
      uFlash: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        precision highp float;
        attribute float aSeed;
        attribute float aSpd;
        uniform float uTime;
        uniform vec3 uCam;
        uniform vec3 uWind;
        uniform float uRadius;
        uniform float uGust;
        varying float vAlpha;
        varying float vLen;

        void main(){
          vec3 p = position;
          float t = uTime;
          // world-space recycling box that follows the camera
          float fall = 16.0 * aSpd;
          p.y = mod(p.y - t * fall, uRadius * 1.6);
          p.xz += uWind.xz * t * (10.0 * aSpd) * 0.55;
          // wrap xz around camera
          vec2 rel = p.xz + vec2(aSeed*37.0);
          rel = mod(rel + uRadius, uRadius*2.0) - uRadius;
          vec3 wp = vec3(uCam.x + rel.x, p.y + uCam.y - uRadius*0.6, uCam.z + rel.y);

          vec4 mv = viewMatrix * vec4(wp, 1.0);
          float dist = -mv.z;
          gl_Position = projectionMatrix * mv;

          // streak length grows with distance covered per frame
          vLen = 0.6 + aSpd * 1.0;
          gl_PointSize = clamp((190.0 / max(dist, 1.0)) * (0.6 + uGust*0.5), 1.6, 11.0);
          vAlpha = clamp(1.0 - dist / (uRadius*1.25), 0.0, 1.0) * (0.30 + 0.22*uGust);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uFlash;
        varying float vAlpha;
        varying float vLen;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          // vertical streak: squash horizontally
          float a = smoothstep(0.5, 0.02, abs(c.x) * 5.0) * smoothstep(0.5, 0.0, abs(c.y));
          vec3 col = vec3(0.66,0.73,0.80) * (1.0 + uFlash*2.4);
          gl_FragColor = vec4(col, a * vAlpha);
        }
      `,
    });

    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
  }
  /** `camWorld` is the camera's WORLD position (the rain box is world-space). */
  update(t, camWorld, gust, flash) {
    this.uniforms.uTime.value = t;
    this.uniforms.uCam.value.copy(camWorld);
    this.uniforms.uGust.value = gust;
    this.uniforms.uFlash.value = flash;
  }
}

/* ------------------------------------------------------------------ spray -- */
// Ocean spray drifting over the deck: soft point sprites with wind advection.
export class SeaSpray {
  constructor(scene, count = 1400) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 200;
      pos[i * 3 + 1] = -6 + Math.random() * 30;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 130;
      seed[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uTex: { value: softDot() },
      uWind: { value: new THREE.Vector3(0.7, 0.05, 0.7) },
      uOpacity: { value: 0.075 },
      uFlash: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        precision highp float;
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uWind;
        varying float vFade;
        varying float vSeed;
        void main(){
          vec3 p = position;
          float t = uTime * (0.35 + aSeed*0.6);
          p += uWind * t * 14.0;
          p.y += sin(t*1.7 + aSeed*30.0) * 0.7 + cos(t*0.7+aSeed*11.0)*0.5;
          // wrap the band around the ship
          p.x = mod(p.x + 110.0 + uTime*3.0, 220.0) - 110.0;
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          gl_PointSize = clamp((1500.0/max(dist,1.0)) * (0.55+aSeed*0.8), 16.0, 560.0);
          vFade = clamp(1.0 - dist/210.0, 0.0, 1.0) * (0.25 + 0.75*smoothstep(4.0, 40.0, dist));
          vSeed = aSeed;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uTex;
        uniform float uOpacity;
        uniform float uFlash;
        varying float vFade;
        varying float vSeed;
        void main(){
          vec4 t = texture2D(uTex, gl_PointCoord);
          float a = t.a * uOpacity * vFade * (0.45 + vSeed*0.8);
          vec3 c = vec3(0.50,0.56,0.60) * (1.0 + uFlash*1.4);
          gl_FragColor = vec4(c, a);
        }
      `,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 15;
    scene.add(this.points);
  }
  update(t, flash) {
    this.uniforms.uTime.value = t;
    this.uniforms.uFlash.value = flash;
  }
}

/* ---------------------------------------------------------- splash bursts -- */
// Big wall-of-water hits: a GPU particle column that erupts over a deck area,
// plus a translucent sheet that washes across the deck and drains away.
export class SplashSystem {
  constructor(scene, count = 7000) {
    this.count = count;
    this.scene = scene;

    // --- droplet particles (pool) ---
    const g = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.size = new Float32Array(count);
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));

    this.uniforms = {
      uTex: { value: softDot() },
      uFlash: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        precision highp float;
        attribute float aLife;
        attribute float aSize;
        varying float vLife;
        void main(){
          vLife = aLife;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(-mv.z, 0.4);
          gl_PointSize = clamp(aSize * 130.0 / dist, 0.6, 70.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uTex;
        uniform float uFlash;
        varying float vLife;
        void main(){
          if (vLife <= 0.0) discard;
          vec4 t = texture2D(uTex, gl_PointCoord);
          float a = t.a * smoothstep(0.0,0.1,vLife) * smoothstep(1.0,0.6,vLife) * 0.34;
          vec3 c = vec3(0.66,0.73,0.78) * (1.0 + uFlash*1.5);
          gl_FragColor = vec4(c, a);
        }
      `,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 18;
    this.geo = g;
    scene.add(this.points);
    this.cursor = 0;

    // --- water curtains (walls of green water breaching the rail) ---------
    this.curtains = [];
    const curtainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
        uFlash: { value: 0 },
        uSeed: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uProgress;
        void main(){
          vUv = uv;
          vec3 p = position;
          // bulge the middle of the curtain forward and up as it breaks
          float bulge = sin(uv.x * 3.14159) * uProgress;
          p.z += bulge * 2.2;
          p.y *= 1.0 + bulge * 0.35;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uProgress,uOpacity,uFlash,uSeed;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<5;i++){s+=vnoise(p)*a;p*=2.03;a*=0.5;}return s;}
        float vbm_detail(vec2 p){
          float n = fbm(p*vec2(6.0,3.0) + uSeed*10.0);
          float n2 = fbm(p*vec2(22.0,9.0) - uSeed*4.0);
          return n*0.65 + n2*0.45;
        }
        void main(){
          vec2 uvp = vUv;
          float n = vbm_detail(uvp);
          // dissolve from the top down as it collapses
          float top = 1.0 - smoothstep(uProgress*0.85, uProgress*0.85+0.18, 1.0-uvp.y);
          float body = smoothstep(0.0, 0.25, n*0.75 + 0.35);
          float a = top * body * uOpacity;
          a *= smoothstep(0.0, 0.06, uvp.y);
          vec3 deep = vec3(0.055,0.115,0.125);
          vec3 froth = vec3(0.60,0.68,0.72);
          vec3 c = mix(deep, froth, smoothstep(0.35,0.9,n));
          c += vec3(0.15,0.17,0.2)*uFlash;
          gl_FragColor = vec4(c, a*0.58);
        }
      `,
    });
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(1, 1, 16, 8);
      const m = new THREE.Mesh(geo, curtainMat.clone());
      m.visible = false;
      m.renderOrder = 13;
      scene.add(m);
      this.curtains.push({ mesh: m, t: 0, active: false, dur: 1.6 });
    }

    // --- deck wash sheets ---
    this.sheets = [];
    const washMat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 1 },
        uOpacity: { value: 0 },
        uFlash: { value: 0 },
        uNoise: { value: null },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uProgress;
        uniform float uOpacity;
        uniform float uFlash;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<5;i++){s+=vnoise(p)*a;p*=2.03;a*=0.5;}return s;}
        void main(){
          float n = fbm(vUv*8.0);
          float edge = smoothstep(0.0,0.25,uProgress) * (1.0 - smoothstep(0.55,1.0,uProgress));
          float foam = smoothstep(0.35,0.75, n*0.7 + 0.5);
          float a = edge * foam * uOpacity;
          vec3 c = mix(vec3(0.35,0.44,0.48), vec3(0.85,0.9,0.93), foam);
          c *= (1.0 + uFlash*0.8);
          gl_FragColor = vec4(c, a*0.85);
        }
      `,
    });
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, washMat.clone());
      m.visible = false;
      m.renderOrder = 12;
      scene.add(m);
      this.sheets.push({ mesh: m, t: 1, active: false });
    }
  }

  /** Erupt `n` droplets from `origin` in a fan shape. */
  burst(origin, n, opts = {}) {
    const spread = opts.spread ?? 1;
    const up = opts.up ?? 9;
    const fwd = opts.dir ?? new THREE.Vector3(0, 0, 0);
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.count;
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.6) * 1.6 * spread;
      this.positions[i * 3] = origin.x + Math.cos(a) * r;
      this.positions[i * 3 + 1] = origin.y + Math.random() * 0.6;
      this.positions[i * 3 + 2] = origin.z + Math.sin(a) * r;
      const sp = (0.35 + Math.random() * 1.0) * spread;
      this.vel[i * 3] = Math.cos(a) * sp + fwd.x;
      this.vel[i * 3 + 1] = up * (0.45 + Math.random() * 0.9);
      this.vel[i * 3 + 2] = Math.sin(a) * sp + fwd.z;
      this.life[i] = 1.0;
      this.size[i] = 0.04 + Math.random() * 0.16;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }

  /** A vertical wall of water breaching the rail at `center`. */
  curtain(center, size, normalDir, duration = 1.5) {
    const c = this.curtains.find((k) => !k.active) || this.curtains[0];
    c.active = true; c.t = 0; c.dur = duration;
    c.mesh.visible = true;
    c.mesh.position.copy(center);
    c.mesh.scale.set(size.x, size.y, 1);
    c.mesh.rotation.set(0, Math.atan2(normalDir.x, normalDir.z) + Math.PI / 2, 0);
    c.mesh.material.uniforms.uProgress.value = 0;
    c.mesh.material.uniforms.uOpacity.value = 0;
    c.mesh.material.uniforms.uSeed.value = Math.random();
  }

  /** Wash a sheet of green water across a rectangular deck region. */
  wash(center, size, dir, duration = 1.6) {
    const sheet = this.sheets.find((s) => !s.active) || this.sheets[0];
    sheet.active = true;
    sheet.t = 0;
    sheet.duration = duration;
    sheet.mesh.visible = true;
    sheet.mesh.position.copy(center);
    sheet.mesh.scale.set(size.x, 1, size.z);
    sheet.mesh.rotation.y = Math.atan2(dir.z, dir.x);
    sheet.mesh.material.uniforms.uProgress.value = 0;
    sheet.mesh.material.uniforms.uOpacity.value = 0.85;
    // sheet grows along its local +x
    sheet.mesh.position.x += dir.x * size.x * 0.0;
  }

  update(dt, t, flash) {
    // droplets — track the live band so an idle deck costs nothing
    const p = this.positions, v = this.vel, l = this.life;
    let any = false;
    let live = 0;
    for (let i = 0; i < this.count; i++) {
      if (l[i] <= 0) continue;
      any = true;
      live++;
      l[i] -= dt * 0.85;
      v[i * 3 + 1] -= 9.81 * dt * 0.9;
      p[i * 3] += v[i * 3] * dt;
      p[i * 3 + 1] += v[i * 3 + 1] * dt;
      p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (l[i] < 0) { l[i] = 0; }
    }
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aLife.needsUpdate = true;
    }
    this.liveCount = live;
    this.uniforms.uFlash.value = flash;

    // curtains
    for (const c of this.curtains) {
      if (!c.active) continue;
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const u = c.mesh.material.uniforms;
      u.uProgress.value = k;
      u.uOpacity.value = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.95;
      u.uFlash.value = flash;
      // surge across the deck as it breaks
      c.mesh.position.addScaledVector(c.dir || new THREE.Vector3(), dt * 0.0);
      if (k >= 1) { c.active = false; c.mesh.visible = false; }
    }

    // sheets
    for (const s of this.sheets) {
      if (!s.active) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.duration);
      s.mesh.material.uniforms.uProgress.value = k;
      s.mesh.material.uniforms.uFlash.value = flash;
      if (k >= 1) { s.active = false; s.mesh.visible = false; }
    }
  }
}

/* -------------------------------------------------------------- lightning -- */
export class Lightning {
  constructor(scene, onFlash) {
    this.onFlash = onFlash;
    this.intensity = 0;
    this.next = 3.0;
    this.schedule = null;
    this.flashColor = new THREE.Color();
  }
  update(dt, t) {
    if (this.schedule) {
      this.schedule.t += dt;
      const s = this.schedule;
      // multi-pulse strike envelope
      let v = 0;
      for (const p of s.pulses) {
        const d = s.t - p.t0;
        if (d >= 0 && d < p.dur) {
          v += Math.exp(-d * p.decay) * p.amp;
        }
      }
      this.intensity = Math.min(2.4, v);
      if (s.t > s.total) { this.schedule = null; this.next = 4 + Math.random() * 12; }
    } else {
      this.next -= dt;
      this.intensity *= Math.exp(-dt * 8);
      if (this.next <= 0) this.strike(t);
    }
  }
  strike(t) {
    const nPulses = 2 + Math.floor(Math.random() * 3);
    const pulses = [];
    let acc = 0;
    for (let i = 0; i < nPulses; i++) {
      pulses.push({ t0: acc, dur: 0.5, decay: 14 + Math.random() * 12, amp: i === 0 ? 1.0 : 0.5 + Math.random() * 0.6 });
      acc += 0.05 + Math.random() * 0.22;
    }
    pulses[0].amp = 1.0;
    this.schedule = { t: 0, pulses, total: acc + 0.6 };
    if (this.onFlash) this.onFlash(this);
    this.dir = new THREE.Vector3(
      Math.random() < 0.5 ? -1 : 1,
      -0.15,
      (Math.random() - 0.5) * 1.6
    ).normalize();
  }
}

/* ------------------------------------------------------------ funnel smoke -- */
export class FunnelSmoke {
  constructor(scene, origin, count = 340) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const life = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
      seed[i] = Math.random();
      life[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
    this.geo = g;
    this.count = count;
    this.origin = origin;
    this.uniforms = {
      uTex: { value: softDot() },
      uTime: { value: 0 },
      uFlash: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        precision highp float;
        attribute float aSeed;
        attribute float aLife;
        varying float vA;
        varying float vSeed;
        void main(){
          vSeed = aSeed; vA = aLife;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((30.0+aSeed*80.0) * 90.0 / max(-mv.z,1.0), 2.0, 340.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uTex;
        uniform float uFlash;
        varying float vA;
        varying float vSeed;
        void main(){
          vec4 t = texture2D(uTex, gl_PointCoord);
          float a = t.a * smoothstep(0.0,0.1,vA) * smoothstep(1.0,0.4,vA) * (0.18 + vSeed*0.18);
          vec3 c = mix(vec3(0.20,0.21,0.22), vec3(0.42,0.43,0.44), vSeed) * (1.0+uFlash*0.9);
          gl_FragColor = vec4(c, a);
        }
      `,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 14;
    scene.add(this.points);
    this.vels = new Float32Array(count * 3);
  }
  update(dt, t, wind, flash) {
    const p = this.geo.attributes.position.array;
    const life = this.geo.attributes.aLife.array;
    const seed = this.geo.attributes.aSeed.array;
    for (let i = 0; i < this.count; i++) {
      life[i] -= dt * 0.14;
      if (life[i] <= 0) {
        life[i] = 0.9 + Math.random() * 0.4;
        p[i * 3] = this.origin.x + (Math.random() - 0.5) * 3.4;
        p[i * 3 + 1] = this.origin.y;
        p[i * 3 + 2] = this.origin.z + (Math.random() - 0.5) * 3.4;
        this.vels[i * 3] = (Math.random() - 0.5) * 0.8;
        this.vels[i * 3 + 1] = 2.4 + Math.random() * 1.6;
        this.vels[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
      }
      const s = seed[i];
      this.vels[i * 3] += (wind.x * 9.0 - this.vels[i * 3]) * dt * 0.7;
      this.vels[i * 3 + 1] += (0.4 - this.vels[i * 3 + 1] * 0.02) * dt;
      this.vels[i * 3 + 2] += (wind.z * 9.0 - this.vels[i * 3 + 2]) * dt * 0.7;
      p[i * 3] += this.vels[i * 3] * dt;
      p[i * 3 + 1] += this.vels[i * 3 + 1] * dt;
      p[i * 3 + 2] += this.vels[i * 3 + 2] * dt;
      // billow
      p[i * 3] += Math.sin(t * 0.7 + s * 30) * dt * 0.6;
      p[i * 3 + 2] += Math.cos(t * 0.6 + s * 21) * dt * 0.6;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = true;
    this.uniforms.uFlash.value = flash;
  }
}

/* -------------------------------------------------------------- fog bands -- */
export class FogBanks {
  constructor(scene) {
    const tex = softDot('rgba(190,205,215,0.85)', 'rgba(190,205,215,0)');
    this.sprites = [];
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0.14,
      color: 0x8fa0ad, blending: THREE.NormalBlending,
    });
    for (let i = 0; i < 70; i++) {
      const s = new THREE.Sprite(mat.clone());
      const scale = 60 + Math.random() * 170;
      s.scale.set(scale, scale * (0.3 + Math.random() * 0.25), 1);
      s.position.set(
        (Math.random() - 0.5) * 620,
        -12 + Math.random() * 40,
        (Math.random() - 0.5) * 620
      );
      s.material.opacity = 0.05 + Math.random() * 0.11;
      s.renderOrder = 16;
      scene.add(s);
      this.sprites.push(s);
    }
  }
  update(dt, t, wind, camPos) {
    for (const s of this.sprites) {
      s.position.x += wind.x * dt * 7.5;
      s.position.z += wind.z * dt * 7.5;
      // keep around camera
      let dx = s.position.x - camPos.x;
      let dz = s.position.z - camPos.z;
      if (Math.abs(dx) > 340) s.position.x -= Math.sign(dx) * 680;
      if (Math.abs(dz) > 340) s.position.z -= Math.sign(dz) * 680;
      s.position.y += Math.sin(t * 0.22 + s.position.x * 0.01) * dt * 0.6;
    }
  }
}
