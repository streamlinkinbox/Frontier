import * as THREE from 'three';

/** Shared shader clock / caustics control. One uniform object feeds every material. */
export const shared = {
  uTime: { value: 0 },
  uCaustics: { value: 0 },
  uCausticColor: { value: new THREE.Color(0x9fe8ff) },
  uUnderwater: { value: 0 },
};

export const PALETTE = {
  wood: 0x6f4b32,
  woodSun: 0x8a6547,
  woodBleached: 0x9c8d77,
  woodDark: 0x402c1f,
  woodTar: 0x2b2622,
  iron: 0x35393c,
  ironLight: 0x565b5e,
  rust: 0x7d4023,
  rustDeep: 0x4a2515,
  rustBright: 0xa25a2c,
  steel: 0x717779,
  steelDark: 0x44494b,
  paintRed: 0x8d3a2c,
  paintGreen: 0x3f5a4a,
  paintCream: 0xa89877,
  brass: 0xa5822f,
  copper: 0x6e4a30,
  rope: 0x9c8b68,
  canvas: 0xa3957a,
  sand: 0xd9b98a,
  sandShade: 0xb99368,
  rock: 0x8b7c68,
  seabed: 0x6b7364,
  seabedDark: 0x4b5347,
  algae: 0x5b6f4a,
  coral: 0x8c6f5b,
  glass: 0x1b2a2e,
  concrete: 0x8b8880,
  containerOrange: 0x9c4a2b,
  containerBlue: 0x2f4a63,
  containerGreen: 0x3d5b47,
};

export const C = Object.fromEntries(
  Object.entries(PALETTE).map(([k, v]) => [k, new THREE.Color(v)])
);

function causticChunk() {
  return /* glsl */ `
    varying vec3 vWPos;
    varying vec3 vWNormal;
    uniform float uTime;
    uniform float uCaustics;
    uniform vec3 uCausticColor;
    float causticPattern(vec2 p, float t) {
      vec2 q = p;
      float a = sin(q.x * 1.7 + t * 0.85 + sin(q.y * 1.31 - t * 0.62) * 1.4);
      float b = sin(q.y * 1.93 - t * 0.71 + sin(q.x * 1.11 + t * 0.47) * 1.2);
      float c = sin((q.x + q.y) * 1.41 + t * 0.77);
      float d = sin((q.x - q.y) * 1.13 - t * 0.51);
      float web = 1.0 - abs(a * b) * 0.9;
      web = pow(max(web, 0.0), 7.0);
      float web2 = 1.0 - abs(c * d) * 0.95;
      web2 = pow(max(web2, 0.0), 9.0);
      return web + web2 * 0.55;
    }
  `;
}

export function injectCaustics(material, strength = 1.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uCaustics = shared.uCaustics;
    shader.uniforms.uCausticColor = shared.uCausticColor;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWPos;
         varying vec3 vWNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${causticChunk()}`)
      .replace(
        '#include <tonemapping_fragment>',
        `if (uCaustics > 0.001) {
           float depthFade = clamp((-vWPos.y + 2.0) * 0.06, 0.0, 1.0);
           float up = smoothstep(-0.55, 0.85, vWNormal.y);
           float c = causticPattern(vWPos.xz * 0.34 + vWPos.y * 0.05, uTime * 0.55);
           gl_FragColor.rgb += uCausticColor * c * (0.35 + up * 0.65) * uCaustics * ${strength.toFixed(
             2
           )} * (0.35 + depthFade);
         }
         #include <tonemapping_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'caustic' + strength;
  return material;
}

export function flatMat(opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: opts.flatShading !== false,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0.0,
    side: opts.side ?? THREE.FrontSide,
    color: 0xffffff,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite !== false,
    envMapIntensity: opts.envMapIntensity ?? 0.6,
  });
  if (opts.vertexColors === false) m.vertexColors = false;
  injectCaustics(m, opts.causticStrength ?? 1);
  return m;
}

/** Material library: every surface is a flat, texture-free PBR material. */
export function createMaterials() {
  return {
    wood: flatMat({ roughness: 0.92, side: THREE.DoubleSide }),
    woodIn: flatMat({ roughness: 0.95, side: THREE.DoubleSide }),
    iron: flatMat({ roughness: 0.62, metalness: 0.55 }),
    steel: flatMat({ roughness: 0.55, metalness: 0.7, side: THREE.DoubleSide }),
    paint: flatMat({ roughness: 0.66, metalness: 0.28, side: THREE.DoubleSide }),
    rope: flatMat({ roughness: 1.0, side: THREE.DoubleSide }),
    canvas: flatMat({ roughness: 1.0, side: THREE.DoubleSide }),
    sand: flatMat({ roughness: 1.0, side: THREE.DoubleSide, causticStrength: 0.6 }),
    rock: flatMat({ roughness: 0.95, causticStrength: 0.7 }),
    glass: flatMat({
      roughness: 0.22,
      metalness: 0.35,
      emissive: 0x14282c,
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide,
      causticStrength: 0.4,
    }),
    detail: flatMat({ roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide }),
  };
}
