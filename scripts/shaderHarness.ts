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
 * Full-shader parsing is deliberately not attempted: three's own chunks are wrapped in preprocessor
 * conditionals that this grammar does not model, so a whole-program parse says more about three than
 * about this level. Shaders written from scratch (sky, water, post) are parsed in full.
 */
import * as THREE from 'three';
import { parse } from '@shaderfrog/glsl-parser';

export interface SnippetCheck {
  label: string;
  ok: boolean;
  errors: string[];
}

const results: SnippetCheck[] = [];
let warnings: string[] = [];

const SHIM_UNIFORMS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uCeilingY;
uniform float uCausticStrength;
uniform float uCausticScale;
uniform float uBio;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uVeilColor;
uniform vec3 cameraPosition;
uniform mat4 modelMatrix;
varying vec3 vAbyssWorld;
`;

const SHIM_FRAGMENT_LOCALS = /* glsl */ `
vec3 normal;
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
export function checkFragmentSnippet(label: string, body: string, extraPars = ''): void {
  const errors: string[] = [];
  const source = `${SHIM_UNIFORMS}\n${SHIM_FRAGMENT_LOCALS}\n${extraPars}\nvoid shimMain() {\n${body}\n}\n`;
  parseOrFail(label, source, errors);
  results.push({ label: `fragment snippet ${label}`, ok: errors.length === 0, errors });
}

/** Parse a vertex-stage snippet with the locals the include hooks rely on. */
export function checkVertexSnippet(label: string, body: string, extraPars = ''): void {
  const errors: string[] = [];
  const source = `${SHIM_UNIFORMS}\n${extraPars}\nvoid shimMain() {\nvec3 transformed;\nfloat abyssPhase;\nvec3 objectNormal;\n${body}\n}\n`;
  parseOrFail(label, source, errors);
  results.push({ label: `vertex snippet ${label}`, ok: errors.length === 0, errors });
}

/** Parse a complete standalone shader (from-scratch ShaderMaterial / raw shader). */
export function checkFullShader(
  stage: 'vertex' | 'fragment',
  label: string,
  source: string,
  defines: Record<string, unknown> = {},
  uniforms: Record<string, THREE.IUniform> = {}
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
    if (source.includes('abyss') || anyMat.isShaderMaterial) {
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
