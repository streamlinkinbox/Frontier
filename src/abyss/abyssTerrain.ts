import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, noise2D, ridge2D, smoothstep } from '../math/noise';
import { abyssStandard, patchAbyss } from './abyssShading';

/**
 * The floor of the drowned valley: a heightfield carved by noise, with a gorge running through it, a
 * bowl in the middle for the level's main set piece, and rock outcrops standing out of the sand.
 *
 * Everything is deterministic off one seed so the layout, the collider data and the placement of every
 * plant agree with each other.
 */

export const VALLEY_RADIUS = 340;
const GRID = 448;
const GRID_SPAN = 720;

export interface RockOutcrop {
  position: THREE.Vector3;
  radius: number;
  /** Collision sphere, slightly smaller than the visible rock. */
  colliderRadius: number;
}

export class AbyssTerrain {
  public readonly group = new THREE.Group();
  public readonly mesh: THREE.Mesh;
  public readonly rocks: RockOutcrop[] = [];

  private readonly hei: Float32Array;
  private readonly n = GRID;
  private readonly step = GRID_SPAN / (GRID - 1);
  private readonly origin = -GRID_SPAN * 0.5;

  constructor(seed = 20261122) {
    const rng = mulberry32(seed);
    const n = this.n;
    this.hei = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = this.origin + i * this.step;
        const z = this.origin + j * this.step;
        this.hei[j * n + i] = this.rawHeight(x, z);
      }
    }

    this.relaxSurface(rng);
    this.mesh = this.buildMesh(rng);
    this.group.add(this.mesh);
    this.group.add(this.buildRocks(rng));
    this.group.add(this.buildSandRipples(rng));
  }

  /** Height before any rock geometry is laid on top. */
  private rawHeight(x: number, z: number): number {
    const r = Math.hypot(x, z);

    // The valley floor is a broad basin: nearly level where the player walks, then rolling dunes,
    // then the walls. `open` keeps the middle flat so the level has a readable staging ground.
    const open = smoothstep(24, 130, r);

    const dunes =
      (fbm2D(x * 0.0062, z * 0.0062, 5) * 6.2 +
        fbm2D(x * 0.021 + 40, z * 0.021 - 12, 4) * 2.1 +
        fbm2D(x * 0.055, z * 0.055, 3) * 0.7) *
      (0.22 + open * 0.78);

    // Old carbonate reef lines running across the valley, which is where the coral wants to grow.
    const ridgePhase = x * 0.0075 + z * 0.0035 + fbm2D(x * 0.004, z * 0.004, 3) * 2.4;
    const reefRidge = ridge2D(ridgePhase * 3.0, z * 0.011, 3);
    const ridge =
      Math.pow(reefRidge, 2.4) * 4.4 * smoothstep(0.1, 0.55, fbm2D(x * 0.01 + 7, z * 0.01, 3) * 0.5 + 0.5) * open;

    // The gorge: a dry channel winding down the valley, deep enough to hide things in.
    const gorgeX = Math.sin(z * 0.0082) * 40 + Math.cos(z * 0.021 + 1.3) * 12;
    const gorge = Math.exp(-Math.pow((x - gorgeX) / 30, 2)) * (4.2 + 3.4 * Math.sin(z * 0.013 + 2.1));

    // The enclosing walls. Capped low enough that the whole valley stays under the water ceiling.
    const rim = smoothstep(215, 320, r) * 9.5 + smoothstep(295, 420, r) * 7.5;

    // A gentle dish in the middle, so the staging ground is the lowest walkable point.
    const dish = Math.exp(-Math.pow(r / 52, 2)) * -0.9;

    // Floor sits just above zero in the middle, so the level's staging ground is the origin.
    const h = 1.4 + dunes + ridge + rim + dish - gorge * (1 - Math.exp(-Math.pow(r / 40, 2))) * 0.75;
    return Math.max(-8, h);
  }

  /**
   * Knock the worst spikes off the grid before it is meshed. A pure noise heightfield at 1.6 m
   * resolution produces faceted wedges that read as broken rather than as sand; a couple of passes of
   * clamped smoothing leaves the dunes and ridges intact and takes out the shards.
   */
  private relaxSurface(rng: () => number): void {
    const n = this.n;
    const src = this.hei;
    const dst = new Float32Array(src.length);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const idx = j * n + i;
          if (i === 0 || j === 0 || i === n - 1 || j === n - 1) {
            dst[idx] = src[idx];
            continue;
          }
          let sum = 0;
          let min = Infinity;
          let max = -Infinity;
          for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              const v = src[(j + dz) * n + i + dx];
              sum += v;
              if (v < min) min = v;
              if (v > max) max = v;
            }
          }
          const avg = sum / 9;
          // Only pull in the outliers: a cell that is already close to its neighbours is left alone.
          const deviation = Math.abs(src[idx] - avg);
          const threshold = 0.35 + (max - min) * 0.25;
          dst[idx] = deviation > threshold ? avg * 0.72 + src[idx] * 0.28 : src[idx];
        }
      }
      src.set(dst);
    }
    // A whisper of dither, so the smoothed surface still has a grain to catch light on.
    for (let k = 0; k < this.hei.length; k++) {
      this.hei[k] += (rng() - 0.5) * 0.035;
    }
  }

  /** Bilinear sample of the shipped heightfield, including the smoothing applied at build time. */
  heightAt(x: number, z: number): number {
    const n = this.n;
    const fx = clamp((x - this.origin) / this.step, 0, n - 1.001);
    const fz = clamp((z - this.origin) / this.step, 0, n - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const tx = fx - i;
    const tz = fz - j;
    const h00 = this.hei[j * n + i];
    const h10 = this.hei[j * n + i + 1];
    const h01 = this.hei[(j + 1) * n + i];
    const h11 = this.hei[(j + 1) * n + i + 1];
    return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz);
  }

  normalAt(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const d = 1.4;
    const hL = this.heightAt(x - d, z);
    const hR = this.heightAt(x + d, z);
    const hD = this.heightAt(x, z - d);
    const hU = this.heightAt(x, z + d);
    return out.set(hL - hR, 2 * d, hD - hU).normalize();
  }

  /** Slope in radians from vertical — used to keep plants off cliffs. */
  slopeAt(x: number, z: number): number {
    return Math.acos(clamp(this.normalAt(x, z).y, -1, 1));
  }

  private buildMesh(rng: () => number): THREE.Mesh {
    const n = this.n;
    const count = n * n;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const sand = new THREE.Color(0xd9cbab);
    const wetSand = new THREE.Color(0xa89572);
    const rock = new THREE.Color(0x6c6357);
    const darkRock = new THREE.Color(0x2c3034);
    const algae = new THREE.Color(0x4a6b53);
    const coralTint = new THREE.Color(0x9c5f63);
    const tmp = new THREE.Color();

    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const idx = j * n + i;
        const x = this.origin + i * this.step;
        const z = this.origin + j * this.step;

        // Average the neighbouring samples a little: at 1.9 m per cell the raw noise is too spiky
        // underfoot, and the smoothing reads as wind-scoured sand.
        let h = 0;
        let wsum = 0;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ii = clamp(i + dx, 0, n - 1);
            const jj = clamp(j + dz, 0, n - 1);
            const w = dx === 0 && dz === 0 ? 2.2 : 1;
            h += this.hei[jj * n + ii] * w;
            wsum += w;
          }
        }
        h /= wsum;
        this.hei[idx] = h;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = h;
        positions[idx * 3 + 2] = z;
        uvs[idx * 2] = i / (n - 1);
        uvs[idx * 2 + 1] = j / (n - 1);

        // Slope drives the material mix: sand collects in the flats, rock takes the steeps.
        const slope = Math.acos(
          clamp(
            new THREE.Vector3(
              this.hei[j * n + clamp(i + 1, 0, n - 1)] - this.hei[j * n + clamp(i - 1, 0, n - 1)],
              2 * this.step,
              this.hei[clamp(j + 1, 0, n - 1) * n + i] - this.hei[clamp(j - 1, 0, n - 1) * n + i]
            ).normalize().y,
            -1,
            1
          )
        );
        const steep = smoothstep(0.26, 0.72, slope);
        const damp = smoothstep(0.0, 6.0, h) * 0.55;
        const mottle = fbm2D(x * 0.09, z * 0.09, 3) * 0.5 + 0.5;
        const patchy = smoothstep(0.55, 0.85, fbm2D(x * 0.013 + 31, z * 0.013 - 9, 4) * 0.5 + 0.5);

        tmp.copy(sand).lerp(wetSand, damp * 0.7 + mottle * 0.18);
        tmp.lerp(rock, steep * 0.85);
        tmp.lerp(darkRock, steep * smoothstep(0.4, 0.9, mottle) * 0.55);
        tmp.lerp(algae, patchy * (1 - steep) * 0.42);
        tmp.lerp(coralTint, steep * patchy * 0.28);
        // A touch of per-vertex grain so a flat plane never reads as a flat plane.
        const grain = 0.9 + rng() * 0.2;
        colors[idx * 3] = clamp(tmp.r * grain, 0, 1);
        colors[idx * 3 + 1] = clamp(tmp.g * grain, 0, 1);
        colors[idx * 3 + 2] = clamp(tmp.b * grain, 0, 1);
      }
    }

    const indices = new Uint32Array((n - 1) * (n - 1) * 6);
    let k = 0;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        const b = a + 1;
        const c = a + n;
        const d = c + 1;
        indices[k++] = a;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = d;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const material = abyssStandard(
      {
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.0,
      },
      {
        caustic: 1.35,
        cacheKey: 'terrain',
        fragmentCode: /* glsl */ `
  {
    // Sand ripples and rock striations, resolved in world space so they keep a constant physical size
    // regardless of how the heightfield happens to be tessellated.
    float ripple = sin( vAbyssWorld.x * 2.9 + vAbyssWorld.z * 1.35 + abyssFbm( vAbyssWorld.xz * 0.07 ) * 9.0 );
    float grain = abyssFbm( vAbyssWorld.xz * 1.6 );
    float fine = abyssFbm( vAbyssWorld.xz * 7.0 );
    float upness = clamp( normal.y, 0.0, 1.0 );
    float sandMask = smoothstep( 0.72, 0.97, upness );
    // Darken in the troughs of the ripples, and add a little sparkle on the crests.
    diffuseColor.rgb *= mix( 0.9, 1.06, ripple * 0.5 + 0.5 );
    diffuseColor.rgb *= mix( 0.86, 1.1, grain );
    diffuseColor.rgb *= mix( 0.94, 1.05, fine );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.82, 0.95, 0.92 ), sandMask * 0.35 );
    // Tiny shell fragments catching the light.
    float shells = smoothstep( 0.86, 1.0, fine * mix( 0.4, 1.0, sandMask ) );
    reflectedLight.directDiffuse += uSunColor * shells * 0.22;
  }
`,
      }
    );

    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = 'abyss-terrain';
    return mesh;
  }

  /**
   * Rock outcrops: deformed icosahedra, clustered along the gorge walls and the reef ridges, so the
   * valley has scale references between the sand and the ceiling.
   */
  private buildRocks(rng: () => number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'abyss-rocks';

    const variants = 5;
    const geos: THREE.BufferGeometry[] = [];
    for (let v = 0; v < variants; v++) {
      const geo = new THREE.IcosahedronGeometry(1, 3);
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const px = arr[i];
        const py = arr[i + 1];
        const pz = arr[i + 2];
        const n1 = noise2D(px * 1.7 + v * 13.1, py * 1.7 + pz * 1.3);
        const n2 = noise2D(py * 4.1 - v * 7.7, pz * 4.1 + px * 2.2);
        const disp = 1 + n1 * 0.29 + n2 * 0.12;
        // Flatten the bottom so rocks sit into the sand rather than hovering.
        const flatten = py < -0.1 ? 0.72 : 1;
        arr[i] = px * disp;
        arr[i + 1] = py * disp * 0.78 * flatten;
        arr[i + 2] = pz * disp;
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geos.push(geo);
    }

    const rockMat = abyssStandard(
      { color: 0x6f665a, roughness: 0.95, metalness: 0.0, flatShading: false },
      {
        caustic: 0.9,
        cacheKey: 'rock',
        fragmentCode: /* glsl */ `
  {
    float band = sin( vAbyssWorld.y * 3.4 + abyssFbm( vAbyssWorld.xz * 0.12 ) * 6.0 );
    diffuseColor.rgb *= mix( 0.78, 1.1, band * 0.5 + 0.5 );
    float moss = smoothstep( 0.45, 0.95, abyssFbm( vAbyssWorld.xz * 0.6 + vAbyssWorld.y * 0.4 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.24, 0.34, 0.28 ), moss * 0.45 * clamp( normal.y, 0.0, 1.0 ) );
  }
`,
      }
    );

    const perVariant: THREE.Matrix4[][] = Array.from({ length: variants }, () => []);
    const target = 260;
    let placed = 0;
    let guard = 0;
    while (placed < target && guard++ < target * 40) {
      const angle = rng() * Math.PI * 2;
      const radius = 16 + Math.pow(rng(), 0.7) * 300;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const slope = this.slopeAt(x, z);
      const nearCentre = Math.hypot(x, z) < 26;
      if (nearCentre) continue;
      if (slope < 0.12 && rng() > 0.35) continue;
      const size = 1.2 + Math.pow(rng(), 2.2) * 7.5;
      const y = this.heightAt(x, z) - size * 0.28;
      const variant = Math.floor(rng() * variants);
      const quat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5)
      );
      const scale = new THREE.Vector3(size * (0.8 + rng() * 0.5), size * (0.55 + rng() * 0.65), size * (0.8 + rng() * 0.5));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat, scale);
      perVariant[variant].push(m);
      if (size > 2.2) {
        this.rocks.push({
          position: new THREE.Vector3(x, y + size * 0.28, z),
          radius: size * 1.05,
          colliderRadius: size * 0.92,
        });
      }
      placed++;
    }

    perVariant.forEach((mats, v) => {
      const inst = new THREE.InstancedMesh(geos[v], rockMat, mats.length);
      mats.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      group.add(inst);
    });

    return group;
  }

  /** Low sand ridges and drifts, as thin instanced shells that catch the caustic web. */
  private buildSandRipples(rng: () => number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'abyss-drifts';
    const geo = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const mat = abyssStandard(
      { color: 0xd5c6a4, roughness: 0.9, metalness: 0 },
      { caustic: 1.5, cacheKey: 'drift' }
    );
    const mats: THREE.Matrix4[] = [];
    for (let i = 0; i < 220; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 10 + Math.pow(rng(), 0.6) * 290;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (this.slopeAt(x, z) > 0.22) continue;
      const y = this.heightAt(x, z) - 0.08;
      const sx = 2 + rng() * 7;
      const sz = 2 + rng() * 7;
      const sy = 0.18 + rng() * 0.4;
      mats.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)),
          new THREE.Vector3(sx, sy, sz)
        )
      );
    }
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    group.add(inst);
    return group;
  }
}

/** Lookup tables the level uses to know where it is relative to the valley walls. */
export function valleyProfile(radius: number): number {
  return smoothstep(VALLEY_RADIUS - 90, VALLEY_RADIUS, radius);
}

export function fogFloorDensity(y: number): number {
  return patchAbyssDensity(y);
}

export function patchAbyssDensity(y: number): number {
  // Thicker haze near the floor, thinning as you climb towards the window.
  return lerp(1.0, 0.34, clamp(y / 26, 0, 1));
}
