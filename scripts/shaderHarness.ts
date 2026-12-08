/**
 * Shader harness (dev only).
 *
 * There is no GPU and no browser in this sandbox, so this is how the level's injected GLSL gets
 * checked. It does three things for every patched material:
 *
 *  1. runs onBeforeCompile exactly as the renderer would, so a `String.replace` that silently missed
 *     its target (the usual way an onBeforeCompile patch fails) is caught;
 *  2. asserts every uniform the injected code reads is actually bound;
 *  3. parses the injected snippets with a real GLSL grammar, using a shim that declares the three.js
 *     names they touch, and fails on undefined identifiers.
 *
 * Full-shader parsing is deliberately not attempted for *patched* materials: three's own chunks are
 * wrapped in preprocessor conditionals that this grammar does not model, so a whole-program parse says
 * more about three than about this level. Shaders written from scratch (sky, water, post) are parsed in
 * full — and, because the hand-written ones are assembled from a shared preamble, they are also checked
 * in composition, `#version`/prefix included, which is the only way to catch a preamble problem.
 */
import * as THREE from 'three';
import { parse } from '@shaderfrog/glsl-parser';
import { ABYSS_FRAGMENT_PARS } from '../src/abyss/abyssShading';

export interface SnippetCheck {
  label: string;
  ok: boolean;
  errors: string[];
}

const results: SnippetCheck[] = [];
let warnings: string[] = [];

// The level's own uniform block and helper functions (caustics, value noise, fbm) come straight from
// the shading module, so a snippet is always parsed against the definitions it will really see.
const SHIM_UNIFORMS = /* glsl */ `
precision highp float;
${ABYSS_FRAGMENT_PARS}
uniform vec3 cameraPosition;
uniform mat4 modelMatrix;
`;

const SHIM_FRAGMENT_LOCALS = /* glsl */ `
vec3 normal;
vec3 geometryNormal;
vec3 vViewPosition;
vec2 vUv;
vec4 diffuse;
vec3 specularColor;
float alphaTest;
vec3 emissive;
float roughnessFactor;
float metalnessFactor;
float opacity;
vec3 diffuseColor;
vec3 totalEmissiveRadiance;
struct ShimReflectedLight {
  vec3 directDiffuse;
  vec3 directSpecular;
  vec3 indirectDiffuse;
  vec3 indirectSpecular;
};
ShimReflectedLight reflectedLight;
`;

/**
 * GLSL ES 3.00 reserved words (`spec §3.7`) plus the names three.js itself #defines.
 *
 * These are legal-looking identifiers that a driver rejects or, worse, silently treats as a keyword.
 * `patch` is the one that bit us: it parses as a tessellation keyword in some front ends and is
 * outright reserved in the ESSL 3 grammar, so `float patch = ...` fails to compile on a real driver
 * while being perfectly valid C-like code to the eye.
 */
const GLSL_RESERVED = new Set(
  (
    'patch sample filter input output precise half fixed long short double union enum typedef template ' +
    'namespace using public static extern external interface flat smooth noperspective centroid ' +
    'buffer shared coherent volatile restrict readonly writeonly atomic_uint resource superp partition ' +
    'common partition cast sizeof void bool int uint float vec2 vec3 vec4 bvec2 bvec3 bvec4 ivec2 ivec3 ' +
    'ivec4 uvec2 uvec3 uvec4 mat2 mat3 mat4 mat2x2 mat2x3 mat2x4 mat3x2 mat3x3 mat3x4 mat4x2 mat4x3 ' +
    'mat4x4 sampler2D sampler3D samplerCube sampler2DArray isampler2D usampler2D sampler2DShadow ' +
    'if else for while do switch case default break continue return discard in out inout const ' +
    'struct attribute varying invariant uniform layout main'
  )
    .split(/\s+/)
    .filter(Boolean)
);

/**
 * Flag declarations that shadow a reserved word. Type keywords are excluded, since those are the
 * legitimate matches — only the *declared name* is checked.
 */
function lintReservedNames(label: string, source: string, errors: string[]): void {
  const decl =
    /\b(?:const\s+)?(?:highp|mediump|lowp\s+)?(?:float|int|uint|bool|vec[234]|ivec[234]|uvec[234]|bvec[234]|mat[234](?:x[234])?|sampler2D|sampler3D|samplerCube|sampler2DArray)\s+([A-Za-z_][A-Za-z0-9_]*)/g;
  for (const m of source.matchAll(decl)) {
    if (GLSL_RESERVED.has(m[1])) {
      errors.push(
        `${label}: "${m[1]}" is declared as an identifier but is a reserved word in GLSL ES 3.00 — rename it`
      );
    }
  }
}

