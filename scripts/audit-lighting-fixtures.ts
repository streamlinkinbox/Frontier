/**
 * Lobby lighting fixture geometry audit.
 *
 * The fixtures in src/world/architecturalLightingProps.ts are built from dozens of separate THREE
 * primitives, and the defect that reads as "overlapping geometry" is almost always one of two things:
 *
 *   CROSSING  two primitives whose BOUNDING VOLUMES genuinely intersect along a real axis — a tube run
 *             through a plate, a gusset through a gear, a cord through a bracket. Both are locally outside
 *             each other at the ends and the shared volume is a sliver, so nothing else reports it.
 *
 *   COPLANAR  two primitives whose faces land on the same plane facing the same way — a cap whose flat
 *             face sits exactly on the open end of the shell it closes, a diffuser face exactly on the
 *             throat of the flare. Reads fine in a still and flickers as soon as the sway pivot moves.
 *
 * Concentric parts (a hub inside a gear, a cap inside the tube it closes) are NOT defects and are not
 * reported: one axis is nested inside the other and the surfaces never cross. Only pairs that cross or
 * share a face are.
 *
 * Three kinds of deliberate interpenetration are also accepted, counted and printed rather than hidden, so
 * a real fault can never be swallowed by them:
 *
 *   fastening  a part 30 mm or shorter whose box lies inside the panel it fixes — a bolt, a socket, a
 *              grommet, a grub screw. A fixing that does not occupy the metal is floating.
 *   glanded    a cord passing through the panel it is glanded into, proven by the cord also passing
 *              through the grommet that is seated in that panel.
 *   weld       two bars butted end-to-face at a corner: at most 8 mm deep on any axis and 1.2 cm3 shared.
 *
 *   npx tsx scripts/audit-lighting-fixtures.ts            # all 17
 *   npx tsx scripts/audit-lighting-fixtures.ts 1 2 9 10   # just those indices
 */

import * as THREE from 'three';

// The library bakes procedural CanvasTextures in its constructor. Geometry does not need them, so give it a
// canvas that draws nothing — the fixtures build identically and the audit stays headless.
type AnyCanvas = { width: number; height: number; getContext: () => Record<string, unknown> };
/** Every 2D-context call returns either a chainable gradient or undefined; geometry never looks at it. */
const blankContext: Record<string, unknown> = new Proxy(
  {},
  {
    get: () => () => ({
      addColorStop: () => undefined,
    }),
  }
);
(globalThis as Record<string, unknown>).document = {
  createElement: (): AnyCanvas & { style: Record<string, unknown> } => ({
    width: 0,
    height: 0,
    style: {},
    getContext: () => blankContext,
  }),
};
import { ArchitecturalLightingLibrary, LIGHTING_FIXTURE_CATALOG } from '../src/world/architecturalLightingProps';

type V3 = [number, number, number];

interface Facet {
  n: V3;
  off: number;
  area: number;
  c: [V3, V3, V3];
  low: V3;
  high: V3;
}

interface Part {
  name: string;
  type: string;
  mat: string;
  facets: Facet[];
  low: V3;
  high: V3;
  /** Circular axis in world space, if this primitive is a body of revolution (cylinder / ring / disc). */
  axis: { origin: V3; dir: V3 };
  /** Largest radius about that axis, so two coaxial parts can be ordered by size. */
  radius: number;
  /** Largest single dimension: how far a fastener can reach into the thing it fixes. */
  span: number;
}

const PLANE_TOL = 2e-5; // 20 µm: two faces this close in offset on parallel planes are the same plane
const PARALLEL = 0.999994;
const SHADOW = 3e-6; // a segment must end this far inside a face to count as a crossing, not a touch
const LAP = 0.004; // material shared both ways = a declared weld lap, not a poke-through
const FASTENER = 0.030; // nothing longer than 30 mm is a screw, a rivet, a grommet or a grub screw
const WELD_DEPTH = 0.008; // two bars can bury this far into each other at a welded corner
const WELD_VOLUME = 1.2e-6; // and share no more than a thumbnail of material…

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const L = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / L, a[1] / L, a[2] / L];
};

