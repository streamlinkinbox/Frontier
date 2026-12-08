import * as THREE from 'three';

/**
 * Shared shading for the Drowned Sky level.
 *
 * The conceit of the level is an inverted ocean: the camera and everything that walks lives in air,
 * and the sea is a ceiling overhead. That means all the water-borne light effects are things that
 * happen *at* the surface and *through* it — caustics thrown down onto rock and sand, shafts of light
 * angling through the window, and a teal veil that thickens with distance.
 *
 * Everything here is injected into MeshStandardMaterial through onBeforeCompile so the scene keeps
 * real three.js lighting, shadows and tone mapping instead of going fully bespoke.
 */

export const abyssUniforms = {
  uTime: { value: 0 },
  uCeilingY: { value: 26.0 },
  uCausticStrength: { value: 1.0 },
  uCausticScale: { value: 0.105 },
  uBio: { value: 1.0 },
  uSunColor: { value: new THREE.Color(0xfff2d2) },
  uSunDir: { value: new THREE.Vector3(0.34, 0.9, 0.28).normalize() },
  uVeilColor: { value: new THREE.Color(0x1d6c7d) },
  uVeilDistance: { value: 0.0 },
};

export function tickAbyssUniforms(elapsed: number): void {
  abyssUniforms.uTime.value = elapsed;
}

/** The caustic function every lit surface samples. Cheap, and close enough to the real interference. */
export const ABYSS_CAUSTIC_GLSL = /* glsl */ `
float abyssCausticPattern( vec2 uv, float time ) {
  vec2 p = uv;
  vec2 i = p;
  float c = 1.0;
  const float inten = 0.0055;
  for ( int n = 0; n < 4; n++ ) {
    float tt = time * ( 1.0 - ( 3.5 / float( n + 1 ) ) ) * 0.55;
    i = p + vec2( cos( tt - i.x ) + sin( tt + i.y ), sin( tt - i.y ) + cos( tt + i.x ) );
    c += 1.0 / length( vec2( p.x / ( sin( i.x + tt ) / inten ), p.y / ( cos( i.y + tt ) / inten ) ) );
  }
  c /= 4.0;
  c = 1.17 - pow( c, 1.4 );
  return pow( abs( c ), 7.0 );
}

// Caustics arrive from the ceiling, so they are strongest on flat upward-facing ground and thin out
// as the surface is approached and as a face turns away from the sky.
vec3 abyssCausticLight( vec3 worldPos, vec3 worldNormal, float strength ) {
  if ( strength <= 0.0001 ) return vec3( 0.0 );
  float upness = clamp( worldNormal.y, 0.0, 1.0 );
  float h = clamp( worldPos.y / uCeilingY, 0.0, 1.0 );
  float depthFade = mix( 1.0, 0.35, h );
  float scale = uCausticScale * ( 0.6 + upness * 0.7 );
  float c = abyssCausticPattern( worldPos.xz * scale + worldPos.y * 0.03, uTime );
  float fine = abyssCausticPattern( worldPos.xz * scale * 2.35 + 7.0, uTime * 1.27 );
  c = c * 0.75 + fine * 0.35;
  return uSunColor * c * strength * uCausticStrength * depthFade * ( 0.35 + upness * 0.65 ) * 0.85;
}
`;

export interface AbyssSway {
  /** Lateral travel in metres at the tip of the geometry. */
  amount: number;
  /** Multiplier on the global clock. */
  speed?: number;
  /** Local Y at which sway starts. */
  start?: number;
  /** Height over which sway ramps to full. */
  height?: number;
  /** Constant phase offset (radians). */
  phase?: number;
}

export interface AbyssPatchOptions {
  /** Multiplier on caustic light for this surface; 0 disables it entirely. */
  caustic?: number;
  sway?: AbyssSway;
  /** Runs after `transformed` is established, in object space. May use uTime and abyssPhase. */
  vertexCode?: string;
  /** Runs after lighting; may read vAbyssWorld and modify reflectedLight / diffuseColor. */
  fragmentCode?: string;
  /** Runs right after <emissivemap_fragment>; may modify totalEmissiveRadiance. */
  emissiveCode?: string;
  /** Runs after <normal_fragment_maps>; may modify `normal`. */
  normalCode?: string;
  /** Extra varying/attribute declarations for the vertex stage. */
  vertexPars?: string;
  /** Extra declarations for the fragment stage. */
  fragmentPars?: string;
  extraUniforms?: Record<string, THREE.IUniform>;
  defines?: Record<string, string | number>;
  /** Distinguishes shader programs that share a material but differ in generated code. */
  cacheKey?: string;
}

