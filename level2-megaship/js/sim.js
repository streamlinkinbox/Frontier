// ============ sim.js — the collapsing-ship simulation ============
// Everything happens in the SHIP FRAME: +x bow→stern, +y up (floor y=0),
// +z right. The ship attitude (shipQ) rotates the whole frame in world space;
// Earth / stars live in world space (sky shader).

import { SHIP, isWide, paneTransforms } from './ship.js';
import { MAX_PARTS, MAX_LIGHTS } from './renderer.js';
import {
  clamp, lerp, smoothstep, easeOut, easeIn, DEG, TAU,
  qMul, qFromAxisAngle, qNormalize, qIdent, qIntegrate,
  m4Mul, m4Compose, m4Ident, v3rotQuat,
} from './math.js';

const S = SHIP.S, N = SHIP.N, L = SHIP.L, H = SHIP.H, W2 = SHIP.W / 2;

export const PHASES = [
  { name: 'DEEP SPACE',           chip: 'chip-space',   dur: 46 },
  { name: 'DESCENT BURN',         chip: 'chip-descent', dur: 30 },
  { name: 'ATMOSPHERE COLLAPSE',  chip: 'chip-reentry', dur: 64 },
  { name: 'BREAKUP // GRAV-SLING SHOT', chip: 'chip-breakup', dur: 20 },
  { name: 'ORBIT RECOVERY',       chip: 'chip-reset',   dur: 14 },
];
export const CYCLE_T = PHASES.reduce((a, p) => a + p.dur, 0);

// particle kinds
export const K_SPARK = 0, K_FIRE = 1, K_SMOKE = 2, K_VENT = 3, K_RING = 4, K_FLASH = 5, K_GLOW = 6, K_DUST = 7, K_EMBER = 8;

const Q_IDENT = [0, 0, 0, 1];
const tmpV = [0, 0, 0], tmpV2 = [0, 0, 0];

export class Sim {
  constructor(rng, audio, hud) {
    this.rng = rng; this.audio = audio; this.hud = hud;
    this.time = 0;
    this.cycleT = 0; this.phase = -1; this.phaseT = 0;
    this.raceState = 'countdown'; this.countT = 4.6; this.raceTime = 0;
    this.flashWhite = 0;

    // ---- ship attitude
    this.shipQ = qIdent();
    this.omega = [0, 0, 0];          // world-frame angular velocity
    this.omegaLocal = [0, 0, 0];
    this.alphaLocal = [0, 0, 0];
    this.tumbleTarget = [0.03, 0.05, 0.02];
    this.tumbleT = 0;
    this.rollEvent = null;
    this.rollTimer = 8;
    this.tiltW = 0;
    this.shake = 0;
    this.gSpike = 0;
    this.gDisplay = 0.35;
    this.gravity = 0.35;
    this.gravMul = 1;
    this.gravEvent = null;
    this.gravEventTimer = 14;

    // ---- environment params
    this.heat = 0; this.atmo = 0; this.plasma = 0; this.alarm = 0; this.redAlert = 0;
    this.earthDist = 26000; this.earthR = 2600; this.earthSpin = 0;
    this.fogDensity = 0.0042;
    this.integrity = 100;
    this.pressure = 101;
    this.altKm = 412; this.velMs = 7612;
    this.explRate = 0.03; this.rockRate = 0.2; this.shakeBase = 0.02;

    const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    this.sunDir = norm([0.55, 0.42, -0.72]);
    this.earthBaseDir = norm([-0.30, -0.78, -0.55]);
    this.earthPos = [0, -20000, -14000];
    this.shipVelDir = [1, 0, 0];

    this.camPos = [0, 3, -30];
    this.playerLocal = [6, 3, 0];
    this.playerDone = false; this.playerTime = 0;

    // ---- sections
    this.sections = [];
    for (let i = 0; i < N; i++) {
      this.sections.push({
        i, x: i * S, variant: isWide(i) ? 1 : 0,
        state: 0, // 0 intact, 1 detaching, 2 detached, 3 reattaching
        t: 0, dur: 1.6, hold: 3,
        off: [0, 0, 0], offFrom: [0, 0, 0], offTo: [0, 0, 0], offVel: [0, 0, 0],
        rotQ: qIdent(), rotAxis: [1, 0, 0], rotSpd: 0,
        hang: (i === 6 || i === 17 || i === 24),
        hangA: 0, hangV: 0,
        damage: 0, fire: 0, fireT: 0, heatGlow: 0,
        weldT: 0, sparkAcc: 0, fireAcc: 0, smokeAcc: 0,
      });
    }
    this.detachTimer = 8;

    // ---- doors at junctions (type: 0 proximity, 1 cycle, 2 jammed, 3 blast)
    this.doors = [];
    const doorSpec = [[3, 0], [6, 1], [10, 0], [14, 3], [18, 0], [22, 2], [26, 1], [29, 0]];
    for (const [i, type] of doorSpec) {
      this.doors.push({
        i, x: i * S, type,
        open: 1, target: 1, lastPres: -99, locked: false, lockT: 0,
        timer: this.rng.range(0, 6), period: this.rng.range(7, 11), openDur: this.rng.range(3, 4.6),
        prevState: 1, color: [0.9, 0.95, 1],
      });
    }

    // ---- glass panes
    this.panes = paneTransforms().map((p) => ({
      ...p, cracked: false, seed: this.rng.range(0, 10), local: new Float32Array(16),
    }));
    for (const p of this.panes) {
      const q = [0, 0, 0, 1];
      qFromAxisAngle(q, [0, 1, 0], p.rotY);
      m4Compose(p.local, q, p.pos, p.scale);
    }

    // ---- cargo
    this.cargo = [];
    this._initCargo();

    // ---- debris / rocks / asteroids
    this.chunks = [];
    this.rocks = [];
    this.asteroids = [];
    this._initRocks();

    // ---- breaches
    this.breaches = [];

    // ---- particles
    this.parts = [];
    for (let i = 0; i < MAX_PARTS; i++) {
      this.parts.push({
        alive: false, p: [0, 0, 0], v: [0, 0, 0], col: [1, 1, 1],
        kind: 0, size: 0.1, growth: 0, alpha: 1, life: 0, maxLife: 1,
        streak: 0, drag: 0.6, gravF: 0,
      });
    }
    this.partCursor = 0;
    this.partData = new Float32Array(MAX_PARTS * 16);
    this.partCount = 0;
    this.dust = [];
    this._initDust();

    // ---- lights
    this.lightsArr = new Float32Array(MAX_LIGHTS * 8);
    this.eventLights = [];
    this.podLights = [null, null, null, null];

    // ---- instance buffers
    const cap = (n) => ({ data: new Float32Array(n * 24), count: 0 });
    this.idata = {
      secStd: cap(40), secWide: cap(40), door: cap(24), pane: cap(96),
      crate: cap(96), barrel: cap(96), container: cap(32),
      rockA: cap(96), rockB: cap(320), girder: cap(24), plate: cap(24), pod: cap(8),
    };

    // ---- exterior dressing
    this.girders = [];
    for (let k = 0; k < 9; k++) {
      this.girders.push({
        p: [this.rng.range(-10, L + 10), this.rng.range(-9, 14), this.rng.sign() * this.rng.range(6.5, 11)],
        q: this._randQuat(), av: [this.rng.range(-0.02, 0.02), this.rng.range(-0.03, 0.03), this.rng.range(-0.02, 0.02)],
        s: this.rng.range(0.8, 1.5),
      });
    }
    this.plates = [];
    for (let k = 0; k < 7; k++) {
      this.plates.push({
        p: [this.rng.range(10, L - 10), this.rng.range(-6, 12), this.rng.sign() * this.rng.range(7.5, 13)],
        q: this._randQuat(), av: [this.rng.range(-0.01, 0.01), this.rng.range(-0.015, 0.015), 0],
        s: this.rng.range(0.9, 1.6),
      });
    }

    this.racers = null; // wired by main
    this._matShip = m4Ident();
    this._secLocal = new Float32Array(16);
    this._scratch = [new Float32Array(16), new Float32Array(16), new Float32Array(16)];
    this._world = new Float32Array(16);
    this._m = new Float32Array(16);
    this._qHang = [0, 0, 0, 1];
  }

  _banner(txt, cls, dur) { this.hud?.banner?.(txt, cls, dur); }

  _randQuat() {
    const q = qIdent();
    let a = [this.rng.range(-1, 1), this.rng.range(-1, 1), this.rng.range(-1, 1)];
    if (Math.hypot(...a) < 0.01) a = [1, 0, 0];
    qFromAxisAngle(q, a, this.rng.range(0, TAU));
    return qNormalize(q);
  }

