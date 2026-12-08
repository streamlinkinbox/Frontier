import * as THREE from 'three';
import { abyssUniforms, ABYSS_FRAGMENT_PARS } from './abyssShading';

/**
 * The inverted ocean.
 *
 * The player stands in air; the sea is a ceiling. This module builds the things that sell that: the
 * undulating water membrane overhead, a deep teal vault behind everything, the sun breaking through
 * the surface, and the shafts of light that come down with it.
 *
 * Every shader here is a ShaderMaterial patched with `injectAbyssFragment`, not a GLSL3 raw shader:
 * three's preprocessor is what supplies `gl_FragColor`, the derivatives extension and material
 * fog/tone-mapping, so staying inside it keeps these consistent with the rest of the level.
 */

export const CEILING_Y = 26.0;
export const SUN_DIR = new THREE.Vector3(0.36, 0.9, 0.24).normalize();

/**
 * Shared head of every hand-written shader.
 *
 * There is deliberately **no** `#extension` line here. three.js builds its program source as
 *
 *   #version 300 es  +  prefixVertex/prefixFragment  +  our vertexShader / fragmentShader
 *
 * and the prefix already contains `precision`, `layout(location = 0) out vec4 pc_fragColor` and the
 * `#define gl_FragColor` aliases. So a directive placed at the top of *our* string is still not the
 * first token of the real shader, and the driver rejects it with "extension directive must occur
 * before any non-preprocessor tokens" — which is exactly what it did, twice: once behind an
 * `#ifdef`, and once at the top of the string.
 *
 * Nothing in the level needs it anyway: derivatives (`dFdx`, `fwidth`) are core in GLSL ES 3.00,
 * which is what three targets on WebGL2, and three's own chunks rely on that rather than an
 * extension. Only `precision` is left, as a safety net for stages that reach us without a prefix.
 */
export const ABYSS_FRAGMENT_HEAD = /* glsl */ `precision highp float;
`;

/** The level's shared uniforms and helper functions, stage-agnostic. */
export const ABYSS_COMMON_PARS = ABYSS_FRAGMENT_PARS;

