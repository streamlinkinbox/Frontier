import * as THREE from 'three';
import { abyssUniforms, tickAbyssUniforms } from './abyssShading';
import { AbyssTerrain } from './abyssTerrain';
import { AbyssAtmosphere, CEILING_Y, SUN_DIR } from './abyssAtmosphere';
import { AbyssReef } from './abyssCoral';
import { AbyssLandmarks } from './abyssLandmarks';
import { AbyssFauna } from './abyssFauna';
import { AbyssWaterColumn } from './abyssWaterColumn';
import { AbyssPost } from './abyssPost';
import { AbyssAudio } from './abyssAudio';

/**
 * Drowned Sky — the level's entry point.
 *
 * The premise: the sea is overhead. The camera and the ground the player stands on are in air, the
 * water hangs above as a ceiling with its own swell and sun, and everything that swims lives in the
 * slab under it. Light comes through the interface as shafts and lands as caustics.
 */

/**
 * Quality tiers. The level is heavy by default (3 M triangles); on a small or slow display it steps
 * down instead of dropping frames, and the reef respect the cap when scatters are generated.
 */
export type QualityTier = 'high' | 'balanced' | 'low';

export function detectQuality(): QualityTier {
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('quality');
  if (forced === 'high' || forced === 'balanced' || forced === 'low') return forced;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const small = Math.min(window.innerWidth, window.innerHeight) < 620;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (coarse || cores <= 4) return 'low';
  if (small || cores <= 6) return 'balanced';
  return 'high';
}

const QUALITY: Record<QualityTier, { reefScale: number; shadowMap: number; pixelRatio: number; bloom: boolean }> = {
  high: { reefScale: 1.0, shadowMap: 2048, pixelRatio: 1.75, bloom: true },
  balanced: { reefScale: 0.72, shadowMap: 1536, pixelRatio: 1.4, bloom: true },
  low: { reefScale: 0.45, shadowMap: 1024, pixelRatio: 1.0, bloom: false },
};

const FLOOR_MIN = 0;
const CEILING_MAX = CEILING_Y - 2.5;
const BOUNDS_RADIUS = 250;

/**
 * Collect every shader that fails to link, and show it in the page.
 *
 * There is no GPU in the build environment, so the only place a real GLSL error ever surfaces is the
 * player's browser — and "check the console" is a poor way to report that. This installs three's own
 * `onShaderError` hook (called on the first use of a program, with the full source of both stages) and
 * lets the level tell on itself: the level status line, the toast, and `drownedSkyStats().shaderErrors`
 * all report it. The message is kept short on screen and complete in the returned object.
 */
interface ShaderFailure {
  message: string;
  stage: 'vertex' | 'fragment' | 'link';
  line: number | null;
  source: string;
}

const shaderFailures: ShaderFailure[] = [];

function shaderErrorReport(): ShaderFailure[] {
  return shaderFailures.map((f) => ({ ...f }));
}

function installShaderErrorReport(renderer: THREE.WebGLRenderer): void {
  renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
    const stages: Array<[ShaderFailure['stage'], WebGLShader]> = [
      ['vertex', vertexShader],
      ['fragment', fragmentShader],
    ];
    const parts: string[] = [];

    for (const [stage, shader] of stages) {
      const log = (gl.getShaderInfoLog(shader) ?? '').trim();
      if (!log) continue;
      const source = gl.getShaderSource(shader) ?? '';
      // Keep the whole log; slice only what is displayed. The failing line gets context around it.
      const lineMatch = /(?:ERROR|WARNING):\s*\d+:(\d+)/.exec(log);
      const line = lineMatch ? parseInt(lineMatch[1], 10) : null;
      const lines = source.split('\n');
      const context =
        line === null
          ? ''
          : lines
              .slice(Math.max(0, line - 3), line + 2)
              .map((l, i) => `${Math.max(1, line - 2) + i === line ? '>>' : '  '} ${l.trim()}`)
              .join('\n');
      shaderFailures.push({ message: log, stage, line, source });
      parts.push(`[${stage}${line === null ? '' : ` line ${line}`}] ${log.split('\n')[0]}${context ? `\n${context}` : ''}`);
    }

    if (!parts.length) {
      const log = (gl.getProgramInfoLog(program) ?? '').trim();
      shaderFailures.push({ message: log || 'program failed to link', stage: 'link', line: null, source: '' });
      parts.push(`[link] ${log || 'program failed to link'}`);
    }

    // Console keeps the fully-formatted form for copy/paste; the HUD gets a one-line summary.
    console.error('Drowned Sky: shader failed to compile\n' + parts.join('\n\n'));

    const status = document.getElementById('load-step');
    if (status) status.textContent = `shader error — ${parts[0].split('\n')[0].slice(0, 140)}`;
    const loading = document.getElementById('loading');
    loading?.classList.remove('done');
    const toast = document.getElementById('toast');
    if (toast) toast.textContent = `SHADER ERROR: ${shaderFailures[0].message.split('\n')[0].slice(0, 90)}`;
  };
}

