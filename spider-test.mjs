import assert from "node:assert/strict";
import * as T from "three";
import { hunter } from "./spider.js";
import { anchors } from "./silk.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const V = (...a) => new T.Vector3(...a),
  world = new T.Scene();
const wall = new T.Mesh(new T.BoxGeometry(12, 13, 0.42));
wall.position.set(0, 3, -8);
world.add(wall);
const [hit] = anchors([wall], V(0, 3, 0), [V(0, 0, -1)]);
assert(Math.abs(hit.z + 7.79) < 0.0001);
const ground = (x, z) => 0.18 * x + Math.sin(z * 0.73),
  player = V(0, 1, 9);
const agent = hunter(world, {
  ground,
  random: createRng(72).float,
  home: V(0, 0, 0),
});
let contact = 0;
for (let i = 0; i < 230; i++) {
  const status = agent.update(i / 60, 1 / 60, player, true);
  assert(status.chase);
  for (const l of agent.legs)
    if (l.progress === 1) {
      assert(Math.abs(l.foot.y - ground(l.foot.x, l.foot.z) - 0.031) < 1e-6);
      contact++;
    }
}
assert(contact > 600);
assert(agent.position.distanceTo(player) < 2.34);
agent.repel();
assert(!agent.update(4, 1 / 60, player, true).chase);
console.log(
  "Wall anchor, pursuit, planted foot samples:",
  contact,
  "and retreat passed",
);
// Exercise the rendered chain, including the reach and release transitions.
const rig = hunter(new T.Scene(), {
  ground: () => 0,
  home: V(0, 0, 0),
  random: createRng(12).float,
});
let clearance = Infinity;
for (const mode of [2, 3, 5])
  for (const width of [0.44, 0.91, 1.6]) {
    rig.reset();
    const target = V(2, 0.73, 1);
    for (let i = 0; i < 150; i++) {
      rig.update(
        i / 60,
        1 / 60,
        target,
        true,
        target,
        false,
        i >= 35 && i < 110,
        { mode, width, height: 0.73, length: width * 1.8, age: (i - 35) / 60 },
      );
      for (const a of rig.legs)
        for (const b of rig.legs) {
          if (a.side !== b.side || a.j + 1 !== b.j) continue;
          for (let k = 2; k < 7; k++) {
            const d = a.joints[k + 1].clone().sub(a.joints[k]),
              len = d.length();
            const ray = new T.Ray(a.joints[k], d.normalize());
            for (let j = 2; j < 7; j++) {
              const point = V();
              const sq = ray.distanceSqToSegment(
                b.joints[j],
                b.joints[j + 1],
                point,
              );
              if (point.distanceTo(a.joints[k]) <= len)
                if (Math.sqrt(sq) < clearance) {
                  clearance = Math.sqrt(sq);
                }
            }
          }
        }
    }
  }
console.log("Minimum adjacent leg centreline clearance", clearance);
assert(clearance > 0.35);
