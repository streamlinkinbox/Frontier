import assert from "node:assert/strict";
import * as T from "three";
import { buildCity } from "./city.js";
const scene = new T.Scene();
const city = await buildCity(scene, 74);
assert(city.count > 100);
scene.traverse((o) => {
  if (o.geometry)
    assert(o.geometry.attributes.position.array.every(Number.isFinite));
  if (o.instanceMatrix) assert(o.instanceMatrix.array.every(Number.isFinite));
});
const pieces = scene.children.slice(0, city.count);
const start = pieces.map((o) => o.position.clone());
for (let i = 0; i < 120; i++) city.update(0.05);
assert(pieces.every((o) => Number.isFinite(o.position.y) && o.position.y > -1));
const dropped = pieces.filter((o, i) => start[i].y - o.position.y > 1).length;
assert(dropped > city.count * 0.45);
city.replay();
city.update(0);
assert(pieces.every((o, i) => o.position.distanceTo(start[i]) < 0.001));
console.log(
  `${city.count} fragments; ${dropped} dropped over one metre; replay restored initial positions.`,
);
