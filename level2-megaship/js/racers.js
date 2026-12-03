// ============ racers.js — simulated AI racing pods (BOW → STERN) ============
import { SHIP } from './ship.js';
import { clamp, qMul, qFromAxisAngle, qNormalize, m4Compose, v3rotQuat } from './math.js';

const L = SHIP.L;

const SPECS = [
  { name: 'RAVEN-1',  color: [1.00, 0.30, 0.38], skill: 0.85, agg: 0.75 },
  { name: 'KOBRA',    color: [0.35, 1.00, 0.55], skill: 0.68, agg: 0.45 },
  { name: 'GHOST',    color: [0.78, 0.80, 1.00], skill: 0.78, agg: 0.60 },
  { name: 'TALON',    color: [1.00, 0.72, 0.20], skill: 0.60, agg: 0.95 },
];

export class Racers {
  constructor(sim, rng) {
    this.sim = sim; this.rng = rng;
    this.pods = SPECS.map((s, i) => ({
      idx: i, name: s.name, color: s.color, skill: s.skill, agg: s.agg,
      x: 0, z: 0, y: 1.3, targetZ: 0, vx: 0,
      roll: 0, pitch: 0, flash: 0, stumbleT: 0, scrapeCd: 0,
      state: 'grid', finishT: 0, respawnT: 0, bobPhase: rng.range(0, 6.28),
      glowAcc: 0, best: null,
    }));
    this.reset();
  }

  reset() {
    this.pods.forEach((p, i) => {
      p.x = 2.5 - i * 0.4;
      p.z = [-2.6, -0.9, 0.9, 2.6][i];
      p.targetZ = p.z;
      p.vx = 0; p.y = 1.3; p.roll = 0; p.pitch = 0; p.flash = 0;
      p.stumbleT = 0; p.state = 'grid'; p.finishT = 0; p.respawnT = 0;
    });
  }

  onExplosion(p, size) {
    for (const pod of this.pods) {
      if (pod.state !== 'race') continue;
      const dx = pod.x - p[0], dy = pod.y - p[1], dz = pod.z - p[2];
      const d = Math.hypot(dx, dy, dz);
      if (d < 15) {
        const f = (1 - d / 15) * size;
        pod.vx *= Math.max(0.35, 1 - 0.5 * f);
        pod.stumbleT = Math.max(pod.stumbleT, 0.8 + f);
        pod.flash = 1;
        pod.roll += this.rng.range(-0.8, 0.8) * f;
        if (d < 6 && this.rng.chance(0.3)) {
          // direct hit — dramatic spin-out recovery
          pod.stumbleT = 2.2;
          pod.vx *= 0.3;
        }
      }
    }
  }

