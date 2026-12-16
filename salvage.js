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
    if (kind === "arcade") {
      for (const a of [-1, 1])
        obstacle(x + a * (w / 2 - 0.35), 2.6, z, 0.7, 5.2, d, "salvage");
      obstacle(x, 6, z, w, 2, d, "cap");
    } else obstacle(x, 3, z, w, 6, d, "salvage");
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
  // Backlot workshops cluster off the main crossings; leave space between blocks.
  for (let i = 0; i < 1600; i++) {
    const z = 48 - r() * 968,
      x = (r() - 0.5) * 638;
    if (
      Math.abs(x - route(z)) < 66 ||
      sites.some(
        (b) =>
          Math.abs(b.x - x) < b.w / 2 + 8 && Math.abs(b.z - z) < b.d / 2 + 6,
      )
    )
      continue;
    add("shop", x, z, 10, 8);
  }
  return { route, sites, streets };
}
