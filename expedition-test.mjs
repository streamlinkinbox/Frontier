import assert from "node:assert/strict";
import { expedition } from "./expedition.js";
for (const moon of [false, true])
  for (const seed of [74, 102, 3358987535]) {
    const s = expedition(seed, moon);
    for (let j = 0; j < 6600; j++) s.step();
    console.log(
      moon,
      seed,
      s.cars.map((c) => c.finish),
    );
    assert(s.cars.some((c) => c.finish && c.checkpoint === 6));
  }
const s = expedition(74, true),
  c = s.cars[0];
let peak = 0;
for (let i = 0; i < 950; i++) {
  s.step({ gas: 0, turn: 0, boost: i < 30 });
  peak = Math.max(peak, c.y - s.terrain(c.x, c.d));
  if (i === 35) assert(!c.ground && c.fuel < 0.8);
}
assert(peak > 6 && c.ground && c.fuel > 0.99);
