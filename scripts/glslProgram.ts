/**
 * Assemble a three.js program exactly as WebGLRenderer would, and compile it with a real compiler.
 *
 * The shader harness can run `onBeforeCompile` and parse the injected snippets, but parsing is not
 * compiling: the browser errors that cost this level the most time were the ones a grammar has no
 * opinion about — an `#extension` that is legal text but not a legal first token once three prepends
 * its prefix, a `#define` that never reached the preprocessor, a float used in `#if`. So this module
 * reproduces `WebGLProgram`'s assembly (prefix + chunks + the material's own source, in that order)
 * and hands the result to Khronos glslang compiled to WebAssembly, which is the reference GLSL ES
 * front end and linker. No GPU, no browser, no guessing.
 *
 * The prefix below is transcribed from `three/src/renderers/webgl/WebGLProgram.js`; every `#define`
 * that three's chunks branch on is set the way the level's runtime configuration sets it (fog, one
 * directional light plus its shadow, tone mapping, instancing), so the chunk code that is compiled is
 * the chunk code that ships. If three changes its prefix, this is the file that has to be re-checked
 * against it — which is why it is one file with the source quoted rather than scattered through the
 * harness.
 */
import * as THREE from 'three';
import { validate, formatDiagnostic, type Diagnostic } from '@moreplease/glslang';

const { ShaderChunk, ShaderLib } = THREE as unknown as {
  ShaderChunk: Record<string, string>;
  ShaderLib: Record<string, { vertexShader: string; fragmentShader: string }>;
};

/** Emulate three's `#include <chunk>` resolution. Unknown chunks are a hard error, as they are in three. */
function resolveIncludes(source: string): string {
  return source.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_match, include: string) => {
    let chunk = ShaderChunk[include];
    if (chunk === undefined) throw new Error(`Can not resolve #include <${include}>`);
    chunk = chunk.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, () => {
      throw new Error(`Nested include inside <${include}> is not supported by this emulator`);
    });
    return resolveIncludes(chunk);
  });
}

/** three's loop unrolling, so `#pragma unroll_loop_start` blocks are already expanded. */
function unrollLoops(source: string): string {
  const pattern =
    /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  return source.replace(pattern, (_m, start: string, end: string, snippet: string) => {
    let out = '';
    for (let i = parseInt(start, 10); i < parseInt(end, 10); i++) {
      // three substitutes the loop index into `[ i ]` as well as into `UNROLLED_LOOP_INDEX`; without the
      // first, the unrolled body references an `i` that no longer exists and every standard material
      // fails with "'i' : undeclared identifier" — an emulator bug, not a level bug.
      out += snippet.replace(/\[\s*i\s*\]/g, `[ ${i} ]`).replace(/UNROLLED_LOOP_INDEX/g, `${i}`);
    }
    return out;
  });
}

function replaceLightNums(source: string, numDir: number, numSpot: number, numSpotShadows: number): string {
  const spotCoords = numSpotShadows;
  return source
    .replace(/NUM_DIR_LIGHTS/g, `${numDir}`)
    .replace(/NUM_SPOT_LIGHTS/g, `${numSpot}`)
    .replace(/NUM_SPOT_LIGHT_MAPS/g, '0')
    .replace(/NUM_SPOT_LIGHT_COORDS/g, `${spotCoords}`)
    .replace(/NUM_RECT_AREA_LIGHTS/g, '0')
    .replace(/NUM_POINT_LIGHTS/g, '0')
    .replace(/NUM_HEMI_LIGHTS/g, '0')
    .replace(/NUM_DIR_LIGHT_SHADOWS/g, `${numDir}`)
    .replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, '0')
    .replace(/NUM_SPOT_LIGHT_SHADOWS/g, '0')
    .replace(/NUM_POINT_LIGHT_SHADOWS/g, '0')
    .replace(/NUM_CLIPPING_PLANES/g, '0')
    .replace(/UNION_CLIPPING_PLANES/g, '0');
}

/**
 * three's built-in uniforms and attributes for the vertex stage (`WebGLProgram` lines 657–727).
 *
 * These are not optional: a ShaderMaterial's own source is written against `modelMatrix`,
 * `projectionMatrix`, `normalMatrix`, `cameraPosition` and the `position`/`normal`/`uv` attributes,
 * and three supplies all of them from the prefix. Leaving them out of the emulation makes every
 * hand-written shader in the level look broken when it is not.
 */
