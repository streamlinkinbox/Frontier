import assert from "node:assert/strict";
import { district } from "./salvage.js";
import { shacks } from "./shacks.js";
// Catch missing dimensions (e.g. a paint value passed as pipe depth).
function check(x, y, z, w, h, d, color) {
  assert.ok([x, y, z, w, h, d, color].every(Number.isFinite));
  assert.ok(Math.min(w, h, d) > 0 && Math.max(w, h, d) < 50);
}
const build = shacks({
  bar: check,
  tube: check,
  place: (_, ...args) => check(...args),
  distant: [],
});
for (const seed of [74, 102, 3358987535]) {
  const { sites } = district(seed, () => {});
  assert.ok(sites.some((b) => b.floors >= 8 && b.brick));
  assert.ok(
    new Set(sites.filter((b) => b.yaw).map((b) => b.yaw.toFixed(1))).size > 15,
  );
  for (const site of sites) {
    if (!site.ramp && ["heap", "ship", "air"].includes(site.kind))
      assert.ok(Math.abs(site.x) - site.w / 2 >= 248);
    if (!["hut", "shop", "arcade"].includes(site.kind)) continue;
    assert.ok(Math.abs(site.x) + (site.hx ?? site.w / 2) <= 227);
    const tiers = build(site);
    assert.ok(tiers.mast >= 7.4);
    assert.equal(tiers.length, site.floors ?? 1);
    assert.equal(tiers[0][1], site.kind === "arcade" ? 5 : 0);
  }
}
