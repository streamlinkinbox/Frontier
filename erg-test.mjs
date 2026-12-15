import assert from "node:assert/strict";
import { erg, palettes } from "./erg.js";
const seen = new Set();
let margin = Infinity;
for (let seed = 1; seed <= 100; seed++) {
  const { axis, bake, rock, cliffs } = erg(seed);
  seen.add(palettes[seed % 6][1]);
  for (let z = -275; z <= 56; z += 0.5)
    for (let y = 1; y <= 6; y += 1)
      margin = Math.min(margin, rock(axis(z), y, z));
  if (seed === 73) {
    const { indices, positions, stats } = cliffs();
    assert(stats.rainHits > 0 && stats.rain.erodedVolumeM3 > 0);
    assert(
      stats.windHits > 0 &&
        stats.combined.erodedVolumeM3 > stats.rain.erodedVolumeM3,
    );
    const { height } = bake();
    for (let z = 59; z >= -270; z -= 0.25) {
      const x = axis(z),
        y = height(x, z) + 1.78;
      assert(
        rock(x, y, z) > 0.84 && rock(x, y - 0.79, z) > 0.5,
        `blocked at ${z}`,
      );
    }
    for (const { z, peak } of erg(seed).arches)
      assert(rock(axis(z), peak, z) < 0, `no arch at ${z}`);
    console.log(stats);
    assert(positions.every(Number.isFinite));
    assert(indices.every((i) => i < positions.length / 3));
    console.log("cliff triangles", indices.length / 3);
  }
  if (seed <= 6) {
    const { h, step, size, abraded, height } = bake(241);
    assert(h.every(Number.isFinite) && abraded > 0);
    assert.equal(height(0, 0), h[(size * size - 1) / 2]);
    assert.deepEqual(h, erg(seed).bake(size, step).h);
  }
}
assert.equal(seen.size, 6);
console.log("min centreline clearance", margin);
assert(margin > 0.84);
// Compare identical initial terrain with and without deep transport, away from boundaries.
const field = erg(73),
  before = field.bake(1025, 2.5, 0),
  after = field.bake();
let change = 0,
  peak = 0,
  moved = 0,
  samples = 0;
for (let j = 100; j < 925; j++)
  for (let i = 100; i < 925; i++) {
    const k = j * 1025 + i,
      d = Math.abs(after.h[k] - before.h[k]);
    change += d;
    peak = Math.max(d, peak);
    samples++;
    if (
      before.h[k] > before.h[k - 1] &&
      before.h[k] > before.h[k + 1] &&
      after.h[k + 1] > after.h[k]
    )
      moved++;
  }
console.log({ meanAbsoluteChange: change / samples, peak, moved });
assert(change / samples > 1 && peak > 4 && moved > 500);
assert(after.rain.eroded > 0);
assert(
  Math.abs(after.rain.eroded - after.rain.deposited) <
    after.rain.eroded * 0.0001,
);
assert(after.height(157, 104) < 3 && after.height(194, 84) > 3);
console.log(
  after.rain,
  after.h.reduce((a, b) => Math.max(a, b), 0),
);
// Sample the actual triangulated bed along the high-water route.
for (const seed of [73, 74, 75, 76]) {
  const field = erg(seed, false),
    { height } = field.bake(321, 2.5, 2);
  for (let z = -108; z <= 311; z += 0.5) {
    const y = field.stage(z),
      bed = height(field.center(z), z);
    assert(y >= field.stage(z + 0.5));
    assert(bed < y + 0.78, `dry gap ${seed} ${z}`);
    assert(bed > y - 5);
  }
}
