import * as THREE from 'three';

// Flat, texture-free materials: solid colors + flat shading.
// Exactly what game engines love as a base for their own PBR passes.

export function flatMat(color, opts = {}) {
  const {
    roughness = 0.85,
    metalness = 0.05,
    flatShading = true,
    ...rest
  } = opts;
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading,
    ...rest,
  });
}

export const PAL = {
  // woods / old ship
  wood: 0x9c6b3f,
  woodDark: 0x6b4426,
  woodLight: 0xb98a5b,
  woodWet: 0x4e3520,
  hullRed: 0x7e3226,
  hullRedDark: 0x58221a,
  sail: 0xd6c8ab,
  sailDark: 0xb0a184,
  rope: 0x6e5638,

  // metals / modern ship
  metal: 0x707780,
  metalLight: 0x9aa1aa,
  metalDark: 0x454b53,
  rust: 0x8a4b2a,
  rustDark: 0x5c2f19,
  steelBlue: 0x3c4c5e,
  window: 0x18222c,
  white: 0xe6e2da,
  black: 0x22252a,
  orange: 0xd4703a,

  // containers
  contRed: 0xa54436,
  contBlue: 0x36597a,
  contGreen: 0x4c6b4c,
  contOrange: 0xb57436,
  contGrey: 0x6c7278,

  // environment
  sand: 0xd8b183,
  sandLight: 0xe7c99b,
  sandDark: 0xb28a5e,
  rock: 0x8d7c6b,
  rockDark: 0x635546,
  seabed: 0x7d8b93,
  seabedDark: 0x59666e,
  coralRed: 0xc2675a,
  coralOrange: 0xd08a5c,
  coralPurple: 0x8f6aa8,
  coralCream: 0xd8c4a2,
  seaweed: 0x3e6b52,
  seaweedDark: 0x2b4a3a,
  fish: 0x9db8c4,
  fishDark: 0x5c7c8c,
  water: 0x2f7fae,
  shaft: 0x9fd8ff,
};

export function setShadow(root, cast = true, receive = true) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return root;
}

export function setFlatShading(root, flat) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && 'flatShading' in obj.material) {
      obj.material.flatShading = flat;
      obj.material.needsUpdate = true;
    }
  });
}

export function setWireframe(root, wire) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        m.wireframe = wire;
      });
    }
  });
}
