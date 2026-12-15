// Short cloudbursts: route runoff from ridges to local sinks, carrying sediment.
export function runoff(h, size, step, storms = 3) {
  const water = new Float32Array(h.length),
    load = water.slice(),
    delta = water.slice(),
    order = new Uint32Array(h.length),
    ends = new Uint32Array(4096);
  const bucket = (y) => Math.max(0, Math.min(4095, Math.floor((y + 64) * 16)));
  const offsets = [
    1,
    -1,
    size,
    -size,
    size + 1,
    size - 1,
    -size + 1,
    -size - 1,
  ];
  let eroded = 0,
    deposited = 0;
  for (let storm = 0; storm < storms; storm++) {
    ends.fill(0);
    water.fill(0.72);
    load.fill(0);
    delta.fill(0);
    for (const y of h) ends[bucket(y)]++;
    for (let i = 1; i < ends.length; i++) ends[i] += ends[i - 1];
    for (let i = 0; i < h.length; i++) order[--ends[bucket(h[i])]] = i;
    for (let j = order.length - 1; j >= 0; j--) {
      const i = order[j];
      let target = i,
        slope = 0;
      if (i >= size && i < h.length - size && i % size && i % size !== size - 1)
        for (let k = 0; k < 8; k++) {
          const v = i + offsets[k],
            s = (h[i] - h[v]) / (step * (k < 4 ? 1 : Math.SQRT2));
          if (s > slope && bucket(h[i]) > bucket(h[v])) {
            target = v;
            slope = s;
          }
        }
      const capacity = 0.39 * Math.sqrt(water[i]) * slope;
      const cut =
        target === i
          ? -load[i]
          : Math.max(-0.43, Math.min(0.38, 0.43 * (capacity - load[i])));
      // Spread terminal deposits into a fan rather than a single spike at a sink.
      if (target === i && load[i] > 0.48) {
        const radius = Math.ceil(Math.sqrt(load[i])),
          x = i % size,
          z = Math.floor(i / size);
        const x0 = Math.max(0, x - radius),
          x1 = Math.min(size - 1, x + radius),
          z0 = Math.max(0, z - radius),
          z1 = Math.min(size - 1, z + radius);
        const share = load[i] / ((x1 - x0 + 1) * (z1 - z0 + 1));
        for (let row = z0; row <= z1; row++)
          for (let col = x0; col <= x1; col++) delta[row * size + col] += share;
      } else delta[i] -= cut;
      eroded += Math.max(0, cut);
      deposited += Math.max(0, -cut);
      if (target !== i) {
        water[target] += 0.91 * water[i];
        load[target] += load[i] + cut;
      }
    }
    for (let i = 0; i < h.length; i++) h[i] += delta[i];
  }
  return { eroded, deposited };
}
