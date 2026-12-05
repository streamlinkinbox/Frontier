import * as THREE from 'three';

// Mock DOM Canvas for Node headless verification
const mockCtx = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      if (prop === 'measureText') {
        return () => ({ width: 40 });
      }
      return () => {};
    },
    set() {
      return true;
    },
  }
);
(globalThis as any).document = {
  createElement: () => ({
    width: 128,
    height: 128,
    getContext: () => mockCtx,
    style: {},
    appendChild: () => {},
    querySelector: () => ({ addEventListener: () => {}, classList: { toggle: () => {} }, style: {} }),
    querySelectorAll: () => [],
  }),
  head: { appendChild: () => {} },
};

import { CRANE_PROP_CATALOG, IndustrialCranesLibrary } from '../src/world/industrialCranesProps';
import { ROBOT_PROP_CATALOG, IndustrialRobotsLibrary } from '../src/world/industrialRobotsProps';
import { FACTORY_SYSTEM_CATALOG, IndustrialFactorySystemsLibrary } from '../src/world/industrialFactorySystems';
import { MEGA_FOUNDRY_PROP_CATALOG, MegaFoundryPropsLibrary } from '../src/world/megaFoundryProps';
import { LIGHTING_FIXTURE_CATALOG, ArchitecturalLightingLibrary } from '../src/world/architecturalLightingProps';

function auditGroup(label: string, root: THREE.Group, updateFn?: (d: number, t: number) => void) {
  let nanCount = 0;
  for (const dep of [0.0, 0.5, 1.0]) {
    if (updateFn) updateFn(dep, dep * 2.3);
    root.updateMatrixWorld(true);

    root.traverse((obj) => {
      for (const e of obj.matrixWorld.elements) {
        if (!Number.isFinite(e)) nanCount++;
      }
      if (obj instanceof THREE.Mesh) {
        const pos = obj.geometry.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            if (
              !Number.isFinite(pos.getX(i)) ||
              !Number.isFinite(pos.getY(i)) ||
              !Number.isFinite(pos.getZ(i))
            ) {
              nanCount++;
            }
          }
        }
      }
    });
  }

  // Check connected components across ALL kinematic extremes (deploy = 0.0, 0.5, 1.0)!
  let maxComponents = 1;
  for (const testDep of [0.0, 0.5, 1.0]) {
    if (updateFn) updateFn(testDep, 1.0);
    root.updateMatrixWorld(true);

    const depMeshes: THREE.Box3[] = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        const b = new THREE.Box3().setFromObject(obj);
        if (!b.isEmpty()) depMeshes.push(b);
      }
    });
    const vis = new Uint8Array(depMeshes.length);
    let compCount = 0;
    for (let i = 0; i < depMeshes.length; i++) {
      if (vis[i]) continue;
      compCount++;
      const q = [i];
      vis[i] = 1;
      while (q.length > 0) {
        const c = q.pop()!;
        const exp = depMeshes[c].clone().expandByScalar(0.035);
        for (let j = 0; j < depMeshes.length; j++) {
          if (!vis[j] && exp.intersectsBox(depMeshes[j])) {
            vis[j] = 1;
            q.push(j);
          }
        }
      }
    }
    if (compCount > maxComponents) maxComponents = compCount;
  }

  // At deploy = 0.5, collect detailed summary
  if (updateFn) updateFn(0.5, 1.0);
  root.updateMatrixWorld(true);

  const meshes: Array<{ mesh: THREE.Mesh; box: THREE.Box3; triCount: number }> = [];
  let totalTris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.visible) {
      const box = new THREE.Box3().setFromObject(obj);
      const idx = obj.geometry.index;
      const pos = obj.geometry.attributes.position;
      const tris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
      totalTris += tris;
      if (!box.isEmpty()) {
        meshes.push({ mesh: obj, box, triCount: tris });
      }
    }
  });

  // Adjacency check with 35mm tolerance (catches any truly floating parts > 3.5cm from everything!)
  const eps = 0.035;
  const visited = new Uint8Array(meshes.length);
  const components: number[][] = [];

  for (let i = 0; i < meshes.length; i++) {
    if (visited[i]) continue;
    const comp: number[] = [];
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const cur = queue.pop()!;
      comp.push(cur);
      const expanded = meshes[cur].box.clone().expandByScalar(eps);
      for (let j = 0; j < meshes.length; j++) {
        if (!visited[j] && expanded.intersectsBox(meshes[j].box)) {
          visited[j] = 1;
          queue.push(j);
        }
      }
    }
    components.push(comp);
  }

  const fullBox = new THREE.Box3().setFromObject(root);
  console.log(
    `[${label}] meshes=${meshes.length} tris=${Math.round(totalTris)} NaNs=${nanCount} components=${Math.max(components.length, maxComponents)} y=[${fullBox.min.y.toFixed(3)}, ${fullBox.max.y.toFixed(3)}]`
  );

  if (components.length > 1) {
    // Sort largest first, print details of any detached subcomponents!
    components.sort((a, b) => b.length - a.length);
    for (let c = 1; c < components.length; c++) {
      const sub = components[c];
      const subBox = new THREE.Box3();
      for (const idx of sub) subBox.union(meshes[idx].box);
      const center = subBox.getCenter(new THREE.Vector3());
      // Find minimum distance to main component[0]
      let minDist = Infinity;
      for (const idx of sub) {
        const pt = meshes[idx].box.getCenter(new THREE.Vector3());
        for (const mIdx of components[0]) {
          const d = meshes[mIdx].box.distanceToPoint(pt);
          if (d < minDist) minDist = d;
        }
      }
      console.log(
        `   -> Subcomponent #${c}: ${sub.length} mesh(es) at center=(${center.x.toFixed(3)}, ${center.y.toFixed(3)}, ${center.z.toFixed(3)}) geo=${meshes[sub[0]].mesh.geometry.type} minGap~${minDist.toFixed(3)}m`
      );
    }
  }
}

const cranesLib = new IndustrialCranesLibrary();
for (const c of CRANE_PROP_CATALOG) {
  const built = cranesLib.createCrane(c.id, true);
  auditGroup(`CRANE:${c.code}`, built.root, built.updateKinematics);
}

const robotsLib = new IndustrialRobotsLibrary();
for (const r of ROBOT_PROP_CATALOG) {
  const built = robotsLib.createRobot(r.id, true);
  auditGroup(`ROBOT:${r.code}`, built.root, built.updateKinematics);
}

const factoryLib = new IndustrialFactorySystemsLibrary();
for (const f of FACTORY_SYSTEM_CATALOG) {
  const built = factoryLib.createSystem(f.id, true);
  auditGroup(`FACTORY:${f.code}`, built.root, built.updateKinematics);
}

const foundryLib = new MegaFoundryPropsLibrary();
for (const f of MEGA_FOUNDRY_PROP_CATALOG) {
  const built = foundryLib.createProp(f.id, true);
  auditGroup(`FOUNDRY:${f.code}(floorY=${f.floorY})`, built.root, built.updateKinematics);
}

const lightLib = new ArchitecturalLightingLibrary();
let lightNaNs = 0;
for (const l of LIGHTING_FIXTURE_CATALOG) {
  const built = lightLib.createFixture(l.id, 0.85);
  built.root.updateMatrixWorld(true);
  built.root.traverse((o) => {
    for (const e of o.matrixWorld.elements) if (!Number.isFinite(e)) lightNaNs++;
  });
}
console.log(`[LIGHTS:17] verified all 17 architectural luminaires, NaNs=${lightNaNs}`);
