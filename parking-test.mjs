import { steel } from "./steel-world.js";
import assert from "node:assert/strict";
const s = await steel(74),
  row = s.rows.find((r) => r.garage),
  c = s.cars[2];
c.row = row.i;
c.B.setTranslation({ x: 7.5, y: row.y + 0.9, z: row.z + 43 }, true);
for (let i = 0; i < 441; i++) {
  const gas = i < 145 ? 0.55 : -0.65;
  s.step({ i: 2, gas, turn: 0 });
  if (i === 200) assert(c.B.translation().y < row.y - 5);
  if (i === 440)
    assert(c.B.translation().y > row.y && c.B.translation().z > row.z + 38);
}
s.w.free();
