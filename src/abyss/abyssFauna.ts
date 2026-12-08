import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mulberry32, noise2D } from '../math/noise';
import { abyssStandard, abyssUniforms } from './abyssShading';

/**
 * Marine life.
 *
 * Every animal is a body built from tapered swept sections, with the control surfaces as separate
 * groups so they can be animated: caudal fin sweeps side to side, pectorals scull, jaws part on a
 * strike. Fish are boids in a single flock simulation; the big animals patrol scripted paths so they
 * read as deliberate rather than random.
 */

export interface Bounds {
  radius: number;
  floorMin: number;
  ceilingMax: number;
}

/** A body of revolution-ish profile: rings of vertices with a vertical squash, swept along +X. */
function sweptBody(
  length: number,
  profile: (t: number) => { r: number; h: number },
  rings = 26,
  sides = 16,
  tint?: (t: number, y: number) => THREE.Color
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const { r, h } = profile(t);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const yy = Math.sin(a) * h;
      const zz = Math.cos(a) * r;
      positions.push(-length * 0.5 + t * length, yy, zz);
      if (tint) {
        c.copy(tint(t, yy));
        colors.push(c.r, c.g, c.b);
      }
    }
  }
  const stride = sides + 1;
  for (let i = 0; i < rings; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * stride + s;
      const b = a + 1;
      const cc = a + stride;
      const d = cc + 1;
      indices.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  if (tint) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A flat fin in the XY plane, swept back at the trailing edge. */
function finGeometry(span: number, chord: number, thickness: number, sweep = 0.45): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(chord * 0.35, span);
  shape.lineTo(-chord * 0.65 * sweep, span);
  shape.lineTo(-chord * 0.55, 0.01);
  shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: thickness * 0.35,
    bevelThickness: thickness * 0.3,
    bevelSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function cleanGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'color') geo.deleteAttribute(key);
  }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  return geo.index ? geo.toNonIndexed() : geo;
}

/** Vertex shader term that undulates a body along its length, so a fish swims rather than slides. */
const UNDULATE_VERTEX = /* glsl */ `
  {
    // Local +X is the nose; the tail is at -X. Amplitude builds towards the tail, so the head stays
    // steady while the back half beats.
    float t = clamp( -transformed.x * 0.5 + 0.5, 0.0, 1.0 );
    float amp = pow( t, 2.2 ) * float( ABYSS_UNDULATE_AMPLITUDE );
    float wave = sin( uTime * float( ABYSS_UNDULATE_SPEED ) + t * 6.5 + abyssPhase );
    transformed.z += wave * amp;
    transformed.y += cos( uTime * float( ABYSS_UNDULATE_SPEED ) * 0.6 + t * 5.0 ) * amp * 0.18;
  }
`;

function creatureMaterial(
  key: string,
  opts: { amplitude: number; speed: number; color: number; emissive?: number; metalness?: number; roughness?: number; stripe?: number }
): THREE.MeshStandardMaterial {
  const material = abyssStandard(
    {
      color: opts.color,
      roughness: opts.roughness ?? 0.42,
      metalness: opts.metalness ?? 0.18,
      vertexColors: false,
    },
    {
      caustic: 0.7,
      cacheKey: key,
      defines: {
        ABYSS_UNDULATE_AMPLITUDE: opts.amplitude.toFixed(4),
        ABYSS_UNDULATE_SPEED: opts.speed.toFixed(4),
        ABYSS_STRIPE: (opts.stripe ?? 0).toFixed(3),
      },
      sway: { amount: 0.0, speed: 1, start: 0, height: 1 },
      vertexCode: UNDULATE_VERTEX,
      emissiveCode: opts.emissive
        ? /* glsl */ `
  totalEmissiveRadiance += vec3( ${((opts.emissive >> 16) & 255) / 255}, ${((opts.emissive >> 8) & 255) / 255}, ${
            (opts.emissive & 255) / 255
          } ) * float( ABYSS_STRIPE ) * 0.35;
`
        : undefined,
      fragmentCode: /* glsl */ `
  {
    // Countershading: darker along the back, pale on the belly, which is what makes a fish read
    // against both the sand and the light from above.
    float up = clamp( normal.y * 0.5 + 0.5, 0.0, 1.0 );
    diffuseColor.rgb *= mix( 0.68, 1.14, up );
    // Fine scales: a slow interference over the flank.
    float scales = sin( vAbyssWorld.x * 26.0 + vAbyssWorld.y * 14.0 ) * sin( vAbyssWorld.z * 22.0 - vAbyssWorld.y * 9.0 );
    diffuseColor.rgb *= 1.0 + scales * 0.045;
  }
`,
    }
  );
  void abyssUniforms;
  return material;
}

/** A shoaling fish: compressible body, forked tail, dorsal fin. Built once, instanced as a boid flock. */
export class BoidSchool {
  public readonly mesh: THREE.InstancedMesh;
  public readonly count: number;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly phase: Float32Array;
  private readonly scale: Float32Array;
  private readonly tmpM = new THREE.Matrix4();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpU = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private readonly rng: () => number;

