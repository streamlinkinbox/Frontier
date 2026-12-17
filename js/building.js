import * as THREE from "three";
import { RNG } from "./rng.js";
import { MAT, cloneFacade } from "./materials.js";
import { CAT_PHASE } from "./phases.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* ============================================================
   building.js — a single building, built from tagged layers:
   foundation / rebar / structure / core / facade / mep /
   lobby / interior / top
   ============================================================ */

export function box(w, h, d, x, y, z, rotY = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

// Cylinder whose center sits at the midpoint of p0->p1.
export function bar(p0, p1, r, seg = 6) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 1e-6) return new THREE.BufferGeometry();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), dir.clone().normalize()
  );
  g.applyQuaternion(q);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

export function merge(list) {
  const use = list.filter((g) => g && g.attributes.position && g.attributes.position.count > 0);
  if (!use.length) return null;
  return mergeGeometries(use, false);
}

/* Rebar primitives — thin BOXES, not cylinders: same silhouette,
   ~2.5x cheaper in triangles (thousands of bars per building). */
const BAR = 0.05;   // bar thickness (m)
const TIE = 0.035;  // tie/stirrup thickness (m)

// Column rebar cage: 4 corner bars + rectangular ties
function columnCageGeo(x0, z0, w, d, y0, y1) {
  const gs = [];
  const inset = Math.min(w, d) * 0.24;
  const hx = w / 2 - inset, hz = d / 2 - inset;
  const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  for (const [ox, oz] of corners) {
    gs.push(box(BAR, y1 - y0, BAR, x0 + ox, (y0 + y1) / 2, z0 + oz));
  }
  // ties every ~1.1 m
  const n = Math.max(1, Math.round((y1 - y0) / 1.1));
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    const c = corners;
    for (let k = 0; k < 4; k++) {
      const a = c[k], b = c[(k + 1) % 4];
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const alongX = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
      gs.push(box(alongX ? Math.abs(a[0] - b[0]) + TIE : TIE, TIE,
        alongX ? TIE : Math.abs(a[1] - b[1]) + TIE,
        x0 + mx, y, z0 + mz));
    }
  }
  return merge(gs);
}

// Beam rebar cage: 4 longitudinal bars + stirrups
function beamCageGeo(x0, z0, x1, z1, y, h) {
  const gs = [];
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.6) return null;
  const alongX = Math.abs(dx) >= Math.abs(dz);
  const ux = dx / len, uz = dz / len;         // unit direction
  const px = -uz * 0.11, pz = ux * 0.11;      // perpendicular half-offset
  const yTop = y + h / 2 - 0.06, yBot = y - h / 2 + 0.06;
  const barLen = alongX ? Math.abs(dx) : Math.abs(dz);
  for (const dy of [yTop, yBot]) {
    for (const s of [-1, 1]) {
      gs.push(box(alongX ? barLen : BAR, BAR, alongX ? BAR : barLen,
        (x0 + x1) / 2 + px * s, dy, (z0 + z1) / 2 + pz * s));
    }
  }
  // stirrups every ~1.3 m: rectangles in the plane perpendicular to the beam
  const n = Math.max(1, Math.round(len / 1.3));
  const half = 0.13;
  const hgt = yTop - yBot + TIE;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const cx = x0 + dx * t, cz = z0 + dz * t;
    // bottom & top legs
    gs.push(box(alongX ? TIE : 2 * half + TIE, TIE, alongX ? 2 * half + TIE : TIE, cx, yBot, cz));
    gs.push(box(alongX ? TIE : 2 * half + TIE, TIE, alongX ? 2 * half + TIE : TIE, cx, yTop, cz));
    // two vertical legs
    if (alongX) {
      gs.push(box(TIE, hgt, TIE, cx, (yTop + yBot) / 2, cz - half));
      gs.push(box(TIE, hgt, TIE, cx, (yTop + yBot) / 2, cz + half));
    } else {
      gs.push(box(TIE, hgt, TIE, cx - half, (yTop + yBot) / 2, cz));
      gs.push(box(TIE, hgt, TIE, cx + half, (yTop + yBot) / 2, cz));
    }
  }
  return merge(gs);
}

