import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const V = (...p) => new T.Vector3(...p),
  pi = Math.PI;
export function garage({
  scene,
  box,
  rod,
  steel,
  paint,
  dark,
  black,
  gold,
  pale,
  mat,
}) {
  const floor = mat(0x343d44),
    wall = mat(0x838e93),
    white = mat(0xe7ebde, { emissive: 0xb1cddb }),
    green = mat(0x28af9b, { emissive: 0x12766b }),
    orange = mat(0xe06523);
  // The deck cuts and both ends of the driving surface share the same grade.
  const grade = (z) => T.MathUtils.clamp((Math.abs(z) - 60) / 50, 0, 1) * 7 - 7;
  box(floor, 0, -7.16, 0, 34, 0.32, 120);
  for (const s of [-1, 1]) {
    const length = Math.hypot(50, 7),
      slope = -s * Math.atan2(7, 50);
    function ramp(m, x, y, w, h) {
      const o = new T.Mesh(new T.BoxGeometry(w, h, length), m);
      o.position.set(x, y - 3.5, 85 * s);
      o.rotation.x = slope;
      o.receiveShadow = true;
      scene.add(o);
    }
    ramp(floor, 0, -0.15, 11, 0.3);
    for (const a of [-1, 1]) {
      ramp(gold, 4.83 * a, 0.014, 0.12, 0.018);
      ramp(steel, 5.33 * a, 0.23, 0.34, 0.46);
      box(steel, a * 5.62, -3.54, 85 * s, 0.24, 7.04, 50);
      box(paint, a * 11.25, -3.5, 60.15 * s, 11.5, 7, 0.3);
      box(orange, a * 5.72, -3.5, 59.89 * s, 0.4, 7, 0.52);
      for (let j = 0; j < 13; j++) {
        const z = s * (61 + j * 4);
        box(white, a * 5.16, grade(z) + 0.32, z, 0.07, 0.09, 1.1);
      }
    }
    box(dark, 0, -0.55, 60 * s, 11, 1.1, 0.5);
    box(green, 0, -1.12, 60 * s, 10.8, 0.08, 0.27);
    for (let i = 0; i < 4; i++) {
      const z = s * (65 + 11 * i);
      for (const a of [-1, 1])
        rod(
          pale,
          V(0, grade(z) + 0.03, z),
          V(a * 1.32, grade(z - 1.25) + 0.03, z - 1.25),
          0.069,
        );
    }
    box(wall, s * 17.1, -3.5, 0, 0.24, 7, 120);
    box(dark, s * 16.91, -5.88, 0, 0.18, 2.24, 120);
    box(orange, s * 16.75, -4.71, 0, 0.12, 0.24, 120);
    for (const x of [5, 12]) box(pale, s * x, -6.987, 0, 0.11, 0.018, 119.9);
    for (let j = 0; j < 4; j++) {
      const x = s * (10 + j * 0.44);
      rod(j === 0 ? orange : steel, V(x, -1.36, -60), V(x, -1.36, 60), 0.145);
      for (let z = -56; z <= 56; z += 8)
        rod(pale, V(x, -1.36, z), V(x, -1.36, z + 0.14), 0.19);
    }
  }
  for (let z = -60; z <= 60; z += 8) {
    box(steel, 0, -0.49, z, 34, 0.93, 0.27);
    box(dark, 0, -0.97, z, 34, 0.09, 0.67);
    for (const s of [-1, 1]) {
      const x = s * 8;
      box(steel, x, -3.9, z, 0.54, 5.95, 0.52);
      box(dark, x, -6.41, z, 0.83, 1.18, 0.84);
      for (let j = 0; j < 3; j++)
        box(gold, x, -6.75 + j * 0.32, z, 0.85, 0.15, 0.85);
      for (const a of [-1, 1])
        rod(steel, V(x, -2.85, z), V(x + a * 2, -1, z), 0.17);
      for (const k of [3.7, 13.5]) {
        box(dark, s * k, -1.13, z, 3.65, 0.22, 0.59);
        box(white, s * k, -1.26, z, 3.4, 0.07, 0.4);
      }
    }
  }
  const stalls = [];
  function digit(x, y, z, s, n) {
    const seg = [
      "abcdef",
      "bc",
      "abdeg",
      "abcdg",
      "bcfg",
      "acdfg",
      "acdefg",
      "abc",
      "abcdefg",
      "abcdfg",
    ][n];
    for (const [i, [u, v]] of [
      [0, 1],
      [1, 0.5],
      [1, -0.5],
      [0, -1],
      [-1, -0.5],
      [-1, 0.5],
      [0, 0],
    ].entries())
      if (seg.includes("abcdefg"[i]))
        box(
          white,
          x,
          y + v * 0.42,
          z + s * u * 0.236,
          0.055,
          u ? 0.365 : 0.086,
          u ? 0.086 : 0.425,
        );
  }
  for (let z = -56; z <= 56; z += 8) {
    box(gold, 0, -6.982, z, 0.14, 0.021, 3.85);
    for (const s of [-1, 1]) {
      const id = stalls.length + 1,
        x = s * 10.6;
      box(dark, x, -2.1, z, 0.36, 2.5, 8);
      box(s < 0 ? orange : green, x - s * 0.2, -2.52, z, 0.12, 1.32, 2.24);
      digit(x - s * 0.29, -2.52, z - s * 0.37, s, Math.floor(id / 10));
      digit(x - s * 0.29, -2.52, z + s * 0.37, s, id % 10);
      for (const k of [-1, 1]) {
        box(steel, s * 13.7, -4.95, z + k * 3.93, 6.6, 4.1, 0.13);
        box(dark, x, -5.15, z + k * 3.43, 0.38, 3.7, 1.1);
        box(gold, x - s * 0.23, -6.35, z + k * 3.07, 0.16, 1.3, 0.24);
        box(pale, s * 6.5, -6.98, z + k * 3, 7, 0.02, 0.105);
      }
      box(white, s * 13.6, -2.21, z, 2.7, 0.09, 0.26);
      const shutter = new T.Group();
      scene.add(shutter);
      shutter.position.set(x, -3.35, z);
      for (let j = 0; j < 16; j++) {
        const o = new T.Mesh(
          new T.BoxGeometry(0.16, 0.221, 5.8),
          j === 15 ? black : j === 12 ? steel : paint,
        );
        o.position.y = -(j + 0.5) * 0.228;
        shutter.add(o);
      }
      const lamp = new T.Mesh(
        new T.BoxGeometry(0.14, 0.15, 0.53),
        new T.MeshStandardMaterial({ color: 0x121616 }),
      );
      lamp.position.set(x - s * 0.32, -3.14, z);
      scene.add(lamp);
      const tube = new T.CatmullRomCurve3([
        V(s * 9.45, -1.62, z),
        V(s * 8, -1.68, z),
        V(s * 7, -1.95, z),
        V(s * 6.9, -2.55, z),
        V(s * 6.9, -2.8, z + 1.6),
      ]);
      const branch = new T.Mesh(
        new T.TubeGeometry(tube, 32, 0.094, 12),
        orange,
      );
      scene.add(branch);
      rod(orange, V(s * 6.9, -2.8, z - 4), V(s * 6.9, -2.8, z + 4), 0.11);
      rod(dark, V(s * 6.9, -2.8, z - 0.09), V(s * 6.9, -2.8, z + 0.09), 0.17);
      rod(steel, V(s * 6.9, -2.8, z - 1), V(s * 6.9, -0.8, z - 1), 0.036);
      stalls.push({ shutter, lamp, s, z, id, open: false, lift: 0 });
    }
  }
  // Enclosed garage lights follow the active section rather than lighting the whole ocean.
  const lights = [-12, 0, 12].map(() => {
    const o = new T.PointLight(0xd8eaff, 135, 18);
    scene.add(o);
    return o;
  });
  const car = new T.Group(),
    wheels = [];
  scene.add(car);
  const enamel = mat(0xdc541c, { roughness: 0.27 }),
    glass = mat(0x122736, { roughness: 0.18 });
  function part(g, m, x, y, z) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    car.add(o);
    return o;
  }
  function trim(m, x, y, z, w, h, d, r = 0.045) {
    return part(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
  }
  trim(enamel, 0, 0.55, 0, 1.97, 0.69, 4.52, 0.23);
  trim(black, 0, 0.24, 0, 2, 0.16, 4.56);
  trim(glass, 0, 1.03, 0.08, 1.72, 0.73, 2.62, 0.33);
  trim(enamel, 0, 1.396, 0.15, 1.42, 0.078, 1.61);
  trim(black, 0, 0.58, 2.25, 1.68, 0.29, 0.08);
  trim(steel, 0, 0.5, 2.31, 0.46, 0.14, 0.025);
  for (const s of [-1, 1]) {
    trim(black, s * 0.67, 0.97, 1.93, 0.058, 0.31, 0.1);
    trim(white, s * 0.64, 0.68, -2.22, 0.52, 0.108, 0.085);
    trim(
      mat(0xff2112, { emissive: 0xb61100 }),
      s * 0.62,
      0.66,
      2.305,
      0.54,
      0.076,
      0.036,
    );
    trim(enamel, s * 0.97, 1.02, -0.77, 0.27, 0.12, 0.21);
    trim(black, s * 0.88, 1.02, 0.2, 0.07, 0.68, 0.08);
    for (const z of [-1.39, 1.39]) {
      const wheel = new T.Group();
      car.add(wheel);
      wheel.position.set(0.94 * s, 0.372, z);
      wheels.push(wheel);
      for (const [radius, depth, m] of [
        [0.371, 0.27, black],
        [0.256, 0.285, steel],
        [0.207, 0.295, dark],
      ])
        wheel.add(
          new T.Mesh(
            new T.CylinderGeometry(radius, radius, depth, 32).rotateZ(pi / 2),
            m,
          ),
        );
      for (let i = 0; i < 5; i++) {
        const spoke = new T.Mesh(new T.BoxGeometry(0.31, 0.034, 0.43), pale);
        spoke.rotation.x = (i * pi) / 5;
        wheel.add(spoke);
      }
    }
  }
  trim(black, 0, 1.14, 1.94, 2.06, 0.075, 0.33);
  car.visible = false;
  let active = null;
  for (const stall of stalls) {
    const { s, z, id } = stall;
    const vehicle = car.clone();
    vehicle.visible = true;
    scene.add(vehicle);
    vehicle.position.set(s * 13.77, -7, z);
    vehicle.rotation.y = (s * pi) / 2;
    const color = mat([0x23749e, 0xf5b538, 0xd8e2dd, 0xc74939][id % 4]);
    vehicle.traverse((o) => {
      if (o.material === enamel) o.material = color;
    });
    stall.vehicle = vehicle;
  }
  function nearest(p) {
    return stalls.reduce((best, b) =>
      Math.hypot(b.s * 10.6 - p.x, b.z - p.z) <
      Math.hypot(best.s * 10.6 - p.x, best.z - p.z)
        ? b
        : best,
    );
  }
  function dispatch(p) {
    const b = nearest(p);
    if (active || b.sent) return;
    b.open = true;
    active = b;
    b.run = 0;
    const d = b.z > 0 ? -1 : 1;
    b.path = new T.CatmullRomCurve3(
      [
        [b.s * 13.77, b.z],
        [b.s * 7, b.z],
        [b.s * 2, b.z + d],
        [0, b.z + 6 * d],
        [0, 59 * d],
        [0, 110 * d],
        [0, 117 * d],
        [5 * d, 124 * d],
        [13 * d, 120 * d],
      ].map(([x, z]) => V(x, 0, z)),
    );
    b.distance = b.path.getLength();
  }
  function step(dt, p, track) {
    for (const b of stalls)
      if (b.sent) {
        b.progress = (b.progress + (dt * 12) / track.getLength()) % 1;
        const dir = track.getTangentAt(b.progress);
        b.vehicle.position.copy(track.getPointAt(b.progress));
        b.vehicle.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
      }

    for (const b of stalls) {
      b.lift = T.MathUtils.clamp(b.lift + (b.open ? dt : -dt) * 0.75, 0, 1);
      b.shutter.scale.y = Math.max(0.018, 1 - b.lift);
      b.lamp.material.emissive.setHex(b.lift > 0.94 ? 0x20ec94 : 0xde4113);
    }
    if (!active || active.lift < 0.96) return;
    const b = active;
    b.run = Math.min(1, b.run + (dt * (b.run < 0.09 ? 4 : 11)) / b.distance);
    const q = b.path.getPointAt(b.run),
      dir = b.path.getTangentAt(b.run);
    q.y = grade(q.z);
    b.vehicle.position.copy(q);
    b.vehicle.rotation.set(
      Math.abs(q.z) > 60 && Math.abs(q.z) < 110 ? -Math.sign(q.z) * 0.139 : 0,
      Math.atan2(-dir.x, -dir.z),
      0,
    );
    if (b.run === 1) {
      b.sent = true;
      b.open = false;
      let closest = Infinity;
      for (let i = 0; i < 1000; i++) {
        const distance = track.getPointAt(i / 1000).distanceTo(q);
        if (distance < closest) {
          closest = distance;
          b.progress = i / 1000;
        }
      }
      active = null;
    }
  }

  return {
    car,
    grade,
    dispatch,
    step,
    toggle(p) {
      const b = nearest(p);
      if (b !== active) b.open = !b.open;
    },
    status(p) {
      const b = active || nearest(p);
      return `B1 · BAY ${b.id} · ${active ? "DISPATCH" : b.open ? "OPEN" : "CLOSED"}`;
    },
    limit(p) {
      const b = nearest(p);
      return b.lift > 0.94 && b.sent && Math.abs(p.z - b.z) < 2.6
        ? 16.3
        : 10.25;
    },
    update(p, dist) {
      for (const [i, l] of lights.entries()) {
        l.visible = p.y < 0;
        l.position.set(0, -1.65, p.z + (i - 1) * 12);
      }
      for (const wheel of wheels) wheel.rotation.x -= dist / 0.37;
    },
  };
}
