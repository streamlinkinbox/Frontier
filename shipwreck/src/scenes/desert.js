import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { PAL, setShadow } from '../materials.js';
import { buildTerrain, buildMound } from '../geometry/terrain.js';
import { buildOldShip, buildFallenMast } from '../geometry/oldShip.js';
import { buildModernShip } from '../geometry/modernShip.js';
import {
  buildRock, buildDeadTree, buildCactus, scatterDebris,
} from '../geometry/props.js';

export function buildDesertScene() {
  const rnd = mulberry32(4242);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xecd6b2);
  scene.fog = new THREE.FogExp2(0xecd6b2, 0.0058);

  const root = new THREE.Group();
  root.name = 'DesertShipwreckScene';
  scene.add(root);

  // ---- dunes ----
  root.add(buildTerrain({
    size: 320, segments: 210, amplitude: 7.2, seed: 4,
    ripple: 0.26, rippleFreq: 0.3, color: PAL.sand, warp: 2.6,
    moundAt: [
      { x: -3, z: 3, radius: 24, height: 2.4 },
      { x: 32, z: -30, radius: 20, height: 3.0 },
      { x: -30, z: 22, radius: 18, height: 1.8 },
    ],
  }));

  // ---- hero: old galleon, half-buried, bow riding up a dune ----
  const galleon = buildOldShip({ piece: 'full', seed: 21, mastStates: ['broken', 'broken', 'standing'] });
  galleon.position.set(-3, 2.6, 3);
  galleon.rotation.set(0.21, -0.52, 0.17);
  root.add(galleon);

  // sand piled against the hull
  const mounds = [
    [-10, 12, 12, 2.6], [8, -7, 10, 2.2], [14, 9, 9, 1.7], [-18, -4, 11, 2.1],
  ];
  for (const [x, z, r, h] of mounds) {
    const m = buildMound({ radius: r, height: h, seed: Math.floor(rnd() * 999), color: PAL.sand });
    m.position.set(x, 0.2, z);
    root.add(m);
  }

  // ---- background: modern freighter stern section, capsized in the sand ----
  const stern = buildModernShip({ piece: 'stern', seed: 5 });
  stern.position.set(34, -3.2, -32);
  stern.rotation.set(-0.16, 0.95, -0.52);
  root.add(stern);

  // ---- debris drift line ----
  const debris = scatterDebris({ count: 30, origin: [2, 2], spread: 52, angle: 0.55, seed: 77 });
  root.add(debris);

  const fallen = buildFallenMast({ seed: 8, length: 17 });
  fallen.position.set(-16, 0.9, 13);
  fallen.rotation.y = 0.72;
  root.add(fallen);

  const fallen2 = buildFallenMast({ seed: 12, length: 11 });
  fallen2.position.set(22, 0.7, -12);
  fallen2.rotation.y = -1.15;
  root.add(fallen2);

  // ---- rocks / flora ----
  for (let i = 0; i < 11; i++) {
    const rock = buildRock({
      radius: 1 + rnd() * 3.4,
      seed: 100 + i * 7,
      color: i % 3 === 0 ? PAL.rockDark : PAL.rock,
      squash: 0.55 + rnd() * 0.5,
    });
    const a = rnd() * Math.PI * 2;
    const d = 26 + rnd() * 72;
    rock.position.set(Math.cos(a) * d, rnd() * 0.8, Math.sin(a) * d);
    rock.rotation.y = rnd() * Math.PI * 2;
    root.add(rock);
  }

  const tree = buildDeadTree({ seed: 3, height: 8.5 });
  tree.position.set(-27, 0.4, 19);
  tree.rotation.y = 0.8;
  root.add(tree);

  for (let i = 0; i < 3; i++) {
    const cactus = buildCactus({ seed: 5 + i * 3, height: 2.8 + rnd() * 1.6 });
    cactus.position.set(-38 + i * 26 + rnd() * 10, 0, 30 + rnd() * 18);
    root.add(cactus);
  }

  // ---- lighting: hard desert sun ----
  const sun = new THREE.DirectionalLight(0xffe3b3, 2.9);
  sun.position.set(78, 92, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  sun.shadow.camera.left = -115;
  sun.shadow.camera.right = 115;
  sun.shadow.camera.top = 115;
  sun.shadow.camera.bottom = -115;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  scene.add(new THREE.HemisphereLight(0xbcd9ff, 0xc0925c, 0.95));
  scene.add(new THREE.AmbientLight(0xffe9cf, 0.24));

  setShadow(root);

  return {
    scene,
    root,
    camera: {
      pos: new THREE.Vector3(46, 21, 52),
      target: new THREE.Vector3(-2, 6, 2),
    },
    update: () => {},
    label: 'Desert Wreck',
  };
}
