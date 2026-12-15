import { shards } from "./ice-break.js";
import { Delaunay } from "d3-delaunay";
import { Vector3 as V } from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { createNoise2D } from "simplex-noise";
const { sin, cos, abs, min, max, hypot, PI } = Math,
  clip = (x, a = 0, b = 1) => max(a, min(b, x)),
  v = (...a) => new V(...a),
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const finish = 3900,
  dt = 1 / 30;
export function ocean(seed) {
  const r = createRng(seed).float,
    N = createNoise2D(r),
    points = [],
    cars = [],
    pod = [],
    floes = [],
    events = [],
    waves = [],
    cliffs = [],
    stats = { failures: 0, strikes: 0, miss: 0, calving: 0 },
    dirty = new Set();
  let time = 0,
    tick = 0,
    revision = 0;
  for (let z = -4040; z < 100; z += 19)
    for (let x = -620; x < 620; x += 19)
      points.push([x + r() * 19, z + r() * 19]);
  const net = Delaunay.from(points),
    diagram = net.voronoi([-620, -4050, 630, 130]);
  let last = 0;
  function at(x, z) {
    last = net.find(x, z, last);
    return ice[last];
  }
  function cave(x, z) {
    return z < -1210 && z > -1930 && abs(x + 124) < 145;
  }
  function shelter(x, z) {
    return cave(x, z) || (abs(z + 2820) < 95 && abs(x) < 90);
  }
  function storm(x, z) {
    return shelter(x, z)
      ? 0
      : clip(
          0.08 +
            clip((-z - 450) / 3400) *
              (0.78 + 0.2 * sin(time * 0.12 + x * 0.01 + z * 0.008)) +
            0.16 * N(x * 0.003 - time * 0.013, z * 0.004) +
            0.19 * clip((-z - 3210) / 450),
        );
  }
  function wall(x, z, a, b, h) {
    cliffs.push({ x, z, a, b, h });
  }
  for (let i = 0; i < 68; i++)
    for (const s of [-1, 1])
      wall(
        s * (462 + 80 * N(i * 0.14, s)),
        40 - i * 61,
        85 + r() * 54,
        60 + r() * 68,
        65 + r() * 160,
      );
  for (let i = 0; i < 20; i++) {
    let z = -575 - i * 66;
    for (let j = -2; j <= 2; j++)
      if (r() < 0.68)
        wall(
          j * 135 + 35 * sin(i * 0.38 + j),
          z,
          18 + r() * 18,
          32 + r() * 30,
          33 + r() * 105,
        );
  }
  for (let i = 0; i < 11; i++)
    for (let j = -1; j <= 1; j++)
      if (j || i % 4)
        wall(
          -120 + 146 * j + 16 * sin(i),
          -1230 - i * 68,
          23 + r() * 18,
          49,
          56 + r() * 60,
        );
  for (let i = 0; i < 12; i++)
    wall(177 + 38 * sin(i * 0.54), -1760 - i * 63, 57, 72, 110 + r() * 98);
  const ice = points.map(([x, z], i) => {
    const q = N(x * 0.013, z * 0.013),
      n = N(x * 0.029, z * 0.029),
      snow = clip(0.28 + N(x * 0.008, z * 0.008) * 0.34),
      stable = z > -65 || z < -3820 || (shelter(x, z) && !cave(x, z)),
      thick = stable ? 3 : clip(0.87 + q * 0.81 + n * 0.27, 0.16, 2.1),
      blocked = cliffs.some(
        (g) => ((x - g.x) / g.a) ** 2 + ((z - g.z) / g.b) ** 2 < 1.14,
      ),
      open = !stable && !blocked && q < -0.56 && n < -0.13;
    return {
      i,
      x,
      z,
      poly: diagram.cellPolygon(i).slice(0, -1),
      near: [...net.neighbors(i)],
      snow,
      thick,
      stable,
      blocked,
      open,
      damage: open ? 1 : 0,
      stress: 0,
      stage: open ? 3 : 0,
      cost: Infinity,
      slush: snow < 0.16 && thick < 0.72,
    };
  });
  const order = ice.slice().sort((a, b) => a.z - b.z);
  function routes() {
    for (const p of order)
      p.cost = p.z < -finish && abs(p.x) < 19 ? 0 : Infinity;
    for (let pass = 0; pass < 3; pass++) {
      for (const p of order) {
        if (p.blocked) continue;
        for (const j of p.near) {
          const q = ice[j];
          if (q.blocked || q.cost >= p.cost) continue;
          let score =
            q.cost +
            dist(p, q) *
              (1 +
                q.damage * 2 +
                max(0, 0.68 - q.thick) +
                (q.slush ? 0.25 : 0)) +
            (q.open ? 220 : 0);
          if (score < p.cost) {
            p.cost = score;
            p.next = q;
          }
        }
      }
      order.reverse();
    }
    order.reverse();
  }
  routes();
  // Flood from the fixed shore and glacier anchors, not from the racer positions.
  function connectivity() {
    const queue = [];
    for (const a of ice) {
      a.anchored = !a.open && (a.stable || a.blocked);
      if (a.anchored) queue.push(a);
    }
    for (let i = 0; i < queue.length; i++)
      for (const j of queue[i].near) {
        const a = ice[j];
        if (!a.open && !a.anchored) {
          a.anchored = true;
          queue.push(a);
        }
      }
    for (const a of ice) if (!a.open && !a.anchored) hit(a, 10);
  }
  function chunk(p, poly, kick, origin = p) {
    const x = poly.reduce((n, a) => n + a[0], 0) / poly.length,
      z = poly.reduce((n, a) => n + a[1], 0) / poly.length;
    const f = {
      poly: poly.map((a) => [a[0] - x, a[1] - z]),
      source: p,
      p: v(x, 0.2, z),
      v: v((x - origin.x) * 0.39, kick * (0.4 + r()), (z - origin.z) * 0.39),
      spin: v(r() - 0.5, r() - 0.5, r() - 0.5),
      rot: v(),
      radius: max(
        1,
        Math.sqrt(
          (abs(
            poly.reduce((n, [u, w], i) => {
              let a = poly[(i + 1) % poly.length];
              return n + u * a[1] - w * a[0];
            }, 0),
          ) *
            0.5) /
            PI,
        ) * 0.83,
      ),
      load: 0,
    };
    floes.push(f);
    return f;
  }
  function hit(p, energy, force = 0, direction, origin) {
    if (!p || p.open || p.stable || p.blocked) return;
    p.damage += energy / (0.24 + p.thick ** 1.55);
    let stage =
      p.damage >= 1 ? 3 : p.damage > 0.58 ? 2 : p.damage > 0.19 ? 1 : 0;
    if (stage <= p.stage) return;
    if (direction && p.axis === undefined) {
      const angle = Math.atan2(direction.z, direction.x);
      p.axis = p.poly.reduce((best, [x, z], i) => {
        const a = p.poly[best];
        return cos(angle - Math.atan2(z - p.z, x - p.x)) >
          cos(angle - Math.atan2(a[1] - p.z, a[0] - p.x))
          ? i
          : best;
      }, 0);
    }
    p.stage = stage;
    dirty.add(p);
    events.push({ p, stage });
    for (const j of p.near) ice[j].stress += stage === 3 ? 0.13 : 0.025;
    if (stage === 3) {
      p.open = true;
      stats.failures++;
      const split = force > 3 || p.thick < 0.56;
      if (split) {
        for (const poly of shards(p, origin, createRng(seed ^ p.i).float))
          chunk(p, poly, force, origin);
      } else chunk(p, p.poly, force);
    }
  }
  function blast(pos, power) {
    const a = at(pos.x, pos.z);
    hit(a, power, 7, undefined, pos);
    for (const j of a.near)
      hit(
        ice[j],
        power * 0.65 * clip(1 - dist(ice[j], pos) / 39),
        4,
        v(ice[j].x - pos.x, 0, ice[j].z - pos.z),
        pos,
      );
    waves.push({ p: pos.clone(), age: 0, power });
  }
  for (let i = 0; i < 5; i++)
    cars.push({
      i,
      p: v((i - 2) * 14, 0.24, 15 + i * 6),
      v: v(),
      mass: 1 + r() * 0.5,
      max: 11.6 + r() * 2.3,
      side: (i - 2) * 46,
      signal: 0,
      air: 0,
      reserve: 15,
    });
  for (let i = 0; i < 4; i++)
    pod.push({
      i,
      p: v((i - 1.5) * 44, -13 - i * 4, -120 - i * 206),
      v: v(0, 0, -3),
      mode: "patrol",
      phase: i,
      wait: 0,
      role: i,
      energy: 1,
    });
  const fronts = Array.from({ length: 9 }, (_, i) => ({
    p: v(111 + 34 * sin(i * 0.54), 69 + r() * 53, -1800 - i * 77),
    v: v(),
    stress: r() * 0.5,
    angle: 0,
    size: 11 + r() * 15,
  }));
  function buoyancy() {
    const bins = new Map();
    for (const f of floes) {
      const { p, v: u, rot, spin } = f;
      const wave = 0.11 * sin(p.x * 0.15 + time * 1.4 + p.z * 0.23);
      u.y += clip((0.16 + wave - p.y) * 10 - u.y * 2.1 - f.load, -16, 14) * dt;
      f.load = 0;
      spin.x += (-sin(rot.x) * 3 - spin.x * 1.6) * dt;
      spin.z += (-sin(rot.z) * 3 - spin.z * 1.6) * dt;
      spin.y *= 0.99;
      rot.addScaledVector(spin, dt);
      u.x += (0.18 + wave - u.x) * dt * 0.58;
      u.z *= 0.983;
      p.addScaledVector(u, dt);
      if (!at(p.x, p.z).open && p.y < 0.6) {
        u.x += (f.source.x - p.x) * dt * 0.56;
        u.z += (f.source.z - p.z) * dt * 0.56;
      }
      const bx = Math.floor(p.x / 24),
        bz = Math.floor(p.z / 24);
      for (let a = bx - 1; a <= bx + 1; a++)
        for (let b = bz - 1; b <= bz + 1; b++) {
          for (const g of bins.get(a * 1000 + b) || []) {
            const d = dist(p, g.p);
            if (d < 0.01 || d > f.radius + g.radius || abs(p.y - g.p.y) > 1.5)
              continue;
            const j = ((f.radius + g.radius - d) * dt * 1.8) / d,
              dx = (p.x - g.p.x) * j,
              dz = (p.z - g.p.z) * j;
            u.x += dx;
            u.z += dz;
            g.v.x -= dx;
            g.v.z -= dz;
          }
        }
      const k = bx * 1000 + bz;
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(f);
    }
  }
  function speedJump(c) {
    return (
      c.v.length() > 7 && at(c.p.x + c.v.x * 0.38, c.p.z + c.v.z * 0.38).open
    );
  }
  function drive(c) {
    if (c.finish) return;
    const { p, v: u } = c;
    if (c.out) {
      if (c.stranded) return;
      u.multiplyScalar(0.965);
      u.y -= 0.085;
      p.addScaledVector(u, dt);
      p.y = max(-156, p.y);
      return;
    }
    if (p.z < (c.best ?? 200) - 4) {
      c.best = p.z;
      c.last = time;
    }
    if (time - c.last > 42) {
      c.stranded = true;
      c.out = true;
      return;
    }
    let a = at(p.x, p.z),
      wind = storm(p.x, p.z);
    if (tick % 9 === c.i || !c.dir) {
      let best = Infinity,
        angle = 0;
      const range = 14 + 48 * (1 - wind ** 3);
      for (let k = -9; k <= 9; k++) {
        const theta = k * 0.155,
          dx = sin(theta),
          dz = -cos(theta);
        let score = abs(theta) * 3;
        for (let h = 5; h <= range; h += 6) {
          const q = at(p.x + dx * h, p.z + dz * h);
          if (q.blocked) score += 2000 / h;
          if (q.open) score += 580 / h;
          score += q.damage * 1.3 + max(0, 0.55 - q.thick) * 0.7;
          if (h + 6 > range)
            score +=
              (q.cost - a.cost) * 0.22 +
              abs(p.x + dx * h - c.side * clip((finish + p.z) / 500)) * 0.086;
        }
        for (const other of cars)
          if (
            other !== c &&
            !other.out &&
            hypot(other.p.x - p.x - dx * 8, other.p.z - p.z - dz * 8) < 8
          )
            score += 18;
        if (score < best) {
          best = score;
          angle = theta;
        }
      }
      if (time - c.last > 4 && a.next)
        angle = Math.atan2(a.next.x - p.x, p.z - a.next.z);
      if (p.z < -3790) angle = Math.atan2(-p.x, max(10, finish + p.z - 15));
      c.dir = v(sin(angle), 0, -cos(angle));
    }
    let ground = 0.24,
      traction = a.slush ? 0.44 : 1;
    if (!a.open && p.y < 0.4 && u.y === 0 && speedJump(c)) {
      u.y = 6.9;
    }
    if (a.open) {
      const f = floes.find(
        (f) =>
          dist(f.p, p) < f.radius &&
          abs(f.rot.x) + abs(f.rot.z) < 1.65 &&
          f.p.y < p.y + 0.95,
      );
      ground = -12;
      if (f) {
        const x = p.x - f.p.x,
          z = p.z - f.p.z;
        ground = f.p.y + x * sin(f.rot.z) - z * sin(f.rot.x);
        f.spin.x += (z * dt * c.mass) / f.radius;
        f.spin.z -= (x * dt * c.mass) / f.radius;
        f.load += (c.mass * 6) / f.radius;
        traction = 0.27;
      }
    }
    const speed = hypot(u.x, u.z),
      brake = max(0, speed - c.max * traction);
    c.signal =
      (speed * (1 + brake * 0.1 + a.damage)) / (1 + a.snow + a.thick * 0.25);
    if (p.y <= ground + 0.15 && u.y <= 0) {
      hit(
        a,
        dt * c.mass * (0.058 + speed * 0.0026 + brake * 0.018) +
          max(0, -u.y - 2) * 0.11,
        0,
        u,
      );
      p.y = ground;
      u.y = 0;
      const desired = c.dir
        .clone()
        .multiplyScalar(c.max * (1 - 0.35 * wind) * (a.slush ? 0.62 : 1));
      u.lerp(desired, dt * traction * (2.4 - wind));
      u.x += wind ** 2 * dt * 3 * sin(time * 0.36);
    } else if (p.y < -0.26 && c.reserve > 0) {
      c.reserve -= dt;
      u.y += dt * (-12 * (p.y + 0.28) - u.y * 4);
      u.x += (c.dir.x * 6 - u.x) * dt;
      u.z += (c.dir.z * 6 - u.z) * dt;
    } else u.y -= 9.81 * dt;
    for (const w of waves) {
      let d = dist(w.p, p);
      if (abs(d - w.age * 19) < 2 && d > 1) {
        u.x += ((p.x - w.p.x) / d) * w.power * 0.54;
        u.y += w.power * 0.42;
      }
    }
    if (at(p.x + u.x * dt, p.z + u.z * dt).blocked) {
      u.z = 0;
      u.x = p.x > a.x ? 4 : -4;
    }
    p.addScaledVector(u, dt);
    if (p.y < -2.2) {
      c.out = true;
    }
    if (p.z < -finish && abs(p.x) < 15) c.finish = time;
  }
  function hunt(o) {
    const { p, v: u } = o;
    o.wait -= dt;
    o.phase += dt * (1.6 + u.length() * 0.19);
    if (o.mode === "strike" || p.y > 0) {
      u.y -= 9.81 * dt;
      p.addScaledVector(u, dt);
      if (!o.impacted && p.y > -4) {
        o.impacted = true;
        stats.strikes++;
        blast(p, 1.7 + o.energy);
        for (const f of floes)
          if (dist(f.p, p) < 10) {
            f.spin.x += 2.9;
            f.v.y += 4;
          }
        for (const c of cars)
          if (!c.out && dist(c.p, p) < 8) {
            c.v.y += 7;
            c.v.x += (c.p.x - p.x) * 1.2;
          }
      }
      if (u.y < 0 && p.y < -5) {
        if (!o.impacted) stats.miss++;
        o.mode = "recover";
        o.wait = 30 + r() * 27;
        o.energy = 0.2;
        o.memory = null;
      }
      return;
    }
    o.energy = min(1, o.energy + dt * 0.038);
    if (o.wait <= 0 && tick % 15 === o.i) {
      let best = 0;
      for (const c of cars) {
        if (c.out || c.finish) continue;
        let d = dist(c.p, p);
        if (d > c.signal * 26 + 40) continue;
        let score =
          c.signal /
          (d + 20) /
          (1 + pod.filter((b) => b !== o && b.memory?.id === c.i).length);
        if (score > best) {
          best = score;
          o.memory = { id: c.i, p: c.p.clone(), v: c.v.clone(), age: 0 };
        }
      }
    }
    let goal = v(
        p.x + sin(time * 0.083 + o.i) * 24,
        -22,
        -170 - o.i * 240 + cos(time * 0.08) * 100,
      ),
      speed = 4;
    if (o.wait > 0) {
      goal = v(p.x + 18 * sin(o.phase * 0.1), -28, p.z - 45);
      speed = 11;
    } else if (o.memory) {
      const m = o.memory;
      m.age += dt;
      if (m.age > 9) o.memory = null;
      const role = (o.i + Math.floor(time / 23)) % 4;
      o.role = role;
      const lead = clip(dist(m.p, p) / 19, 1.4, 6);
      goal = m.p.clone().addScaledVector(m.v, lead + m.age);
      goal.y = role === 0 ? -8 : -17;
      if (role === 2) goal.x += 14;
      speed = 17 + role;
      o.mode = ["stalk", "intercept", "flank", "ambush"][role];
      if (
        dist(goal, p) < 19 &&
        role &&
        p.y < -10 &&
        o.energy > 0.7 &&
        !at(goal.x, goal.z).stable &&
        at(goal.x, goal.z).thick < 1.48
      ) {
        o.mode = "strike";
        o.impacted = false;
        u.y = 19 + r() * 4;
        u.x = clip(goal.x - p.x, -10, 10);
        u.z = clip(goal.z - p.z, -13, 13);
        return;
      }
    }
    const dv = goal
      .sub(p)
      .normalize()
      .multiplyScalar(speed)
      .sub(u)
      .clampLength(0, dt * 7);
    u.add(dv);
    p.addScaledVector(u, dt);
    p.y = min(p.y, -5);
  }
  // Loose slab runout on the calving front. Conserve inertia as the slope flattens.
  const slides = fronts.map((b, i) => ({
    b,
    stress: 0,
    blocks: [],
    side: sin(i * 3.8),
  }));
  function slide(a) {
    const b = a.b;
    if (!a.blocks.length) {
      a.stress += dt * (0.001 + storm(b.p.x, b.p.z) * 0.0025);
      if (a.stress < 0.66 && b.stress < 0.97) return;
      for (let i = 0; i < 33; i++)
        a.blocks.push({
          p: v(b.p.x + 9 * sin(i), b.p.y * 0.79, b.p.z + 13 * cos(i * 7.3)),
          v: v(-i * 0.15, 0, 5 * sin(i * 6.7)),
          size: 1.3 + 1.7 * cos(i) ** 2,
          rest: false,
        });
      a.origin = b.p.clone();
    }
    for (const m of a.blocks) {
      if (m.rest) continue;
      const { p, v: u, size } = m;
      u.y -= 9.81 * dt;
      p.addScaledVector(u, dt);
      const gradient = 0.85,
        base = a.origin.y * 0.8 + gradient * (p.x - a.origin.x),
        H = Math.max(0, base) + size * 0.42;
      if (p.y < H) {
        p.y = H;
        if (base > 0) {
          u.x = (u.x + gradient * u.y) / (1 + gradient ** 2);
          u.y = u.x * gradient;
          u.z += N(p.x * 0.09, p.z * 0.09) * 5 * dt;
        } else {
          if (u.y < -3) hit(at(p.x, p.z), size * 0.18, 1);
          u.y = 0;
          u.x *= 0.978;
          u.z *= 0.971;
          if (u.length() < 1) {
            m.rest = true;
            const cell = at(p.x, p.z);
            if (!cell.open && size > 2.4) {
              cell.blocked = true;
              revision = -1;
            }
          }
        }
      }
      for (const c of cars)
        if (!c.out && dist(p, c.p) < size + 1 && abs(p.y - c.p.y) < size + 1) {
          c.v.x += u.x * dt * 2;
          c.v.z *= 0.87;
        }
    }
  }
  function step() {
    time += dt;
    tick++;
    if (tick % 120 === 0 && revision !== stats.failures) {
      connectivity();
      routes();
      revision = stats.failures;
    }
    if (tick % 6 === 0)
      for (const a of ice)
        if (a.stress) {
          const s = a.stress;
          a.stress = 0;
          hit(a, s);
        }
    for (const a of slides) slide(a);
    for (const b of fronts) {
      b.stress += dt * (0.001 + storm(b.p.x, b.p.z) * 0.003);
      if (b.stress < 1) continue;
      if (!b.fell) {
        b.v.x -= dt * 2;
        b.v.y -= dt * 9.81;
        b.angle += dt * 0.37;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < b.size * 0.4) {
          b.fell = true;
          stats.calving++;
          blast(b.p, 4);
          at(b.p.x, b.p.z).blocked = true;
        }
      } else b.p.y += (sin(time) * 0.65 - b.p.y) * dt;
    }
    for (const w of waves) w.age += dt;
    while (waves[0]?.age > 5) waves.shift();
    buoyancy();
    for (const c of cars) drive(c);
    for (const o of pod) hunt(o);
  }
  return {
    ice,
    cars,
    pod,
    cliffs,
    fronts,
    slides,
    events,
    dirty,
    waves,
    stats,
    step,
    storm,
    shelter,
    at,
    hit,
    blast,
    floes,
    get time() {
      return time;
    },
  };
}