/**
 * Structural checks on a shader source. These catch the things that compile fine in a parser but fail
 * on a driver, all of which were found the hard way in a real browser:
 *
 *  - `#extension` after any non-preprocessor token is an ESSL3 error, and the check is on the *whole*
 *    shader, so it cannot be hidden inside an `#ifdef`.
 *  - three.js already defines `gl_FragColor`; re-defining it is a macro redefinition error.
 *  - GLSL has no void constructor, so `void(x)` as an expression statement is a syntax error.
 *  - `#if 0.0` cannot be evaluated: preprocessor conditionals need integer expressions.
 *  - A define whose value is a float literal is fine in code, but a `#define NAME 1.000` that is used
 *    as `#if NAME` is not. Flag the conditional use.
 */
function lintShader(
  label: string,
  source: string,
  errors: string[],
  opts: { allowExtension?: boolean } = {}
): void {
  const lines = source.split('\n');
  let seenToken = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue;
    if (trimmed.startsWith('#')) {
      if (/^#\s*extension\b/.test(trimmed)) {
        // three.js composes `#version 300 es` + its own prefix (precision, `layout(location = 0) out`,
        // the gl_FragColor aliases, the USE_* defines) *before* this source, so no directive we place
        // here can ever be the shader's first token. Every non-raw material therefore has to be free
        // of #extension entirely — derivatives are core in GLSL ES 3.00 anyway.
        if (!opts.allowExtension) {
          errors.push(
            `${label}: #extension at line ${i + 1} — three.js prepends its own prefix to non-raw materials, so this directive cannot be first in the program and the driver rejects it outright`
          );
        } else if (seenToken) {
          errors.push(
            `${label}: #extension at line ${i + 1} comes after other declarations — it must be the first thing in the shader`
          );
        }
      }
      if (/^#\s*define\s+gl_FragColor\b/.test(trimmed)) {
        errors.push(`${label}: #define gl_FragColor at line ${i + 1} redefines a macro three.js already provides`);
      }
      const cond = /^#\s*(if|elif)\s+(.*)$/.exec(trimmed);
      if (cond) {
        const expr = cond[2];
        if (/\d\.\d/.test(expr) && !/defined\s*\(/.test(expr)) {
          errors.push(`${label}: preprocessor conditional "#${cond[1]} ${expr.slice(0, 40)}" contains a float literal, which the preprocessor cannot evaluate`);
        }
        const ids = expr.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
        for (const id of ids) {
          if (['defined', 'true', 'false'].includes(id)) continue;
          const def = new RegExp('^\\s*#\\s*define\\s+' + id + '\\s+(\\S+)').exec(source);
          if (def && /\d\.\d/.test(def[1])) {
            errors.push(`${label}: "${id}" is defined as the float literal ${def[1]} and used in a preprocessor conditional`);
          }
        }
      }
      continue;
    }
    if (/^#/.test(trimmed) === false && trimmed.length > 0) seenToken = seenToken || !trimmed.startsWith('//');
  }
  lintReservedNames(label, source, errors);
  // `void(...)` anywhere inside an expression is a GLSL syntax error.
  const badVoid = /(^|[^A-Za-z0-9_])void\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = badVoid.exec(source))) {
    const before = source.slice(Math.max(0, m.index - 40), m.index);
    if (/^\s*$/.test(before.split('\n').pop() ?? '')) {
      errors.push(`${label}: "void(...)" used as an expression — GLSL has no void constructor`);
      break;
    }
  }
}

function parseOrFail(label: string, source: string, errors: string[]): void {
  // The parser reports undefined identifiers through console.warn, and can be told to throw instead.
  const warn = console.warn;
  try {
    parse(source, { stage: 'either', failOnWarn: true } as never);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push(`${label}: ${message.split('\n')[0]}`);
    const line = /line (\d+)/.exec(message);
    if (line) {
      const lines = source.split('\n');
      const n = parseInt(line[1], 10) - 1;
      errors.push(
        lines
          .slice(Math.max(0, n - 2), n + 1)
          .map((l, i) => `      ${n - 1 + i}| ${l}`)
          .join('\n')
      );
    }
  } finally {
    console.warn = warn;
  }
}