const VERT_MEMBRANE = /* glsl */ `
uniform float uCeiling;
uniform float uSwell;
varying vec3 vWorld;
varying vec3 vNormalW;

float swell( vec2 p, float t ) {
  float h = 0.0;
  h += sin( p.x * 0.055 + t * 0.55 ) * 1.0;
  h += sin( p.y * 0.041 - t * 0.42 ) * 0.85;
  h += sin( ( p.x + p.y ) * 0.093 + t * 0.83 ) * 0.45;
  h += sin( ( p.x - p.y * 0.7 ) * 0.171 - t * 1.17 ) * 0.22;
  h += sin( p.x * 0.31 + p.y * 0.27 + t * 1.9 ) * 0.08;
  return h;
}

void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  // The membrane is not a plane: it hangs in slow swells, which is what gives the ceiling its shape.
  world.y = uCeiling + swell( world.xz, uTime ) * uSwell;
  vWorld = world.xyz;

  // Analytic-ish normal from the swell gradient.
  float e = 1.6;
  float hx = swell( world.xz + vec2( e, 0.0 ), uTime ) - swell( world.xz - vec2( e, 0.0 ), uTime );
  float hz = swell( world.xz + vec2( 0.0, e ), uTime ) - swell( world.xz - vec2( 0.0, e ), uTime );
  vec3 n = normalize( vec3( -hx * 0.55, 2.0 * e, -hz * 0.55 ) );
  vec3 detail = normalize( vec3(
    sin( world.x * 1.9 + uTime * 1.1 ) * 0.06 + sin( world.z * 2.7 - uTime * 0.9 ) * 0.05,
    1.0,
    cos( world.z * 2.1 + uTime * 1.3 ) * 0.06 + cos( world.x * 2.3 + uTime * 0.7 ) * 0.05
  ) );
  vNormalW = normalize( n + detail * 0.35 );

  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAG_MEMBRANE = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform float uSunPower;
uniform float uHaze;
uniform vec3 uHazeColor;

void main() {
  vec3 n = normalize( vNormalW );
  vec3 v = normalize( cameraPosition - vWorld );
  vec3 r = -v; // the ray from this patch of surface to the eye

  // Snell's window. From below, the sky is only visible inside a cone of about 48.6 degrees from the
  // vertical; outside it the surface is total internal reflection and shows the dark water instead.
  float cosA = clamp( dot( r, n ), 0.0, 1.0 );
  float window = smoothstep( 0.6, 0.7, cosA );

  float dist = length( cameraPosition - vWorld );
  float haze = 1.0 - exp( -dist * uHaze );

  // The sun through the interface, only inside the window: a broad bloom and a hard core.
  vec3 toSun = normalize( uSunDir );
  float sunAlign = max( dot( r, toSun ), 0.0 );
  float sunGlow = pow( sunAlign, 7.0 ) * 0.45 + pow( sunAlign, 160.0 ) * 3.2;
  vec3 sunLight = uSunColor * sunGlow * uSunPower;

  // Interference web on the underside of the membrane.
  vec2 p = vWorld.xz * 0.028;
  float web = abyssCausticPattern( p, uTime * 0.9 );
  float web2 = abyssCausticPattern( p * 2.3 + 5.0, uTime * 1.21 );
  float web3 = abyssCausticPattern( p * 5.1 - 11.0, uTime * 1.6 );
  float filaments = clamp( web * 0.6 + web2 * 0.42 + web3 * 0.3, 0.0, 2.2 );

  // Long stretched reflections running across the swell.
  float streak = abyssFbm( vec2( vWorld.x * 0.0075, vWorld.z * 0.09 + uTime * 0.05 ) );
  streak = pow( streak, 2.0 ) * 1.4;

  // Inside the window: bright, sunlit, almost white-green near the sun. Outside: the deep body of the
  // sea, with the filaments catching the light on their crests only.
  vec3 sky = mix( uShallowColor, uSunColor, clamp( sunAlign * 1.4, 0.0, 1.0 ) );
  sky += uSunColor * filaments * 0.25;
  vec3 deep = uDeepColor * ( 0.85 + 0.3 * streak );
  deep = mix( deep, uShallowColor, clamp( filaments * 0.16, 0.0, 0.42 ) );

  vec3 color = mix( deep, sky, window );
  color += sunLight * mix( 0.06, 1.0, window );

  // A bright rim right at the edge of the window, where the cone is compressed into a few pixels.
  float rim = exp( -pow( ( cosA - 0.655 ) * 26.0, 2.0 ) ) * window;
  color += uShallowColor * rim * 0.7;

  color = mix( color, uHazeColor, clamp( haze, 0.0, 1.0 ) );
  float alpha = mix( 1.0, 0.94, haze );

  gl_FragColor = vec4( color, alpha );
}
`;

const VERT_DOME = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize( ( modelMatrix * vec4( position, 1.0 ) ).xyz - cameraPosition );
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( position, 1.0 );
}
`;

const FRAG_DOME = /* glsl */ `
varying vec3 vDir;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform float uSunPower;
void main() {
  float up = clamp( vDir.y * 0.5 + 0.5, 0.0, 1.0 );
  vec3 col = mix( uHorizon, uZenith, pow( up, 1.35 ) );
  float sun = pow( max( dot( vDir, normalize( uSunDir ) ), 0.0 ), 8.0 );
  col += uSunColor * sun * uSunPower * 0.35;
  gl_FragColor = vec4( col, 1.0 );
}
`;

const VERT_SHAFT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAG_SHAFT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
uniform vec3 uShaftColor;
uniform float uIntensity;

void main() {
  // A cone seen from inside: bright down the core, soft at the rim, breaking up as it descends.
  float around = abs( vUv.x - 0.5 ) * 2.0;
  float core = pow( 1.0 - clamp( around, 0.0, 1.0 ), 2.4 );
  float along = 1.0 - clamp( vUv.y, 0.0, 1.0 );
  float fall = pow( along, 1.35 );
  float flicker = 0.65 + 0.35 * abyssFbm( vec2( vWorld.x * 0.09 + uTime * 0.08, vWorld.y * 0.05 - uTime * 0.05 ) );
  float dust = 0.55 + 0.45 * abyssFbm( vec2( vWorld.x * 0.6, vWorld.y * 0.25 + uTime * 0.15 ) );
  float a = core * fall * flicker * dust * uIntensity;
  gl_FragColor = vec4( uShaftColor * a, a );
}
`;