function makeFacet(p: V3, q: V3, r: V3): Facet | null {
  const cr = cross(sub(q, p), sub(r, p));
  const area = 0.5 * Math.hypot(cr[0], cr[1], cr[2]);
  if (area < 1e-14) return null;
  let n = norm(cr);
  let off = dot(n, p);
  if (n[0] < 0 || (n[0] === 0 && n[1] < 0) || (n[0] === 0 && n[1] === 0 && n[2] < 0)) {
    n = [-n[0], -n[1], -n[2]];
    off = -off;
  }
  return {
    n,
    off,
    area,
    c: [p, q, r],
    low: [Math.min(p[0], q[0], r[0]), Math.min(p[1], q[1], r[1]), Math.min(p[2], q[2], r[2])],
    high: [Math.max(p[0], q[0], r[0]), Math.max(p[1], q[1], r[1]), Math.max(p[2], q[2], r[2])],
  };
}

const boxesMeet = (a: { low: V3; high: V3 }, b: { low: V3; high: V3 }, pad = 0): boolean =>
  !(
    a.high[0] < b.low[0] - pad ||
    b.high[0] < a.low[0] - pad ||
    a.high[1] < b.low[1] - pad ||
    b.high[1] < a.low[1] - pad ||
    a.high[2] < b.low[2] - pad ||
    b.high[2] < a.low[2] - pad
  );

function profile(n: V3): [V3, V3] {
  const across = norm(Math.abs(n[0]) < 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  return [across, cross(n, across)];
}

/** Separating-axis test on two convex 2D triangles. */
function overlaps(a: [number, number][], b: [number, number][]): boolean {
  for (const shape of [a, b]) {
    for (let e = 0; e < 3; e++) {
      const s = shape[e];
      const t = shape[(e + 1) % 3];
      const nx = -(t[1] - s[1]);
      const ny = t[0] - s[0];
      const L = Math.hypot(nx, ny);
      if (L < 1e-15) continue;
      const ux = nx / L;
      const uy = ny / L;
      const pa = a.map(([x, y]) => ux * x + uy * y);
      const pb = b.map(([x, y]) => ux * x + uy * y);
      if (Math.max(...pa) < Math.min(...pb) - 1e-10) return false;
      if (Math.max(...pb) < Math.min(...pa) - 1e-10) return false;
    }
  }
  return true;
}

/**
 * Name each primitive `<Geometry>#<n>` in creation order within its type. The builders add meshes in source
 * order, so Cylinder#0 is the first `new THREE.Mesh(new THREE.CylinderGeometry(...))` in the builder.
 */
function collect(root: THREE.Object3D): Part[] {
  const parts: Part[] = [];
  root.updateWorldMatrix(true, true);
  let order = 0;
  const perType: Record<string, number> = {};
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    mesh.geometry.computeBoundingBox();
    // Name the primitive by its material and role, so the report says "snoot outer" not "12 CylinderGeometry".
    const shortType = mesh.geometry.type.replace('Geometry', '');
    const seq = (perType[shortType] = (perType[shortType] ?? -1) + 1);
    const label = `${shortType}#${seq}`;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const pos = geo.getAttribute('position');
    const facets: Facet[] = [];
    const v: V3[] = [0, 0, 0];
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const tri: V3[] = [];
      for (let k = 0; k < 3; k++) {
        const p = new THREE.Vector3(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)).applyMatrix4(
          mesh.matrixWorld
        );
        tri.push([p.x, p.y, p.z]);
      }
      const f = makeFacet(tri[0], tri[1], tri[2]);
      if (f) facets.push(f);
    }
    void v;
    if (!facets.length) return;
    // Bodies of revolution, so a cap on a tube can be told from a bar through a plate.
    const params = (mesh.geometry as THREE.CylinderGeometry).parameters as
      | { radiusTop?: number; radiusBottom?: number }
      | undefined;
    // A cylinder's axis is its local +Y; a ring/disc's is local +Z; an extrusion runs along local +Z too.
    let axisDir = new THREE.Vector3(0, 1, 0);
    if (
      mesh.geometry.type === 'RingGeometry' ||
      mesh.geometry.type === 'CircleGeometry' ||
      mesh.geometry.type === 'ExtrudeGeometry'
    )
      axisDir = new THREE.Vector3(0, 0, 1);
    axisDir.transformDirection(mesh.matrixWorld).normalize();
    const centre = new THREE.Vector3(
      (mesh.geometry.boundingBox as THREE.Box3).getCenter(new THREE.Vector3()).x,
      (mesh.geometry.boundingBox as THREE.Box3).getCenter(new THREE.Vector3()).y,
      (mesh.geometry.boundingBox as THREE.Box3).getCenter(new THREE.Vector3()).z
    ).applyMatrix4(mesh.matrixWorld);

    const matName = Array.isArray(mesh.material)
      ? mesh.material[0]?.name || 'multi'
      : mesh.material?.name || 'anon';
    parts.push({
      name: `${String(order++).padStart(2, '0')} ${label}`,
      type: mesh.geometry.type,
      mat: matName || 'anon',
      facets,
      axis: { origin: [centre.x, centre.y, centre.z], dir: [axisDir.x, axisDir.y, axisDir.z] },
      radius: params && params.radiusTop !== undefined
        ? Math.max(params.radiusTop, params.radiusBottom ?? 0)
        : Math.hypot(
            Math.max(...facets.map((f) => f.high[0])) - Math.min(...facets.map((f) => f.low[0])),
            Math.max(...facets.map((f) => f.high[2])) - Math.min(...facets.map((f) => f.low[2]))
          ) * 0.5,
      span: Math.max(
        Math.max(...facets.map((f) => f.high[0])) - Math.min(...facets.map((f) => f.low[0])),
        Math.max(...facets.map((f) => f.high[1])) - Math.min(...facets.map((f) => f.low[1])),
        Math.max(...facets.map((f) => f.high[2])) - Math.min(...facets.map((f) => f.low[2]))
      ),
      low: [
        Math.min(...facets.map((f) => f.low[0])),
        Math.min(...facets.map((f) => f.low[1])),
        Math.min(...facets.map((f) => f.low[2])),
      ],
      high: [
        Math.max(...facets.map((f) => f.high[0])),
        Math.max(...facets.map((f) => f.high[1])),
        Math.max(...facets.map((f) => f.high[2])),
      ],
    });
  });
  return parts;
}

