import * as T from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
// Integrate extinction and in-scattered light up to the first opaque surface.
export function weatherPass(
  renderer,
  scene,
  camera,
  seed,
  terrain,
  time,
  gust,
  tint,
  core,
  funnel,
) {
  const target = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthTexture: new T.DepthTexture(1, 1),
    }),
    screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const rand = createRng(seed + 123).float,
    volume = new T.Data3DTexture(
      Uint8Array.from({ length: 64 ** 3 }, () => rand() * 256),
      64,
      64,
      64,
    );
  volume.format = T.RedFormat;
  volume.minFilter = volume.magFilter = T.LinearFilter;
  volume.wrapS = volume.wrapT = volume.wrapR = T.RepeatWrapping;
  volume.needsUpdate = true;
  const floor = new T.DataTexture(
    terrain.h,
    terrain.size,
    terrain.size,
    T.RedFormat,
    T.FloatType,
  );
  floor.needsUpdate = true;
  const shader = new T.ShaderMaterial({
    uniforms: {
      time,
      gust,
      tint,
      core: { value: core },
      funnel,
      field: { value: volume },
      sand: { value: floor },
      image: { value: target.texture },
      depthTex: { value: target.depthTexture },
      inv: { value: camera.projectionMatrixInverse },
      world: { value: camera.matrixWorld },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;uniform float time,gust,funnel;uniform mat4 inv,world;uniform highp sampler3D field;uniform sampler2D depthTex,image,sand;uniform vec3 tint,core;
float noise3(vec3 q){return texture(field,q/64.).r;}
float turbulence(vec3 q){return .56*noise3(q)+.3*noise3(q*2.13)+.14*noise3(q*4.73);}
void main(){vec4 h=inv*vec4(v*2.-1.,texture2D(depthTex,v).r*2.-1.,1.);vec3 path=mat3(world)*h.xyz/h.w;vec3 dir=normalize(path);vec3 eye=world[3].xyz;
float limit=min(length(path),540.);float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec3 light=vec3(0.);float trans=1.;float ds=limit/64.;vec3 dust=mix(vec3(.84,.49,.237),tint,.34);
for(int i=0;i<64;i++){
 float d=(float(i)+jitter)*ds;vec3 p=eye+dir*d;vec3 q=p-vec3(time*13.,time*.8,-time*4.);
 float alt=max(0.,p.y-texture2D(sand,(p.xz/2.5+512.5)/1025.).r);
 float billows=turbulence(q*vec3(.028,.071,.025));float front=1.-smoothstep(-42.,35.,q.x-q.z*.32+sin(q.z*.021)*38.-184.+(billows-.5)*230.);
 float air=gust*(.001+.012*billows*billows+.023*front)*exp(-alt*.021)+gust*.032*exp(-alt*.14)*billows;
 vec3 offset=p-core;float y=offset.y;float ht=clamp(y/157.,0.,1.);vec2 r=offset.xz-ht*vec2(27.+14.*sin(5.*ht+time*.52),17.*cos(6.*ht+time*.61));
 float radius=length(r),width=8.+11.*ht+42.*pow(ht,5.)+14.*exp(-max(y,0.)*.16);
 float turn=time*(1.7-ht*.94)-y*.046;float a=cos(turn),b=sin(turn);vec2 spin=mat2(a,b,-b,a)*r;
 float eddy=turbulence(vec3(spin.x,y-time*8.,spin.y)*.094);float wall=radius/width+(.5-eddy)*.65;
 float vortex=funnel*(1.-smoothstep(.6,1.36,wall))*(.6+.4*smoothstep(.12,.5,wall))*smoothstep(-14.,2.,y)*(1.-smoothstep(138.,175.,y))*(.072+.19*eddy);
 vortex+=funnel*.034*exp(-abs(y-149.)*.048-radius*.008)*billows;
 float sigma=air+vortex;vec3 shade=dust*(.37+.48*billows+.19*ht);vec3 swirl=dust*(.13+.42*eddy+.22*clamp(-r.x/width,-1.,1.));
 float opacity=1.-exp(-sigma*ds);light+=trans*opacity*mix(shade,swirl,vortex/max(.00001,sigma));trans*=1.-opacity;if(trans<.009)break;
}
gl_FragColor=vec4(light+trans*texture2D(image,v).rgb,1.);
#include <colorspace_fragment>
}`,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  return () => {
    if (gust.value < 0.005 && funnel.value < 0.005) {
      renderer.render(scene, camera);
      return;
    }
    target.setSize(renderer.domElement.width, renderer.domElement.height);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
  };
}