  update(dt) {
    const sim = this.sim, rng = this.rng;
    const racing = sim.raceState === 'live';
    for (const pod of this.pods) {
      pod.flash = Math.max(0, pod.flash - dt * 2.2);
      pod.scrapeCd = Math.max(0, pod.scrapeCd - dt);
      pod.stumbleT = Math.max(0, pod.stumbleT - dt);

      if (pod.state === 'grid') {
        if (racing) { pod.state = 'race'; pod.vx = 4; }
        else { pod.vx *= Math.exp(-2 * dt); }
      }

      if (pod.state === 'race' || pod.state === 'finished') {
        // ---- target speed
        let base = (23 + pod.skill * 17) * (0.92 + 0.16 * Math.sin(sim.time * 0.7 + pod.bobPhase));
        if (sim.phase >= 2) base *= 0.88; // turbulence
        if (pod.stumbleT > 0) base *= 0.4;
        // ---- doors ahead: squeeze through closing airlocks
        const d = sim.doorNear(pod.x + 3.5, 7);
        if (d && d.open < 0.62) {
          const squeeze = clamp((0.62 - d.open) / 0.62, 0, 1);
          base *= 1 - 0.62 * squeeze;
          if (d.open < 0.3 && pod.scrapeCd <= 0) {
            pod.scrapeCd = 0.35;
            pod.flash = Math.max(pod.flash, 0.4);
            const a = sim.audioAt(d.x); sim.audio?.scrape(a.dist, a.wp);
            for (let k = 0; k < 5; k++) {
              sim.spawn(0, [d.x, pod.y + rng.range(-0.6, 0.8), pod.z + rng.range(-0.8, 0.8)],
                [rng.range(-2, 2), rng.range(0, 4), rng.sign() * rng.range(2, 7)],
                { size: 0.045, life: 0.3, col: [1, 0.85, 0.5], streak: 0.6, gravF: 1 });
            }
          }
        }
        // ---- cargo avoidance / collisions
        let steer = 0;
        for (const c of sim.cargo) {
          const dx = c.p[0] - pod.x;
          if (dx < -1 || dx > 13) continue;
          const dz = c.p[2] - pod.z;
          const rr = c.r + 1.0;
          if (Math.abs(dz) < rr + 0.7) {
            steer += (pod.z >= c.p[2] ? 1 : -1) * (rr + 0.7 - Math.abs(dz)) * 2.6;
            if (dx < c.r + 1.1 && Math.abs(dz) < rr * 0.8 && Math.abs(pod.y - c.p[1]) < c.r + 1.0) {
              // scrape the cargo
              const dir = [dx, pod.y - c.p[1] + 0.3, dz || 0.2];
              const l = Math.hypot(...dir) || 1;
              sim.pushCargo(c, [dir[0] / l, dir[1] / l, dir[2] / l], 14 + pod.vx * 0.35);
              pod.vx *= 0.86;
              pod.flash = Math.max(pod.flash, 0.55);
              pod.roll += rng.range(-0.35, 0.35);
              if (pod.scrapeCd <= 0) {
                pod.scrapeCd = 0.4;
                const a = sim.audioAt(pod.x); sim.audio?.clank(a.dist, 0.5, a.wp);
              }
              for (let k = 0; k < 7; k++) {
                sim.spawn(0, [pod.x + 1, pod.y, pod.z],
                  [rng.range(-3, 6), rng.range(0, 5), rng.range(-5, 5)],
                  { size: 0.05, life: 0.35, col: [1, 0.8, 0.45], streak: 0.7, gravF: 1 });
              }
            }
          }
        }
        pod.targetZ = clamp(pod.targetZ + steer * dt * (0.6 + pod.skill), -3.3, 3.3);
        // wall scrape
        if (Math.abs(pod.z) > 3.75) {
          pod.z = Math.sign(pod.z) * 3.75;
          pod.vx *= 1 - 1.1 * dt;
          if (pod.scrapeCd <= 0 && rng.chance(dt * 8)) {
            pod.scrapeCd = 0.3;
            const a = sim.audioAt(pod.x); sim.audio?.scrape(a.dist, a.wp);
            for (let k = 0; k < 4; k++) {
              sim.spawn(0, [pod.x, pod.y + 0.4, pod.z],
                [rng.range(-2, 4), rng.range(1, 5), -Math.sign(pod.z) * rng.range(2, 6)],
                { size: 0.04, life: 0.3, col: [1, 0.9, 0.6], streak: 0.6, gravF: 1 });
            }
          }
        }
        // ---- integrate
        const accel = pod.vx < base ? 14 : -9;
        pod.vx += clamp(base - pod.vx, -9 * dt, 14 * dt);
        pod.x += pod.vx * dt;
        pod.z += (pod.targetZ - pod.z) * Math.min(1, dt * (1.6 + pod.skill * 1.6));
        pod.y = 1.32 + Math.sin(sim.time * 1.7 + pod.bobPhase) * 0.13 - (pod.stumbleT > 0 ? 0.45 * Math.min(1, pod.stumbleT) : 0);
        const bank = clamp((pod.targetZ - pod.z) * 0.30, -0.55, 0.55);
        pod.roll += (bank + (pod.stumbleT > 0 ? Math.sin(sim.time * 22) * 0.4 * pod.stumbleT : 0) - pod.roll) * Math.min(1, dt * 6);
        pod.pitch += (clamp(-accel * 0.004, -0.12, 0.12) - pod.pitch) * Math.min(1, dt * 4);

        // ---- engine glow trail
        pod.glowAcc += dt;
        while (pod.glowAcc > 1 / 55) {
          pod.glowAcc -= 1 / 55;
          for (const zs of [-0.52, 0.52]) {
            sim.spawn(6, [pod.x - 1.85, pod.y + 0.02, pod.z + zs],
              [-pod.vx * 0.3 - 5, 0, 0],
              { size: 0.3 + pod.vx * 0.007, life: 0.09, col: [pod.color[0] * 0.5 + 0.5, 0.55, 0.25], alpha: 0.9, streak: 0.5, drag: 0 });
          }
        }
        // headlight
        sim.setPodLight(pod.idx, [pod.x + 2.4, pod.y + 0.2, pod.z], [1, 0.93, 0.8], 6.5 + pod.vx * 0.05);

        // ---- finish line
        if (pod.state === 'race' && pod.x >= L - 15) {
          pod.state = 'finished';
          pod.finishT = sim.raceTime;
          if (!pod.best || pod.finishT < pod.best) pod.best = pod.finishT;
          const mm = Math.floor(pod.finishT / 60), ss = (pod.finishT % 60).toFixed(1).padStart(4, '0');
          sim._banner(`${pod.name} CLEARED THE WRECK — ${mm}:${ss}`, 'info', 3);
          { const a = sim.audioAt(pod.x); sim.audio?.beep(a.dist, 0.8, a.wp); }
          pod.respawnT = 3.5 + rng.range(0, 5);
        }
        if (pod.state === 'finished') {
          pod.vx *= Math.exp(-1.2 * dt);
          pod.x = Math.min(pod.x + pod.vx * dt * 0.2, L - 5);
          pod.respawnT -= dt;
          if (pod.respawnT <= 0 && racing) {
            pod.state = 'grid';
            pod.x = 1.5 + rng.range(0, 2); pod.z = rng.range(-2.8, 2.8); pod.targetZ = pod.z;
            pod.vx = 0; pod.stumbleT = 0; pod.flash = 0;
          }
        }
      } else {
        // grid idle
        pod.x += 0; pod.vx *= Math.exp(-2 * dt);
        pod.y = 1.32 + Math.sin(sim.time * 1.7 + pod.bobPhase) * 0.1;
        sim.setPodLight(pod.idx, [pod.x + 2.4, pod.y + 0.2, pod.z], [1, 0.93, 0.8], 4);
        pod.glowAcc += dt;
        while (pod.glowAcc > 1 / 20) {
          pod.glowAcc -= 1 / 20;
          for (const zs of [-0.52, 0.52]) {
            sim.spawn(6, [pod.x - 1.85, pod.y, pod.z + zs], [-1.5, 0, 0],
              { size: 0.22, life: 0.08, col: [0.7, 0.4, 0.2], alpha: 0.7, drag: 0 });
          }
        }
      }
    }
  }

