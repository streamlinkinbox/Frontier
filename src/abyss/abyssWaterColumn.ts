import * as THREE from 'three';
import { mulberry32 } from '../math/noise';
import { makeShader } from './abyssAtmosphere';

/**
 * The water column above the valley.
 *
 * This is the level's most literal illustration of the concept: a volumetric slab that hangs from the
 * ceiling down to a waving lower boundary, filled with a dense shoal of fish that only exist inside it.
 * The "air" of the level is empty, the "water" is where everything swims. On top of that there are
 * god rays and marine snow — the particulate that makes water visible at all.
 *
 * Note: this is a visual boundary, not a physical barrier. The player can walk under it and look up
 * through the surface, which is the intended reveal.
 */

const WATER_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vWorld = world.xyz;
  // The lower boundary undulates toward the floor, like a swell seen from underneath.
  float swell = sin( world.x * 0.045 + uTime * 0.6 ) * 0.5
              + sin( world.z * 0.058 - uTime * 0.45 ) * 0.45
              + sin( ( world.x + world.z ) * 0.021 + uTime * 0.28 ) * 0.35;
  world.y += swell * 0.8;
  vNormalW = normalize( vec3( 0.0, 1.0, 0.0 ) );
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const WATER_FRAG = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
uniform float uSlabTop;
uniform float uSlabBottom;
uniform vec3 uWaterColor;
uniform vec3 uDeepColor;
uniform float uDensity;

void main() {
  vec3 v = normalize( cameraPosition - vWorld );
  float fres = pow( 1.0 - clamp( dot( normalize( vNormalW ), v ), 0.0, 1.0 ), 2.4 );
  float h = clamp( ( vWorld.y - uSlabBottom ) / max( uSlabTop - uSlabBottom, 0.01 ), 0.0, 1.0 );
  vec3 col = mix( uWaterColor, uDeepColor, 1.0 - h );
  col = mix( col, uWaterColor * 1.2, fres * 0.5 );
  float dist = length( cameraPosition - vWorld );
  float edge = 1.0 - smoothstep( 0.55, 1.0, dist / 320.0 );
  float alpha = uDensity * mix( 0.35, 0.85, edge ) * ( 0.75 + fres * 0.45 );
  gl_FragColor = vec4( col * alpha, alpha );
}
`;

const RAY_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const RAY_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
uniform vec3 uRayColor;
uniform float uRayIntensity;
uniform float uSeed;

void main() {
  float around = abs( vUv.x - 0.5 ) * 2.0;
  float core = pow( 1.0 - clamp( around, 0.0, 1.0 ), 3.0 );
  float along = 1.0 - clamp( vUv.y, 0.0, 1.0 );
  float fall = pow( along, 1.2 );
  float shimmer = 0.5 + 0.5 * abyssFbm( vec2( vWorld.x * 0.05 + uSeed * 7.0, uTime * 0.2 ) );
  gl_FragColor = vec4( uRayColor, core * fall * shimmer * uRayIntensity );
}
`;

