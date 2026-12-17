import * as THREE from "three";

// Shared materials. Cloned per-building only where damage needs per-instance
// variation (facade/concrete), otherwise shared for performance.
export const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.9, metalness: 0.02 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.95 }),
  foundation: new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 1 }),
  rebar: new THREE.MeshStandardMaterial({ color: 0x7a4a2b, roughness: 0.55, metalness: 0.75 }),
  rebarBright: new THREE.MeshStandardMaterial({ color: 0x9c5a30, roughness: 0.4, metalness: 0.8 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45, envMapIntensity: 1.4 }),
  glassDark: new THREE.MeshPhysicalMaterial({ color: 0x1e3a4c, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.85 }),
  mullion: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.7 }),
  panelWhite: new THREE.MeshStandardMaterial({ color: 0xe8e6e1, roughness: 0.6, metalness: 0.05 }),
  panelTerracotta: new THREE.MeshStandardMaterial({ color: 0xb4552d, roughness: 0.7 }),
  panelCharcoal: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.55, metalness: 0.2 }),
  pipePlumbing: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.6 }),
  pipeElectrical: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.5 }),
  pipeHVAC: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.55 }),
  duct: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.7 }),
  lobbyFloor: new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.25, metalness: 0.3 }),
  lobbyDesk: new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.4 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.9 }),
  partition: new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9 }),
  tank: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.6 }),
  rubble: new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 1 }),
  rubbleDark: new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 1 }),
  scorch: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.95 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 1 }),
  leaves: new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 1 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.6 }),
  ghost: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.10, depthWrite: false }),
};

export function cloneConcrete() {
  return MAT.concrete.clone();
}
export function cloneFacade() {
  return MAT.panelWhite.clone();
}
