import * as T from "three";
// Independent strips share a circular vertex buffer. Each segment owns both ends.
export function wakes(scene, time, noise) {
  const capacity = 16384,
    g = new T.BufferGeometry(),
    data = new T.InterleavedBuffer(new Float32Array(capacity * 4 * 10), 10),
    indices = [];
  data.setUsage(T.DynamicDrawUsage);
  for (const [name, n, start] of [
    ["position", 3, 0],
    ["velocity", 3, 3],
    ["info", 4, 6],
  ])
    g.setAttribute(name, new T.InterleavedBufferAttribute(data, n, start));
  for (let i = 0; i < capacity * 4; i += 4)
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  g.setIndex(indices);
  g.setDrawRange(0, 0);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `attribute vec3 velocity;attribute vec4 info;uniform float time;varying vec4 wake;
 void main(){float age=max(0.,time-info.x);vec3 p=position+age*vec3(-1.65,1.25,.22*sin(position.y*.08+age*.14));
 vec3 side=normalize(cross(velocity,cameraPosition-p));p+=side*info.y*(info.z+age*.34);
 vec4 q=viewMatrix*vec4(p,1.);wake=vec4(info.y,info.w,age,-q.z);gl_Position=projectionMatrix*q;}`,
      fragmentShader:
        noise +
        `varying vec4 wake;void main(){float age=wake.z;if(age>25.)discard;
 float f=fb(vec2(wake.x*1.45,wake.y*.12-age*.16));float edge=1.-smoothstep(.05,.98,abs(wake.x)+(f-.5)*.7);
 float density=edge*(.28+.46*f)*(1.-smoothstep(2.,25.,age))*smoothstep(.5,6.,wake.w)*exp(-wake.w*wake.w*.000013);
 vec3 c=mix(vec3(.018,.023,.031),vec3(1.,.17,.016),exp(-age*4.)*edge);gl_FragColor=vec4(c,density);
 #include <colorspace_fragment>
 }`,
    }),
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  let count = 0;
  return {
    reset() {
      count = 0;
      g.setDrawRange(0, 0);
    },
    add(o, t) {
      const a = o.lastWake,
        b = {
          p: o.p.clone(),
          v: o.v.clone(),
          t,
          d: a ? a.d + a.p.distanceTo(o.p) : 0,
        };
      o.lastWake = b;
      if (!a) return;
      let i = (count++ % capacity) * 40;
      for (const { p, v, t, d } of [a, b])
        for (const side of [-1, 1]) {
          data.array.set(
            [
              p.x,
              p.y,
              p.z,
              v.x,
              v.y,
              v.z,
              t,
              side,
              Math.max(0.9, o.size * 1.35),
              d,
            ],
            i,
          );
          i += 10;
        }
      data.needsUpdate = true;
      g.setDrawRange(0, Math.min(count, capacity) * 6);
    },
  };
}
