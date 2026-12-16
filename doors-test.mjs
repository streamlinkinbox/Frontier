import assert from "node:assert/strict";
import { freight } from "./freight.js";
const s = await freight(74),
  o = s.cranes[0];
s.unlock(o);
for (let i = 0; i < 3600; i++) {
  s.step();
  const [left, right] = o.leaves;
  if (i === 20) assert(left.angle > 0.4 && right.angle === 0);
  if (i === 55) assert(left.angle > 1.5 && right.angle < -0.8);
  for (const item of s.cargo)
    if (item.leaves)
      for (const leaf of item.leaves) assert(Number.isFinite(leaf.angle));
}
assert(s.cranes.slice(1).some((c) => c.opening));
console.log(s.cars.map((c) => c.finish));
assert(s.cars.some((c) => c.finish));
console.log(
  "broken",
  s.lashings.filter((l) => l.broken).length,
  "released",
  s.cargo.filter((o) => o.parent && o.released).length,
);
assert(s.lashings.some((l) => l.broken));
assert(s.cargo.some((o) => o.parent && o.released));
s.world.free();