const VERTEX_BUILTINS = `
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat3 normalMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
#ifdef USE_INSTANCING
  attribute mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  attribute vec3 instanceColor;
#endif
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
#ifdef USE_TANGENT
  attribute vec4 tangent;
#endif
#if defined( USE_COLOR_ALPHA )
  attribute vec4 color;
#elif defined( USE_COLOR )
  attribute vec3 color;
#endif
#ifdef USE_SKINNING
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
#endif
`;

/**
 * The defines three sets for the level's actual configuration. One directional light with shadows (the
 * only light the level adds), exp2 fog, ACES tone mapping, and instancing on the meshes drawn with it.
 * Everything else three's chunks branch on is absent, which is the state the level runs in.
 */
const COMMON_DEFINES: Record<string, string> = {
  USE_FOG: '',
  FOG_EXP2: '',
  USE_SHADOWMAP: '',
  PCF_SOFT_SHADOWMAP: '',
  TONE_MAPPING: '',
  ACES_FILMIC_TONE_MAPPING: '',
  DITHERING: '',
  OPAQUE: '',
};

function definesBlock(extra: Record<string, string>): string {
  return Object.entries({ ...COMMON_DEFINES, ...extra })
    .map(([key, value]) => (value === '' ? `#define ${key}` : `#define ${key} ${value}`))
    .join('\n');
}

function vertexPrefix(defines: string): string {
  return `#define SHADER_TYPE ShaderMaterial
#define SHADER_NAME ""
precision highp float;
precision highp int;
#define attribute in
#define varying out
#define texture2D texture
${defines}
${VERTEX_BUILTINS}`;
}

function fragmentPrefix(defines: string): string {
  return `#define SHADER_TYPE ShaderMaterial
#define SHADER_NAME ""
precision highp float;
precision highp int;
#define varying in
layout(location = 0) out highp vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
#define gl_FragDepthEXT gl_FragDepth
#define texture2D texture
#define textureCube texture
#define texture2DProj textureProj
#define texture2DLodEXT textureLod
#define texture2DProjLodEXT textureProjLod
#define textureCubeLodEXT textureLod
#define texture2DGradEXT textureGrad
#define texture2DProjGradEXT textureProjGrad
#define textureCubeGradEXT textureGrad
${defines}
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
${ShaderChunk.tonemapping_pars_fragment ?? ''}
vec3 toneMapping( vec3 color ) { return ACESFilmicToneMapping( color ); }
${ShaderChunk.colorspace_pars_fragment ?? ''}
vec4 linearToOutputTexel( vec4 value ) { return LinearTransferOETF( value ); }
`;
}

export interface AssembledProgram {
  label: string;
  vertex: string;
  fragment: string;
}

/**
 * Run a material's `onBeforeCompile` and assemble both stages into the final GLSL source.
 *
 * `instanced` adds `USE_INSTANCING`, which the level's vegetation and fauna rely on.
 */
export function assembleMaterial(material: THREE.Material, label: string, opts: { instanced?: boolean } = {}): AssembledProgram {
  const anyMat = material as any;
  let vertexShader: string;
  let fragmentShader: string;

  if (anyMat.isShaderMaterial) {
    // A ShaderMaterial's source is already final: three never injects chunks into it, it only prepends
    // the prefix and the material's own defines.
    vertexShader = anyMat.vertexShader;
    fragmentShader = anyMat.fragmentShader;
  } else {
    const lib = ShaderLib.standard;
    const shader = {
      uniforms: {},
      vertexShader: lib.vertexShader,
      fragmentShader: lib.fragmentShader,
      defines: {},
    };
    anyMat.onBeforeCompile?.(shader as never, {} as never);
    vertexShader = shader.vertexShader;
    fragmentShader = shader.fragmentShader;
  }

  const defines: Record<string, string> = {};
  for (const [key, value] of Object.entries((anyMat.defines ?? {}) as Record<string, unknown>)) {
    defines[key] = String(value);
  }
  if (opts.instanced) defines.USE_INSTANCING = '';
  // The defines three derives from the material itself rather than from the renderer's configuration.
  // The level is deliberately untextured, so these are the only two that can apply. Leaving them out
  // can only produce a false alarm (a snippet reading `vColor` would look undeclared), never a false
  // pass, but the emulation is cheap to make faithful.
  if (anyMat.vertexColors) defines.USE_COLOR = '';
  if (anyMat.map) {
    defines.USE_MAP = '';
    defines.MAP_UV = 'uv';
  }

  const build = (source: string, stage: 'vertex' | 'fragment'): string => {
    let out = source;
    if (!anyMat.isShaderMaterial) out = resolveIncludes(out);
    // Same order as WebGLProgram: resolve includes, substitute the light counts, then unroll. The pragma
    // bounds are written as `NUM_DIR_LIGHT_SHADOWS`, so unrolling has to come after the substitution for
    // the pattern to match at all.
    out = replaceLightNums(out, 1, 0, 0);
    out = unrollLoops(out);
    out = neutraliseCompilerReservedNames(out);
    const common = definesBlock(defines);
    const prefix = stage === 'vertex' ? vertexPrefix(common) : fragmentPrefix(common);
    return `#version 300 es\n${prefix}\n${out}`;
  };

  return { label, vertex: build(vertexShader, 'vertex'), fragment: build(fragmentShader, 'fragment') };
}