class DrownedSkyLevel {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly terrain: AbyssTerrain;
  private readonly atmosphere: AbyssAtmosphere;
  private readonly reef: AbyssReef;
  private readonly landmarks: AbyssLandmarks;
  private readonly fauna: AbyssFauna;
  private readonly water: AbyssWaterColumn;
  private readonly post: AbyssPost;
  private readonly audio = audio;
  private readonly clock = new THREE.Clock();

  // Walk controls
  private readonly keys = new Set<string>();
  private yaw = Math.PI * 0.9;
  private pitch = -0.05;
  private readonly eye = new THREE.Vector3(0, 0, 0);
  private readonly velocity = new THREE.Vector3();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private flyMode = false;
  private paused = false;
  private elapsed = 0;
  private frames = 0;
  private fpsAccum = 0;
  private fps = 0;
  private lastFrame = { mean: 0, spread: 0, saturated: 0 };
  private frameSampleCounter = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly quality: QualityTier = 'high'
  ) {
    const q = QUALITY[quality];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    installShaderErrorReport(this.renderer);

    this.scene.fog = new THREE.FogExp2(0x1b5567, 0.0046);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 3000);
    this.camera.position.set(0, 2.2, 0);

    this.terrain = new AbyssTerrain();
    this.atmosphere = new AbyssAtmosphere();
    this.atmosphere.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    this.reef = new AbyssReef(this.terrain, 918273, q.reefScale);
    this.landmarks = new AbyssLandmarks(this.terrain, CEILING_Y);
    this.fauna = new AbyssFauna({ radius: BOUNDS_RADIUS, floorMin: FLOOR_MIN, ceilingMax: CEILING_MAX });
    this.water = new AbyssWaterColumn(CEILING_Y - 2.0, CEILING_Y - 13.5, 520);

    this.scene.add(this.terrain.group);
    this.scene.add(this.atmosphere.group);
    this.scene.add(this.reef.group);
    this.scene.add(this.landmarks.group);
    this.scene.add(this.fauna.group);
    this.scene.add(this.water.group);

    this.post = new AbyssPost(this.renderer, this.scene, this.camera, q.bloom);
    this.post.setSize(window.innerWidth, window.innerHeight);

    this.eye.set(0, this.terrain.heightAt(0, 0) + 1.72, 0);

    this.bindEvents();
    this.updateHud();
    // Exposed for the level's verification script: the numbers it asserts on are the same ones the
    // HUD shows, so this cannot drift from what the player sees.
    (window as unknown as { drownedSkyStats: () => unknown }).drownedSkyStats = () => ({
      fps: this.fps,
      eye: this.eye.toArray(),
      flyMode: this.flyMode,
      paused: this.paused,
      reefGrowths: this.reef.count,
      shoalFish: this.fauna.schools.reduce((n, s) => n + s.count, 0),
      largeAnimals: this.fauna.patrols.length,
      eels: this.fauna.eels.length,
      colliders: this.landmarks.colliders.length,
      ceilingY: CEILING_Y,
      quality: this.quality,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      frame: this.lastFrame,
      shaderErrors: shaderErrorReport(),
    });
    (window as unknown as { drownedSkyAudio?: AbyssAudio }).drownedSkyAudio = this.audio;
    this.renderer.setAnimationLoop(() => this.tick());
  }

  // ----------------------------------------------------------------------------------------------
  // Input
  // ----------------------------------------------------------------------------------------------

  private bindEvents(): void {
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF') this.toggleFly();
      if (e.code === 'Escape' || e.code === 'KeyP') this.togglePause();
      if (e.code === 'KeyM') {
        this.audio.setMuted(!this.audio.muted);
        this.setBadge('audio-badge', this.audio.muted ? 'SOUND OFF' : 'SOUND ON');
      }
      if (e.code === 'KeyH') document.body.classList.toggle('hide-hud');
      if (e.code === 'KeyR') this.respawn();
      if (e.code.startsWith('Digit') && e.code.length === 5) {
        const n = parseInt(e.code.slice(5), 10) - 1;
        this.gotoViewpoint(n);
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
      this.audio.unlock();
    });
    this.canvas.addEventListener('pointerup', (e) => {
      this.dragging = false;
      this.canvas.releasePointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw -= dx * 0.0032;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0028, -1.35, 1.35);
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.flyMode) return;
        this.eye.addScaledVector(this.forwardVector(), -Math.sign(e.deltaY) * 3.5);
        e.preventDefault();
      },
      { passive: false }
    );

    document.querySelectorAll<HTMLElement>('[data-viewpoint]').forEach((el) => {
      el.addEventListener('click', () => this.gotoViewpoint(parseInt(el.dataset.viewpoint ?? '0', 10)));
    });
    document.getElementById('btn-fly')?.addEventListener('click', () => this.toggleFly());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.togglePause());
    document.getElementById('btn-mute')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.muted);
      this.setBadge('audio-badge', this.audio.muted ? 'SOUND OFF' : 'SOUND ON');
    });
    document.getElementById('btn-respawn')?.addEventListener('click', () => this.respawn());
    document.getElementById('btn-shots')?.addEventListener('click', () => this.screenshot());
    document.querySelectorAll<HTMLElement>('[data-quality]').forEach((el) => {
      el.addEventListener('click', () => this.applyQuality(el.dataset.quality as QualityTier));
      el.classList.toggle('active', el.dataset.quality === this.quality);
    });
  }

  /**
   * Change quality. Density is baked into the scatter, so the reef is rebuilt rather than patched; the
   * rest is one-time state and applies immediately.
   */
  private applyQuality(tier: QualityTier): void {
    const url = new URL(window.location.href);
    url.searchParams.set('quality', tier);
    window.history.replaceState({}, '', url);
    if (tier === this.quality) return;
    this.toast(`Quality: ${tier} — reloading the reef`);
    window.setTimeout(() => window.location.reload(), 350);
  }

  private toggleFly(): void {
    this.flyMode = !this.flyMode;
    this.updateHud();
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.setBadge('audio-badge', this.paused ? 'PAUSED' : 'RUNNING');
    const overlay = document.getElementById('pause-overlay');
    if (overlay) overlay.classList.toggle('visible', this.paused);
  }

  private respawn(): void {
    this.eye.set(0, this.terrain.heightAt(0, 0) + 1.72, 6);
    this.velocity.set(0, 0, 0);
    this.yaw = Math.PI;
    this.pitch = -0.02;
    this.toast('Returned to the staging ground');
  }

  private gotoViewpoint(index: number): void {
    const views: Array<{ pos: THREE.Vector3; yaw: number; pitch: number; label: string }> = [
      { pos: new THREE.Vector3(2, 0, 14), yaw: Math.PI, pitch: 0.02, label: 'Staging ground' },
      { pos: new THREE.Vector3(-18, 0, -26), yaw: Math.PI * 0.62, pitch: 0.12, label: 'The reef shelf' },
      { pos: new THREE.Vector3(34, 0, 30), yaw: Math.PI * 1.35, pitch: 0.3, label: 'Under the windows' },
      { pos: new THREE.Vector3(-42, 0, 44), yaw: Math.PI * 0.85, pitch: -0.06, label: 'Gorge mouth' },
    ];
    const view = views[index];
    if (!view) return;
    const y = view.pos.y || this.terrain.heightAt(view.pos.x, view.pos.z) + 1.72;
    this.eye.set(view.pos.x, y + 1.72, view.pos.z);
    this.yaw = view.yaw;
    this.pitch = view.pitch;
    this.velocity.set(0, 0, 0);
    this.flyMode = false;
    this.updateHud();
    this.toast(view.label);
  }

  private toast(text: string): void {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('visible');
    window.setTimeout(() => el.classList.remove('visible'), 1600);
  }

  private setBadge(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  private updateHud(): void {
    this.setBadge('mode-badge', this.flyMode ? 'FREE FLY' : 'ON FOOT');
    const flyBtn = document.getElementById('btn-fly');
    if (flyBtn) flyBtn.textContent = this.flyMode ? 'Fly mode: ON  [F]' : 'Fly mode: OFF  [F]';
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.textContent = this.paused ? 'Resume  [P]' : 'Pause sim  [P]';
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.post.setSize(w, h);
  }

  /**
   * Sample the rendered frame and report whether anything is actually being drawn. Used by the
   * verification script (and handy when reporting a black screen), because a level that renders
   * nothing still reports a healthy frame rate.
   */
  private frameStats(): { mean: number; spread: number; saturated: number } {
    const w = 96;
    const h = 60;
    const scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const ctx = scratch.getContext('2d');
    if (!ctx) return { mean: 0, spread: 0, saturated: 0 };
    ctx.drawImage(this.renderer.domElement, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let min = 255;
    let max = 0;
    let saturated = 0;
    for (let i = 0; i < data.length; i += 4) {
      const l = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
      sum += l;
      if (l < min) min = l;
      if (l > max) max = l;
      if (l > 0.96) saturated++;
    }
    const pixels = data.length / 4;
    return { mean: sum / pixels, spread: max - min, saturated: saturated / pixels };
  }

  private screenshot(): void {
    // Render once into a fresh frame so the canvas is readable, then download.
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `drowned-sky-${Date.now()}.png`;
    a.click();
    this.toast('Frame saved');
  }

  // ----------------------------------------------------------------------------------------------
  // Simulation
  // ----------------------------------------------------------------------------------------------

  private forwardVector(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    );
  }

  private move(dt: number): void {
    const forward = this.forwardVector();
    const right = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    const wish = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) wish.add(forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) wish.sub(forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) wish.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) wish.sub(right);
    if (this.keys.has('Space') && this.flyMode) wish.y += 1;
    if (this.keys.has('KeyC') && this.flyMode) wish.y -= 1;

    const speed = this.flyMode ? (this.keys.has('ShiftLeft') ? 34 : 12) : this.keys.has('ShiftLeft') ? 7.4 : 3.4;
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);

    // Damped acceleration, which reads as having mass in the water vapour.
    const accel = this.flyMode ? 6.5 : 11;
    this.velocity.x += (wish.x - this.velocity.x) * Math.min(1, dt * accel);
    this.velocity.y += (wish.y - this.velocity.y) * Math.min(1, dt * (this.flyMode ? 6.5 : 9));
    this.velocity.z += (wish.z - this.velocity.z) * Math.min(1, dt * accel);

    this.eye.addScaledVector(this.velocity, dt);

    if (!this.flyMode) {
      const ground = this.terrain.heightAt(this.eye.x, this.eye.z) + 1.72;
      this.eye.y += (ground - this.eye.y) * Math.min(1, dt * 12);
    } else {
      this.eye.y = THREE.MathUtils.clamp(this.eye.y, this.terrain.heightAt(this.eye.x, this.eye.z) + 0.9, CEILING_MAX);
    }

    // Solid bits: push the walker out of arches, terrace shelves and the cathedral.
    const feet = this.eye.y - 1.72;
    for (const c of this.landmarks.colliders) {
      if (c.position.y - c.radius > feet + 2.4 || c.position.y + c.radius < feet - 0.5) continue;
      const dx = this.eye.x - c.position.x;
      const dz = this.eye.z - c.position.z;
      const d = Math.hypot(dx, dz);
      const minD = c.radius * 0.92;
      if (d < minD && d > 1e-4) {
        this.eye.x = c.position.x + (dx / d) * minD;
        this.eye.z = c.position.z + (dz / d) * minD;
      }
    }

    // Keep the player inside the valley; the walls are a soft stop rather than a hard wall.
    const r = Math.hypot(this.eye.x, this.eye.z);
    if (r > BOUNDS_RADIUS * 0.94) {
      const k = (BOUNDS_RADIUS * 0.94) / r;
      this.eye.x *= k;
      this.eye.z *= k;
    }
  }

  private tick(): void {
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    this.elapsed += this.paused ? 0 : dt;

    if (!this.paused) {
      this.move(dt);
      this.fauna.update(dt, this.elapsed, new THREE.Vector3(0, 8, 0));
      tickAbyssUniforms(this.elapsed);
      this.water.update(this.elapsed);
    }

    this.atmosphere.update(this.elapsed, this.eye);

    this.camera.position.copy(this.eye);
    const target = this.eye.clone().add(this.forwardVector());
    this.camera.lookAt(target);

    // Keep the fog in step with the light and the depth.
    const fog = this.scene.fog as THREE.FogExp2;
    fog.density = THREE.MathUtils.lerp(0.0055, 0.0032, THREE.MathUtils.clamp(this.eye.y / CEILING_Y, 0, 1));

    this.post.update(this.elapsed, SUN_DIR, CEILING_Y);
    void abyssUniforms;
    this.post.composer.render();
    // Sample every few frames, immediately after drawing, so the readback is valid.
    if (this.frameSampleCounter++ % 20 === 0) this.lastFrame = this.frameStats();

    // Whale calls follow whichever animal is closest.
    let nearest = 999;
    for (const patrol of this.fauna.patrols) {
      nearest = Math.min(nearest, patrol.group.position.distanceTo(this.eye));
    }
    this.audio.update(dt, nearest, 0);

    // HUD telemetry
    this.frames++;
    this.fpsAccum += raw;
    if (this.fpsAccum > 0.4) {
      this.fps = Math.round(this.frames / this.fpsAccum);
      this.frames = 0;
      this.fpsAccum = 0;
      this.setBadge('fps-badge', `${this.fps} fps`);
      const depthValue = this.eye.y;
      this.setBadge('alt-badge', `${depthValue.toFixed(1)} m`);
      this.setBadge('reef-badge', `${this.reef.count.toLocaleString()} growths`);
      this.setBadge('fauna-badge', `${this.fauna.schools.reduce((n, s) => n + s.count, 0)} shoal fish`);
    }
  }
}

const audio = new AbyssAudio();

function boot(): void {
  const canvas = document.getElementById('abyss-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const loading = document.getElementById('loading');
  const step = document.getElementById('load-step');
  const setStep = (text: string) => {
    if (step) step.textContent = text;
  };

  const start = () => {
    try {
      setStep('carving the valley floor');
      const quality = detectQuality();
      setStep(`building the reef (${quality} quality)`);
      const level = new DrownedSkyLevel(canvas, quality);
      (window as unknown as { __level?: DrownedSkyLevel }).__level = level;
    } catch (err) {
      // A shader or context failure must not leave the player staring at a spinner.
      console.error(err);
      setStep('this device could not start the level — see the console');
      return;
    }
    loading?.classList.add('done');
    document.body.classList.add('ready');
    window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
    window.addEventListener('keydown', () => audio.unlock(), { once: true });
  };

  // Give the browser one frame to paint the loading state before the heavy procedural build.
  requestAnimationFrame(() => window.setTimeout(start, 40));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
