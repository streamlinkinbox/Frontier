import { frame } from "./formwork.js";
import R from "@dimforge/rapier3d-compat";
import { Vector3 as V, Quaternion as Q } from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
const { sin, cos, abs, min, max, round } = Math,
  clamp = (x, m) => max(-m, min(x, m)),
  v = (...a) => new V(...a),
  dt = 1 / 60;
export const districts = [
  "Crown Heights",
  "Concrete Forest",
  "Glass District",
  "Crane Valley",
  "Collapse Zone",
  "Ground Zero",
];
export async function steel(seed, draw = () => {}) {
  await R.init();
  const w = new R.World(v(0, -9.81, 0)),
    r = createRng(seed).float,
    staticBody = w.createRigidBody(R.RigidBodyDesc.fixed()),
    cars = [],
    lifts = [],
    machines = [],
    decks = [],
    rows = [],
    parts = [],
    panes = new Map();
  w.timestep = dt;
  function body(x, y, z, kin = false) {
    return w.createRigidBody(
      (kin
        ? R.RigidBodyDesc.kinematicPositionBased()
        : R.RigidBodyDesc.dynamic()
      ).setTranslation(x, y, z),
    );
  }
  function box(x, y, z, a, b, c, B = staticBody, angle = 0, mass = 0) {
    let d = R.ColliderDesc.cuboid(a / 2, b / 2, c / 2)
      .setTranslation(x, y, z)
      .setRotation(new Q().setFromAxisAngle(v(1, 0, 0), angle))
      .setFriction(0.35);
    if (mass) d.setMass(mass);
    return w.createCollider(d, B);
  }
  function solid(x, y, z, a, b, c, color) {
    box(x, y, z, a, b, c);
    draw("block", x, y, z, a, b, c, color);
  }
  function link(a, b, p, q, len) {
    return w.createImpulseJoint(R.JointData.rope(len, p, q), a, b, true);
  }
  const scatter = createRng(seed ^ 78317).float;
  const layout = createRng(seed ^ 0x4f982).float;
  function scaffold(x, y, z, weak) {
    const d = { x, y, z, weak, legs: [], broken: 0 };
    decks.push(d);
    const yaw = (scatter() - 0.5) * (abs(x) > 25 ? 0.92 : 0.34),
      pitch = 0.16 + scatter() * 0.125,
      cy = 4 * sin(pitch) - 0.15;
    const rot = new Q().setFromAxisAngle(v(0, 1, 0), yaw),
      pose = rot.clone().multiply(new Q().setFromAxisAngle(v(1, 0, 0), pitch));
    Object.assign(d, { yaw, pitch, cy, pose });
    d.col = box(x, y + cy, z, 11, 0.32, 8);
    d.col.setRotationWrtParent(pose);
    d.display = draw("deck", x, y + cy, z, weak, pitch, yaw);
    const side = layout() < 0.5 ? -1 : 1,
      off = layout() * 3 - 1.5,
      kind = Math.floor(layout() * 3);
    if (scatter() < 0.37) {
      const X = x + side * 6.8,
        Z = z + off + 7 + scatter() * 8,
        turn = yaw + scatter() - 0.5;
      box(X, y + 0.52, Z, 1.48, 1.04, 5).setRotationWrtParent(
        new Q().setFromAxisAngle(v(0, 1, 0), turn),
      );
      draw("stock", X, y, Z, kind, turn);
    }
    for (const sign of [-1, 1]) {
      const local = v(sign * 3.7, 0, -2.9).applyQuaternion(rot),
        X = x + local.x,
        Z = z + local.z,
        H = cy + 2.9 * Math.tan(pitch) - 0.16 / cos(pitch);
      const col = box(X, y + H / 2, Z, 1.46, H, 0.91);
      col.setRotationWrtParent(rot);
      d.legs.push({
        X,
        Z,
        H,
        rot,
        col,
        display: draw("leg", X, y + H / 2, Z, sign, yaw, H),
      });
    }
    return d;
  }
  function knock(d, l) {
    if (l.down) return;
    l.down = true;
    d.broken++;
    w.removeCollider(l.col, true);
    let B = body(l.X, d.y + l.H / 2, l.Z);
    box(0, 0, 0, 1.46, l.H, 0.91, B, 0, 90);
    B.setRotation(l.rot, true);
    B.setAngvel(v(1, 0, 0.7), true);
    B.setLinvel(v(0, 0, -10).applyQuaternion(l.rot), true);
    parts.push({ B, display: l.display });
    if (!d.B) {
      w.removeCollider(d.col, true);
      let B = (d.B = body(d.x, d.y + d.cy, d.z));
      B.setRotation(d.pose, true);
      box(0, 0, 0, 11, 0.32, 8, B, 0, 1800);
      parts.push({ B, display: d.display });
      // Salvaged panels rest on the slab; no mechanical hinge at the toe.
      d.fatigue = 0;
      for (const other of d.legs)
        if (!other.down)
          d.tie = link(
            staticBody,
            B,
            v(other.X, d.y + 1, d.z - 4),
            v(other.X - d.x, 0, -4),
            0.85,
          );
    } else if (d.tie) w.removeImpulseJoint(d.tie, true);
  }
  function machine(x, y, z, i) {
    const phase = r() * 6,
      A = body(x, y + 33, z, true),
      B = body(x, y + 5, z);
    box(0, 0, 0, 12, 1.5, 4, B, 0, 4200);
    for (const s of [-1, 1])
      link(A, B, v(s * 4, 0, 0), v(s * 4, 0.75, 0), 27.25);
    const m = { x, y, z, i, A, B, phase, display: draw("crane", x, y, z, i) };
    machines.push(m);
  }
  for (let i = 0; i <= 20; i++) {
    const y = 360 - 18 * i,
      z = -140 * i + (i && i < 20 ? r() * 6 - 3 : 0),
      zone = Math.min(5, Math.floor(i / 3.6)),
      row = { i, y, z, zone, launch: new Map() };
    rows.push(row);
    row.garage = i % 6 === 5;
    row.drop = i % 6 === 2 && i < 20;
    row.lower = row.drop || row.garage;

    row.links = [];
    if (i < 20 && i % 3 !== 2) {
      const lane = i === 0 ? 0 : i === 1 ? -1 : Math.floor(scatter() * 4) - 2;
      row.links.push({ lane, x: lane * 15 + 7.5, w: i % 4 === 0 ? 14 : 11 });
      if (i === 0) row.links.push({ lane: -2, x: -22.5, w: 11 });
      if (i % 2 === 0) row.hole = { x: row.links[0].x, z: z - 7, w: 12, d: 36 };
    }
    for (let j = -1; j <= 1; j++) {
      const width = j ? 64 + r() * 45 : 90,
        x = j * (45 + width / 2),
        depth = j ? 100 + r() * 3 : 100,
        base = y,
        levels = Math.max(5, Math.min(40, Math.floor(y / 6) + 2));
      const extra = j
        ? 3 + Math.floor(7 * Math.abs(sin(seed + i * 31 + j)))
        : i > 1 && i < 19
          ? 1 + (i % 4)
          : 0;
      if (j) {
        const Y = y + 6 * extra,
          X = x - j * 7;
        frame({
          x,
          y,
          z,
          width,
          levels: extra,
          side: j,
          index: i,
          seed,
          box,
          draw,
        });
        row.plant = { x: X, y: Y, z };
        draw("plant", X, Y, z, extra, i % 2);
        for (const a of [-1, 1])
          for (const b of [-12, -6, 0, 6, 12])
            box(X + a * 6, Y + 3, z + b, 0.38, 6, 0.38);
        box(X, Y + 6.65, z, 13, 0.34, 25);
        box(X, Y + 1.55, z + 8, 7, 3.1, 4);
        box(X - 4.4, Y - 3 * extra, z - 10, 2.2, 6 * extra + 8, 1.1);
      }
      const hole = !j ? (row.lower ? { shaft: true } : row.hole) : null;
      draw("tower", x, base, z, width, depth, levels, zone, i, j, extra, hole);
      const pour = j && (i + seed + (j > 0 ? 1 : 0)) % 3 !== 0;
      for (let k = 1; k <= extra; k++) {
        if (pour && k === extra) {
          const Y = y + 6 * k,
            X = x + j * (width / 2 - 9);
          box(x - j * 9, Y - 0.25, z, width - 18, 0.5, 43);
          box(X, Y - 0.39, z, 18, 0.22, 43);
          draw("pour", X, Y, z, j);
          row.pour = { x: X, y: Y, z, side: j };
          box(X - j * 7.65, Y - 0.14, z, 2.7, 0.28, 43);
          box(X - j * 5, Y + 0.83, z - 5, 2.1, 1.65, 3.8);
          for (const offset of [-16, -4, 14])
            box(X + j * 6.25, Y + 1.35, z + offset, 1, 3, 1);
          box(X, Y + 1, z + 6, 3, 2.5, 4);
        } else box(x, y + 6 * k - 0.25, z, width, 0.5, 43);
      }
      if (hole && !row.lower) {
        const X = hole.x > 0 ? -0.7 : 0.7;
        draw("site", X, y, z - 10);
        box(X, y + 0.83, z - 10, 2.1, 1.65, 3.8);
      }
      if (j) box(x + j * width * 0.23, y + 7, z, 12, 14, 19);
      for (let k = 0; k < levels; k++) {
        const h = base - 6 * k;
        if (h < -12) break;
        const cut =
          hole?.shaft && k < 3
            ? { x: 0, z: z + 28 - 28 * k, w: 62, d: row.garage ? 20 : 23 }
            : !k && hole && !hole.shaft
              ? hole
              : null;
        if (cut) {
          for (const sign of [-1, 1]) {
            const W = 45 - sign * cut.x - cut.w / 2,
              D = 50 - sign * (cut.z - z) - cut.d / 2;
            solid(sign * (45 - W / 2), h - 0.26, z, W, 0.52, 100, 0xaea99d);
            solid(
              cut.x,
              h - 0.26,
              z + sign * (50 - D / 2),
              cut.w,
              0.52,
              D,
              0xaea99d,
            );
          }
          if (row.garage) {
            const angle = -Math.atan2(6, 20),
              len = Math.hypot(20, 6);
            box(0, h - 3.22, cut.z, 62, 0.44, len, staticBody, angle);
            draw("parkingSlope", 0, h - 3.22, cut.z, 62, len, angle);
          }
        } else box(x, h - 0.26, z, width, 0.52, depth);
        if (!j && k <= 3) {
          draw("services", 0, h, z, row.garage, k, row.lower);
          for (const sign of [-1, 1]) {
            box(sign * 43, h + 0.45, z, 0.8, 0.9, 94);
            if (row.garage) {
              for (const m of [-3, -1, 2, 4])
                box(sign * 38.8, h + 0.75, z + m * 8, 4.5, 1.5, 2.1);
            } else {
              const n = sign * (k % 2 ? 12 : 28);
              box(sign * 39, h + 1.3, z + n, 3, 2.6, 5);
            }
          }
        }
        if (k < 5 && i) {
          box(x, h - 0.16, z + depth / 2 + 3, width, 0.32, 6);
          draw("receive", x, h, z + depth / 2 + 3, width);
        }
      }
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          let X = x + a * width * 0.19,
            Z = z + b * depth * 0.205;
          box(X, base / 2, Z, 1.1, base + 12, 1.1);
          if (extra > 1 && abs(b) < 2)
            box(X, base + 3 * (extra + 1), Z, 1.1, 6 * (extra - 1), 1.1);
        }
    }
    for (const side of [-1, 1]) {
      const X = side * (50 + layout() * 12),
        Z = z + 22.8;
      for (let j = 0; j < 5; j++) {
        const height = 2 + Math.floor(layout() * 5);
        const x = X + side * j * 4;
        draw("works", x, y, Z, height, layout() < 0.42);
        box(x, y + height * 1.5, Z, 4, height * 3, 1.7);
      }
    }
    for (const side of [-1, 1])
      for (const face of [-1, 1]) {
        const count = 6 + Math.floor(scatter() * 6);
        for (let j = 0; j < count; j++) {
          const X = side * (48 + j * 4),
            Z = z + face * 52.8,
            H = 4 + Math.floor(scatter() * 5);
          draw("works", X, y - 12, Z, H, scatter() < 0.65);
          box(X, y - 12 + H * 1.5, Z, 4, H * 3, 1.7);
        }
      }
    const skip = row.lower;
    for (let lane = -8; lane <= 8; lane++) {
      const X = lane * 15 + 7.5;
      if (abs(X) > 102) continue;
      if (i < 20) {
        const offset = (seed + i * 7) % 3;
        if (i && r() < 0.14 && abs(X) > 38) continue;
        if (abs(X) > 38 && (lane + 9 + offset) % 3 !== 0) continue;
        for (const k of [0, 1 + ((lane + 8 + i + seed) % 2)]) {
          const dx = (layout() - 0.5) * 1.4,
            along = layout(),
            weak = k === 0 && zone === 4 && abs(X) > 10 && r() < 0.6;
          const link = row.links.find((b) => b.lane === lane);
          if (link) {
            if (!k) row.launch.set(lane, link);
            continue;
          }
          if (k && scatter() < 0.64) continue;
          // Preserve downstream seeded layouts when a service floor replaces a jump.
          if (skip) {
            scatter();
            layout();
            layout();
            layout();
            if (scatter() < 0.37) {
              scatter();
              scatter();
            }
            continue;
          }
          const d = scaffold(
            X + dx + (scatter() - 0.5) * (abs(X) > 25 ? 5 : 2),
            y - k * 6,
            z -
              (abs(X) > 45
                ? 29 + along * 8
                : abs(X) > 25
                  ? 16 + along * 22
                  : 27 + along * 10),
            weak,
          );
          if (!k) row.launch.set(lane, d);
        }
      }
      if (!skip && zone === 2 && i && abs(X) < 45) {
        let pane = box(X, y + 2.4, z + 11, 9, 4.8, 0.1);
        panes.set(pane.handle, {
          pane,
          X,
          y,
          Z: z + 11,
          display: draw("pane", X, y + 2.4, z + 11),
        });
      }
    }
    if (row.lower) {
      row.launch.clear();
      for (let lane = -2; lane <= 1; lane++) {
        const b = { lane, x: lane * 15 + 7.5, w: 12, interior: true };
        row.links.push(b);
        row.launch.set(lane, b);
      }
    }
    if (i % 2 === 0 || zone === 3) machine((i % 4 ? 1 : -1) * 23, y, z - 30, i);
    if (zone === 3) machine(-53, y, z - 36, i + 1);
  }
  for (const row of rows) {
    row.links.forEach((link, k) => {
      link.style = (row.i + k + seed) % 3;
      link.from = row.lower ? row.y - 18 : row.y;
      link.to = link.from;
    });
    // One common deck per crossing; the lane map remains independent of its frame.
    if (row.links.length > 1) {
      const first = row.links[0];
      row.links = [
        { ...first, x: row.lower ? 0 : -7.5, w: row.lower ? 32 : 40 },
      ];
    }
    if (row.lower) {
      for (const [lane, entry] of row.launch) entry.exit = (lane + 0.5) * 8;
    }
    if (row.i < 20) {
      const next = rows[row.i + 1];
      for (const crane of [false, true]) {
        const X = crane ? -38 : 38,
          Z = row.z - 55,
          end = crane ? next.z + 61 : Z;
        const B = body(X, row.y - 0.22, Z, true);
        box(0, 0, 0, 8, 0.44, 9.96, B).setFriction(1.2);
        for (const a of [-1, 1]) box(a * 3.89, 0.72, 0, 0.2, 1.42, 9.95, B);
        lifts.push({
          X,
          Z,
          end,
          y: row.y,
          B,
          crane,
          display: draw("carrier", X, row.y, Z, end, crane),
        });
      }
      for (const a of [-1, 1]) {
        const X = a * (53 + ((seed + row.i * 11) % 9)),
          Z = row.z - 11;
        draw("yard", X, row.y, Z, a, row.i);
        box(X, row.y + 1, Z, 4, 2, 6);
        box(X + a * 4.4, row.y + 0.39, Z + 0.7, 3.1, 0.78, 3.6);
        draw("works", X + 5 * a, row.y, Z + 6, 1 + (row.i % 2), true);
        box(X + 5 * a, row.y + 1.45, Z + 6, 4, 2.9, 1.7);
      }
    }
    for (const link of row.links) {
      const start = row.z - 50,
        end = rows[row.i + 1].z + 56,
        span = start - end;
      const { x, w: width } = link;
      for (const H of [link.from, link.from - 6]) {
        draw("portal", x, H, start + 0.4, width);
        if (link.interior) draw("portal", x, H, end - 6.4, width);
      }
      // Both decks are level. Only the removable launch wedges on the landing tilt.
      if (!link.interior) {
        const base = rows[row.i + 1].y;
        for (const side of [-1, 1]) {
          const X = x + side * (width / 2 - 0.48);
          for (const offset of [1, 4.8]) {
            draw("shore", X, base, end - offset, side);
            box(X, base + 9, end - offset, 0.46, 18, 0.46);
          }
        }
        for (const dy of [0, -6]) {
          const Y = link.from + dy;
          box(x, Y - 0.2, end - 3, width, 0.4, 6);
          draw("landing", x, Y, end - 3, width);
          const tilt = 0.135;
          box(x, Y + 0.16, end - 4, width - 1.6, 0.22, 4, staticBody, tilt);
          draw("lip", x, Y + 0.16, end - 4, width - 1.6, tilt);
        }
      }
      for (let j = 0; j < 12; j++) {
        const y = link.from,
          z = start - (span * (j + 0.5)) / 12,
          length = span / 12,
          angle = 0;
        for (const dy of [0, -6])
          box(
            x,
            y + dy - 0.18,
            z,
            width,
            0.36,
            length + 0.035,
            staticBody,
            angle,
          );
        for (const side of [-1, 1])
          box(
            x + side * (width / 2 - 0.11),
            y - 2.5,
            z,
            0.22,
            7.1,
            length + 0.14,
            staticBody,
            angle,
          );
        draw("link", x, y, z, width, length, angle, j, link.style);
      }
    }
  }
  // Excavation: the basement carries straight through under the yard, then rises at the far end.
  solid(0, -6.5, -2960, 260, 1, 220, 0x696c69);
  for (const side of [-1, 1]) {
    solid(side * 77, -0.4, -2960, 106, 0.8, 220, 0x858681);
    solid(side * 76, -0.4, -3090, 108, 0.8, 40, 0x858681);
    for (let k = 0; k < 12; k++)
      solid(side * 25, -3, -2860 - k * 18, 1, 6, 1, 0xbe9c52);
    for (let k = 0; k < 9; k++)
      solid(
        side * (64 + 8 * (k % 2)),
        1.6,
        -2874 - k * 26,
        9,
        3.2,
        17,
        k % 2 ? 0x9d4b31 : 0x334756,
      );
  }
  solid(0, -0.4, -3010, 48, 0.8, 120, 0x868073);
  solid(0, -0.4, -2874, 48, 0.8, 48, 0x868073);
  for (const [Z, angle] of [
    [-2924, -Math.atan(6 / 52)],
    [-3090, Math.atan(6 / 40)],
  ]) {
    const length = Math.hypot(6, Z === -2924 ? 52 : 40);
    box(0, -3.26, Z, 48, 0.52, length, staticBody, angle);
    draw("ramp", 0, -3.26, Z, 48, 0.52, length, angle);
  }
  solid(0, -0.6, -3170, 260, 1.2, 120, 0x8c887e);
  for (const s of [-1, 1]) solid(s * 74, 3, -3210, 130, 6, 2, 0x635f52);
  solid(0, 7, -3210, 22, 1, 2, 0xf59827);
  for (let i = 0; i < 5; i++) {
    let x = (i - 2) * 15 + 7.5,
      B = body(x, 360.92, 36 + i * 2);
    B.enableCcd(true);
    box(0, 0, 0, 1.96, 0.74, 4.25, B, 0, 1250);
    B.setAngularDamping(3.6);
    cars.push({
      B,
      i,
      lane: i - 2,
      caution: (i + seed) % 3 === 0,
      row: 0,
      speed: 22.4 + r() * 0.8,
      display: draw("car", i),
      jumps: 0,
      contact: false,
    });
  }
  let time = 0;
  function drive(c, input) {
    if (c.out || c.finish) return;
    const B = c.B,
      p = B.translation(),
      u = B.linvel(),
      q = B.rotation();
    let row = rows[c.row];
    const ride = lifts.find((l) => {
      if (abs(p.x - l.X) > 3.95) return false;
      const t = l.B.translation();
      return abs(p.z - t.z) < 5 && abs(p.y - t.y - 1.1) < 0.55;
    });
    if (c.row < 20 && p.z < row.z - 75) {
      row = rows[++c.row];
      c.jumps++;
      c.choice = false;
    }
    if (p.z < (c.best ?? 100) - 1) {
      c.best = p.z;
      c.last = time;
    }
    if ((!input && time - c.last > 12) || p.y < row.y - 32 || p.y < -16) {
      c.out = true;
      return;
    }
    if (p.z < -3211 && abs(p.x) < 9) {
      c.finish = time;
      return;
    }
    if (!c.choice && p.z < row.z + (row.lower ? 57 : 31)) {
      c.choice = true;
      const lanes = [...row.launch.keys()].filter(
        (k) => abs(k - c.lane) <= 2 && !row.launch.get(k).broken,
      );
      if (lanes.length) {
        const current = c.lane;
        let best = Infinity;
        for (const k of lanes) {
          let cost =
            r() * 1.1 +
            abs(k - current) * (c.caution ? 4.2 : 2.8) +
            cars.filter((b) => b !== c && b.lane === k && !b.out).length * 4 +
            (row.launch.get(k).weak ? 1 : 0);
          if (cost < best) {
            best = cost;
            c.lane = k;
          }
        }
      }
    }
    const target =
      row.lower && p.z < row.z - 16
        ? (row.launch.get(c.lane)?.exit ?? 0)
        : row.i === 20
          ? p.z < -3111
            ? clamp(c.lane * 15 + 7.5, 5)
            : p.z < -2850
              ? abs(c.lane * 15 + 7.5) < 23
                ? clamp(c.lane * 15 + 7.5, 8)
                : Math.sign(c.lane) * 39
              : c.lane * 15 + 7.5
          : (row.launch.get(c.lane)?.x ?? c.lane * 15 + 7.5);
    let count = 0;
    for (const a of [-0.79, 0.79])
      for (const b of [-1.5, 1.5]) {
        const at = v(a, 0, b).applyQuaternion(q).add(p),
          dir = v(0, -1, 0).applyQuaternion(q);
        const hit = w.castRay(
          new R.Ray(at, dir),
          0.99,
          true,
          undefined,
          undefined,
          undefined,
          B,
        );
        if (!hit) continue;
        count++;
        let vel = B.velocityAtPoint(at);
        let force = max(
          0,
          min(52000, (0.93 - hit.timeOfImpact) * 30000 + dir.dot(vel) * 3900),
        );
        B.applyImpulseAtPoint(dir.multiplyScalar(-force * dt), at, true);
      }
    c.contact = !!count;
    if (ride && input && !input.gas && !input.turn) {
      const velocity = ride.B.linvel();
      B.applyImpulse(v(-u.x, 0, velocity.z - u.z).multiplyScalar(390), true);
      c.last = time;
      return;
    }

    if (count) {
      const f = v(0, 0, -1).applyQuaternion(q),
        dx = input ? input.turn * 8 : target - p.x,
        desired = clamp(dx * 0.07, 0.45);
      let speed = c.speed;
      if (row.links.some((b) => b.lane === c.lane) && p.z < row.z + 29)
        speed = 10;
      if (row.lower) speed = row.garage ? 12 : 10;
      if (row.i === 20) speed = 7.2;
      if (input) speed = input.gas * 24;
      B.applyImpulse(
        v(
          clamp(dx * 4 - u.x * 3, 9),
          0,
          clamp((-speed - u.z) * 3, input ? 10 : 6),
        ).multiplyScalar(dt * 1250),
        true,
      );
      B.applyTorqueImpulse(
        v(0, (f.x - desired) * 18500 - B.angvel().y * 6800, 0).multiplyScalar(
          dt,
        ),
        true,
      );
    }
    for (const d of decks) {
      if (abs(p.z - d.z) > 7 || abs(p.x - d.x) > 7) continue;
      if (d.weak && !d.broken && abs(p.y - d.y) < 1.9 && p.z < d.z + 2)
        knock(d, d.legs[0]);
      for (const l of d.legs)
        if (
          !l.down &&
          abs(p.x - l.X) < 1.35 &&
          abs(p.z - l.Z) < 2.5 &&
          p.y < d.y + 1.1 &&
          p.y > d.y
        )
          knock(d, l);
    }
    for (const [key, g] of panes)
      if (
        abs(p.x - g.X) < 5 &&
        abs(p.z - g.Z) < 2.4 &&
        abs(p.y - g.y) < 3 &&
        abs(u.z) > 6
      ) {
        w.removeCollider(g.pane, true);
        panes.delete(key);
        if (g.display) g.display.visible = false;
        for (let a = -2; a <= 2; a++) {
          let D = body(g.X + a * 1.8, g.y + 2.4, g.Z);
          box(0, 0, 0, 1.78, 4.7, 0.08, D, 0, 35);
          D.setLinvel(v(a, 2, -7 + r() * 4), true);
          parts.push({ B: D, display: draw("pane", 0, 0, 0, 1.78) });
        }
      }
  }
  function step(input) {
    time += dt;
    for (const lift of lifts) {
      const { X, Z, y, end, B, crane } = lift,
        period = crane ? 22 : 16,
        phase = time % period;
      const t = Math.min(phase, period - phase),
        u = Math.min(1, Math.max(0, (t - 3) / (period / 2 - 5))),
        f = u * u * (3 - 2 * u);
      B.setNextKinematicTranslation(v(X, y - 0.22 - 18 * f, Z + (end - Z) * f));
    }
    for (const c of cars) drive(c, input?.i === c.i ? input : null);
    for (const d of decks)
      if (d.broken === 1) {
        // Single surviving brace now carries both half-decks plus live wheel loads.
        const load =
          1800 +
          1250 *
            cars.filter((c) => {
              const p = c.B.translation();
              return (
                c.contact &&
                abs(p.x - d.x) < 6 &&
                abs(p.z - d.z) < 5 &&
                abs(p.y - d.y) < 2
              );
            }).length;
        const stress = load / (d.weak ? 1470 : 2450);
        d.fatigue += dt * max(0, stress ** 4 - 1);
        if (d.fatigue >= 1)
          knock(
            d,
            d.legs.find((l) => !l.down),
          );
      }
    for (const m of machines) {
      const t = time * 0.32 + m.phase;
      m.A.setNextKinematicTranslation(
        v(
          m.x + 16 * (sin(t) - sin(m.phase)) * 0.65,
          m.y + 33 + 2.7 * (sin(t * 0.71) - sin(m.phase * 0.71)),
          m.z,
        ),
      );
    }
    w.step();
  }
  return {
    step,
    cars,
    parts,
    lifts,
    machines,
    rows,
    decks,
    w,
    get time() {
      return time;
    },
  };
}
