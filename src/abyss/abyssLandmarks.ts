import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mulberry32, noise2D } from '../math/noise';
import { abyssStandard } from './abyssShading';
import type { AbyssTerrain } from './abyssTerrain';

/**
 * Landmarks.
 *
 * Natural scenery needs a few big shapes to give the valley scale: coral arches over the staging
 * ground, a stacked terrace shelf like the one in the concept art, and the curtain of tendrils that
 * hangs *down* out of the water — which is the level's signature, because nothing hangs up from a
 * ceiling of sea except things that grew in it.
 */

/** A tapered tube that follows a curve, subdivided so it can be shaded. */
function tubeAlong(points: THREE.Vector3[], radii: number[], radial = 8): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.4);
  const segments = Math.max(12, points.length * 6);
  const positions: number[] = [];
  const indices: number[] = [];
  const frames = curve.computeFrenetFrames(segments, false);
  const up = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const n = frames.normals[Math.min(i, segments - 1)];
    const b = frames.binormals[Math.min(i, segments - 1)];
    const r = radii[0] + (radii[1] - radii[0]) * t;
    for (let s = 0; s < radial; s++) {
      const a = (s / radial) * Math.PI * 2;
      up.copy(n).multiplyScalar(Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
      positions.push(p.x + up.x, p.y + up.y, p.z + up.z);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let s = 0; s < radial; s++) {
      const a = i * radial + s;
      const bb = i * radial + ((s + 1) % radial);
      const cc = a + radial;
      const d = bb + radial;
      indices.push(a, cc, bb, bb, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function clean(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'color') geo.deleteAttribute(key);
  }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  return geo.index ? geo.toNonIndexed() : geo;
}

function paint(geo: THREE.BufferGeometry, fn: (y: number, r: number) => THREE.Color): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    c.copy(fn(y, r));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export class AbyssLandmarks {
  public readonly group = new THREE.Group();
  public readonly colliders: Array<{ position: THREE.Vector3; radius: number }> = [];

  constructor(
    private readonly terrain: AbyssTerrain,
    private readonly ceilingY: number,
    seed = 5150
  ) {
    this.group.name = 'abyss-landmarks';
    const rng = mulberry32(seed);
    this.buildArches(rng);
    this.buildTerraces(rng);
    this.buildTendrils(rng);
    this.buildCathedral(rng);
  }

  /** Two coral arches framing the staging ground, the way a natural gateway would. */
  private buildArches(rng: () => number): void {
    const archMat = abyssStandard(
      { vertexColors: true, roughness: 0.66, metalness: 0.02 },
      {
        caustic: 1.7,
        cacheKey: 'landmark-arch',
        sway: { amount: 0.03, speed: 0.5, start: 3, height: 12 },
        fragmentCode: /* glsl */ `
  {
    // Coral skin: mottled, with a lighter growing rim on the upper surfaces.
    float mottle = abyssFbm( vAbyssWorld.xz * 2.2 + vAbyssWorld.y * 1.4 );
    diffuseColor.rgb *= mix( 0.82, 1.16, mottle );
    float up = clamp( normal.y, 0.0, 1.0 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.18 + vec3( 0.02, 0.0, 0.01 ), up * 0.3 );
  }
`,
        emissiveCode: /* glsl */ `
  {
    float rim = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.0 );
    totalEmissiveRadiance += diffuseColor.rgb * rim * 0.16;
  }
`,
      }
    );

    const makeArch = (cx: number, cz: number, span: number, height: number, lean: number, tint: THREE.Color) => {
      const base = this.terrain.heightAt(cx, cz);
      const points: THREE.Vector3[] = [];
      const legs = 7;
      for (let i = 0; i <= legs; i++) {
        const t = i / legs;
        const a = Math.PI * (0.02 + t * 0.96);
        const x = cx + Math.cos(a) * span * 0.5;
        const z = cz + Math.sin(a * 0.5) * span * 0.12 + (t - 0.5) * lean;
        const y = base + Math.sin(Math.PI * t) * height + Math.sin(t * 7.3) * height * 0.035;
        points.push(new THREE.Vector3(x, y, z));
      }
      const geo = tubeAlong(points, [span * 0.11, span * 0.055], 10);
      // Colour along the limb: a darker, seaweedy foot grading up to the bright growing tip.
      paint(geo, (y) => {
        const t = clamp((y - base) / height, 0, 1);
        return tint.clone().lerp(new THREE.Color(0xffc2b4), t * 0.22).multiplyScalar(0.5 + t * 0.32);
      });
      const mesh = new THREE.Mesh(clean(geo), archMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      // Buttresses where the arch lands, plus a few plate corals along its back.
      for (const end of [0, points.length - 1]) {
        const p = points[end];
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(span * 0.14, 2),
          abyssStandard({ color: 0x6b6257, roughness: 0.95, vertexColors: false }, { caustic: 1.1, cacheKey: 'arch-foot' })
        );
        rock.scale.set(1.15, 0.8, 1);
        rock.position.set(p.x, p.y - span * 0.06, p.z);
        rock.castShadow = true;
        this.group.add(rock);
        this.colliders.push({ position: new THREE.Vector3(p.x, p.y, p.z), radius: span * 0.16 });
      }

      // Coral growing on the crown, because an old arch in a reef is covered in it.
      const crowns = 9;
      for (let i = 0; i < crowns; i++) {
        const t = 0.18 + rng() * 0.64;
        const p = points[Math.min(points.length - 1, Math.round(t * (points.length - 1)))];
        const clump = new THREE.Mesh(
          new THREE.IcosahedronGeometry(span * (0.035 + rng() * 0.03), 1),
          abyssStandard(
            { color: new THREE.Color().setHSL(0.92 + rng() * 0.06, 0.6, 0.6), roughness: 0.7 },
            { caustic: 1.4, cacheKey: 'arch-coral' }
          )
        );
        clump.position.set(p.x + (rng() - 0.5) * span * 0.08, p.y + span * 0.06, p.z + (rng() - 0.5) * span * 0.08);
        clump.scale.set(1, 0.7 + rng() * 0.6, 1);
        this.group.add(clump);
      }
    };

    makeArch(-20, -34, 30, 15, 4, new THREE.Color(0xe8608f));
    makeArch(38, 18, 21, 12, -3, new THREE.Color(0xff8ab0));
  }

  /** Stacked reef terraces: shelves stepping up a slope, which is how the reference art reads. */
  private buildTerraces(rng: () => number): void {
    const mat = abyssStandard(
      { color: 0xa89674, roughness: 0.9, metalness: 0.0 },
      {
        caustic: 1.4,
        cacheKey: 'terrace',
        fragmentCode: /* glsl */ `
  {
    float bands = sin( vAbyssWorld.y * 5.0 + abyssFbm( vAbyssWorld.xz * 0.3 ) * 5.0 );
    diffuseColor.rgb *= mix( 0.86, 1.08, bands * 0.5 + 0.5 );
    float algae = smoothstep( 0.5, 0.95, abyssFbm( vAbyssWorld.xz * 0.5 + 11.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.3, 0.4, 0.3 ), algae * 0.35 );
  }
`,
      }
    );

    for (let shelf = 0; shelf < 4; shelf++) {
      const cx = -62 + shelf * 7;
      const cz = -18 - shelf * 13;
      const width = 44 - shelf * 6;
      const depth = 15 - shelf * 2.2;
      // A terrace is a slab with a rounded, eroded lip; building it from a squashed dome keeps the
      // silhouette soft instead of a stack of boxes.
      const geo = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const y = this.terrain.heightAt(cx, cz) + shelf * 2.1;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, y - 0.4, cz);
      mesh.scale.set(width * 0.5, 2.6 + shelf * 0.5, depth * 0.5);
      mesh.rotation.y = shelf * 0.32;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.group.add(mesh);
      this.colliders.push({ position: new THREE.Vector3(cx, y, cz), radius: Math.min(width, depth) * 0.5 });
      void rng;
    }
  }

  /**
   * The hanging curtain: long strands growing down out of the water surface. Nothing in the level
   * reads the inversion faster than this — the plants point the wrong way and they are holding on to
   * the sea.
   */
  private buildTendrils(rng: () => number): void {
    const mat = abyssStandard(
      { vertexColors: true, roughness: 0.6, metalness: 0.02, side: THREE.DoubleSide },
      {
        caustic: 1.2,
        cacheKey: 'tendril',
        sway: { amount: 0.55, speed: 0.42, start: 4, height: 20 },
        fragmentCode: /* glsl */ `
  {
    float mottle = abyssFbm( vAbyssWorld.xz * 1.6 + vAbyssWorld.y * 1.1 );
    diffuseColor.rgb *= mix( 0.82, 1.14, mottle );
  }
`,
        emissiveCode: /* glsl */ `
  {
    float rim = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.2 );
    totalEmissiveRadiance += diffuseColor.rgb * rim * 0.2;
  }
`,
      }
    );

    // Build three strand variants, each a tapering tube with a couple of side fronds.
    const variants: THREE.BufferGeometry[] = [];
    for (let v = 0; v < 3; v++) {
      const parts: THREE.BufferGeometry[] = [];
      const len = 12 + v * 4 + rng() * 4;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push(new THREE.Vector3(Math.sin(t * 4.2 + v) * 0.5 * t, -t * len, Math.cos(t * 3.1 + v * 2) * 0.4 * t));
      }
      parts.push(tubeAlong(pts, [0.09, 0.022], 6));
      // Fronds hanging off the strand, so the curtain has some presence.
      for (let f = 0; f < 5; f++) {
        const t = 0.15 + f * 0.17;
        const anchor = pts[Math.round(t * 8)];
        const a = rng() * Math.PI * 2;
        const frondPts = [
          anchor.clone(),
          anchor.clone().add(new THREE.Vector3(Math.cos(a) * 0.35, -0.7, Math.sin(a) * 0.35)),
          anchor.clone().add(new THREE.Vector3(Math.cos(a) * 0.6, -1.5, Math.sin(a) * 0.5)),
        ];
        parts.push(tubeAlong(frondPts, [0.035, 0.008], 4));
      }
      const geo = mergeGeometries(parts.map(clean), false)!;
      geo.computeBoundingBox();
      const minY = geo.boundingBox!.min.y;
      variants.push(
        paint(geo, (y) => {
          const t = clamp(y / Math.min(minY, -0.001), 0, 1);
          return new THREE.Color(0x2f6a4a).lerp(new THREE.Color(0xff7ea8), Math.pow(t, 3) * 0.55).multiplyScalar(0.6 + 0.5 * (1 - t));
        })
      );
    }

    const placements: THREE.Matrix4[] = [];
    for (let i = 0; i < 90; i++) {
      const a = rng() * Math.PI * 2;
      const r = 12 + Math.pow(rng(), 0.7) * 170;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const scale = 0.65 + rng() * 0.9;
      placements.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, this.ceilingY - 1.5 - rng() * 1.5, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14)),
          new THREE.Vector3(scale, scale, scale)
        )
      );
    }
    variants.forEach((geo, i) => {
      const subset = placements.filter((_m, k) => k % variants.length === i);
      const inst = new THREE.InstancedMesh(geo, mat, subset.length);
      subset.forEach((m, k) => inst.setMatrixAt(k, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.name = `tendrils-${i}`;
      this.group.add(inst);
    });
  }

  /** A cathedral rock at the far end of the valley: the thing you walk towards. */
  private buildCathedral(rng: () => number): void {
    const cx = -134;
    const cz = -96;
    const base = this.terrain.heightAt(cx, cz);
    const mat = abyssStandard(
      { color: 0x5d5c58, roughness: 0.95, metalness: 0.0 },
      {
        caustic: 0.9,
        cacheKey: 'cathedral',
        fragmentCode: /* glsl */ `
  {
    float strata = sin( vAbyssWorld.y * 2.4 + abyssFbm( vAbyssWorld.xz * 0.08 ) * 7.0 );
    diffuseColor.rgb *= mix( 0.78, 1.12, strata * 0.5 + 0.5 );
    float growth = smoothstep( 0.55, 1.0, abyssFbm( vAbyssWorld.xz * 0.4 + 3.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.32, 0.42, 0.34 ), growth * 0.4 );
  }
`,
      }
    );

    // A plug of stacked, tapering spires.
    const spires = 5;
    for (let i = 0; i < spires; i++) {
      const a = (i / spires) * Math.PI * 2 + rng() * 0.5;
      const rr = 2 + rng() * 9;
      const x = cx + Math.cos(a) * rr;
      const z = cz + Math.sin(a) * rr;
      const h = 16 + rng() * 18;
      const radius = 4 + rng() * 5;
      const geo = new THREE.CylinderGeometry(radius * 0.42, radius, h, 12, 6);
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      // Roughen the columns so they read as eroded rock, not as pipes.
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const py = pos.getY(k);
        const pz = pos.getZ(k);
        const n = noise2D(px * 0.5 + i * 9, pz * 0.5 + py * 0.35);
        const s = 1 + n * 0.18;
        const sway = Math.sin(py * 0.06 + i) * py * 0.06;
        pos.setXYZ(k, px * s + sway, py, pz * s);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, base + h * 0.5 - 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.colliders.push({ position: new THREE.Vector3(x, base + h * 0.5, z), radius });
    }
  }
}
