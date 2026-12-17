import * as THREE from 'three';
import { createMaterials } from '../src/core/materials.js';
import { buildUnderwaterScene } from '../src/env/underwater.js';
import { buildDesertScene } from '../src/env/desert.js';
const mats = createMaterials();
for (const [name, build] of [['underwater', buildUnderwaterScene], ['desert', buildDesertScene]]) {
  const env = build(mats);
  const b = new THREE.Box3().setFromObject(env.wreck);
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  console.log(name, 'min', b.min.toArray().map(v=>+v.toFixed(1)), 'max', b.max.toArray().map(v=>+v.toFixed(1)));
  console.log('  center', c.toArray().map(v=>+v.toFixed(1)), 'size', s.toArray().map(v=>+v.toFixed(1)));
}
