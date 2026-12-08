import * as THREE from 'three';
import { containerTextures, metalTextures } from './textures.js';
import { CONTAINER_SPECS, GROUP } from './physics.js';
import { CFG } from './config.js';

/* ============================================================================
   Cargo.

   Stacks of 40 ft boxes.  Lower tiers are STATIC colliders (they never move,
   which is what a lashing system is for) and the top tiers are DYNAMIC, so the
   storm can pick them up, slide them down the buckled deck and throw them over
   the bulwark.
   ========================================================================== */

const HULL = CFG.ship.beam / 2;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mergeGeoms(list) {
  let total = 0;
  const arrs = list.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    total += ng.attributes.position.count;
    return ng;
  });
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o3 = 0, o2 = 0;
  for (const g of arrs) {
    pos.set(g.attributes.position.array, o3);
    nrm.set(g.attributes.normal.array, o3);
    uv.set(g.attributes.uv.array, o2);
    o3 += g.attributes.position.array.length;
    o2 += g.attributes.uv.array.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

/** Door-end hardware: corner castings, lock bars, door seam. */
function doorDetail(len, h, wid) {
  const parts = [];
  const faceX = len / 2 + 0.01;
  for (const sz of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.18, 0.32, 0.18);
      g.translate(faceX - 0.05, sy * (h / 2 - 0.18), sz * (wid / 2 - 0.1));
      parts.push(g);
    }
  }
  for (let i = 0; i < 7; i++) {
    const z = -wid / 2 + 0.32 + (i / 6) * (wid - 0.64);
    const g = new THREE.CylinderGeometry(0.035, 0.035, h * 0.8, 5);
    g.rotateZ(Math.PI / 2);
    g.translate(faceX + 0.03, 0, z);
    parts.push(g);
  }
  const seam = new THREE.BoxGeometry(0.04, h * 0.84, 0.06);
  seam.translate(faceX, 0, 0);
  parts.push(seam);
  for (const sy of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.1, 0.12, wid * 0.96);
    g.translate(faceX, sy * (h / 2 - 0.12), 0);
    parts.push(g);
  }
  return mergeGeoms(parts);
}

/** Vertical lashing rods + turnbuckles down a stack face. */
function lashingRods(len, wid, height, count = 5) {
  const parts = [];
  for (const sz of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = -len * 0.42 + (i / (count - 1)) * len * 0.84;
      const g = new THREE.CylinderGeometry(0.024, 0.024, height, 4);
      g.translate(x, height / 2, sz * (wid / 2 + 0.035));
      parts.push(g);
      const buckle = new THREE.CylinderGeometry(0.07, 0.07, 0.16, 6);
      buckle.translate(x, 0.3, sz * (wid / 2 + 0.035));
      parts.push(buckle);
    }
  }
  return mergeGeoms(parts);
}

