import { createRng } from "./rock2/SpatialNoise3D.js";
const { sin, cos, hypot, exp, abs, max, min } = Math;
export const dt = 1 / 60,
  distance = 1720;
export function expedition(seed, moon) {
  const r = createRng(seed).float,
    phase = r() * 6,
    craters = [],
    obstacles = [],
    vents = [],
    cars = [],
    sites = [];
  let time = 0;
  const path = (d) =>
    !moon
      ? (seed % 2 ? 1 : -1) *
        (36 * sin(((d - 30) * Math.PI) / 300) + 3 * sin(d * 0.028 + phase))
      : 56 * sin(d * 0.009 + phase) + 22 * cos(d * 0.017 + phase);
  const stations = moon
    ? [
        "LANDING FIELD",
        "HABITAT RIDGE",
        "RIFT BASIN",
        "FAR SIDE ARRAY",
        "CALDERA",
        "RETURN PORT",
      ]
    : [
        "TRANSFER HALL",
        "BIOSPHERE RESERVE",
        "FLORAL GENETICS",
        "ENERGY CENTRE",
        "TURBINE TEST CELL",
        "VEHICLE ASSEMBLY",
      ];
  for (let j = 0; j < 6; j++) {
    const d = (moon ? 90 : 30) + 300 * j;
    for (const side of [-1, 1]) {
      const x = moon
        ? path(d) + side * (107 + 18 * r())
        : side * ([61, 66, 69, 84, 85, 65][j] + r() * 2);
      sites.push({
        j,
        side,
        x,
        d,
        type: (moon
          ? [
              "base",
              "dish",
              "base",
              "farm",
              "vent",
              "vent",
              "dish",
              "base",
              "vent",
              "vent",
              "rocket",
              "base",
            ]
          : [
              "lab",
              "lab",
              "jungle",
              "desert",
              "garden",
              "garden",
              "plant",
              "plant",
              "wind",
              "farm",
              "rocket",
              "lab",
            ])[2 * j + (side + 1) / 2],
      });
    }
  }
  for (let j = 0; j < 36; j++) {
    const d = 40 + r() * 1660,
      x = path(d) + (j % 2 ? 1 : -1) * (23 + r() * 315),
      radius = 11 + r() * 48;
    if (!sites.some((b) => hypot(b.x - x, b.d - d) < radius + 65))
      craters.push({ x, d, radius });
  }
  // Bucket small crater profiles so tyres and the rendered mesh sample the same terrain.
  const pits = new Map(),
    cell = (x, d) => Math.floor(x / 48) + 128 * Math.floor(d / 48);
  if (moon) {
    const rng = createRng(seed ^ 55421).float;
    for (let i = 0; i < 1950; i++) {
      const x = rng() * 900 - 450,
        d = rng() * 2080 - 190,
        radius = 3 + rng() ** 2 * 15;
      if (abs(x - path(d)) < 19 && radius > 9) continue;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const id = cell(x, d) + a + 128 * b;
          if (!pits.has(id)) pits.set(id, []);
          pits.get(id).push({ x, d, radius });
        }
    }
  }
  const terrain = (x, d) => {
    if (!moon) return 0;
    let y =
      2.6 * sin(x * 0.029 + d * 0.018) +
      2 * cos(d * 0.055 - x * 0.014) +
      0.32 * sin(x * 0.23 + d * 0.15) +
      0.16 * cos(x * 0.38 - d * 0.21);
    for (const c of craters) {
      const a = (x - c.x) / c.radius,
        b = (d - c.d) / c.radius;
      if (abs(a) > 1.6 || abs(b) > 1.6) continue;
      const u = Math.sqrt(a * a + b * b);
      y +=
        c.radius *
        (0.093 * exp(-((u - 1) ** 2) * 27) - 0.21 * max(0, 1 - u * u) ** 2);
    }
    for (const c of pits.get(cell(x, d)) || []) {
      const a = x - c.x,
        b = d - c.d,
        L = a * a + b * b;
      if (L > 2 * c.radius * c.radius) continue;
      const u = Math.sqrt(L) / c.radius;
      y +=
        c.radius *
        (0.055 * exp(-((u - 1) ** 2) * 33) - 0.144 * max(0, 1 - u * u) ** 2);
    }
    for (const b of sites) {
      const t = ((x - b.x) ** 2 + (d - b.d) ** 2) / 4900;
      if (t < 1) y *= max(0, min(1, (t - 0.55) * 2.3));
    }
    return y;
  };
  if (moon)
    for (let j = 0; j < 20; j++) {
      const d = 140 + j * 77;
      vents.push({ d, x: path(d) + r() * 22 - 11, phase: r() * 6 });
    }
  const strength = (b) => max(0, sin(time * 1.17 + b.phase)) ** 4;
  for (let i = 0; i < 5; i++) {
    let d = 4 - i * 3,
      x = path(d) + (i - 2) * 4;
    cars.push({
      i,
      x,
      d,
      y: terrain(x, d) + 0.94,
      pace: 23 + r() * 3,
      v: 0,
      vy: 0,
      heading: 0,
      course: 0,
      fuel: 1,
      ground: true,
      checkpoint: 0,
      boost: false,
    });
  }
  function step(input) {
    time += dt;
    for (const c of cars) {
      if (c.finish) continue;
      const manual = input && c.i === 0,
        look = c.d + 23,
        lane = (c.i - 2) * 4 + sin(time * 0.51 + c.i) * 2;
      let heading = Math.atan2(path(look) + lane - c.x, 23);
      const steer = manual
        ? input.turn
        : Math.atan2(sin(heading - c.heading), cos(heading - c.heading));
      c.heading +=
        dt *
        (manual ? steer * 1.55 : max(-1.45, min(1.45, steer * 4))) *
        (c.ground ? 1 : 0.44);
      const target = manual
        ? input.gas * 31
        : c.pace +
          1.9 * sin(time * 0.35 + c.i * 6.17 + phase * c.i) -
          abs(steer) * 4;
      // In vacuum turning the chassis does not redirect existing momentum.
      if (c.ground || !moon) {
        c.v += max(-15 * dt, min(9 * dt, target - c.v));
        c.course = c.heading;
      } else if (c.boost) c.course += dt * steer * 0.31;
      const previous = c.d;
      c.x += sin(c.course) * c.v * dt;
      c.d += cos(c.course) * c.v * dt;
      for (const b of obstacles) {
        const dx = c.x - b.x,
          dd = c.d - b.d;
        if (abs(dx) > b.radius + 1.4 || abs(dd) > b.radius + 1.4 || c.y > b.h)
          continue;
        const L = hypot(dx, dd) || 0.01,
          over = b.radius + 1.4 - L;
        if (over > 0) {
          c.x += (dx / L) * over;
          c.d += (dd / L) * over;
          c.v *= 0.64;
        }
      }
      if (!moon) {
        c.x = max(-137, min(137, c.x));
        const door = 180 + 300 * Math.round((c.d - 180) / 300);
        if (
          door > 0 &&
          door <= 1680 &&
          abs(c.d - door) < 3.6 &&
          abs(c.x - path(door)) > 18.6
        ) {
          c.d = door + (previous > door ? 3.62 : -3.62);
          c.v *= 0.18;
        }
      }
      for (const other of cars)
        if (c.i > other.i && abs(c.y - other.y) < 1.5) {
          const dx = c.x - other.x,
            dd = c.d - other.d;
          if (abs(dx) < 2.4 && abs(dd) < 4) {
            const push = (2.4 - abs(dx)) * 0.51 * Math.sign(dx || 1);
            c.x += push;
            other.x -= push;
          }
        }
      const floor = terrain(c.x, c.d) + 0.94;
      c.boost =
        moon &&
        c.fuel > 0 &&
        (manual
          ? input.boost
          : c.ground && sin(c.d * 0.034 + c.i) > 0.992 && c.fuel > 0.45);
      if (c.boost) {
        c.vy += dt * 12 + (manual ? 0 : 3.35);
        c.fuel = max(0, c.fuel - (manual ? dt * 0.55 : 0.3));
      }
      for (const b of vents)
        if (
          abs(c.d - b.d) < 5 &&
          hypot(c.x - b.x, c.d - b.d) < 5 &&
          c.y < floor + 8
        )
          c.vy += strength(b) * dt * 16;
      c.vy = max(-18, min(c.vy - dt * (moon ? 1.62 : 9.81), 7));
      c.y += c.vy * dt;
      c.ground = c.y <= floor + 0.025 && c.vy <= 0;
      if (c.y < floor) c.y = floor;
      if (c.ground) {
        c.y = floor;
        c.vy = 0;
        c.fuel = min(1, c.fuel + 0.17 * dt);
      }
      if (c.checkpoint < 6 && c.d > 205 + c.checkpoint * 300)
        c.d = distance + 63;
      if (c.d < -55 || abs(c.x) > 367 || c.d > distance + 62) {
        c.d = max(0, c.checkpoint * 300 - 135);
        c.x = path(c.d);
        c.y = terrain(c.x, c.d) + 1;
        c.heading = c.v = c.vy = 0;
      }
      const next = 180 + c.checkpoint * 300;
      if (
        c.checkpoint < 6 &&
        c.d >= next &&
        c.d < next + 1 &&
        abs(c.x - path(next)) < (moon ? 32 : 19)
      )
        c.checkpoint++;
      if (
        c.checkpoint === 6 &&
        c.d >= distance &&
        abs(c.x - path(distance)) < 34
      )
        c.finish = time;
    }
  }
  return {
    cars,
    sites,
    stations,
    step,
    terrain,
    vents,
    craters,
    obstacles,
    path,
    strength,
    get time() {
      return time;
    },
  };
}
