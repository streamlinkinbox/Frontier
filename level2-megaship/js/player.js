// ============ player.js — Unreal-style WASD fly camera + racer spectate ============
import { clamp, DEG, v3rotQuat, m4Ident, m4LookAt, m4Perspective } from './math.js';

export class PlayerCam {
  constructor(canvas, sim) {
    this.canvas = canvas; this.sim = sim;
    this.pos = [5, 3, 0];           // world position
    this.yaw = -Math.PI / 2;        // face ship +x at spawn
    this.pitch = 0;
    this.vel = [0, 0, 0];
    this.baseSpeed = 13;
    this.boost = 1;
    this.keys = new Set();
    this.mode = 'fly';              // 'fly' | 'spectate'
    this.specIdx = 0;
    this.locked = false;
    this.dragging = false;
    this.sensitivity = 0.0022;
    this.view = m4Ident();
    this.proj = m4Ident();
    this.fwd = [0, 0, -1]; this.right = [1, 0, 0]; this.up = [0, 1, 0];
    this.fov = 72 * DEG;
    this._specSmoothPos = null;
    this._bindEvents();
    this.respawn();
  }

  respawn() {
    const q = this.sim.shipQ;
    v3rotQuat(this.pos, q, [5, 3.2, 0]);
    const dir = v3rotQuat([0, 0, 0], q, [1, 0, 0]);
    this.yaw = Math.atan2(dir[0], -dir[2]);
    this.pitch = Math.asin(clamp(dir[1], -1, 1));
    this.vel = [0, 0, 0];
    this._specSmoothPos = null;
  }

  _bindEvents() {
    const cv = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'tab') {
        e.preventDefault();
        this.cycleSpectate();
      }
      if (k === 'r') this.respawn();
      if ([' ', 'w', 'a', 's', 'd', 'q', 'e', 'c'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    cv.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        if (!this.locked && cv.requestPointerLock) {
          const p = cv.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        }
        this.dragging = true;
      }
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = (document.pointerLockElement === cv);
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked && !this.dragging) return;
      this.yaw += e.movementX * this.sensitivity;
      this.pitch -= e.movementY * this.sensitivity;
      this.pitch = clamp(this.pitch, -88 * DEG, 88 * DEG);
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.baseSpeed = clamp(this.baseSpeed * (e.deltaY > 0 ? 0.88 : 1.14), 3, 70);
    }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  cycleSpectate() {
    const pods = this.sim.racers?.pods;
    if (!pods) return;
    if (this.mode === 'fly') { this.mode = 'spectate'; this.specIdx = 0; }
    else {
      this.specIdx++;
      if (this.specIdx >= pods.length) { this.mode = 'fly'; this.specIdx = 0; }
    }
    this._specSmoothPos = null;
  }

  update(dt) {
    const sim = this.sim;
    const k = this.keys;
    this.boost = (k.has('shift')) ? 2.6 : 1;

    if (this.mode === 'fly') {
      // basis
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const f = [cp * sy, sp, -cp * cy];
      // right = normalize(cross(f, worldUp)) = (cy, 0, sy)
      const rgt = [cy, 0, sy];
      const upv = [0, 1, 0];

      let mx = 0, my = 0, mz = 0;
      if (k.has('w')) { mx += f[0]; my += f[1]; mz += f[2]; }
      if (k.has('s')) { mx -= f[0]; my -= f[1]; mz -= f[2]; }
      if (k.has('d')) { mx += rgt[0]; mz += rgt[2]; }
      if (k.has('a')) { mx -= rgt[0]; mz -= rgt[2]; }
      if (k.has('e') || k.has(' ')) my += 1;
      if (k.has('q') || k.has('c')) my -= 1;
      const ml = Math.hypot(mx, my, mz);
      const spd = this.baseSpeed * this.boost;
      const desired = ml > 0 ? [mx / ml * spd, my / ml * spd, mz / ml * spd] : [0, 0, 0];
      const sm = Math.min(1, dt * 11);
      this.vel[0] += (desired[0] - this.vel[0]) * sm;
      this.vel[1] += (desired[1] - this.vel[1]) * sm;
      this.vel[2] += (desired[2] - this.vel[2]) * sm;
      this.pos[0] += this.vel[0] * dt;
      this.pos[1] += this.vel[1] * dt;
      this.pos[2] += this.vel[2] * dt;
      this.fwd = f; this.right = rgt; this.up = upv;
    } else {
      // spectate a racer pod
      const pod = sim.racers?.pods[this.specIdx];
      if (pod) {
        const pw = v3rotQuat([0, 0, 0], sim.shipQ, [pod.x, pod.y, pod.z]);
        const off = v3rotQuat([0, 0, 0], sim.shipQ, [-7.2, 2.7, 0]);
        const look = v3rotQuat([0, 0, 0], sim.shipQ, [pod.x + 11, pod.y + 0.5, pod.z * 0.6]);
        const targetPos = [pw[0] + off[0], pw[1] + off[1], pw[2] + off[2]];
        if (!this._specSmoothPos) this._specSmoothPos = [...targetPos];
        const sm = Math.min(1, dt * 5.5);
        for (let i = 0; i < 3; i++) this._specSmoothPos[i] += (targetPos[i] - this._specSmoothPos[i]) * sm;
        this.pos = this._specSmoothPos;
        // orientation: look at target, up = ship up
        const shipUp = v3rotQuat([0, 0, 0], sim.shipQ, [0, 1, 0]);
        const z = [this.pos[0] - look[0], this.pos[1] - look[1], this.pos[2] - look[2]];
        const zl = Math.hypot(...z) || 1; z[0] /= zl; z[1] /= zl; z[2] /= zl;
        let x = [shipUp[1] * z[2] - shipUp[2] * z[1], shipUp[2] * z[0] - shipUp[0] * z[2], shipUp[0] * z[1] - shipUp[1] * z[0]];
        const xl = Math.hypot(...x) || 1; x[0] /= xl; x[1] /= xl; x[2] /= xl;
        const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
        this.fwd = [-z[0], -z[1], -z[2]];
        this.right = x; this.up = y;
        this.fov = (74 + clamp(pod.vx * 0.22, 0, 14)) * DEG;
      }
    }

    // ---- structural shake (world-space jitter)
    const sh = sim.shakeBase * 0.5 + sim.shake;
    if (sh > 0.002) {
      const t = sim.time * 31;
      const amp = Math.min(sh, 2.2) * 0.16;
      this.pos[0] += Math.sin(t * 1.9) * amp;
      this.pos[1] += Math.sin(t * 2.7 + 1.3) * amp;
      this.pos[2] += Math.sin(t * 1.4 + 4.1) * amp;
      if (this.mode === 'fly') {
        this.yaw += Math.sin(t * 2.2) * sh * 0.0016;
        this.pitch += Math.sin(t * 1.7 + 2) * sh * 0.0014;
      }
    }
    // G-load FOV kick
    const gFov = clamp((sim.gDisplay - 1) * 0.9, 0, 7) * DEG;
    if (this.mode === 'fly') this.fov = 72 * DEG + gFov;
  }

  getCamera(aspect) {
    const eye = this.pos;
    const center = [eye[0] + this.fwd[0], eye[1] + this.fwd[1], eye[2] + this.fwd[2]];
    m4LookAt(this.view, eye, center, this.up);
    m4Perspective(this.proj, this.fov, aspect, 0.12, 3000);
    return {
      view: this.view, proj: this.proj,
      pos: eye, fwd: this.fwd, right: this.right, up: this.up, fov: this.fov,
    };
  }
}