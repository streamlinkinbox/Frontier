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
    const { indices, positions } = cliffs();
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