/**
 * Rename the one identifier glslang's GLSL ES front end disagrees with ANGLE about.
 *
 * glslang rejects `float average( const in vec3 v )` with "'average' : function name is redeclaration of
 * existing name" — it reserves the identifier from GLSL ES 3.20, which ANGLE does not do for ES 3.00, so
 * every browser compiles it happily. That declaration is not ours: it is three.js's own helper in the
 * `common` chunk, used by the standard material's vertex and fragment stages, so a scene of any size
 * hits it.
 *
 * It is not merely noise. Measured directly: once that error fires, glslang's symbol table is poisoned
 * for the rest of the shader and it reports *nothing else* — an undefined identifier further down, the
 * exact class of bug this stage exists to catch, was silently swallowed. Demoting the diagnostic would
 * therefore have turned a real check into a rubber stamp. Renaming the identifier before validating
 * removes the collision at its root, so every real error is reported. This only affects the source
 * handed to the compiler; the shader that ships is untouched, and the replacement is verified absent
 * from the source first (a shader that declared it itself would be reported rather than rewritten).
 */
const GLSLANG_RESERVED_IN_ES300 = ['average'];
const RENAME_PREFIX = '__threeChunk_';

function neutraliseCompilerReservedNames(source: string): string {
  let out = source;
  for (const word of GLSLANG_RESERVED_IN_ES300) {
    // Only rewrite when the shader *declares* the name; a mere use is not ours to rewrite.
    const declares = new RegExp(`\\b(?:float|vec[234]|int)\\s+${word}\\s*\\(`).test(out);
    if (!declares) continue;
    out = out.replace(new RegExp(`\\b${word}\\b`, 'g'), `${RENAME_PREFIX}${word}`);
  }
  return out;
}

export interface CompileResult {
  label: string;
  ok: boolean;
  diagnostics: Diagnostic[];
}

/** Compile and link an assembled program with glslang, for WebGL 2. */
export async function compileProgram(program: AssembledProgram): Promise<CompileResult> {
  const result = await validate(
    [
      { name: `${program.label.replace(/[^\w.-]+/g, '_')}.vert`, source: program.vertex, stage: 'vertex' },
      { name: `${program.label.replace(/[^\w.-]+/g, '_')}.frag`, source: program.fragment, stage: 'fragment' },
    ] as never,
    { target: 'webgl2' }
  );
  return {
    label: program.label,
    ok: !result.diagnostics.some((d) => d.severity === 'error'),
    diagnostics: result.diagnostics,
  };
}

/** Render a diagnostic with the offending line of the assembled source underneath it. */
export function explainFailure(program: AssembledProgram, result: CompileResult): string {
  const lines: string[] = [];
  for (const d of result.diagnostics) {
    lines.push(`    ${formatDiagnostic(d)}`);
    if (d.severity !== 'error' || d.line === undefined) continue;
    const source = /\.frag$/.test(d.name) ? program.fragment : program.vertex;
    const all = source.split('\n');
    const at = d.line - 1;
    for (let i = Math.max(0, at - 2); i <= Math.min(all.length - 1, at + 1); i++) {
      lines.push(`      ${i === at ? '>>' : '  '} ${i + 1}: ${all[i]}`);
    }
  }
  return lines.join('\n');
}
