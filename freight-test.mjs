import assert from "node:assert/strict";
import { freight } from "./freight.js";
for (const seed of [74, 102]) {
  const s = await freight(seed),
    peak = [0, 0, 0];
  let beforeFinish = 0;
  for (let i = 0; i < 2700; i++) {
    s.step();
    s.angles.forEach((a, k) => (peak[k] = Math.max(peak[k], Math.abs(a))));
    if (!s.cars.some((c) => c.finish))
      beforeFinish = s.cargo.filter((o) => o.released).length;
  }
  console.log(
    seed,
    s.cars.map((c) => c.finish?.toFixed(2)),
    beforeFinish,
    peak,
  );
  assert(s.cars.some((c) => c.finish));
  assert(beforeFinish > 0);
  assert(peak.every((a) => a > 0.02));
  assert(s.pods.some((o) => o.open && Math.abs(o.p.x - o.x) > 3));
  s.world.free();
}
const s = await freight(74);
for (let i = 0; i < 150; i++) s.step({ gas: 1, turn: i < 65 ? 1 : 0 });
assert(s.cars[0].p.x > -6 && s.cars[0].p.z < 104);
s.world.free();
