// ============================================================
// Lobby — clean ground floor interior: polished floor, ceiling
// with light strips, reception desk, lift doors, runner.
// Visible through the storefront glazing.
// ============================================================
import { B, C } from '../core/geo.js';
import { T } from '../core/palette.js';
import { SLAB } from './structure.js';

export function buildLobby(spec, L) {
  const { w, d, ySlab, groundH, core, style } = spec;
  const y0 = ySlab[0];
  const ceil = y0 + groundH - 0.55;
  const b = T.lobby;

  // polished floor
  L.add('lobbyFloor', B(w - 0.5, 0.05, d - 0.5, { y: y0 + 0.03 }, b, 0));
  // dark runner from entrance to reception
  const dir = spec.dir;
  const rw = 1.6;
  if (dir.z !== 0) {
    const z0 = dir.z > 0 ? d / 2 - 0.4 : -d / 2 + 0.4;
    const len = Math.abs(z0 - core.z) + 1;
    L.add('lobbyFit', B(rw, 0.03, len, { y: y0 + 0.07, z: (z0 + core.z) / 2 }, b + 0.1, 0));
  } else {
    const x0 = dir.x > 0 ? w / 2 - 0.4 : -w / 2 + 0.4;
    const len = Math.abs(x0 - core.x) + 1;
    L.add('lobbyFit', B(len, 0.03, rw, { x: (x0 + core.x) / 2, y: y0 + 0.07 }, b + 0.1, 0));
  }

  // ceiling + cove light strips
  L.add('lobbyFit', B(w - 0.8, 0.28, d - 0.8, { y: ceil + 0.14 }, b + 0.15, 0));
  for (const zz of [-d * 0.22, d * 0.22]) {
    L.add('emissive', B(w - 3.2, 0.06, 0.28, { y: ceil - 0.02, z: zz }, b + 0.3, 0));
  }
  // reception desk (L-shaped) against the core
  const dz = core.z + core.d / 2 + 1.6;
  L.add('lobbyFit', B(3.4, 1.02, 0.75, { x: core.x - 1.2, y: y0 + 0.55, z: dz }, b + 0.2, 0));
  L.add('lobbyFit', B(0.75, 1.02, 1.9, { x: core.x - 2.55, y: y0 + 0.55, z: dz + 1.2 }, b + 0.2, 0));
  L.add('lobbyFloor', B(3.7, 0.07, 0.95, { x: core.x - 1.2, y: y0 + 1.08, z: dz }, b + 0.25, 0));
  L.add('lobbyFloor', B(0.95, 0.07, 2.1, { x: core.x - 2.55, y: y0 + 1.08, z: dz + 1.2 }, b + 0.25, 0));
  // back wall / brand panel behind desk
  L.add('lobbyFit', B(4.6, 2.6, 0.14, { x: core.x - 1.2, y: y0 + 1.5, z: core.z + core.d / 2 + 0.05 }, b + 0.18, 0));
  L.add('emissive', B(2.6, 0.1, 0.05, { x: core.x - 1.2, y: y0 + 2.1, z: core.z + core.d / 2 + 0.14 }, b + 0.35, 0));

  // lift doors on the core face toward the lobby
  const liftZ = core.z + core.d / 2;
  for (let i = -1; i <= 1; i += 2) {
    L.add('metal', B(1.0, 2.3, 0.09, { x: core.x + i * 0.55, y: y0 + 1.2, z: liftZ + 0.02 }, b + 0.12, 0));
  }
  L.add('metal', B(2.4, 0.16, 0.12, { x: core.x, y: y0 + 2.42, z: liftZ + 0.02 }, b + 0.12, 0));
  L.add('emissive', B(0.34, 0.16, 0.06, { x: core.x, y: y0 + 2.62, z: liftZ + 0.04 }, b + 0.4, 0));

  // exposed sprinkler main near ceiling (essentials on show in the lobby)
  L.add('pipeRed', C(0.045, w - 2.4, { x: 0, y: ceil - 0.45, z: d * 0.34, rz: Math.PI / 2 }, b + 0.4, 0));

  void style; void SLAB;
}
