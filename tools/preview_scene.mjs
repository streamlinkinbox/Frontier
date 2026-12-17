import * as THREE from 'three';
import { createMaterials } from '../src/core/materials.js';
import { buildDesertScene } from '../src/env/desert.js';
import { buildUnderwaterScene } from '../src/env/underwater.js';
import { renderObject } from './raster.mjs';

const which = process.argv[2] || 'desert';
const az = parseFloat(process.argv[3] ?? '35');
const el = parseFloat(process.argv[4] ?? '18');
const dist = parseFloat(process.argv[5] ?? '70');
const out = process.argv[6] || `previews/scene_${which}.png`;
const mats = createMaterials();
const env = which === 'desert' ? buildDesertScene(mats) : buildUnderwaterScene(mats);
const preset = env.presets[0];
const bg = which === 'desert' ? [0.78, 0.68, 0.55] : [0.05, 0.16, 0.19];
renderObject(env.scene, {
  out, width: 1280, height: 760, background: bg, filter: (o) => o.isMesh,
  eye: preset.position, aim: preset.target, fov: preset.fov,
});
console.log('wrote', out);
