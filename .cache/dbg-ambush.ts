import * as THREE from 'three';
const mockCtx = new Proxy({}, { get(_t, p) { if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop: () => {} }); if (p === 'getImageData' || p === 'createImageData') return (w: number, _y: number, ww?: number, hh?: number) => ({ data: new Uint8ClampedArray((ww ?? w ?? 256) * (hh ?? _y ?? 256) * 4) }); return () => {}; }, set() { return true; } });
(globalThis as any).window = { devicePixelRatio: 1 };
(globalThis as any).document = { createElement: () => ({ width: 256, height: 256, getContext: () => mockCtx }) };
import { createVineBotanyAssetPack } from '../src/vinesLab/vineBotanyAssets';
import { VineArenaEnvironment } from '../src/vinesLab/vineArenaEnvironment';
import { GlitterAttractorSystem } from '../src/vinesLab/glitterAttractorSystem';
import { VineSimulationEngine } from '../src/vinesLab/vineSimulationEngine';
import { CAR_BODY_ID } from '../src/vinesLab/vineVehicleController';
import type { VineSpeciesId } from '../src/vinesLab/vineSpeciesSpecs';
const assets = createVineBotanyAssetPack();
const arena = new VineArenaEnvironment(assets);
const glitter = new GlitterAttractorSystem();
const vines = new VineSimulationEngine(assets, arena, glitter);
vines.params.growthSpeed = 1.15; vines.params.intelligence = 1.25;
// mirror loadCarAmbushPreset
vines.clearAllVines(); glitter.clearAll(); arena.resetMovingBodies();
arena.car.resetCarPose(new THREE.Vector3(-6.2, 0.56, 5.6), -Math.PI*0.5);
arena.car.autoDriveEnabled = true;
const spots: Array<[number, number, VineSpeciesId]> = [
  [-3.8, 3.6, 'PREDATORY_SNARE'], [-3.2, 7.5, 'PASSIFLORA_TENDRIL'], [-0.6, 3.5, 'PREDATORY_SNARE'],
  [0.2, 7.6, 'LUX_MYCELIAL'], [2.6, 3.6, 'PREDATORY_SNARE'], [3.2, 7.4, 'PASSIFLORA_TENDRIL'],
  [5.5, 4.2, 'PREDATORY_SNARE'], [-5.6, 2.2, 'WISTERIA_LIANA'],
];
for (const [ax, az, sp] of spots) vines.plantSeed(new THREE.Vector3(ax, 0.02, az), new THREE.Vector3(0,1,0), sp, new THREE.Vector3(0,0.96, az>5.5?-0.22:0.22).normalize(), null, 16);
const carBody = arena.movingBodies.find(b => b.id === CAR_BODY_ID)!;
let grabs=0, broken=0, colonized=0;
vines.onObjectGrabbedByVine = (b) => { if (b.id === CAR_BODY_ID) grabs++; };
vines.onVineBrokenByCar = () => broken++;
vines.onCarColonizedByVine = () => colonized++;
const dt = 1/60;
let maxY = 0, maxOv = 0;
for (let step = 0; step < 3600; step++) {  // 60 seconds
  arena.stepPhysics(dt, step*dt);
  glitter.update(dt, step*dt, arena.movingBodies);
  vines.update(dt, step*dt);
  for (const n of vines.nodes) if (n.pos.y > maxY) maxY = n.pos.y;
  maxOv = Math.max(maxOv, arena.car.totalOvergrowth);
  if (step % 600 === 0) console.log(`t=${(step*dt).toFixed(0)}s nodes=${vines.nodes.length} grabs=${grabs} broken=${arena.car.vinesBrokenByCar} colonized=${colonized} ov=${(arena.car.totalOvergrowth*100).toFixed(0)}% ws=${(arena.car.windshieldCoverage*100).toFixed(0)}% spd=${arena.car.speedKmh.toFixed(0)}km/h dis=${arena.car.isDisabledByVines} car=(${arena.car.position.x.toFixed(1)},${arena.car.position.z.toFixed(1)})`);
}
// diagnostics
const carRoots = vines.nodes.filter(n => n.isRoot && !n.severed && n.rootBodyId === CAR_BODY_ID);
const carNodes = vines.nodes.filter(n => !n.severed && n.rootBodyId === CAR_BODY_ID);
const plants = new Map<number, number>();
for (const n of carNodes) plants.set(n.plantId, (plants.get(n.plantId) ?? 0) + 1);
const stopped = carNodes.filter(n => n.matureStop).length;
console.log('carRoots', carRoots.length, 'carNodes', carNodes.length, 'plants', [...plants.entries()], 'matureStop', stopped);
const zones: any = (arena.car as any).coverageZones;
const uncovered = zones.filter((z: any) => !z.covered).map((z: any) => `${z.isWindshield?'WS':'HULL'}(${z.localPos.x.toFixed(2)},${z.localPos.y.toFixed(2)},${z.localPos.z.toFixed(2)})`);
console.log('uncovered zones', uncovered.length, uncovered.join(' '));
console.log(`FINAL maxNodeY=${maxY.toFixed(2)} maxOvergrowth=${(maxOv*100).toFixed(0)}% disabled=${arena.car.isDisabledByVines}`);
