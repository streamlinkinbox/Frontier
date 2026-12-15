import assert from "node:assert/strict";
import { span } from "./suspension.js";
for (const seed of [74, 102, 17]) {
  const s = span(seed);
  let tilt = 0;
  for (const a of s.sections) {
    const heights = a.layout.map((_, lane) =>
      s.route((a.start + a.end) / 2, lane),
    );
    assert(Math.min(...heights) < -7 && Math.max(...heights) > 7);
  }
  for (let i = 0; i < 6600; i++) {
    if (i === 1800 && seed === 17) s.gust();
    s.step();
    for (const n of s.nodes) tilt = Math.max(tilt, Math.abs(n.roll));
  }
  assert(
    tilt > 0.05 && s.broken > 0 && s.nodes.some((n) => n.free && n.y < -50),
  );
  assert(s.nodes.every((n) => Number.isFinite(n.x + n.y + n.roll)));
  console.log(
    seed,
    s.broken,
    s.cars.map((o) => o.finish || "out"),
  );
}
