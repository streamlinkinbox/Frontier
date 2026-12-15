import { route } from "./circuit.js";
import assert from "node:assert/strict";
let min = 1e3;
for (let s = 1; s <= 200; s++) {
  const path = route(s);
  for (const { x, z } of path.getSpacedPoints(750)) {
    const gap = Math.min(
      165 - Math.abs(z),
      Math.hypot(Math.max(0, 17.2 - x), Math.max(0, 8 - z, z - 42)),
      Math.hypot(
        Math.max(0, Math.abs(x) - 5.62),
        Math.max(0, 60 - Math.abs(z), Math.abs(z) - 110),
      ),
    );
    min = Math.min(gap, min);
    assert(gap > 5.4, `${s} ${x} ${z} ${gap}`);
  }
}
console.log("200 courses, minimum clearance", min);
