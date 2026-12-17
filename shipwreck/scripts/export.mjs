/**
 * Node-side GLB export — writes game-ready assets to shipwreck/exports/.
 *
 * Usage:  npm run export
 */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Minimal FileReader shim: GLTFExporter reads its output Blob through FileReader,
// which exists in browsers but not in Node.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend();
      });
    }
  };
}

import { buildOldShip, buildFallenMast } from '../src/geometry/oldShip.js';
import { buildModernShip } from '../src/geometry/modernShip.js';
import { buildDesertScene } from '../src/scenes/desert.js';
import { buildOceanScene } from '../src/scenes/ocean.js';
import { setShadow } from '../src/materials.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'exports');
fs.mkdirSync(outDir, { recursive: true });

// Strip preview-only dressing (instanced bubbles/fish, light shafts) before export.
function stripTransient(root) {
  const doomed = [];
  root.traverse((o) => {
    if (o.userData?.transient) doomed.push(o);
    if (o.name === 'SceneDressing') doomed.push(o);
  });
  doomed.forEach((o) => o.parent?.remove(o));
  return root;
}

async function exportGroup(fileName, object) {
  const exporter = new GLTFExporter();
  const buffer = await exporter.parseAsync(stripTransient(object), { binary: true });
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, Buffer.from(buffer));
  const kb = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`  ✓ ${fileName.padEnd(30)} ${String(kb).padStart(7)} KB`);
}

console.log('Exporting shipwreck GLB assets →', outDir);

await exportGroup(
  'old_galleon_wreck.glb',
  setShadow(buildOldShip({ piece: 'full', seed: 21, mastStates: ['broken', 'broken', 'standing'] }))
);
await exportGroup(
  'old_galleon_bow_section.glb',
  setShadow(buildOldShip({ piece: 'bow', seed: 21 }))
);
await exportGroup(
  'modern_freighter_wreck.glb',
  setShadow(buildModernShip({ piece: 'full', seed: 5 }))
);
await exportGroup(
  'modern_freighter_stern_section.glb',
  setShadow(buildModernShip({ piece: 'stern', seed: 5 }))
);
await exportGroup(
  'modern_freighter_bow_section.glb',
  setShadow(buildModernShip({ piece: 'bow', seed: 5 }))
);
await exportGroup('fallen_mast.glb', setShadow(buildFallenMast({ seed: 8 })));

const desert = buildDesertScene();
await exportGroup('desert_shipwreck_scene.glb', desert.scene);

const ocean = buildOceanScene();
await exportGroup('ocean_shipwreck_scene.glb', ocean.scene);

console.log('Done. Drop the GLBs straight into Unity / Unreal / Blender.');
