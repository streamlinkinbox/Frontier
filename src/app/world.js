// ============================================================
// World — renderer, camera, sky dome, lighting, environment,
// atmosphere palettes per mode, ash particles.
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const MODE_SKY = {
  finished: {
    top: 0x4a7fb5, horizon: 0xd3e2ea, sun: 0xfff3d0, fog: 0xd0dee6,
    fogNear: 420, fogFar: 1700, sunPos: [260, 360, 170],
    sunInt: 3.1, sunColor: 0xfff2dc, hemiInt: 0.6, envInt: 0.55,
    ground: 0x5d6b4e, exposure: 1.0, ash: 0,
  },
  construction: {
    top: 0x5b87ad, horizon: 0xdcd8cf, sun: 0xfff0d8, fog: 0xd6d3ca,
    fogNear: 380, fogFar: 1600, sunPos: [300, 300, -140],
    sunInt: 3.0, sunColor: 0xfff1de, hemiInt: 0.62, envInt: 0.5,
    ground: 0x6c6a5b, exposure: 1.0, ash: 0,
  },
  apocalypse: {
    top: 0x211c26, horizon: 0xb4622e, sun: 0xff7a3c, fog: 0x7a5138,
    fogNear: 160, fogFar: 1000, sunPos: [300, 120, 220],
    sunInt: 2.2, sunColor: 0xff9055, hemiInt: 0.4, envInt: 0.3,
    ground: 0x453f36, exposure: 0.95, ash: 0.55,
  },
};

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd0dee6, 420, 1700);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 6000);
    this.camera.position.set(240, 175, 300);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minDistance = 25;
    this.controls.maxDistance = 2600;
    this.controls.target.set(0, 22, 0);
    this.controls.autoRotateSpeed = 0.35;

    // environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    // ---------- sky dome ----------
    this.skyUniforms = {
      uTop: { value: new THREE.Color(MODE_SKY.finished.top) },
      uHorizon: { value: new THREE.Color(MODE_SKY.finished.horizon) },
      uSun: { value: new THREE.Color(MODE_SKY.finished.sun) },
      uSunDir: { value: new THREE.Vector3(...MODE_SKY.finished.sunPos).normalize() },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(uHorizon, uTop, smoothstep(-0.03, 0.5, d.y));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSun * (pow(s, 600.0) * 2.2 + pow(s, 16.0) * 0.42);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), skyMat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    // ---------- lights ----------
    this.sun = new THREE.DirectionalLight(0xfff2dc, 3.1);
    this.sun.position.set(...MODE_SKY.finished.sunPos);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -320; sc.right = 320; sc.top = 320; sc.bottom = -320;
    sc.near = 20; sc.far = 1400;
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbcd7ff, 0x6b6b6f, 0.6);
    this.scene.add(this.hemi);

    // ---------- world ground (beyond the city) ----------
    this.groundMat = new THREE.MeshStandardMaterial({ color: MODE_SKY.finished.ground, roughness: 1 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // ---------- ash / fallout particles ----------
    const N = 800;
    const pos = new Float32Array(N * 3);
    this.ashVel = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1400;
      pos[i * 3 + 1] = Math.random() * 260;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 1400;
      this.ashVel[i * 2] = (Math.random() - 0.3) * 2.2;
      this.ashVel[i * 2 + 1] = 2.5 + Math.random() * 5;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ashMat = new THREE.PointsMaterial({
      color: 0xcabfae, size: 1.1, sizeAttenuation: true,
      transparent: true, opacity: 0, depthWrite: false,
    });
    this.ash = new THREE.Points(ashGeo, this.ashMat);
    this.ash.frustumCulled = false;
    this.scene.add(this.ash);
    this._ashTarget = 0;

    // palette lerp state
    this._cur = this._snapshot(MODE_SKY.finished);
    this._tgt = this._snapshot(MODE_SKY.finished);
    this.setMode('finished', true);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  _snapshot(p) {
    return {
      top: new THREE.Color(p.top),
      horizon: new THREE.Color(p.horizon),
      sun: new THREE.Color(p.sun),
      fog: new THREE.Color(p.fog),
      ground: new THREE.Color(p.ground),
      sunColor: new THREE.Color(p.sunColor),
      sunPos: new THREE.Vector3(...p.sunPos),
      fogNear: p.fogNear, fogFar: p.far ?? p.fogFar,
      sunInt: p.sunInt, hemiInt: p.hemiInt, envInt: p.envInt,
      exposure: p.exposure, ash: p.ash,
    };
  }

  setMode(mode, instant = false) {
    const p = MODE_SKY[mode] || MODE_SKY.finished;
    this._tgt = this._snapshot(p);
    this._ashTarget = p.ash;
    if (instant) {
      this._cur = this._snapshot(p);
      this._apply(this._cur);
      this.ashMat.opacity = p.ash;
    }
  }

  _apply(c) {
    this.skyUniforms.uTop.value.copy(c.top);
    this.skyUniforms.uHorizon.value.copy(c.horizon);
    this.skyUniforms.uSun.value.copy(c.sun);
    this.skyUniforms.uSunDir.value.copy(c.sunPos).normalize();
    this.scene.fog.color.copy(c.fog);
    this.scene.fog.near = c.fogNear;
    this.scene.fog.far = c.fogFar;
    this.groundMat.color.copy(c.ground);
    this.sun.position.copy(c.sunPos);
    this.sun.intensity = c.sunInt;
    this.sun.color.copy(c.sunColor);
    this.hemi.intensity = c.hemiInt;
    this.scene.environmentIntensity = c.envInt;
    this.renderer.toneMappingExposure = c.exposure;
  }

  update(dt) {
    // smooth palette transitions
    const k = Math.min(1, dt * 2.4);
    const c = this._cur, t = this._tgt;
    c.top.lerp(t.top, k); c.horizon.lerp(t.horizon, k); c.sun.lerp(t.sun, k);
    c.fog.lerp(t.fog, k); c.ground.lerp(t.ground, k); c.sunColor.lerp(t.sunColor, k);
    c.sunPos.lerp(t.sunPos, k);
    c.fogNear += (t.fogNear - c.fogNear) * k;
    c.fogFar += (t.fogFar - c.fogFar) * k;
    c.sunInt += (t.sunInt - c.sunInt) * k;
    c.hemiInt += (t.hemiInt - c.hemiInt) * k;
    c.envInt += (t.envInt - c.envInt) * k;
    c.exposure += (t.exposure - c.exposure) * k;
    c.ash += (t.ash - c.ash) * k;
    this._apply(c);
    this.ashMat.opacity = c.ash;

    // ash drift
    if (c.ash > 0.01) {
      const arr = this.ash.geometry.attributes.position.array;
      const n = arr.length / 3;
      const box = 1400;
      for (let i = 0; i < n; i++) {
        arr[i * 3] += this.ashVel[i * 2] * dt;
        arr[i * 3 + 1] -= this.ashVel[i * 2 + 1] * dt;
        arr[i * 3 + 2] += Math.sin((i + performance.now() * 0.0004)) * dt * 1.4;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 250;
          arr[i * 3] = (Math.random() - 0.5) * box;
          arr[i * 3 + 2] = (Math.random() - 0.5) * box;
        }
      }
      this.ash.geometry.attributes.position.needsUpdate = true;
    }

    this.controls.update();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  frameCity(totalW, totalD) {
    const r = Math.hypot(totalW, totalD);
    this.controls.target.set(0, Math.min(40, r * 0.06), 0);
    this.camera.position.set(r * 0.42, r * 0.34, r * 0.58);
    this.controls.minDistance = 25;
    this.controls.maxDistance = r * 3;
    this.sun.shadow.camera.left = -r * 0.7;
    this.sun.shadow.camera.right = r * 0.7;
    this.sun.shadow.camera.top = r * 0.7;
    this.sun.shadow.camera.bottom = -r * 0.7;
    this.sun.shadow.camera.far = r * 2.4;
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  setShadows(on) {
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    this.scene.traverse((o) => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.needsUpdate = true;
      }
    });
  }
}
