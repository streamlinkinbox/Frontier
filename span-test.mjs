import assert from "node:assert/strict";
import { span } from "./suspension.js";
for (const seed of [74, 102, 17]) {
  const s = span(seed);
  let tilt = 0;
  for (const a of s.sections) {
    for (const lane of [2, 3]) {
      assert.equal(s.route(a.start, lane), -s.route(a.end, lane));
      for (let i = a.start; i < a.end; i++)
        assert(Math.abs(s.route(i, lane) - s.route(i + 1, lane)) < 0.11);
    }
    const heights = a.layout.map((_, lane) =>
      s.route((a.start + a.end) / 2, lane),
    );
    assert(Math.min(...heights) < -4 && Math.max(...heights) > 4);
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
// A single suspender failure retains a load path. Losing both must sever it.
{
  const s = span(74),
    n = s.nodes[65];
  n.cables[0].cut = true;
  for (let k = 0; k < 30; k++) s.step();
  assert(!n.free);
  n.cables[1].cut = true;
  for (let k = 0; k < 600; k++) s.step();
  assert(n.free && n.y === -79);
  const pose = [n.x, n.y, n.roll];
  s.gust();
  for (let k = 0; k < 120; k++) s.step();
  assert.deepEqual([n.x, n.y, n.roll], pose);
}
{
  const s = span(74),
    node = s.nodes[65];
  node.damage = 0.72;
  node.cables[0].cut = true;
  assert(s.fracture(1040, -15));
  assert(!s.fracture(1040, 15));
  assert(!s.fracture(1040, -9));
  for (let i = 0; i < 600; i++) s.step();
  assert(s.works.some((b) => b.hit));
}
{
  const s = span(74),
    roller = s.works.find((b) => b.kind === "roller"),
    start = roller.s;
  const lamp = s.lamps.find((l) => !l.x);
  assert(lamp);
  lamp.broken = true;
  for (let i = 0; i < 120; i++) s.step();
  assert(roller.s > start + 5);
  assert(lamp.tip > 1.5);
  assert(
    s.lamps
      .filter((l) => !l.x)
      .every((l) => !s.sections.some((a) => l.s >= a.start && l.s <= a.end)),
  );
}
