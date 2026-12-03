// ============ frame.js — packs the per-frame uniform struct (76 floats) ============
// Frame layout (must match FRAME_GLSL in sky.js, @group(0) @binding(0)):
//   [0..15]  viewProj mat4
//   [16..31] invViewProj mat4
//   [32..35] camPos.xyz, time
//   [36..39] camRight.xyz, heat
//   [40..43] camUp.xyz, gforce
//   [44..47] camFwd.xyz, shake
//   [48..51] atmo, fogDensity, plasma, gravity*gravMul
//   [52..55] earthDist, earthR, sunI, integrity01
//   [56..59] earthPos.xyz, earthSpin
//   [60..63] sunDir.xyz, 0
//   [64..67] shipQuat xyzw  (world = rot(shipQuat, local))
//   [68..71] shipVelDir.xyz, phase
//   [72..75] alarm, cycleT01, redAlert, 0
import { m4Mul, m4Invert } from './math.js';
import { FRAME_FLOATS } from './renderer.js';
import { CYCLE_T } from './sim.js';

export function makeFramePacker(sim) {
  const frameArr = new Float32Array(FRAME_FLOATS);
  const viewProj = new Float32Array(16);
  const invVP = new Float32Array(16);

  function pack(cam) {
    m4Mul(viewProj, cam.proj, cam.view);
    m4Invert(invVP, viewProj);
    frameArr.set(viewProj, 0);
    frameArr.set(invVP, 16);
    frameArr[32] = cam.pos[0]; frameArr[33] = cam.pos[1]; frameArr[34] = cam.pos[2]; frameArr[35] = sim.time;
    frameArr[36] = cam.right[0]; frameArr[37] = cam.right[1]; frameArr[38] = cam.right[2]; frameArr[39] = sim.heat;
    frameArr[40] = cam.up[0]; frameArr[41] = cam.up[1]; frameArr[42] = cam.up[2]; frameArr[43] = sim.gDisplay;
    frameArr[44] = cam.fwd[0]; frameArr[45] = cam.fwd[1]; frameArr[46] = cam.fwd[2]; frameArr[47] = sim.shakeBase + sim.shake;
    frameArr[48] = sim.atmo; frameArr[49] = sim.fogDensity; frameArr[50] = sim.plasma; frameArr[51] = sim.gravity * sim.gravMul;
    frameArr[52] = sim.earthDist; frameArr[53] = sim.earthR; frameArr[54] = 1; frameArr[55] = sim.integrity / 100;
    frameArr[56] = sim.earthPos[0]; frameArr[57] = sim.earthPos[1]; frameArr[58] = sim.earthPos[2]; frameArr[59] = sim.earthSpin;
    frameArr[60] = sim.sunDir[0]; frameArr[61] = sim.sunDir[1]; frameArr[62] = sim.sunDir[2]; frameArr[63] = 0;
    frameArr[64] = sim.shipQ[0]; frameArr[65] = sim.shipQ[1]; frameArr[66] = sim.shipQ[2]; frameArr[67] = sim.shipQ[3];
    frameArr[68] = sim.shipVelDir[0]; frameArr[69] = sim.shipVelDir[1]; frameArr[70] = sim.shipVelDir[2]; frameArr[71] = sim.phase;
    frameArr[72] = sim.alarm; frameArr[73] = sim.cycleT / CYCLE_T; frameArr[74] = sim.redAlert; frameArr[75] = 0;
    return frameArr;
  }
  return { frameArr, pack };
}