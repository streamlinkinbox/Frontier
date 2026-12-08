import * as THREE from 'three';
import { CFG } from './config.js';
import { surfaceY } from './ocean.js';

/* ============================================================================
   Ship motion.

   The hull is sampled at N stations per side against the same Gerstner field
   the renderer draws.  Those samples produce heave / pitch / roll targets,
   which are run through a second-order spring-damper (the hull's natural
   response) rather than being snapped to the surface — that's what gives the
   heavy, laggy, out-of-sync feel of a big ship in a real seaway.

   DECK-RELATIVE WATERLINE
   Targets are measured from the LOCAL deck plane, so the main deck rides a
   near-constant height above the local sea surface.  That means the deck is
   always in view, but the hull never floats "tipped in" — and the constant
   waterline height still swings by many metres in world space.
   ========================================================================== */

const SAMPLE_STATIONS = 11;                  // along the length
const SAMPLE_SIDES = [-1, -0.62, -0.25, 0.25, 0.62, 1]; // across the beam

// How high the main deck sits above the local water surface.
const FREEBOARD = CFG.ship.depth * 0.64;     // ~10.5 m

export class ShipMotion {
  constructor(ocean) {
    this.ocean = ocean;
    this.t = 0;

    this.pos = new THREE.Vector3(0, 0, 0);
    this.rot = new THREE.Euler(0, 0, 0, 'YXZ');
    this.quat = new THREE.Quaternion();
    this.invQuat = new THREE.Quaternion();

    this.heaveTarget = 0; this.pitchTarget = 0; this.rollTarget = 0;
    this.heave = FREEBOARD; this.heaveV = 0;
    this.pitch = 0; this.pitchV = 0;
    this.roll = 0; this.rollV = 0;

    this.yawV = 0;
    this.accelWorld = new THREE.Vector3();
    this.accelLocal = new THREE.Vector3();
    this.vel = new THREE.Vector3();

    this.telemetry = {
      heave: FREEBOARD, roll: 0, pitch: 0, rollRate: 0,
      waveHeight: 0, bowHeight: 0, slam: false, slams: 0,
    };
    this._slamCooldown = 0;
    this._prevSampleRise = 0;
    this.comfort = 1.0; // 0..1 multiplier for heave-slam damping
  }