export class Cargo {
  constructor(physics, scene, shipGroup) {
    this.physics = physics;
    this.scene = scene;
    // Cargo lives in SHIP-LOCAL physics space, so its meshes must be children
    // of the hull: otherwise the deck rolls and sails away underneath them.
    this.root = shipGroup || scene;
    this.items = [];
    this.rnd = mulberry32(20261208);
    this.metal = metalTextures(0.3, 0.62);
    this.detailMat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0x8d959c, roughness: 0.52, metalness: 0.72,
    });
    this.rodMat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0x4c545b, roughness: 0.42, metalness: 0.85,
    });
    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.materialCache = new Map();
    this.detailGeoCache = new Map();

    this._buildHatchCovers();
    this._buildStacks();
    this._buildLooseProps();
  }

  _containerMaterial(hex) {
    if (this.materialCache.has(hex)) return this.materialCache.get(hex);
    const t = containerTextures(hex);
    const mat = new THREE.MeshPhysicalMaterial({
      map: t.map,
      normalMap: t.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.58,
      metalness: 0.3,
      color: 0xffffff,
      clearcoat: 0.65,
      clearcoatRoughness: 0.28,
    });
    this.materialCache.set(hex, mat);
    return mat;
  }

  _doorGeo(spec) {
    const key = spec.color + ':' + spec.hgt;
    if (!this.detailGeoCache.has(key)) {
      this.detailGeoCache.set(key, doorDetail(spec.len, spec.hgt, spec.wid));
    }
    return this.detailGeoCache.get(key);
  }

  _makeContainer(spec, pos, rotY, dynamic) {
    const group = new THREE.Group();
    const shell = new THREE.Mesh(this.unitBox, this._containerMaterial(spec.color));
    shell.scale.set(spec.len, spec.hgt, spec.wid);
    shell.castShadow = true;
    shell.receiveShadow = true;
    group.add(shell);

    const door = new THREE.Mesh(this._doorGeo(spec), this.detailMat);
    door.castShadow = true;
    door.receiveShadow = true;
    group.add(door);

    // vertical corrugation ribs on the long sides: real silhouette detail
    const ribGeo = new THREE.BoxGeometry(0.1, spec.hgt * 0.97, 0.045);
    const ribs = new THREE.InstancedMesh(ribGeo, this.detailMat, 22);
    const m = new THREE.Matrix4();
    let k = 0;
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const x = -spec.len * 0.44 + (i / 10) * spec.len * 0.88;
        m.makeTranslation(x, 0, sz * (spec.wid / 2 + 0.012));
        ribs.setMatrixAt(k++, m);
      }
    }
    ribs.instanceMatrix.needsUpdate = true;
    group.add(ribs);

    group.position.copy(pos);
    group.rotation.y = rotY;
    this.root.add(group);

    const half = new THREE.Vector3(spec.len / 2, spec.hgt / 2, spec.wid / 2);
    const item = this.physics.addBox(group, half, dynamic ? spec.mass : 0, {
      linearDamping: 0.06,
      angularDamping: 0.42,
    });
    item.spec = spec;
    item.isContainer = true;
    item.group = group;
    if (!dynamic) {
      // LOWER TIERS: static collider that cargo and the player can stand on
      item.body.type = 1;                       // STATIC
      item.body.collisionFilterGroup = GROUP.STATIC_CARGO;
      item.body.collisionFilterMask = GROUP.CARGO | GROUP.PLAYER;
      item.body.mass = 0;
      item.body.updateMassProperties();
      item.body.sleep();
    } else {
      item.body.sleepSpeedLimit = 0.22;
      item.body.sleepTimeLimit = 0.6;
    }
    this.items.push(item);
    return item;
  }

  _buildHatchCovers() {
    // Slightly raised hatch covers between the container rows: gives the deck
    // real relief instead of one flat plane.
    const mat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0x7f8790, roughness: 0.6, metalness: 0.6,
    });
    for (let i = 0; i < 7; i++) {
      const x = -58 + i * 21;
      const g = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.5, 12.2), mat);
      g.position.set(x, 0.3, 0);
      g.receiveShadow = true; g.castShadow = true;
      this.root.add(g);
      // hatch coaming
      for (const sz of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.55, 0.35), mat);
        c.position.set(x, 0.32, sz * 6.3);
        this.root.add(c);
      }
    }
  }

  _buildStacks() {
    const rnd = this.rnd;
    // bays along the cargo deck
    const bays = [];
    for (let i = 0; i < 11; i++) bays.push(-58 + i * 13.5);
    // six rows: three per side, leaving a 12 m working corridor down the middle
    const rowZ = [-11.4, -8.9, -6.4, 6.4, 8.9, 11.4];

    for (let b = 0; b < bays.length; b++) {
      const bx = bays[b];
      // a couple of bays are open (empty hatch, storm-damaged lashings)
      const emptyBay = b === 3 || b === 7;
      for (const rz of rowZ) {
        if (emptyBay && Math.abs(rz) < 9 && rnd() < 0.7) continue;
        if (rnd() < 0.08) continue;

        // stack height: tall amidships, lower outboard, one or two failures
        let tiers = 2 + Math.floor(rnd() * 4);          // 2..5
        if (Math.abs(rz) > 10) tiers = Math.min(tiers, 4);
        if (rnd() < 0.07) tiers = 1;                     // collapsed stack

        const baseSpec = CONTAINER_SPECS[Math.floor(rnd() * CONTAINER_SPECS.length)];
        let y = 0.55;                                    // hatch cover top
        const stackSpecs = [];
        for (let t = 0; t < tiers; t++) {
          const s = CONTAINER_SPECS[Math.floor(rnd() * CONTAINER_SPECS.length)];
          stackSpecs.push(s);
          const dynamic = t >= tiers - 2;                // top two tiers move
          this._makeContainer(
            s,
            new THREE.Vector3(
              bx + (rnd() - 0.5) * 0.04,
              y + s.hgt / 2,
              rz + (rnd() - 0.5) * 0.04
            ),
            (rnd() - 0.5) * 0.01,
            dynamic
          );
          y += s.hgt + 0.012;
        }

        // lashing rods up the outside of the stack
        if (tiers > 1 && Math.abs(rz) > 9.5) {
          const rods = new THREE.Mesh(
            lashingRods(baseSpec.len, baseSpec.wid, y - 0.55),
            this.rodMat
          );
          rods.position.set(bx, 0.55, rz);
          rods.castShadow = true;
          this.root.add(rods);
        }
      }
    }
  }

  _buildLooseProps() {
    const rnd = this.rnd;
    const drumGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.94, 14);
    const drumMat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0xb85a2c, roughness: 0.66, metalness: 0.45,
    });
    const crateGeo = new THREE.BoxGeometry(1.2, 1.0, 1.2);
    const crateMat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0x8a7448, roughness: 0.86, metalness: 0.2,
    });
    const tubeGeo = new THREE.CylinderGeometry(0.26, 0.26, 3.1, 10);
    const tubeMat = new THREE.MeshStandardMaterial({
      map: this.metal.map, normalMap: this.metal.normalMap,
      color: 0x6f7a52, roughness: 0.7, metalness: 0.4,
    });

    // loose gear along the working corridor and the side walkways
    for (let i = 0; i < 34; i++) {
      const kind = Math.floor(rnd() * 3);
      let mesh, half, mass;
      if (kind === 0) {
        mesh = new THREE.Mesh(drumGeo, drumMat);
        half = new THREE.Vector3(0.33, 0.47, 0.33);
        mass = 260;
      } else if (kind === 1) {
        mesh = new THREE.Mesh(crateGeo, crateMat);
        half = new THREE.Vector3(0.6, 0.5, 0.6);
        mass = 230;
      } else {
        mesh = new THREE.Mesh(tubeGeo, tubeMat);
        half = new THREE.Vector3(0.26, 1.55, 0.26);
        mass = 190;
      }
      mesh.castShadow = true; mesh.receiveShadow = true;
      const x = -62 + rnd() * 152;
      const z = (rnd() - 0.5) * 10;
      mesh.position.set(x, half.y + 0.6, z);
      if (kind === 2) mesh.rotation.z = Math.PI / 2;
      mesh.quaternion.setFromEuler(new THREE.Euler(
        kind === 2 ? 0 : 0, rnd() * 6.28, kind === 2 ? Math.PI / 2 : 0
      ));
      this.root.add(mesh);
      const item = this.physics.addBox(mesh, half.clone(), mass, {
        linearDamping: 0.05, angularDamping: 0.25,
      });
      item.isProp = true;
      this.items.push(item);
    }
  }
}
