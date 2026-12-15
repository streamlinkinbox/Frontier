import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { createNoise2D } from "simplex-noise";
export function streetLife(scene, seed, { surface }) {
  const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    noise = createNoise2D(rand),
    time = { value: 0 };
  // One common waterline below grade. The asphalt surface clips each depression.
  const water = new Reflector(new T.PlaneGeometry(226, 178), {
    textureWidth: 640,
    textureHeight: 384,
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 screen;varying vec3 p;void main(){screen=textureMatrix*vec4(position,1.);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec4 screen;varying vec3 p;uniform sampler2D tDiffuse;uniform float time;void main(){vec2 q=screen.xy/screen.w;vec2 u=p.xz;
 float ripples=sin(u.x*18.+sin(u.y*23.+time)+time)*sin(u.y*41.+u.x*15.-time*2.);
 float s=sin(u.x*4.+sin(u.y*6.))+sin(u.y*9.+u.x*3.);
 float fresnel=pow(1.-normalize(cameraPosition-p).y,4.);
 vec3 dirt=mix(vec3(.035,.022,.011),vec3(.122,.075,.034),.45+.19*s+.06*ripples);
 gl_FragColor=vec4(mix(dirt,texture2D(tDiffuse,q+vec2(.001,.003)*ripples).rgb,.21+fresnel*.67),1.);
 #include <colorspace_fragment>
}`,
    },
  });
  water.material.uniforms.time = time;
  water.rotation.x = -Math.PI / 2;
  water.position.set(18, -0.048, 0);
  scene.add(water);
  // Torn sheets: fixed-step Verlet nodes with edge, shear and bending constraints.
  const sheets = [],
    verts = [],
    indices = [],
    colors = [];
  for (let k = 0; k < 48; k++) {
    const x = k === 0 ? 3 : rand() * 140 - 55,
      z = rand() * 12 - 6,
      scale = 0.6 + rand() * 0.6,
      base = verts.length / 3,
      points = [],
      links = [];
    const link = (i, j, weight = 1) =>
      links.push([
        points[i],
        points[j],
        points[i].p.distanceTo(points[j].p),
        weight,
      ]);
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 4; col++) {
        const p = new T.Vector3(
            x + col * 0.065 * scale,
            0.07 + 0.02 * Math.sin(row) + 0.015 * col,
            z + row * 0.058 * scale + rand() * 0.008,
          ),
          i = points.length;
        points.push({ p, old: p.clone() });
        verts.push(...p.toArray());
        const shade = 0.44 + rand() * 0.18;
        colors.push(shade, shade * 0.91, shade * 0.72);
        if (col) link(i, i - 1);
        if (row) link(i, i - 4);
        if (col > 1) link(i, i - 2, 0.34);
        if (row > 1) link(i, i - 8, 0.34);
        if (col && row) {
          link(i, i - 5);
          link(i - 1, i - 4);
          const n = base + i;
          indices.push(n - 5, n - 1, n, n - 5, n, n - 4);
        }
      }
    sheets.push({ points, links });
  }
  const paper = new T.BufferGeometry();
  paper.setIndex(indices);
  const pos = new T.Float32BufferAttribute(verts, 3);
  paper.setAttribute("position", pos);
  paper.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const pile = new T.Mesh(
    paper,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  pile.frustumCulled = false;
  pile.castShadow = pile.receiveShadow = true;
  scene.add(pile);
  const vel = new T.Vector3(),
    delta = new T.Vector3();
  let elapsed = 0,
    t = 0;
  function step() {
    t += 1 / 60;
    for (const { points, links } of sheets) {
      const root = points[0].p,
        gust = Math.max(
          0,
          noise(root.x * 0.17 - t * 0.61, root.z * 0.16) + 0.12,
        ),
        wet = surface(root.x, root.z) < -0.04 && root.y < 0.025;
      for (const { p, old } of points) {
        vel.subVectors(p, old).multiplyScalar(wet ? 0.64 : 0.975);
        old.copy(p);
        const curl = noise(p.x * 2 - t, p.z * 3 + t);
        p.add(vel);
        p.x += (gust * 6 + curl * 2) / 3600;
        p.z += (curl * gust) / 950;
        p.y +=
          ((wet ? 0 : gust * (14 + curl * 10)) -
            9.81 -
            8 * Math.max(0, p.y - 1)) /
          3600;
      }
      for (let pass = 0; pass < 5; pass++) {
        for (const [a, b, len, w] of links) {
          delta.subVectors(a.p, b.p);
          delta.multiplyScalar(
            0.5 * w * (1 - len / Math.max(0.00001, delta.length())),
          );
          a.p.sub(delta);
          b.p.add(delta);
        }
        for (const { p, old } of points) {
          const ground = surface(p.x, p.z) + 0.008;
          if (p.y < ground) {
            p.y = ground;
            old.x += (p.x - old.x) * 0.38;
            old.z += (p.z - old.z) * 0.38;
          }
        }
      }
    }
  }
  return (dt, now) => {
    time.value = now;
    elapsed += dt;
    while (elapsed >= 1 / 60) {
      step();
      elapsed -= 1 / 60;
    }
    let i = 0;
    for (const { points } of sheets)
      for (const { p } of points) pos.setXYZ(i++, p.x, p.y, p.z);
    pos.needsUpdate = true;
    paper.computeVertexNormals();
  };
}