  constructor(
    public readonly label: string,
    private readonly bounds: Bounds,
    count: number,
    options: {
      length: number;
      height: number;
      width: number;
      color: number;
      accent: number;
      speed: number;
      band: [number, number];
      seed: number;
      stripes?: boolean;
      stripeColor?: number;
    }
  ) {
    this.count = count;
    this.rng = mulberry32(options.seed);
    const L = options.length;
    const profile = (t: number) => {
      // Nose at t=0, peduncle at t=1.
      const body = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94) * 0.86 + 0.14;
      const taper = 1 - Math.pow(t, 5.0) * 0.55;
      return { r: options.width * body * taper, h: options.height * body * taper };
    };
    const body = sweptBody(L, profile, 22, 14);
    // Forked tail.
    const tail = finGeometry(options.height * 1.25, L * 0.3, 0.01, 0.55);
    tail.rotateY(Math.PI * 0.5);
    tail.rotateZ(Math.PI * 0.5);
    tail.translate(-L * 0.5, 0, 0);
    tail.scale(1, 1, 1);
    // Dorsal and pectorals.
    const dorsal = finGeometry(options.height * 0.7, L * 0.24, 0.008, 0.6);
    dorsal.rotateY(-Math.PI * 0.5);
    dorsal.translate(L * 0.02, options.height * 0.6, 0);
    const pect = finGeometry(options.height * 0.42, L * 0.14, 0.006, 0.5);
    pect.translate(L * 0.14, -options.height * 0.12, options.width * 0.55);
    const pectL = pect.clone();
    pectL.scale(1, 1, -1);

    const parts = [body, tail, dorsal, pect, pectL].map(cleanGeometry);
    // Colour: a bright flank, darker back, and optional vertical bars.
    const material = abyssStandard(
      {
        color: options.color,
        roughness: 0.34,
        metalness: 0.3,
        side: THREE.DoubleSide,
      },
      {
        caustic: 0.8,
        cacheKey: `boid-${label}`,
        // UNDULATE_VERTEX is shared with the big animals and reads these two defines, so a school that
        // omits them leaves `float( ABYSS_UNDULATE_AMPLITUDE )` undeclared and the vertex shader fails
        // to compile on the driver — which is what a real GLSL compiler reports here and the GLSL
        // grammar did not. The amplitude scales with body length so small fish beat faster and shorter.
        defines: {
          ABYSS_STRIPE: options.stripes ? '1.0' : '0.0',
          ABYSS_UNDULATE_AMPLITUDE: (options.length * 0.22).toFixed(4),
          ABYSS_UNDULATE_SPEED: '3.4',
        },
        sway: { amount: 0, speed: 1, start: 0, height: 1 },
        vertexCode: UNDULATE_VERTEX,
        fragmentPars: undefined,
        fragmentCode: /* glsl */ `
  {
    float up = clamp( normal.y * 0.5 + 0.5, 0.0, 1.0 );
    diffuseColor.rgb *= mix( 0.7, 1.16, up );
    // Stripes are switched on by defining the material's stripe strength as 1 rather than 0. This must
    // not be a preprocessor conditional: the value is a float literal, so '#if' cannot evaluate it.
    float bars = smoothstep( 0.35, 0.65, sin( vAbyssWorld.x * 34.0 ) * 0.5 + 0.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.06, 0.07, 0.09 ), bars * 0.55 * float( ABYSS_STRIPE ) );
    // Iridescent flank: a thin sheen along the side of the body.
    float sheen = pow( clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 );
    reflectedLight.directSpecular += uSunColor * sheen * 0.06;
  }
`,
        emissiveCode: /* glsl */ `
  totalEmissiveRadiance += diffuseColor.rgb * 0.04;
`,
      }
    );
    void material;

