// Clip the parent polygon against the bisectors of impact-local fracture seeds.
// Both sides of every cut share an edge; no overlapping wedges or lost area.
export function shards(p, source, rand) {
  const x = source?.x ?? p.x,
    z = source?.z ?? p.z;
  const sites = p.poly.map(([a, b], i) => {
    const [c, d] = p.poly[(i + 1) % p.poly.length],
      t = 0.12 + rand() * 0.76,
      u = 0.45 + rand() * 0.46;
    return [
      p.x + u * (a + (c - a) * t - p.x),
      p.z + u * (b + (d - b) * t - p.z),
    ];
  });
  sites.push([p.x, p.z]);
  if (source)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        r = 0.8 + i * 0.76;
      sites.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    }
  const pieces = [];
  for (const site of sites) {
    let poly = p.poly;
    for (const other of sites) {
      if (site === other || !poly.length) continue;
      const dx = other[0] - site[0],
        dz = other[1] - site[1];
      const side = ([u, w]) =>
        (u - site[0] - dx * 0.5) * dx + (w - site[1] - dz * 0.5) * dz;
      const cut = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          da = side(a),
          db = side(b);
        if (da <= 0) cut.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          const t = da / (da - db);
          cut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      poly = cut;
    }
    if (poly.length >= 3) pieces.push(poly);
  }
  return pieces;
}
