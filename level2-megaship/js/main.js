// ============ main.js — bootstrap + frame loop ============
import { createGPU, makeUniformBuffer } from './gpu.js';
import { RNG } from './math.js';
import { buildAllMeshes } from './ship.js';
import { Sim } from './sim.js';
import { Racers } from './racers.js';
import { PlayerCam } from './player.js';
import { Renderer } from './renderer.js';
import { makeFramePacker } from './frame.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';

const canvas = document.getElementById('view');
const startOverlay = document.getElementById('startOverlay');
const startBtn = document.getElementById('startBtn');
const fatal = document.getElementById('fatal');
const fatalMsg = document.getElementById('fatalMsg');

function showFatal(msg) {
  fatal.classList.remove('hidden');
  fatalMsg.textContent = msg;
  startOverlay.classList.add('hidden');
}

(async function main() {
  let gpu;
  try {
    gpu = await createGPU(canvas);
  } catch (e) {
    showFatal(e.message || String(e));
    return;
  }
  const { device, context, format } = gpu;

  const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  const rng = new RNG(seed);

  const hud = new HUD();
  const audio = new AudioEngine();
  const meshes = buildAllMeshes(device, rng);
  const sim = new Sim(rng, audio, hud);
  const racers = new Racers(sim, rng);
  sim.racers = racers;
  const player = new PlayerCam(canvas, sim);
  const renderer = new Renderer(device, context, format, meshes);

  // ---------- resize ----------
  const DPR_CAP = 1.75;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      renderer.resize(w, h);
    }
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- start ----------
  let started = false;
  let unlockedHintShown = false;
  function start() {
    if (started) return;
    started = true;
    startOverlay.style.transition = 'opacity .5s';
    startOverlay.style.opacity = '0';
    setTimeout(() => startOverlay.classList.add('hidden'), 520);
    hud.show();
    audio.init();
    hud.banner('LEVEL 2 // MEGASHIP COLLAPSE — RACE BEGINS', 'warn', 3.5);
    try { canvas.requestPointerLock?.(); } catch (e) { void e; }
  }
  startBtn.addEventListener('click', start);
  canvas.addEventListener('click', () => { if (started) { try { canvas.requestPointerLock?.(); } catch (e) { void e; } } });
  document.addEventListener('pointerlockchange', () => {
    if (started && document.pointerLockElement !== canvas && !unlockedHintShown) {
      unlockedHintShown = true;
      hud.banner('MOUSE UNLOCKED — CLICK TO RE-LOCK (DRAG-LOOK STILL WORKS)', 'info', 3);
    }
    if (document.pointerLockElement === canvas) unlockedHintShown = false;
  });

  // ---------- keys: help / mute ----------
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'h') hud.toggleHelp();
    if (k === 'm') {
      const muted = audio.toggleMute();
      hud.banner(muted ? 'AUDIO MUTED' : 'AUDIO ON', 'info', 1.4);
    }
  });

  // ---------- frame uniforms ----------
  const packer = makeFramePacker(sim);

  // ---------- main loop ----------
  let last = performance.now();
  let fps = 60;
  sim.assembleInstances(); // one static frame before launch

  function tick(now) {
    requestAnimationFrame(tick);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    fps += (1 / Math.max(dt, 1e-4) - fps) * 0.05;

    if (window.__gpuLost) {
      showFatal('The WebGPU device was lost (driver reset or context loss). Reload the page.');
      return;
    }

    resize();
    player.update(dt);
    sim.camPos = player.pos;
    sim.playerLocal = sim.worldToLocal(player.pos, [0, 0, 0]);
    if (started) sim.update(dt);
    audio.setListener(player.pos, player.right);
    if (started) audio.update(dt, sim);

    const aspect = canvas.width / Math.max(1, canvas.height);
    const cam = player.getCamera(aspect);
    packer.pack(cam);
    hud.whiteFlash(sim.flashWhite);
    hud.update(sim, racers, player, dt, fps);

    renderer.render({
      frameArr: packer.frameArr,
      lightsArr: sim.lightsArr,
      inst: sim.idata,
      parts: { data: sim.partData, count: sim.partCount },
    });
  }
  requestAnimationFrame(tick);

  // debug hooks
  window.FRONTIER = { sim, racers, player, renderer, hud, audio };
})().catch((e) => {
  console.error(e);
  showFatal('Initialization failed: ' + (e && e.message ? e.message : String(e)));
});