// ---------------------------------------------------------------------------
// rng.js — seeded PRNG so every bridge/terrain/traffic layout is deterministic
// and 100% procedural (same seed -> same world).
// ---------------------------------------------------------------------------

export function mulberry32(seed) {
  let a = seed >>> 0;
  const rnd = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rnd.range = (lo, hi) => lo + rnd() * (hi - lo);
  rnd.int = (lo, hi) => Math.floor(rnd.range(lo, hi + 1));
  rnd.pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  rnd.chance = (p) => rnd() < p;
  // approx gaussian (sum of uniforms)
  rnd.gauss = (mu = 0, sigma = 1) => {
    let s = 0;
    for (let i = 0; i < 4; i++) s += rnd();
    return mu + ((s - 2) / 1.0) * sigma;
  };
  return rnd;
}

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}