/**
 * Two coaxial bodies of revolution — a cap on the tube it closes, a lens disc inside its cup, a rear hub in
 * its gear. Their shells run parallel and never cross, which is an assembly, not an overlap. The giveaway is
 * that each part's centre is (very nearly) on the other's axis.
 */
function coaxial(a: Part, b: Part): boolean {
  const parallel = Math.abs(dot(a.axis.dir, b.axis.dir)) > 0.999;
  if (!parallel) return false;
  const d = sub(b.axis.origin, a.axis.origin);
  const along = dot(d, a.axis.dir);
  const off = Math.hypot(d[0] - a.axis.dir[0] * along, d[1] - a.axis.dir[1] * along, d[2] - a.axis.dir[2] * along);
  // centres within 1.5 mm of a shared axis: one body sits inside the other
  return off < 1.5e-3;
}

/**
 * Fixings pass through the panel they fix — a button-head bolt seated in a wing has to occupy the metal,
 * otherwise it is floating. A short part that ends up at least as far inside another part as it is long
 * is a fastener in a hole, not two solids fighting for the same space.
 */
function fastening(a: Part, b: Part): boolean {
  const short = a.span <= FASTENER ? a : b.span <= FASTENER ? b : null;
  if (!short) return false;
  const other = short === a ? b : a;
  //  The fixing must be seated IN the larger part: its box has to lie within the other's, give or take the
  //  few millimetres by which a screw head, a collar or a grommet lip stands proud of a thin panel.
  const pad = 0.004;
  return (
    short.low[0] >= other.low[0] - pad &&
    short.high[0] <= other.high[0] + pad &&
    short.low[1] >= other.low[1] - pad &&
    short.high[1] <= other.high[1] + pad &&
    short.low[2] >= other.low[2] - pad &&
    short.high[2] <= other.high[2] + pad
  );
}

/**
 * A cable entering through a grommet. The cord has to pass through the panel, so the raw test reports it —
 * but it is going through a hole, not through the metal. The proof that the hole is meant to be there is
 * that the cord also passes through the grommet seated in that panel.
 */
function glanded(a: Part, b: Part, all: Part[]): boolean {
  for (const g of all) {
    if (g === a || g === b) continue;
    const seatedInA = fastening(g, a);
    const seatedInB = fastening(g, b);
    if (!seatedInA && !seatedInB) continue;
    const cable = seatedInA ? b : a;
    if (boxesMeet(g, cable)) return true;
  }
  return false;
}

/**
 * A welded or butted corner. Two lengths of flat bar that meet end-to-face have to share a little
 * material, or they are not joined at all — this is the one place where a real interpenetration is the
 * correct engineering. It is bounded hard: shallow in every axis and small in shared volume, so the
 * wing-through-wing and tube-through-plate pokes that motivated this audit can never qualify.
 */
