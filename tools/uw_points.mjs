import * as THREE from 'three';
import { createMaterials } from '../src/core/materials.js';
import { buildUnderwaterScene } from '../src/env/underwater.js';
const env = buildUnderwaterScene(createMaterials());
const f = env.wreck;
const find = (n) => { let r = null; f.traverse(o => { if (o.name === n) r = o; }); return r; };
for (const n of ['freighter-stern', 'freighter-bow']) {
  const g = find(n);
  const b = new THREE.Box3().setFromObject(g);
  console.log(n, 'min', b.min.toArray().map(v=>+v.toFixed(1)), 'max', b.max.toArray().map(v=>+v.toFixed(1)));
}
const stern = find('freighter-stern');
const prop = new THREE.Vector3(-62, 2.2, 0).applyMatrix4(stern.matrixWorld);
console.log('prop', prop.toArray().map(v=>+v.toFixed(1)));
