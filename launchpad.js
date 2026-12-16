import { yard } from "./pad-yard.js";
import { services } from "./pad-services.js";
import * as T from "three";
import { Sky } from "three/addons/objects/Sky.js";
// LC-39 fixed service structure: twelve landings, two bays per tower width.
export function launchpad(scene, sun) {
  const sky = new Sky();
  sky.scale.setScalar(30000);
  scene.add(sky);
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    "vec4( texColor, 1.0 )",
    "vec4(mix(vec3(.68,.74,.82),texColor/(texColor+vec3(1.65)),smoothstep(.0,.19,direction.y)),1.0)",
  );
  const u = sky.material.uniforms;
  u.dusk = { value: 0 };
  sky.material.fragmentShader =
    "uniform float dusk;\n" +
    sky.material.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      `gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*.09+mix(vec3(.14,.058,.039),vec3(.009,.018,.064),smoothstep(0.,.23,direction.y)),dusk);
#include <tonemapping_fragment>`,
    );
  u.sunPosition.value.copy(sun.position).normalize();
  u.turbidity.value = 5;
  u.rayleigh.value = 1.65;
  u.cloudCoverage.value = 0.45;
  u.cloudScale.value = 0.00066;
  u.cloudDensity.value = 0.74;
  scene.fog = new T.FogExp2(0xd7e0ea, 0.000109);
  const pad = new T.Group();
  scene.add(pad);
  const steel = 0x58616a,
    light = 0x979e9f,
    dark = 0x303941,
    rail = 0xe69b32,
    white = 0xe4e3dc;
  const cube = new T.BoxGeometry(),
    pipe = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    batches = new Map([
      [cube, []],
      [pipe, []],
    ]);
  const Y = new T.Vector3(0, 1, 0),
    obj = new T.Object3D();
  function put(g, x, y, z, w, h, d, c, dir) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.quaternion.identity();
    if (dir) obj.quaternion.setFromUnitVectors(Y, dir);
    obj.updateMatrix();
    batches.get(g).push([obj.matrix.clone(), new T.Color(c)]);
  }
  const box = (...a) => put(cube, ...a);
  function beam(x, y, z, X, H, Z, r, c = steel, g = cube) {
    const v = new T.Vector3(X - x, H - y, Z - z);
    put(
      g,
      (x + X) / 2,
      (y + H) / 2,
      (z + Z) / 2,
      r,
      v.length(),
      r,
      c,
      v.normalize(),
    );
  }
  function fence(x, z, X, Z, y) {
    const n = Math.ceil(Math.hypot(X - x, Z - z) / 15);
    for (let j = 0; j <= n; j++)
      box(
        x + ((X - x) * j) / n,
        y + 5,
        z + ((Z - z) * j) / n,
        0.58,
        10,
        0.58,
        rail,
      );
    for (const h of [5, 10]) beam(x, y + h, z, X, y + h, Z, 0.54, rail, pipe);
  }
  // Platform with open exhaust wells and exposed perimeter girders.
  for (const [x, w, z, d] of [
    [-166, 68, 40, 300],
    [166, 68, 40, 300],
    [0, 264, -74, 72],
    [0, 264, 155, 70],
    [0, 52, 0, 76],
    [0, 264, 42, 8],
  ])
    box(x, -303, z, w, 42, d, steel);
  for (const s of [-1, 1]) {
    box(s * 96, -246, 0, 25, 72, 48, dark);
    box(s * 90, -210, 0, 37, 3, 48, light);
    for (const y of [-283, -321]) box(0, y, 191, 402, 4, 4, dark);
    if (s < 0) fence(-200, -110, 200, -110, -281);
    fence(s * 200, -110, s * 200, 190, -281);
    for (let j = -2; j <= 2; j++)
      box(158 * s, -350, j * 62 + 40, 26, 58, 25, dark);
  }
  for (let i = 0; i < 24; i++) {
    const x = -200 + (400 * i) / 24;
    box(x, -303, 192, 2, 40, 3, light);
    beam(x, -320, 192, x + 16.66, -284, 192, 1.5, dark);
  }
  box(0, -390, -148, 1300, 24, 674, 0x85827e);
  for (const s of [-1, 1]) box(s * 422, -390, 337, 456, 24, 296, 0x85827e);
  const asphalt = 0x44484b;
  const grass = new T.MeshStandardMaterial({ color: 0x717b52, roughness: 1 });
  grass.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 field;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n field=position.xy;",
      );
    shader.fragmentShader =
      `varying vec2 field;
 float seed(vec2 p){return fract(sin(dot(p,vec2(41.21,72.91)))*13455.72);}
 float patchNoise(vec2 p){vec2 v=smoothstep(0.,1.,fract(p));p=floor(p);return mix(mix(seed(p),seed(p+vec2(1,0)),v.x),mix(seed(p+vec2(0,1)),seed(p+1.),v.x),v.y);}
 ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 diffuseColor.rgb*=.29+.6*patchNoise(field*.0017)+.32*patchNoise(field*.013)+.24*patchNoise(field*.07)+.16*patchNoise(field*.31);`,
      );
  };
  const field = new T.Mesh(new T.PlaneGeometry(60000, 60000), grass);
  field.rotation.x = -Math.PI / 2;
  field.position.y = -401;
  field.receiveShadow = true;
  pad.add(field);
  for (const s of [-1, 1]) {
    box(s * 708, -401, 240, 56, 6, 1970, asphalt);
    box(s * 463, -401, 1197, 490, 6, 56, asphalt);
    box(s * 930, -400, -190, 490, 6, 52, asphalt);
    box(s * 500, -401, 520, 422, 6, 54, asphalt);
    for (let i = 0; i < 26; i++)
      box(s * 708, -397, -701 + i * 75, 1.7, 1, 32, white);
  }
  box(0, -401, -743, 1472, 6, 56, asphalt);
  const x = -258,
    z = 35;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(x + a * 60, -8, z + b * 60, 7, 740, 7, steel);
  box(x - 21, -5, z - 14, 32, 720, 32, dark);
  for (let i = 0; i < 9; i++)
    beam(
      x - 67,
      -378,
      z - 55 + i * 9,
      x - 67,
      350,
      z - 55 + i * 9,
      i % 3 ? 3 : 6,
      i % 2 ? steel : light,
      pipe,
    );
  for (let i = 0; i < 12; i++) {
    const y = -302 + 60 * i;
    box(x, y, z, 133, 3, 133, steel);
    for (let j = -6; j <= 6; j++) box(x + j * 10, y - 3, z, 1.5, 5, 132, dark);
    for (const s of [-1, 1]) {
      fence(x - 65, z + s * 65, x + 65, z + s * 65, y + 1);
      fence(x + s * 65, z - 65, x + s * 65, z + 65, y + 1);
      box(x, y - 3, z + s * 62, 132, 6, 3, light);
      box(x + s * 62, y - 3, z, 3, 6, 132, light);
      for (const a of [-1, 1]) {
        beam(x + a * 60, y - 60, z + s * 60, x, y - 4, z + s * 60, 3);
        beam(x + s * 60, y - 60, z + a * 60, x + s * 60, y - 4, z, 3);
      }
    }
    // Alternating stair flights, rails and landings.
    const sign = i % 2 ? 1 : -1;
    for (let j = 0; j < 24; j++)
      box(
        x + sign * (j * 3.6 - 42),
        y - 60 + j * 2.5,
        z + 39,
        4,
        1.1,
        16,
        light,
      );
    for (const a of [-1, 1])
      for (const h of [-2, 8])
        beam(
          x - sign * 44,
          y - 60 + h,
          z + 39 + a * 8,
          x + sign * 44,
          y + h,
          z + 39 + a * 8,
          h < 0 ? 2 : 0.8,
          rail,
        );
  }
  function arm(y, Z, end, width) {
    const start = -201,
      n = Math.ceil((end - start) / 22),
      step = (end - start) / n;
    box((end + start) / 2, y, Z, end - start, 3, width, dark);
    for (const s of [-1, 1]) {
      const q = Z + (s * width) / 2;
      fence(start, q, end, q, y);
      for (const h of [-15, 0])
        box((end + start) / 2, y + h, q, end - start, 2.6, 2.5, light);
      for (let j = 0; j < n; j++) {
        const p = start + j * step;
        beam(p, y - 15, q, p + step, y, q, 1.9);
        box(p, y - 7, q, 2, 15, 2, steel);
      }
      beam(start, y - 52, q, start + step * 3, y - 15, q, 3.3);
      for (const h of [-5, -9])
        beam(
          start,
          y + h,
          q + s * 1.8,
          end,
          y + h,
          q + s * 1.8,
          1.6,
          light,
          pipe,
        );
    }
  }
  arm(58, 78, -48, 23);
  box(-44, 68, 78, 31, 21, 26, white);
  box(-44, 79, 78, 34, 2, 29, light);
  box(-30, 67, 78, 4, 16, 19, dark);
  arm(-2, 44, -101, 57);
  arm(-122, 15, -115, 32);
  arm(178, 0, -52, 20);
  box(x, 371, z, 48, 24, 43, dark);
  box(x, 388, z, 282, 8, 19, steel);
  box(x - 110, 377, z, 41, 22, 24, light);
  for (const a of [-1, 1]) beam(x, 426, z, x + a * 128, 392, z, 1.4);
  beam(x, 388, z, x, 627, z, 5, white, pipe);
  // Retracted rotating service structure and payload changeout enclosure.
  for (const X of [-564, -386])
    for (const Z of [-151, -9]) box(X, -104, Z, 10, 548, 10, steel);
  for (let i = 0; i < 10; i++) {
    const y = -324 + i * 54;
    box(-475, y, -80, 202, 6, 159, steel);
    fence(-574, 0, -374, 0, y + 3);
    for (const Z of [-150, -10])
      for (const X of [-565, -475]) {
        beam(X, y - 54, Z, X + 90, y, Z, 4, light);
        beam(X, y, Z, X + 90, y - 54, Z, 4, steel);
      }
    if (i > 2) {
      box(-484, y - 27, -86, 137, 50, 110, 0xbab9af);
      for (let j = 0; j < 17; j++)
        box(-548 + j * 8, y - 27, -30, 2, 49, 3, light);
    }
    if (i % 2 === 0) {
      box(-338, y, -29, 106, 4, 28, dark);
      fence(-390, -15, -286, -15, y + 2);
      beam(-386, y - 45, -22, -306, y, -22, 4);
    }
  }
  for (let i = 0; i < 6; i++)
    beam(
      -399 + i * 5,
      -374,
      4,
      -399 + i * 5,
      171,
      4,
      3,
      i === 1 ? 0x963f28 : light,
      pipe,
    );
  // Elevated water reservoir with a ring gallery and riser.
  const drum = (X, y, Z, r, h, c) => put(pipe, X, y, Z, r * 2, h, r * 2, c);
  const round = new T.SphereGeometry(0.5, 36, 22);
  batches.set(round, []);
  const tankX = 461,
    tankZ = -313;
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      b = a + Math.PI / 5,
      X = tankX + 55 * Math.cos(a),
      Z = tankZ + 55 * Math.sin(a);
    drum(X, -191, Z, 3, 374, white);
    for (let y = -378; y < -15; y += 93) {
      beam(
        X,
        y,
        Z,
        tankX + 55 * Math.cos(b),
        y + 93,
        tankZ + 55 * Math.sin(b),
        1.7,
        light,
      );
      beam(
        X,
        y,
        Z,
        tankX + 55 * Math.cos(b),
        y,
        tankZ + 55 * Math.sin(b),
        2,
        white,
      );
    }
  }
  drum(tankX, -188, tankZ, 12, 380, white);
  put(round, tankX, 31, tankZ, 161, 121, 161, white);
  drum(tankX, 35, tankZ, 81, 41, white);
  drum(tankX, 16, tankZ, 85, 3, light);
  drum(tankX, 95, tankZ, 9, 9, dark);
  for (let i = 0; i < 5; i++) {
    const X = 280 + i * 13;
    beam(X, -370, 130, X, -370, -313, 9, i === 1 ? 0xaa4426 : light, pipe);
    beam(X, -370, -313, 461, -370, -313, 8, white, pipe);
    beam(X, -370, 130, 182, -306, 130, 7, light, pipe);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const X = s * (780 + j * 166),
        Z = -330;
      box(X, -397, Z, 160, 9, 195, light);
      put(round, X, -310, Z, 140, 140, 140, white);
      drum(X, -239, Z, 12, 5, steel);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          drum(X + a * 38, -365, Z + b * 38, 3, 60, steel);
    }
    for (let j = 0; j < 4; j++) {
      const X = s * (360 + j * 74);
      box(X, -353, 332, 70, 50, 114, 0xaaa99d);
      box(X, -326, 332, 73, 5, 117, light);
      box(X, -361, 390, 42, 33, 2, dark);
      for (let k = 0; k < 8; k++) box(X, -375 + 4 * k, 392, 41, 2, 2, steel);
      box(X, -319, 330, 25, 10, 24, steel);
    }
  }
  // Runway and rising transfer apron share a continuous top plane at each join.
  box(0, -409, 3465, 386, 18, 5430, asphalt);
  for (let i = 0; i < 42; i++) box(0, -399.6, 879 + i * 126, 5, 0.6, 65, white);
  for (const s of [-1, 1]) {
    box(s * 180, -399.5, 3465, 4, 0.8, 5430, white);
    box(s * 213, -402, 3465, 40, 6, 5430, 0x898376);
    for (let i = 0; i < 6; i++)
      box(s * (27 + i * 25), -399.4, 834, 15, 1, 106, white);
    for (let i = 0; i < 53; i++) {
      box(s * 194, -397, 762 + i * 102, 4, 7, 4, rail);
      box(s * 194, -392, 762 + i * 102, 5, 4, 5, 0x98c4eb);
    }
    for (let j = 0; j < 5; j++)
      box(s * 91, -399.4, 1140 + j * 610, 24, 1, 110, white);
  }
  function rampStrip(X, w, h, c) {
    const dir = new T.Vector3(0, -118, 560);
    put(
      cube,
      X,
      -341 + h,
      470,
      w,
      dir.length(),
      h < 0 ? 16 : 1,
      c,
      dir.normalize(),
    );
  }
  rampStrip(0, 386, -8, 0x686968);
  for (const X of [-182, -4, 4, 182])
    rampStrip(X, 3, 1, X === 4 || X === -4 ? rail : white);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 28; j++)
      box(s * 187, -338 - j * 2.1, 200 + j * 20, 8, 121 - j * 4.2, 20, steel);
    beam(s * 187, -270, 190, s * 187, -388, 750, 2, rail);
  }
  const kit = { box, beam, pipe, fence, drum, put, round };
  yard({ ...kit, ...services(kit), pad, batches });
  pad.userData.setDusk = (on) => {
    pad.userData.switchLamps(on);
    u.sunPosition.value.copy(sun.position).normalize();
    scene.fog.color.setHex(on ? 0x514f68 : 0xd7e0ea);
    u.dusk.value = on ? 1 : 0;
  };
  for (const [g, batch] of batches) {
    const mesh = new T.InstancedMesh(g, metalwork(), batch.length);
    batch.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    pad.add(mesh);
  }
  return pad;
}
// World-space mill finish: maintain the same grain scale on tiny clamps and large sheets.
function metalwork() {
  const m = new T.MeshStandardMaterial({ roughness: 0.69, metalness: 0.19 });
  m.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec3 steelP;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n steelP=(instanceMatrix*vec4(position,1.)).xyz;",
      );
    u.fragmentShader =
      `varying vec3 steelP;
 float grit(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float wear(vec2 p){vec2 f=smoothstep(0.,1.,fract(p));vec2 b=floor(p);return mix(mix(grit(b),grit(b+vec2(1,0)),f.x),mix(grit(b+vec2(0,1)),grit(b+1.),f.x),f.y);}
 ` +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 uvw=vec2(steelP.x+steelP.z,steelP.y+.03*steelP.z);
 float stains=wear(uvw*vec2(.41,.045));float patina=wear(uvw*.095);
 diffuseColor.rgb*=.55+.29*patina+.26*stains+.21*grit(floor(steelP.xz*2.+steelP.y*2.));
 diffuseColor.rgb*=mix(vec3(.72,.5,.34),vec3(1.),smoothstep(.04,.38,stains+.24*patina));`,
      );
  };
  return m;
}
