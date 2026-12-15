import { roads } from "./roads.js";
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
  world.timestep = 1 / 50;
  const sitesOfInterest = [],
    foundation = new T.Matrix4(),
    lean = new T.Quaternion();
  let tilted = 0;
  const rigid = (x, y, z, w, h, d) =>
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(...V(x, y, z).applyMatrix4(foundation).toArray())
        .setRotation(lean),
    );
  const streetMaterials = new Map();
  let road = true;
  const batches = new Map(),
    staticPieces = new Map(),
    bodies = [];
  const dummy = new T.Object3D();
  function block(color, x, y, z, w, h, d, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const target = road ? streetMaterials : batches;
    if (!target.has(color)) target.set(color, []);
    target.get(color).push(dummy.matrix.clone().premultiply(foundation));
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
      `varying vec3 site;
       float hash(vec2 p){return fract(sin(dot(p,vec2(47.19,19.17)))*2371.19);}
       float patina(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
       ` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 cell=floor(site*63.);float grit=fract(sin(dot(cell,vec3(2.14,7.51,3.16)))*2134.);
 vec2 coord=site.xz+vec2(0.,site.y*.25);
 float stain=patina(coord*.72)*.44+patina(coord*5.)*.22+patina(vec2(site.x*21.,site.y*.9))*.18;
 float damp=exp(-max(0.,site.y)*1.9);
 diffuseColor.rgb*=.37+.26*grit+stain*(1.-.33*damp);
 if(site.y<.02){float seam=abs(sin(site.x*.42+patina(coord*1.4)*.7+sin(site.z*.9)));diffuseColor.rgb*=.48+.52*smoothstep(0.,.035,seam);}
 `,
      );
  };
  // Crevices and weather streaks use continuous world coordinates across modules.
  const surface = new T.MeshStandardMaterial({ roughness: 0.8 });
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
    geo.applyMatrix4(foundation);
    if (color !== glass) geo.deleteAttribute("uv");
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
  const roadData = roads(scene, seed, block);
  world.createCollider(
    R.ColliderDesc.trimesh(
      roadData.geo.attributes.position.array,
      roadData.geo.index.array,
    ),
  );
  // Metres: four 66 x 60 m parcels. Main avenue is 16 m curb-to-curb;
  // cross streets are 12 m, with 3 m sidewalks on each side.
  const parcels = [-21, 63],
    streets = [-63, 21, 105];
  const paving = [];
  // A ramp replaces a recessed section of the kerb. Local +Z points inland.
  function ramp(x, z, angle) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const profile = new T.Shape();
    profile.moveTo(0, 0);
    profile.lineTo(2.25, 0);
    profile.lineTo(2.25, 0.18);
    profile.closePath();
    const wedge = new T.ExtrudeGeometry(profile, {
      depth: 2.4,
      bevelEnabled: false,
    })
      .translate(0, 0, -1.2)
      .rotateY(angle - Math.PI / 2)
      .translate(x, 0, z);
    paving.push(wedge);
    world.createCollider(
      R.ColliderDesc.convexHull(wedge.attributes.position.array),
    );
    // Two rows of raised tactile studs follow the slope.
    for (const d of [0.45, 0.62, 0.79])
      for (let j = -10; j <= 10; j++) {
        const u = j * 0.105;
        block(
          0xddaa48,
          x + u * c + d * s,
          d * 0.08 + 0.006,
          z - u * s + d * c,
          0.059,
          0.012,
          0.059,
        );
      }
  }
  for (const x of parcels)
    for (const side of [-1, 1]) {
      const z = side * 38;
      // One continuous sidewalk around the parcel. Both long faces step back for bays.
      const outline = new T.Shape();
      outline.moveTo(-30, -30);
      for (const dir of [1, -1]) {
        for (const [u, v] of [
          [-29.7, -30],
          [-29.7, -27.75],
          [-27.3, -27.75],
          [-27.3, -30],
        ])
          outline.lineTo(u * dir, v * dir);
        ramp(x - 28.5 * dir, z + 30 * dir, dir === 1 ? Math.PI : 0);
        outline.lineTo(-26 * dir, -30 * dir);
        outline.lineTo(-25.25 * dir, -27.8 * dir);
        outline.lineTo(25.25 * dir, -27.8 * dir);
        outline.lineTo(26 * dir, -30 * dir);
        for (const [u, v] of [
          [27.3, -30],
          [27.3, -27.75],
          [29.7, -27.75],
          [29.7, -30],
          [30, -30],
        ])
          outline.lineTo(u * dir, v * dir);
        ramp(x + 28.5 * dir, z + 30 * dir, dir === 1 ? Math.PI : 0);
        outline.quadraticCurveTo(33 * dir, -30 * dir, 33 * dir, -27 * dir);
        for (const edge of [-1, 1]) {
          const v = edge * 25.5;
          for (const [u, b] of [
            [33, v - 1.2],
            [30.75, v - 1.2],
            [30.75, v + 1.2],
            [33, v + 1.2],
          ])
            outline.lineTo(u * dir, b * dir);
          ramp(x + 33 * dir, z - v * dir, (-dir * Math.PI) / 2);
        }
        outline.lineTo(33 * dir, 27 * dir);
        outline.quadraticCurveTo(33 * dir, 30 * dir, 30 * dir, 30 * dir);
      }
      for (const a of roadData.drains) {
        const u = a.x - x,
          v = z - a.z;
        if (!a.y || Math.abs(u) >= 33 || Math.abs(v) >= 30) continue;
        const cut = new T.Path();
        cut.moveTo(u - a.w / 2, v - a.d / 2);
        cut.lineTo(u - a.w / 2, v + a.d / 2);
        cut.lineTo(u + a.w / 2, v + a.d / 2);
        cut.lineTo(u + a.w / 2, v - a.d / 2);
        cut.closePath();
        outline.holes.push(cut);
      }
      const slab = new T.ExtrudeGeometry(outline, {
        depth: 0.18,
        bevelEnabled: false,
      })
        .rotateX(-Math.PI / 2)
        .translate(x, 0, z);
      paving.push(slab);
      // Match the recesses, rounded corners and drainage openings in collision geometry.
      const positions = slab.attributes.position;
      world.createCollider(
        R.ColliderDesc.trimesh(
          positions.array,
          Uint32Array.from({ length: positions.count }, (_, i) => i),
        ),
      );
    }
  const walkways = new T.Mesh(
    mergeGeometries(paving),
    new T.MeshStandardMaterial({ color: 0x898985, roughness: 0.94 }),
  );
  // Inlaid pedestrian band with a contrasting margin; no tile meshes or raised edges.
  walkways.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 pavingPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    pavingPoint=position;`,
      );
    shader.fragmentShader =
      "varying vec3 pavingPoint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    vec2 q=vec2(min(abs(pavingPoint.x+21.),abs(pavingPoint.x-63.)),abs(abs(pavingPoint.z)-38.));
    vec2 corner=q-vec2(28.5,23.5);
    float path=abs(length(max(corner,0.))+min(max(corner.x,corner.y),0.)-2.8);
    if(path<1.12)diffuseColor.rgb=path<1.005?vec3(.48,.46,.418):vec3(.15,.16,.15);
    if(pavingPoint.y<.179)diffuseColor.rgb=vec3(.41,.395,.35);`,
      );
  };
  walkways.name = "Continuous paving";
  walkways.receiveShadow = walkways.castShadow = true;
  scene.add(walkways);
  for (const inlet of roadData.drains)
    rigid(inlet.x, inlet.y - 0.022, inlet.z, inlet.w, 0.044, inlet.d);
  road = false;
  // Within the damage envelope, partition each physical panel in its own plane.
  function fracture(
    x,
    y,
    z,
    w,
    h,
    d,
    color,
    field,
    side,
    horizontal = false,
    lateral = false,
  ) {
    const H = horizontal ? d : h,
      D = horizontal ? h : d;
    const sites = Array.from(
      { length: Math.max(5, Math.ceil(w * H * (horizontal ? 1.08 : 2))) },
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
      if (lateral) geo.rotateY(Math.PI / 2);
      if (horizontal) geo.rotateX(-Math.PI / 2);
      geo.computeBoundingBox();
      const p = geo.boundingBox.getCenter(V());
      geo.translate(-p.x, -p.y, -p.z);
      p.add(V(x, y, z));
      if (field(p.x, p.y, p.z) > 0) {
        if (horizontal && field(p.x, p.y, p.z - side * 0.95) < 0) {
          const end = p.clone().add(V(0.12, -0.08, -side * 0.72));
          rod(p, end, 0.023, iron);
          rod(
            end,
            end
              .clone()
              .add(V(0.17, -0.45 - 0.3 * Math.sin(p.x * 23), -side * 0.39)),
            0.018,
            iron,
          );
        }
        fixed(geo.translate(...p.toArray()), color);
        world.createCollider(
          R.ColliderDesc.convexHull(geo.attributes.position.array),
        );
        continue;
      }
      p.applyMatrix4(foundation);
      if (p.y < 0.18) continue;
      geo.applyQuaternion(lean);
      const collider = R.ColliderDesc.convexHull(geo.attributes.position.array);
      if (!collider) continue;
      // Newly exposed aggregate differs from the original painted faces.
      const verts = geo.attributes.position,
        normals = geo.attributes.normal,
        tones = [];
      for (let k = 0; k < verts.count; k++) {
        const facing = Math.abs(horizontal ? normals.getY(k) : normals.getZ(k));
        const tint = new T.Color(facing > 0.95 ? color : 0x786e62);
        tint.multiplyScalar(
          0.49 +
            0.26 *
              noise(
                p.x + verts.getX(k) * 3,
                p.y + verts.getY(k) * 3,
                p.z + verts.getZ(k) * 3,
              ),
        );
        tones.push(...tint.toArray());
      }
      geo.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
      const mesh = new T.Mesh(geo, concrete);
      mesh.position.copy(p);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(...p.toArray())
          .setAngularDamping(1.35)
          .setLinearDamping(0.25),
      );
      world.createCollider(
        collider.setFriction(0.92).setRestitution(0.035),
        body,
      );
      const velocity = V(
          (random() - 0.5) * 5,
          random() * 2,
          -side * (1.8 + random() * 5.8),
        ),
        spin = V(random() * 5, random() * 6 - 3, random() * 4);
      if (lateral) velocity.applyAxisAngle(V(0, 1, 0), Math.PI / 2);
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
  // Impact-centred radial rings, split into individually extruded glass shards.
  const glazing = new T.MeshPhysicalMaterial({
    color: 0x99bdc4,
    roughness: 0.13,
    ior: 1.51,
    thickness: 0.012,
    transmission: 0.72,
    side: T.DoubleSide,
  });
  function pane(x, y, z, w, side, broken) {
    if (!broken) {
      fixed(new T.BoxGeometry(w, 2.26, 0.012).translate(x, y, z), glass);
      return;
    }
    const ox = (random() - 0.5) * w * 0.48,
      oy = (random() - 0.5) * 0.92;
    const border = [
        [-w / 2, -1.13],
        [w / 2, -1.13],
        [w / 2, 1.13],
        [-w / 2, 1.13],
      ],
      rays = [];
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        const f = k ? (k + random() * 0.6 - 0.3) / 4 : 0;
        const tip = border[j].map(
          (v, i) => v + (border[(j + 1) % 4][i] - v) * f,
        );
        rays.push(
          [0.09 + random() * 0.12, 0.36 + random() * 0.27, 1].map(
            (r) =>
              new T.Vector2(ox + (tip[0] - ox) * r, oy + (tip[1] - oy) * r),
          ),
        );
      }
    const missing = Math.floor(random() * 16);
    for (let j = 0; j < 16; j++)
      for (let ring = 0; ring < 2; ring++) {
        const a = rays[j],
          b = rays[(j + 1) % 16],
          pts = [a[ring], a[ring + 1], b[ring + 1], b[ring]];
        const center = pts
          .reduce((sum, p) => sum.add(p), new T.Vector2())
          .multiplyScalar(0.25);
        const g = new T.ExtrudeGeometry(
          new T.Shape(
            pts.map((p) => p.clone().sub(center).multiplyScalar(0.979)),
          ),
          { depth: 0.012, bevelEnabled: false },
        );
        g.rotateY((random() - 0.5) * 0.054);
        if (ring === 0 && (j === missing || random() < 0.22)) {
          const p = V(x + center.x, y + center.y, z).applyMatrix4(foundation);
          g.applyQuaternion(lean);
          if (p.y < 0.18) continue;
          const hull = R.ColliderDesc.roundConvexHull(
            g.attributes.position.array,
            0.009,
          );
          if (!hull) continue;
          const body = world.createRigidBody(
            R.RigidBodyDesc.dynamic()
              .setTranslation(...p.toArray())
              .setCcdEnabled(true)
              .setLinearDamping(0.85)
              .setAngularDamping(2.8),
          );
          world.createCollider(hull.setFriction(0.85), body);
          const mesh = new T.Mesh(g, glazing);
          scene.add(mesh);
          bodies.push({
            mesh,
            body,
            p,
            velocity: V(random() - 0.5, 0.2, -side * 2.5),
            spin: V(1, random() * 3, 2),
          });
        } else fixed(g.translate(x + center.x, y + center.y, z), glass);
      }
  }
  function building(cx, side, id, courtyard = false) {
    const [wall, accent, tilt, baseWidth, screen] = styles[id],
      z = side * (courtyard ? -64 + random() : 13.2 + random() * 1.8),
      floors = 4 + Math.floor(random() * 6);
    // Rotate the structure and its colliders around the surviving footing edge.
    foundation.identity();
    lean.identity();
    const toppled =
      (cx === 42 && side === -1 && !courtyard) ||
      (cx === -42 && side === 1 && courtyard);
    // Two fallen structures and at most two leaning corners; all other foundations stay level.
    const corner = !courtyard && cx === (side < 0 ? 0 : 84);
    if (toppled || corner) {
      tilted++;
      const pitch = toppled
        ? -side * (1.47 + random() * 0.09)
        : side * (random() > 0.5 ? 1 : -1) * (0.1 + random() * 0.16);
      const roll = toppled ? 0 : (random() - 0.5) * 0.12;
      lean.setFromEuler(new T.Euler(pitch, 0, roll));
      const pivot = V(cx, 0.18, z);
      foundation
        .makeRotationFromQuaternion(lean)
        .setPosition(pivot.clone().sub(pivot.clone().applyQuaternion(lean)));
      // Evaluate the complete rotated footprint, including the projecting façade.
      // Lift as a single transform shared by geometry, colliders and fracture sites.
      let lowest = Infinity;
      for (const dx of [-9.6, 9.6])
        for (const dz of [-0.86, 16.8 + (id % 4) * 1.2 + 0.2]) {
          const point = V(cx + dx, 0, z + side * dz).applyMatrix4(foundation);
          lowest = Math.min(lowest, point.y);
        }
      foundation.elements[13] += 0.18 - lowest;
    }
    const hits = Array.from(
      { length: !courtyard && random() > 0.66 ? 2 : 1 },
      (_, i) => [
        cx + (random() - 0.5) * 11,
        i ? 7 + random() * (floors * 3 - 8) : 3 + random() * 6,
        (courtyard ? 2.9 : Math.abs(cx) < 25 || id === 4 ? 5.6 : 3.2) +
          random() * 1.8,
      ],
    );
    if (!courtyard)
      sitesOfInterest.push(
        V(hits[0][0], hits[0][1], z - side * 4).applyMatrix4(foundation),
      );
    const damage = (x, y, d) =>
      Math.min(
        ...hits.map(
          ([a, b, r]) => Math.hypot(x - a, y - b, (d - z) * 1.36) - r,
        ),
      ) +
      1.22 * noise(x * 0.88, y * 0.88, d * 0.88);
    // Cut the through route in world coordinates, not along the leaning wall.
    const field = (x, y, d) => {
      const p = V(x, y, d).applyMatrix4(foundation);
      return Math.min(
        damage(x, y, d),
        toppled
          ? Math.hypot(p.x - cx, (x - cx) * 0.4, p.z - (z - side * 9)) - 4.6
          : Math.abs(p.z) - 5.4,
        Math.abs(p.x - 21) - 4.5,
      );
    };
    const columns = [6, 5, 4, 5, 8, 5, 4, 5, 6][id],
      bay = 19.2 / columns;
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
    rigid(cx, 1.6 * floors, z + side * 5.13, 19.2, 3.2 * floors, 0.15);
    for (let i = 0; i < 2; i++) {
      const shaft = cx - 6 + i * 12;
      block(
        0x4b4c48,
        shaft,
        1.6 * floors,
        z + side * 7.6,
        3.9,
        3.2 * floors,
        2.54,
      );
      block(stone, shaft, 3.2 * floors + 0.96, z + side * 7.4, 4.15, 1.9, 2.9);
      for (let k = 0; k < 10; k++)
        block(
          metal,
          shaft,
          3.2 * floors + 0.44 + k * 0.11,
          z + side * 5.91,
          2.93,
          0.055,
          0.1,
        );
    }
    // Double-loaded floor plan: street rooms, circulation core, courtyard suites.
    const depth = 16.8 + (id % 4) * 1.2,
      back = z + side * depth;
    for (const s of [-1, 1]) {
      const sx = cx + s * 9.52;
      // Cross-street returns fracture in the YZ plane, ejecting toward the side road.
      const saved = state;
      const exposed = streets.some((x) => Math.abs(x - sx) < 13);
      const hitZ = z + side * depth * (0.27 + random() * 0.48),
        hitY = 3 + random() * 6;
      const sideField = (u, v, w) =>
        Math.hypot(v - hitY, w - hitZ) - 2.84 + noise(v, w, u) * 0.64;
      for (let f = 0; f < floors; f++)
        for (let k = 0; k < 5; k++) {
          const sz = z + (side * (k + 0.5) * depth) / 5,
            sy = f * 3.2 + 1.8;
          const distance = exposed ? sideField(sx, sy, sz) : Infinity;
          if (distance < 2.68)
            fracture(
              sx,
              sy,
              sz,
              depth / 5,
              3.2,
              0.18,
              wall,
              sideField,
              -s,
              false,
              true,
            );
          else {
            block(wall, sx, sy, sz, 0.18, 3.2, depth / 5);
            rigid(sx, sy, sz, 0.18, 3.2, depth / 5);
          }
          if (distance < 1.2) continue;
          block(metal, sx + s * 0.13, sy, sz, 0.12, 2.38, 1.87);
          block(glass, sx + s * 0.2, sy, sz, 0.04, 2.19, 1.74);
          block(accent, sx + s * 0.23, sy, sz + 0.94, 0.45, 2.82, 0.21);
          block(metal, sx + s * 0.23, sy + 0.38, sz, 0.12, 0.055, 1.81);
        }
      state = saved;
    }
    for (let f = 0; f < floors; f++) {
      const y = 0.19 + f * 3.2;
      block(
        stone,
        cx,
        y + 3.07,
        z + side * (9 + depth) * 0.5,
        19.2,
        0.26,
        depth - 9,
      );
      for (let k = 0; k < 6; k++) {
        const x = cx + (k - 2.5) * 3.2;
        block(0x918b80, x - 0.62, y + 1.47, z + side * 9, 1.96, 2.94, 0.16);
        block(metal, x + 0.98, y + 1.47, z + side * 9, 1.24, 2.94, 0.15);
        if (k)
          block(
            0xa59d91,
            x - 1.6,
            y + 1.47,
            z + side * (depth + 9) * 0.5,
            0.14,
            2.94,
            depth - 9,
          );
        block(wall, x - 1.15, y + 1.46, back, 0.9, 2.94, 0.34);
        block(accent, x + 0.45, y + 0.4, back, 2.3, 0.8, 0.24);
        block(glass, x + 0.45, y + 1.87, back, 2.3, 2.14, 0.07);
        block(metal, x + 0.66, y + 1.87, back + side * 0.075, 0.067, 2.16, 0.1);
      }
    }
    for (let f = 0; f < floors; f++) {
      const y = 0.19 + 3.2 * f;
      block(stone, cx, y + 3.07, z + side * 7.02, 19.2, 0.26, 3.95);
      for (let k = 0; k < 12; k++)
        block(
          stone,
          cx - 0.98 + 0.17 * k,
          y + 0.12 + 0.265 * k,
          z + side * 7.06,
          0.23,
          0.23,
          1.5,
        );
      for (let j = 0; j < columns; j++) {
        const entry = f === 0 && j === Math.floor(columns / 2);
        const windowWidth = entry
          ? bay - 0.42
          : id === 2
            ? 1.28 + (f / floors) * 1.21
            : id === 5
              ? j % 2
                ? 1.32
                : 2.62
              : id === 6
                ? bay - 1.12
                : id === 3
                  ? bay - 0.94
                  : baseWidth;
        const x = cx + (j - (columns - 1) * 0.5) * bay,
          Y = y + 1.6,
          dist = field(x, Y, z);
        // Apartments and service corridor behind the impact, not a single rear filler.
        const rear = z + side * 5.13,
          room = j % 2 ? 0x81766a : 0x797d76;
        block(room, x - 0.61, y + 1.47, rear, 1.98, 2.94, 0.16);
        block(room, x + 0.99, y + 2.6, rear, 1.22, 0.68, 0.16);
        block(metal, x + 0.94, y + 1.12, rear + side * 0.12, 1.04, 2.24, 0.08);
        block(
          0x9b8874,
          x + 0.94,
          y + 1.08,
          rear + side * 0.05,
          0.91,
          2.13,
          0.06,
        );
        block(
          0x393a37,
          x - 0.62,
          y + 0.08,
          rear - side * 0.1,
          1.96,
          0.16,
          0.06,
        );
        if (j > 0) {
          const back = z + side * 4.1;
          block(room, x - 1.6, Y - 0.13, back, 0.15, 2.94, 1.88);
          rigid(x - 1.6, Y - 0.13, back, 0.15, 2.94, 1.88);
          if (field(x - 1.6, Y, z + side * 1.6) > 1.25) {
            block(room, x - 1.6, Y - 0.13, z + side * 1.64, 0.15, 2.94, 3.04);
            rigid(x - 1.6, Y - 0.13, z + side * 1.64, 0.15, 2.94, 3.04);
          }
        }
        // Service risers, plumbing elbows and built-in cabinetry fixed to the core.
        for (const offset of [-1.32, -1.12])
          rod(
            V(x + offset, y, rear - side * 0.23),
            V(x + offset, y + 3, rear - side * 0.23),
            0.047,
            metal,
          );
        if (field(x, Y, rear) > 1) {
          block(
            0x594c43,
            x - 0.31,
            y + 0.47,
            rear - side * 0.43,
            1.24,
            0.94,
            0.65,
          );
          block(
            0x999288,
            x - 0.31,
            y + 0.97,
            rear - side * 0.43,
            1.32,
            0.065,
            0.73,
          );
          for (const k of [-1, 1])
            block(
              0x786756,
              x - 0.31 + k * 0.307,
              y + 0.49,
              rear - side * 0.77,
              0.59,
              0.81,
              0.04,
            );
          rigid(x - 0.31, y + 0.5, rear - side * 0.43, 1.32, 1, 0.73);
        }
        panel(stone, x, y + 3.07, z + side * 2.4, bay, 0.26, 5.3, true);
        const pier = bay - windowWidth;
        panel(wall, x - windowWidth / 2, Y - 0.13, z, pier, 2.94, 0.42);
        const wx = x + pier / 2;
        if (!entry) panel(wall, wx, y + 0.32, z, windowWidth, 0.64, 0.36);
        if (dist < 0.35) {
          // Vary the missing bay's torn service runs without suspending steel over voids.
          for (let k = 0; k < 5; k++) {
            const px = x - 1.45 + k * 0.63,
              py = y + 3.11;
            const a = V(px, py, z + side * 5.14),
              b = a.clone().add(V(0.12, -random() * 0.5, -side * 1.45)),
              end = b
                .clone()
                .add(V(random() * 0.4, -random() * 1.4, -side * 0.91));
            if (field(px, py, z + side * 4) < 0) {
              rod(a, b, 0.025, iron);
              rod(b, end, 0.022, iron);
            }
          }
          continue;
        }
        if (entry) {
          block(metal, wx, y + 1.46, z, windowWidth, 2.92, 0.14);
          for (const dir of [-1, 1])
            block(
              glass,
              wx + dir * windowWidth * 0.25,
              y + 1.21,
              z - side * 0.09,
              windowWidth * 0.5 - 0.095,
              2.34,
              0.065,
            );
          block(metal, x, y + 2.85, z - side * 0.85, bay, 0.14, 1.94);
          continue;
        }
        const outer = z - side * 0.29,
          px = x - windowWidth / 2;
        // Folded reveals connect the glazing plane to a projecting, sometimes twisted, edge.
        const depth =
          id === 7 || id === 8 ? 0.85 : id === 3 || id === 6 ? 0.65 : 0.36;
        const twist = id === 8 ? (f % 2 ? 1 : -1) * 0.36 : id === 7 ? 0.21 : 0;
        const ridge = px + tilt * 0.31;
        function folded(points, color) {
          const g = new T.BufferGeometry();
          g.setAttribute(
            "position",
            new T.Float32BufferAttribute(points.flat(), 3),
          );
          g.setIndex(side < 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]);
          g.computeVertexNormals();
          fixed(g, color);
        }
        const left = px - pier * 0.5,
          right = px + pier * 0.5,
          low = y + 0.014,
          high = y + 2.93;
        const a = [ridge - twist, low, z - side * depth],
          b = [ridge + twist, high, z - side * depth];
        if ([0, 3, 6, 7, 8].includes(id)) {
          folded([[left, low, outer], a, b, [left, high, outer]], wall);
          folded([a, [right, low, outer], [right, high, outer], b], accent);
          block(
            id === 3 ? metal : wall,
            x,
            y + 3.07,
            z - side * 0.36,
            bay - 0.025,
            0.23,
            0.59,
          );
        } else {
          const width =
            id === 2 ? pier * (0.24 + (0.72 * f) / floors) : pier * 0.65;
          block(
            id === 4 ? ((j + f) % 2 ? wall : accent) : accent,
            right - width * 0.5,
            Y - 0.13,
            outer,
            width - 0.02,
            2.91,
            0.21,
            tilt * side,
          );
          block(wall, x, y + 3.06, outer, bay - 0.03, 0.26, 0.2);
          if (id === 1)
            block(
              0xa87256,
              wx,
              y + 0.32,
              z - side * 0.22,
              windowWidth - 0.02,
              0.62,
              0.12,
            );
        }
        if (id === 5 || id === 8)
          for (let r = 0; r < 12; r++)
            block(
              metal,
              right + 0.014,
              y + 0.15 + r * 0.231,
              z - side * 0.26,
              0.08,
              0.043,
              0.25,
            );
        if (id === 6) {
          block(
            0x364d49,
            wx,
            y + 0.45,
            z - side * 0.49,
            windowWidth,
            0.84,
            0.09,
          );
          block(
            metal,
            wx,
            y + 0.92,
            z - side * 0.49,
            windowWidth,
            0.045,
            0.085,
          );
        }
        const gy = y + 1.79;
        block(
          metal,
          wx - windowWidth * 0.26,
          gy,
          z - side * 0.042,
          0.053,
          2.29,
          0.1,
        );
        if (id === 1 || id === 2)
          block(metal, wx, y + 2.88, z, windowWidth, 0.15, 0.15);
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
          pane(
            wx,
            gy,
            z + side * 0.07,
            windowWidth - 0.12,
            side,
            dist < 2.65 || random() < 0.08,
          );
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

  const offset = Math.abs(seed) % styles.length;
  for (const rear of [false, true])
    for (const side of [-1, 1])
      for (const center of parcels)
        for (let j = -1; j <= 1; j++) {
          const id =
            (offset +
              j +
              1 +
              (center > 0 ? 3 : 0) +
              (side > 0 ? 6 : 0) +
              (rear ? 4 : 0)) %
            styles.length;
          building(center + j * 21, rear ? -side : side, id, rear);
        }
  const asphalt = surface.clone();
  for (const [collection, finish] of [
    [batches, surface],
    [streetMaterials, asphalt],
  ]) {
    const matrices = [...collection.values()].flat();
    const batch = new T.InstancedMesh(cube, finish, matrices.length);
    let index = 0;
    for (const [color, items] of collection)
      for (const m of items) {
        batch.setMatrixAt(index, m);
        batch.setColorAt(index++, new T.Color(color));
      }
    scene.add(batch);
    batch.castShadow = batch.receiveShadow = true;
  }
  for (const [color, geos] of staticPieces) {
    const obj = new T.Mesh(
      mergeGeometries(geos),
      color === glass ? glazing : material(color),
    );
    scene.add(obj);
    obj.receiveShadow = obj.castShadow = true;
  }
  // Simulate before revealing the scene. Bake only after the debris stops moving.
  function replay() {
    for (const { body, p, velocity, spin } of bodies) {
      body.setTranslation(p, true);
      body.setRotation(new T.Quaternion(), true);
      body.setLinvel(velocity, true);
      body.setAngvel(spin, true);
    }
  }
  replay();
  return {
    roadData,
    count: bodies.length,
    tilted,
    sitesOfInterest,
    async settle(progress = () => {}) {
      let frames = 0,
        quiet = 0,
        active = 0;
      while (quiet < 18) {
        world.step();
        frames++;
        active = 0;
        for (const piece of bodies) {
          const { body } = piece;
          if (piece.resting || body.isSleeping()) continue;
          // Guard thin splinters against tunnelling through the road during high-speed contacts.
          if (
            body.translation().y < -0.001 &&
            body.translation().y <
              roadData.elevation(body.translation().x, body.translation().z) -
                0.008
          ) {
            const pos = body.translation(),
              v = body.linvel();
            const points = piece.mesh.geometry.attributes.position;
            let bottom = Infinity;
            for (let k = 0; k < points.count; k++)
              bottom = Math.min(
                bottom,
                V()
                  .fromBufferAttribute(points, k)
                  .applyQuaternion(body.rotation()).y,
              );
            pos.y = roadData.elevation(pos.x, pos.z) + 0.002 - bottom;
            if (piece.recovered) {
              body.setTranslation(pos, true);
              body.setBodyType(R.RigidBodyType.Fixed, true);
              piece.resting = true;
              continue;
            }
            piece.recovered = true;
            v.y = Math.abs(v.y) * 0.08;
            body.setTranslation(pos, true);
            body.setLinvel(v, true);
          }
          const p = body.translation(),
            q = new T.Quaternion().copy(body.rotation());
          // Suppress persistent contact chatter only after sustained spatial rest.
          if (
            !piece.anchor ||
            piece.anchor.distanceTo(p) > 0.038 ||
            Math.abs(piece.spinRef.dot(q)) < 0.997
          ) {
            piece.anchor = V().copy(p);
            piece.spinRef = q;
            piece.since = frames;
          }
          if (frames - piece.since >= 24) {
            body.setBodyType(R.RigidBodyType.Fixed, true);
            piece.resting = true;
            continue;
          }
          active++;
        }
        quiet = active === 0 ? quiet + 1 : 0;
        if (frames % 6 === 0) {
          progress(active, frames);
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (frames > 1350) throw new Error(`Unsettled fragments: ${active}`);
      }
      const groups = new Map();
      let dropped = 0;
      for (const { mesh, body, p } of bodies) {
        mesh.position.copy(body.translation());
        mesh.quaternion.copy(body.rotation());
        mesh.updateMatrix();
        if (p.y - mesh.position.y > 1) dropped++;
        const key = mesh.material;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(mesh.geometry.applyMatrix4(mesh.matrix));
        scene.remove(mesh);
      }
      for (const [material, parts] of groups) {
        const ruins = new T.Mesh(mergeGeometries(parts), material);
        ruins.castShadow = ruins.receiveShadow = true;
        scene.add(ruins);
      }
      // Seat small spalls on the settled physical surface, including tilted slabs.
      const chips = new T.InstancedMesh(
        new T.DodecahedronGeometry(1),
        surface,
        bodies.length * 6,
      );
      let cursor = 0;
      for (const { mesh } of bodies) {
        if (mesh.position.y > 1.9) continue;
        for (let i = 0; i < 6; i++) {
          const pos = mesh.position.clone();
          pos.x += random() * 3 - 1.5;
          pos.z += random() * 3 - 1.5;
          pos.y += 1;
          const hit = world.castRayAndGetNormal(
            new R.Ray(pos, V(0, -1, 0)),
            4,
            true,
          );
          if (!hit || hit.normal.y < 0.63) continue;
          const size = 0.018 + random() ** 3 * 0.153;
          pos.y -= hit.timeOfImpact;
          dummy.position.copy(pos);
          dummy.quaternion.setFromUnitVectors(V(0, 1, 0), V().copy(hit.normal));
          dummy.rotateY(random() * 6.28);
          dummy.scale.set(size, size * 0.61, size * (0.55 + random()));
          dummy.updateMatrix();
          chips.setMatrixAt(cursor, dummy.matrix);
          chips.setColorAt(
            cursor++,
            new T.Color(0x84796f).multiplyScalar(0.36 + random() * 0.81),
          );
        }
      }
      chips.count = cursor;
      chips.castShadow = chips.receiveShadow = true;
      scene.add(chips);
      // Retain the settled street surface for windblown sheets, not the full physics world.
      const top = new Float32Array(721 * 73);
      for (let i = 0; i < 721; i++)
        for (let j = 0; j < 73; j++) {
          const ray = new R.Ray(V(i * 0.25 - 67, 6, j * 0.25 - 9), V(0, -1, 0));
          const hit = world.castRay(ray, 7, true);
          top[i * 73 + j] = hit ? Math.max(-0.048, 6 - hit.timeOfImpact) : 0;
        }
      roadData.surface = (x, z) => {
        const i = Math.round((x + 67) * 4),
          j = Math.round((z + 9) * 4);
        return i < 0 || i > 720 || j < 0 || j > 72 ? 0 : top[i * 73 + j];
      };
      world.free();
      bodies.length = 0;
      return { frames, dropped, active };
    },
  };
}