  _initCargo() {
    const rng = this.rng;
    const add = (kind, x, y, z, scale, tint, tether) => {
      const r = kind === 2 ? 2.0 : (kind === 1 ? 0.55 : 0.62 * scale);
      this.cargo.push({
        kind, p: [x, y, z], v: [0, 0, 0],
        q: qIdent(), av: [0, 0, 0],
        scale, tint, mass: kind === 2 ? 7 : (kind === 1 ? 0.9 : 1.1 * scale), r,
        anchor: [x, y, z], tether: !!tether, hot: 0,
      });
    };
    const crateTints = [[0.85, 0.72, 0.5], [0.6, 0.62, 0.66], [0.7, 0.5, 0.35], [0.5, 0.6, 0.55], [0.75, 0.7, 0.4]];
    for (let k = 0; k < 40; k++) {
      const x = rng.range(6, L - 6), z = rng.range(-3.4, 3.4);
      const sc = rng.range(0.8, 1.25);
      const float = rng.chance(0.3);
      add(0, x, float ? rng.range(1.6, 5.2) : 0.5 * sc + 0.05, z, sc, rng.pick(crateTints), float ? true : rng.chance(0.45));
    }
    for (let k = 0; k < 16; k++) {
      const x = rng.range(6, L - 6), z = rng.range(-3.6, 3.6);
      const float = rng.chance(0.35);
      add(1, x, float ? rng.range(1.8, 5.4) : 0.56, z, 1, [0.7, 0.62, 0.3], float);
    }
    const contTints = [[0.75, 0.35, 0.25], [0.3, 0.45, 0.75], [0.35, 0.6, 0.4], [0.55, 0.55, 0.6], [0.7, 0.55, 0.25]];
    for (let k = 0; k < 6; k++) {
      add(2, rng.range(20, L - 20), 1.06, rng.range(-1.4, 1.4), 1, rng.pick(contTints), false);
    }
  }

  _initRocks() { for (let k = 0; k < 52; k++) this.rocks.push(this._mkAmbientRock()); }
  _mkAmbientRock() {
    const rng = this.rng;
    const side = rng.sign();
    const over = rng.chance(0.4);
    return {
      p: [
        rng.range(-40, L + 40),
        over ? (rng.chance(0.5) ? rng.range(12, 30) : -rng.range(10, 26)) : rng.range(0.5, 8),
        side * rng.range(8, 42),
      ],
      v: [rng.range(-2.5, 2.5), rng.range(-1, 1), rng.range(-2, 2)],
      q: this._randQuat(),
      av: [rng.range(-1.2, 1.2), rng.range(-1.2, 1.2), rng.range(-1.2, 1.2)],
      s: rng.range(0.12, 1.3), glow: 0, mesh: rng.chance(0.5) ? 'A' : 'B',
    };
  }
  _initDust() {
    for (let k = 0; k < 320; k++) {
      this.dust.push({
        p: [this.rng.range(0, L), this.rng.range(0.2, 6.8), this.rng.range(-4.2, 4.2)],
        v: [this.rng.range(-0.2, 0.2), this.rng.range(-0.05, 0.1), this.rng.range(-0.2, 0.2)],
        size: this.rng.range(0.02, 0.055), a: this.rng.range(0.12, 0.3),
      });
    }
  }

