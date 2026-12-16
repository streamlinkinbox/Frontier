import { createRng } from "./rock2/SpatialNoise3D.js";
// Stylised flexible span for gameplay. Distances along the crossing increase towards -Z.
export const length = 2080,
  ds = 16,
  count = length / ds,
  dt = 1 / 60,
  width = 18;
const { sin, cos, min, max, abs, hypot, PI, floor } = Math,
  clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t)),
  fixed = (i) => i === 0 || i === 25 || i === 105 || i === count;
export const laneX = (i) => (i - 2.5) * 6;
const curve = (a, b, c, d, t) =>
  b +
  0.5 *
    t *
    (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function span(seed) {
  const r = createRng(seed).float,
    phase = r() * 6.28,
    sections = [],
    nodes = [],
    cars = [],
    traffic = [],
    events = [];
  let time = 0,
    force = 0,
    storm = 0,
    broken = 0;
  const initial = [-1, -1, seed % 2 ? 1 : -1, seed % 2 ? -1 : 1, 1, 1];
  for (let j = 0; j < 4; j++) {
    const start = Math.round(213 + j * 451 + r() * 48),
      sign = initial[2] * (j % 2 ? 1 : -1);
    sections.push({
      start,
      end: start + 120,
      layout: [0, 0, sign, -sign, 0, 0],
    });
  }
  function route(s, lane) {
    let level = initial[lane];
    for (const a of sections)
      level += 2 * a.layout[lane] * smooth((s - a.start) / 120);
    return level * 4.2;
  }
  for (let i = 0; i <= count; i++) {
    const u = abs(i - 65),
      height = u <= 40 ? 16 + 133 * (u / 40) ** 2 : 149 - (140 * (u - 40)) / 25;
    nodes.push({
      x: 0,
      y: 0,
      roll: 0,
      vx: 0,
      vy: 0,
      vr: 0,
      load: 0,
      torque: 0,
      h: height,
      fixed: fixed(i),
      damage: 0,
      free: false,
      cables: [-1, 1].map((side) => ({
        side,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        wear: 0,
        tension: 1,
        cut: false,
        age: 0,
        fall: 0,
      })),
    });
  }
  function sample(s, key) {
    const u = clamp(s / ds, 0, count - 0.00001),
      i = floor(u);
    // Do not interpolate through a fracture or borrow tangents from debris.
    const left = nodes[i],
      right = nodes[i + 1];
    if (left.free !== right.free) return (u - i < 0.5 ? left : right)[key];
    const prev = nodes[max(0, i - 1)],
      next = nodes[min(count, i + 2)];
    return curve(
      (prev.free === left.free ? prev : left)[key],
      left[key],
      right[key],
      (next.free === right.free ? next : right)[key],
      u - i,
    );
  }
  function point(s, x, h = 0) {
    const a = sample(s, "roll");
    return [
      sample(s, "x") + x * cos(a) - h * sin(a),
      sample(s, "y") + h * cos(a) + x * sin(a),
      length / 2 - s,
    ];
  }
  function gap(s) {
    return nodes[clamp(Math.round(s / ds), 0, count)].free;
  }
  for (let i = 0; i < 5; i++) {
    const lane = 1 + (i % 4);
    cars.push({
      i,
      lane,
      x: laneX(lane),
      s: 34 - (i === 4 ? 23 : i * 3),
      speed: 0,
      max: 23 + r() * 6,
      dir: 1,
      vx: 0,
      tilt: 0,
      slip: 0,
    });
  }
  for (let j = 0; j < 31; j++) {
    let lane = j % 2 ? 0 : 5;
    traffic.push({
      i: j,
      lane,
      x: laneX(lane),
      s: 30 + j * 65 + r() * 25,
      speed: 14 + r() * 7,
      dir: -1,
      vx: 0,
      tilt: 0,
    });
  }
  const all = cars.concat(traffic);
  function physics() {
    const front = sin(time * 0.44 + phase);
    storm = 0.44 + 0.69 * smooth(time / 88) + 0.11 * front + force;
    force = max(0, force - dt * 0.24);
    // Tension-only hangers couple the two main cable strings to deck heave and twist.
    for (let i = 1; i < count; i++) {
      const a = nodes[i - 1],
        b = nodes[i],
        c = nodes[i + 1];
      if (b.fixed) continue;
      const envelope = 0.52 + 0.48 * sin((i * PI) / count) ** 2,
        wind =
          storm *
          envelope *
          (sin(time * 1.17 + i * 0.047 + phase) +
            0.37 * sin(time * 2.14 - i * 0.14));
      let lift = 0,
        moment = 0,
        pull = 0;
      for (let k = 0; k < 2; k++) {
        const wire = b.cables[k],
          side = wire.side,
          prev = a.cables[k],
          next = c.cables[k],
          edgeY = b.y + side * width * sin(b.roll),
          edgeX = b.x + side * width * (cos(b.roll) - 1);
        const stretch = hypot(b.h + wire.y - edgeY, wire.x - edgeX) - b.h;
        const tension = wire.cut
          ? 0
          : max(
              0,
              1 +
                0.145 * stretch +
                0.035 * (wire.vy - b.vy - side * width * b.vr),
            );
        wire.tension = tension;
        if (!wire.cut) {
          wire.wear += dt * max(0, tension - 1.27) ** 2 * 1.45;
          if (wire.wear > 1) {
            wire.cut = true;
            broken++;
            events.push({ i, side, time });
          }
        } else {
          wire.age += dt;
          wire.fall = min(b.h, wire.fall + dt * min(30, 3 + wire.fall * 3));
        }
        const lateral = (tension * (wire.x - edgeX)) / max(6, b.h);
        wire.vx +=
          dt *
          (13 * (prev.x + next.x - 2 * wire.x) -
            0.6 * wire.vx -
            0.37 * wire.x +
            wind * 1.4 -
            lateral * 3);
        wire.vy +=
          dt *
          (15 * (prev.y + next.y - 2 * wire.y) -
            0.78 * wire.vy -
            0.64 * wire.y +
            2.65 * (1 - tension));
        lift += 4.905 * tension;
        moment += 0.24 * side * tension;
        pull += 4.905 * lateral;
      }
      // A severed panel has inertia but no elastic return to the roadway.
      if (b.free) {
        const submerged = b.y < -68;
        b.vy = (b.vy - 9.81 * dt) * Math.exp(-(submerged ? 4 : 0.045) * dt);
        b.vx *= Math.exp(-(submerged ? 5 : 0.18) * dt);
        b.vr *= Math.exp(-(submerged ? 6 : 0.22) * dt);
        b.load = b.torque = 0;
        continue;
      }
      const bend = (key) =>
        (a.free !== b.free ? b[key] : a[key]) +
        (c.free !== b.free ? b[key] : c[key]) -
        2 * b[key];
      b.vx +=
        dt * (wind * 3.85 + pull + 10 * bend("x") - 0.41 * b.vx - 0.25 * b.x);
      b.vy +=
        dt *
        (lift - 9.81 + 15 * bend("y") - 0.44 * b.vy + wind * 1.92 - b.load);
      b.vr +=
        dt *
        (wind * 0.31 +
          moment +
          12 * bend("roll") -
          0.49 * b.vr -
          0.46 * b.roll +
          b.torque);
      b.load = b.torque = 0;
      if (b.cables.some((w) => w.cut)) {
        const unsupported = b.cables.every((w) => w.cut);
        const drag = Math.exp(-dt * (unsupported ? 1.6 : 0.56));
        b.vr *= drag;
        b.vx *= drag;
        b.damage +=
          dt *
          ((unsupported ? 0.65 : 0.035) +
            abs(b.roll) * 0.38 +
            abs(bend("y")) * 0.032);
        if (b.damage > 1 && !b.free) {
          b.free = true;
          for (const w of b.cables)
            if (!w.cut) {
              w.cut = true;
              broken++;
            }
        }
      }
    }
    for (const b of nodes) {
      if (b.fixed) continue;
      for (const w of b.cables) {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
      }
      b.y = max(-79, b.y + b.vy * dt);
      b.x += b.vx * dt;
      b.roll = clamp(b.roll + dt * b.vr, -1.2, 1.2);
      if (b.y <= -79) b.vx = b.vy = b.vr = 0;
    }
  }
  const works = [];
  for (let j = 0; j < 9; j++) {
    const at = 126 + j * 224,
      side = j % 2 ? 1 : -1,
      h = j % 2 ? 4.2 : -4.2;
    function place(kind, x, d, radius, mass) {
      works.push({
        kind,
        x: x * side,
        s: at + d + (kind === "roller" ? 19 * sin(j * 1.73) : 0),
        h,
        side,
        radius,
        mass,
        vx: 0,
        vs: 0,
        yaw: 0,
        spin: 0,
        tip: 0,
        drop: 0,
      });
    }
    place("roller", 8.5, 57, 1.55, 1950);
    Object.assign(works.at(-1), { home: at + 57, phase: j * 1.73, travel: 0 });
    place("board", 10, -12, 1.25, 85);
    for (let k = 0; k < 6; k++)
      place("cone", 11 - k * 0.7, -9 + 2.8 * k, 0.32, 7);
    for (let k = 0; k < 3; k++) place("block", 8.7, 10 + k * 5, 1.55, 330);
    place("compressor", 10.4, 28, 1.42, 720);
    place("mast", 7.8, 26, 0.54, 126);
  }
  const lamps = [];
  for (let station = 32; station < length; station += 48) {
    for (const side of [-1, 1, 0]) {
      if (
        !side &&
        (station % 96 !== 32 ||
          sections.some(
            (r) => station >= r.start - 16 && station <= r.end + 16,
          ))
      )
        continue;
      lamps.push({
        s: station,
        x: side * 17.28,
        side: side || ((station - 32) % 192 ? 1 : -1),
        tip: 0,
        rate: 0,
        wear: 0,
        broken: false,
      });
    }
  }
  function moveLamps() {
    for (const l of lamps) {
      const n = nodes[Math.round(l.s / ds)];
      l.wear += dt * max(0, abs(n.roll) * 2 + abs(n.vr) * 0.45 - 0.32);
      if (n.free || n.damage > 0.23 || l.wear > 0.75 + 0.45 * sin(l.s))
        l.broken = true;
      if (l.broken) {
        l.rate += dt * (1.2 + 2.4 * sin(l.tip));
        l.tip = min(1.55, l.tip + dt * l.rate);
      }
    }
  }
  function fracture(station, x) {
    const i = Math.round(station / ds),
      n = nodes[i];
    return (
      !!n &&
      !n.free &&
      abs(x) > 12 &&
      abs(station - i * ds) < 1 &&
      n.damage > 0.65 &&
      n.cables[x < 0 ? 0 : 1].cut
    );
  }
  function moveWorks() {
    for (const b of works) {
      if (b.drop > 0 || gap(b.s) || fracture(b.s, b.x) || abs(b.x) > 18) {
        if (!b.drop) b.origin = point(b.s, b.x, b.h);
        b.drop += dt;
        continue;
      }
      const tilt = sample(b.s, "roll");
      if (b.kind === "roller" && !b.hit) {
        const phase = time * 0.26 + b.phase,
          previous = b.s;
        b.s = b.home + 19 * sin(phase);
        b.vs = (b.s - previous) / dt;
        b.x = b.side * (9.6 + 1.67 * sin(phase * 2));
        b.yaw = -b.side * 0.28 * cos(phase * 2) * cos(phase);
        b.travel += b.s - previous;
        continue;
      }
      const slope = (sample(b.s + 1, "y") - sample(b.s - 1, "y")) * 0.5;
      const grip =
        b.kind === "compressor"
          ? 0.008
          : b.kind === "mast"
            ? 0.025
            : b.mass < 100
              ? 0.06
              : 0.145;
      if (
        b.hit ||
        abs(tilt) > grip ||
        abs(slope) > grip ||
        abs(b.vx) + abs(b.vs) > 0.01
      ) {
        b.vs -= dt * 9.81 * slope;
        if (b.mass < 100)
          b.vx += dt * storm * sin(time * 1.73 + b.s * 0.023) * 1.72;
        b.vx -= dt * 9.81 * sin(tilt);
        b.vx *= 0.977;
        b.vs *= b.kind === "compressor" ? 0.994 : 0.976;
        b.spin *= 0.983;
        b.x += b.vx * dt;
        b.s += b.vs * dt;
        b.yaw += dt * b.spin;
        if (b.hit && b.mass < 150) b.tip = min(1.52, b.tip + dt * 4);
      }
    }
  }
  function drive(o) {
    if (o.finish) return;
    if (o.out) {
      o.fall -= dt * 9.81;
      o.pos[1] = max(-77, o.pos[1] + dt * o.fall);
      o.pos[2] -= dt * o.speed * o.dir;
      return;
    }
    const lane = o.lane;
    let target = laneX(lane);
    const roll = sample(o.s, "roll"),
      sway = sample(o.s, "vx");
    if (o.dir > 0) {
      for (const a of sections)
        if (o.s > a.start - 108 && o.s < a.start - 99 && o.chosen !== a) {
          o.chosen = a;
          let best = Infinity;
          for (let j = 1; j <= 4; j++) {
            if (route(o.s, j) !== route(o.s, lane)) continue;
            const cost =
              abs(j - lane) * 0.41 +
              r() * 1.6 +
              cars.filter(
                (b) => b !== o && !b.out && b.lane === j && abs(b.s - o.s) < 33,
              ).length *
                2;
            if (cost < best) {
              best = cost;
              o.lane = j;
            }
          }
        }
      let speed = o.max * (1 - 0.31 * abs(roll));
      for (const other of all)
        if (
          !other.out &&
          other !== o &&
          other.s > o.s &&
          other.s - o.s < 12 &&
          abs(other.x - o.x) < 2.65
        )
          speed = min(speed, max(3, other.speed - 2));
      o.speed += clamp(speed - o.speed, -7 * dt, 5 * dt);
    }
    const h = route(o.s, lane),
      drift =
        -9.81 * sin(roll) -
        0.49 * sway +
        storm * sin(time * 1.53 + o.s * 0.014) * 2.15;
    o.vx += dt * (drift + clamp((target - o.x) * 3.7 - o.vx * 2.8, -8, 8));
    o.x += o.vx * dt;
    // Open edges: a car leaving a ramp can land on the adjacent slab or fall.
    if (abs(h) < 4.19 && abs(o.x - laneX(lane)) > 3) {
      const next = clamp(Math.round(o.x / 6 + 2.5), 0, 5);
      if (abs(route(o.s, next) - h) < 0.8) o.lane = next;
      else {
        o.out = true;
        o.fall = 0;
        return;
      }
    }
    if (h > 3.9)
      for (const l of lamps) {
        if (abs(l.s - o.s) > 2.26 || o.dir * (l.s - o.s) < 0) continue;
        const along = (l.x - o.x) * l.side;
        if (
          along < -1.16 ||
          along > 1.16 + 8.3 * sin(l.tip) ||
          max(0, along - 1) * cos(l.tip) > 1.65
        )
          continue;
        if (l.last === o) continue;
        l.last = o;
        l.broken = true;
        l.rate = max(l.rate, 1.4);
        o.speed *= 0.79;
        o.vx -= l.side * 1.1;
      }
    for (const b of works) {
      if (
        b.drop ||
        abs(b.h - h) > 1 ||
        abs(b.s - o.s) > b.radius + 2 ||
        abs(b.x - o.x) > b.radius + 1
      )
        continue;
      const closing = o.speed - o.dir * b.vs;
      if (closing < 1 || o.dir * (b.s - o.s) < 0) continue;
      const impulse = (closing * 1.14) / (1 / 1450 + 1 / b.mass),
        side = Math.sign(b.x - o.x) || 1;
      b.hit = true;
      b.vs += (o.dir * impulse) / b.mass;
      b.vx += ((side * impulse) / b.mass) * 0.31;
      b.spin = side * min(6, (impulse / b.mass) * 0.4);
      o.speed -= impulse / 1450;
      o.vx -= (side * impulse) / 3600;
    }
    o.s += dt * o.speed * o.dir;
    const n = nodes[clamp(Math.round(o.s / ds), 0, count)];
    n.load += 0.095;
    n.torque -= o.x * 0.00045;
    o.tilt += dt * 5 * (drift * 0.026 - o.tilt);
    o.pos = point(o.s, o.x, route(o.s, o.lane) + 0.82);
    o.roll = roll + o.tilt;
    const f = point(o.s + 1, o.x, route(o.s + 1, o.lane)),
      b = point(o.s - 1, o.x, route(o.s - 1, o.lane));
    o.pitch = Math.atan2(f[1] - b[1], 2);
    o.yaw =
      Math.atan2(b[0] - f[0] - ((2 * o.vx) / max(3, o.speed)) * o.dir, 2) +
      (o.dir < 0 ? PI : 0);
    if (gap(o.s) || fracture(o.s, o.x) || abs(o.x) > 18 || o.pos[1] < -25) {
      o.out = true;
      o.fall = 0;
    }
    if (o.s > length - 20) o.finish = time;
    if (o.dir < 0 && o.s < 0) o.s = length;
  }
  function step() {
    time += dt;
    physics();
    moveWorks();
    moveLamps();
    for (const o of all) drive(o);
  }
  return {
    step,
    works,
    lamps,
    point,
    nodes,
    cars,
    traffic,
    all,
    sample,
    sections,
    route,
    gap,
    fracture,
    events,
    gust() {
      force = 1.8;
    },
    get time() {
      return time;
    },
    get storm() {
      return storm;
    },
    get broken() {
      return broken;
    },
  };
}
