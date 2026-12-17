import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createMaterials } from '../src/core/materials.js';
import { buildGalleon } from '../src/ships/galleon.js';
import { buildFreighter } from '../src/ships/freighter.js';

// Minimal FileReader shim so GLTFExporter can run headless in Node.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() { this.result = null; this.onloadend = null; this.onerror = null; }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => { this.result = buf; this.onloadend?.(); }).catch((e) => this.onerror?.(e));
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        this.onloadend?.();
      }).catch((e) => this.onerror?.(e));
    }
  };
}

const outDir = 'public/assets';
fs.mkdirSync(outDir, { recursive: true });

const exporter = new GLTFExporter();

function exportWreck(group, name) {
  group.updateMatrixWorld(true);
  return new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (buf) => {
        const file = path.join(outDir, `${name}.glb`);
        fs.writeFileSync(file, Buffer.from(buf));
        const mb = (fs.statSync(file).size / 1024 / 1024).toFixed(2);
        console.log(`wrote ${file} (${mb} MB)`);
        resolve();
      },
      reject,
      { binary: true, onlyVisible: true }
    );
  });
}

const mats = createMaterials();
const galleon = buildGalleon(mats);
// posed as it appears in the desert scene
galleon.bowGroup.position.set(1.15, 0.45, 0.12);
galleon.bowGroup.rotation.set(0.06, 0.035, 0.115);
galleon.sternGroup.position.set(-0.35, -0.35, 0);
galleon.sternGroup.rotation.set(0.055, -0.02, -0.035);
await exportWreck(galleon.group, 'galleon-wreck');

const freighter = buildFreighter(mats);
freighter.bowGroup.position.set(0, 0, 0);
freighter.sternGroup.position.set(-12, 0, 0);
freighter.sternGroup.rotation.set(0, 0.25, 0);
await exportWreck(freighter.group, 'freighter-wreck');
console.log('done');