/** Every snippet injected anywhere in the level, so the shader harness can compile them without a GPU. */
export interface AbyssSnippet {
  label: string;
  stage: 'vertex' | 'fragment';
  body: string;
  pars: string;
  defines: string;
}
export const abyssSnippets: AbyssSnippet[] = [];

export const ABYSS_SWAY_VERTEX_PARS = /* glsl */ `
varying vec3 vAbyssWorld;
uniform float uTime;

vec3 abyssWorldFromLocal( vec3 p ) {
  vec4 wp = vec4( p, 1.0 );
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  return ( modelMatrix * wp ).xyz;
}
`;

export const ABYSS_FRAGMENT_PARS = /* glsl */ `
varying vec3 vAbyssWorld;
uniform float uTime;
uniform float uCeilingY;
uniform float uCausticStrength;
uniform float uCausticScale;
uniform float uBio;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uVeilColor;
#define ABYSS_PI 3.141592653589793
${ABYSS_CAUSTIC_GLSL}
float abyssHash12( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}
float abyssValueNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( abyssHash12( i ), abyssHash12( i + vec2( 1.0, 0.0 ) ), u.x ),
              mix( abyssHash12( i + vec2( 0.0, 1.0 ) ), abyssHash12( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
float abyssFbm( vec2 p ) {
  float s = 0.0;
  float a = 0.5;
  for ( int i = 0; i < 4; i++ ) { s += a * abyssValueNoise( p ); p *= 2.03; a *= 0.5; }
  return s;
}
// Cheap 3D value noise for volumetric work in the fog pass and drifting motes.
float abyssHash13( vec3 p ) {
  p = fract( p * 0.3183099 + vec3( 0.11, 0.17, 0.13 ) );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float abyssNoise3( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( abyssHash13( i + vec3( 0.0, 0.0, 0.0 ) ), abyssHash13( i + vec3( 1.0, 0.0, 0.0 ) ), f.x ),
         mix( abyssHash13( i + vec3( 0.0, 1.0, 0.0 ) ), abyssHash13( i + vec3( 1.0, 1.0, 0.0 ) ), f.x ), f.y ),
    mix( mix( abyssHash13( i + vec3( 0.0, 0.0, 1.0 ) ), abyssHash13( i + vec3( 1.0, 0.0, 1.0 ) ), f.x ),
         mix( abyssHash13( i + vec3( 0.0, 1.0, 1.0 ) ), abyssHash13( i + vec3( 1.0, 1.0, 1.0 ) ), f.x ), f.y ), f.z );
}
`;

const SWAY_BLOCK = /* glsl */ `
  {
    float swayH = clamp( ( transformed.y - float( ABYSS_SWAY_START ) ) / max( float( ABYSS_SWAY_HEIGHT ), 0.001 ), 0.0, 1.0 );
    float env = swayH * swayH;
    float ph = uTime * float( ABYSS_SWAY_SPEED ) + float( ABYSS_SWAY_PHASE ) + abyssPhase;
    float bend = sin( ph + transformed.y * 0.42 );
    transformed.x += bend * float( ABYSS_SWAY_AMOUNT ) * env;
    transformed.z += cos( ph * 0.83 + transformed.y * 0.31 ) * float( ABYSS_SWAY_AMOUNT ) * 0.66 * env;
  }
`;

/**
 * Patch a standard material with the level's water-borne lighting. Returns the same material so it
 * can be used inline: `new THREE.MeshStandardMaterial(...)` then `patchAbyss(mat, {...})`.
 */