// Slab rebar mat: orthogonal grid of thin bars
function slabMeshGeo(x0, z0, x1, z1, y, spacing = 0.9, t = BAR) {
  const gs = [];
  const w = x1 - x0, d = z1 - z0;
  if (w <= 0 || d <= 0) return null;
  const nx = Math.max(2, Math.round(w / spacing));
  const nz = Math.max(2, Math.round(d / spacing));
  for (let i = 0; i <= nx; i++) {
    const x = x0 + (w * i) / nx;
    gs.push(box(t, t, d, x, y, (z0 + z1) / 2));
  }
  for (let j = 0; j <= nz; j++) {
    const z = z0 + (d * j) / nz;
    gs.push(box(w, t, t, (x0 + x1) / 2, y + t, z));
  }
  return merge(gs);
}

// Rectangular duct (HVAC) between two points as a box run
function ductGeo(x0, y0, z0, x1, y1, z1, w = 0.35, h = 0.3) {
  const dx = x1 - x0, dz = z1 - z0;
  const horizontal = Math.hypot(dx, dz);
  if (horizontal < 0.3) return null;
  const rotY = Math.atan2(dx, dz);
  return box(w, h, horizontal, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, rotY);
}

/* ============================================================ */

export function buildBuilding(spec, opts = {}) {
  const {
    x = 0, z = 0, w = 16, d = 16, floors = 10,
    floorH = 3.4, lobbyH = 5.2, style = "glass", seed = 1,
    blast = null, damage = 0,
    exposeRebar = true, brokenGlass = true, lean = true,
  } = spec;

  const rng = spec.rng || new RNG((spec.seed ?? 1) >>> 0);

  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.userData.spec = spec;

  const totalH = lobbyH + (floors - 1) * floorH;
  const layers = { foundation: [], rebar: [], structure: [], core: [], facade: [], mep: [], lobby: [], interior: [], top: [] };
  const meta = [];

  // ---- damage helper: distance-based falloff from blast centre (world space)
  // damage arrives as 0..100 (UI), dmg is normalized 0..1
  const blastDist = blast ? Math.hypot(spec.x - blast.x, spec.z - blast.z) : Infinity;
  // falloff: 1 at ground zero -> 0 at the rim, curved so the whole inner core
  // of the blast is wrecked rather than just a pinpoint
  const dmgFalloff = blast
    ? Math.pow(THREE.MathUtils.clamp(1 - blastDist / (blast.radius * 1.6), 0, 1), 0.6)
    : 0.55;
  const dmg = THREE.MathUtils.clamp(
    (damage / 100) * (0.15 + 0.85 * dmgFalloff) * (spec.directHit ? 1.35 : 1), 0, 1);
  const expose = exposeRebar !== false;
  const spall = Math.min(1, dmg * (expose ? 1.0 : 0.35)); // concrete lost

  // Heavy damage shears the building off at a failure level; everything above
  // pancakes down. Computed here so the core, the floors and the roof all agree
  // on where the building now ends.
  const collapseAt = (lean !== false && dmg > 0.55)
    ? Math.max(1, Math.floor(floors * rng.range(0.3, 0.6)))
    : floors;
  const failed = collapseAt < floors;

  const colInset = 1.1;
  const nx = Math.max(2, Math.round(w / 5.5));
  const nz = Math.max(2, Math.round(d / 5.5));
  const colXs = [], colZs = [];
  for (let i = 0; i <= nx; i++) colXs.push(-w / 2 + colInset + ((w - 2 * colInset) * i) / nx);
  for (let j = 0; j <= nz; j++) colZs.push(-d / 2 + colInset + ((d - 2 * colInset) * j) / nz);

  const floorY = (f) => (f === 0 ? 0 : lobbyH + (f - 1) * floorH); // level f base (f=0 lobby)

  /* ---------- 0. FOUNDATION ---------- */
  {
    const gs = [];
    // piles
    for (const cx of colXs) for (const cz of colZs) {
      gs.push(box(0.5, 6, 0.5, cx, -3.6, cz));
    }
    // pile caps + raft
    for (const cx of colXs) for (const cz of colZs) {
      gs.push(box(1.8, 0.7, 1.8, cx, -0.75, cz));
    }
    gs.push(box(w + 1.6, 0.6, d + 1.6, 0, -1.3, 0));
    // basement walls
    gs.push(box(w + 0.6, 2.6, 0.4, 0, -1.6, -d / 2 - 0.1));
    gs.push(box(w + 0.6, 2.6, 0.4, 0, -1.6, d / 2 + 0.1));
    gs.push(box(0.4, 2.6, d + 0.6, -w / 2 - 0.1, -1.6, 0));
    gs.push(box(0.4, 2.6, d + 0.6, w / 2 + 0.1, -1.6, 0));
    const g = merge(gs);
    if (g) layers.foundation.push(tagMesh(g, "foundation", "Piles, pile caps, raft slab & basement"));
  }

  /* ---------- 1. REBAR (slab mesh + column cages at each level) ---------- */
  const rebarByFloor = [];
  for (let f = 0; f < floors; f++) {
    const y = floorY(f);
    const gs = [];
    // slab mat
    const sm = slabMeshGeo(-w / 2 + 0.3, -d / 2 + 0.3, w / 2 - 0.3, d / 2 - 0.3, y + 0.16, 0.85);
    if (sm) gs.push(sm);
    // column cages from this level up to next
    const topY = f === 0 ? lobbyH : y + floorH;
    for (const cx of colXs) for (const cz of colZs) {
      const cage = columnCageGeo(cx, cz, 0.5, 0.5, y + 0.05, topY - 0.05);
      if (cage) gs.push(cage);
    }
    // beam cages along grid
    for (let j = 0; j < colZs.length; j++) {
      const bg = beamCageGeo(colXs[0], colZs[j], colXs[colXs.length - 1], colZs[j], topY - 0.25, 0.55);
      if (bg) gs.push(bg);
    }
    for (let i = 0; i < colXs.length; i++) {
      const bg = beamCageGeo(colXs[i], colZs[0], colXs[i], colZs[colZs.length - 1], topY - 0.25, 0.55);
      if (bg) gs.push(bg);
    }
    const g = merge(gs);
    if (g) {
      rebarByFloor[f] = tagMesh(g, "rebar", `Rebar cages — level ${f === 0 ? "G" : f}`, { floor: f });
      layers.rebar.push(rebarByFloor[f]);
    }
  }
  // raft rebar
  {
    const sm = slabMeshGeo(-w / 2 - 0.4, -d / 2 - 0.4, w / 2 + 0.4, d / 2 + 0.4, -1.1, 0.7, 0.06);
    if (sm) layers.rebar.push(tagMesh(sm, "rebar", "Raft slab rebar mat"));
  }

  /* ---------- 2. STRUCTURE (columns, beams, slabs) ---------- */
  const slabsByFloor = [];
  const columnsByFloor = [];
  for (let f = 0; f < floors; f++) {
    const y = floorY(f);
    const topY = f === 0 ? lobbyH : y + floorH;
    const hCol = topY - y - 0.55;
    // slab (thin, so rebar remains visible when spalled/exposed)
    const slabH = 0.22;
    const slab = box(w, slabH, d, 0, topY - 0.11, 0);
    slabsByFloor[f] = tagMesh(slab, "structure", `Floor slab — level ${f === 0 ? "G" : f}`, { floor: f });
    layers.structure.push(slabsByFloor[f]);
    // columns
    const gs = [];
    for (const cx of colXs) for (const cz of colZs) {
      const cut = spall * 0.9 * rng.range(0.4, 1.0);
      const hh = Math.max(0.4, hCol * (1 - cut));
      gs.push(box(0.5, hh, 0.5, cx, y + hh / 2, cz));
    }
    // beams (spalled -> shorter, exposing beam rebar)
    for (let j = 0; j < colZs.length; j++) {
      for (let i = 0; i < colXs.length - 1; i++) {
        const a = colXs[i], b = colXs[i + 1];
        const shrink = spall * rng.range(0, 0.45);
        const len = (b - a) * (1 - shrink);
        const cx = a + (b - a) / 2 - ((b - a) * shrink) / 2 * (rng.chance(0.5) ? 1 : -1);
        gs.push(box(len, 0.55, 0.4, cx, topY - 0.38, colZs[j]));
      }
    }
    for (let i = 0; i < colXs.length; i++) {
      for (let j = 0; j < colZs.length - 1; j++) {
        const a = colZs[j], b = colZs[j + 1];
        const shrink = spall * rng.range(0, 0.45);
        const len = (b - a) * (1 - shrink);
        const cz = a + (b - a) / 2;
        gs.push(box(0.4, 0.55, len, colXs[i], topY - 0.38, cz));
      }
    }
    const g = merge(gs);
    if (g) {
      columnsByFloor[f] = tagMesh(g, "structure", `Columns & beams — level ${f === 0 ? "G" : f}`, { floor: f });
      layers.structure.push(columnsByFloor[f]);
    }
  }

  /* ---------- 3. CORE (lift / stair core + shear walls) ---------- */
  {
    const gs = [];
    const cw = Math.min(5, w * 0.35), cd = Math.min(6, d * 0.35);
    const cx = -w / 2 + colInset + cw / 2 + 0.6, cz = 0;
    const coreTop = totalH - 0.2;
    // hollow core walls (four panels)
    const t = 0.3;
    // a sheared-off tower leaves a truncated core, not a full-height spike
    const topCut = failed
      ? Math.min(coreTop, floorY(collapseAt) + 0.5 + rng.range(0, 1.2))
      : (spall > 0.5 ? coreTop * (1 - (spall - 0.5) * 1.2) : coreTop);
    gs.push(box(cw, topCut, t, cx, topCut / 2, cz - cd / 2));
    gs.push(box(cw, topCut, t, cx, topCut / 2, cz + cd / 2));
    gs.push(box(t, topCut, cd, cx - cw / 2, topCut / 2, cz));
    gs.push(box(t, topCut, cd, cx + cw / 2, topCut / 2, cz));
    // shear walls on two sides (same truncation as the shaft)
    gs.push(box(0.35, topCut, d * 0.55, w / 2 - 0.9, topCut / 2, d * 0.18));
    const g = merge(gs);
    if (g) layers.core.push(tagMesh(g, "core", "Concrete core: lift/stair shaft & shear walls"));
    // core rebar (exposed when damaged)
    const rgs = [];
    for (const [ox, oz, sw, sd] of [[cx, cz - cd / 2, cw, t], [cx, cz + cd / 2, cw, t]]) {
      const n = Math.floor(sw / 0.3);
      for (let i = 0; i <= n; i++) {
        const px = ox - sw / 2 + (sw * i) / n;
        rgs.push(bar(new THREE.Vector3(px, 0.2, oz), new THREE.Vector3(px, topCut - 0.2, oz), 0.014, 5));
      }
    }
    const rg = merge(rgs);
    if (rg) layers.rebar.push(tagMesh(rg, "rebar", "Core wall rebar"));
  }

  /* ---------- 4. FACADE (modern curtain wall) ---------- */
  const facadeByFloor = [];
  const panelMats = [cloneFacade()];
  if (style === "concrete" || style === "brutalist") panelMats[0] = MAT.panelCharcoal.clone();
  if (style === "mixed") panelMats.push(MAT.panelTerracotta.clone());

  for (let f = 0; f < floors; f++) {
    const y = floorY(f);
    const isLobby = f === 0;
    const yBot = isLobby ? 0.15 : y + 0.3;
    const yTop = isLobby ? lobbyH - 0.35 : y + floorH - 0.35;
    const h = Math.max(1.2, yTop - yBot);
    const gsGlass = [], gsMull = [], gsPanel = [];
    const faces = [
      { dir: [0, 0, 1], rot: 0, len: w },   // +z
      { dir: [0, 0, -1], rot: Math.PI, len: w },
      { dir: [1, 0, 0], rot: Math.PI / 2, len: d },
      { dir: [-1, 0, 0], rot: -Math.PI / 2, len: d },
    ];
    for (const face of faces) {
      const [fx, fz] = face.dir;
      const nseg = Math.max(3, Math.round(face.len / 1.6));
      const segW = face.len / nseg;
      const nx0 = fx * (w / 2 + 0.12), nz0 = fz * (d / 2 + 0.12);
      // perpendicular axis
      const px = -fz, pz = fx;
      for (let s = 0; s < nseg; s++) {
        const t0 = -face.len / 2 + s * segW;
        const cx = nx0 + px * (t0 + segW / 2);
        const cz = nz0 + pz * (t0 + segW / 2);
        const broken = dmg > 0.05 && brokenGlass !== false && rng.chance(dmg * 0.55);
        if (broken) { continue; } // glass missing -> see rebar inside
        const solidPanel = style === "concrete" || style === "brutalist" ||
          (style === "mixed" && rng.chance(0.45)) ||
          (isLobby && !rng.chance(0.35));
        // blast damage blows cladding off the frame as well as glass, so the
        // exposed structure/rebar is what you actually see in a ruined city
        const panelGone = dmg > 0.1 && rng.chance(dmg * 0.85);
        if (solidPanel && !panelGone) {
          // solid precast panel (or lobby spandrel)
          gsPanel.push(box(segW - 0.08, h * (isLobby && rng.chance(0.5) ? 0.35 : 1), 0.22,
            cx, isLobby ? yBot + h * (rng.chance(0.5) ? 0.18 : 0.65) : yBot + h / 2, cz, face.rot));
          gsMull.push(box(segW, 0.12, 0.16, cx, yTop, cz, face.rot));
          gsMull.push(box(segW, 0.12, 0.16, cx, yBot, cz, face.rot));
        } else {
          // glass unit
          gsGlass.push(box(segW - 0.1, h - 0.06, 0.07, cx, yBot + h / 2, cz, face.rot));
          // vertical mullion at segment edge
          gsMull.push(box(0.09, h + 0.1, 0.14, nx0 + px * (t0 + segW), yBot + h / 2, nz0 + pz * (t0 + segW), face.rot));
          // spandrel band (opaque) at each floor line
          if (!isLobby) gsPanel.push(box(segW - 0.08, 0.5, 0.14, cx, y + 0.45, cz, face.rot));
        }
      }
      // corner mullion
      gsMull.push(box(0.12, h + 0.15, 0.12, nx0 + px * (-face.len / 2), yBot + h / 2, nz0 + pz * (-face.len / 2), face.rot));
    }
    // horizontal transom at mid height
    if (!isLobby) {
      for (const face of faces) {
        const [fx, fz] = face.dir;
        gsMull.push(box(face.len, 0.1, 0.14, fx * (w / 2 + 0.13), (yBot + yTop) / 2, fz * (d / 2 + 0.13), face.rot));
      }
    }
    // per-floor groups so glass can break per floor
    const gGlass = merge(gsGlass), gMull = merge(gsMull), gPanel = merge(gsPanel);
    const floorGroup = new THREE.Group();
    if (gGlass) floorGroup.add(tagMesh(gGlass, "facade", `Curtain wall — level ${f === 0 ? "G" : f}`, { material: MAT.glass }));
    if (gPanel) floorGroup.add(tagMesh(gPanel, "facade", `Cladding panels — level ${f === 0 ? "G" : f}`, { material: panelMats[rng.int(0, panelMats.length - 1)] }));
    if (gMull) floorGroup.add(tagMesh(gMull, "facade", `Mullions & transoms — level ${f === 0 ? "G" : f}`, { material: MAT.mullion }));
    floorGroup.userData.category = "facade";
    floorGroup.userData.phase = CAT_PHASE.facade;
    floorGroup.userData.label = `Facade — level ${f === 0 ? "G" : f}`;
    floorGroup.userData.floor = f;
    facadeByFloor[f] = floorGroup;
    layers.facade.push(floorGroup);
  }

  /* ---------- 5. MEP PIPING ---------- */
  {
    const mepGroup = new THREE.Group();
    mepGroup.userData.category = "mep";
    mepGroup.userData.phase = CAT_PHASE.mep;
    mepGroup.userData.label = "MEP: plumbing, electrical & HVAC";
    const plumbing = [], electrical = [], hvac = [], ducts = [];
    // vertical risers through all floors (cut off where the building failed)
    const riserX = -w / 2 + colInset + 2.2, riserZ = d / 2 - colInset - 1.6;
    const top = (failed ? floorY(collapseAt) : totalH) - 0.6;
    plumbing.push(bar(new THREE.Vector3(riserX, -1, riserZ), new THREE.Vector3(riserX, top, riserZ), 0.09, 8));
    plumbing.push(bar(new THREE.Vector3(riserX + 0.35, -1, riserZ), new THREE.Vector3(riserX + 0.35, top, riserZ), 0.06, 8));
    plumbing.push(bar(new THREE.Vector3(riserX - 0.3, -1, riserZ + 0.2), new THREE.Vector3(riserX - 0.3, top, riserZ + 0.2), 0.05, 8));
    electrical.push(bar(new THREE.Vector3(riserX + 1.1, -1, riserZ), new THREE.Vector3(riserX + 1.1, top, riserZ), 0.05, 6));
    // per-floor runs: plumbing loop, cable trays, HVAC main + branches
    for (let f = 0; f < floors; f++) {
      const y = floorY(f) + (f === 0 ? lobbyH - 0.9 : floorH - 0.9);
      if (y > top) break; // above the failure line the systems are gone
      const zRun = -d / 2 + 1.4;
      // plumbing horizontal branch
      plumbing.push(bar(new THREE.Vector3(riserX, y, riserZ), new THREE.Vector3(riserX, y, zRun), 0.055, 7));
      plumbing.push(bar(new THREE.Vector3(riserX, y, zRun), new THREE.Vector3(w / 2 - 1.2, y, zRun), 0.055, 7));
      // electrical tray (flat box)
      electrical.push(box(w - 3, 0.12, 0.4, 0.6, y + 0.5, zRun + 0.8));
      electrical.push(box(0.4, 0.12, d - 4, riserX + 1.6, y + 0.5, 0));
      // HVAC main duct + branch
      ducts.push(ductGeo(riserX + 2.4, y + 0.65, riserZ, w / 2 - 1.5, y + 0.65, riserZ, 0.45, 0.35));
      ducts.push(ductGeo(riserX + 2.4, y + 0.65, riserZ, riserX + 2.4, y + 0.65, -d / 2 + 2, 0.4, 0.32));
      // drop branches to perimeter
      for (let i = 0; i < 3; i++) {
        const bx = -w / 2 + 2 + i * (w - 4) / 2;
        ducts.push(ductGeo(bx, y + 0.6, zRun, bx, y + 0.6, zRun - 1.6, 0.28, 0.24));
      }
    }
    // roof plant connections (only if the roof is still there)
    if (!failed) ducts.push(ductGeo(riserX + 2.4, totalH - 0.4, riserZ, riserX + 2.4, totalH + 0.9, riserZ, 0.45, 0.4));
    const add = (gs, mat, label) => {
      const g = merge(gs);
      if (g) mepGroup.add(tagMesh(g, "mep", label, { material: mat }));
    };
    add(plumbing, MAT.pipePlumbing, "Plumbing: risers, soil/waste & water branches");
    add(electrical, MAT.pipeElectrical, "Electrical: risers & cable containment");
    add(hvac, MAT.pipeHVAC, "HVAC: chilled water pipework");
    add(ducts, MAT.duct, "HVAC: supply air ducts & branches");
    layers.mep.push(mepGroup);
  }

  /* ---------- 6. LOBBY (ground floor, double height) ---------- */
  {
    const lg = new THREE.Group();
    lg.userData.category = "lobby";
    lg.userData.phase = CAT_PHASE.lobby;
    lg.userData.label = "Ground floor lobby";
    const gs = [];
    // polished lobby floor (separate from structure slab)
    gs.push(box(w - 1.2, 0.06, d - 1.2, 0, 0.24, 0));
    // entrance canopy on +z face
    gs.push(box(6.5, 0.3, 3.2, 0, lobbyH - 1.4, d / 2 + 1.5));
    gs.push(box(0.3, lobbyH - 1.4, 0.3, -2.6, (lobbyH - 1.4) / 2, d / 2 + 2.9));
    gs.push(box(0.3, lobbyH - 1.4, 0.3, 2.6, (lobbyH - 1.4) / 2, d / 2 + 2.9));
    // reception desk
    gs.push(box(3.4, 1.05, 0.8, -1.5, 0.78, -d / 2 + 3));
    gs.push(box(0.9, 1.05, 2.2, -3.2, 0.78, -d / 2 + 4.2));
    // lounge blocks
    gs.push(box(1.8, 0.45, 1.8, w / 2 - 3, 0.5, d / 2 - 3.4));
    gs.push(box(1.8, 0.45, 1.8, w / 2 - 3, 0.5, d / 2 - 5.6));
    // mezzanine slab at lobby top (visual break)
    gs.push(box(w * 0.45, 0.18, d - 1.6, -w * 0.2, lobbyH - 0.4, 0));
    // stair up to mezzanine
    for (let s = 0; s < 9; s++) {
      gs.push(box(1.4, 0.16, 0.3, -w * 0.2 + 1.4, 0.3 + s * 0.28, -d / 2 + 4.6 + s * 0.3));
    }
    const g = merge(gs);
    if (g) lg.add(tagMesh(g, "lobby", "Double-height lobby: reception, canopy, lounge & stair", { material: MAT.lobbyFloor }));
    // glass entrance doors
    lg.add(tagMesh(box(3.2, 3.4, 0.1, 0, 2.0, d / 2 + 0.1), "lobby", "Main entrance glazing", { material: MAT.glass }));
    layers.lobby.push(lg);
  }

  /* ---------- 7. INTERIOR (ceilings + partitions per floor) ---------- */
  for (let f = 1; f < floors; f++) {
    const y = floorY(f) + floorH;
    const gs = [];
    // suspended ceiling under slab
    gs.push(box(w - 1, 0.08, d - 1, 0, y - 0.45, 0));
    // partitions: a few rooms
    const rooms = rng.int(2, 4);
    for (let r = 0; r < rooms; r++) {
      const along = rng.chance(0.5);
      const px = rng.range(-w / 2 + 2, w / 2 - 2);
      const pz = rng.range(-d / 2 + 2, d / 2 - 2);
      const len = rng.range(3, Math.min(7, along ? w - 3 : d - 3));
      if (along) gs.push(box(len, 2.6, 0.12, px, y - 1.7, pz));
      else gs.push(box(0.12, 2.6, len, px, y - 1.7, pz));
    }
    const g = merge(gs);
    if (g) layers.interior.push(tagMesh(g, "interior", `Interior fit-out — level ${f}`, { material: rng.chance(0.5) ? MAT.ceiling : MAT.partition, floor: f }));
  }

  /* ---------- 8. TOP FLOOR & ROOF PLANT ---------- */
  {
    const tg = new THREE.Group();
    tg.userData.category = "top";
    tg.userData.phase = CAT_PHASE.top;
    tg.userData.label = "Top floor & roof plant";
    const gs = [];
    const roofY = totalH;
    // parapet
    const ph = 1.1, pt = 0.3;
    gs.push(box(w + 0.4, ph, pt, 0, roofY + ph / 2, -d / 2 - 0.05));
    gs.push(box(w + 0.4, ph, pt, 0, roofY + ph / 2, d / 2 + 0.05));
    gs.push(box(pt, ph, d + 0.4, -w / 2 - 0.05, roofY + ph / 2, 0));
    gs.push(box(pt, ph, d + 0.4, w / 2 + 0.05, roofY + ph / 2, 0));
    // penthouse / roof access (setback)
    gs.push(box(w * 0.35, 3.2, d * 0.3, -w * 0.2, roofY + 1.6, -d * 0.22));
    // elevator overrun
    gs.push(box(4, 3.6, 4.5, -w / 2 + 4, roofY + 1.8, 0));
    // water tank on legs
    gs.push(box(3.2, 2.2, 3.2, w / 2 - 4, roofY + 2.6, d / 2 - 4));
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) {
      gs.push(box(0.2, 1.5, 0.2, w / 2 - 4 + ox, roofY + 0.75, d / 2 - 4 + oz));
    }
    // HVAC units
    for (let i = 0; i < 3; i++) {
      gs.push(box(2.2, 1.3, 1.6, -w / 2 + 3 + i * 2.8, roofY + 0.65, d / 2 - 3.5));
    }
    // parapet railing (thin bars)
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      gs.push(box(0.05, 1.0, 0.05, -w / 2 + t * w, roofY + ph + 0.5, -d / 2 - 0.05));
      gs.push(box(0.05, 1.0, 0.05, -w / 2 + t * w, roofY + ph + 0.5, d / 2 + 0.05));
    }
    gs.push(box(w + 0.4, 0.06, 0.06, 0, roofY + ph + 1.0, -d / 2 - 0.05));
    gs.push(box(w + 0.4, 0.06, 0.06, 0, roofY + ph + 1.0, d / 2 + 0.05));
    // antenna mast
    gs.push(bar(new THREE.Vector3(0, roofY, 0), new THREE.Vector3(0, roofY + 7, 0), 0.06, 6));
    const g = merge(gs);
    if (g) tg.add(tagMesh(g, "top", "Roof: parapet, penthouse, elevator overrun, water tank, HVAC & antenna", { material: MAT.roof }));
    // roof deck surface
    tg.add(tagMesh(box(w - 0.4, 0.12, d - 0.4, 0, roofY + 0.06, 0), "top", "Roof deck", { material: MAT.concreteDark }));
    layers.top.push(tg);
  }

  /* ---------- LEAN / PANCAKE COLLAPSE (heavy damage) ---------- */
  if (lean !== false && dmg > 0.28) {
    const dirZ = rng.chance(0.5) ? 1 : -1;
    const dirX = rng.chance(0.5) ? 1 : -1;
    // up to ~16° of lean at total destruction — enough to read at city scale
    const maxLean = (dmg - 0.28) * 0.38; // radians
    for (const key of ["structure", "rebar", "facade", "interior", "top"]) {
      for (const node of layers[key]) {
        const fl = node.userData.floor ?? (key === "top" ? floors : 0);
        if (fl < Math.floor(floors * 0.4)) continue; // lower third stays put
        // pancake: floors above collapse point drop onto each other
        if (fl > collapseAt) {
          const drop = (fl - collapseAt) * floorH * rng.range(0.55, 0.8);
          node.position.y -= drop;
          node.position.x += dirX * rng.range(0.2, 1.4) * (fl - collapseAt);
          node.position.z += dirZ * rng.range(0.2, 1.4) * (fl - collapseAt);
        }
        // lean: rotate about the building base, growing with height
        const t = (fl - floors * 0.4) / Math.max(1, floors * 0.6);
        const a = maxLean * Math.max(0, t);
        node.rotation.z += -dirZ * a * 0.7;
        node.rotation.x += dirX * a * 0.7;
      }
    }
    // core leans with the building (it is one tall mesh — rotate about base)
    for (const node of layers.core) {
      node.rotation.z += -dirZ * maxLean * 0.5;
      node.rotation.x += dirX * maxLean * 0.5;
    }
  }

  /* ---------- assemble ---------- */
  for (const key of Object.keys(layers)) {
    for (const node of layers[key]) root.add(node);
  }

  /* ---------- blast charring ----------
     Damaged buildings get their own darkened material copies, so a city hit by
     a warhead reads as soot-blackened up close while the keep-away buildings
     stay pristine. Comparison is by identity against the shared palette, so
     only shared materials are replaced and each clone is created once. */
  if (dmg > 0.08) {
    const dark = 1 - 0.62 * dmg;
    const swap = new Map();
    const sooty = (mat, amount = dark) => {
      if (!mat || !mat.color) return mat;
      if (!swap.has(mat)) {
        const c = mat.clone();
        c.color.multiplyScalar(amount);
        c.roughness = Math.min(1, (c.roughness ?? 0.8) + 0.15 * dmg);
        swap.set(mat, c);
      }
      return swap.get(mat);
    };
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const cat = o.userData.category;
      if (cat === "glass" || cat === "rubble") return;
      if (o.material === MAT.rebar || o.material === MAT.rebarBright) {
        // rebar goes rusty/charred when it has been through a fire
        o.material = sooty(o.material, 1 - 0.35 * dmg);
      } else if (cat === "structure" || cat === "core" || cat === "foundation" ||
                 cat === "facade" || cat === "lobby" || cat === "top" || cat === "interior") {
        o.material = sooty(o.material);
      }
    });
    // keep clones off `layers` (that object is serialized as a layer list)
    root.userData.blastMats = [...swap.values()];
  }

  // Stamp the building's floor count onto every floor-tagged node so the
  // timeline can reveal it storey-by-storey (needs both floor + maxFloor).
  root.traverse((o) => {
    if (o.userData && typeof o.userData.floor === "number") o.userData.maxFloor = floors;
  });
  root.userData.totalH = totalH;
  root.userData.layers = layers;
  return { root, layers, spec, totalH, dmg };
}

function tagMesh(geom, category, label, opts = {}) {
  const mat = opts.material || defaultMat(category);
  const m = new THREE.Mesh(geom, mat);
  // small stuff (rebar bars, pipes) doesn't need to cast shadows — saves perf
  m.castShadow = category !== "rebar" && category !== "mep" && category !== "interior";
  m.receiveShadow = true;
  m.userData.category = category;
  m.userData.phase = CAT_PHASE[category] ?? 0;
  m.userData.label = label;
  if (opts.floor !== undefined) m.userData.floor = opts.floor;
  return m;
}

function defaultMat(category) {
  switch (category) {
    case "foundation": return MAT.foundation;
    case "rebar": return MAT.rebar;
    case "structure": return MAT.concrete;
    case "core": return MAT.concrete;
    case "facade": return MAT.panelWhite;
    case "lobby": return MAT.lobbyFloor;
    default: return MAT.concrete;
  }
}
