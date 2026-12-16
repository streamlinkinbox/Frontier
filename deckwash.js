// One metre cells, in ship coordinates. Edge discharges carry depth per tick.
export function wash(boxes) {
  const nx = 53,
    nz = 281,
    field = () => new Float32Array(nx * nz),
    depth = field(),
    dx = field(),
    dz = field(),
    change = field(),
    foam = field(),
    solid = field(),
    wall = field(),
    jets = [];
  const index = (x, z) => Math.round(x + 26) + nx * Math.round(z + 140);
  for (const b of boxes)
    if (b.type !== "deck" && b.type !== "rail") {
      for (let z = Math.ceil(b.z - b.d / 2); z <= b.z + b.d / 2; z++)
        for (let x = Math.ceil(b.x - b.w / 2); x <= b.x + b.w / 2; x++)
          if (Math.abs(x) <= 26 && Math.abs(z) <= 140)
            solid[index(x, z)] = Math.max(solid[index(x, z)], b.y + b.h / 2);
    }
  function flux(a, b, f, slope, dt) {
    if (wall[a] || wall[b]) {
      f[a] = 0;
      return;
    }
    const head = depth[a] - depth[b] - slope;
    const flow = (f[a] = Math.max(
      -depth[b] * 0.24,
      Math.min(depth[a] * 0.24, f[a] * 0.975 + dt * dt * 9.81 * head),
    ));
    change[a] -= flow;
    change[b] += flow;
    if (Math.abs(flow) > 0.012) {
      const dest = flow > 0 ? b : a;
      foam[dest] = Math.min(
        1,
        foam[dest] + Math.abs(flow) * (0.5 + Math.abs(head) * 5),
      );
    }
  }
  function step(dt, roll, pitch, crest, cargo = []) {
    change.fill(0);
    wall.set(solid);
    jets.length = 0;
    for (const o of cargo) {
      if (!o.leaves || !o.p || o.p.y > 2 || o.p.y < 0) continue;
      const { x, z } = o.p;
      for (let k = -2; k <= 2; k++)
        for (let l = -1; l <= 1; l++)
          if (Math.abs(x + k) < 26 && Math.abs(z + l) < 140)
            wall[index(x + k, z + l)] = 1;
    }
    for (let z = -139; z < 140; z++)
      for (const side of [-1, 1]) {
        const edge = index(side * 26, z),
          runup = crest(side * 26, z);
        depth[edge] *= 1 - dt * 2;
        if (runup <= 0) continue;
        // Water that clears a rail or low stack lands on the inboard side.
        const height = solid[edge - side * 3],
          power = Math.min(4, runup - height * 0.54);
        if (power <= 0) continue;
        const a = edge - side * (6 + Math.floor(power));
        if (wall[a]) continue;
        depth[a] += dt * power * 0.9;
        foam[a] = 1;
        if (power > 0.35) jets.push({ side, z, height, power });
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * nx + i;
        if (i + 1 < nx) flux(a, a + 1, dx, roll, dt);
        if (j + 1 < nz) flux(a, a + nx, dz, -pitch, dt);
      }
    for (let i = 0; i < depth.length; i++) {
      depth[i] = Math.max(
        0,
        Math.min(1.12, (depth[i] + change[i]) * (1 - dt * 0.14) - dt * 0.003),
      );
      foam[i] = Math.min(1, foam[i] * 0.954 + Math.abs(change[i]) * 2);
    }
  }
  function sample(x, z) {
    return Math.abs(x) > 26 || Math.abs(z) > 140 ? 0 : depth[index(x, z)];
  }
  return { nx, nz, depth, foam, dx, dz, jets, index, step, sample };
}
