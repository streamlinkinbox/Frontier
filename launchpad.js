import * as T from "three";
import { Sky } from "three/addons/objects/Sky.js";
// LC-39 fixed service structure: twelve landings, two bays per tower width.
export function launchpad(scene, sun) {
  const sky = new Sky();
  sky.scale.setScalar(30000);
  scene.add(sky);
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    "vec4( texColor, 1.0 )",
    "vec4(mix(vec3(.68,.74,.82),texColor/(texColor+vec3(1.65)),smoothstep(.0,.19,direction.y)),1.0)",
  );
  const u = sky.material.uniforms;
  u.sunPosition.value.copy(sun.position).normalize();
  u.turbidity.value = 5;
  u.rayleigh.value = 1.65;
  u.cloudCoverage.value = 0.45;
  u.cloudScale.value = 0.00066;
  u.cloudDensity.value = 0.74;
  scene.fog = new T.FogExp2(0xd7e0ea, 0.00017);
  const pad = new T.Group();
  scene.add(pad);
  const steel = 0x58616a,
    light = 0x979e9f,
    dark = 0x303941,
    rail = 0xc0b59f,
    white = 0xe4e3dc;
  const cube = new T.BoxGeometry(),
    pipe = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    batches = new Map([
      [cube, []],
      [pipe, []],
    ]);
  const Y = new T.Vector3(0, 1, 0),
    obj = new T.Object3D();
  function put(g, x, y, z, w, h, d, c, dir) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.quaternion.identity();
    if (dir) obj.quaternion.setFromUnitVectors(Y, dir);
    obj.updateMatrix();
    batches.get(g).push([obj.matrix.clone(), new T.Color(c)]);
  }
  const box = (...a) => put(cube, ...a);
  function beam(x, y, z, X, H, Z, r, c = steel, g = cube) {
    const v = new T.Vector3(X - x, H - y, Z - z);
    put(
      g,
      (x + X) / 2,
      (y + H) / 2,
      (z + Z) / 2,
      r,
      v.length(),
      r,
      c,
      v.normalize(),
    );
  }
  function fence(x, z, X, Z, y) {
    const n = Math.ceil(Math.hypot(X - x, Z - z) / 15);
    for (let j = 0; j <= n; j++)
      box(
        x + ((X - x) * j) / n,
        y + 5,
        z + ((Z - z) * j) / n,
        0.58,
        10,
        0.58,
        rail,
      );
    for (const h of [5, 10]) beam(x, y + h, z, X, y + h, Z, 0.54, rail, pipe);
  }
  // Platform with open exhaust wells and exposed perimeter girders.
  for (const [x, w, z, d] of [
    [-166, 68, 40, 300],
    [166, 68, 40, 300],
    [0, 264, -74, 72],
    [0, 264, 155, 70],
    [0, 52, 0, 76],
    [0, 264, 42, 8],
  ])
    box(x, -303, z, w, 42, d, steel);
  for (const s of [-1, 1]) {
    box(s * 96, -246, 0, 25, 72, 48, dark);
    box(s * 90, -210, 0, 37, 3, 48, light);
    for (const y of [-283, -321]) box(0, y, 191, 402, 4, 4, dark);
    fence(-200, 150 * s + 40, 200, 150 * s + 40, -281);
    fence(s * 200, -110, s * 200, 190, -281);
    for (let j = -2; j <= 2; j++)
      box(158 * s, -350, j * 62 + 40, 26, 58, 25, dark);
  }
  for (let i = 0; i < 24; i++) {
    const x = -200 + (400 * i) / 24;
    box(x, -303, 192, 2, 40, 3, light);
    beam(x, -320, 192, x + 16.66, -284, 192, 1.5, dark);
  }
  box(0, -390, 0, 1300, 24, 970, 0x85827e);
  box(0, -409, 0, 60000, 16, 60000, 0x626d60);
  const x = -258,
    z = 35;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(x + a * 60, -8, z + b * 60, 7, 740, 7, steel);
  box(x - 21, -5, z - 14, 32, 720, 32, dark);
  for (let i = 0; i < 9; i++)
    beam(
      x - 67,
      -378,
      z - 55 + i * 9,
      x - 67,
      350,
      z - 55 + i * 9,
      i % 3 ? 3 : 6,
      i % 2 ? steel : light,
      pipe,
    );
  for (let i = 0; i < 12; i++) {
    const y = -302 + 60 * i;
    box(x, y, z, 133, 3, 133, steel);
    for (let j = -6; j <= 6; j++) box(x + j * 10, y - 3, z, 1.5, 5, 132, dark);
    for (const s of [-1, 1]) {
      fence(x - 65, z + s * 65, x + 65, z + s * 65, y + 1);
      fence(x + s * 65, z - 65, x + s * 65, z + 65, y + 1);
      box(x, y - 3, z + s * 62, 132, 6, 3, light);
      box(x + s * 62, y - 3, z, 3, 6, 132, light);
      for (const a of [-1, 1]) {
        beam(x + a * 60, y - 60, z + s * 60, x, y - 4, z + s * 60, 3);
        beam(x + s * 60, y - 60, z + a * 60, x + s * 60, y - 4, z, 3);
      }
    }
    // Alternating stair flights, rails and landings.
    const sign = i % 2 ? 1 : -1;
    for (let j = 0; j < 24; j++)
      box(
        x + sign * (j * 3.6 - 42),
        y - 60 + j * 2.5,
        z + 39,
        4,
        1.1,
        16,
        light,
      );
    for (const a of [-1, 1])
      for (const h of [-2, 8])
        beam(
          x - sign * 44,
          y - 60 + h,
          z + 39 + a * 8,
          x + sign * 44,
          y + h,
          z + 39 + a * 8,
          h < 0 ? 2 : 0.8,
          rail,
        );
  }
  function arm(y, Z, end, width) {
    const start = -201,
      n = Math.ceil((end - start) / 22),
      step = (end - start) / n;
    box((end + start) / 2, y, Z, end - start, 3, width, dark);
    for (const s of [-1, 1]) {
      const q = Z + (s * width) / 2;
      fence(start, q, end, q, y);
      for (const h of [-15, 0])
        box((end + start) / 2, y + h, q, end - start, 2.6, 2.5, light);
      for (let j = 0; j < n; j++) {
        const p = start + j * step;
        beam(p, y - 15, q, p + step, y, q, 1.9);
        box(p, y - 7, q, 2, 15, 2, steel);
      }
      beam(start, y - 52, q, start + step * 3, y - 15, q, 3.3);
      for (const h of [-5, -9])
        beam(
          start,
          y + h,
          q + s * 1.8,
          end,
          y + h,
          q + s * 1.8,
          1.6,
          light,
          pipe,
        );
    }
  }
  arm(58, 78, -48, 23);
  box(-44, 68, 78, 31, 21, 26, white);
  box(-44, 79, 78, 34, 2, 29, light);
  box(-30, 67, 78, 4, 16, 19, dark);
  arm(-2, 44, -101, 57);
  arm(-122, 15, -115, 32);
  arm(178, 0, -52, 20);
  box(x, 371, z, 48, 24, 43, dark);
  box(x, 388, z, 282, 8, 19, steel);
  box(x - 110, 377, z, 41, 22, 24, light);
  for (const a of [-1, 1]) beam(x, 426, z, x + a * 128, 392, z, 1.4);
  beam(x, 388, z, x, 627, z, 5, white, pipe);
  for (const [g, batch] of batches) {
    const mesh = new T.InstancedMesh(
      g,
      new T.MeshStandardMaterial({ roughness: 0.73, metalness: 0.2 }),
      batch.length,
    );
    batch.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    pad.add(mesh);
  }
  return pad;
}
