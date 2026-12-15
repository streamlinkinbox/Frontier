import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const ease = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
export function target() {
  const root = new T.Group();
  function piece(x, y, z, w, h, d, c, wheel = false) {
    let m = new T.Mesh(
      wheel
        ? new T.CylinderGeometry(w / 2, w / 2, d, 24).rotateX(Math.PI / 2)
        : new RoundedBoxGeometry(w, h, d, 2, 0.054),
      new T.MeshStandardMaterial({ color: c, roughness: 0.48 }),
    );
    root.add(m);
    m.castShadow = true;
    m.position.set(x, y - 0.82, z);
    return m;
  }
  const orange = 0xe36b1c,
    dark = 0x19232c;
  piece(0, 0.69, 0, 1.87, 0.68, 4.06, orange);
  piece(0, 1.2, -0.24, 1.65, 0.75, 2.58, dark);
  piece(0, 1.61, -0.24, 1.72, 0.11, 2.56, orange);
  for (let s of [-1, 1]) {
    piece(s * 0.82, 1.26, -0.25, 0.09, 0.68, 0.15, orange);
    piece(s * 0.63, 0.81, 2.04, 0.47, 0.22, 0.04, 0xfff5c6);
    piece(0, 0.47, s * 2.06, 1.92, 0.2, 0.18, dark);
    for (let j of [-1, 1]) {
      piece(
        s * 0.91,
        0.4,
        j * 1.33,
        0.82,
        0.82,
        0.37,
        0x161617,
        true,
      ).rotation.y = Math.PI / 2;
      piece(
        s * 1.105,
        0.4,
        j * 1.33,
        0.48,
        0.48,
        0.032,
        0x93968c,
        true,
      ).rotation.y = Math.PI / 2;
    }
  }
  piece(0, 0.78, 2.05, 0.69, 0.25, 0.05, dark);
  return root;
}
// Evaluate from absolute time so the pose and impact stay synchronized while scrubbing.
export function attack(t, b, offset = 0) {
  const charge = ease(t, 0.08, 0.71),
    load = ease(t, 0.0, 0.13),
    recover = ease(t, 0.77, 1),
    x = 3.65 + 0.24 * load - 5.71 * charge + 0.38 * recover,
    scale = b ? 1.6 : 4.5,
    reach = b ? 1.89 : 2.04;
  const gape = ease(t, 0.24, 0.523) * (1 - ease(t, 0.575, 0.665)),
    toss = ease(t, 0.61, 0.742) * (1 - ease(t, 0.75, 0.91)),
    dip = b
      ? 0.35 * load * (1 - recover) - 0.65 * toss
      : 0.36 * ease(t, 0.52, 0.65) * (1 - recover) - 0.52 * toss;
  return {
    x,
    scale,
    gape,
    dip,
    stride: charge * (b ? 3.6 : 4.4),
    drive: Math.sin(Math.PI * charge) ** 0.42,
    hit:
      x - reach <= -3.4 + 0.96 / scale &&
      Math.abs(offset) < 2 / scale + 0.38 &&
      (!b ? t > 0.595 : true),
  };
}
export function encounter(b, offset) {
  let hit = null;
  for (let i = 0; i < 850; i++) {
    const t = i / 1000;
    if (attack(t, b, offset).hit) {
      hit = t;
      break;
    }
  }
  return (t, model, car) => {
    const a = attack(t, b, offset),
      u = hit === null ? 0 : Math.max(0, (t - hit) * (b ? 4 : 5)),
      h = 0.82 / a.scale;
    model.root.position.x = a.x;
    car.scale.setScalar(1 / a.scale);
    car.position.set(
      -3.4 - u * (b ? 4.1 : 2.65),
      h + Math.max(0, (b ? 3.5 : 3) * u - 4.9 * u * u),
      offset + 0.29 * u,
    );
    car.rotation.z =
      (b ? 0.66 : 1.2) * Math.sin(Math.PI * Math.min(1, u / 0.65));
    if (!b && hit !== null && t >= hit) {
      // Keep clearance for the width of the vehicle until the head releases it.
      const release = 0.76,
        hold = ease(t, hit, 0.645) * (1 - ease(t, release, 0.85));
      a.gape = Math.max(a.gape, 0.395 * hold);
      const anchor = attack(Math.min(t, release), false),
        mix = ease(t, hit, 0.642),
        flight = Math.max(0, t - release) * 5;
      const mx = anchor.x - 1.19 - 0.96 * Math.cos(anchor.dip),
        my = 1.005 - 0.96 * Math.sin(anchor.dip);
      car.position.set(
        -3.4 + (mx + 3.4) * mix - 1.86 * flight,
        Math.max(h, h + (my - h) * mix + flight * (1.6 - 4.9 * flight)),
        offset,
      );
      car.rotation.z = anchor.dip * mix * (1 - ease(t, release, 0.92));
    }
    model.update(t, 5, a);
    return u > 0;
  };
}
