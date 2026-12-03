// ---------------------------------------------------------------------------
// sway.js — the bridge's dynamic model (JS side).
//
// The same modal model runs in the vertex shader (WGSL) so every vertex —
// cables, towers, deck, cars — deforms consistently. Modes:
//   1) lateral sway   (fundamental + 2nd lateral)
//   2) vertical heave
//   3) deck torsion   (edges move opposite — the "buckle" look)
//   4) cable flutter  (cables only, masked by material flag)
// Ambient wind keeps it alive; TRIGGER_SHOCK is the "seismic shock" event:
// a fast attack + long decay envelope that slams the modes.
//
// DECK_PIN: the modal shape is pinned at the viaduct ends (±1060 m).
// ---------------------------------------------------------------------------

import { clamp, smoothstep } from './math.js';

export const DECK_PIN = 1060;

// mode constants — mirrored EXACTLY in shaders.js (SWAY_COMMON)
export const SWAY = {
  lat1: { amp: 0.85, w: 0.31, ph: 0.7, mode: 1 },
  lat2: { amp: 0.34, w: 0.53, ph: 2.1, mode: 2 },
  hvy1: { amp: 0.42, w: 0.23, ph: 1.3, mode: 1 },
  hvy2: { amp: 0.18, w: 0.41, ph: 0.0, mode: 2 },
  tor1: { amp: 0.0085, w: 0.47, ph: 0.4, mode: 1 },
  tor2: { amp: 0.0035, w: 0.83, ph: 2.6, mode: 2 },
  buff: { amp: 0.06, w: 1.9, kx: 0.008 },
  flutter1: { amp: 0.55, w: 1.9, kx: 0.013, mode: 1 },
  flutter2: { amp: 0.22, w: 3.1, kx: 0.031, mode: 2 },
};

export class Sway {
  constructor(cfg) {
    this.cfg = cfg;
    this.time = 0;
    this.shockT = -1;
    this.env = 0.10;   // total envelope (wind + shock)
    this.shock = 0;    // shock-only envelope
    this.tmp = [0, 0, 0];
  }

  triggerShock(strength = 1) {
    this.shockT = 0;
    this.shockStrength = strength;
  }

  update(dt) {
    this.time += dt;
    if (this.shockT >= 0) {
      this.shockT += dt;
      if (this.shockT > 18) this.shockT = -1;
    }
    const s = this.shockT >= 0
      ? (1 - Math.exp(-this.shockT * 5.5)) * Math.exp(-this.shockT / 7.0) * 1.75 * (this.shockStrength || 1)
      : 0;
    this.shock = s;
    this.env = 0.10 + s;
  }

  // deform a world point; writes into out = [x,y,z]
  deform(x, y, z, out) {
    const u = clamp((x + DECK_PIN) / (2 * DECK_PIN), 0, 1);
    const p1 = Math.sin(Math.PI * u);
    const p2 = Math.sin(2 * Math.PI * u);
    const t = this.time;
    const e = this.env;
    const S = SWAY;

    const Z = e * (S.lat1.amp * Math.sin(S.lat1.w * t + S.lat1.ph) * p1
      + S.lat2.amp * Math.sin(S.lat2.w * t + S.lat2.ph) * p2)
      + e * S.buff.amp * Math.sin(x * S.buff.kx + S.buff.w * t);
    const Y = e * (S.hvy1.amp * Math.sin(S.hvy1.w * t + S.hvy1.ph) * p1
      + S.hvy2.amp * Math.sin(S.hvy2.w * t + S.hvy2.ph) * p2);
    const T = e * (S.tor1.amp * Math.sin(S.tor1.w * t + S.tor1.ph) * p1
      + S.tor2.amp * Math.sin(S.tor2.w * t + S.tor2.ph) * p2);

    let dy = Y, dz = Z;
    const d = Math.abs(y - this.cfg.deckY);
    const w = 1 - smoothstep(5, 16, d);
    dy += -T * w * z;
    dz += T * w * (y - this.cfg.deckY);

    out[0] = x;
    out[1] = y + dy;
    out[2] = z + dz;
    return out;
  }

  // camera shake offset during shock
  shake(time) {
    const s = this.shock;
    if (s < 0.02) return [0, 0, 0];
    const k = 0.42 * s;
    return [
      Math.sin(time * 23.7) * k,
      Math.sin(time * 31.1 + 1.7) * k * 0.7,
      Math.sin(time * 27.3 + 4.2) * k,
    ];
  }
}