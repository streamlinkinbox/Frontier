import * as T from "three";
const { sin, cos, hypot, abs } = Math;
export function relief(n, x, z) {
  if (z > -32) return 0;
  const smooth = (t) => {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  };
  const drop = smooth((-z - 39 + 5 * n(x * 0.06, 0, z * 0.04)) / 14);
  const wall =
    abs(x - 6 * sin(0.069 * z)) -
    32 -
    6 * n(x * 0.03, z * 0.052, 3) +
    2 * n(0.2 * x, 0.17 * z, 2);
  const shelf = 39 * smooth((wall + 3) / 7) + 7 * smooth((wall - 9) / 4);
  const r = hypot(x, z + 111),
    ridge = n(x * 0.16, z * 0.16, 7);
  const cone = Math.max(
    0,
    35 -
      1.16 * r -
      13 * smooth((8 - r) / 5) +
      ridge * 2.1 +
      1.1 * n(x * 0.48, z * 0.48, 1),
  );
  return (
    drop *
    (-40 +
      Math.max(shelf, cone) +
      2.6 * n(0.056 * x, 0.047 * z, 5) +
      0.69 * ridge)
  );
}
export function abyss(scene, { floor, n }, rng) {
  const columns = [],
    o = new T.Object3D();
  // Polygonal cooling joints, broken caps and pressure-rounded pillow lava.
  for (let k = 0; k < 9; k++) {
    const basalt = k < 5,
      g = basalt
        ? new T.CylinderGeometry(0.93, 1.1, 1, 6, 10)
        : new T.IcosahedronGeometry(1, 4),
      a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        j = n(x + k, 3 * y, z);
      const scale = 1 + (basalt ? 0.053 : 0.21) * j;
      a.setXYZ(i, x * scale, y + (basalt ? 0.026 : 0.13) * j, z * scale);
    }
    g.computeVertexNormals();
    const m = new T.InstancedMesh(
      g,
      new T.MeshStandardMaterial({
        roughness: basalt ? 0.83 : 0.46,
        flatShading: basalt,
      }),
      550,
    );
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    for (let i = 0; i < 520; i++) {
      const z = -53 - rng() * 105,
        x = basalt
          ? (rng() > 0.5 ? 1 : -1) * (24 + rng() * 14) + 6 * sin(0.069 * z)
          : rng() * 90 - 45,
        y = floor(x, z);
      if (y > -5 || hypot(x, z + 111) < 9) continue;
      const size = 0.32 + rng() ** 2 * 1.22,
        h = basalt ? 4 + 14 * rng() : size * 1.15;
      o.position.set(x, y + (basalt ? h * 0.33 : 0), z);
      o.scale.set(size, h, size * 0.94);
      o.rotation.y = basalt ? k * 0.1 : rng() * 6;
      o.updateMatrix();
      m.setMatrixAt(m.count, o.matrix);
      m.setColorAt(
        m.count++,
        new T.Color(basalt ? 0x526077 : 0x474047).multiplyScalar(0.55 + rng()),
      );
      columns.push([x, z, y + (basalt ? h * 0.88 : h), size * 1.09]);
    }
  }
  // Incandescent fissures follow the crater surface instead of crossing through it.
  const glow = new T.MeshBasicMaterial({ color: 0xff5715 });
  for (let j = 0; j < 27; j++) {
    const pts = [];
    let angle = j * 2.4;
    const length = 18 + Math.floor(rng() * 47);
    for (let i = 0; i < length; i++) {
      const r = 0.18 * i;
      angle += 0.14 * (rng() - 0.5);
      const x = r * cos(angle),
        z = -111 + r * sin(angle);
      pts.push(new T.Vector3(x, floor(x, z) + 0.105, z));
    }
    scene.add(
      new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(pts),
          length * 2,
          0.036 + rng() * 0.097,
          7,
        ),
        glow,
      ),
    );
  }
  const heat = new T.PointLight(0xff4812, 320, 21);
  heat.position.set(0, floor(0, -111) + 4, -111);
  scene.add(heat);
  const plume = new T.BufferGeometry();
  const coords = new Float32Array(1900 * 3);
  plume.setAttribute("position", new T.BufferAttribute(coords, 3));
  const steam = new T.Points(
    plume,
    new T.PointsMaterial({
      size: 1.18,
      color: 0x35404a,
      transparent: true,
      opacity: 0.094,
      depthWrite: false,
    }),
  );
  steam.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `diffuseColor.a*=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));\n#include <opaque_fragment>`,
    );
  };
  steam.frustumCulled = false;
  scene.add(steam);
  return {
    blocked({ x, y, z }) {
      return (
        z < -48 &&
        columns.some(
          (c) =>
            y < c[2] + 0.29 &&
            (x - c[0]) ** 2 + (z - c[1]) ** 2 < (c[3] + 0.21) ** 2,
        )
      );
    },
    update(t) {
      heat.intensity = 340 + 75 * sin(t * 4) + 40 * sin(t * 13);
      glow.color.setRGB(1, 0.17 + 0.085 * sin(t * 3), 0.011);
      for (let i = 0; i < 1900; i++) {
        const h = (i * 0.618 + t * 0.088) % 1,
          a = i * 2.4 + t * 0.41,
          r = (1 + h * 4) * sin(i * 77.35);
        plume.attributes.position.setXYZ(
          i,
          r * cos(a) + h * h * 8 + sin(h * 10 + t),
          heat.position.y - 3 + h * 32,
          -111 + r * sin(a) + h * sin(h * 18 + t),
        );
      }
      plume.attributes.position.needsUpdate = true;
    },
  };
}
