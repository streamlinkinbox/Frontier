import assert from "node:assert/strict";
import { geology } from "./geology.js";
let min = Infinity;
for (let seed = 1; seed <= 100; seed++) {
  const { rock, axis, floor, mesh, fork } = geology(seed);
  for (let z = 16; z >= -395; z -= 0.12) {
    const [x, y] = axis(z);
    const [dx, dy] = fork(z);
    min = Math.min(min, rock(x + dx, y + dy, z), y + dy - floor(x + dx, z));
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
for (let seed = 1; seed <= 100; seed++) {
  const { rock, floor } = geology(seed, true);
  for (const z of [-5, 5])
    for (let x = -18; x <= 18; x += 0.15) {
      const y = 2.15;
      assert(rock(x, y, z) > 0.55 && y > floor(x, z) + 0.52);
    }
}
for (let seed = 1; seed <= 100; seed++) {
  const { floor } = geology(seed, true);
  assert(floor(0, -66) < -26);
  assert(floor(0, -111) < -7);
  assert(floor(0, -94) < 0);
  assert(floor(60, -75) - floor(0, -75) > 34);
}