  // ------------------------------------------------------------------ utils
  localToWorld(lp, out) { v3rotQuat(out, this.shipQ, lp); return out; }
  worldToLocal(wp, out) {
    v3rotQuat(out, [-this.shipQ[0], -this.shipQ[1], -this.shipQ[2], this.shipQ[3]], wp);
    return out;
  }
  _camDist() {
    const w = this.localToWorld([L / 2, 3, 0], tmpV);
    return Math.hypot(w[0] - this.camPos[0], w[1] - this.camPos[1], w[2] - this.camPos[2]);
  }
  _camDistTo(x) {
    const w = this.localToWorld([x, 3, 0], tmpV);
    return Math.hypot(w[0] - this.camPos[0], w[1] - this.camPos[1], w[2] - this.camPos[2]);
  }
  audioAt(x) {
    const wp = this.localToWorld([x, 3, 0], [0, 0, 0]);
    const dist = Math.hypot(wp[0] - this.camPos[0], wp[1] - this.camPos[1], wp[2] - this.camPos[2]);
    return { dist, wp };
  }
  addEventLight(lp, col, intensity, life) {
    if (this.eventLights.length > 10) this.eventLights.shift();
    this.eventLights.push({ p: [lp[0], lp[1], lp[2]], col, intensity, life, maxLife: life });
  }
  setPodLight(i, p, col, intensity) {
    this.podLights[i] = { p: [p[0], p[1], p[2]], col, intensity };
  }
  doorNear(x, range = 8) {
    let best = null, bd = range;
    for (const d of this.doors) {
      const dd = Math.abs(d.x - x);
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  }
  pushCargo(c, dir, power) {
    const m = c.mass;
    c.v[0] += dir[0] * power / m; c.v[1] += dir[1] * power / m; c.v[2] += dir[2] * power / m;
    c.av[0] += this.rng.range(-4, 4); c.av[1] += this.rng.range(-4, 4); c.av[2] += this.rng.range(-4, 4);
    c.hot = Math.max(c.hot, 0.5);
  }
  spawn(kind, p, v, o = {}) {
    let slot = -1;
    for (let tries = 0; tries < MAX_PARTS; tries++) {
      if (!this.parts[this.partCursor].alive) { slot = this.partCursor; break; }
      this.partCursor = (this.partCursor + 1) % MAX_PARTS;
    }
    if (slot < 0) slot = this.partCursor; // pool exhausted: overwrite
    this.partCursor = (this.partCursor + 1) % MAX_PARTS;
    const pt = this.parts[slot];
    pt.alive = true; pt.kind = kind;
    pt.p[0] = p[0]; pt.p[1] = p[1]; pt.p[2] = p[2];
    pt.v[0] = v[0]; pt.v[1] = v[1]; pt.v[2] = v[2];
    pt.size = o.size ?? 0.1; pt.growth = o.growth ?? 0;
    pt.col[0] = o.col?.[0] ?? 1; pt.col[1] = o.col?.[1] ?? 1; pt.col[2] = o.col?.[2] ?? 1;
    pt.alpha = o.alpha ?? 1;
    pt.life = o.life ?? 0.5; pt.maxLife = pt.life;
    pt.streak = o.streak ?? 0; pt.drag = o.drag ?? 0.6; pt.gravF = o.gravF ?? 0;
    return pt;
  }

  // ------------------------------------------------------------------ phases
  phaseParams() {
    const ph = this.phase, u = clamp(this.phaseT / PHASES[ph].dur, 0, 1);
    let gravity = 0.35, heat = 0, atmo = 0, plasma = 0;
    let earthDist = 26000, explRate = 0.03, rockRate = 0.2, shakeBase = 0.02;
    let altKm = 412, velMs = 7612;
    if (ph === 1) {
      gravity = lerp(0.35, 0.9, u); heat = lerp(0, 0.3, u * u); atmo = lerp(0, 0.5, u);
      plasma = lerp(0, 0.75, u); earthDist = lerp(26000, 9500, easeOut(u));
      explRate = 0.05; rockRate = 0.1; shakeBase = 0.06 + u * 0.12;
      altKm = lerp(412, 38, u); velMs = lerp(7612, 2900, u);
    } else if (ph === 2) {
      gravity = lerp(0.9, 1.05, u); heat = lerp(0.3, 1, smoothstep(0, 0.55, u));
      atmo = lerp(0.5, 1, 0.4 + u * 0.6); plasma = 1;
      earthDist = lerp(9500, 4900, u); explRate = lerp(0.22, 0.5, u);
      rockRate = 0.02; shakeBase = 0.3 + u * 0.4;
      altKm = lerp(38, 9, u); velMs = lerp(2900, 640, u) + Math.sin(this.time * 13) * 40;
    } else if (ph === 3) {
      gravity = 1.05; heat = 1; atmo = 1; plasma = 1;
      earthDist = lerp(4900, 3600, u); explRate = lerp(0.8, 1.3, u);
      rockRate = 0.02; shakeBase = 0.75 + u * 0.5;
      altKm = lerp(9, 3.4, u); velMs = lerp(640, 310, u);
    } else if (ph === 4) {
      const k = smoothstep(0, 0.45, u);
      gravity = lerp(1.05, 0.35, k); heat = lerp(1, 0, k); atmo = lerp(1, 0, k);
      plasma = lerp(1, 0, smoothstep(0, 0.3, u));
      earthDist = lerp(3600, 26000, easeOut(k)); explRate = 0.01; rockRate = 0.15;
      shakeBase = lerp(0.4, 0.02, k);
      altKm = lerp(3.4, 412, easeOut(k)); velMs = lerp(310, 7612, easeOut(k));
    }
    this.gravity = gravity; this.heat = heat; this.atmo = atmo; this.plasma = plasma;
    this.earthDist = earthDist; this.altKm = altKm; this.velMs = velMs;
    this.explRate = explRate; this.rockRate = rockRate; this.shakeBase = shakeBase;
    this.fogDensity = 0.0038 + atmo * 0.0016;
  }

  onPhaseEnter(ph) {
    if (ph === 0) {
      this.raceState = 'countdown'; this.countT = 4.6; this.raceTime = 0;
      this.playerDone = false;
      this.racers?.reset();
      this._banner('NEW RUN INBOUND — RACERS STANDING BY', 'info', 3);
    } else if (ph === 1) {
      this._banner('DESCENT BURN — HEAT-SHIELD TILT 40°', 'warn', 3.2);
      this.audio?.creak(this._camDist());
    } else if (ph === 2) {
      this._banner('ATMOSPHERIC ENTRY — HULL COLLAPSE IMMINENT', 'crit', 3.5);
      this.detachTimer = 3;
    } else if (ph === 3) {
      this._banner('⚠ STRUCTURAL FAILURE — BREAKUP', 'crit', 4);
      this.detachTimer = 1.2;
      for (let k = 0; k < 4; k++) this._igniteRandomSection();
    } else if (ph === 4) {
      this._banner('GRAV-SLING SHOT — ORBIT RECOVERY', 'info', 3.5);
      this.audio?.boom(this._camDist(), 2.4);
      this.flashWhite = 1;
      for (const b of this.breaches) b.life = Math.min(b.life, 0.5);
      for (const pn of this.panes) pn.cracked = false;
    }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt; this.cycleT += dt;
    if (this.cycleT >= CYCLE_T) this.cycleT -= CYCLE_T;
    let acc = 0, ph = PHASES.length - 1;
    for (let i = 0; i < PHASES.length; i++) {
      if (this.cycleT < acc + PHASES[i].dur) { ph = i; break; }
      acc += PHASES[i].dur;
    }
    if (ph !== this.phase) { this.phase = ph; this.onPhaseEnter(ph); }
    this.phaseT = this.cycleT - acc;
    this.phaseParams();

    if (this.raceState === 'countdown') {
      const before = Math.ceil(this.countT);
      this.countT -= dt;
      const after = Math.ceil(this.countT);
      if (after !== before && after >= 1 && after <= 3) { this._banner(`${after}`, 'info', 0.9); this.audio?.beep(0, 0.5); }
      if (this.countT <= 0) {
        this.raceState = 'live'; this.raceTime = 0;
        this._banner('GO — RACE BOW → STERN', 'warn', 2);
        this.audio?.beep(0, 0.9);
      }
    } else if (this.raceState === 'live') {
      this.raceTime += dt;
    }

    this._updateAttitude(dt);
    this._updateSections(dt);
    this._updateDoors(dt);
    this._updateBreaches(dt);
    this._updateExplosions(dt);
    this._updateRocks(dt);
    this._updateCargo(dt);
    this._updateChunks(dt);
    this._updateParticles(dt);
    this._updateDust(dt);
    this._updateDressing(dt);
    this.racers?.update(dt);
    this._updateLights(dt);
    this._updateMeters(dt);
    this.assembleInstances();

    this.flashWhite = Math.max(0, this.flashWhite - dt * 0.8);
  }

  // ---- attitude
  _updateAttitude(dt) {
    const rng = this.rng;
    const prevW = [this.omega[0], this.omega[1], this.omega[2]];

    this.tumbleT -= dt;
    if (this.tumbleT <= 0) {
      this.tumbleT = rng.range(3.5, 8);
      const amp = this.phase >= 2 ? rng.range(0.10, 0.24) : (this.phase === 1 ? rng.range(0.05, 0.12) : rng.range(0.015, 0.06));
      this.tumbleTarget = [rng.range(-amp, amp), rng.range(-amp * 0.6, amp * 0.6), rng.range(-amp, amp)];
    }
    const w = this.omega;
    w[0] = this.tumbleTarget[0]; w[1] = this.tumbleTarget[1]; w[2] = this.tumbleTarget[2];

    // heat-shield tilt (40° roll) during descent / re-entry
    const dur = PHASES[this.phase].dur;
    const wantTilt = (this.phase === 1) ? smoothstep(0.15, 0.8, this.phaseT / dur)
      : (this.phase === 2 || this.phase === 3) ? 1
      : (this.phase === 4) ? 1 - smoothstep(0, 0.5, this.phaseT / dur) : 0;
    this.tiltW += (wantTilt - this.tiltW) * Math.min(1, dt * 0.8);
    if (this.tiltW > 0.01) {
      const wob = Math.sin(this.time * 0.7) * 6 * DEG;
      const qTilt = [0, 0, 0, 1];
      qFromAxisAngle(qTilt, [1, 0, 0], 40 * DEG + wob);
      const qc = [-this.shipQ[0], -this.shipQ[1], -this.shipQ[2], this.shipQ[3]];
      const qErr = [0, 0, 0, 0];
      qMul(qErr, qTilt, qc);
      const sl = Math.hypot(qErr[0], qErr[1], qErr[2]);
      const ang = 2 * Math.atan2(sl, qErr[3]);
      if (sl > 1e-5) {
        const k = 1.15 * this.tiltW, s = (ang / sl) * k;
        w[0] += qErr[0] * s; w[1] += qErr[1] * s; w[2] += qErr[2] * s;
      }
    }

    // 90°+ barrel-roll events
    if (!this.rollEvent && (this.phase === 2 || this.phase === 3)) {
      this.rollTimer -= dt;
      if (this.rollTimer <= 0) {
        this.rollTimer = this.phase === 3 ? rng.range(4, 8) : rng.range(7, 14);
        const deg = this.phase === 3 ? rng.range(180, 360) : rng.pick([90, 90, 180, 270]);
        this.rollEvent = { t: 0, dur: rng.range(2.6, 4.2), total: deg * DEG, dir: rng.sign() };
        this._banner(`⚠ ${Math.round(deg)}° BARREL ROLL — G SPIKE`, 'crit', 2.6);
        this.audio?.creak(this._camDist());
        this.gSpike += 2.5;
        for (const sec of this.sections) if (sec.hang) sec.hangV += rng.range(-0.5, 0.5);
      }
    }
    if (this.rollEvent) {
      const re = this.rollEvent;
      re.t += dt;
      const u = clamp(re.t / re.dur, 0, 1);
      const rate = re.total / re.dur * Math.pow(Math.sin(Math.PI * u), 2) * 1.5;
      const axW = v3rotQuat(tmpV, this.shipQ, [re.dir, 0, 0]);
      w[0] += axW[0] * rate; w[1] += axW[1] * rate; w[2] += axW[2] * rate;
      if (u >= 1) { this.rollEvent = null; this.gSpike += 1.2; }
    }

    // structural shake
    const sh = this.shakeBase + this.shake;
    if (sh > 0.001) {
      const t = this.time * 27;
      w[0] += Math.sin(t * 1.7) * sh * 0.05;
      w[1] += Math.sin(t * 2.3 + 2) * sh * 0.035;
      w[2] += Math.sin(t * 1.3 + 4) * sh * 0.05;
    }
    this.shake *= Math.exp(-3.2 * dt);

    qIntegrate(this.shipQ, w, dt);

    // ship-frame angular quantities (pseudo-forces + G readout)
    const qInv = [-this.shipQ[0], -this.shipQ[1], -this.shipQ[2], this.shipQ[3]];
    const alpha = [(w[0] - prevW[0]) / dt, (w[1] - prevW[1]) / dt, (w[2] - prevW[2]) / dt];
    this.omegaLocal = v3rotQuat(tmpV, qInv, w);
    this.alphaLocal = v3rotQuat(tmpV2, qInv, alpha);
    const R = 16;
    const gStruct = (Math.hypot(...this.omegaLocal) ** 2 * R + Math.hypot(...this.alphaLocal) * R) / 9.81;
    this.gSpike *= Math.exp(-1.6 * dt);
    const gTarget = this.gravity * this.gravMul + gStruct * 0.9 + this.gSpike + this.shake * 1.5;
    this.gDisplay += (gTarget - this.gDisplay) * Math.min(1, dt * 5);

    v3rotQuat(this.shipVelDir, this.shipQ, [1, 0, 0]);

    // grav-plating fluctuation events
    if (this.phase <= 1) {
      this.gravEventTimer -= dt;
      if (!this.gravEvent && this.gravEventTimer <= 0) {
        this.gravEventTimer = rng.range(16, 28);
        this.gravEvent = { t: 0 };
        this._banner('GRAV-PLATING FLUCTUATION — CARGO ADRIFT', 'warn', 2.6);
        this.audio?.beep(this._camDist(), 0.6);
      }
    }
    if (this.gravEvent) {
      this.gravEvent.t += dt;
      const t = this.gravEvent.t;
      if (t < 1.4) this.gravMul = lerp(1, 0.08, easeOut(t / 1.4));
      else if (t < 4.6) this.gravMul = 0.08;
      else if (t < 6.4) this.gravMul = lerp(0.08, 1, easeIn((t - 4.6) / 1.8));
      else { this.gravMul = 1; this.gravEvent = null; }
    } else this.gravMul += (1 - this.gravMul) * Math.min(1, dt * 3);

    // earth position/spin
    this.earthSpin += dt * (0.004 + this.atmo * 0.01);
    const dw = this.atmo;
    const ex = lerp(this.earthBaseDir[0], -0.05, dw);
    const ey = lerp(this.earthBaseDir[1], -0.95, dw);
    const ez = lerp(this.earthBaseDir[2], -0.3, dw);
    const el = Math.hypot(ex, ey, ez);
    this.earthPos = [ex / el * this.earthDist, ey / el * this.earthDist, ez / el * this.earthDist];
  }

  // ---- sections
  _updateSections(dt) {
    const rng = this.rng;
    if (this.phase === 2 || this.phase === 3) {
      this.detachTimer -= dt;
      const maxDet = this.phase === 3 ? 7 : 3;
      const detached = this.sections.reduce((a, s) => a + (s.state > 0 ? 1 : 0), 0);
      if (this.detachTimer <= 0 && detached < maxDet) {
        this.detachTimer = this.phase === 3 ? rng.range(2.5, 6) : rng.range(6, 13);
        const cands = this.sections.filter(s => s.state === 0 && !s.hang && s.i >= 3 && s.i <= N - 4);
        if (cands.length) {
          const sec = rng.pick(cands);
          sec.state = 1; sec.t = 0; sec.dur = 1.6; sec.hold = rng.range(2, 5);
          sec.offTo = [rng.range(-3, 3), rng.range(5, 13), rng.sign() * rng.range(4, 9)];
          let ax = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
          if (Math.hypot(...ax) < 0.01) ax = [1, 0, 0];
          sec.rotAxis = ax;
          sec.rotSpd = rng.range(0.25, 0.8) * rng.sign();
          this._banner(`⚠ SECTION ${sec.i} — MAGNETIC CLAMPS FAILING`, 'crit', 2.8);
          { const a = this.audioAt(sec.x); this.audio?.clank(a.dist, 0.7, a.wp); }
          for (let k = 0; k < 3; k++) this._clampSparks(sec);
        }
      }
    }

    for (const sec of this.sections) {
      sec.t += dt;
      sec.heatGlow = Math.max(0, sec.heatGlow - dt * 0.5);
      if (sec.state === 1) {
        const u = clamp(sec.t / sec.dur, 0, 1);
        const e = easeOut(u);
        sec.off = [sec.offTo[0] * e, sec.offTo[1] * e, sec.offTo[2] * e];
        qFromAxisAngle(sec.rotQ, sec.rotAxis, sec.rotSpd * sec.t);
        if (rng.chance(dt * 8)) this._clampSparks(sec);
        if (u >= 1) {
          sec.state = 2; sec.t = 0;
          sec.offVel = [sec.offTo[0] * 0.06 + rng.range(-0.3, 0.3), 0.25, sec.offTo[2] * 0.06];
        }
      } else if (sec.state === 2) {
        sec.off[0] += sec.offVel[0] * dt; sec.off[1] += sec.offVel[1] * dt; sec.off[2] += sec.offVel[2] * dt;
        qFromAxisAngle(sec.rotQ, sec.rotAxis, sec.rotSpd * (sec.dur + sec.t) * 0.6);
        if (rng.chance(dt * 5)) this._clampSparks(sec);
        if (sec.t >= sec.hold) {
          sec.state = 3; sec.t = 0; sec.dur = 1.0;
          sec.offFrom = [...sec.off];
        }
      } else if (sec.state === 3) {
        const u = clamp(sec.t / sec.dur, 0, 1);
        const e = 1 - easeIn(u);
        sec.off = [sec.offFrom[0] * e, sec.offFrom[1] * e, sec.offFrom[2] * e];
        const startAng = sec.rotSpd * (sec.dur + sec.hold) * 0.6;
        qFromAxisAngle(sec.rotQ, sec.rotAxis, startAng * e);
        if (u >= 1) {
          sec.state = 0; sec.t = 0; sec.off = [0, 0, 0];
          sec.rotQ = qIdent();
          sec.damage = Math.min(1, sec.damage + 0.08);
          sec.heatGlow = 0.5;
          this.shake += 0.55;
          this.integrity -= 0.8;
          { const a = this.audioAt(sec.x); this.audio?.clank(a.dist, 1.1, a.wp); }
          this._banner(`CLAMPS RE-ENGAGED — SEC ${sec.i}`, 'info', 2);
          const wp = this.localToWorld([sec.x + S / 2, 3.5, 0], tmpV);
          this.addEventLight([...wp], [1, 0.7, 0.4], 14, 0.3);
          for (let k = 0; k < 2; k++) this._clampSparks(sec);
        }
      }
      // hanging pendulum
      if (sec.hang) {
        const g = 9.81 * this.gravity * this.gravMul;
        const acc = -(g / 3.4) * Math.sin(sec.hangA) - 0.55 * sec.hangV;
        sec.hangV += acc * dt;
        sec.hangV += (rng.next() - 0.5) * (this.shakeBase + this.shake) * 1.6 * dt * 60 * 0.016;
        sec.hangA = clamp(sec.hangA + sec.hangV * dt, -0.9, 0.9);
        if (Math.abs(sec.hangV) > 0.25 && rng.chance(dt * 2)) this._hingeSparks(sec);
      }
      // fire
      if (sec.fire > 0) {
        sec.fireT -= dt;
        sec.fireAcc += dt * 26 * sec.fire;
        while (sec.fireAcc > 1) {
          sec.fireAcc -= 1;
          this.spawn(K_FIRE,
            [sec.x + rng.range(0.5, S - 0.5), rng.range(0.3, 6.2), rng.range(-3.6, 3.6)],
            [rng.range(-1, 1), rng.range(1.6, 3.6), rng.range(-1, 1)],
            { size: rng.range(0.7, 1.9), growth: 1.6, life: rng.range(0.4, 0.95), col: [1, 0.45, 0.12] });
        }
        sec.smokeAcc += dt * 7;
        while (sec.smokeAcc > 1) {
          sec.smokeAcc -= 1;
          this.spawn(K_SMOKE,
            [sec.x + rng.range(0.5, S - 0.5), rng.range(2.5, 6.4), rng.range(-3.2, 3.2)],
            [rng.range(-0.6, 0.6), rng.range(0.8, 1.8), rng.range(-0.6, 0.6)],
            { size: rng.range(1.6, 3.2), growth: 1.3, life: rng.range(2.4, 5), col: [0.14, 0.13, 0.13], drag: 0.4 });
        }
        sec.damage = Math.min(1, sec.damage + 0.012 * dt);
        sec.heatGlow = Math.max(sec.heatGlow, 0.45 + 0.2 * Math.sin(this.time * 9 + sec.i));
        if (sec.fireT <= 0) sec.fire = 0;
      }
      // repair welding — "parts still working"
      if (sec.weldT > 0) {
        sec.weldT -= dt;
        sec.sparkAcc += dt * 30;
        while (sec.sparkAcc > 1) {
          sec.sparkAcc -= 1;
          this.spawn(K_SPARK,
            [sec.x + rng.range(1, S - 1), rng.chance(0.5) ? 0.1 : 6.8, rng.range(-3, 3)],
            [rng.range(-2, 2), rng.range(-1, 2.5), rng.range(-2, 2)],
            { size: rng.range(0.035, 0.07), life: rng.range(0.25, 0.6), col: [0.75, 0.92, 1], streak: 0.5, gravF: 1 });
        }
      } else if (sec.state === 0 && rng.chance(dt * 0.02 * (1 + sec.damage * 4))) {
        sec.weldT = rng.range(0.8, 1.8);
      }
    }
  }
  _clampSparks(sec) {
    const rng = this.rng;
    const cx = sec.x + (rng.chance(0.5) ? 0.3 : S - 0.3);
    const p = [cx + sec.off[0], 3.5 + sec.off[1] + rng.range(-3, 3), sec.off[2] + rng.sign() * 4.2];
    for (let k = 0; k < 6; k++) {
      this.spawn(K_SPARK, p, [rng.range(-6, 6), rng.range(-2, 8), rng.range(-6, 6)],
        { size: rng.range(0.04, 0.09), life: rng.range(0.3, 0.8), col: [1, 0.85, 0.5], streak: 0.7, gravF: 1 });
    }
    const wp = this.localToWorld(p, tmpV);
    this.addEventLight([...wp], [1, 0.75, 0.4], 6, 0.25);
  }
  _hingeSparks(sec) {
    const p = [sec.x + S / 2, H - 0.2, this.rng.range(-1, 1)];
    for (let k = 0; k < 3; k++) {
      this.spawn(K_SPARK, p, [this.rng.range(-3, 3), this.rng.range(-1, 2), this.rng.range(-3, 3)],
        { size: 0.05, life: 0.4, col: [1, 0.8, 0.5], streak: 0.5, gravF: 1 });
    }
  }
  _igniteRandomSection() {
    const cands = this.sections.filter(s => s.i > 2 && s.i < N - 3);
    const sec = this.rng.pick(cands);
    if (sec) { sec.fire = 1; sec.fireT = this.rng.range(9, 20); sec.heatGlow = 0.6; }
  }

  // ---- doors
  _updateDoors(dt) {
    const t = this.time;
    const presX = [this.playerLocal[0]];
    if (this.racers) for (const pod of this.racers.pods) if (pod.state === 'race') presX.push(pod.x);
    for (const d of this.doors) {
      for (const px of presX) if (Math.abs(px - d.x) < 9.5) { d.lastPres = t; break; }
      if (d.type === 0) {
        d.target = (t - d.lastPres < 2.3 && !d.locked) ? 1 : 0;
      } else if (d.type === 1) {
        d.timer += dt;
        d.target = ((d.timer % d.period) < d.openDur && !d.locked) ? 1 : 0;
      } else if (d.type === 2) {
        d.target = d.locked ? 0.06 : 0.3 + 0.05 * Math.sin(t * 6.3) + (this.rng.next() - 0.5) * 0.03;
        if (this.rng.chance(dt * 1.6)) {
          const p = [d.x + this.rng.range(-0.3, 0.3), this.rng.range(1, 5), this.rng.sign() * 2.4];
          this.spawn(K_SPARK, p, [this.rng.range(-3, 3), this.rng.range(0, 3), this.rng.range(-3, 3)],
            { size: 0.05, life: 0.35, col: [0.8, 0.95, 1], streak: 0.6, gravF: 1 });
          const wp = this.localToWorld(p, tmpV);
          this.addEventLight([...wp], [0.6, 0.85, 1], 5, 0.2);
        }
      } else if (d.type === 3) {
        if (d.locked) { d.lockT -= dt; d.target = 0; if (d.lockT <= 0) d.locked = false; }
        else d.target = 1;
      }
      if (d.locked && d.type !== 2 && d.type !== 3) { d.lockT -= dt; if (d.lockT <= 0) d.locked = false; }
      const spd = (d.type === 3 && d.target === 0) ? 7 : 2.4;
      d.open += clamp(d.target - d.open, -spd * dt, spd * dt);
      let state = d.open > 0.7 ? 2 : (d.open < 0.15 ? 0 : 1);
      if (d.locked) state = 3;
      if (state !== d.prevState) {
        if (state === 2) { const a = this.audioAt(d.x); this.audio?.hiss(a.dist, 0.5, a.wp); }
        if (state === 0) { const a = this.audioAt(d.x); this.audio?.clank(a.dist, d.type === 3 ? 1.3 : 0.6, a.wp); }
        d.prevState = state;
      }
      const blink = 0.55 + 0.45 * Math.sin(t * 9);
      d.color = state === 2 ? [0.25, 1, 0.45]
        : state === 0 ? [0.9, 0.93, 1]
        : state === 1 ? [1, 0.7, 0.2]
        : [1 * blink + 0.1, 0.12 * blink, 0.18 * blink];
    }
  }

  // ---- breaches
  spawnBreach(x, y, side, strength = 1) {
    const z = side === 0 ? 0 : side * (W2 - 0.05);
    const yy = side === 0 ? H - 0.05 : y;
    const nrm = side === 0 ? [0, 1, 0] : [0, 0, side];
    const life = this.rng.range(9, 20);
    this.breaches.push({ p: [x, yy, z], n: nrm, life, maxLife: life, strength: strength * this.rng.range(0.6, 1), ventAcc: 0 });
    for (const d of this.doors) {
      if (Math.abs(d.x - x) < 32 && d.type !== 2) { d.locked = true; d.lockT = life; }
    }
    for (const pn of this.panes) {
      if (Math.abs(pn.pos[0] - x) < 9 && !pn.cracked && this.rng.chance(0.5)) pn.cracked = true;
    }
    const secI = clamp(Math.floor(x / S), 0, N - 1);
    this.sections[secI].damage = Math.min(1, this.sections[secI].damage + 0.2 * strength);
    this._banner(`⚠ HULL BREACH — SEC ${secI} · PRESSURE DROP`, 'crit', 3);
    { const a = this.audioAt(x); this.audio?.hiss(a.dist, 1.6, a.wp); }
    this.shake += 0.3 * strength;
  }
  _updateBreaches(dt) {
    let pressDrop = 0;
    for (let i = this.breaches.length - 1; i >= 0; i--) {
      const b = this.breaches[i];
      b.life -= dt;
      if (b.life <= 0) { this.breaches.splice(i, 1); continue; }
      pressDrop += b.strength * 19;
      const fade = clamp(b.life / 3, 0, 1);
      b.ventAcc += dt * 110 * b.strength * fade;
      while (b.ventAcc > 1) {
        b.ventAcc -= 1;
        const jit = () => this.rng.range(-2.6, 2.6);
        this.spawn(K_VENT,
          [b.p[0] + jit() * 0.25, b.p[1] + jit() * 0.25, b.p[2] + jit() * 0.25],
          [b.n[0] * this.rng.range(26, 46) + jit(), b.n[1] * this.rng.range(26, 46) + jit(), b.n[2] * this.rng.range(26, 46) + jit()],
          { size: this.rng.range(0.06, 0.2), life: this.rng.range(0.22, 0.5), col: [0.72, 0.9, 1], drag: 1.4 });
      }
      if (this.rng.chance(dt * 3)) {
        const wp = this.localToWorld(b.p, tmpV);
        this.addEventLight([...wp], [0.5, 0.8, 1], 4 * b.strength, 0.2);
      }
      if (this.phase >= 2 && this.rng.chance(dt * 0.05)) {
        const secI = clamp(Math.floor(b.p[0] / S), 0, N - 1);
        this.sections[secI].fire = 1;
        this.sections[secI].fireT = this.rng.range(6, 14);
      }
    }
    this.pressure += ((101 - pressDrop) - this.pressure) * Math.min(1, dt * 2);
  }

  // ---- explosions
  _updateExplosions(dt) {
    this.explAcc = (this.explAcc ?? 0) + this.explRate * dt;
    while (this.explAcc > 1) {
      this.explAcc -= 1;
      const rng = this.rng;
      const i = rng.int(2, N - 3);
      const wall = rng.chance(0.3);
      const p = wall
        ? [i * S + rng.range(1, S - 1), rng.range(0.6, 6.4), rng.sign() * (W2 - 0.3)]
        : [i * S + rng.range(0.5, S - 0.5), rng.range(0.5, 6.2), rng.range(-3.5, 3.5)];
      this.spawnExplosion(p, rng.range(0.6, this.phase >= 2 ? 2.2 : 1.3));
    }
  }
  spawnExplosion(p, size) {
    const rng = this.rng;
    const wp = this.localToWorld(p, tmpV);
    const wpc = [wp[0], wp[1], wp[2]];
    const dist = Math.hypot(wpc[0] - this.camPos[0], wpc[1] - this.camPos[1], wpc[2] - this.camPos[2]);
    this.addEventLight(wpc, [1, 0.72, 0.42], 30 * size, 0.4);
    this.spawn(K_FLASH, p, [0, 0, 0], { size: 2.6 * size, life: 0.13, col: [1, 0.85, 0.6] });
    this.spawn(K_RING, p, [0, 0, 0], { size: 1.2, growth: 55 * size, life: 0.5, col: [1, 0.6, 0.3], alpha: 0.8, drag: 0 });
    const nSpark = Math.round(34 * size);
    for (let k = 0; k < nSpark; k++) {
      const d = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
      const l = Math.hypot(...d) || 1, sp = rng.range(6, 30) * size;
      this.spawn(K_SPARK, p, [d[0] / l * sp, d[1] / l * sp, d[2] / l * sp],
        { size: rng.range(0.04, 0.12), life: rng.range(0.3, 1.1), col: [1, rng.range(0.6, 0.85), 0.4], streak: 0.65, gravF: 1, drag: 0.35 });
    }
    for (let k = 0; k < Math.round(8 * size); k++) {
      this.spawn(K_EMBER, p, [rng.range(-5, 5), rng.range(0, 6), rng.range(-5, 5)],
        { size: rng.range(0.05, 0.1), life: rng.range(1.4, 3.2), col: [1, 0.45, 0.12], gravF: 0.6, drag: 0.5 });
    }
    for (let k = 0; k < Math.round(12 * size); k++) {
      this.spawn(K_FIRE, p, [rng.range(-6, 6), rng.range(0, 7), rng.range(-6, 6)],
        { size: rng.range(0.8, 2.2) * size, growth: 2.2, life: rng.range(0.4, 0.95), col: [1, 0.5, 0.14], drag: 1.2 });
    }
    for (let k = 0; k < Math.round(9 * size); k++) {
      this.spawn(K_SMOKE, p, [rng.range(-2.5, 2.5), rng.range(0.5, 2.5), rng.range(-2.5, 2.5)],
        { size: rng.range(1.6, 3.4), growth: 1.5, life: rng.range(2.2, 4.8), col: [0.15, 0.14, 0.14], drag: 0.5 });
    }
    const nChunk = Math.round(8 + 10 * size);
    for (let k = 0; k < nChunk; k++) {
      if (this.chunks.length > 300) this.chunks.shift();
      const d = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
      const l = Math.hypot(...d) || 1, sp = rng.range(7, 28) * size;
      this.chunks.push({
        p: [p[0], p[1], p[2]], v: [d[0] / l * sp, d[1] / l * sp + rng.range(1, 5), d[2] / l * sp],
        q: this._randQuat(), av: [rng.range(-7, 7), rng.range(-7, 7), rng.range(-7, 7)],
        s: rng.range(0.1, 0.42) * (0.7 + size * 0.4), glow: 1, life: rng.range(5, 11),
      });
    }
    const secI = clamp(Math.floor(p[0] / S), 0, N - 1);
    const sec = this.sections[secI];
    sec.damage = Math.min(1, sec.damage + 0.05 + 0.09 * size);
    sec.heatGlow = Math.max(sec.heatGlow, 0.7);
    this.integrity -= (0.22 + 0.5 * size) * (this.phase >= 2 ? 1.5 : 1);
    this.shake += 0.22 * size * clamp(1 - dist / 90, 0.15, 1);
    this.gSpike += 0.8 * size;
    if (this.phase >= 2 && rng.chance(0.3)) { sec.fire = 1; sec.fireT = rng.range(7, 16); }
    if (rng.chance(0.2)) this.spawnBreach(p[0], clamp(p[1], 0.8, 6.2), rng.sign(), 0.7 + size * 0.3);
    // blast doors slam near big explosions
    if (size > 1) {
      for (const d of this.doors) {
        if (d.type === 3 && Math.abs(d.x - p[0]) < 45 && !d.locked) { d.locked = true; d.lockT = rng.range(3, 6); }
      }
    }
    for (const c of this.cargo) {
      const dx = c.p[0] - p[0], dy = c.p[1] - p[1], dz = c.p[2] - p[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 240) {
        const d = Math.sqrt(d2) || 1;
        const f = (1 - d / 15.5) * 20 * size / c.mass;
        c.v[0] += dx / d * f; c.v[1] += dy / d * f + 2; c.v[2] += dz / d * f;
        c.av[0] += rng.range(-6, 6); c.av[1] += rng.range(-6, 6); c.av[2] += rng.range(-6, 6);
        c.hot = Math.max(c.hot, 0.8 * size);
      }
    }
    this.racers?.onExplosion(p, size);
    this.audio?.boom(dist, size, wpc);
    if (dist < 26) this.hud?.damageFlash?.(clamp(1 - dist / 26, 0, 1) * size * 0.6);
  }

  // ---- rocks & asteroids
  _updateRocks(dt) {
    const rng = this.rng;
    for (const r of this.rocks) {
      r.p[0] += r.v[0] * dt; r.p[1] += r.v[1] * dt; r.p[2] += r.v[2] * dt;
      r.q[0] += r.av[0] * dt * 0.1; r.q[1] += r.av[1] * dt * 0.1; r.q[2] += r.av[2] * dt * 0.1;
      if (Math.abs(r.p[2]) > 46 || r.p[1] > 34 || r.p[1] < -30 || r.p[0] > L + 46 || r.p[0] < -46) {
        Object.assign(r, this._mkAmbientRock());
      }
    }
    this.rockAcc = (this.rockAcc ?? 0) + this.rockRate * dt;
    while (this.rockAcc > 1) { this.rockAcc -= 1; this._spawnAsteroid(); }
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      a.t += dt;
      a.p[0] += a.v[0] * dt; a.p[1] += a.v[1] * dt; a.p[2] += a.v[2] * dt;
      a.q[0] += a.av * dt * 0.3; a.q[1] += a.av * 0.7 * dt * 0.3;
      if (this.atmo > 0.4 && rng.chance(dt * 30)) {
        this.spawn(K_GLOW, [a.p[0], a.p[1], a.p[2]], [0, 0, 0],
          { size: a.s * 0.9, life: 0.18, col: [1, 0.55, 0.2], alpha: 0.8 });
      }
      if (a.targetCargo) {
        const c = a.targetCargo;
        const dx = c.p[0] - a.p[0], dy = c.p[1] - a.p[1], dz = c.p[2] - a.p[2];
        if (dx * dx + dy * dy + dz * dz < 2.2) {
          this.pushCargo(c, [a.v[0], a.v[1], a.v[2]], 26);
          this.spawnExplosionSmall(c.p, 0.4);
          this.asteroids.splice(i, 1);
          continue;
        }
      }
      const hit = this._hullCross(a);
      if (hit) { this._asteroidImpact(hit, a); this.asteroids.splice(i, 1); continue; }
      if (a.t > 7) {
        this.rocks.push({ p: [...a.p], v: [rng.range(-2, 2), rng.range(-1, 1), rng.range(-2, 2)], q: [...a.q], av: [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)], s: a.s, glow: 0 });
        this.asteroids.splice(i, 1);
      }
    }
  }
  _spawnAsteroid() {
    const rng = this.rng;
    const targetCargo = (this.phase <= 1 && rng.chance(0.3) && this.cargo.length) ? rng.pick(this.cargo) : null;
    const tx = targetCargo ? targetCargo.p[0] : rng.range(8, L - 8);
    const ty = targetCargo ? clamp(targetCargo.p[1], 0.6, 6.4) : rng.range(0.6, 6.4);
    const side = rng.sign();
    const start = [tx + rng.range(-50, 50), side * rng.range(20, 40) + rng.range(-4, 4), side * rng.range(24, 44)];
    const aim = targetCargo ? [tx, ty, targetCargo.p[2]] : [tx, ty, side * (W2 + 0.1)];
    const d = [aim[0] - start[0], aim[1] - start[1], aim[2] - start[2]];
    const l = Math.hypot(...d) || 1;
    const sp = rng.range(34, 78);
    this.asteroids.push({
      p: start, v: [d[0] / l * sp, d[1] / l * sp, d[2] / l * sp],
      q: this._randQuat(), av: rng.range(1, 4) * rng.sign(),
      s: rng.range(0.25, 1.0), t: 0, glow: this.atmo > 0.3 ? 0.8 : 0.15, targetCargo,
    });
  }
  _hullCross(a) {
    const [x, y, z] = a.p;
    if (x < 0.5 || x > L - 0.5) return null;
    const inside = Math.abs(z) < W2 + 0.05 && y > -0.05 && y < H + 0.05;
    if (!inside) return null;
    // determine struck surface by nearest boundary
    const dz = W2 - Math.abs(z);       // depth from side wall
    const dyB = y + 0.05;              // depth from floor
    const dyT = H + 0.05 - y;          // depth from ceiling
    if (dyB <= dz && dyB <= dyT) return [x, 0.06, clamp(z, -W2 + 0.2, W2 - 0.2), [0, -1, 0]];
    if (dyT <= dz) return [x, H - 0.06, clamp(z, -W2 + 0.2, W2 - 0.2), [0, 1, 0]];
    return [x, clamp(y, 0.4, H - 0.4), Math.sign(z || 1) * (W2 - 0.06), [0, 0, Math.sign(z || 1)]];
  }
  _asteroidImpact(hit, a) {
    const rng = this.rng;
    const p = [hit[0], hit[1], hit[2]];
    this.spawnExplosionSmall(p, 0.35 + a.s * 0.5);
    const wp = this.localToWorld(p, tmpV);
    const dist = Math.hypot(wp[0] - this.camPos[0], wp[1] - this.camPos[1], wp[2] - this.camPos[2]);
    this.audio?.clank(dist, 0.9 + a.s, [wp[0], wp[1], wp[2]]);
    this.shake += 0.18 * a.s * clamp(1 - dist / 70, 0.1, 1);
    if (rng.chance(0.42)) {
      const n = hit[3];
      const side = n[2] !== 0 ? Math.sign(n[2]) : (n[1] < 0 ? 0 : 0);
      this.spawnBreach(p[0], p[1], side, 0.5 + a.s * 0.5);
    }
    for (const c of this.cargo) {
      const dx = c.p[0] - p[0], dy = c.p[1] - p[1], dz = c.p[2] - p[2];
      if (dx * dx + dy * dy + dz * dz < 42) this.pushCargo(c, [a.v[0], a.v[1], a.v[2]], 12);
    }
  }
  spawnExplosionSmall(p, size) {
    const rng = this.rng;
    const wp = this.localToWorld(p, tmpV);
    this.addEventLight([...wp], [1, 0.75, 0.45], 24 * size, 0.25);
    this.spawn(K_FLASH, p, [0, 0, 0], { size: 3.2 * size, life: 0.1, col: [1, 0.9, 0.7] });
    for (let k = 0; k < Math.round(16 * size * 2); k++) {
      const d = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
      const l = Math.hypot(...d) || 1, sp = rng.range(4, 18) * size * 2;
      this.spawn(K_SPARK, p, [d[0] / l * sp, d[1] / l * sp, d[2] / l * sp],
        { size: rng.range(0.03, 0.08), life: rng.range(0.25, 0.7), col: [1, 0.8, 0.45], streak: 0.6, gravF: 1 });
    }
  }

  // ---- cargo physics
  _updateCargo(dt) {
    const g = 9.81 * this.gravity * this.gravMul;
    const wl = this.omegaLocal, al = this.alphaLocal;
    const pivot = [L / 2, H / 2, 0];
    const cargo = this.cargo;
    for (const c of cargo) {
      c.hot = Math.max(0, c.hot - dt * 0.16);
      const r = [c.p[0] - pivot[0], c.p[1] - pivot[1], c.p[2] - pivot[2]];
      const cr = [al[1] * r[2] - al[2] * r[1], al[2] * r[0] - al[0] * r[2], al[0] * r[1] - al[1] * r[0]];
      const wxr = [wl[1] * r[2] - wl[2] * r[1], wl[2] * r[0] - wl[0] * r[2], wl[0] * r[1] - wl[1] * r[0]];
      const wxw = [wl[1] * wxr[2] - wl[2] * wxr[1], wl[2] * wxr[0] - wl[0] * wxr[2], wl[0] * wxr[1] - wl[1] * wxr[0]];
      let ax = -cr[0] - wxw[0];
      let ay = -g - cr[1] - wxw[1];
      let az = -cr[2] - wxw[2];
      if (c.tether) {
        ax += (c.anchor[0] - c.p[0]) * 2.2 - c.v[0] * 1.1;
        ay += (c.anchor[1] - c.p[1]) * 2.2 - c.v[1] * 1.1;
        az += (c.anchor[2] - c.p[2]) * 2.2 - c.v[2] * 1.1;
      }
      for (const b of this.breaches) {
        const dx = b.p[0] - c.p[0], dy = b.p[1] - c.p[1], dz = b.p[2] - c.p[2];
        const d = Math.hypot(dx, dy, dz);
        if (d < 20 && d > 0.5) {
          const f = (1 - d / 20) * 26 * b.strength / c.mass;
          ax += dx / d * f; ay += dy / d * f; az += dz / d * f;
        }
      }
      c.v[0] += ax * dt; c.v[1] += ay * dt; c.v[2] += az * dt;
      const damp = Math.exp(-0.25 * dt);
      c.v[0] *= damp; c.v[1] *= damp; c.v[2] *= damp;
      c.p[0] += c.v[0] * dt; c.p[1] += c.v[1] * dt; c.p[2] += c.v[2] * dt;
      c.q[0] += c.av[0] * dt * 0.5; c.q[1] += c.av[1] * dt * 0.5; c.q[2] += c.av[2] * dt * 0.5;
      qNormalize(c.q);
      const avDamp = Math.exp(-0.5 * dt);
      c.av[0] *= avDamp; c.av[1] *= avDamp; c.av[2] *= avDamp;
      if (c.p[1] < c.r) {
        c.p[1] = c.r;
        if (c.v[1] < 0) c.v[1] = -c.v[1] * 0.32;
        c.v[0] *= 0.86; c.v[2] *= 0.86;
        c.av[0] *= 0.9; c.av[2] *= 0.9;
        if (Math.abs(c.v[1]) < 0.4) c.v[1] = 0;
      }
      if (c.p[1] > H - c.r) { c.p[1] = H - c.r; c.v[1] = -Math.abs(c.v[1]) * 0.3; }
      if (Math.abs(c.p[2]) > W2 - c.r * 0.8) {
        c.p[2] = Math.sign(c.p[2]) * (W2 - c.r * 0.8);
        c.v[2] = -c.v[2] * 0.4;
      }
      if (c.p[0] < c.r || c.p[0] > L - c.r) {
        c.p[0] = clamp(c.p[0], c.r, L - c.r);
        c.v[0] = -c.v[0] * 0.4;
      }
    }
    for (let i = 0; i < cargo.length; i++) {
      const a = cargo[i];
      for (let j = i + 1; j < cargo.length; j++) {
        const b = cargo[j];
        const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], dz = b.p[2] - a.p[2];
        const rr = (a.r + b.r) * 0.82;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const overlap = (rr - d) * 0.5;
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const ma = b.mass / (a.mass + b.mass), mb = 1 - ma;
          a.p[0] -= nx * overlap * ma; a.p[1] -= ny * overlap * ma; a.p[2] -= nz * overlap * ma;
          b.p[0] += nx * overlap * mb; b.p[1] += ny * overlap * mb; b.p[2] += nz * overlap * mb;
          const rv = (b.v[0] - a.v[0]) * nx + (b.v[1] - a.v[1]) * ny + (b.v[2] - a.v[2]) * nz;
          if (rv < 0) {
            const imp = -rv * 0.5;
            a.v[0] -= nx * imp * ma * 2; a.v[1] -= ny * imp * ma * 2; a.v[2] -= nz * imp * ma * 2;
            b.v[0] += nx * imp * mb * 2; b.v[1] += ny * imp * mb * 2; b.v[2] += nz * imp * mb * 2;
          }
        }
      }
    }
  }

  // ---- debris chunks
  _updateChunks(dt) {
    const g = 9.81 * this.gravity * this.gravMul;
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      c.life -= dt;
      if (c.life <= 0) { this.chunks.splice(i, 1); continue; }
      c.glow = Math.max(0, c.glow - dt * 0.25);
      c.v[1] -= g * dt;
      const damp = Math.exp(-0.12 * dt);
      c.v[0] *= damp; c.v[1] *= damp; c.v[2] *= damp;
      c.p[0] += c.v[0] * dt; c.p[1] += c.v[1] * dt; c.p[2] += c.v[2] * dt;
      c.q[0] += c.av[0] * dt * 0.3; c.q[1] += c.av[1] * dt * 0.3; c.q[2] += c.av[2] * dt * 0.3;
      qNormalize(c.q);
      if (c.p[1] < c.s * 0.5) { c.p[1] = c.s * 0.5; c.v[1] = -c.v[1] * 0.42; c.v[0] *= 0.8; c.v[2] *= 0.8; c.av[0] *= 0.85; c.av[2] *= 0.85; }
      if (Math.abs(c.p[2]) > W2 - 0.2) { c.p[2] = Math.sign(c.p[2]) * (W2 - 0.2); c.v[2] = -c.v[2] * 0.45; }
      if (c.p[1] > H - 0.2) { c.p[1] = H - 0.2; c.v[1] = -c.v[1] * 0.45; }
    }
  }

  // ---- particles
  _updateParticles(dt) {
    const g = 9.81 * this.gravity * this.gravMul;
    const pd = this.partData;
    let w = 0;
    for (const pt of this.parts) {
      if (!pt.alive) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.alive = false; continue; }
      const drag = Math.exp(-pt.drag * dt);
      pt.v[0] *= drag; pt.v[1] *= drag; pt.v[2] *= drag;
      pt.v[1] -= g * pt.gravF * dt;
      pt.p[0] += pt.v[0] * dt; pt.p[1] += pt.v[1] * dt; pt.p[2] += pt.v[2] * dt;
      if ((pt.kind === K_SPARK || pt.kind === K_EMBER) && pt.p[1] < 0.04 && pt.v[1] < 0) {
        pt.p[1] = 0.04; pt.v[1] = -pt.v[1] * 0.42; pt.v[0] *= 0.7; pt.v[2] *= 0.7;
      }
      pt.size += pt.growth * dt;
      const lf = 1 - pt.life / pt.maxLife;
      let alpha = pt.alpha;
      if (pt.kind === K_SMOKE) alpha *= smoothstep(0, 0.15, lf) * (1 - smoothstep(0.55, 1, lf));
      else if (pt.kind === K_FIRE) alpha *= 1 - lf * lf;
      else if (pt.kind === K_SPARK || pt.kind === K_EMBER) alpha *= 1 - lf;
      else if (pt.kind === K_RING || pt.kind === K_FLASH || pt.kind === K_GLOW) alpha *= 1 - lf;
      const o = w * 16;
      pd[o] = pt.p[0]; pd[o + 1] = pt.p[1]; pd[o + 2] = pt.p[2]; pd[o + 3] = pt.size;
      pd[o + 4] = pt.col[0]; pd[o + 5] = pt.col[1]; pd[o + 6] = pt.col[2]; pd[o + 7] = alpha;
      pd[o + 8] = pt.v[0]; pd[o + 9] = pt.v[1]; pd[o + 10] = pt.v[2]; pd[o + 11] = pt.streak;
      pd[o + 12] = pt.kind; pd[o + 13] = lf; pd[o + 14] = 0; pd[o + 15] = 0;
      w++;
    }
    this.partCount = w;
  }

  _updateDust(dt) {
    const g = 9.81 * this.gravity * this.gravMul;
    for (const d of this.dust) {
      for (const b of this.breaches) {
        const dx = b.p[0] - d.p[0], dy = b.p[1] - d.p[1], dz = b.p[2] - d.p[2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 26 && dist > 0.4) {
          const f = (1 - dist / 26) * 34 * b.strength;
          d.v[0] += dx / dist * f * dt; d.v[1] += dy / dist * f * dt; d.v[2] += dz / dist * f * dt;
        }
      }
      d.v[1] -= g * 0.06 * dt;
      const damp = Math.exp(-0.5 * dt);
      d.v[0] *= damp; d.v[1] *= damp; d.v[2] *= damp;
      d.p[0] += d.v[0] * dt; d.p[1] += d.v[1] * dt; d.p[2] += d.v[2] * dt;
      if (d.p[1] < 0.05 || d.p[1] > H || Math.abs(d.p[2]) > W2 || this.rng.chance(dt * 0.02)) {
        d.p[0] = this.rng.range(0, L); d.p[1] = this.rng.range(1, 6.6); d.p[2] = this.rng.range(-4, 4);
        d.v[0] = this.rng.range(-0.2, 0.2); d.v[1] = this.rng.range(-0.05, 0.12); d.v[2] = this.rng.range(-0.2, 0.2);
      }
    }
  }

  // ---- exterior dressing
  _updateDressing(dt) {
    const wobble = this.shakeBase * 0.6 + this.shake * 0.4;
    for (const gr of this.girders) {
      gr.q[0] += (gr.av[0] + Math.sin(this.time * 3 + gr.p[0]) * wobble * 0.3) * dt * 0.3;
      gr.q[1] += gr.av[1] * dt * 0.3;
      gr.q[2] += gr.av[2] * dt * 0.3;
      qNormalize(gr.q);
    }
    for (const pl of this.plates) {
      pl.q[0] += (pl.av[0] + Math.sin(this.time * 2.2 + pl.p[2]) * wobble * 0.25) * dt * 0.3;
      pl.q[1] += pl.av[1] * dt * 0.3;
      qNormalize(pl.q);
    }
  }

  // ---- lights
  _updateLights(dt) {
    const la = this.lightsArr;
    la.fill(0);
    for (let i = 0; i < 4; i++) {
      const pl = this.podLights[i];
      if (!pl) continue;
      const w = this.localToWorld(pl.p, tmpV);
      const o = i * 8;
      la[o] = w[0]; la[o + 1] = w[1]; la[o + 2] = w[2]; la[o + 3] = 0;
      la[o + 4] = pl.col[0]; la[o + 5] = pl.col[1]; la[o + 6] = pl.col[2]; la[o + 7] = pl.intensity;
    }
    let slot = 4;
    for (let i = this.eventLights.length - 1; i >= 0 && slot < MAX_LIGHTS; i--) {
      const L = this.eventLights[i];
      L.life -= dt;
      if (L.life <= 0) { this.eventLights.splice(i, 1); continue; }
      const f = L.life / L.maxLife;
      const o = slot * 8;
      la[o] = L.p[0]; la[o + 1] = L.p[1]; la[o + 2] = L.p[2]; la[o + 3] = 0;
      la[o + 4] = L.col[0]; la[o + 5] = L.col[1]; la[o + 6] = L.col[2]; la[o + 7] = L.intensity * f;
      slot++;
    }
    for (const sec of this.sections) {
      if (sec.fire > 0 && slot < MAX_LIGHTS) {
        const w = this.localToWorld([sec.x + S / 2, 2.5, 0], tmpV);
        const o = slot * 8;
        const fl = 0.7 + 0.3 * Math.sin(this.time * 17 + sec.i * 3);
        la[o] = w[0]; la[o + 1] = w[1]; la[o + 2] = w[2]; la[o + 3] = 0;
        la[o + 4] = 1; la[o + 5] = 0.42; la[o + 6] = 0.12; la[o + 7] = 7 * sec.fire * fl;
        slot++;
      }
    }
  }

  // ---- meters / player progress
  _updateMeters(dt) {
    this.integrity = clamp(this.integrity, 3, 100);
    if (this.phase === 4) this.integrity = Math.min(100, this.integrity + dt * 14);
    const px = this.playerLocal[0];
    if (!this.playerDone && this.raceState === 'live' && px > L - 16) {
      this.playerDone = true;
      this.playerTime = this.raceTime;
      const mm = Math.floor(this.playerTime / 60);
      const ss = (this.playerTime % 60).toFixed(1).padStart(4, '0');
      this._banner(`RUN COMPLETE — BOW → STERN IN ${mm}:${ss} · PRESS R TO RUN AGAIN`, 'info', 5);
      this.audio?.beep(0, 1);
    }
    this.alarm = this.integrity < 30 ? 1 : 0;
    this.redAlert = this.integrity < 30 || this.phase === 3 ? 1 : 0;
  }

  // ------------------------------------------------------------------ instances
  _secLocalMatrix(sec, out) {
    const M = this._scratch;
    if (sec.state === 0 && !sec.hang) {
      m4Compose(out, Q_IDENT, [sec.x, 0, 0], [1, 1, 1]);
      return out;
    }
    if (sec.hang && sec.state === 0) {
      // M = T(0,H,0)·Rx(θ)·T(0,−H,0)·T(x,0,0)
      const h = sec.hangA / 2;
      this._qHang[0] = Math.sin(h); this._qHang[1] = 0; this._qHang[2] = 0; this._qHang[3] = Math.cos(h);
      m4Compose(M[0], this._qHang, [0, H, 0], [1, 1, 1]);
      m4Compose(M[1], Q_IDENT, [0, -H, 0], [1, 1, 1]);
      m4Mul(M[2], M[0], M[1]);
      m4Compose(M[0], Q_IDENT, [sec.x, 0, 0], [1, 1, 1]);
      m4Mul(out, M[2], M[0]);
      return out;
    }
    // detached: M = T(c+off)·R(rotQ)·T(x−c.x, −c.y, 0), c = [S/2, H/2, 0]
    m4Compose(out, sec.rotQ, [sec.x + S / 2 + sec.off[0], H / 2 + sec.off[1], sec.off[2]], [1, 1, 1]);
    m4Compose(M[0], Q_IDENT, [-S / 2, -H / 2, 0], [1, 1, 1]);
    m4Mul(out, out, M[0]);
    return out;
  }

  assembleInstances() {
    const shipMat = this._matShip;
    m4Compose(shipMat, this.shipQ, [0, 0, 0], [1, 1, 1]);
    const I = this.idata;
    for (const k in I) I[k].count = 0;
    const world = this._world, m = this._m, secLocal = this._secLocal;

    // sections
    for (const sec of this.sections) {
      this._secLocalMatrix(sec, secLocal);
      m4Mul(world, shipMat, secLocal);
      const buf = sec.variant === 0 ? I.secStd : I.secWide;
      const o = buf.count * 24;
      buf.data.set(world, o);
      buf.data[o + 16] = sec.damage;
      buf.data[o + 17] = Math.min(1, sec.heatGlow + (sec.fire > 0 ? 0.3 : 0));
      buf.data[o + 18] = sec.damage > 0.05 ? 1 : 0;
      buf.data[o + 19] = 0;
      buf.data[o + 20] = 1; buf.data[o + 21] = 1; buf.data[o + 22] = 1; buf.data[o + 23] = 0;
      buf.count++;
    }

    // doors
    for (const d of this.doors) {
      m4Compose(m, Q_IDENT, [d.x, 0, 0], [1, 1, 1]);
      m4Mul(world, shipMat, m);
      const o = I.door.count * 24;
      I.door.data.set(world, o);
      I.door.data[o + 16] = d.open; I.door.data[o + 17] = 0; I.door.data[o + 18] = 0; I.door.data[o + 19] = 0;
      I.door.data[o + 20] = d.color[0]; I.door.data[o + 21] = d.color[1]; I.door.data[o + 22] = d.color[2]; I.door.data[o + 23] = 0;
      I.door.count++;
    }

    // panes (follow their section's transform)
    const secCache = new Map();
    for (const pn of this.panes) {
      const si = clamp(pn.sec, 0, N - 1);
      let sm;
      if (!secCache.has(si)) {
        this._secLocalMatrix(this.sections[si], secLocal);
        sm = new Float32Array(16);
        m4Mul(sm, shipMat, secLocal);
        secCache.set(si, sm);
      } else sm = secCache.get(si);
      m4Mul(world, sm, pn.local);
      const o = I.pane.count * 24;
      I.pane.data.set(world, o);
      I.pane.data[o + 16] = 0;
      I.pane.data[o + 17] = pn.cracked ? 1 : 0;
      I.pane.data[o + 18] = pn.seed; I.pane.data[o + 19] = 0;
      I.pane.data[o + 20] = 0; I.pane.data[o + 21] = 0; I.pane.data[o + 22] = 0; I.pane.data[o + 23] = 0;
      I.pane.count++;
    }

    // cargo
    const lists = [[], [], []];
    for (const c of this.cargo) lists[c.kind].push(c);
    const buckets = [I.crate, I.barrel, I.container];
    for (let k = 0; k < 3; k++) {
      const bucket = buckets[k];
      for (const c of lists[k]) {
        m4Compose(m, c.q, c.p, [c.scale, c.scale, c.scale]);
        m4Mul(world, shipMat, m);
        const o = bucket.count * 24;
        bucket.data.set(world, o);
        bucket.data[o + 16] = c.hot; bucket.data[o + 17] = 0; bucket.data[o + 18] = 0; bucket.data[o + 19] = 0;
        bucket.data[o + 20] = c.tint[0]; bucket.data[o + 21] = c.tint[1]; bucket.data[o + 22] = c.tint[2]; bucket.data[o + 23] = 1;
        bucket.count++;
      }
    }

    // rocks + asteroids (mesh A) and debris chunks (mesh B)
    const putRock = (bucket, r) => {
      if (bucket.count >= bucket.data.length / 24) return;
      m4Compose(m, r.q, r.p, [r.s, r.s, r.s]);
      m4Mul(world, shipMat, m);
      const o = bucket.count * 24;
      bucket.data.set(world, o);
      bucket.data[o + 16] = r.glow; bucket.data[o + 17] = 0; bucket.data[o + 18] = 0; bucket.data[o + 19] = 0;
      bucket.data[o + 20] = 0.85; bucket.data[o + 21] = 0.85; bucket.data[o + 22] = 0.88; bucket.data[o + 23] = 1;
      bucket.count++;
    };
    for (const r of this.rocks) putRock(I.rockA, r);
    for (const a of this.asteroids) putRock(I.rockA, a);
    for (const c of this.chunks) putRock(I.rockB, c);

    // girders & plates (ship-fixed dressing)
    for (const gr of this.girders) {
      if (I.girder.count >= 24) break;
      m4Compose(m, gr.q, gr.p, [gr.s, gr.s, gr.s]);
      m4Mul(world, shipMat, m);
      const o = I.girder.count * 24;
      I.girder.data.set(world, o);
      I.girder.data[o + 16] = 0; I.girder.data[o + 17] = 0; I.girder.data[o + 18] = 0; I.girder.data[o + 19] = 0;
      I.girder.data[o + 20] = 1; I.girder.data[o + 21] = 1; I.girder.data[o + 22] = 1; I.girder.data[o + 23] = 1;
      I.girder.count++;
    }
    for (const pl of this.plates) {
      if (I.plate.count >= 24) break;
      m4Compose(m, pl.q, pl.p, [pl.s, pl.s, pl.s]);
      m4Mul(world, shipMat, m);
      const o = I.plate.count * 24;
      I.plate.data.set(world, o);
      I.plate.data[o + 16] = 0; I.plate.data[o + 17] = 0; I.plate.data[o + 18] = 0; I.plate.data[o + 19] = 0;
      I.plate.data[o + 20] = 1; I.plate.data[o + 21] = 1; I.plate.data[o + 22] = 1; I.plate.data[o + 23] = 1;
      I.plate.count++;
    }

    // pods
    this.racers?.fillInstances(I.pod);

    // dust rides the particle buffer
    const pd = this.partData;
    let w = this.partCount;
    for (const d of this.dust) {
      if (w >= MAX_PARTS) break;
      const o = w * 16;
      pd[o] = d.p[0]; pd[o + 1] = d.p[1]; pd[o + 2] = d.p[2]; pd[o + 3] = d.size;
      pd[o + 4] = 0.62; pd[o + 5] = 0.66; pd[o + 6] = 0.72; pd[o + 7] = d.a;
      pd[o + 8] = d.v[0]; pd[o + 9] = d.v[1]; pd[o + 10] = d.v[2]; pd[o + 11] = 0;
      pd[o + 12] = K_DUST; pd[o + 13] = 0; pd[o + 14] = 0; pd[o + 15] = 0;
      w++;
    }
    this.partCount = w;
  }
}