  fillInstances(bucket) {
    const sim = this.sim;
    const m = sim._m;
    const qLocal = [0, 0, 0, 1], qTmp = [0, 0, 0, 1], qWorld = [0, 0, 0, 1];
    const tWorld = [0, 0, 0];
    for (const pod of this.pods) {
      if (bucket.count >= 8) break;
      // pod orientation: forward +x, roll about x, pitch about z
      qFromAxisAngle(qLocal, [0, 0, 1], pod.pitch);
      const qRoll = [0, 0, 0, 1];
      qFromAxisAngle(qRoll, [1, 0, 0], pod.roll);
      qMul(qTmp, qRoll, qLocal);
      qNormalize(qTmp);
      qMul(qWorld, sim.shipQ, qTmp);
      v3rotQuat(tWorld, sim.shipQ, [pod.x, pod.y, pod.z]);
      const s = 1.18;
      m4Compose(m, qWorld, tWorld, [s, s, s]);
      // m is already in WORLD space (qWorld/tWorld include the ship attitude)
      const o = bucket.count * 24;
      bucket.data.set(m, o);
      bucket.data[o + 16] = 0.8 + pod.flash * 2.2;   // engine glow
      bucket.data[o + 17] = pod.flash;               // hit flash
      bucket.data[o + 18] = 0; bucket.data[o + 19] = 0;
      bucket.data[o + 20] = pod.color[0]; bucket.data[o + 21] = pod.color[1]; bucket.data[o + 22] = pod.color[2]; bucket.data[o + 23] = 1;
      bucket.count++;
    }
  }
}