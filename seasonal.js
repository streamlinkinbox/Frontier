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
  const basins = [];
  for (const offset of field.basins) {
    const geometry = new T.PlaneGeometry(314, 535, 252, 428),
      a = geometry.attributes.position,
      depths = [],
      distances = [],
      flows = [];
    for (let i = 0; i < a.count; i++) {
      const x = 185 + offset + a.getX(i),
        z = 105 - a.getY(i),
        d = shore(x, z);
      a.setZ(i, stage(z) - 3);
      depths.push(stage(z) - height(x, z));
      distances.push(d);
      flows.push(
        center(z, offset),
        Math.min(1, (stage(z - 1) - stage(z + 1)) * 7),
      );
    }
    geometry.setAttribute("bedDepth", new T.Float32BufferAttribute(depths, 1));
    geometry.setAttribute("bank", new T.Float32BufferAttribute(distances, 1));
    geometry.setAttribute("current", new T.Float32BufferAttribute(flows, 2));
    const pool = new Reflector(geometry, {
      textureWidth: 768,
      textureHeight: 480,
      multisample: 0,
      clipBias: 0.002,
    });
    pool.rotation.x = -Math.PI / 2;
    scene.add(pool);
    const m = pool.material;
    const reference = { value: 0 };
    Object.assign(m.uniforms, { time, rate, shift, reference });
    basins.push({ pool, reference, offset });
    m.vertexShader =
      "attribute float bedDepth;varying float depthBelow;uniform float reference;attribute float bank;attribute vec2 current;varying vec3 pond;varying vec3 reach;\n" +
      m.vertexShader
        .replaceAll(
          "vec4( position, 1.0 )",
          "vec4( position.xy,position.z-reference, 1.0 )",
        )
        .replace(
          "void main() {",
          "void main(){depthBelow=bedDepth;pond=(modelMatrix*vec4(position.xy,position.z-reference,1.)).xyz;reach=vec3(bank,current);",
        );
    m.fragmentShader = `uniform float time,rate,shift;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 pond,reach;varying float depthBelow;
 void main(){if(reach.x>9.)discard;
 float depth=max(0.,depthBelow+shift);
 vec3 eye=normalize(cameraPosition-pond);
 vec2 current=vec2(0.,rate*.78);vec2 q=pond.xz-current;
 // Dispersive capillary waves. Attenuate sub-pixel frequencies before reflecting the sky.
 float footprint=max(length(dFdx(q)),length(dFdy(q)));vec2 slope=vec2(0.);float amp=.029,k=2.83;vec2 dir=vec2(.24,.97);
 for(int i=0;i<11;i++){
 float a=k*dot(q,dir)-time*sqrt(9.81*k)+2.*sin(dot(pond.xz,dir.yx)*.53+time*.52)+1.43*sin(q.x*.74+q.y*.39+float(i));
 slope+=dir*cos(a)*amp*(1.-smoothstep(1.,4.6,footprint*k));dir=mat2(-.616,.788,-.788,-.616)*dir;k*=1.57;amp*=.91;
 }
 vec3 N=normalize(vec3(slope.x,1.,slope.y));float mu=max(.035,dot(eye,N));
 vec2 uv=vUv.xy/vUv.w+slope*.044;float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));vec3 reflected=mix(vec3(.48,.59,.64),texture2D(tDiffuse,uv).rgb,smoothstep(.0,.067,edge)*step(.0,vUv.w));
 float F=.022+.978*pow(1.-mu,5.);
 vec3 transmission=exp(-vec3(2.05,.93,.81)*depth/sqrt(.44+.56*mu*mu));
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec3 sand=vec3(.51,.359,.203)*(.9+.13*grain+.46*slope.y);
 vec3 water=mix(vec3(.009,.112,.126),sand,transmission);
 vec3 sun=normalize(vec3(-.92,.305,.23));float spec=pow(max(0.,dot(reflect(-eye,N),sun)),440.);
 vec3 color=mix(water,reflected,clamp(F+.073,.08,.94))+vec3(1.,.83,.65)*spec*1.6;
 color+=.019*(grain-.5)+.053*slope.x;float fog=1.-exp(-pow(distance(cameraPosition,pond)*.00186,2.));
 gl_FragColor=vec4(mix(color,vec3(.87,.57,.37),fog),1.);
 #include <colorspace_fragment>
 }`;
  }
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
    for (const { pool, reference, offset } of basins) {
      reference.value = stage(p.z) - 3;
      pool.position.set(185 + offset, 3 + reference.value + shift.value, 105);
      pool.visible =
        shift.value > -4.6 &&
        Math.abs(p.x - 185 - offset) < 900 &&
        Math.abs(p.z - 105) < 600;
    }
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