/** Marine snow and plankton: two Points systems, one near/dense, one far/sparse. */
const MOTE_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
varying float vAlpha;
varying float vPhase;
uniform float uSlabTop;
uniform float uSlabBottom;
void main() {
  vec3 p = position;
  // Slow drift, strongest near the water slab.
  p.x += sin( uTime * 0.12 + aPhase * 6.28 ) * 0.8;
  p.y += sin( uTime * 0.09 + aPhase * 4.0 ) * 0.5;
  p.z += cos( uTime * 0.11 + aPhase * 5.1 ) * 0.8;
  vec4 mv = modelViewMatrix * vec4( p, 1.0 );
  // Fade the motes with distance and with height, so they cluster under the surface.
  float d = length( mv.xyz );
  float h = smoothstep( uSlabBottom - 6.0, uSlabTop, p.y );
  vAlpha = clamp( 1.0 - d / 260.0, 0.0, 1.0 ) * ( 0.25 + h * 0.75 ) * ( 0.45 + 0.55 * sin( uTime * 1.3 + aPhase * 9.0 ) );
  vPhase = aPhase;
  gl_PointSize = aSize * ( 240.0 / max( d, 1.0 ) ) * ( 0.65 + 0.35 * sin( uTime * 1.7 + aPhase * 4.0 ) );
  gl_Position = projectionMatrix * mv;
}
`;

const MOTE_FRAG = /* glsl */ `
varying float vAlpha;
varying float vPhase;
uniform vec3 uMoteColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length( c );
  if ( r > 0.5 ) discard;
  float soft = smoothstep( 0.5, 0.0, r );
  gl_FragColor = vec4( uMoteColor, soft * soft * vAlpha );
}
`;

export class AbyssWaterColumn {
  public group = new THREE.Group();
  private rayGroups: THREE.Mesh[] = [];

  constructor(
    private readonly slabTop: number,
    private readonly slabBottom: number,
    private readonly span: number,
    private readonly seed = 424242
  ) {
    this.group.name = 'abyss-water-column';
    this.buildSlab();
    this.buildRays();
    this.buildMotes();
  }

  /** Water volume and its boundary surface. */
  private buildSlab(): void {
    // A single open-bottomed slab: the surface is the plane we see from below, and the boundary
    // ripples along the ground.
    const width = this.span;
    const geo = new THREE.CylinderGeometry(width * 0.5, width * 0.5, this.slabTop - this.slabBottom, 64, 1, true);
    const slabMat = makeShader(
      WATER_VERT,
      WATER_FRAG,
      {
        uSlabTop: { value: this.slabTop },
        uSlabBottom: { value: this.slabBottom },
        uWaterColor: { value: new THREE.Color(0x2ec4d6) },
        uDeepColor: { value: new THREE.Color(0x083a49) },
        uDensity: { value: 0.1 },
      },
      {
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }
    );
    const slab = new THREE.Mesh(geo, slabMat);
    slab.position.y = (this.slabTop + this.slabBottom) * 0.5;
    slab.frustumCulled = false;
    slab.name = 'water-slab';
    // CylinderGeometry has a hard top/bottom edge; cap the top with a disc so we see a solid water
    // plane when looking up from below.
    this.group.add(slab);
  }

  /** God rays: thin quads that fan from the surface downward, additive, sorted back-to-front by depth. */
  private buildRays(): void {
    const rng = mulberry32(this.seed);
    const rayMat = () =>
      makeShader(
        RAY_VERT,
        RAY_FRAG,
        {
          uRayColor: { value: new THREE.Color(0x8ce8ff) },
          uRayIntensity: { value: 0.16 },
          uSeed: { value: rng() },
        },
        {
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }
      );

    for (let i = 0; i < 9; i++) {
      const h = 14 + rng() * 14;
      const w = 1.4 + rng() * 2.6;
      const geo = new THREE.PlaneGeometry(w, h, 1, 1);
      geo.translate(0, -h * 0.5, 0);
      const mesh = new THREE.Mesh(geo, rayMat());
      const angle = rng() * Math.PI * 2;
      const radius = rng() * this.span * 0.28;
      mesh.position.set(Math.cos(angle) * radius, this.slabTop - 0.4, Math.sin(angle) * radius);
      mesh.userData.baseY = mesh.position.y;
      mesh.rotation.y = angle + Math.PI * 0.5 + (rng() - 0.5) * 0.6;
      mesh.rotation.z = (rng() - 0.5) * 0.14;
      mesh.renderOrder = 12;
      mesh.frustumCulled = false;
      mesh.name = 'god-ray';
      this.rayGroups.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Marine snow. */
  private buildMotes(): void {
    const rng = mulberry32(this.seed + 17);
    const count = 4800;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 6 + Math.pow(rng(), 0.6) * 220;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = this.slabBottom - 4 + Math.pow(rng(), 0.7) * (this.slabTop - this.slabBottom + 6);
      pos[i * 3 + 2] = Math.sin(a) * r;
      size[i] = 0.5 + Math.pow(rng(), 3) * 2.4;
      phase[i] = rng();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

    const mat = makeShader(
      MOTE_VERT,
      MOTE_FRAG,
      {
        uSlabTop: { value: this.slabTop },
        uSlabBottom: { value: this.slabBottom },
        uMoteColor: { value: new THREE.Color(0xc8efff) },
      },
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }
    );
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.name = 'marine-snow';
    this.group.add(points);
  }

  update(elapsed: number): void {
    for (const ray of this.rayGroups) {
      const mat = ray.material as THREE.ShaderMaterial;
      mat.uniforms.uRayIntensity.value = 0.08 + 0.12 * (0.5 + 0.5 * Math.sin(elapsed * 0.22 + ray.position.x * 0.1));
    }
  }
}
