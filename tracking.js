import * as T from "three";

export const dishBase = new T.Vector3(-2220, -400, 158);
// Dimensions below use the reference's image-height units, measured up from the feet.
export function tracking({ pad, beam, box, pipe, put, batches }) {
  const scale = 0.18,
    up = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z).multiplyScalar(scale).add(dishBase);
  const silver = 0xb2b1aa,
    iron = 0x5b6064,
    bright = 0xd7d5cc,
    shade = 0x35383b,
    bolt = 0x85817a;
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 48);
  batches.set(cyl, []);
  const plate = (x, y, z, w, h, d, c) =>
    box(...V(x, y, z).toArray(), w * scale, h * scale, d * scale, c);
  const bar = (a, b, w, c = silver) =>
    beam(...a.toArray(), ...b.toArray(), w * scale, c, pipe);
  const post = (x, y, z, r, h, c) =>
    put(
      cyl,
      ...V(x, y, z).toArray(),
      2 * r * scale,
      h * scale,
      2 * r * scale,
      c,
      up,
    );
  const signs = [-1, 1];
  const leg = (i, j, y) => V(i * (94 - 0.046 * y), y, j * (88 - 0.044 * y));
  const tiers = [0, 76, 151, 226, 301, 378, 422, 466];
  plate(0, -4, 0, 233, 6, 219, 0x8f9089);
  for (const i of signs)
    for (const j of signs) {
      const foot = leg(i, j, 0);
      plate(i * 94, 2, j * 88, 24, 6, 24, iron);
      bar(foot, leg(i, j, 470), 5.7, silver);
      for (const h of tiers) {
        const p = leg(i, j, h);
        bar(p, leg(i, j, h + 4), 8, bolt);
        bar(p, leg(-i, j, h), 1.85, iron);
        bar(p, leg(i, -j, h), 1.85, iron);
      }
      for (let h = 8; h < 466; h += 76) {
        const pos = leg(i, j, h);
        for (const s of signs)
          bar(
            pos.clone().add(new T.Vector3(0.51 * s, 0, 0)),
            pos.clone().add(new T.Vector3(0.51 * s, 1.5, 0)),
            1.75,
            bright,
          );
      }
    }
  // Full bay X braces, intersection gussets and short tension sleeves.
  for (const s of signs)
    for (const side of [false, true]) {
      const corner = (a, h) => (side ? leg(s, a, h) : leg(a, s, h));
      for (const [lo, hi] of [
        [0, 151],
        [151, 301],
        [301, 378],
        [378, 466],
      ]) {
        for (const i of signs) {
          const a = corner(i, lo),
            b = corner(-i, hi);
          bar(a, b, 2.15, i === 1 ? bright : iron);
          for (const t of [0.08, 0.82])
            bar(a.clone().lerp(b, t), a.clone().lerp(b, t + 0.09), 3.25, bolt);
        }
        const m = corner(1, lo).lerp(corner(-1, hi), 0.5);
        bar(
          m.clone().add(new T.Vector3(0, -0.73, 0)),
          m.clone().add(new T.Vector3(0, 0.73, 0)),
          10,
          silver,
        );
      }
    }
  // Galvanised grating with perimeter channels, open ladder hatch and kick plates.
  for (const h of [378, 466]) {
    for (let k = -75; k <= 75; k += 3) {
      const cut = k > 5 && k < 36;
      plate(k, h, cut ? -17 : 0, 1.65, 2, cut ? 116 : 150, iron);
    }
    for (let k = -72; k <= 72; k += 12) plate(0, h - 3, k, 151, 4, 2, iron);
    for (const s of signs) {
      plate(0, h, s * 75, 156, 9, 3, silver);
      plate(s * 76, h, 0, 3, 9, 150, silver);
      for (const t of [-59, -24, 24, 59]) plate(t, h - 5, 0, 3, 8, 147, iron);
      if (h === 466) {
        for (const t of [-75, -37, 0, 37, 75]) {
          bar(V(t, h, s * 75), V(t, h + 48, s * 75), 1.5);
          bar(V(s * 75, h, t), V(s * 75, h + 48, t), 1.5);
        }
        for (const y of [h + 22, h + 48]) {
          bar(V(s * 75, y, -75), V(s * 75, y, 75), 1.6);
          bar(V(-75, y, s * 75), V(75, y, s * 75), 1.6);
        }
      }
    }
  }

  // Safety cage opens towards the ladder. Secondary climbing rungs follow one corner.
  for (const x of [10, 30]) bar(V(x, 0, 43), V(x, 471, 43), 2, iron);
  for (let h = 5; h < 466; h += 12) {
    bar(V(10, h, 43), V(30, h, 43), 1.4, silver);
    bar(leg(-1, 1, h), leg(-1, 1, h).add(new T.Vector3(3.2, 0, 0)), 1.4, iron);
  }
  const cage = (k, h) =>
    V(
      20 + 16 * Math.cos((k * Math.PI) / 12),
      h,
      43 + 23 * Math.sin((k * Math.PI) / 12),
    );
  for (let h = 47; h < 469; h += 48)
    for (let k = 0; k < 12; k++) bar(cage(k, h), cage(k + 1, h), 1.28, iron);
  for (let k = 0; k <= 12; k += 3) bar(cage(k, 47), cage(k, 466), 1.15, silver);
  // Drive enclosure with vent bank, fasteners, cable drop and layered turntable.
  plate(0, 495, 0, 82, 54, 65, silver);
  plate(0, 524, 0, 87, 5, 69, iron);
  for (const s of signs) {
    plate(s * 42, 496, 0, 3, 46, 57, shade);
    for (let k = 0; k < 11; k++)
      plate(s * 44, 476 + 4 * k, 0, 4, 1.7, 57, bolt);
    plate(s * 20, 495, 34, 38, 48, 2, bright);
    plate(s * 5, 495, 36, 1.5, 9, 2, iron);
  }
  for (const [y, r, h, c] of [
    [528, 39, 6, bright],
    [534, 35, 7, iron],
    [540, 41, 5, silver],
    [545, 30, 6, shade],
    [550, 36, 5, bright],
  ])
    post(0, y, 0, r, h, c);
  for (let j = 0; j < 20; j++)
    post(
      36 * Math.cos((j * Math.PI) / 10),
      544,
      36 * Math.sin((j * Math.PI) / 10),
      1.4,
      4,
      iron,
    );
  const lead = new T.CatmullRomCurve3([
    V(33, 520, 22),
    V(38, 497, 41),
    V(47, 470, 22),
    V(31, 431, 28),
    V(31, 384, 22),
  ]).getPoints(28);
  for (let i = 1; i < lead.length; i++) bar(lead[i - 1], lead[i], 1.65, shade);
  // Individually seamed reflector skins. The rolled lower edge sweeps back toward each end.
  function sheet(t, f, back = 0) {
    const q = t * t;
    return V(
      t * 212,
      562 + 53 * q + f * (59 - 13 * q),
      31 - 45 * q - 13 * f + 8 * f * f - back,
    );
  }
  for (let j = 0; j < 8; j++) {
    const positions = [],
      idx = [];
    for (let i = 0; i <= 8; i++)
      for (let k = 0; k <= 8; k++) {
        const t = -1 + (j + 0.003 + (0.994 * i) / 8) * 0.25,
          f = k / 8;
        const a = sheet(t, f);
        if (Math.abs(t) > 0.9375)
          a.y -= scale * 10 * (Math.abs(t) - 0.9375) * 16 * (2 * f - 1);
        positions.push(...a.toArray());
        const n = i * 9 + k;
        if (i && k) idx.push(n - 10, n - 1, n, n - 10, n, n - 9);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const skin = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: [0xf7f5ed, 0xeaeae5, 0xf3f1e9][j % 3],
        roughness: 0.57,
        side: T.DoubleSide,
      }),
    );
    pad.add(skin);
  }
  for (let i = 0; i < 32; i++) {
    const t = i / 16 - 1,
      T = t + 1 / 16;
    bar(sheet(t, 0), sheet(T, 0), 2.6, iron);
    bar(sheet(t, 0, 28), sheet(T, 0, 28), 3, silver);
    bar(sheet(t, 0, i % 2 ? 28 : 0), sheet(T, 0, i % 2 ? 0 : 28), 1.7, iron);
    if (i % 4 === 0) {
      bar(sheet(t, 0, 28), sheet(t, 0.94, 2), 2.7);
      bar(sheet(t, 0), sheet(t, 0.92), 1, bright);
    }
  }
  for (const s of signs) {
    for (const f of [0, 26]) {
      bar(V(s * 19, 549, 0), sheet(s * 0.96, 0, f), 5, silver);
      bar(V(s * 16, 548, 0), sheet(s * 0.51, 0, f), 3, iron);
    }
    bar(sheet(s, 0.17), sheet(s, 0.83), 3, silver);
    bar(sheet(s, 0.82), sheet(s, 0, 28), 2, iron);
    for (let i = 1; i < 8; i++) {
      const a = i / 8;
      bar(
        sheet(s * a, 0, 25),
        V(s * (19 + 184 * a), 549 + 63 * a, -49 * a),
        1.9,
        iron,
      );
    }
  }

  // Triangular feed boom, braced along its underside.
  const boom = (s, t) => V(s * (22 - 15 * t), 549 + 14 * t, 15 + 130 * t);
  for (const s of signs)
    for (let j = 0; j < 8; j++) {
      const t = j / 8,
        u = t + 0.125;
      bar(boom(s, t), boom(s, u), 2.5, silver);
      bar(boom(s, t), boom(-s, u), 1.6, iron);
      bar(boom(s, t), V(0, 539 + 14 * u, 15 + 130 * u), 1.5, iron);
    }
  bar(V(0, 539, 15), V(0, 553, 145), 2.8, silver);
  plate(0, 570, 145, 21, 19, 16, bright);
  plate(0, 559, 145, 24, 3, 19, iron);
}
