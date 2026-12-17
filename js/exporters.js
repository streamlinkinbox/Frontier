import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { PHASES } from "./phases.js";

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- JSON: city description for pipeline tooling ---------- */
export function exportJSONData(city, state) {
  if (!city) return null;
  return {
    generator: "FRONTIER City Generator",
    version: 1,
    generatedAt: new Date().toISOString(),
    params: {
      seed: state.seed, grid: state.grid, maxHeight: state.height,
      density: state.density, style: state.style,
      damage: state.damage, blastOn: state.blastOn,
      phase: state.phase,
      exposeRebar: state.exposeRebar, brokenGlass: state.brokenGlass,
      rubbleOn: state.rubbleOn, lean: state.lean,
    },
    blast: city.blast,
    phases: PHASES.map((p, i) => ({ index: i, name: p.name, short: p.short })),
    stats: {
      buildings: city.buildings.length,
      floors: city.buildings.reduce((s, b) => s + b.spec.floors, 0),
      maxHeight: +Math.max(...city.buildings.map((b) => b.totalH)).toFixed(2),
      damaged: city.buildings.filter((b) => b.dmg > 0.05).length,
    },
    // every buildable element, so a construction simulator can sequence it
    elements: collectElements(city.group),
    buildings: city.buildings.map((b, i) => ({
      id: i,
      x: +b.spec.x.toFixed(2), z: +b.spec.z.toFixed(2),
      w: +b.spec.w.toFixed(2), d: +b.spec.d.toFixed(2),
      floors: b.spec.floors,
      floorHeight: +b.spec.floorH.toFixed(2),
      lobbyHeight: +b.spec.lobbyH.toFixed(2),
      facadeStyle: b.spec.style,
      totalHeight: +b.totalH.toFixed(2),
      damage: +(b.dmg || 0).toFixed(3),
      layers: Object.keys(b.layers).filter((k) => b.layers[k].length),
    })),
  };
}

function collectElements(group) {
  const out = [];
  group.traverse((o) => {
    const u = o.userData;
    if (!u || !u.category || !o.isMesh) return;
    const geo = o.geometry;
    const tris = geo?.index ? geo.index.count / 3
      : geo?.attributes?.position ? geo.attributes.position.count / 3 : 0;
    const e = { category: u.category, phase: u.phase, label: u.label };
    if (typeof u.floor === "number") e.floor = u.floor;
    if (typeof u.maxFloor === "number") e.maxFloor = u.maxFloor;
    e.triangles = tris;
    out.push(e);
  });
  return out;
}

export function exportJSON(city, state) {
  const data = exportJSONData(city, state);
  if (!data) return;
  download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    `frontier-city-${state.seed}.json`);
}

/* ---------- GLB: full 3D model ---------- */
// userData that survives export. Anything non-primitive (materials, vectors)
// would make GLTFExporter throw while serialising `extras` and drop ALL metadata.
const META_KEYS = ["category", "phase", "label", "floor", "maxFloor", "totalH"];

/**
 * Temporarily put the scene into a clean, exportable state:
 *  - original (non ghost/x-ray) materials restored
 *  - wireframe off
 *  - explode offsets undone
 *  - everything visible
 *  - userData reduced to plain primitives
 * Returns a restore() function. Works on both the live scene and a clone.
 */
function prepareForExport(group) {
  const restore = [];
  group.traverse((o) => {
    const u = o.userData || (o.userData = {});
    const entry = { o, material: o.material, visible: o.visible, userData: u, pos: null, wf: null };

    if (typeof o.userData._basePos !== "undefined" && o.position) {
      entry.pos = o.position.clone();
      o.position.copy(o.userData._basePos);
    }
    const orig = u._origMat;
    if (o.isMesh && orig) {
      entry.material = o.material;
      o.material = orig;
    }
    if (o.material && "wireframe" in o.material && o.material.wireframe) {
      entry.wf = true;
      o.material.wireframe = false;
    }
    o.visible = true;

    // replace userData with a primitive-only copy
    const clean = {};
    for (const k of META_KEYS) if (u[k] !== undefined) clean[k] = u[k];
    o.userData = clean;
    entry.userData = u;
    restore.push(entry);
  });
  return () => {
    for (const e of restore) {
      e.o.userData = e.userData;
      if (e.material) e.o.material = e.material;
      if (e.pos && e.o.position) e.o.position.copy(e.pos);
      if (e.wf && e.o.material) e.o.material.wireframe = true;
      e.o.visible = e.visible;
    }
  };
}

export function buildGLB(city) {
  if (!city) return Promise.reject(new Error("no city"));
  const restore = prepareForExport(city.group);
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      city.group,
      (result) => { restore(); resolve(result); },
      (err) => { restore(); reject(err); },
      { binary: true, onlyVisible: false, includeCustomExtensions: true }
    );
  });
}

export async function exportGLB(city, state) {
  const buf = await buildGLB(city);
  download(new Blob([buf], { type: "model/gltf-binary" }), `frontier-city-${state.seed}.glb`);
  return buf;
}
