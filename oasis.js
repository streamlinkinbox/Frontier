import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
const { sin, cos, PI } = Math,
  V = (...a) => new T.Vector3(...a);
// Mesh strips for recurved, pinnate date palm fronds and grass blades.
function foliage(r, grass) {
  const points = [],
    colors = [],
    idx = [];
  function blade(origin, along, side, length, drop, width, col, segments) {
    let q = points.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        p = origin.clone().addScaledVector(along, length * t);
      p.y -= drop * t * t;
      const w = width * (1 - t * t);
      for (let k = -1; k <= 1; k++) {
        const a = p.clone().addScaledVector(side, k * w);
        if (!k) a.y += 0.25 * w;
        points.push(...a.toArray());
        colors.push(
          ...col
            .clone()
            .multiplyScalar((0.55 + 0.6 * t) * (k === 1 ? 0.8 : 1))
            .toArray(),
        );
      }
      if (i)
        for (let j = q; j < q + 2; j++)
          idx.push(j - 3, j - 2, j, j - 2, j + 1, j);
      q += 3;
    }
  }
  for (let i = 0; i < (grass ? 16 : 29); i++) {
    const a = i * 2.4 + r() * 0.24,
      rad = V(cos(a), 0, sin(a)),
      side = V(-sin(a), 0, cos(a)),
      rise = grass ? 0.96 : 1.33 - i * 0.052;
    const dir = rad
        .clone()
        .multiplyScalar(grass ? 0.16 + r() * 0.63 : 1)
        .setY(rise)
        .normalize(),
      length = grass ? 0.29 + r() * 0.67 : 2.84 + r() * 1.68,
      drop = grass ? 0.21 : 0.74 + i * 0.054;
    const base = V(0, grass ? 0 : -i * 0.022, 0),
      color = new T.Color().setHSL(
        grass ? 0.17 + r() * 0.09 : 0.2 + r() * 0.08,
        0.58,
        grass ? 0.34 : 0.23 + r() * 0.13,
      );
    blade(
      base,
      dir,
      side,
      length,
      drop,
      grass ? 0.033 : 0.048,
      color,
      grass ? 4 : 20,
    );
    if (grass) continue;
    for (let j = 0; j < 35; j++)
      for (const s of [-1, 1]) {
        const t = 0.125 + j * 0.024,
          root = base.clone().addScaledVector(dir, t * length);
        root.y -= drop * t * t;
        const l = (0.31 + 0.55 * sin(t * PI)) * (0.83 + r() * 0.34);
        blade(
          root,
          side
            .clone()
            .multiplyScalar(s)
            .addScaledVector(rad, 0.5)
            .setY(0.14 + rise * 0.25),
          rad,
          l,
          0.25 + r() * 0.36,
          0.072,
          color,
          4,
        );
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function oasis(scene, height, shore, r, time) {
  const pool = new Reflector(new T.PlaneGeometry(80, 56), {
    textureWidth: 512,
    textureHeight: 320,
    clipBias: 0.002,
  });
  pool.rotation.x = -PI / 2;
  pool.position.set(157, 3, 104);
  scene.add(pool);
  const m = pool.material;
  m.uniforms.time = time;
  m.vertexShader =
    "varying vec3 pond;\n" +
    m.vertexShader.replace(
      "void main() {",
      "void main(){pond=(modelMatrix*vec4(position,1.)).xyz;",
    );
  m.fragmentShader =
    "varying vec3 pond;uniform float time;\n" +
    m.fragmentShader
      .replace(
        "vec4 base = texture2DProj( tDiffuse, vUv );",
        `vec2 p=pond.xz;float f=pow(1.-abs(normalize(cameraPosition-pond).y),3.);vec2 wave=sin(p*vec2(4.,8.)+time+sin(p.yx*2.3))+sin(p.yx*15.-time*1.4)*.36;vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+wave*.0035);`,
      )
      .replace(
        "blendOverlay( base.rgb, color )",
        "mix(vec3(.012,.225,.196)+.013*wave.x,base.rgb,.26+.61*f)",
      );
  const trees = [];
  const o = new T.Object3D();
  for (let k = 0; k < 4; k++) {
    const grass = k === 3,
      mat = new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.81,
      });
    mat.onBeforeCompile = (s) => {
      s.uniforms.time = time;
      s.vertexShader =
        "uniform float time;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `vec3 transformed=position;float gust=sin(time*1.66+instanceMatrix[3].x*.28+position.z*.73);transformed.x+=gust*${grass ? "position.y*position.y*.33" : "length(position.xz)*.041"};`,
        );
    };
    const count = grass ? 6200 : 12,
      batch = new T.InstancedMesh(foliage(r, grass), mat, count);
    scene.add(batch);
    batch.castShadow = !grass;
    batch.receiveShadow = true;
    batch.count = 0;
    for (let i = 0; i < count * 12 && batch.count < count; i++) {
      const x = 157 + (r() - 0.5) * 111,
        z = 104 + (r() - 0.5) * 82,
        y = height(x, z),
        d = shore(x, z);
      if (
        y < 3.08 ||
        d > (grass ? 19 : 16) ||
        d < 0.65 ||
        Math.hypot(x - 194, z - 84) < 3
      )
        continue;
      if (!grass) {
        if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 4.4)) continue;
        const h = 6 + r() * 7,
          lean = (157 - x) * 0.062,
          leanZ = (104 - z) * 0.06;
        const trunk = new T.CylinderGeometry(0.21, 0.4, h, 14, 90),
          a = trunk.attributes.position;
        for (let j = 0; j < a.count; j++) {
          const t = a.getY(j) / h + 0.5,
            scale = 1 + 0.14 * sin(t * 190);
          a.setXYZ(
            j,
            a.getX(j) * scale + t * t * lean,
            a.getY(j),
            a.getZ(j) * scale + t * t * leanZ,
          );
        }
        trunk.computeVertexNormals();
        const stem = new T.Mesh(
          trunk,
          new T.MeshStandardMaterial({ color: 0x805036, flatShading: true }),
        );
        stem.position.set(x, y + h * 0.5 - 0.16, z);
        stem.castShadow = true;
        scene.add(stem);
        trees.push({ x, z, y, h, lean, leanZ });
        o.position.set(x + lean, y + h - 0.16, z + leanZ);
      } else o.position.set(x, y - 0.057, z);
      o.rotation.y = r() * PI * 2;
      o.scale.setScalar(grass ? 0.43 + r() * 0.81 : 0.78 + r() * 0.46);
      o.updateMatrix();
      batch.setMatrixAt(batch.count, o.matrix);
      batch.setColorAt(
        batch.count++,
        new T.Color().setHSL(0.13 + r() * 0.18, 0.38, 0.68 + r() * 0.28),
      );
    }
  }
  return {
    near: (p) => shore(p.x, p.z) < 3 && p.y < 6,
    blocked: (p) =>
      trees.some((t) => {
        const f = (p.y - t.y) / t.h;
        return (
          f < 1 &&
          Math.hypot(p.x - t.x - t.lean * f * f, p.z - t.z - t.leanZ * f * f) <
            0.66
        );
      }),
    update: (p) => {
      pool.visible = Math.hypot(p.x - 157, p.z - 104) < 380;
    },
  };
}
