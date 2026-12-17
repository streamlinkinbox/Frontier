// ============================================================
// Palette, material definitions & construction timeline
// ============================================================

// ---------- construction timeline (global progress p: 0 → 8.5) ----------
// per-building progress = clamp(globalP - delay, 0, 6)
export const T = {
  pitEnd: 1.05, // excavation open until here
  foundation: 0.55,
  // structure climbs bottom-up over p 1.15 → 3.7
  structureStart: 1.15,
  structureEnd: 3.7,
  // envelope climbs bottom-up over p 4.0 → 4.9
  facadeStart: 4.0,
  facadeEnd: 4.9,
  // services / fit-out over p 4.95 → 5.75
  mepStart: 4.95,
  mepEnd: 5.7,
  lobby: 5.05,
  roof: 5.5,
  done: 6,
};

export function slabT(i, floors) {
  const ss = (T.structureEnd - T.structureStart) / Math.max(1, floors);
  return T.structureStart + i * ss;
}
export function storySpan(floors) {
  return (T.structureEnd - T.structureStart) / Math.max(1, floors);
}
export function colT(i, floors) {
  return slabT(i, floors) + storySpan(floors) * 0.4;
}
export function matT(i, floors) {
  // rebar mat for slab i is laid just before that slab is poured
  return slabT(i, floors) - storySpan(floors) * 0.3;
}
export function facadeT(i, floors) {
  return T.facadeStart + (i / Math.max(1, floors)) * (T.facadeEnd - T.facadeStart);
}
export function mepT(i, floors) {
  return T.mepStart + (i / Math.max(1, floors)) * (T.mepEnd - T.mepStart);
}

export function stageName(p) {
  if (p >= T.done) return 'Complete';
  if (p >= T.mepStart) return 'Services & fit-out';
  if (p >= T.facadeStart) return 'Envelope';
  if (p >= T.structureStart) return 'Structure';
  if (p >= 1.0) return 'Foundations';
  return 'Excavation';
}

// ---------- material layer definitions ----------
// shadow: participates in shadow casting; force: revealable by X-ray toggle
export const LAYERS = {
  concrete: { color: 0xb7b4ae, roughness: 0.92, metalness: 0.0, shadow: true, receive: true },
  glass: { physical: true, color: 0x8fb3c4, opacity: 0.38, roughness: 0.07, metalness: 0.0, envInt: 1.4, shadow: false, receive: false, transparentOk: true },
  metal: { color: 0x9aa0a6, roughness: 0.34, metalness: 0.85, shadow: true, receive: true },
  panel: { color: 0xe7e4de, roughness: 0.68, metalness: 0.06, shadow: true, receive: true },
  rebar: { color: 0x767b82, roughness: 0.48, metalness: 0.9, shadow: false, receive: false, force: true },
  safety: { color: 0xe8b108, roughness: 0.55, metalness: 0.25, shadow: false, receive: false },
  pipe: { color: 0xb87333, roughness: 0.38, metalness: 0.85, shadow: false, receive: false, force: true },
  pipeRed: { color: 0xb3352c, roughness: 0.5, metalness: 0.55, shadow: false, receive: false, force: true },
  lobbyFloor: { color: 0xdad6cd, roughness: 0.16, metalness: 0.12, shadow: false, receive: true },
  lobbyFit: { color: 0x413b34, roughness: 0.78, metalness: 0.05, shadow: false, receive: true },
  emissive: { color: 0x1b1b1d, emissive: 0xfff2d2, emissiveIntensity: 1.6, roughness: 0.5, metalness: 0, shadow: false, receive: false },
  charred: { color: 0x1b1a18, roughness: 0.96, metalness: 0.0, shadow: true, receive: true },
  rubble: { color: 0x726d65, roughness: 1.0, metalness: 0.0, shadow: true, receive: true },
};

// layers whose opacity drops (and internals force-visible) in X-ray mode
export const FADE_LAYERS = ['concrete', 'panel', 'metal', 'glass'];
export const FORCE_LAYERS = ['rebar', 'pipe', 'pipeRed'];

// ---------- style palettes ----------
export const GLASS_TINTS = [0x7fa8b8, 0x86a89b, 0x99a7b6, 0xa89b86, 0x7495a8];
export const PANEL_COLORS = [0xe7e4de, 0xd3cfc7, 0x4b4e54, 0xb9b2a6, 0x8d9299];
export const FRAME_COLORS = [0x36393e, 0x9aa0a6, 0x2c2e33, 0xb9bcc0];
export const CAR_COLORS = [0xc8c9cc, 0x37474f, 0x8d2f2a, 0x2f4d8d, 0xd8a62b, 0x5d6d5a];

export const TYPE_NAMES = {
  low: 'Low-rise block',
  mid: 'Mid-rise offices',
  tower: 'High-rise tower',
  mixed: 'Mixed-use',
};
