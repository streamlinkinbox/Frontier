import { yard, V } from "./flux.js";
import assert from "node:assert/strict";
for (const theme of ["", "mine", "candy"]) {
  const s = await yard(74, theme);
  if (!theme) {
    const t = s.towers[0];
    for (const [i, l] of [t.legs[1], t.legs[3]].entries()) {
      const b = s.cars[i].B;
      b.setTranslation(V(l.base.x, 1, l.base.z + 4), true);
      b.setLinvel(V(0, 0, -23), true);
    }
    for (let j = 0; j < 240; j++) s.step();
    console.log(t.down, t.rooms[0].p);
    assert(t.down && t.rooms[0].p.y < 8);
  } else {
    for (let j = 0; j < 6600; j++) {
      s.step();
      if (!s.pit) continue;
      const bay = s.pit.bays[0];
      if (j === 89) {
        for (const [index, sign] of [
          [0, -1],
          [9, 1],
        ]) {
          const o = s.pit.haul[index];
          assert(o.B.linvel().z * sign > 8);
          assert(V(1, 0, 0).applyQuaternion(o.B.rotation()).z * sign > 0.95);
        }
        for (const b of s.pit.bays)
          assert(
            V(1, 0, 0).applyQuaternion(b.train[0].B.rotation()).x * b.dir >
              0.95,
          );
        assert(bay.pieces.some((p) => p.B.isDynamic()));
        assert(bay.pieces.some((p) => p.B.isFixed()));
      }
      if (j === 150) assert(bay.train[2].p.z - bay.train[0].p.z > 5);
      if (j === 400) assert(bay.impact > bay.blast);
    }
    console.log(
      theme,
      s.cars.map((o) => o.finish || o.p.z),
    );
    assert(s.cars.some((o) => o.finish));
  }
  if (s.pit) {
    assert(s.pit.bays[0].train.every((o) => o.crossed));
    const walls = s.fixed.filter((w) => ["seam", "pier"].includes(w.kind));
    for (const path of [...s.pit.paths, s.pit.main])
      path.forEach((p, i) => {
        const q = path[(i + 1) % path.length];
        assert(Math.hypot(q.x - p.x, q.z - p.z) < 1.1, "disconnected rail");
        for (const w of walls)
          assert(
            Math.abs(p.x - w.x) > w.w / 2 + 2 ||
              Math.abs(p.z - w.z) > w.d / 2 + 2,
            "rail corridor intersects rock",
          );
      });
    assert(s.pit.bays.some((b) => b.splitAt));
    assert(s.pit.bays.some((b) => b.blast && b.pieces[0].p.y < 8));
  } else assert(s.drops.some((o) => o.B.isDynamic()));
  s.world.free();
}
