// ============================================================
// Assembles one building: geometry layers → merged meshes
// with progressive-reveal uniforms (construction timeline).
// ============================================================
import * as THREE from 'three';
import { Layers, createLayerMaterial, applyBirth, makeDepthMaterial } from '../core/geo.js';
import { LAYERS } from '../core/palette.js';
import { buildStructure } from './structure.js';
import { buildFacade } from './facade.js';
import { buildLobby } from './lobby.js';
import { buildRooftop } from './rooftop.js';
import { buildMEP } from './mep.js';
import { buildDamage, keepStories, brokenColumnSet } from './damage.js';

export function buildBuilding(spec) {
  // derive damage-dependent state first (all builders read it)
  spec.maxFloor = keepStories(spec, spec.damage);
  spec.sheared = spec.maxFloor < spec.floors;
  spec.brokenCols = brokenColumnSet(spec, spec.damage, spec.maxFloor);

  const L = new Layers();
  buildStructure(spec, L);
  buildFacade(spec, L);
  buildLobby(spec, L);
  buildRooftop(spec, L);
  buildMEP(spec, L);
  buildDamage(spec, L);

  const geos = L.build();
  const uniforms = {
    progress: { value: 0 },
    force: { value: 0 },
  };
  const depthMat = makeDepthMaterial(uniforms);

  const group = new THREE.Group();
  group.name = spec.name;
  const mats = {};

  for (const [key, geo] of geos) {
    const def = LAYERS[key];
    const mat = createLayerMaterial(key, spec.style);
    applyBirth(mat, uniforms, !!def.force);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !!def.shadow;
    mesh.receiveShadow = !!def.receive;
    if (mesh.castShadow) mesh.customDepthMaterial = depthMat;
    if (key === 'glass') mesh.renderOrder = 2;
    mesh.userData.spec = spec;
    group.add(mesh);
    mats[key] = mat;
  }

  group.position.set(spec.cx, 0, spec.cz);
  group.userData.spec = spec;
  group.userData.uniforms = uniforms;
  group.userData.mats = mats;
  group.userData.depthMat = depthMat;

  // world-space bounds for picking
  const H = spec.ySlab[spec.floors] + 4;
  spec.bbox = new THREE.Box3(
    new THREE.Vector3(spec.cx - spec.w / 2 - 1, -1, spec.cz - spec.d / 2 - 1),
    new THREE.Vector3(spec.cx + spec.w / 2 + 1, H, spec.cz + spec.d / 2 + 1)
  );
  spec.heightM = Math.round(spec.ySlab[spec.floors] + (spec.type === 'tower' ? 4.5 : 3.4));
  spec.stageNow = 0;

  return group;
}

/** set a building's construction progress (0..6) */
export function setBuildingProgress(group, p) {
  const u = group.userData.uniforms;
  if (u) u.progress.value = Math.max(0, Math.min(6, p));
}
