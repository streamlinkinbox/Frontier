import * as THREE from 'three';
import { createMaterials } from '../src/core/materials.js';
import { buildFreighter } from '../src/ships/freighter.js';
import { renderObject } from './raster.mjs';
const f = buildFreighter(createMaterials());
const mk = (which, az, el, out) => {
  const g = new THREE.Group();
  const grp = which === 'bow' ? f.bowGroup : f.sternGroup;
  g.add(grp.clone(true));
  renderObject(g, { azimuth: az, elevation: el, out, width: 1100, height: 700, target: which === 'bow' ? [38, 8, 0] : [-34, 9, 0], distance: 105 });
  console.log('wrote', out);
};
mk('bow', 30, 18, 'previews/freighter_bow.png');
mk('stern', -70, 20, 'previews/freighter_stern.png');
