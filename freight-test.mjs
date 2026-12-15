import assert from "node:assert/strict";
import { freight } from "./freight.js";
for (const seed of [74, 102]) {
  const s = await freight(seed),
    peak = [0, 0, 0];
  let beforeFinish = 0,
    wet = 0;
  for (let i = 0; i < 3600; i++) {
    s.step();
    if (i % 30 === 0) wet = Math.max(wet, ...s.water.depth);
    s.angles.forEach((a, k) => (peak[k] = Math.max(peak[k], Math.abs(a))));
    if (!s.cars.some((c) => c.finish))
      beforeFinish = s.cargo.filter((o) => o.released).length;
  }
  console.log(
    seed,
    s.cars.map((c) => [
      c.finish?.toFixed(2),
      Math.round(c.health),
      Math.round(c.p.z),
    ]),
    beforeFinish,
    peak,
    wet,
  );
  console.log(
    s.cranes.map((o) => [o.dropAt, o.p.y]),
    s.barriers.map((o) => Math.round(o.p.z - o.z)),
  );
  assert(s.cars.some((c) => c.finish));
  assert(s.cranes.every((o) => o.dropped && o.p.y < 5));
  for (const z of [38, -58])
    assert(s.barriers.some((o) => o.z === z && o.p.z < z - 3));
  assert(beforeFinish > 0);
  assert(wet > 0 && wet < 0.49);
  assert(peak[0] < 0.17 && peak[1] < 0.031);
  assert(peak.every((a) => a > 0.005));
  assert(s.pods.some((o) => o.open && Math.abs(o.p.x - o.x) > 3));
  s.world.free();
}
const s = await freight(74);
s.release(s.cranes[2]);
assert(s.cranes[2].dropped);
for (let i = 0; i < 150; i++) s.step({ gas: 1, turn: i < 65 ? 1 : 0 });
assert(s.cars[0].p.x > -6 && s.cars[0].p.z < 104);
s.world.free();
