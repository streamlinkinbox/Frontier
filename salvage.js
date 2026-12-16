import { createRng } from "./rock2/SpatialNoise3D.js";
// Each cross street has a market arch, parallel alleys and a wide bypass.
export function district(seed, obstacle) {
  const r = createRng(seed ^ 37109).float,
    sites = [],
    streets = [0];
  for (let j = 1; j <= 10; j++)
    streets.push(
      (seed % 2 ? -1 : 1) *
        Math.sin(j * (0.96 + 0.014 * (seed % 37)) + r() * 0.65) *
        (43 + 22 * r()),
    );
  streets.push(0);
  function route(z) {
    const u = Math.min(10.999, Math.max(0, -z / 85)),
      i = Math.floor(u);
    return streets[i] + (streets[i + 1] - streets[i]) * (u - i);
  }
  function add(kind, x, z, w, d) {
    const height = 5 + Math.floor(r() * 4) * 3.4;
    sites.push({ kind, x, z, w, d, height, style: Math.floor(r() * 7) });
    if (kind === "air" && sites.at(-1).style % 2) {
      sites.at(-1).ramp = true;
      return;
    }
    if (kind === "arcade" && Math.abs(x) + w / 2 > 227) {
      sites.pop();
      return;
    }
    if (kind === "arcade") {
      for (const a of [-1, 1])
        obstacle(x + a * (w / 2 - 0.35), 2.6, z, 0.7, 5.2, d, "salvage");
      obstacle(x, 6, z, w, 2, d, "cap");
    }
  }
  for (let i = 0; i <= 20; i++) {
    const z = -i * 42.5,
      centre = route(z);
    if (i % 2 === 0 && i) add("arcade", centre, z, 22, 10);
    for (const side of [-1, 1]) {
      let edge = centre + side * (i % 2 ? 23 : 19);
      for (let j = 0; j < 8; j++) {
        const chance = r(),
          kind =
            j === 0 && i % 2 === 0 && side === (i % 4 ? 1 : -1)
              ? "ship"
              : chance < 0.19
                ? "air"
                : chance < 0.29 && j > 1
                  ? "ship"
                  : chance < 0.45
                    ? "heap"
                    : chance < 0.6
                      ? "arcade"
                      : "hut";
        const w = kind === "ship" ? 68 : kind === "air" ? 36 : 12 + r() * 10;
        const x = edge + (side * w) / 2;
        if (Math.abs(x) > 318) break;
        const Z = z + (r() - 0.5) * (j ? 17 : 5);
        if (j || i % 2 === 0)
          add(
            kind,
            x,
            Z,
            w,
            kind === "air" ? 9 : kind === "ship" ? 17 : 10 + r() * 6,
          );
        edge += side * (w + 6 + r() * 11);
      }
    }
  }
  // Grow alleys from scattered lots, not the cross-street sampling rows. Keep
  // the aircraft and crane corridor fixed. Each outlying family adds neighbours.
  const layout = createRng(seed ^ 0x57ec19).float;
  const homes = sites.filter((b) => b.kind === "hut");
  // Reserve both outer strips for breakers' yards. Pack large hulls first;
  // ramps are race terrain, not scrap, so their approach lanes stay put.
  const scrap = sites
    .filter((b) => !b.ramp && ["heap", "ship", "air"].includes(b.kind))
    .sort((a, b) => b.w - a.w);
  const fixed = sites.filter((b) => b.ramp || b.kind === "arcade");
  sites.length = 0;
  sites.push(...fixed);
  const outer = createRng(seed ^ 0x43aa7).float;
  for (const b of scrap) {
    for (let i = 0; i < 400; i++) {
      const side = i < 100 ? Math.sign(b.x) : outer() < 0.5 ? -1 : 1;
      const x = side * (248 + b.w / 2 + outer() * (110 - b.w)),
        z = 40 - outer() * 941;
      if (
        sites.some(
          (o) =>
            Math.abs(o.x - x) < (o.w + b.w) / 2 + (o.ramp ? 10 : 3) &&
            Math.abs(o.z - z) < (o.d + b.d) / 2 + 5,
        )
      )
        continue;
      Object.assign(b, { x, z });
      sites.push(b);
      obstacle(x, 3, z, b.w, 6, b.d, "salvage");
      break;
    }
  }
  const clusters = [];
  function settle(b, x, z) {
    const yaw = (layout() - 0.5) * 1.57 + (layout() < 0.22 ? Math.PI / 2 : 0);
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw));
    const hx = (c * b.w + s * b.d) / 2,
      hz = (s * b.w + c * b.d) / 2;
    if (
      Math.abs(x) + hx > 227 ||
      z + hz > 52 ||
      z - hz < -917 ||
      Math.abs(x - route(z)) < hx + 32
    )
      return false;
    if (
      sites.some(
        (o) =>
          Math.abs(o.x - x) < (o.hx ?? o.w / 2) + hx + (o.ramp ? 8 : 1.6) &&
          Math.abs(o.z - z) < (o.hz ?? o.d / 2) + hz + 2,
      )
    )
      return false;
    const tower = b.kind === "hut" && layout() < 0.36;
    const floors = tower
      ? 5 + Math.floor(layout() * 5)
      : b.kind === "hut"
        ? 2 + Math.floor(layout() * 3)
        : 1 + Math.floor(layout() ** 2 * 3);
    const brick = tower || layout() < 0.33;
    Object.assign(b, { x, z, yaw, hx, hz, floors, brick });
    sites.push(b);
    clusters.push(b);
    obstacle(x, 3, z, b.w, 6, b.d, "salvage", yaw);
    return true;
  }
  for (const b of homes) {
    for (let k = 0; k < 60; k++) {
      const x = k < 15 ? b.x + (layout() - 0.5) * 72 : (layout() - 0.5) * 625;
      if (settle(b, x, b.z + (layout() - 0.5) * (k < 15 ? 59 : 164))) break;
    }
  }
  for (let k = 0; k < 1850; k++) {
    const root = clusters[Math.floor(layout() * clusters.length)],
      a = layout() * Math.PI * 2,
      reach = 16 + layout() * 19;
    const near = root && layout() < 0.65;
    settle(
      {
        kind: "shop",
        w: 8 + layout() * 5,
        d: 7 + layout() * 4,
        height: 5,
        style: Math.floor(layout() * 7),
      },
      near ? root.x + Math.sin(a) * reach : (layout() - 0.5) * 640,
      near ? root.z + Math.cos(a) * reach : 46 - layout() * 950,
    );
  }
  return { route, sites, streets };
}