    const geometry = mergeGeometries(parts, false)!;

    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.name = `boid-${label}`;

    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    this.phase = new Float32Array(count);
    this.scale = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 8 + this.rng() * bounds.radius * 0.85;
      const y = options.band[0] + this.rng() * (options.band[1] - options.band[0]);
      this.positions[i * 3] = Math.cos(a) * r;
      this.positions[i * 3 + 1] = clamp(y, bounds.floorMin + 3, bounds.ceilingMax - 4);
      this.positions[i * 3 + 2] = Math.sin(a) * r;
      const dir = this.rng() * Math.PI * 2;
      this.velocities[i * 3] = Math.cos(dir) * options.speed;
      this.velocities[i * 3 + 1] = (this.rng() - 0.5) * options.speed * 0.1;
      this.velocities[i * 3 + 2] = Math.sin(dir) * options.speed;
      this.phase[i] = this.rng() * Math.PI * 2;
      this.scale[i] = 0.75 + this.rng() * 0.6;
      this.color.setHex(options.accent).offsetHSL((this.rng() - 0.5) * 0.04, 0, (this.rng() - 0.5) * 0.12);
      this.mesh.setColorAt(i, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Classic three-term boids: separation, alignment, cohesion, plus a soft wall. */
  public update(dt: number, elapsed: number): void {
    const p = this.positions;
    const v = this.velocities;
    const n = this.count;
    const step = Math.min(dt, 0.05);
    const radius = this.bounds.radius;
    const sepR = 2.6;
    const neighR = 9.0;

    for (let i = 0; i < n; i++) {
      const ix = i * 3;
      const px = p[ix];
      const py = p[ix + 1];
      const pz = p[ix + 2];
      let sepx = 0;
      let sepy = 0;
      let sepz = 0;
      let alx = 0;
      let aly = 0;
      let alz = 0;
      let cox = 0;
      let coy = 0;
      let coz = 0;
      let neighbours = 0;
      let seps = 0;
      // Sample a stride of neighbours rather than all of them: with a few hundred fish the flock still
      // looks coherent, and the cost stays linear.
      const stride = n > 220 ? 2 : 1;
      for (let j = 0; j < n; j += stride) {
        if (j === i) continue;
        const jx = j * 3;
        const dx = px - p[jx];
        const dy = py - p[jx + 1];
        const dz = pz - p[jx + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > neighR * neighR || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        if (d < sepR) {
          sepx += (dx / d) * (sepR - d);
          sepy += (dy / d) * (sepR - d);
          sepz += (dz / d) * (sepR - d);
          seps++;
        }
        alx += v[jx];
        aly += v[jx + 1];
        alz += v[jx + 2];
        cox += p[jx];
        coy += p[jx + 1];
        coz += p[jx + 2];
        neighbours++;
      }
      let ax = 0;
      let ay = 0;
      let az = 0;
      if (seps > 0) {
        ax += (sepx / seps) * 5.5;
        ay += (sepy / seps) * 5.5;
        az += (sepz / seps) * 5.5;
      }
      if (neighbours > 0) {
        ax += (alx / neighbours - v[ix]) * 0.9;
        ay += (aly / neighbours - v[ix + 1]) * 0.9;
        az += (alz / neighbours - v[ix + 2]) * 0.9;
        ax += (cox / neighbours - px) * 0.14;
        ay += (coy / neighbours - py) * 0.14;
        az += (coz / neighbours - pz) * 0.14;
      }

      // Soft boundaries: turn back towards the valley, and stay off the floor and the ceiling.
      const r = Math.hypot(px, pz);
      if (r > radius * 0.82) {
        const push = ((r - radius * 0.82) / (radius * 0.18)) * 12;
        ax -= (px / r) * push;
        az -= (pz / r) * push;
      }
      const floorGap = py - this.bounds.floorMin;
      if (floorGap < 6) ay += (6 - floorGap) * 2.4;
      const ceilGap = this.bounds.ceilingMax - py;
      if (ceilGap < 6) ay -= (6 - ceilGap) * 2.4;
      // A slow wander so the flock is never perfectly still.
      ax += noise2D(px * 0.01 + elapsed * 0.05, pz * 0.01) * 0.9;
      az += noise2D(pz * 0.01 - elapsed * 0.04, px * 0.01 + 8) * 0.9;

      v[ix] += ax * step;
      v[ix + 1] += ay * step;
      v[ix + 2] += az * step;

      // Clamp speed so nobody outruns the school.
      const speed = Math.hypot(v[ix], v[ix + 1], v[ix + 2]);
      const minS = 1.1;
      const maxS = 4.6;
      if (speed > maxS) {
        const k = maxS / speed;
        v[ix] *= k;
        v[ix + 1] *= k;
        v[ix + 2] *= k;
      } else if (speed < minS) {
        const k = minS / Math.max(speed, 1e-4);
        v[ix] *= k;
        v[ix + 1] *= k;
        v[ix + 2] *= k;
      }

      p[ix] += v[ix] * step;
      p[ix + 1] += v[ix + 1] * step;
      p[ix + 2] += v[ix + 2] * step;
      // Hard clamp to the slab: a fish must never be found below its own school.
      p[ix + 1] = clamp(p[ix + 1], Math.max(this.bounds.floorMin + 1.5, 13.0), this.bounds.ceilingMax - 1.5);

      // Orient along the velocity, with a little bank into the turn.
      this.tmpV.set(v[ix], v[ix + 1], v[ix + 2]).normalize();
      this.tmpU.set(0, 1, 0);
      const q = this.tmpQ.setFromUnitVectors(new THREE.Vector3(1, 0, 0), this.tmpV);
      const bank = clamp(-this.tmpU.cross(this.tmpV).y, -1, 1) * 0.35;
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bank));
      this.tmpM.compose(
        this.tmpU.set(p[ix], p[ix + 1], p[ix + 2]),
        q,
        new THREE.Vector3(this.scale[i], this.scale[i], this.scale[i])
      );
      this.mesh.setMatrixAt(i, this.tmpM);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A large animal on a scripted patrol: sharks, whales, rays. */
export interface PatrolOptions {
  speed: number;
  radius: number;
  band: [number, number];
  /** Vertical bob amplitude, so the animal porpoises slightly. */
  bob?: number;
  /** Orbit inclination in radians — turns the circuit into a slow helix. */
  incline?: number;
  phase?: number;
}

export class Patrol {
  public readonly group = new THREE.Group();
  public heading = 0;
  private t: number;

  constructor(
    body: THREE.Group,
    private readonly opts: PatrolOptions
  ) {
    this.group.add(body);
    this.t = opts.phase ?? 0;
  }

  public update(dt: number, elapsed: number, centre: THREE.Vector3): void {
    this.t += dt * this.opts.speed * (0.25 / Math.max(this.opts.radius, 1));
    const a = this.t;
    const r = this.opts.radius;
    const inc = this.opts.incline ?? 0.06;
    const x = centre.x + Math.cos(a) * r;
    const z = centre.z + Math.sin(a) * r * 0.86;
    const y =
      clamp(
        (this.opts.band[0] + this.opts.band[1]) * 0.5 + Math.sin(a * 2.3) * (this.opts.bob ?? 2.2) + Math.sin(a) * r * inc,
        this.opts.band[0],
        this.opts.band[1]
      ) + Math.sin(elapsed * 0.3 + a) * 0.4;
    const prev = this.group.position.clone();
    this.group.position.set(x, y, z);
    // Face along the tangent, plus the slope of the path.
    const dx = x - prev.x;
    const dz = z - prev.z;
    const dy = y - prev.y;
    if (dx * dx + dz * dz > 1e-9) {
      const target = Math.atan2(-dz, dx);
      let delta = target - this.heading;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.heading += delta * Math.min(1, dt * 3.2);
    }
    this.group.rotation.set(0, this.heading, clamp(dy * 1.2, -0.25, 0.25));
    // Bank into the turn.
    this.group.rotation.x = Math.sin(this.t) * 0.12;
  }
}

/** Builds the creatures. Each returns a group whose local +X is forward. */
export class AbyssFauna {
  public readonly group = new THREE.Group();
  public readonly schools: BoidSchool[] = [];
  public readonly patrols: Patrol[] = [];
  public readonly eels: ElectricEel[] = [];

  constructor(private readonly bounds: Bounds) {
    this.group.name = 'abyss-fauna';
    const rng = mulberry32(776633);

    // ---- shoals of reef fish ----------------------------------------------------------------
    const schools: Array<[string, number, number, number, number, number, [number, number], number]> = [
      // label, count, length, height, width, accent, band, speed
      ['yellow-tang', 170, 0.32, 0.19, 0.055, 0xffd93d, [13.4, 18.0], 2.6],
      ['blue-chromis', 220, 0.16, 0.10, 0.03, 0x4fd8ff, [13.2, 17.5], 3.2],
      ['anthias', 150, 0.24, 0.13, 0.04, 0xff7a4d, [13.6, 19.5], 2.4],
      ['fusilier', 120, 0.4, 0.13, 0.05, 0x9fe8ff, [15.0, 22.0], 3.0],
    ];
    for (const [label, count, length, height, width, accent, band, speed] of schools) {
      const school = new BoidSchool(label, this.bounds, count, {
        length,
        height,
        width,
        color: 0xf2f6f7,
        accent,
        speed,
        band,
        seed: 1000 + label.length * 37,
        stripes: label === 'yellow-tang',
        stripeColor: 0x111318,
      });
      this.schools.push(school);
      this.group.add(school.mesh);
    }

    // ---- sharks ------------------------------------------------------------------------------
    for (let i = 0; i < 3; i++) {
      const shark = this.buildShark(4.2 + rng() * 1.6, rng);
      const patrol = new Patrol(shark, {
        speed: 9.5,
        radius: 62 + i * 26,
        band: [14.0, 21.0],
        bob: 1.8,
        incline: 0.1,
        phase: rng() * Math.PI * 2,
      });
      this.patrols.push(patrol);
      this.group.add(patrol.group);
    }
    // One big female on a lower, slower circuit, passing close to the staging ground.
    {
      const shark = this.buildShark(6.6, rng);
      const patrol = new Patrol(shark, {
        speed: 7.0,
        radius: 37,
        band: [13.2, 16.5],
        bob: 0.9,
        incline: 0.03,
        phase: 1.7,
      });
      this.patrols.push(patrol);
      this.group.add(patrol.group);
    }

    // ---- whales ------------------------------------------------------------------------------
    {
      const whale = this.buildWhale(21.0, rng);
      const patrol = new Patrol(whale, {
        speed: 5.2,
        radius: 165,
        band: [16.0, 22.0],
        bob: 2.2,
        incline: 0.02,
        phase: 0.4,
      });
      this.patrols.push(patrol);
      this.group.add(patrol.group);
    }
    {
      const calf = this.buildWhale(9.5, rng);
      const patrol = new Patrol(calf, {
        speed: 5.6,
        radius: 132,
        band: [16.5, 22.5],
        bob: 2.0,
        incline: 0.02,
        phase: 1.1,
      });
      this.patrols.push(patrol);
      this.group.add(patrol.group);
    }

    // ---- a manta, high up, crossing the shafts -------------------------------------------------
    {
      const ray = this.buildManta(7.4, rng);
      const patrol = new Patrol(ray, {
        speed: 6.4,
        radius: 96,
        band: [16.2, 22.5],
        bob: 1.4,
        incline: 0.05,
        phase: 2.6,
      });
      this.patrols.push(patrol);
      this.group.add(patrol.group);
    }

    // ---- electric eels -----------------------------------------------------------------------
    const eelSpots: Array<[number, number, number]> = [
      [-24, 30, 1.0],
      [34, -18, 0.9],
      [-58, -44, 1.15],
      [66, 52, 0.85],
      [12, 74, 1.05],
    ];
    for (let i = 0; i < eelSpots.length; i++) {
      const [x, z, scale] = eelSpots[i];
      const eel = new ElectricEel(this.bounds, scale, i * 1.7);
      // Eels hang just under the water boundary, which is where a real one would be anyway.
      eel.group.position.set(x, this.bounds.ceilingMax - 9.5 - (i % 3) * 0.9, z);
      this.eels.push(eel);
      this.group.add(eel.group);
    }
  }

  public update(dt: number, elapsed: number, centre: THREE.Vector3): void {
    for (const school of this.schools) school.update(dt, elapsed);
    for (const patrol of this.patrols) patrol.update(dt, elapsed, centre);
    for (const eel of this.eels) eel.update(dt, elapsed);
  }

  // ---------------------------------------------------------------------------------------------
  // Creature builders
  // ---------------------------------------------------------------------------------------------

  private buildShark(length: number, rng: () => number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'shark';
    const L = length;
    const profile = (t: number) => {
      const body = Math.sin(Math.pow(t, 0.62) * Math.PI * 0.97) * 0.92 + 0.08;
      const taper = 1 - Math.pow(t, 3.4) * 0.72;
      const r = L * 0.062 * body * taper;
      return { r, h: r * 1.16 };
    };
    const body = sweptBody(L, profile, 34, 20, (t, y) => {
      // Grey dorsal, white ventral, with the counter-shade line running along the flank.
      const up = clamp(y / (L * 0.07) * 0.5 + 0.5, 0, 1);
      return new THREE.Color().setRGB(0.42 + up * 0.16, 0.46 + up * 0.15, 0.5 + up * 0.14).lerp(new THREE.Color(0xe8efe9), (1 - up) * 0.75);
    });
    const material = abyssStandard(
      { vertexColors: true, roughness: 0.55, metalness: 0.08 },
      {
        caustic: 0.5,
        cacheKey: 'shark',
        defines: { ABYSS_UNDULATE_AMPLITUDE: (L * 0.016).toFixed(3), ABYSS_UNDULATE_SPEED: '2.1' },
        sway: { amount: 0, speed: 1, start: 0, height: 1 },
        vertexCode: UNDULATE_VERTEX,
        fragmentCode: /* glsl */ `
  {
    // Denticles: fine directional grain over the flank.
    float grain = sin( vAbyssWorld.x * 90.0 + sin( vAbyssWorld.z * 40.0 ) * 1.5 );
    diffuseColor.rgb *= 1.0 + grain * 0.018;
  }
`,
      }
    );
    const mesh = new THREE.Mesh(body, material);
    mesh.castShadow = true;
    group.add(mesh);

    // Dorsal fin, tall and swept.
    const dorsal = finGeometry(L * 0.16, L * 0.13, L * 0.012, 0.75);
    dorsal.rotateY(-Math.PI * 0.5);
    dorsal.translate(L * 0.04, L * 0.055, 0);
    const dorsalMesh = new THREE.Mesh(dorsal, material);
    dorsalMesh.castShadow = true;
    group.add(dorsalMesh);

    // Pelvic and anal fins.
    const pelvic = finGeometry(L * 0.05, L * 0.05, L * 0.008, 0.6);
    pelvic.rotateY(-Math.PI * 0.5);
    pelvic.translate(-L * 0.04, -L * 0.045, 0);
    group.add(new THREE.Mesh(pelvic, material));

    // Pectorals.
    for (const s of [-1, 1]) {
      const p = finGeometry(L * 0.11, L * 0.085, L * 0.008, 0.65);
      p.rotateZ(-0.4);
      p.translate(L * 0.11, -L * 0.028, s * L * 0.055);
      group.add(new THREE.Mesh(p, material));
    }

    // Caudal: the upper lobe much longer, which is what makes it a shark tail rather than a fish tail.
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(-L * 0.075, L * 0.14);
    tailShape.lineTo(-L * 0.045, L * 0.02);
    tailShape.lineTo(-L * 0.09, -L * 0.06);
    tailShape.lineTo(-L * 0.03, -L * 0.012);
    tailShape.lineTo(0, 0);
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: L * 0.012, bevelEnabled: false });
    tailGeo.translate(0, 0, -L * 0.006);
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-L * 0.5 + L * 0.01, 0, 0);
    const tail = new THREE.Mesh(tailGeo, material);
    tail.castShadow = true;
    tailPivot.add(tail);
    group.add(tailPivot);
    group.userData.tail = tailPivot;

    // Gill slits and eye, as small dark plates standing off the flank.
    const slitMat = new THREE.MeshStandardMaterial({ color: 0x1a2024, roughness: 0.7, metalness: 0.1 });
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) {
        const slit = new THREE.Mesh(new THREE.BoxGeometry(L * 0.004, L * 0.028, L * 0.004), slitMat);
        slit.position.set(L * 0.16 - i * L * 0.017, -L * 0.005, s * L * (0.052 - i * 0.002));
        group.add(slit);
      }
    }
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(L * 0.0085, 10, 8), slitMat);
      eye.position.set(L * 0.42, L * 0.008, s * L * 0.032);
      group.add(eye);
    }
    // Mouth: a shallow wedge under the snout.
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(L * 0.09, L * 0.012, L * 0.03), slitMat);
    mouth.position.set(L * 0.44, -L * 0.028, 0);
    mouth.rotation.z = -0.12;
    group.add(mouth);
    void rng;

    // Remember the tail so it can beat with the body.
    group.userData.update = (dt: number, elapsed: number) => {
      const tailGroup = group.userData.tail as THREE.Group;
      tailGroup.rotation.y = Math.sin(elapsed * 2.1) * 0.24;
      tailGroup.rotation.z = Math.sin(elapsed * 2.1 + 0.6) * 0.06;
    };
    return group;
  }

  private buildWhale(length: number, rng: () => number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'whale';
    const L = length;
    const profile = (t: number) => {
      // Bulbous head, thick middle, long taper to the flukes.
      const head = Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5) * 0.55 + 0.45;
      const body = head * (1 - Math.pow(t, 3.2) * 0.62);
      const r = L * 0.075 * body;
      return { r, h: r * 1.12 };
    };
    const body = sweptBody(L, profile, 40, 22, (t, y) => {
      const up = clamp(y / (L * 0.08) + 0.5, 0, 1);
      const base = new THREE.Color().setRGB(0.11, 0.16, 0.19);
      // Mottled grey back, pale throat with the grooves of a rorqual.
      const ventral = new THREE.Color().setRGB(0.72, 0.75, 0.72);
      const c = base.lerp(ventral, Math.pow(1 - up, 2.0) * 0.9);
      const grooves = Math.sin(y * 60 + t * 4) * 0.02;
      return c.multiplyScalar(1 + grooves);
    });
    const material = abyssStandard(
      { vertexColors: true, roughness: 0.68, metalness: 0.05 },
      {
        caustic: 0.45,
        cacheKey: 'whale',
        defines: { ABYSS_UNDULATE_AMPLITUDE: (L * 0.012).toFixed(3), ABYSS_UNDULATE_SPEED: '0.85', ABYSS_STRIPE: '0' },
        sway: { amount: 0, speed: 1, start: 0, height: 1 },
        vertexCode: UNDULATE_VERTEX,
        fragmentCode: /* glsl */ `
  {
    float blotch = smoothstep( 0.45, 0.75, abyssFbm( vAbyssWorld.xz * 1.3 + vAbyssWorld.y * 0.9 ) );
    diffuseColor.rgb *= mix( 0.9, 1.14, blotch );
  }
`,
      }
    );
    const mesh = new THREE.Mesh(body, material);
    mesh.castShadow = true;
    group.add(mesh);

    // Flukes.
    const flukeShape = new THREE.Shape();
    flukeShape.moveTo(0, 0);
    flukeShape.bezierCurveTo(-L * 0.03, L * 0.05, -L * 0.06, L * 0.1, -L * 0.09, L * 0.115);
    flukeShape.bezierCurveTo(-L * 0.07, L * 0.04, -L * 0.05, 0.0, -L * 0.05, -L * 0.005);
    flukeShape.bezierCurveTo(-L * 0.05, 0.0, -L * 0.07, -L * 0.04, -L * 0.09, -L * 0.115);
    flukeShape.bezierCurveTo(-L * 0.06, -L * 0.1, -L * 0.03, -L * 0.05, 0, 0);
    const flukeGeo = new THREE.ExtrudeGeometry(flukeShape, { depth: L * 0.01, bevelEnabled: false });
    flukeGeo.translate(0, 0, -L * 0.005);
    const flukePivot = new THREE.Group();
    flukePivot.position.set(L * 0.5 - L * 0.02, 0, 0);
    const fluke = new THREE.Mesh(flukeGeo, material);
    fluke.castShadow = true;
    flukePivot.add(fluke);
    group.add(flukePivot);

    // Long pectoral flippers with a knuckled leading edge.
    for (const s of [-1, 1]) {
      const flipper = finGeometry(L * 0.06, L * 0.19, L * 0.008, 0.55);
      flipper.rotateX(Math.PI * 0.5);
      flipper.rotateZ(0.5);
      flipper.translate(L * 0.2, -L * 0.03, s * L * 0.06);
      const m = new THREE.Mesh(flipper, material);
      m.castShadow = true;
      group.add(m);
    }

    // Dorsal fin (small, far back) and the blowhole.
    const dorsal = finGeometry(L * 0.022, L * 0.05, L * 0.008, 0.9);
    dorsal.rotateY(-Math.PI * 0.5);
    dorsal.translate(-L * 0.2, L * 0.06, 0);
    group.add(new THREE.Mesh(dorsal, material));

    const blow = new THREE.Mesh(
      new THREE.TorusGeometry(L * 0.012, L * 0.004, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x1a2226, roughness: 0.8 })
    );
    blow.rotation.x = Math.PI * 0.5;
    blow.position.set(L * 0.28, L * 0.07, 0);
    group.add(blow);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0d1114, roughness: 0.25, metalness: 0.4 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(L * 0.0075, 10, 8), eyeMat);
      eye.position.set(L * 0.36, -L * 0.008, s * L * 0.056);
      group.add(eye);
    }
    void rng;

    group.userData.update = (dt: number, elapsed: number) => {
      flukePivot.rotation.y = Math.sin(elapsed * 0.85) * 0.19;
      group.rotation.z = Math.sin(elapsed * 0.85 + 0.4) * 0.03;
    };
    return group;
  }

  private buildManta(length: number, rng: () => number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'manta';
    const L = length;
    // Body: a flattened diamond, which is exactly what a manta is.
    const shape = new THREE.Shape();
    const span = L * 0.9;
    shape.moveTo(L * 0.5, 0);
    shape.bezierCurveTo(L * 0.36, span * 0.32, L * 0.1, span * 0.5, -span * 0.18, span * 0.46);
    shape.bezierCurveTo(-span * 0.34, span * 0.42, -span * 0.3, span * 0.16, -L * 0.42, span * 0.06);
    shape.lineTo(-L * 0.42, -span * 0.06);
    shape.bezierCurveTo(-span * 0.3, -span * 0.16, -span * 0.34, -span * 0.42, -span * 0.18, -span * 0.46);
    shape.bezierCurveTo(L * 0.1, -span * 0.5, L * 0.36, -span * 0.32, L * 0.5, 0);
    const wingGeo = new THREE.ExtrudeGeometry(shape, {
      depth: L * 0.035,
      bevelEnabled: true,
      bevelSize: L * 0.012,
      bevelThickness: L * 0.012,
      bevelSegments: 2,
      steps: 1,
    });
    wingGeo.translate(0, 0, -L * 0.018);
    wingGeo.rotateX(-Math.PI * 0.5);
    const material = abyssStandard(
      { color: 0x1d2630, roughness: 0.6, metalness: 0.1, vertexColors: false },
      {
        caustic: 0.5,
        cacheKey: 'manta',
        fragmentCode: /* glsl */ `
  {
    // Pale patches on the wing shoulders, dark everywhere else.
    float palePatch = smoothstep( 0.4, 0.8, abyssFbm( vAbyssWorld.xz * 0.9 + 3.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.6, 0.62 ), palePatch * 0.35 );
  }
`,
      }
    );
    const wing = new THREE.Mesh(wingGeo, material);
    wing.castShadow = true;
    group.add(wing);

    // Cephalic fins, the two horns either side of the mouth.
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x2b3742, roughness: 0.6 });
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(L * 0.02, L * 0.14, 8), hornMat);
      horn.rotation.z = Math.PI * 0.5 - 0.15 * s;
      horn.position.set(L * 0.5, 0, s * L * 0.05);
      group.add(horn);
    }
    // Tail: long and whip-thin.
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.012, L * 0.002, L * 1.5, 6), hornMat);
    tail.rotation.z = Math.PI * 0.5;
    tail.position.set(-L * 0.9, 0, 0);
    group.add(tail);
    void rng;

    // Wing beat: the whole body flexes, which is how mantas actually swim.
    group.userData.update = (dt: number, elapsed: number) => {
      const beat = Math.sin(elapsed * 1.15);
      wing.scale.set(1, 1, 1 + beat * 0.03);
      wing.rotation.x = beat * 0.06;
      group.position.y += beat * 0.006;
    };
    return group;
  }
}

