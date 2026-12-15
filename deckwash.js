// Height and signed discharge across each 2 m cell edge, in the moving deck frame.
export function wash(boxes) {
  const nx = 27,
    nz = 141,
    field = () => new Float32Array(nx * nz),
    depth = field(),
    dx = field(),
    dz = field(),
    change = field(),
    wall = field();
  for (const b of boxes)
    if (b.type !== "deck" && b.type !== "rail")
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++)
          if (
            Math.abs(i * 2 - 26 - b.x) <= b.w / 2 &&
            Math.abs(j * 2 - 140 - b.z) <= b.d / 2
          )
            wall[j * nx + i] = 1;
  function flux(a, b, f, slope, dt) {
    if (wall[a] || wall[b]) return;
    const head = depth[a] - depth[b] - 2 * slope;
    const flow = (f[a] = Math.max(
      -depth[b] * 0.24,
      Math.min(depth[a] * 0.24, f[a] * 0.966 + dt * 2.45 * head),
    ));
    change[a] -= flow;
    change[b] += flow;
  }
  function step(dt, roll, pitch, crest) {
    change.fill(0);
    for (let j = 0; j < nz; j++)
      for (const i of [0, nx - 1]) {
        const a = j * nx + i;
        if (wall[a]) continue;
        // Breaking crests throw spray higher than the undisturbed wave surface.
        const runup = crest(i * 2 - 26, j * 2 - 140);
        depth[a] += dt * (Math.max(0, runup) * 0.63 - depth[a] * 1.5);
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * nx + i;
        if (i + 1 < nx) flux(a, a + 1, dx, roll, dt);
        if (j + 1 < nz) flux(a, a + nx, dz, -pitch, dt);
      }
    for (let i = 0; i < depth.length; i++)
      depth[i] = Math.max(
        0,
        Math.min(0.48, (depth[i] + change[i]) * (1 - dt * 0.17) - dt * 0.001),
      );
  }
  function sample(x, z) {
    return (
      depth[Math.round((x + 26) / 2) + nx * Math.round((z + 140) / 2)] || 0
    );
  }
  return { nx, nz, depth, step, sample };
}
