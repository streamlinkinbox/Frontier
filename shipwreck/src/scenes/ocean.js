import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { PAL, setShadow, flatMat } from '../materials.js';
import { buildTerrain, buildMound } from '../geometry/terrain.js';
import { buildOldShip, buildFallenMast } from '../geometry/oldShip.js';
import { buildModernShip } from '../geometry/modernShip.js';
import {
  buildRock, buildCoral, buildBrainCoral, buildSeaweed, buildStarfish,
  buildBubbleField, buildFishSchool, scatterDebris,
} from '../geometry/props.js';

export function buildOceanScene() {
  const rnd = mulberry32(9090);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d3048);
  scene.fog = new THREE.FogExp2(0x0d3048, 0.0118);

  const root = new THREE.Group();
  root.name = 'OceanShipwreckScene';
  scene.add(root);

  // ---- seabed ----
  root.add(buildTerrain({
    size: 340, segments: 190, amplitude: 4.8, seed: 12,
    ripple: 0.14, rippleFreq: 0.24, ridged: true, color: PAL.seabed, warp: 2.2,
    moundAt: [
      { x: -18, z: -6, radius: 26, height: 1.6 },
      { x: 20, z: 10, radius: 22, height: 1.4 },
      { x: 40, z: -26, radius: 24, height: 1.8 },
    ],
  }));

  // ---- modern freighter snapped in two across the seabed ----
  const stern = buildModernShip({ piece: 'stern', seed: 5 });
  stern.position.set(-18, -1.4, -6);
  stern.rotation.set(0.07, 0.28, 0.2);
  root.add(stern);

  const bow = buildModernShip({ piece: 'bow', seed: 5 });
  bow.position.set(19, -1.8, 9);
  bow.rotation.set(-0.04, 0.5, -0.28);
  root.add(bow);

  // ---- old galleon listing nearby, coral-encrusted ----
  const galleon = buildOldShip({ piece: 'full', seed: 21, mastStates: ['broken', 'broken', 'broken'] });
  galleon.position.set(42, 1.4, -24);
  galleon.rotation.set(0.1, -1.15, -0.58);
  root.add(galleon);

  // ---- debris field between the wrecks ----
  root.add(scatterDebris({ count: 24, origin: [2, 2], spread: 48, angle: -0.35, seed: 303 }));
  const fallen = buildFallenMast({ seed: 9, length: 16 });
  fallen.position.set(2, 0.8, -14);
  fallen.rotation.y = -0.6;
  root.add(fallen);

  // ---- rocks ----
  for (let i = 0; i < 13; i++) {
    const rock = buildRock({
      radius: 1.2 + rnd() * 3.8,
      seed: 200 + i * 9,
      color: i % 3 === 0 ? PAL.seabedDark : PAL.rock,
      squash: 0.5 + rnd() * 0.55,
    });
    const a = rnd() * Math.PI * 2;
    const d = 20 + rnd() * 80;
    rock.position.set(Math.cos(a) * d, rnd() * 0.6, Math.sin(a) * d);
    rock.rotation.y = rnd() * Math.PI * 2;
    root.add(rock);
  }

  // ---- reef clusters: coral, brain coral, kelp, starfish ----
  const coralColors = [PAL.coralRed, PAL.coralOrange, PAL.coralPurple, PAL.coralCream];
  const cluster = (x, z, s, seed) => {
    const g = new THREE.Group();
    const r = mulberry32(seed);
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const coral = buildCoral({
        seed: seed + i * 13,
        color: coralColors[Math.floor(r() * coralColors.length)],
        height: (1.3 + r() * 1.6) * s,
      });
      coral.position.set((r() - 0.5) * 3.2 * s, 0, (r() - 0.5) * 3.2 * s);
      coral.rotation.y = r() * Math.PI * 2;
      g.add(coral);
    }
    const brain = buildBrainCoral({ radius: (0.8 + r() * 0.9) * s, seed: seed + 77, color: PAL.coralCream });
    brain.position.set((r() - 0.5) * 3 * s, 0.2, (r() - 0.5) * 3 * s);
    g.add(brain);
    const weed = buildSeaweed({ seed: seed + 41, height: (2 + r() * 1.6) * s, blades: 5 + Math.floor(r() * 4) });
    weed.position.set((r() - 0.5) * 3.4 * s, 0, (r() - 0.5) * 3.4 * s);
    g.add(weed);
    const star = buildStarfish({ radius: 0.5 * s, color: PAL.coralOrange });
    star.position.set((r() - 0.5) * 3 * s, 0.25, (r() - 0.5) * 3 * s);
    g.add(star);
    g.position.set(x, 0, z);
    return g;
  };

  const clusterSpots = [
    [-24, 2, 1.3], [-10, -12, 1.0], [6, -4, 1.15], [14, 16, 1.25],
    [26, 2, 1.0], [38, -14, 1.35], [46, -30, 1.1], [30, -28, 1.0],
    [-30, -16, 1.2], [-6, 18, 1.1], [12, -22, 1.2], [52, -12, 1.15],
    [-38, 10, 1.05], [0, 30, 1.2], [22, 28, 1.0],
  ];
  clusterSpots.forEach(([x, z, s], i) => root.add(cluster(x, z, s, 350 + i * 21)));

  // coral growing directly on the wrecks (placed at hull contact points)
  const hullCoral = [
    [-24, 1.5, -2, 1.1], [-13, 1.2, -12, 1.0], [12, 1.1, 14, 1.2],
    [24, 1.3, 3, 1.0], [38, 3.2, -20, 1.15], [46, 2.6, -28, 1.0],
  ];
  hullCoral.forEach(([x, y, z, s], i) => {
    const c = buildCoral({ seed: 700 + i * 17, color: coralColors[i % coralColors.length], height: 1.6 * s });
    c.position.set(x, y, z);
    root.add(c);
  });

  // ---- water surface (seen from below) ----
  const waterGeo = new THREE.PlaneGeometry(520, 520, 24, 24);
  waterGeo.rotateX(Math.PI / 2);
  const wpos = waterGeo.attributes.position;
  for (let i = 0; i < wpos.count; i++) {
    const x = wpos.getX(i);
    const z = wpos.getZ(i);
    wpos.setY(i, Math.sin(x * 0.045) * 0.9 + Math.cos(z * 0.052 + 1.7) * 0.9);
  }
  waterGeo.computeVertexNormals();
  const water = new THREE.Mesh(waterGeo, flatMat(PAL.water, {
    roughness: 0.22, metalness: 0.15, transparent: true, opacity: 0.34,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  water.position.y = 30;
  scene.add(water);

  // ---- light shafts ----
  const shaftMat = new THREE.MeshBasicMaterial({
    color: PAL.shaft, transparent: true, opacity: 0.05,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const shafts = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(6 + rnd() * 5, 62, 12, 1, true), shaftMat);
    shaft.position.set(-46 + i * 24 + rnd() * 8, 18, -30 + rnd() * 60);
    shaft.rotation.set((rnd() - 0.5) * 0.22, 0, (rnd() - 0.5) * 0.22);
    shafts.add(shaft);
  }
  scene.add(shafts);

  // ---- animated life: bubbles + fish ----
  const bubbles = buildBubbleField({ count: 110, area: 130, height: 30, seed: 9 });
  bubbles.mesh.userData.transient = true;
  scene.add(bubbles.mesh);

  const fish = buildFishSchool({ count: 52, radius: 22, y: 13, seed: 13 });
  fish.mesh.userData.transient = true;
  scene.add(fish.mesh);

  // ---- lighting: filtered surface light ----
  const sun = new THREE.DirectionalLight(0x9fd0ff, 1.85);
  sun.position.set(42, 120, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  sun.shadow.bias = -0.0007;
  scene.add(sun);

  scene.add(new THREE.HemisphereLight(0x2e7fb8, 0x0a2233, 1.3));
  scene.add(new THREE.AmbientLight(0x27506b, 0.4));

  setShadow(root);
  water.castShadow = false;

  return {
    scene,
    root,
    camera: {
      pos: new THREE.Vector3(48, 22, 54),
      target: new THREE.Vector3(2, 8, 0),
    },
    update: (t) => {
      bubbles.update(t);
      fish.update(t);
      shafts.rotation.y = t * 0.016;
    },
    label: 'Ocean Wreck',
  };
}
