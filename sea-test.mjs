import assert from "node:assert/strict";
import { geology } from "./geology.js";
let min = Infinity;
for (let seed = 1; seed <= 100; seed++) {
  const { rock, axis, floor, mesh } = geology(seed);
  for (let z = 16; z >= -161; z -= 0.12) {
    const [x, y] = axis(z);
    min = Math.min(min, rock(x, y, z), y - floor(x, z));
  }
  if (seed === 74) {
    const { positions, indices } = mesh();
    assert(positions.every(Number.isFinite));
    assert(indices.every((i) => i < positions.length / 3));
    console.log(indices.length / 3, "triangles");
  }
}
console.log(min);
assert(min > 0.55);
