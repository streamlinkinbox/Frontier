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
// Wheel input in free flight cannot change momentum in vacuum.
const flight = expedition(102, true),
  rover = flight.cars[0];
Object.assign(rover, { ground: false, y: 36, v: 10, course: 0 });
for (let k = 0; k < 60; k++) flight.step({ gas: -1, turn: 1, boost: false });
assert(Math.abs(rover.vy + 1.62) < 1e-6);
assert.equal(rover.v, 10);
assert.equal(rover.course, 0);
// Helios bulkheads stop off-axis arrivals but allow the transfer opening.
for (const offset of [0, 35]) {
  const hall = expedition(74, false),
    car = hall.cars[0];
  Object.assign(car, { x: hall.path(180) + offset, d: 170, v: 18 });
  for (let i = 0; i < 46; i++) hall.step({ turn: 0, gas: 1 });
  assert.equal(car.checkpoint, offset ? 0 : 1);
  if (offset) assert(car.d < 177);
}