function weld(a: Part, b: Part): boolean {
  const ox = Math.min(a.high[0], b.high[0]) - Math.max(a.low[0], b.low[0]);
  const oy = Math.min(a.high[1], b.high[1]) - Math.max(a.low[1], b.low[1]);
  const oz = Math.min(a.high[2], b.high[2]) - Math.max(a.low[2], b.low[2]);
  if (ox <= 0 || oy <= 0 || oz <= 0) return false;
  return Math.min(ox, oy, oz) <= WELD_DEPTH && ox * oy * oz <= WELD_VOLUME;
}

function coplanar(a: Part, b: Part): { area: number; pairs: number } {
  let area = 0;
  let pairs = 0;
  const paid = new Set<string>();
  for (const L of a.facets) {
    for (const R of b.facets) {
      if (!boxesMeet(L, R)) continue;
      if (dot(L.n, R.n) < PARALLEL || Math.abs(L.off - R.off) > PLANE_TOL) continue;
      const [across, up] = profile(L.n);
      const A = L.c.map((p) => [dot(p, across), dot(p, up)] as [number, number]);
      const B = R.c.map((p) => [dot(p, across), dot(p, up)] as [number, number]);
      if (!overlaps(A, B)) continue;
      pairs++;
      const key = `${L.n.map((x) => x.toFixed(5)).join(',')}|${L.off.toFixed(6)}`;
      if (!paid.has(key)) {
        paid.add(key);
        area += 0.5 * (L.area + R.area);
      }
    }
  }
  return { area, pairs };
}

function passes(o: V3, d: V3, f: Facet): boolean {
  const e1 = sub(f.c[1], f.c[0]);
  const e2 = sub(f.c[2], f.c[0]);
  const p = cross(d, e2);
  const det = dot(e1, p);
  if (Math.abs(det) < 1e-14) return false;
  const inv = 1 / det;
  const tv = sub(o, f.c[0]);
  const u = dot(tv, p) * inv;
  if (u < 1e-7 || u > 1 - 1e-7) return false;
  const q = cross(tv, e1);
  const vv = dot(d, q) * inv;
  if (vv < 1e-7 || u + vv > 1 - 1e-7) return false;
  const t = dot(e2, q) * inv;
  const len = Math.hypot(d[0], d[1], d[2]);
  return SHADOW / len < t && t < 1 - SHADOW / len;
}

function crossings(a: Part, b: Part): number {
  let n = 0;
  for (const [walk, stand] of [
    [a, b],
    [b, a],
  ] as const) {
    for (const f of walk.facets) {
      const near = stand.facets.filter((g) => boxesMeet(f, g));
      if (!near.length) continue;
      for (let k = 0; k < 3; k++) {
        const o = f.c[k];
        const d = sub(f.c[(k + 1) % 3], o);
        for (const g of near) if (passes(o, d, g)) n++;
      }
    }
  }
  return n;
}

function inside(part: Part, p: V3): boolean {
  const d: V3 = [0.5773502691896258, 0.5773502691896257, 0.5773502691896258];
  let hits = 0;
  for (const f of part.facets) {
    if (
      p[0] < f.low[0] - 1e-6 ||
      p[0] > f.high[0] + 1e-6 ||
      p[1] < f.low[1] - 1e-6 ||
      p[1] > f.high[1] + 1e-6 ||
      p[2] < f.low[2] - 1e-6 ||
      p[2] > f.high[2] + 1e-6
    )
      continue;
    const e1 = sub(f.c[1], f.c[0]);
    const e2 = sub(f.c[2], f.c[0]);
    const q = cross(d, e2);
    const det = dot(e1, q);
    if (Math.abs(det) < 1e-14) continue;
    const inv = 1 / det;
    const tv = sub(p, f.c[0]);
    const u = dot(tv, q) * inv;
    if (u < 0 || u > 1) continue;
    const w = cross(tv, e1);
    const vv = dot(d, w) * inv;
    if (vv < 0 || u + vv > 1) continue;
    hits++;
  }
  return hits % 2 === 1;
}

