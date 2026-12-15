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
 varying float seed;
 void main(){
   float age=max(0.,time-info.x);
   seed=info.w;
   float spread=1.-exp(-age*.21);
   vec3 p=position+age*vec3(-1.65,1.25,.18);
   p.xz+=spread*vec2(2.2*sin(position.y*.09+age*.23+seed),1.4*sin(position.x*.12+age*.21));
   vec3 side=normalize(cross(velocity,cameraPosition-p));
   float width=info.z*(1.15+spread*1.6)+age*.22;
   p+=side*info.y*width;
   vec4 q=viewMatrix*vec4(p,1.);
   wake=vec4(info.y,dot(position,normalize(velocity)),age,-q.z);
   gl_Position=projectionMatrix*q;}`,
      fragmentShader: noise +
        `varying vec4 wake;varying float seed;
 void main(){
   float age=wake.z;
   if(age>22.)discard;
   float spread=1.-exp(-age*.3);
   vec2 uv=vec2(wake.x*1.7+seed,wake.y*.19-age*.16);
   float curl=fb(uv*.66+vec2(age*.09,seed))-.52;
   float billow=fb(uv*1.9+vec2(curl*2.7,age*.22));
   float x=wake.x+curl*(.24+.59*spread);
   float plume=.61-abs(x)+(billow-.54)*.92;
   float mask=smoothstep(-.18,.28,plume)*(1.-smoothstep(.64,1.,abs(wake.x)));
   float density=mask*mix(.89,.13,spread)*smoothstep(.28,.69,billow+.14)*(1.-smoothstep(7.,22.,age));
   density*=smoothstep(3.,18.,wake.w)*exp(-wake.w*wake.w*.000021);
   vec3 c=mix(vec3(.007,.011,.018),vec3(.085,.102,.125),smoothstep(.44,.94,billow+.19*x));
   c+=vec3(1.,.14,.012)*exp(-age*7.-abs(x)*7.);
   gl_FragColor=vec4(c,density);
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
          d: a ? a.d : (t * 17.3) % 53,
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
