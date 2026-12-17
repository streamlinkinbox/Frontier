import * as THREE from 'three';
import { createMaterials } from '../src/core/materials.js';
import { buildGalleon } from '../src/ships/galleon.js';
import { renderObject } from './raster.mjs';

const m = createMaterials();
const g = buildGalleon(m);
// bow lifted a touch, stern settled — preview composition
g.bowGroup.rotation.z = 0.115;
g.bowGroup.rotation.y = 0.03;
g.bowGroup.position.set(3.1, 0.55, 0.2);
g.sternGroup.rotation.z = -0.03;
g.sternGroup.rotation.x = 0.06;
g.sternGroup.position.set(-1.0, 0.2, 0);

const args = process.argv.slice(2);
const az = parseFloat(args[0] ?? '35');
const el = parseFloat(args[1] ?? '20');
const out = args[2] ?? 'previews/galleon.png';
const r = renderObject(g.group, { azimuth: az, elevation: el, out, width: 1100, height: 720, target: [0, 4.4, 0], distance: 52 });
console.log('drawn', r.drawn, 'radius', r.radius.toFixed(2), '->', out);
