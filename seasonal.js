import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
// Stage offsets are in metres relative to the surveyed wet-season waterline.
export function seasons(scene, field, height, time, button, initial) {
  const { stage, shore, center } = field,
    labels = ["AUTO", "HIGH", "LOW", "MUD", "DRY"];
  const shift = { value: 0 },
    dryness = { value: 0 },
    rate = { value: 1 };
  let mode = Math.max(0, labels.indexOf(initial?.toUpperCase()));
  const geometry = new T.PlaneGeometry(260, 520, 208, 416),
    a = geometry.attributes.position,
    distances = [],
    flows = [];
  for (let i = 0; i < a.count; i++) {
    const x = 185 + a.getX(i),
      z = 105 - a.getY(i),
      d = shore(x, z);
    a.setZ(i, stage(z) - 3);
    distances.push(d);
    flows.push(center(z), Math.min(1, (stage(z - 1) - stage(z + 1)) * 7));
  }
  geometry.setAttribute("bank", new T.Float32BufferAttribute(distances, 1));
  geometry.setAttribute("current", new T.Float32BufferAttribute(flows, 2));
  const pool = new Reflector(geometry, {
    textureWidth: 512,
    textureHeight: 320,
    multisample: 0,
    clipBias: 0.002,
  });
  pool.rotation.x = -Math.PI / 2;
  scene.add(pool);
  const m = pool.material;
  const reference = { value: 0 };
  Object.assign(m.uniforms, { time, rate, shift, reference });
  m.vertexShader =
    "uniform float reference;attribute float bank;attribute vec2 current;varying vec3 pond;varying vec3 reach;\n" +
    m.vertexShader
      .replaceAll(
        "vec4( position, 1.0 )",
        "vec4( position.xy,position.z-reference, 1.0 )",
      )
      .replace(
        "void main() {",
        "void main(){pond=(modelMatrix*vec4(position.xy,position.z-reference,1.)).xyz;reach=vec3(bank,current);",
      );
  m.fragmentShader = `uniform float time,rate,shift;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 pond,reach;
 void main(){if(reach.x>9.)discard;
 float f=pow(1.-abs(normalize(cameraPosition-pond).y),3.);
 float along=pond.z-rate*1.24;float across=pond.x-reach.y;
 vec2 q=vec2(mix(pond.x,across,reach.z),along);
 q+=.23*sin(q.yx*1.65+sin(q*.94));vec2 wave=vec2(0.);float amp=.64;
 for(int i=0;i<6;i++){wave+=amp*sin(q*vec2(2.31,4.37)+sin(q.yx*.87)+time*.37);q=mat2(1.29,-.83,.83,1.29)*q;amp*=.68;}
 float glint=pow(max(0.,wave.x*.53+wave.y*.26),7.);
 vec3 sky=texture2D(tDiffuse,vUv.xy/vUv.w+wave*.0035).rgb;
 float shallows=smoothstep(-5.,.9,reach.x-shift*3.4);
 vec3 water=mix(vec3(.009,.144,.151),vec3(.074,.326,.241),shallows)+.015*wave.x;
 float foam=smoothstep(.8,1.,sin(across*7.+.58*sin(along*2.)))*smoothstep(.49,1.,sin(along*1.72+sin(across*3.)));
 gl_FragColor=vec4(mix(water,sky,.22+.65*f)+.096*min(glint,1.)+.067*reach.z*foam,1.);
 #include <colorspace_fragment>
 }`;
  let travel = 0,
    previous = 0;
  function update(p) {
    const cycle = (1 - Math.cos((time.value * Math.PI) / 90)) * 0.5;
    shift.value = mode ? [0, 0.78, -1.16, -5, -5][mode] : 0.78 - 5.9 * cycle;
    dryness.value = mode
      ? +(mode === 4)
      : T.MathUtils.smoothstep(cycle, 0.86, 0.98);
    travel += (time.value - previous) * Math.max(0.08, 1 + shift.value * 0.29);
    previous = time.value;
    rate.value = travel;
    reference.value = stage(p.z) - 3;
    pool.position.set(185, 3 + reference.value + shift.value, 105);
    pool.visible =
      shift.value > -4.6 &&
      Math.abs(p.x - 185) < 480 &&
      Math.abs(p.z - 105) < 600;
    const status =
      shift.value > 0
        ? "HIGH"
        : shift.value > -4.55
          ? "LOW"
          : dryness.value > 0.6
            ? "DRY"
            : "MUD";
    button.textContent = `WATER · ${mode ? labels[mode] : "AUTO / " + status} ↻`;
  }
  function cycle() {
    mode = (mode + 1) % labels.length;
  }
  button.onclick = cycle;
  function level(x, z) {
    return shore(x, z) < 9 ? stage(z) + shift.value : -1e4;
  }
  function near(p) {
    const y = level(p.x, p.z);
    return y > height(p.x, p.z) + 0.04 && p.y < y + 2.15;
  }
  function muddy(p) {
    return (
      shore(p.x, p.z) < 2 &&
      height(p.x, p.z) > level(p.x, p.z) &&
      dryness.value < 0.6
    );
  }
  return { update, cycle, level, near, muddy, shift, dryness };
}
// Cell boundaries split the dried alluvium into irregular plates.
export const clay = `uniform float waterShift,dryness;
 float crack(vec2 p){vec2 id=floor(p),f=fract(p);float best=5.,next=5.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=vec2(float(i),float(j)),k=id+g;vec2 seed=fract(sin(vec2(dot(k,vec2(71.3,285.7)),dot(k,vec2(162.4,82.1))))*4381.37);vec2 u=g+.14+.72*seed-f;float d=dot(u,u);next=min(next,max(d,best));best=min(best,d);}return next-best;}`;
export const alluvium = `float base=3.+8.*(1.-smoothstep(-71.,78.,land.z))-6.*smoothstep(131.,273.,land.z);
 float flood=base-land.y;float mask=riverbed*(1.-smoothstep(.32,1.18,-flood));
 if(mask>.001){float wet=(1.-dryness)*(.53+.47*smoothstep(-.4,.35,flood+waterShift));vec3 mud=mix(vec3(.51,.31,.173),vec3(.117,.058,.034),wet);
 float seam=1.-smoothstep(.008,.058,crack(land.xz*3.2+.072*sin(land.zx*18.)));
 mud*=1.-seam*dryness*.76*(1.-smoothstep(16.,65.,dist));diffuseColor.rgb=mix(diffuseColor.rgb,mud*(.91+.17*grain),mask);}`;