export function patchAbyss<T extends THREE.Material>(material: T, opts: AbyssPatchOptions = {}): T {
  const defines: Record<string, string | number> = { ...(opts.defines ?? {}) };
  if (opts.caustic !== undefined) defines.ABYSS_CAUSTIC = opts.caustic.toFixed(3);
  if (opts.sway) {
    defines.ABYSS_SWAY_AMOUNT = opts.sway.amount.toFixed(4);
    defines.ABYSS_SWAY_SPEED = (opts.sway.speed ?? 1).toFixed(4);
    defines.ABYSS_SWAY_START = (opts.sway.start ?? 0).toFixed(4);
    defines.ABYSS_SWAY_HEIGHT = (opts.sway.height ?? 1).toFixed(4);
    defines.ABYSS_SWAY_PHASE = (opts.sway.phase ?? 0).toFixed(4);
  }
  // MeshStandardMaterial does not accept `defines` in its parameters, so they are attached here and
  // handed to the shader explicitly: WebGLPrograms reads `material.defines` when the program is
  // compiled, and a define that only exists on the object after that point silently never lands.
  // (That is what produced "undeclared identifier ABYSS_UNDULATE_AMPLITUDE" in the browser.)
  material.defines = { ...(material.defines ?? {}), ...defines };

  const snippetDefines = Object.entries(defines)
    .map(([k, v]) => `#define ${k} ${v}`)
    .join('\n');
  if (opts.vertexCode) {
    abyssSnippets.push({
      label: `${opts.cacheKey ?? 'material'} vertex`,
      stage: 'vertex',
      body: opts.vertexCode,
      pars: opts.vertexPars ?? '',
      defines: snippetDefines,
    });
  }
  if (opts.fragmentCode) {
    abyssSnippets.push({
      label: `${opts.cacheKey ?? 'material'} fragment`,
      stage: 'fragment',
      body: opts.fragmentCode,
      pars: opts.fragmentPars ?? '',
      defines: snippetDefines,
    });
  }
  if (opts.emissiveCode) {
    abyssSnippets.push({
      label: `${opts.cacheKey ?? 'material'} emissive`,
      stage: 'fragment',
      body: opts.emissiveCode,
      pars: opts.fragmentPars ?? '',
      defines: snippetDefines,
    });
  }
  if (opts.normalCode) {
    abyssSnippets.push({
      label: `${opts.cacheKey ?? 'material'} normal`,
      stage: 'fragment',
      body: opts.normalCode,
      pars: opts.fragmentPars ?? '',
      defines: snippetDefines,
    });
  }
  if (opts.sway) {
    abyssSnippets.push({
      label: `${opts.cacheKey ?? 'material'} sway`,
      stage: 'vertex',
      body: SWAY_BLOCK,
      pars: ABYSS_SWAY_VERTEX_PARS,
      defines: snippetDefines,
    });
  }

  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    // Belt and braces: the generated shader object gets the defines too, so they are present even if
    // the material is recompiled from a cached program description.
    shader.defines = { ...(shader.defines ?? {}), ...defines };
    for (const [key, uniform] of Object.entries(abyssUniforms)) {
      if (!(key in shader.uniforms)) shader.uniforms[key] = uniform;
    }
    for (const [key, uniform] of Object.entries(opts.extraUniforms ?? {})) {
      shader.uniforms[key] = uniform;
    }

    // The sway block is injected from the SWAY_BLOCK literal, so the harness compiles the same text.

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${ABYSS_SWAY_VERTEX_PARS}\n${opts.vertexPars ?? ''}`
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
vec3 transformed = vec3( position );
float abyssPhase = 0.0;
#ifdef USE_INSTANCING
  abyssPhase = instanceMatrix[3][0] * 0.61 + instanceMatrix[3][2] * 0.43 + instanceMatrix[3][1] * 0.19;
#else
  abyssPhase = modelMatrix[3][0] * 0.61 + modelMatrix[3][2] * 0.43;
#endif
${opts.sway ? SWAY_BLOCK : ''}
${opts.vertexCode ?? ''}
vAbyssWorld = abyssWorldFromLocal( transformed );
`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ABYSS_FRAGMENT_PARS}\n${opts.fragmentPars ?? ''}`)
      // Injected verbatim: rewriting identifiers here used to mangle three's own `USE_NORMALMAP`
      // tokens into `UsEnormalmap`-style garbage whenever a snippet was added.
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${opts.normalCode ?? ''}`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
#ifdef ABYSS_CAUSTIC
  {
    vec3 abyssC = abyssCausticLight( vAbyssWorld, normal, float( ABYSS_CAUSTIC ) );
    reflectedLight.directDiffuse += abyssC * diffuseColor.rgb * ( 1.0 - 0.55 * roughnessFactor );
    reflectedLight.directSpecular += abyssC * 0.18 * ( 1.0 - roughnessFactor );
  }
#endif
${opts.fragmentCode ?? ''}
`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${opts.emissiveCode ?? ''}`
      );
  };
  material.customProgramCacheKey = () =>
    `abyss:${JSON.stringify(defines)}:${opts.cacheKey ?? ''}:${opts.vertexCode ? 1 : 0}:${
      opts.fragmentCode ? 1 : 0
    }:${opts.emissiveCode ? 1 : 0}:${opts.normalCode ? 1 : 0}`;
  return material;
}

/** Convenience: a patched MeshStandardMaterial with the level defaults. */
export function abyssStandard(
  params: THREE.MeshStandardMaterialParameters,
  opts: AbyssPatchOptions = {}
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.02,
    ...params,
  });
  return patchAbyss(material, { caustic: 1, ...opts });
}
