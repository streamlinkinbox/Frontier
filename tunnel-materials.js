import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export function lighting(scene, renderer) {
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.43;
  room.dispose();
  pmrem.dispose();
  scene.fog = new T.FogExp2(0x434e5a, 0.004);
}
// Measurements per component, before batching, retain local edge wear at every joint.
export function measure(g) {
  g.computeBoundingBox();
  const pos = g.attributes.position,
    b = g.boundingBox,
    dist = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++)
    dist.setXYZ(
      i,
      pos.getX(i) - b.min.x,
      pos.getY(i) - b.min.y,
      pos.getZ(i) - b.min.z,
    );
  g.setAttribute("fromMin", dist);
  const size = b.getSize(new T.Vector3()),
    span = dist.clone();
  for (let i = 0; i < pos.count; i++) span.setXYZ(i, size.x, size.y, size.z);
  g.setAttribute("span", span);
}
const noise = `
varying vec3 surfacePos,localPos,partSize,faceAxis;
float grainHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
float grain(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(grainHash(i),grainHash(i+vec2(1,0)),u.x),mix(grainHash(i+vec2(0,1)),grainHash(i+1.),u.x),u.y);}
float scuff(vec2 p){vec2 cell=floor(p),f=fract(p)-.5;float seed=grainHash(cell);return (1.-smoothstep(.01,.065,abs(f.y+f.x*(seed-.5)*.56)))*(1.-smoothstep(.15,.5,abs(f.x)))*step(.68,seed);}
`;
export function finish(color, roughness, metalness) {
  const m = new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec3 fromMin,span;varying vec3 surfacePos,localPos,partSize,faceAxis;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 surfacePos=position;localPos=fromMin;partSize=span;faceAxis=abs(normal);`,
      );
    shader.fragmentShader =
      noise +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec3 margin=min(localPos,partSize-localPos);
 bool deck=faceAxis.y>.76&&surfacePos.y<.45;
 vec2 uv=faceAxis.y>.76?surfacePos.xz:(faceAxis.x>faceAxis.z?surfacePos.zy:surfacePos.xy);
 vec2 rim=faceAxis.y>.76?margin.xz:(faceAxis.x>faceAxis.z?margin.zy:margin.xy);
 float edge=max(0.,min(rim.x,rim.y));float pixel=max(.0001,length(fwidth(uv)));
 float wide=grain(uv*.69)*.59+grain(uv*2.4)*.27+grain(uv*7.3)*.14;
 float grit=grain(uv*86.)-.5;float fine=1.-smoothstep(.012,.075,pixel);
 float brushing=(grain(uv*vec2(2.,225.))-.5)*fine;
 float rub=(scuff(uv*vec2(2.4,19.))+scuff(mat2(.71,.7,-.7,.71)*uv*vec2(3.,26.)))*fine;
 float scratches=clamp(rub+smoothstep(.74,.94,wide+.18*grit)*.45,0.,1.);
 float seam=exp(-edge*13.);float worn=(1.-smoothstep(.001,.024+pixel*.35,edge))*smoothstep(.28,.7,wide+.45*grit);
 float grime=deck?seam*.36+.14*grain(uv*vec2(1.9,.32)):seam*.18+.16*grain(uv*vec2(9.,.64));
 if(deck)diffuseColor.rgb*=.73;
 float polish=deck?smoothstep(.25,.75,grain(uv*vec2(1.4,.21))):0.;
 diffuseColor.rgb*=vec3(.99,1.,1.025)*(1.08-grime+.36*(wide-.5)+.135*grit*fine+.16*brushing);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.49,.5),clamp(worn*.55+scratches*.28,0.,1.));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+.28*(wide-.5)+.22*grit*fine+.13*grime-.23*polish-.14*worn,.19,.92);`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
 metalnessFactor=mix(metalnessFactor,.88,worn);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec3 du=normalize(dFdx(vViewPosition)),dv=normalize(dFdy(vViewPosition));
 float micro=(grit*.032+brushing*.056+rub*.048)*fine+.034*wide+.24*worn;
 normal=normalize(normal+du*dFdx(micro)+dv*dFdy(micro));`,
        );
  };
  return m;
}
