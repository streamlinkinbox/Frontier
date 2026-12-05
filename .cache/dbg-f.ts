import * as THREE from 'three';
const mockCtx = new Proxy({}, { get(_t, p) { if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop: () => {} }); if (p === 'getImageData' || p === 'createImageData') return (w: number, _y: number, ww?: number, hh?: number) => ({ data: new Uint8ClampedArray((ww ?? w ?? 256) * (hh ?? _y ?? 256) * 4) }); return () => {}; }, set() { return true; } });
(globalThis as any).window = { devicePixelRatio: 1 };
(globalThis as any).document = { createElement: () => ({ width: 256, height: 256, getContext: () => mockCtx }) };
import { createVineBotanyAssetPack } from '../src/vinesLab/vineBotanyAssets';
import { VineArenaEnvironment } from '../src/vinesLab/vineArenaEnvironment';
import { GlitterAttractorSystem } from '../src/vinesLab/glitterAttractorSystem';
import { VineSimulationEngine } from '../src/vinesLab/vineSimulationEngine';
const assets = createVineBotanyAssetPack();
const arena = new VineArenaEnvironment(assets);
const glitter = new GlitterAttractorSystem();
const vines = new VineSimulationEngine(assets, arena, glitter);
arena.car.autoDriveEnabled = false;
arena.car.resetCarPose(new THREE.Vector3(-12.5, 0.56, 9.5), 0);
vines.plantSeed(new THREE.Vector3(-2.05, 0.45, -3.54), new THREE.Vector3(0,0,1), 'ENGLISH_IVY', new THREE.Vector3(-0.1,0.96,0.1).normalize(), null, 22);
vines.plantSeed(new THREE.Vector3(1.94, 0.34, -1.6), new THREE.Vector3(1,0,0), 'WISTERIA_LIANA', new THREE.Vector3(0,0.98,0.15).normalize(), null, 24);
vines.plantSeed(new THREE.Vector3(5.26, 0.34, 2.4), new THREE.Vector3(-1,0,0), 'WISTERIA_LIANA', new THREE.Vector3(-0.1,0.96,-0.2).normalize(), null, 22);
vines.plantSeed(new THREE.Vector3(-3.6, 0.45, 0.92), new THREE.Vector3(0,0,1), 'LUX_MYCELIAL', new THREE.Vector3(0,1,0), null, 6);
vines.plantSeed(new THREE.Vector3(-0.35, 0.02, 0.05), new THREE.Vector3(0,1,0), 'PREDATORY_SNARE', new THREE.Vector3(0.08,0.96,0.25).normalize(), null, 13);
vines.plantSeed(new THREE.Vector3(1.8, 0.34, 2.24), new THREE.Vector3(0,0,-1), 'PASSIFLORA_TENDRIL', new THREE.Vector3(0.18,0.96,-0.18).normalize(), null, 18);
const dt = 1/60;
const snap = new Map<number, {pos:THREE.Vector3, rest:THREE.Vector3, restLen:number, comp:number}>();
for (let step = 0; step < 200; step++) {
  arena.stepPhysics(dt, step*dt);
  glitter.update(dt, step*dt, arena.movingBodies);
  vines.update(dt, step*dt);
  for (const n of vines.nodes) {
    const idx = vines.nodes.indexOf(n);
    const s0 = snap.get(n.id);
    if (s0) {
      const j = n.pos.distanceTo(s0.pos);
      if (j > 0.05) {
        // find neighbors
        const parent = n.parentIdx >= 0 ? vines.nodes[n.parentIdx] : null;
        const pPrev = parent ? snap.get(parent.id) : null;
        console.log(`step=${step} id=${n.id} jump=${(j*1000).toFixed(0)}mm posDelta=(d) restDelta=${n.restPos.distanceTo(s0.rest).toFixed(4)} restLen ${s0.restLen.toFixed(3)}->${n.restLen.toFixed(3)} comp ${s0.comp.toFixed(3)}->${vines['nodeFreeCompliance'][idx].toFixed(3)} parentJump=${parent && pPrev ? parent.pos.distanceTo(pPrev.pos).toFixed(4) : 'n/a'} kids=${n.children.length} holes=${n.isRoot} severed=${n.severed}`);
      }
    }
    snap.set(n.id, { pos: n.pos.clone(), rest: n.restPos.clone(), restLen: n.restLen, comp: vines['nodeFreeCompliance'][idx] });
  }
}
