import * as T from "three";
const V = (...a) => new T.Vector3(...a),
  { sin, cos, PI } = Math;
// Raycast real surfaces, including transformed and instanced triangle meshes.
export function anchors(objects, origin, directions, limit = 50) {
  const ray = new T.Raycaster();
  ray.far = limit;
  for (const obj of objects) obj.updateWorldMatrix(true, true);
  const points = [];
  for (const d of directions) {
    ray.set(origin, d.clone().normalize());
    const hit = ray.intersectObjects(objects, true)[0];
    if (hit) points.push(hit.point);
  }
  return points;
}
export function spunSilk(scene, random) {
  const r = random,
    webs = [],
    time = { value: 0 };
  function fabric(g, opacity) {
    const mat = new T.ShaderMaterial({
      uniforms: { time, alpha: { value: opacity } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 st; varying vec3 N,P;uniform float time;void main(){st=uv;P=position;N=normal;vec3 v=P+N*(.026*sin(time*1.62+P.x+P.y)*sin(uv.y*3.14159));gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
      fragmentShader: `varying vec2 st;varying vec3 N,P;uniform float alpha;
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 p=st*vec2(19.,8.);p+=.52*vec2(noise(p),noise(p*1.3));float nap=noise(p*1.3)*.48+noise(p*3.7)*.32+noise(p*12.)*.2;
 float fibers=noise(p*vec2(88.,.53))*.43+noise(p*vec2(1.2,74.))*.22+noise(p*vec2(17.,1.3))*.35;
 float rim=pow(1.-abs(dot(normalize(cameraPosition-P),normalize(N))),2.);float a=alpha*smoothstep(.19,.55,nap)*(.25+fibers+.4*rim);float fade=1.-smoothstep(23.,56.,distance(P,cameraPosition));
 gl_FragColor=vec4(vec3(.62,.71,.79)*(.42+.53*nap+.38*rim)*mix(.085,1.,smoothstep(.04,.66,st.y)),min(.9,a*fade));
 #include <colorspace_fragment>
 }`,
    });
    return new T.Mesh(g, mat);
  }
  function weave(point, closed, opacity, filaments, trigger) {
    const group = new T.Group(),
      g = new T.PlaneGeometry(1, 1, 128, 64),
      v = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < v.count; i++)
      v.setXYZ(i, ...point(uv.getX(i), uv.getY(i)).toArray());
    g.computeVertexNormals();
    group.add(fabric(g, opacity));
    const positions = [];
    for (let j = 0; j < filaments; j++) {
      const a = r(),
        b = r(),
        t0 = j % 3 ? 0 : r(),
        len = j % 3 ? 1 : (1 - t0) * r(),
        drift = (r() - 0.5) * (j % 3 ? 0.14 : 0.64);
      let prev;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          u = a + drift * t + 0.007 * sin(t * 9 + b * 13),
          p = point(
            closed ? (u + 1) % 1 : T.MathUtils.clamp(u, 0, 1),
            t0 + len * t,
          );
        p.y += sin(t * PI) * (0.19 * b - 0.12);
        if (prev) positions.push(...prev.toArray(), ...p.toArray());
        prev = p;
      }
    }
    const lines = new T.BufferGeometry();
    lines.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    group.add(
      new T.LineSegments(
        lines,
        new T.LineBasicMaterial({
          color: 0xe2f1ff,
          transparent: true,
          opacity: opacity * 0.187,
          depthWrite: false,
        }),
      ),
    );
    scene.add(group);
    webs.push({ group, trigger });
    return group;
  }
  // The throat continues backwards into the dark recess; radial threads widen into a sheet.
  function funnel(center, radius, edge, depth) {
    if (edge.length < 4) return;
    const path = new T.CatmullRomCurve3(edge, true);
    return weave(
      (u, t) => {
        const a = u * PI * 2,
          f = radius * (0.64 + 0.36 * t + 0.038 * sin(5 * a + t * 3)),
          lip = center
            .clone()
            .add(
              V(
                f * cos(a),
                f * sin(a) * 0.89,
                depth * (t - 1) + 0.27 * sin(3 * a + t * 4),
              ),
            );
        const k = t ** 3;
        lip.lerp(path.getPoint(u), k);
        lip.y -= 1.16 * sin(k * PI);
        lip.z += 0.28 * sin(PI * t) * sin(a * 6 + 0.7);
        return lip;
      },
      true,
      0.78,
      1350,
    );
  }
  function sheet(a, b, c, d, sag = 1, trigger = null) {
    return weave(
      (u, t) => {
        const p = a.clone().lerp(b, u).lerp(c.clone().lerp(d, u), t);
        p.y -= sag * (sin(u * PI) + 0.61 * sin(PI * t));
        p.z += 0.13 * sin(u * PI * 5) * sin(PI * t);
        return p;
      },
      false,
      0.375,
      179,
      trigger,
    );
  }
  function cable(a, b, sag = 0.4) {
    const vertices = [];
    for (let j = 0; j < 16; j++) {
      const offset = r() * 0.095;
      for (let i = 0; i < 20; i++)
        for (let k = 0; k < 2; k++) {
          const t = (i + k) / 20,
            p = a.clone().lerp(b, t);
          p.y -= (sag + offset) * sin(t * PI);
          p.z += offset * sin(PI * t);
          vertices.push(...p.toArray());
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    const line = new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        color: 0xdbe4ec,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    scene.add(line);
    return line;
  }
  return { funnel, sheet, cable, webs, update: (t) => (time.value = t) };
}
// Dragline between a fixed anchor and the moving spinnerets. Pinned Verlet
// particles retain slack as the spider changes direction; wind bends loose silk.
export function dragline(scene, start, ground) {
  const count = 42,
    nodes = Array.from({ length: count }, () => start.clone()),
    old = nodes.map((a) => a.clone());
  const geometry = new T.BufferGeometry(),
    attr = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("position", attr);
  const thread = new T.Line(
    geometry,
    new T.LineBasicMaterial({
      color: 0xf6f5ed,
      transparent: true,
      opacity: 0.78,
    }),
  );
  thread.frustumCulled = false;
  scene.add(thread);
  let length = 0;
  return (tip, t, dt) => {
    const dist = tip.distanceTo(start);
    length = Math.max(dist * 1.012, length - dt * 1.6);
    nodes[count - 1].copy(tip);
    for (let i = 1; i < count - 1; i++) {
      const a = nodes[i],
        v = a.clone().sub(old[i]);
      old[i].copy(a);
      a.addScaledVector(v, 0.956);
      a.y -= dt * dt * 3.5;
      a.x += dt * dt * sin(t + i * 0.074);
      a.y = Math.max(a.y, ground(a.x, a.z) + 0.03);
    }
    for (let pass = 0; pass < 9; pass++)
      for (let i = 1; i < count; i++) {
        const a = nodes[i - 1],
          b = nodes[i],
          d = b.clone().sub(a),
          l = d.length();
        if (l <= length / (count - 1)) continue;
        d.multiplyScalar(0.5 * (1 - length / (count - 1) / l));
        if (i !== 1) a.add(d);
        if (i !== count - 1) b.sub(d);
      }
    nodes.forEach((v, i) => attr.setXYZ(i, ...v.toArray()));
    attr.needsUpdate = true;
  };
}
