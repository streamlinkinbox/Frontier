import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function approach({
  box,
  beam,
  drum,
  put,
  round,
  pad,
  batches,
  cabinet,
  ladder,
}) {
  const zinc = 0x9fa8a9,
    steel = 0x434f57,
    trim = 0xc8ccc6,
    glass = 0x203749,
    gold = 0xe3a334;
  // Two workshop halls per apron. Recessed vehicle bays, folded roof, clerestory and extraction plant.
  for (const sign of [-1, 1])
    for (let j = 0; j < 2; j++) {
      const x = sign * (374 + j * 172),
        z = 318 + j * 21,
        H = j ? 63 : 79,
        y = -378 + H;
      box(x, -377, z + 26, 163, 2, 209, 0x878581);
      box(x, y - H / 2, z - 9, 145, H, 101, 0xbbbab0);
      for (let k = -3; k <= 3; k += 2) {
        const X = x + 23 * k;
        box(X, y - H / 2, z + 55, 3, H, 28, steel);
        for (const a of [-1, 1])
          box(X + a * 1.7, y - H / 2, z + 69, 1, H, 1, zinc);
      }
      for (let k = -1; k <= 1; k++) {
        const X = x + k * 46;
        box(X, -353, z + 46, 43, 47, 1, 0x161d22);
        const lift = (j + k + sign + 3) % 3 === 0 ? 19 : 0;
        for (let i = lift; i < 46; i += 2)
          box(X, -375 + i, z + 49, 41, 1.8, 2, j ? 0x627987 : 0x818b8f);
        for (let i = -2; i <= 2; i++)
          box(X + i * 7.5, -346 + lift * 0.4, z + 50.2, 6, 4, 0.7, glass);
        for (const s of [-1, 1]) {
          box(X + s * 21, -353, z + 56, 2, 47, 20, zinc);
          drum(X + s * 19, -371, z + 74, 1, 10, gold);
          box(X + s * 19, -375.8, z + 99, 0.8, 0.25, 44, gold);
          beam(X + s * 19, -340, z + 67, X + s * 19, -331, z + 78, 1, steel);
        }
        box(X, -329, z + 69, 46, 2, 20, steel);
        box(X, -330, z + 75, 15, 0.8, 2, 0xffe7b4);
      }
      box(x, y - (H - 48) / 2, z + 63, 145, H - 48, 10, trim);
      for (let i = -8; i <= 8; i++)
        box(x + i * 8, y - 7, z + 68.2, 7.4, 8, 1, glass);
      for (const s of [-1, 1]) {
        const X = x + s * 72;
        for (let i = -14; i <= 14; i++)
          box(X, y - H / 2, z + i * 4, 2, H, 1.1, zinc);
        for (let i = -5; i <= 5; i++)
          box(X + s * 1.1, y - 10, z + i * 10, 1, 11, 9, glass);
        for (let i = 0; i < 38; i++) {
          const t = i * 2;
          box(x + s * t, y + 12 - t * 0.16, z + 3, 2.1, 2, 137, steel);
          box(x + s * t, y + 6 - t * 0.16, z + 67, 2.1, 12 - t * 0.15, 2, trim);
        }
        for (let i = -6; i <= 6; i++)
          beam(x, y + 13, z + i * 10, x + s * 75, y + 1, z + i * 10, 1.3, zinc);
        drum(X, y - H / 2, z + 70, 1, H, zinc);
      }
      for (let k = -1; k <= 1; k++) {
        const X = x + 34 * k;
        box(X, y + 13, z - 18, 23, 14, 32, zinc);
        drum(X, y + 21, z - 18, 9, 3, steel);
        for (let i = -3; i <= 3; i++)
          box(X + i * 2, y + 22.7, z - 18, 0.6, 0.5, 13, trim);
        for (let i = 0; i < 5; i++)
          box(X, y + 11 + i * 1.6, z - 1, 19, 0.85, 1, steel);
      }
      ladder(x + 75, -376, z + 52, H);
      cabinet(x - 67, -376, z + 78, 12, 18);
    }
  // A repeated cell laminate with mipmaps avoids thousands of tiny shimmering grid bars.
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#9daab4";
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = "#111e32";
      ctx.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      for (let a = 0; a < 8; a++)
        for (let b = 0; b < 8; b++) {
          ctx.fillStyle = ["#203e66", "#1c365c", "#284773"][
            (i * 3 + j + a * 2 + b) % 3
          ];
          ctx.fillRect(i * 128 + 4 + 15 * a, j * 128 + 4 + 15 * b, 14, 14);
        }
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  // One rigid solar collector on a common azimuth bearing and elevation axle.
  const frame = new T.Object3D(),
    collector = new T.Group(),
    cradle = new T.Group();
  cradle.position.set(535, -112, 2120);
  pad.add(cradle);
  cradle.add(collector);
  const steelwork = new T.MeshStandardMaterial({
    color: zinc,
    metalness: 0.35,
    roughness: 0.63,
  });
  const r = 253,
    tiles = [];
  for (let j = -12; j <= 12; j++)
    for (let i = -6; i <= 6; i++) {
      if (Math.hypot(Math.abs(i * 38) + 18.5, Math.abs(j * 19) + 9) > r)
        continue;
      tiles.push([i * 38, j * 19]);
    }
  const pv = new T.InstancedMesh(
    new T.BoxGeometry(37.7, 1.5, 18.7),
    new T.MeshStandardMaterial({ map, roughness: 0.47, metalness: 0.16 }),
    tiles.length,
  );
  tiles.forEach(([x, z], i) =>
    pv.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 3, z)),
  );
  collector.add(pv);
  const beams = [];
  function brace(a, b, w) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      axis = B.clone().sub(A);
    beams.push(
      new T.Matrix4().compose(
        A.lerp(B, 0.5),
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          axis.normalize(),
        ),
        new T.Vector3(w, new T.Vector3(...a).distanceTo(B), w),
      ),
    );
  }
  for (let j = -12; j <= 12; j++) {
    const z = j * 19,
      x = Math.sqrt(r * r - z * z);
    brace([-x, 1, z], [x, 1, z], 2.8);
  }
  for (let i = 0; i < 48; i++) {
    const at = (d, h, k = i) => [
      d * Math.cos((k * Math.PI) / 24),
      h,
      d * Math.sin((k * Math.PI) / 24),
    ];
    brace(at(r, 1), at(r, 1, i + 1), 4);
    brace(at(160, -14), at(160, -14, i + 1), 2);
    brace(at(13, -19), at(160, -14), 2.5);
    brace(at(160, -14), at(r, 1), 2.5);
    brace(at(160, -14), at(140, 1), 2);
  }
  const truss = new T.InstancedMesh(
    new T.BoxGeometry(),
    steelwork,
    beams.length,
  );
  beams.forEach((m, i) => truss.setMatrixAt(i, m));
  collector.add(truss);
  // Tilt about a horizontal shaft behind the face, so the support stays clear at noon.
  collector.children.forEach((o) => (o.position.y += 92));
  const hub = new T.Mesh(new T.CylinderGeometry(16, 16, 92, 32), steelwork);
  hub.position.y = 46;
  collector.add(hub);
  const axle = new T.Mesh(new T.CylinderGeometry(10, 10, 158, 32), steelwork);
  axle.rotation.z = Math.PI / 2;
  cradle.add(axle);
  for (const s of [-1, 1]) {
    const fork = new T.Mesh(new T.BoxGeometry(17, 110, 26), steelwork);
    fork.position.set(s * 62, -55, 0);
    cradle.add(fork);
  }
  drum(535, -394, 2120, 128, 14, steel);
  drum(535, -306, 2120, 47, 164, trim);
  drum(535, -222, 2120, 82, 14, steel);
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    beam(
      535 + 115 * Math.cos(t),
      -387,
      2120 + 115 * Math.sin(t),
      535 + 46 * Math.cos(t),
      -258,
      2120 + 46 * Math.sin(t),
      7,
      zinc,
    );
  }
  cabinet(535, -400, 2260, 32, 23);
  pad.userData.track = (direction) => {
    const n = direction.clone().normalize();
    cradle.rotation.y = Math.atan2(n.x, n.z);
    collector.rotation.x = Math.acos(n.y);
  };
  // Tapered towers and a twisted, swept airfoil loft for each rotor.
  const tower = new T.CylinderGeometry(8, 17, 485, 32);
  batches.set(tower, []);
  const v = [],
    idx = [];
  for (const [i, [y, x, w, d, twist]] of [
    [6, 0, 6, 6, 0],
    [23, 0, 7, 6, 0.6],
    [49, -4, 14, 4, 0.48],
    [90, -2, 11, 3, 0.3],
    [151, 3, 6, 2, 0.12],
    [206, 10, 2.8, 1, 0.04],
    [218, 14, 0.3, 0.3, 0],
  ].entries()) {
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8,
        u = w * Math.cos(a),
        q = d * Math.sin(a);
      v.push(
        x + u * Math.cos(twist) - q * Math.sin(twist),
        y,
        u * Math.sin(twist) + q * Math.cos(twist),
      );
      const n = i * 16 + j,
        m = i * 16 + ((j + 1) % 16);
      if (i) idx.push(n - 16, n, m - 16, m - 16, n, m);
    }
  }
  const blade = new T.BufferGeometry();
  blade.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  blade.setIndex(idx);
  blade.computeVertexNormals();
  const rotor = mergeGeometries(
    [0, 1, 2].map((i) => blade.clone().rotateZ((i * Math.PI * 2) / 3)),
  );
  const ivory = 0xf1efe7,
    rotors = new T.InstancedMesh(
      rotor,
      new T.MeshStandardMaterial({ color: ivory, side: T.DoubleSide }),
      14,
    );
  rotors.frustumCulled = false;
  pad.add(rotors);
  const hubs = [];
  for (const s of [-1, 1])
    for (let j = 0; j < 7; j++) {
      const x = s * ((j === 2 && s === 1 ? 1390 : 963) + 95 * (j % 2)),
        z = 993 + j * 774;
      drum(x, -397, z, 45, 9, zinc);
      put(tower, x, -151, z, 1, 1, 1, ivory);
      for (let h = 0; h < 5; h++)
        drum(x, -380 + h * 97, z, 17 - h * 1.8, 1.5, zinc);
      box(x, -379, z + 17, 10, 23, 2, steel);
      box(x, -379, z + 18, 8, 21, 1, trim);
      box(x, 97, z - 6, 27, 24, 54, ivory);
      box(x, 105, z - 33, 23, 6, 2, steel);
      for (let i = 0; i < 6; i++)
        box(x + 14, 96, z - 25 + i * 3, 1, 12, 1, zinc);
      put(round, x, 97, z + 30, 31, 31, 42, ivory);
      drum(x, 112, z - 21, 1.7, 5, 0xc24230);
      hubs.push([x, 97, z + 30]);
    }
  pad.userData.spin = (time) =>
    hubs.forEach(([x, y, z], i) => {
      frame.position.set(x, y, z);
      frame.rotation.set(0, 0, i * 1.37 + time * (0.59 + (i % 4) * 0.022));
      frame.updateMatrix();
      rotors.setMatrixAt(i, frame.matrix);
      rotors.instanceMatrix.needsUpdate = true;
    });
  pad.userData.spin(0);
}