/** Electric eel: a long ribbon that ripples through its own body and crackles when it discharges. */
export class ElectricEel {
  public readonly group = new THREE.Group();
  public readonly light: THREE.PointLight;
  private readonly bodyMesh: THREE.Mesh;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly arcGroup: THREE.Group;
  private readonly arcs: THREE.Line[] = [];
  private readonly rng: () => number;
  private nextDischarge = 2.5;
  private discharge = 0;
  private t: number;

  constructor(private readonly bounds: Bounds, private readonly scaleFactor: number, phase: number) {
    this.rng = mulberry32(4242 + Math.floor(phase * 100));
    this.t = phase;
    this.group.name = 'electric-eel';

    // Body: a flattened ribbon curve, swept along X and animated in the vertex shader.
    const L = 4.6 * scaleFactor;
    const segments = 96;
    const width = 0.16 * scaleFactor;
    const positions: number[] = [];
    const indices: number[] = [];
    const colors: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const taper = Math.sin(Math.pow(t, 0.55) * Math.PI * 0.98) * 0.9 + 0.1;
      const w = width * taper;
      const h = w * 0.55;
      for (let s = 0; s < 10; s++) {
        const a = (s / 10) * Math.PI * 2;
        positions.push(-L * 0.5 + t * L, Math.sin(a) * h, Math.cos(a) * w);
        const band = smoothstepLike(t);
        colors.push(0.1 + band * 0.35, 0.15 + band * 0.3, 0.14 + band * 0.22);
      }
    }
    for (let i = 0; i < segments; i++) {
      for (let s = 0; s < 10; s++) {
        const a = i * 10 + s;
        const b = i * 10 + ((s + 1) % 10);
        const c = a + 10;
        const d = b + 10;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    this.uniforms = {
      uArc: { value: 0 },
      uEelPhase: { value: phase },
      uEelLength: { value: L },
    };

    const material = abyssStandard(
      { vertexColors: true, roughness: 0.55, metalness: 0.12 },
      {
        caustic: 0.6,
        cacheKey: 'eel',
        sway: { amount: 0, speed: 1, start: 0, height: 1 },
        extraUniforms: this.uniforms,
        vertexPars: /* glsl */ `
uniform float uArc;
uniform float uEelPhase;
uniform float uEelLength;
`,
        // The emissive discharge samples uArc in the *fragment* stage, and uniforms are per stage: the
        // declaration in vertexPars above does not exist there. Without this the eel — the one creature
        // the level was asked for by name — fails to compile with "undeclared identifier uArc".
        fragmentPars: /* glsl */ `
uniform float uArc;
`,
        vertexCode: /* glsl */ `
  {
    // A travelling wave down the ribbon: the animal swims by rippling, not by flicking a tail.
    float t = clamp( ( transformed.x + uEelLength * 0.5 ) / uEelLength, 0.0, 1.0 );
    float amp = pow( t, 1.6 ) * 0.42;
    transformed.z += sin( uTime * 2.4 - t * 8.0 + uEelPhase ) * amp;
    transformed.y += cos( uTime * 2.1 - t * 7.2 + uEelPhase ) * amp * 0.22;
  }
`,
        fragmentCode: /* glsl */ `
  {
    // Dark olive back, yellow belly, with the lateral line picked out.
    float up = clamp( normal.y * 0.5 + 0.5, 0.0, 1.0 );
    diffuseColor.rgb *= mix( 0.75, 1.2, up );
    float line = smoothstep( 0.94, 1.0, 1.0 - abs( normal.y ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85, 0.85, 0.4 ), line * 0.35 );
  }
`,
        emissiveCode: /* glsl */ `
  {
    // The discharge runs down the body as a bright pulse.
    float pulse = sin( vAbyssWorld.x * 4.0 - uTime * 26.0 ) * 0.5 + 0.5;
    totalEmissiveRadiance += vec3( 0.55, 0.85, 1.0 ) * uArc * ( 0.35 + pulse * 0.9 );
  }
`,
      }
    );
    this.bodyMesh = new THREE.Mesh(geo, material);
    this.bodyMesh.castShadow = true;
    this.group.add(this.bodyMesh);

    // The light the discharge throws.
    this.light = new THREE.PointLight(0x9fe4ff, 0, 22 * scaleFactor, 1.6);
    this.light.position.set(0, 0.2, 0);
    this.group.add(this.light);

    // Arc filaments: short jagged lines that flash on discharge.
    this.arcGroup = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const pts: THREE.Vector3[] = [];
      const a = this.rng() * Math.PI * 2;
      const len = 0.4 + this.rng() * 0.8;
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        pts.push(
          new THREE.Vector3(
            (this.rng() - 0.5) * 0.25 + Math.cos(a) * len * f,
            Math.sin(a) * len * f + (this.rng() - 0.5) * 0.12,
            (this.rng() - 0.5) * 0.3
          )
        );
      }
      const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const arcMat = new THREE.LineBasicMaterial({
        color: 0xbfefff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(arcGeo, arcMat);
      this.arcGroup.add(line);
      this.arcs.push(line);
    }
    this.group.add(this.arcGroup);
    this.group.scale.setScalar(1);
  }

  public update(dt: number, elapsed: number): void {
    this.t += dt * 0.34;
    // Slow hunting circuit, hugging the rocks.
    const a = this.t;
    const rx = 9 + Math.sin(a * 0.7) * 4;
    const rz = 7 + Math.cos(a * 0.55) * 3;
    this.group.position.x = Math.sin(a) * rx + Math.sin(elapsed * 0.2) * 1.2;
    this.group.position.z = Math.cos(a) * rz + Math.cos(elapsed * 0.17) * 1.2;
    this.group.position.y = clamp(
      this.bounds.ceilingMax - 9.0 + Math.sin(a * 1.6) * 1.1,
      this.bounds.floorMin + 6,
      this.bounds.ceilingMax - 2
    );
    // Face along the tangent.
    this.group.rotation.y = -a + Math.PI * 0.5;
    this.group.rotation.z = Math.sin(a * 1.6) * 0.12;

    this.nextDischarge -= dt;
    if (this.nextDischarge <= 0) {
      this.discharge = 1;
      this.nextDischarge = 4.5 + this.rng() * 7;
    }
    this.discharge = Math.max(0, this.discharge - dt * 5.5);
    const flicker = this.discharge * (0.55 + 0.45 * Math.sin(elapsed * 70 + this.t * 12));
    this.uniforms.uArc.value = flicker;
    this.light.intensity = flicker * 90;
    this.arcs.forEach((line, i) => {
      const mat = line.material as THREE.LineBasicMaterial;
      mat.opacity = flicker * (0.5 + 0.5 * Math.sin(elapsed * 40 + i * 2.1));
      line.rotation.y = elapsed * (0.6 + i * 0.1);
    });
    this.arcGroup.position.y = 0.1;
  }
}

function smoothstepLike(t: number): number {
  const x = clamp((t - 0.2) / 0.6, 0, 1);
  return x * x * (3 - 2 * x);
}