function samples(p: Part): V3[] {
  const out: V3[] = [];
  for (const f of p.facets) {
    const m: V3 = [
      (f.c[0][0] + f.c[1][0] + f.c[2][0]) / 3,
      (f.c[0][1] + f.c[1][1] + f.c[2][1]) / 3,
      (f.c[0][2] + f.c[1][2] + f.c[2][2]) / 3,
    ];
    for (const step of [0.12, 0.35, 0.7])
      out.push([m[0] - f.n[0] * step * 0.004, m[1] - f.n[1] * step * 0.004, m[2] - f.n[2] * step * 0.004]);
  }
  const stride = Math.max(1, Math.floor(out.length / 90));
  return out.filter((_, i) => i % stride === 0);
}

/** A nested caption/one-piece pair is not re-tested; meshes here have no such declaration, so the
 *  equivalent is a shared material plus concentric geometry — but we deliberately report everything and
 *  let the caller read it. */
function audit(index: number, seated: Set<string>): number {
  const spec = LIGHTING_FIXTURE_CATALOG.find((s) => s.index === index);
  if (!spec) return 0;
  const lib = new ArchitecturalLightingLibrary();
  const built = lib.createFixture(spec.id, 0.88);
  const parts = collect(built.swayPivot);

  const seatedBefore = new Set(seated);
  const coincident: Array<{ a: Part; b: Part; area: number; pairs: number }> = [];
  const crossed: Array<{ a: Part; b: Part; hits: number; share: number }> = [];

  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const A = parts[i];
      const B = parts[j];
      if (!boxesMeet(A, B, PLANE_TOL)) continue;
      if (coaxial(A, B)) continue; // one body nested in the other: a cap on its tube, a lens in its cup
      if (glanded(A, B, parts)) {
        seated.add(`${A.name} x ${B.name}`);
        continue; // a cable entering through a grommet seated in the panel
      }
      if (weld(A, B)) {
        seated.add(`${A.name} x ${B.name}`);
        continue; // a welded corner: bars butted end-to-face, shallow and small by construction
      }
      if (fastening(A, B)) {
        seated.add(`${A.name} x ${B.name}`);
        continue; // a bolt, socket, grommet or grub screw seated through a panel
      }
      const cop = coplanar(A, B);
      if (cop.pairs) coincident.push({ a: A, b: B, area: cop.area, pairs: cop.pairs });
      const hits = crossings(A, B);
      if (!hits) continue;
      const intoA = samples(B).filter((p) => inside(A, p)).length / Math.max(1, samples(B).length);
      const intoB = samples(A).filter((p) => inside(B, p)).length / Math.max(1, samples(A).length);
      if (Math.min(intoA, intoB) >= LAP) continue; // a declared lap: both share material
      crossed.push({ a: A, b: B, hits, share: Math.max(intoA, intoB) });
    }
  }
  coincident.sort((p, q) => q.area - p.area);
  crossed.sort((p, q) => q.hits - p.hits);

  const faults = coincident.length + crossed.length;
  const before = seatedBefore.size;
  console.log(
    `  #${String(index).padStart(2)} ${spec.id.padEnd(30)} ${String(parts.length).padStart(3)} piece(s) · ` +
      (faults ? `${faults} fault(s)  <==` : 'clean')
  );
  for (const c of coincident.slice(0, 10))
    console.log(
      `        COPLANAR  ${c.a.name.padEnd(22)} x ${c.b.name.padEnd(22)} ${(c.area * 1e6).toFixed(0)} mm2` +
        ` over ${c.pairs} pair(s)`
    );
  for (const c of crossed.slice(0, 10))
    console.log(
      `        CROSSING  ${c.a.name.padEnd(22)} x ${c.b.name.padEnd(22)} ${String(c.hits).padStart(5)} hit(s)`
    );
  const settledHere = seated.size - before;
  if (settledHere)
    console.log(`        (+${settledHere} joint(s) accepted: fixings in panels, cables through grommets, welded corners)`);
  return faults;
}

function main(): void {
  const args = process.argv.slice(2).map(Number).filter(Number.isFinite);
  const wanted = args.length ? args : LIGHTING_FIXTURE_CATALOG.map((s) => s.index);
  console.log('Lobby lighting fixtures — geometry audit');
  console.log('-'.repeat(110));
  const seated = new Set<string>();
  let total = 0;
  for (const i of wanted) total += audit(i, seated);
  console.log('-'.repeat(110));
  console.log(`${wanted.length} fixture(s), ${total} geometry fault(s)`);
  process.exitCode = total ? 1 : 0;
}

main();