  step(dt, t) {
    this.t = t;
    const L = CFG.ship.length;
    const H = CFG.ship.beam / 2;

    const cosY = Math.cos(this.rot.y), sinY = Math.sin(this.rot.y);
    let hSum = 0, n = 0;
    let foreSum = 0, foreN = 0, aftSum = 0, aftN = 0;
    let portSum = 0, portN = 0, stbdSum = 0, stbdN = 0;
    let bowH = 0, bowN = 0;

    for (let i = 0; i < SAMPLE_STATIONS; i++) {
      const u = i / (SAMPLE_STATIONS - 1);
      const lx = (u - 0.5) * L * 0.96;
      for (const sf of SAMPLE_SIDES) {
        const lz = sf * H * 0.94;
        const wx = this.pos.x + lx * cosY - lz * sinY;
        const wz = this.pos.z + lx * sinY + lz * cosY;
        const h = surfaceY(wx, wz, t);
        hSum += h; n++;
        if (u > 0.70) { foreSum += h; foreN++; }
        if (u < 0.30) { aftSum += h; aftN++; }
        if (sf < -0.2) { portSum += h; portN++; }
        if (sf > 0.2) { stbdSum += h; stbdN++; }
        if (u > 0.88) { bowH += h; bowN++; }
      }
    }
    const hAvg = hSum / n;
    const hFore = foreSum / foreN, hAft = aftSum / aftN;
    const hPort = portSum / portN, hStbd = stbdSum / stbdN;
    const hBow = bowH / bowN;

    // ---- desired pose, expressed relative to the LOCAL water surface ------
    // deck plane must sit FREEBOARD above the sea directly beneath the hull
    this.heaveTarget = hAvg + FREEBOARD;

    // pitch: stern-up / bow-up following the swell slope, damped so the deck
    // stays walkable. Sign: +pitch (X rotation) drops the bow.
    const slopePitch = Math.atan2(hFore - hAft, L * 0.78);
    this.pitchTarget = -slopePitch * 1.05;

    // roll: weather-side heel + the swell's cross-slope, heavily damped.
    const slopeRoll = Math.atan2(hPort - hStbd, CFG.ship.beam * 0.94);
    // a rolling gust cycle on top of the swell slope
    const heel = -0.055 - 0.055 * Math.sin(t * 0.13) - 0.02 * Math.sin(t * 0.31 + 0.7);
    this.rollTarget = slopeRoll * 0.85 + heel;

    // ---- second-order hull response --------------------------------------
    const wRoll = (2 * Math.PI) / 12.0, zRoll = 0.085;
    const wPitch = (2 * Math.PI) / 7.6, zPitch = 0.34;
    const wHeave = (2 * Math.PI) / 8.4, zHeave = 0.46;

    this.rollV += (wRoll * wRoll * (this.rollTarget - this.roll) - 2 * zRoll * wRoll * this.rollV) * dt;
    this.roll += this.rollV * dt;

    this.pitchV += (wPitch * wPitch * (this.pitchTarget - this.pitch) - 2 * zPitch * wPitch * this.pitchV) * dt;
    this.pitch += this.pitchV * dt;

    this.heaveV += (wHeave * wHeave * (this.heaveTarget - this.heave) - 2 * zHeave * wHeave * this.heaveV) * dt;
    this.heave += this.heaveV * dt;

    // ---- yaw wander (weather helm in a following sea) ---------------------
    const yawTarget = Math.sin(t * 0.09) * 0.05 + Math.sin(t * 0.031 + 1.2) * 0.028;
    this.yawV += ((yawTarget - this.rot.y) * 0.3 - this.yawV * 0.55) * dt;
    this.rot.y += this.yawV * dt;

    // ---- bow slam detection ----------------------------------------------
    this._slamCooldown -= dt;
    const emerging = hBow - hAvg;                        // sea higher than mean
    const rising = this.heaveV;
    const slamNow = emerging > 1.5 && rising < -0.2;
    this.telemetry.slam = false;
    if (slamNow && this._slamCooldown <= 0) {
      this._slamCooldown = 1.6 + Math.random() * 1.8;
      this.telemetry.slam = true;
      this.telemetry.slams++;
    }

    // ---- integrate the world position ------------------------------------
    const prev = this.pos.clone();
    this.pos.x += cosY * CFG.ship.speed * dt;
    this.pos.z += sinY * CFG.ship.speed * dt;
    // heave is measured in the ship frame; its world contribution is vertical
    this.pos.y = this.heave;

    const vel = new THREE.Vector3(
      (this.pos.x - prev.x) / Math.max(dt, 1e-4),
      (this.pos.y - prev.y) / Math.max(dt, 1e-4),
      (this.pos.z - prev.z) / Math.max(dt, 1e-4)
    );
    // smooth the acceleration estimate: raw finite differences jitter badly
    this.accelWorld.lerp(
      new THREE.Vector3().copy(vel).sub(this.vel).divideScalar(Math.max(dt, 1e-4)),
      0.25
    );
    if (this.accelWorld.length() > 10) this.accelWorld.setLength(10);
    this.vel.copy(vel);

    // ---- compose ----------------------------------------------------------
    this.rot.x = this.pitch;
    this.rot.z = this.roll;
    this.quat.setFromEuler(this.rot);
    this.invQuat.copy(this.quat).invert();
    this.accelLocal.copy(this.accelWorld).applyQuaternion(this.invQuat);

    const T = this.telemetry;
    T.heave = this.heave; T.roll = this.roll; T.pitch = this.pitch;
    T.rollRate = this.rollV; T.waveHeight = hAvg;
    T.bowHeight = hBow; T.yaw = this.rot.y;
    return T;
  }

  applyTo(o) { o.position.copy(this.pos); o.quaternion.copy(this.quat); }

  localToWorld(v, out = new THREE.Vector3()) {
    return out.copy(v).applyQuaternion(this.quat).add(this.pos);
  }
  worldToLocal(v, out = new THREE.Vector3()) {
    return out.copy(v).sub(this.pos).applyQuaternion(this.invQuat);
  }
  get forward() { return new THREE.Vector3(1, 0, 0).applyQuaternion(this.quat); }
  /** Water surface height directly under the hull centre, world space. */
  waterlineY() { return this.pos.y - FREEBOARD; }
}
