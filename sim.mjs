import assert from "node:assert/strict";
import * as T from "three";
import { buildCity } from "./city.js";
for (const seed of process.argv.slice(2).map(Number).concat(74)) {
  const scene = new T.Scene();
  const city = await buildCity(scene, seed);
  console.log(seed, city.count, city.tilted);
  assert(city.tilted > 0 && city.tilted <= 4);
  const { crown, drains } = city.roadData;
  assert(crown(0, 0) > crown(0, 3) && crown(0, 3) > crown(0, 7));
  assert.equal(crown(21, 10), 0);
  assert.equal(crown(0, 9.1), 0);
  const ray = new T.Raycaster();
  for (const inlet of drains) {
    ray.set(new T.Vector3(inlet.x, 1, inlet.z), new T.Vector3(0, -1, 0));
    assert.equal(
      ray.intersectObject(
        scene.getObjectByName(
          inlet.y ? "Continuous paving" : "Crowned asphalt",
        ),
      ).length,
      0,
    );
  }
  const report = await city.settle((n, f) => {
    if (f % 90 === 0) console.log(f, n);
  });
  console.log(report);
  assert.equal(report.active, 0);
  assert(report.dropped > city.count * 0.35);
  scene.traverse((o) => {
    if (o.geometry)
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
    if (o.instanceMatrix) assert(o.instanceMatrix.array.every(Number.isFinite));
  });
}