export class AbyssAtmosphere {
  public readonly group = new THREE.Group();
  public readonly sun: THREE.DirectionalLight;
  public readonly sunTarget = new THREE.Object3D();

  private readonly ceilingUniforms: Record<string, THREE.IUniform>;
  private readonly domeUniforms: Record<string, THREE.IUniform>;
  private readonly shafts: THREE.Mesh[] = [];
  private readonly shaftUniforms: Record<string, THREE.IUniform>[] = [];
  private readonly fill: THREE.DirectionalLight;

  constructor() {
    this.group.name = 'abyss-atmosphere';

    // --- the vault behind everything -------------------------------------------------------------
    this.domeUniforms = {
      uHorizon: { value: new THREE.Color(0x123f4b) },
      uZenith: { value: new THREE.Color(0x3f8fa0) },
      uSunColor: { value: abyssUniforms.uSunColor.value },
      uSunDir: { value: SUN_DIR },
      uSunPower: { value: 1.0 },
      uTime: abyssUniforms.uTime,
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1800, 48, 32),
      makeShader(VERT_DOME, FRAG_DOME, this.domeUniforms, {
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    dome.frustumCulled = false;
    dome.renderOrder = -1000;
    dome.name = 'abyss-vault';
    this.group.add(dome);

    // --- the water membrane ----------------------------------------------------------------------
    this.ceilingUniforms = {
      uCeiling: { value: CEILING_Y },
      uSwell: { value: 1.35 },
      uDeepColor: { value: new THREE.Color(0x0c4353) },
      uShallowColor: { value: new THREE.Color(0x51c2d6) },
      uSunColor: { value: abyssUniforms.uSunColor.value },
      uSunDir: { value: SUN_DIR },
      uSunPower: { value: 0.85 },
      uHaze: { value: 0.0021 },
      uHazeColor: { value: new THREE.Color(0x2a8296) },
      uTime: abyssUniforms.uTime,
    };
    const ceilingGeo = new THREE.PlaneGeometry(3000, 3000, 200, 200);
    ceilingGeo.rotateX(Math.PI * 0.5);
    const ceiling = new THREE.Mesh(
      ceilingGeo,
      makeShader(VERT_MEMBRANE, FRAG_MEMBRANE, this.ceilingUniforms, {
        side: THREE.DoubleSide,
        depthWrite: true,
        fog: false,
      })
    );
    ceiling.frustumCulled = false;
    ceiling.name = 'abyss-water-ceiling';
    this.group.add(ceiling);

    // --- shafts ----------------------------------------------------------------------------------
    // Volumetric cones hanging from the surface, canted along the sun direction. Additive so they
    // brighten whatever they pass in front of, the way suspended sediment does.
    const spots: Array<[number, number, number, number]> = [
      [0, 0, 32, 0.5],
      [-58, 24, 40, 0.32],
      [72, -34, 34, 0.3],
      [-96, -78, 26, 0.24],
      [58, 96, 30, 0.24],
      [130, 40, 24, 0.2],
      [-150, 60, 22, 0.18],
    ];
    for (const [x, z, height, intensity] of spots) {
      const radiusTop = 2.6 + height * 0.075;
      const radiusBottom = radiusTop * 2.4;
      const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 28, 1, true);
      // CylinderGeometry's v runs bottom→top; the shader wants 0 at the surface.
      geo.translate(0, -height * 0.5, 0);
      const uniforms: Record<string, THREE.IUniform> = {
        uShaftColor: { value: new THREE.Color(0x9be8ef) },
        uIntensity: { value: intensity },
        uTime: abyssUniforms.uTime,
      };
      const mesh = new THREE.Mesh(
        geo,
        makeShader(VERT_SHAFT, FRAG_SHAFT, uniforms, {
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
        })
      );
      mesh.position.set(x, CEILING_Y - 1.0, z);
      // Lean the cone along the sun so the shaft looks like it was thrown by the interface.
      mesh.rotation.z = -SUN_DIR.x * 0.5;
      mesh.rotation.x = SUN_DIR.z * 0.5;
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      mesh.name = 'abyss-shaft';
      this.group.add(mesh);
      this.shafts.push(mesh);
      this.shaftUniforms.push(uniforms);
    }

    // --- lights ----------------------------------------------------------------------------------
    const hemisphere = new THREE.HemisphereLight(0x8fd8e6, 0x3a2f22, 1.0);
    hemisphere.position.set(0, 20, 0);
    this.group.add(hemisphere);

    this.sun = new THREE.DirectionalLight(0xfff0cf, 2.7);
    this.sun.position.copy(SUN_DIR).multiplyScalar(140);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 420;
    const shadowSpan = 92;
    this.sun.shadow.camera.left = -shadowSpan;
    this.sun.shadow.camera.right = shadowSpan;
    this.sun.shadow.camera.top = shadowSpan;
    this.sun.shadow.camera.bottom = -shadowSpan;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.sun.target = this.sunTarget;
    this.group.add(this.sun);
    this.group.add(this.sunTarget);

    // A cool bounce off the sand, so shadowed sides do not go to black.
    this.fill = new THREE.DirectionalLight(0x2f8798, 0.5);
    this.fill.position.set(-0.5, 0.25, -0.7);
    this.group.add(this.fill);
  }

  /** Keeps the shadow frustum centred on the player, snapped so shadows do not crawl. */
  public update(elapsed: number, focus: THREE.Vector3): void {
    const snap = 2.0;
    this.sunTarget.position.set(
      Math.round(focus.x / snap) * snap,
      Math.round(focus.y / snap) * snap,
      Math.round(focus.z / snap) * snap
    );
    this.sun.position.copy(this.sunTarget.position).addScaledVector(SUN_DIR, 160);

    this.shafts.forEach((shaft, i) => {
      const u = this.shaftUniforms[i];
      shaft.position.y = CEILING_Y - 1.0 + Math.sin(elapsed * 0.4 + i) * 0.2;
      u.uIntensity.value =
        (0.13 + 0.26 * (0.5 + 0.5 * Math.sin(elapsed * 0.27 + i * 1.7))) * (i === 0 ? 1.6 : 1);
    });
    this.ceilingUniforms.uTime.value = elapsed;
    this.domeUniforms.uTime.value = elapsed;
  }

  public set sunPower(v: number) {
    this.ceilingUniforms.uSunPower.value = v;
    this.domeUniforms.uSunPower.value = v;
    this.sun.intensity = 2.7 * v;
  }
}

/**
 * Build a ShaderMaterial whose fragment stage carries the level's shared preamble (expression web
 * helpers, colour output, derivatives). Vertex stages get the same helpers so they can sample noise.
 */
export function makeShader(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
  params: THREE.ShaderMaterialParameters = {}
): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    vertexShader: ABYSS_COMMON_PARS + vertexShader,
    fragmentShader: ABYSS_FRAGMENT_HEAD + ABYSS_COMMON_PARS + fragmentShader,
    uniforms: { ...abyssUniforms, ...uniforms },
    ...params,
  });
  material.customProgramCacheKey = () => `abyss-shader:${vertexShader.length}:${fragmentShader.length}:${params.transparent ? 1 : 0}`;
  return material;
}
