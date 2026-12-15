import * as T from "three";
import { Delaunay } from "d3-delaunay";
import { createNoise3D } from "simplex-noise";
import R from "@dimforge/rapier3d-compat";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const V = (...v) => new T.Vector3(...v);
export async function buildCity(scene, seed) {
  await R.init();
  let state = seed;
  const random = () =>
      (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296,
    noise = createNoise3D(random);
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const rigid = (x, y, z, w, h, d) =>
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z),
    );
  const batches = new Map(),
    staticPieces = new Map(),
    bodies = [];
  const dummy = new T.Object3D();
  function block(color, x, y, z, w, h, d, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push(dummy.matrix.clone());
  }
  const cube = new T.BoxGeometry(),
    metal = 0x272e34,
    stone = 0x89817a,
    glass = 0x385163,
    iron = 0x633d2b;
  const concrete = new T.MeshStandardMaterial({
    roughness: 0.91,
    vertexColors: true,
  });
  concrete.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 site;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
 vec4 pSite=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pSite=instanceMatrix*pSite;
 #endif
 site=(modelMatrix*pSite).xyz;`,
      );
    s.fragmentShader =
      "varying vec3 site;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 cell=floor(site*63.);float grit=fract(sin(dot(cell,vec3(2.14,7.51,3.16)))*2134.);
 diffuseColor.rgb*=.82+.23*grit+.075*sin(site.x*14.+site.z*8.+sin(site.y*.7));`,
      );
  };
  const surface = concrete.clone();
  surface.vertexColors = false;
  surface.onBeforeCompile = concrete.onBeforeCompile;
  const materials = new Map();
  function material(color) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: color === glass ? 0.2 : 0.84,
        }),
      );
    return materials.get(color);
  }
  function fixed(geo, color) {
    if (!staticPieces.has(color)) staticPieces.set(color, []);
    staticPieces.get(color).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function rod(a, b, r, color) {
    const v = b.clone().sub(a),
      g = new T.CylinderGeometry(r, r, v.length(), 6);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()),
    );
    g.translate(...a.clone().lerp(b, 0.5).toArray());
    fixed(g, color);
  }
  block(0x454649, 18, -0.2, 0, 230, 0.4, 180);
  rigid(18, -0.2, 0, 230, 0.4, 180);
  for (let i = -20; i < 34; i++)
    for (const s of [-1, 1]) {
      block(0x938c76, i * 3, 0.006, s * 3.4, 1.46, 0.012, 0.092);
      block(0x656362, i * 3, 0.09, s * 10.45, 2.99, 0.18, 4.9);
    }
  for (const s of [-1, 1]) rigid(18, 0.09, s * 10.45, 162, 0.18, 4.9);
  // Within the damage envelope, partition each physical panel in its own plane.
  function fracture(x, y, z, w, h, d, color, field, side, horizontal = false) {
    const H = horizontal ? d : h,
      D = horizontal ? h : d;
    const sites = Array.from(
      { length: Math.max(5, Math.ceil(w * H * 2)) },
      () => [random() * w, random() * H],
    );
    const cells = Delaunay.from(sites).voronoi([0, 0, w, H]);
    for (const cell of cells.cellPolygons()) {
      const pts = cell
        .slice(0, -1)
        .map(([a, b]) => new T.Vector2(a - w / 2, b - H / 2));
      const geo = new T.ExtrudeGeometry(new T.Shape(pts), {
        depth: D,
        bevelEnabled: false,
      }).translate(0, 0, -D / 2);
      if (horizontal) geo.rotateX(-Math.PI / 2);
      geo.computeBoundingBox();
      const p = geo.boundingBox.getCenter(V());
      geo.translate(-p.x, -p.y, -p.z);
      p.add(V(x, y, z));
      if (field(p.x, p.y, p.z) > 0) {
        fixed(geo.translate(...p.toArray()), color);
        world.createCollider(
          R.ColliderDesc.convexHull(geo.attributes.position.array),
        );
        continue;
      }
      const collider = R.ColliderDesc.convexHull(geo.attributes.position.array);
      if (!collider) continue;
      const mesh = new T.Mesh(geo, material(color));
      mesh.position.copy(p);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(...p.toArray())
          .setAngularDamping(0.65),
      );
      world.createCollider(
        collider.setFriction(0.78).setRestitution(0.08),
        body,
      );
      const velocity = V(
          (random() - 0.5) * 5,
          random() * 2,
          -side * (1 + random() * 4),
        ),
        spin = V(random() * 5, random() * 6 - 3, random() * 4);
      bodies.push({ mesh, body, p, velocity, spin });
    }
  }
  // Colour, reveal, fin rotation, glazing width and screen type.
  const styles = [
    [0xb85b40, 0x96402c, 0.25, 1.62, 0],
    [0xd5d3cc, 0xc58758, 0, 1.69, 0],
    [0xc6bbab, 0x876959, 0, 1.21, 0],
    [0x323d4b, 0xb46a52, 0.64, 2.14, 1],
    [0x7794ab, 0x415f81, 0, 1.1, 2],
    [0x363e42, 0x297985, -0.38, 1.86, 0],
    [0x24534d, 0x406e60, 0.32, 1.96, 0],
    [0xb97659, 0xcd8668, 0.56, 1.72, 1],
    [0xb9b6a9, 0xa29a8b, -0.48, 1.5, 0],
  ];
  function building(cx, side, id) {
    const [wall, accent, tilt, windowWidth, screen] = styles[id],
      z = side * (13.2 + random() * 1.8),
      floors = 4 + Math.floor(random() * 6);
    const hits = Array.from({ length: random() > 0.66 ? 2 : 1 }, (_, i) => [
      cx + (random() - 0.5) * 11,
      i ? 7 + random() * (floors * 3 - 8) : 2 + random() * 4,
      2.4 + random() * 2,
    ]);
    const field = (x, y, d) =>
      Math.min(
        ...hits.map(
          ([a, b, r]) => Math.hypot(x - a, y - b, (d - z) * 1.36) - r,
        ),
      ) +
      0.78 * noise(x * 0.88, y * 0.88, d * 0.88);
    const bay = 3.2;
    function panel(col, x, y, d, w, h, l, horiz = false) {
      const dist = field(x, y, d);
      if (dist < Math.hypot(w, h, l) * 0.52 + 0.5) {
        fracture(x, y, d, w, h, l, col, field, side, horiz);
        return;
      }
      block(col, x, y, d, w, h, l);
      if (dist < 8) rigid(x, y, d, w, h, l);
    }
    // Rear service core, side returns and floor plates behind the breached frontage.
    block(0x383839, cx, 1.6 * floors, z + side * 7, 19.2, 3.2 * floors, 4);
    for (const s of [-1, 1])
      block(
        wall,
        cx + s * 9.52,
        floors * 1.6,
        z + side * 4.5,
        0.18,
        floors * 3.2,
        9,
      );
    for (let f = 0; f < floors; f++) {
      const y = 0.19 + 3.2 * f;
      for (let j = 0; j < 6; j++) {
        const x = cx + (j - 2.5) * bay,
          Y = y + 1.6,
          dist = field(x, Y, z);
        panel(stone, x, y + 3.07, z + side * 2.4, bay, 0.26, 5.3, true);
        const pier = bay - windowWidth;
        panel(wall, x - windowWidth / 2, Y - 0.13, z, pier, 2.94, 0.42);
        const wx = x + pier / 2;
        panel(wall, wx, y + 0.32, z, windowWidth, 0.64, 0.36);
        if (dist < 0.35) {
          for (let k = 0; k < 5; k++) {
            const a = V(x - 1.45 + k * 0.63, y + 3.1, z + side * 2.82),
              b = a.clone().add(V(0.12, -random() * 0.5, -side * 1.45));
            rod(a, b, 0.025, iron);
            rod(
              b,
              b.clone().add(V(random() * 0.4, -random() * 1.4, -side * 0.91)),
              0.022,
              iron,
            );
          }
          continue;
        }
        const outer = z - side * 0.29;
        block(
          accent,
          x - windowWidth / 2 + pierOffset(pier),
          Y - 0.13,
          outer,
          Math.min(0.72, pier * 0.74),
          2.9,
          0.27,
          tilt * side,
        );
        const gy = y + 1.79;
        for (const sign of [-1, 1])
          block(
            metal,
            wx + sign * (windowWidth / 2 - 0.035),
            gy,
            z,
            0.07,
            2.3,
            0.14,
          );
        block(metal, wx, gy + 0.46, z - side * 0.065, windowWidth, 0.06, 0.1);
        block(metal, wx, y + 0.65, z - side * 0.12, windowWidth, 0.08, 0.36);
        if (random() > 0.12 + Math.max(0, 2 - dist) * 0.22) {
          block(
            random() > 0.5 ? glass : 0x263c4b,
            wx,
            gy,
            z + side * 0.07,
            windowWidth - 0.12,
            2.26,
            0.045,
          );
          if (dist < 2.65 || random() < 0.08) {
            const origin = V(wx, gy, z + side * 0.036);
            for (let k = 0; k < 8; k++) {
              let a = k * 0.785 + random() * 0.36;
              const mid = origin
                .clone()
                .add(V(0.23 * Math.cos(a), 0.31 * Math.sin(a), 0));
              rod(origin, mid, 0.008, 0xa5b8bf);
              rod(
                mid,
                origin
                  .clone()
                  .add(
                    V(
                      windowWidth * 0.43 * Math.cos(a + 0.16),
                      0.98 * Math.sin(a + 0.16),
                      0,
                    ),
                  ),
                0.006,
                0xa5b8bf,
              );
            }
          }
        }
        if (screen === 1)
          for (let i = 0; i < 7; i++)
            block(
              accent,
              x - windowWidth / 2 - 0.32 + i * 0.09,
              gy,
              outer - side * 0.25,
              0.028,
              2.27,
              0.08,
            );
        if (screen === 2 && random() < 0.55)
          for (let i = 0; i < 15; i++)
            block(
              stone,
              wx,
              gy + 1 - i * 0.094,
              z - side * 0.14,
              windowWidth,
              0.057,
              0.07,
            );
      }
    }
  }
  function pierOffset(width) {
    return width * 0.16;
  }
  for (const s of [-1, 1])
    for (let j = -2; j <= 3; j++)
      building(j * 21, s, (j + 2 + (s === 1 ? 6 : 0)) % styles.length);
  const matrices = [...batches.values()].flat();
  const batch = new T.InstancedMesh(cube, surface, matrices.length);
  let index = 0;
  for (const [color, items] of batches)
    for (const m of items) {
      batch.setMatrixAt(index, m);
      batch.setColorAt(index++, new T.Color(color));
    }
  scene.add(batch);
  batch.castShadow = batch.receiveShadow = true;
  for (const [color, geos] of staticPieces) {
    const obj = new T.Mesh(mergeGeometries(geos), material(color));
    scene.add(obj);
    obj.receiveShadow = obj.castShadow = true;
  }
  let elapsed = 0;
  function replay() {
    elapsed = 0;
    for (const { body, p, velocity, spin } of bodies) {
      body.setTranslation(p, true);
      body.setRotation(new T.Quaternion(), true);
      body.setLinvel(velocity, true);
      body.setAngvel(spin, true);
    }
  }
  replay();
  return {
    replay,
    count: bodies.length,
    update(dt) {
      elapsed += dt;
      while (elapsed >= 1 / 60) {
        world.step();
        elapsed -= 1 / 60;
      }
      for (const { mesh, body } of bodies) {
        mesh.position.copy(body.translation());
        mesh.quaternion.copy(body.rotation());
      }
    },
  };
}
