// Global tuning for the storm-deck scene.
export const CFG = {
  gravity: 9.81,

  // ---- Ship dimensions (metres, ship-local space) -------------------------
  // Origin: main deck level, amidships, on centreline. +X = forward (bow),
  // +Y = up, +Z = starboard.
  ship: {
    length: 198,        // overall
    beam: 32.2,         // moulded breadth
    depth: 16.4,        // main deck down to keel
    deckY: 0,
    bowX: 99,
    sternX: -99,
    speed: 5.2,         // forward speed through water (m/s)
  },

  ocean: {
    size: 6000,         // visual extent of the wave mesh
    segments: 420,
    // Significant-ish sea state 7.
    windDir: [Math.cos(2.72), Math.sin(2.72)], // ~156°
    windSpeed: 24,
  },

  storm: {
    // 0..1 gust envelope driving rain, spray and camera shake
    gustBase: 0.55,
    gustAmp: 0.35,
    lightningMinGap: 5.0,
    lightningMaxGap: 16.0,
  },

  player: {
    eyeHeight: 1.68,
    radius: 0.34,
    walkSpeed: 4.4,
    runSpeed: 7.6,
    jump: 5.0,
    start: [-62, 2.6, 0],
  },
};
