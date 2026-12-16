import { steel } from "./steel-world.js";
import assert from "node:assert/strict";
for (const i of [0, 1]) {
  const s = await steel(74),
    l = s.lifts[i],
    car = s.cars[2];
  car.B.setTranslation({ x: l.X, y: l.y + 0.88, z: l.Z }, true);
  for (let k = 0; k < (i ? 610 : 410); k++) s.step({ i: 2, gas: 0, turn: 0 });
  const p = car.B.translation();
  console.log(l.crane, p, l.end);
  assert(Math.abs(p.z - l.end) < 2 && Math.abs(p.y - l.y + 17.16) < 0.25);
  s.w.free();
}
