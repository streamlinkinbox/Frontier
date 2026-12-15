import assert from "node:assert/strict";
import { steel } from "./steel-world.js";
const s = await steel(74);
let airborne = false;
for (let i = 0; i < 18000; i++) {
  s.step();
  if (
    i > 300 &&
    s.cars.some(
      (c) => !c.contact && c.B.linvel().y < -5 && c.B.translation().z < -60,
    )
  )
    airborne = true;
  if (s.cars.every((c) => c.finish || c.out)) break;
}
assert(airborne);
assert(s.cars.some((c) => c.finish && c.jumps === 20));
console.log(
  "Finish seconds",
  s.cars.map((c) => c.finish ?? "out"),
);
const d = s.decks.find((d) => d.weak && !d.broken),
  leg = d.legs[0];
const car = s.cars[0];
car.B.setTranslation({ x: leg.X, y: d.y - 5, z: leg.Z + 2.3 }, true);
car.B.setLinvel({ x: 0, y: 0, z: -12 }, true);
car.out = false;
car.last = s.time;
car.row = s.rows.findIndex((row) => Math.abs(row.z - d.z - 54) < 1);
s.step();
assert.equal(d.broken, 1);
car.out = true;
for (let i = 0; i < 160; i++) s.step();
assert.equal(d.broken, 2);
assert(Math.abs(d.B.rotation().x) > 0.06);
console.log("Support loss and hinged collapse passed");
s.w.free();
