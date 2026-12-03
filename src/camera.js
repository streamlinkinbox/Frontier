// ---------------------------------------------------------------------------
// camera.js — orbit / deck-follow camera with presets, touch support and
// shock shake. The deck camera rides the deformed deck (same sway model as
// the shader) so you can feel the bridge move from road level.
// ---------------------------------------------------------------------------

import { m4perspective, m4lookAt, clamp } from './math.js';
import { DECK_PIN } from './sway.js';

const DEG = Math.PI / 180;

export class Camera {
  constructor(sway, cfg) {
    this.sway = sway;
    this.cfg = cfg;
    this.fov = 55 * DEG;
    this.near = 3;
    this.far = 15000;

    this.mode = 'orbit';
    this.autoOrbit = false;
    this.yaw = 32 * DEG;
    this.pitch = 13 * DEG;
    this.dist = 2150;
    this.target = [0, 105, 0];

    this.deckT = 0;
    this.aspect = 16 / 9;
    this.eye = [0, 0, 0];
    this.view = null;
    this.proj = null;

    this._bindInput();
  }

  preset(name) {
    const c = this.cfg;
    this.mode = 'orbit';
    if (name === 'overview') {
      this.target = [0, 105, 0]; this.yaw = 32 * DEG; this.pitch = 13 * DEG; this.dist = 2150;
    } else if (name === 'tower') {
      this.target = [c.towerX * 0.9, c.deckY + 80, 0];
      this.yaw = 62 * DEG; this.pitch = 10 * DEG; this.dist = 640;
    } else if (name === 'water') {
      this.target = [0, 150, 0]; this.yaw = 205 * DEG; this.pitch = -9 * DEG; this.dist = 1050;
    } else if (name === 'side') {
      this.target = [0, 110, 0]; this.yaw = 90 * DEG; this.pitch = 5 * DEG; this.dist = 2750;
    } else if (name === 'deck') {
      this.mode = 'deck';
    }
  }

  _bindInput() {
    const el = this.el = document.getElementById('view');
    let dragging = false, panning = false, lx = 0, ly = 0;
    let pinchD = 0;

    const down = (e) => {
      dragging = true;
      panning = e.button === 2 || e.shiftKey;
      lx = e.clientX; ly = e.clientY;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      if (panning) {
        this.mode = 'orbit';
        const k = this.dist * 0.0011;
        const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
        // pan along camera right / world-up-ish
        this.target[0] += (-dx * cy) * k;
        this.target[2] += (dx * sy) * k;
        this.target[1] += dy * k;
      } else {
        this.yaw -= dx * 0.005;
        this.pitch = clamp(this.pitch + dy * 0.004, -0.5, 1.35);
      }
    };
    const up = () => { dragging = false; panning = false; };
    const wheel = (e) => {
      e.preventDefault();
      this.mode = 'orbit';
      this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.0011), 90, 6500);
    };
    const touchZoom = (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (pinchD) {
          this.dist = clamp(this.dist * (pinchD / d), 90, 6500);
        }
        pinchD = d;
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('touchstart', touchZoom, { passive: true });
    el.addEventListener('touchmove', touchZoom, { passive: true });
    el.addEventListener('touchend', () => { pinchD = 0; }, { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  update(dt) {
    const sway = this.sway;
    const shake = sway.shake(performance.now() / 1000);

    if (this.mode === 'deck') {
      this.deckT += dt;
      const span = 1680;
      const x = -840 + ((this.deckT * 15) % span);
      const out = [0, 0, 0];
      sway.deform(x, this.cfg.deckY + 2.7, -6.6, out);
      const ahead = [0, 0, 0];
      sway.deform(x + 130, this.cfg.deckY + 5.5, -1.5, ahead);
      this.eye = [out[0] + shake[0], out[1] + shake[1], out[2] + shake[2]];
      const tgt = [ahead[0] + shake[0], ahead[1] + shake[1], ahead[2] + shake[2]];
      this.view = m4lookAt(this.eye, tgt, [0, 1, 0]);
    } else {
      if (this.autoOrbit) this.yaw += dt * 0.03;
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      this.eye = [
        this.target[0] + this.dist * Math.sin(this.yaw) * cp + shake[0],
        this.target[1] + this.dist * sp + shake[1],
        this.target[2] + this.dist * Math.cos(this.yaw) * cp + shake[2],
      ];
      const tgt = [this.target[0] + shake[0], this.target[1] + shake[1], this.target[2] + shake[2]];
      this.view = m4lookAt(this.eye, tgt, [0, 1, 0]);
    }
    this.proj = m4perspective(this.fov, this.aspect, this.near, this.far);
  }

  setAspect(aspect) {
    this.aspect = aspect;
  }
}