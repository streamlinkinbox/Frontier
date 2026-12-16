import { yard } from "./flux.js";
import assert from "node:assert/strict";
import { district } from "./salvage.js";
const seed = +(process.argv[2] || 74),
  s = await yard(seed);
assert.notDeepEqual(s.city.streets, district(seed + 1, () => {}).streets);
const reach = s.cars.map(() => [0, 0]);
let lifted = false;
for (let i = 0; i < 6900; i++) {
  s.step();
  s.cars.forEach((o, j) => {
    reach[j][0] = Math.min(o.p.x, reach[j][0]);
    reach[j][1] = Math.max(o.p.x, reach[j][1]);
  });
  lifted ||= s.cranes.some((c) => c.load?.p.y > 11);
}
console.log(
  seed,
  s.city.sites.length,
  s.cars.map((c) => c.finish || "out"),
  reach,
  s.cranes.map((c) => c.dumps),
);
assert(lifted && s.cranes.every((c) => c.dumps > 0));
assert(s.cars.some((o, j) => o.finish && reach[j][1] - reach[j][0] > 60));
s.world.free();
