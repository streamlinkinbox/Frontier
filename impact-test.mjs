import { simulation } from "./impact.js";
import { Vector3 as V } from "three";
import assert from "node:assert/strict";
const advance = (s, n) => {
  for (let i = 0; i < n; i++) s.step(1 / 90, {}, false);
};
const s = simulation(19);
s.spawn(new V(-3, 15, 0), new V(90, -1, 0), 0.9);
s.spawn(new V(3, 15, 0), new V(-90, -1, 0), 0.9);
advance(s, 4);
assert.equal(s.stats.splits, 1);
const pieces = s.rocks.length;
assert(pieces >= 4);
advance(s, 300);
assert.equal(s.stats.craters, pieces);
const plain = simulation(11);
for (const x of [-20, 20])
  plain.spawn(new V(x, 20, -20), new V(0, -55, 0), x < 0 ? 0.5 : 2.5);
advance(plain, 50);
assert(plain.height(-20, -20) < 0);
assert(plain.height(20, -20) < plain.height(-20, -20));
assert.equal(plain.stats.skids, 0);
const slide = simulation(44);
slide.spawn(new V(0, 1, 0), new V(55, -8, 0), 1.2);
advance(slide, 65);
assert.equal(slide.stats.skids, 1);
assert(slide.height(12, 0) < 0);
assert(slide.debris.length > 0);
for (const seed of [74, 72]) {
  const run = simulation(seed);
  for (let i = 0; i < 630; i++) run.step(1 / 90);
  run.car.state = "running";
  for (let i = 0; i < 3600 && run.car.state === "running"; i++)
    run.step(1 / 90, { gas: 1 });
  console.log(seed, run.car.state, run.stats);
  assert.equal(run.car.state, "finished");
}

const direct = simulation(6);
direct.car.state = "running";
direct.spawn(new V(0, 12, 0), new V(0, -40, 0), 3);
advance(direct, 45);
assert.equal(direct.car.state, "wrecked");
for (const world of [plain, slide, s]) {
  advance(world, 1800);
  const settled = [...world.deposits.values()].flat();
  assert.equal(settled.filter((o) => o.meteor).length, world.stats.craters);
  assert(settled.some((o) => !o.meteor));
  assert.equal(world.debris.length, 0);
  advance(world, 900);
  assert.equal([...world.deposits.values()].flat().length, settled.length);
}
