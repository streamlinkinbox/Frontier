import { yard, V } from "./flux.js";
import { Quaternion } from "three";
import assert from "node:assert/strict";
const s = await yard(74);
const ramp = s.city.sites.find((b) => b.ramp);
console.log(ramp);
const car = s.cars[0];
car.B.setTranslation(V(ramp.x - 17, 0.8, ramp.z), true);
car.B.setRotation(
  new Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2),
  true,
);
car.B.setLinvel(V(14, 0, 0), true);
let best = 0;
for (let i = 0; i < 150; i++) {
  s.step({ turn: 0, gas: 1 });
  best = Math.max(best, car.p.y);
}
console.log(best, car.p);
assert(best > 5);
s.world.free();