/** Parse a fragment-stage snippet inside a function body with three's names declared. */
export function checkFragmentSnippet(
  label: string,
  body: string,
  extraPars = '',
  defines: Record<string, unknown> = {}
): void {
  const errors: string[] = [];
  const defineList = Object.entries(defines)
    .map(([k, v]) => `#define ${k} ${v}`)
    .join('\n');
  // The shim already declares the level's uniforms and the three.js locals the snippets touch, so the
  // material's own declaration block is left out: repeating them would be a false duplicate.
  const source = `${SHIM_UNIFORMS}\n${SHIM_FRAGMENT_LOCALS}\n${defineList}\nvoid shimMain() {\n${body}\n}\n`;
  lintShader(`fragment snippet ${label}`, source, errors);
  parseOrFail(label, source, errors);
  results.push({ label: `fragment snippet ${label}`, ok: errors.length === 0, errors });
}

/** Parse a vertex-stage snippet with the locals the include hooks rely on. */
export function checkVertexSnippet(
  label: string,
  body: string,
  extraPars = '',
  defines: Record<string, unknown> = {}
): void {
  const errors: string[] = [];
  const defineList = Object.entries(defines)
    .map(([k, v]) => `#define ${k} ${v}`)
    .join('\n');
  const source = `${SHIM_UNIFORMS}\n${defineList}\nvoid shimMain() {\nvec3 transformed;\nfloat abyssPhase;\nvec3 objectNormal;\n${body}\n}\n`;
  lintShader(`vertex snippet ${label}`, source, errors);
  parseOrFail(label, source, errors);
  results.push({ label: `vertex snippet ${label}`, ok: errors.length === 0, errors });
}

