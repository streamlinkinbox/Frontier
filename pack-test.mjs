import { Vector3 } from "three";
import assert from "node:assert/strict";
import { ocean, dt } from "./pack.js";
const seed = +process.argv[2] || 74,
  s = ocean(seed);
for (let i = 0; i < 540 / dt && !s.cars.every((c) => c.out || c.finish); i++)
  s.step();
const results = s.cars.map(
  (c) => c.finish?.toFixed(1) ?? (c.stranded ? "stranded" : "out"),
);
console.log(seed, results, s.stats, s.floes.length);
assert(s.cars.some((c) => c.finish));
assert(s.stats.strikes && s.stats.calving && s.stats.failures);
assert(s.slides.some((a) => a.blocks.some((b) => b.rest)));
assert(
  s.floes.every((f) => Number.isFinite(f.p.y) && Number.isFinite(f.rot.x)),
);
const t = ocean(seed),
  a = t.ice.find(
    (a) =>
      !a.open &&
      !a.blocked &&
      !a.stable &&
      a.thick > 0.9 &&
      a.near.every((i) => !t.ice[i].open),
  );
const unit = 0.24 + a.thick ** 1.55;
for (const [amount, stage] of [
  [0.25, 1],
  [0.4, 2],
  [0.4, 3],
]) {
  t.hit(a, amount * unit);
  assert.equal(a.stage, stage);
}
assert(a.open && t.floes.length === 1);
assert(t.ice[a.near[0]].stress > 0);
const f = t.floes[0];
f.v.y = 6;
f.spin.z = 2;
for (let i = 0; i < 300; i++) t.step();
assert(Math.abs(f.p.y) < 0.6);
assert.notEqual(f.p.x, a.x);
const b = t.ice.find((b) => !b.stable && !b.open && !b.blocked);
t.blast(new Vector3(b.x, 0, b.z), 5);
assert(t.floes.filter((f) => f.source === b).length > 2);
