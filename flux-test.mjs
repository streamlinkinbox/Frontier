import { yard } from "./flux.js";
const s = await yard(+process.argv[2] || 74);
for (let i = 0; i < 7200; i++) {
  s.step();
  if (i % 1200 === 1199)
    console.log(
      s.cars.map((c) => (c.out ? "out" : c.finish || Math.round(c.p.z))),
    );
  if (s.cars.every((c) => c.finish || c.out)) break;
}
console.log(s.cars.map((c) => [c.finish, c.lift, c.health, c.best]));
import assert from "node:assert/strict";
assert(s.cars.some((c) => c.finish));
assert(s.cars.some((c) => c.lift > 5));
assert(s.metal.filter((o) => Math.abs(o.base.x - o.p.x) > 8).length > 20);
s.reverse(0);
s.step();
assert(s.cranes[0].power < 0);
s.world.free();
const test = await yard(74);
for (let i = 0; i < 120; i++) test.step({ turn: i < 48 ? 1 : 0, gas: 1 });
assert(test.cars[0].p.z < 2 && test.cars[0].p.x > -9);
test.world.free();