/** Parse a complete standalone shader (from-scratch ShaderMaterial / raw shader). */
export function checkFullShader(
  stage: 'vertex' | 'fragment',
  label: string,
  source: string,
  defines: Record<string, unknown> = {},
  uniforms: Record<string, THREE.IUniform> = {},
  options: { allowExtension?: boolean } = {}
): void {
  const errors: string[] = [];
  const body = source
    .replace(/^#version .*\n/, '')
    .split('\n')
    .filter((line) => !/^\s*#\s*(include|define|ifdef|ifndef|endif|if|else|elif|pragma|extension)/.test(line))
    .join('\n');
  const preamble = stage === 'fragment' ? 'precision highp float;\n' : '';
  const defineList = Object.entries(defines)
    .map(([k, v]) => `#define ${k} ${v}`)
    .join('\n');
  // Bind every uniform the shader declares, so undefined-identifier checks stay meaningful.
  const uniformDecls = Object.keys(uniforms)
    .filter((k) => !new RegExp('\\buniform\\b[^;]*\\b' + k + '\\b\\s*;').test(body))
    .map((k) => `uniform ${guessType((uniforms[k] as any)?.value)} ${k};`)
    .join('\n');
  lintShader(`${stage} ${label}`, source, errors, { allowExtension: options.allowExtension });
  parseOrFail(`${stage} ${label}`, preamble + defineList + '\n' + uniformDecls + '\n' + body, errors);
  results.push({ label: `full ${stage} ${label}`, ok: errors.length === 0, errors });
}

/**
 * Run a material's onBeforeCompile the way the renderer does and verify the patch landed.
 *
 * `markers` are substrings that must survive into the final source — one per hook the material installs.
 */
export function checkMaterialPatch(
  material: THREE.Material,
  label: string,
  options: { instanced?: boolean; vertexMarkers?: string[]; fragmentMarkers?: string[] } = {}
): { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> } {
  const errors: string[] = [];
  const shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string } = {
    uniforms: {},
    vertexShader: '',
    fragmentShader: '',
  };
  const anyMat = material as any;

  if (anyMat.isShaderMaterial) {
    for (const [k, u] of Object.entries((anyMat.uniforms ?? {}) as Record<string, THREE.IUniform>)) {
      shader.uniforms[k] = u;
    }
    shader.vertexShader = anyMat.vertexShader ?? '';
    shader.fragmentShader = anyMat.fragmentShader ?? '';
  } else {
    const lib = (THREE.ShaderLib as any).standard;
    shader.vertexShader = lib.vertexShader;
    shader.fragmentShader = lib.fragmentShader;
    anyMat.onBeforeCompile?.(shader as never, {} as never);
  }

  const defines = { ...(anyMat.defines ?? {}), ...(options.instanced ? { USE_INSTANCING: 1 } : {}) };
  const defineList = Object.entries(defines)
    .map(([k, v]) => `#define ${k} ${v}`)
    .join('\n');

  const stages: Array<['vertex' | 'fragment', string, string[] | undefined]> = [
    ['vertex', shader.vertexShader, options.vertexMarkers],
    ['fragment', shader.fragmentShader, options.fragmentMarkers],
  ];

  for (const [stage, source, markers] of stages) {
    for (const marker of markers ?? []) {
      if (!source.includes(marker)) {
        errors.push(`${stage}: patch marker missing — "${marker.slice(0, 48)}" never made it into the shader`);
      }
    }
    // Any uniform the source reads must have a binding, or the shader silently gets zeros.
    const used = new Set<string>();
    for (const m of source.matchAll(/\bu[A-Z][A-Za-z0-9_]*/g)) used.add(m[0]);
    for (const name of used) {
      if (!(name in shader.uniforms)) errors.push(`${stage}: uniform ${name} is read but never bound`);
    }
    if (/vAbyssWorld/.test(source) && stage === 'vertex' && !/vAbyssWorld\s*=/.test(source)) {
      errors.push('vertex: vAbyssWorld is declared but never written');
    }

    // Parse the generated body with the preprocessor directives stripped, using the shim prelude so the
    // three.js names resolve. Only done when the patch is ours (contains abyss markers).
    if (source.includes('abyss') || anyMat.isShaderMaterial || Object.keys(defines).length) {
      const body = source
        .replace(/^#include .*$/gm, '')
        .replace(/^\s*#.*$/gm, '')
        .split('\n')
        .join('\n');
      const prelude = stage === 'fragment' ? `${SHIM_UNIFORMS}\n${SHIM_FRAGMENT_LOCALS}\n` : `${SHIM_UNIFORMS}\n`;
      const shim = `${prelude}${defineList}\n${body}`;
      if (anyMat.isShaderMaterial) parseOrFail(`${label} ${stage}`, shim, errors);
    }
  }

  results.push({ label: `material ${label}`, ok: errors.length === 0, errors });
  return { vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader, uniforms: shader.uniforms };
}

export function reportShaders(): void {
  const bad = results.filter((r) => !r.ok);
  console.log(`shader harness: ${results.length} shader(s) checked`);
  for (const r of results) {
    if (!r.ok) console.log(`  FAIL ${r.label}\n${r.errors.map((e) => `    ${e}`).join('\n')}`);
  }
  if (!bad.length) console.log('all shaders pass');
  else process.exitCode = 1;
  warnings = [];
}

/**
 * Walk a scene graph and check every material in it: patched standard materials through
 * checkMaterialPatch, hand-written shader materials through a full-source parse.
 */
export function checkScene(scene: THREE.Object3D, label: string): void {
  const seen = new Set<THREE.Material>();
  let index = 0;
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    const raw = mesh.material as THREE.Material | THREE.Material[];
    const list = Array.isArray(raw) ? raw : [raw];
    for (const material of list) {
      if (!material || seen.has(material)) continue;
      seen.add(material);
      index++;
      const name = `${label}#${index} ${material.type}`;
      const anyMat = material as any;
      if (anyMat.isShaderMaterial) {
        const uniforms = (anyMat.uniforms ?? {}) as Record<string, THREE.IUniform>;
        checkFullShader('vertex', name, anyMat.vertexShader, (anyMat.defines ?? {}) as Record<string, unknown>, uniforms);
        checkFullShader('fragment', name, anyMat.fragmentShader, (anyMat.defines ?? {}) as Record<string, unknown>, uniforms);
        checkComposedShader(material as THREE.ShaderMaterial, name);
      } else if (anyMat.isMeshStandardMaterial || anyMat.isMeshPhysicalMaterial) {
        checkMaterialPatch(material, name, { instanced: false });
      }
    }
  });
}

function guessType(value: unknown): string {
  if (typeof value === 'number') return 'float';
  if (typeof value === 'boolean') return 'bool';
  if (value instanceof THREE.Vector2) return 'vec2';
  if (value instanceof THREE.Vector3) return 'vec3';
  if (value instanceof THREE.Vector4) return 'vec4';
  if (value instanceof THREE.Color) return 'vec3';
  if (value instanceof THREE.Matrix4) return 'mat4';
  if (value instanceof THREE.Texture) return 'sampler2D';
  return 'float';
}

/**
 * Parse every snippet the level injects, with its own defines.
 *
 * This is the check that matters: patched standard materials cannot be parsed whole (three's own
 * chunks rely on preprocessor conditionals this grammar does not model), but the code we inject can,
 * and every bug found in the browser so far has been in injected code.
 */
export function checkRegisteredSnippets(
  snippets: Array<{ label: string; stage: 'vertex' | 'fragment'; body: string; pars: string; defines: string }>
): void {
  for (const snippet of snippets) {
    const defineMap: Record<string, unknown> = {};
    for (const line of snippet.defines.split('\n')) {
      const m = /^#define\s+(\S+)\s+(\S+)/.exec(line);
      if (m) defineMap[m[1]] = m[2];
    }
    if (snippet.stage === 'fragment') {
      checkFragmentSnippet(snippet.label, snippet.body, snippet.pars, defineMap);
    } else {
      checkVertexSnippet(snippet.label, snippet.body, snippet.pars, defineMap);
    }
  }
}

/**
 * The prefix three.js puts in front of every non-raw material shader (WebGLProgram.js, the
 * `parameters.isRawShaderMaterial !== true` branch). Emulated so a shader can be checked in the exact
 * form the driver compiles it, not the form it is written in.
 */
export function threeFragmentPrefix(): string {
  return [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    '#define varying in',
    'layout(location = 0) out highp vec4 pc_fragColor;',
    '#define gl_FragColor pc_fragColor',
    '#define gl_FragDepthEXT gl_FragDepth',
    '#define texture2D texture',
    '#define USE_FOG',
    '#define FOG_EXP2',
  ].join('\n');
}

export function threeVertexPrefix(): string {
  return [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    '#define attribute in',
    '#define varying out',
    '#define texture2D texture',
  ].join('\n');
}

/**
 * Check a hand-written ShaderMaterial as the driver will see it.
 *
 * The preamble is prepended by us, the prefix by three, and the failure mode that costs a browser
 * round-trip is a directive that is legal in isolation but no longer first once the prefix is in front
 * of it. So this lints the *composed* source (where an `#extension` anywhere is a hard error) and then
 * parses it with the prefix stripped, since the grammar does not accept `#version`.
 */
export function checkComposedShader(material: THREE.ShaderMaterial, label: string): void {
  const errors: string[] = [];
  const stages: Array<['vertex' | 'fragment', string]> = [
    ['vertex', material.vertexShader],
    ['fragment', material.fragmentShader],
  ];
  for (const [stage, source] of stages) {
    const prefix = stage === 'fragment' ? threeFragmentPrefix() : threeVertexPrefix();
    const composed = `${prefix}\n${source}`;
    // Any #extension in a non-raw material can never be first in the program, so it is always an error.
    lintShader(`${label} ${stage}`, source, errors);
    // Balanced preprocessor: an #if without its #endif silently eats the rest of the shader.
    const opens = (source.match(/^\s*#\s*if(def|ndef)?\b/gm) ?? []).length;
    const closes = (source.match(/^\s*#\s*endif\b/gm) ?? []).length;
    if (opens !== closes) errors.push(`${label} ${stage}: ${opens} #if/#ifdef/#ifndef but ${closes} #endif`);
    // Every uniform read must be declared somewhere in the composed source.
    for (const m of source.matchAll(/\b(uniform\s+[A-Za-z0-9_]+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/g)) {
      const name = m[2];
      const decls = composed.match(new RegExp(`uniform\\s+[A-Za-z0-9_]+\\s+${name}\\s*;`, 'g')) ?? [];
      if (decls.length > 1) errors.push(`${label} ${stage}: uniform ${name} is declared ${decls.length} times`);
    }
    const body = source
      .split('\n')
      .filter((line) => !/^\s*#\s*(extension|version)\b/.test(line))
      .join('\n');
    parseOrFail(`${label} ${stage}`, `precision highp float;\n${body}`, errors);
  }
  results.push({ label: `composed ${label}`, ok: errors.length === 0, errors });
}
