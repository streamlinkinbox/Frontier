import * as T from "three";
// Tank farm and high-mast luminaires. Distances share the launch deck datum.
export function yard({
  pad,
  box,
  beam,
  put,
  pipe,
  drum,
  batches,
  fence,
  ladder,
  ring,
  cabinet,
  run,
}) {
  const steel = 0x555c60,
    trim = 0x92989a,
    white = 0xede9dd,
    ink = 0x282e34;
  const shell = new T.CylinderGeometry(0.5, 0.5, 1, 72),
    cap = new T.CylinderGeometry(0.14, 0.5, 1, 72);
  for (const g of [shell, cap]) batches.set(g, []);
  const tank = (x, y, z, r, h, c) => put(shell, x, y, z, r * 2, h, r * 2, c);
  // Vessels sit on a shared plinth with a transfer gallery running along the front.
  box(937, -395, 54, 440, 13, 275, trim);
  for (let i = 0; i < 3; i++) {
    const x = 749 + i * 145,
      z = 28,
      y = [-123, -79, -102][i];
    tank(x, -380, z, 66, 18, steel);
    tank(x, (y - 371) / 2, z, 58, y + 371, white);
    put(cap, x, y + 8, z, 116, 16, 116, white);
    tank(x, y + 17, z, 18, 4, steel);
    for (let h = -368; h < y; h += 35) {
      tank(x, h, z, 58.6, 1.1, trim);
      tank(x, h + 1.4, z, 58.4, 0.9, white);
    }
    for (const h of [y, -365]) tank(x, h, z, 59.5, 4, steel);
    for (let a = 0; a < 24; a++) {
      const t = (a * Math.PI) / 12,
        dx = Math.cos(t),
        dz = Math.sin(t);
      beam(
        x + dx * 58,
        y + 1,
        z + dz * 58,
        x + dx * 16,
        y + 17,
        z + dz * 16,
        0.8,
        trim,
      );
      drum(x + dx * 61, -371, z + dz * 61, 1, 6, ink);
    }
    ring(x, y + 19, z, 17, 14);
    ring(x, y, z, 62, 40);
    for (const h of [y, -237]) {
      tank(x, h, z, 63, 2, steel);
      if (h !== y) ring(x, h, z, 62, 36);
    }
    for (const a of [-1, 1]) {
      ladder(x + a * 22, a < 0 ? -388 : -237, z + 63, a < 0 ? 151 : y + 237);
      for (let h = -359; h < y; h += 28)
        beam(x + a * 22, h, z + 51, x + a * 22, h, z + 64, 1.35, steel);
    }
    for (let j = 0; j < 3; j++) {
      const X = x - 9 + j * 8,
        H = y + 30 + j * 5;
      run(
        [
          [X, -382, 154],
          [X, -379, 105],
          [X, -373, 99],
          [X, H - 6, 99],
          [X, H, 93],
          [X, H, 44],
          [X, y + 18, 34],
        ],
        j ? 4 : 6,
        j === 2 ? 0x98452c : trim,
      );
      for (let h = -361; h < H - 10; h += 29)
        drum(X, h, 99, j ? 3 : 4, 1.8, steel);
    }
    cabinet(x + 37, -388, 135, 26, 21);
    box(x, -238, 111, 83, 2, 40, steel);
    fence(x - 40, 131, x + 40, 131, -237);
    for (const a of [-35, 35])
      beam(x + a, -263, 81, x + a, -238, 127, 2.4, steel);
  }
  for (const x of [749, 894]) {
    box(x + 72.5, -238, 111, 62, 2, 17, steel);
    fence(x + 41, 119, x + 104, 119, -237);
    fence(x + 41, 103, x + 104, 103, -237);
    beam(x + 39, -257, 82, x + 73, -239, 111, 2, steel);
    beam(x + 106, -257, 82, x + 73, -239, 111, 2, steel);
  }
  for (let j = 0; j < 3; j++)
    beam(
      718,
      -382 + j * 7,
      154,
      1108,
      -382 + j * 7,
      154,
      5,
      j === 1 ? steel : trim,
      pipe,
    );
  for (let x = 724; x < 1110; x += 29) box(x, -379, 154, 3, 23, 12, ink);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = s * (780 + i * 166);
      ring(x, -310, -330, 76, 40);
      for (let k = 0; k < 24; k++) {
        const t = (k * Math.PI) / 12,
          a = Math.cos(t),
          b = Math.sin(t);
        beam(
          x + 68 * a,
          -310,
          -330 + 68 * b,
          x + 76 * a,
          -310,
          -330 + 76 * b,
          2,
          steel,
        );
        if (k % 3 === 0) {
          drum(x + 65 * a, -351, -330 + 65 * b, 2, 82, trim);
          beam(
            x + 65 * a,
            -392,
            -330 + 65 * b,
            x + 65 * Math.cos(t + 0.785),
            -319,
            -330 + 65 * Math.sin(t + 0.785),
            1.5,
            steel,
          );
        }
      }
    }
  const lamps = [],
    faces = [],
    up = new T.Vector3(0, 1, 0);
  function light(x, y, z, X, Y, Z, color, power, angle) {
    const v = new T.Vector3(X - x, Y - y, Z - z).normalize();
    const lamp = new T.SpotLight(color, power, 1150, angle, 0.65, 2);
    lamp.position.set(x, y, z);
    lamp.target.position.set(X, Y, Z);
    pad.add(lamp, lamp.target);
    lamps.push([lamp, power]);
    return v;
  }
  for (const s of [-1, 1])
    for (const z of [-405, 232]) {
      const x = s * 605;
      box(x, -372, z, 38, 12, 38, trim);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const X = x + a * 9,
            Z = z + b * 9;
          box(X, -225, Z, 2.6, 282, 2.6, steel);
          for (let j = 0; j < 12; j++) {
            const h = -366 + j * 23;
            beam(X, h, Z, x - a * 9, h + 23, Z, 1.1, trim);
            beam(X, h, Z, X, h + 23, z - b * 9, 1.1, trim);
          }
        }
      ladder(x, -365, z + 12, 273);
      cabinet(x, -366, z + 13, 15, 18);
      box(x, -90, z, 61, 3, 38, steel);
      fence(x - 30, z + 18, x + 30, z + 18, -89);
      const v = light(x, -66, z, s * 76, -201, 30, 0xffebce, 600000, 0.54);
      const across = new T.Vector3().crossVectors(up, v).normalize();
      for (let j = -2; j <= 2; j++) {
        const X = x + across.x * j * 11,
          Z = z + across.z * j * 11;
        if (j < 2)
          for (const h of [-83, -60])
            beam(X, h, Z, X + across.x * 11, h, Z + across.z * 11, 1.6, steel);
        if (Math.abs(j) === 2) beam(x, -101, z, X, -88, Z, 2, steel);
        box(X, -72, Z, 2, 35, 2, steel);
        for (const h of [-78, -66, -54]) {
          put(pipe, X, h, Z, 10, 8, 10, ink, v);
          put(
            pipe,
            X + v.x * 4,
            h + v.y * 4,
            Z + v.z * 4,
            9.5,
            2,
            9.5,
            trim,
            v,
          );
          faces.push(
            new T.Matrix4().compose(
              new T.Vector3(X, h, Z).addScaledVector(v, 5.1),
              new T.Quaternion().setFromUnitVectors(up, v),
              new T.Vector3(8, 0.5, 8),
            ),
          );
        }
      }
    }
  light(603, -60, 232, 873, -288, 55, 0xd4eaff, 310000, 0.75);
  light(-166, 123, 106, -208, -122, 72, 0xffc589, 110000, 0.8);
  const lens = new T.MeshBasicMaterial({ color: 0xfff7e4 });
  const glass = new T.InstancedMesh(pipe, lens, faces.length);
  faces.forEach((m, i) => glass.setMatrixAt(i, m));
  pad.add(glass);
  pad.userData.switchLamps = (on) => {
    for (const [lamp, w] of lamps) lamp.intensity = on ? w : 0;
    lens.color.setHex(on ? 0xfffbe7 : 0x909596);
  };
  pad.userData.switchLamps(false);
}
