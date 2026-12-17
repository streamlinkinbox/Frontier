import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
for (const f of ['public/assets/galleon-wreck.glb', 'public/assets/freighter-wreck.glb']) {
  const buf = fs.readFileSync(f);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new Promise((res, rej) => loader.parse(ab, '', res, rej));
  let tris = 0, meshes = 0, withColor = 0;
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (g.attributes.color) withColor++;
  });
  const b = new THREE.Box3().setFromObject(gltf.scene);
  console.log(f, 'meshes', meshes, 'tris', Math.round(tris), 'vertexColors', withColor,
    'size(m)', b.getSize(new THREE.Vector3()).toArray().map(v=>+v.toFixed(1)));
}
