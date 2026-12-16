import assert from "node:assert/strict";
import { steel } from "./steel-world.js";
const s = await steel(74);
for (const row of s.rows)
  for (const d of row.launch.values()) if (d.legs) assert(row.z - d.z + 6 < 45);
for (const row of s.rows)
  for (const link of row.links) {
    assert.equal(link.from, link.to);
    if (link.interior) {
      assert(link.from < row.y);
      assert(link.to <= s.rows[row.i + 1].y);
    }
  }
let airborne = false,
  inside = false,
  roof = false;
for (let i = 0; i < 18000; i++) {
  s.step();
  for (const car of s.cars) {
    const p = car.B.translation();
    if (p.z < -53 && p.z > -57) {
      if (car.i === 2 && p.y < 355) inside = true;
      if (car.i === 0 && p.y > 356) roof = true;
    }
  }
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
assert(inside && roof);
assert(s.cars.some((c) => c.finish && c.jumps === 20));
console.log(
  "Finish seconds",
  s.cars.map((c) => c.finish ?? "out"),
);
const d = s.decks.find((d) => d.weak && !d.broken),
  leg = d.legs[0];
const car = s.cars[0];
car.B.setTranslation({ x: leg.X, y: d.y + 0.65, z: leg.Z + 2.3 }, true);
car.B.setLinvel({ x: 0, y: 0, z: -12 }, true);
car.out = false;
car.finish = undefined;
car.last = s.time;
car.row = s.rows.findIndex((row) => Math.abs(row.z - d.z - 27) < 13);
s.step();
assert.equal(d.broken, 1);
car.out = true;
car.B.setTranslation({ x: 0, y: 400, z: 60 }, true);
for (let i = 0; i < 160; i++) s.step();
assert.equal(d.broken, 2);
assert(Math.abs(d.B.rotation().x) < 0.09);
console.log("Support loss and loose panel settling passed");
s.w.free();
