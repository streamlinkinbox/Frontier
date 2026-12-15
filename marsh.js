import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
export function marsh(scene, cam, renderer, height, texture, rand) {
  const noise = texture(256, () => [
    rand() * 255,
    rand() * 255,
    rand() * 255,
    255,
  ]);
  const bed = texture(512, (u, v) => [
    255 *
      T.MathUtils.clamp(0.5 + height(u * 192 - 96, 100 - v * 408) * 0.5, 0, 1),
    0,
    0,
    255,
  ]);
  const time = { value: 0 },
    wet = { value: 0 },
    wake = { value: new T.Vector3(0, 0, -10) };
  const water = new Reflector(new T.PlaneGeometry(192, 408), {
    textureWidth: 768,
    textureHeight: 512,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      uniforms: {
        tDiffuse: { value: null },
        color: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 proj;varying vec3 p;
void main(){proj=textureMatrix*vec4(position,1.);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse,field,bed;uniform float time,wet;uniform vec3 wake;varying vec4 proj;varying vec3 p;
void main(){vec2 q=p.xz;float depth=max(0.,1.-2.*texture2D(bed,vec2(.5)+(q+vec2(0.,104.))*vec2(1./192.,-1./408.)).r);
vec2 wind=vec2(.24,.11)*time;
vec2 waves=texture2D(field,(q*4.+wind)/256.).rg+texture2D(field,(q*10.-wind*2.)/256.).gb-1.;
vec2 d=q-wake.xy;float r=length(d),age=time-wake.z;
waves+=d/(r+.01)*sin(21.*(r-age))*exp(-5.*abs(r-age)-age)*1.8;
vec3 view=normalize(cameraPosition-p);float fres=.09+.84*pow(1.-max(0.,view.y),3.);
vec3 reflection=texture2D(tDiffuse,clamp(proj.xy/proj.w+waves*vec2(.009,.023)*(.7+wet),.001,.999)).rgb;
vec3 mud=mix(vec3(.029,.019,.008),vec3(.001,.003,.002),1.-exp(-6.*depth));
vec3 col=mix(mud,reflection*vec3(.29,.34,.31),fres);
vec2 a=q+.025*sin(time*.6+q.yx)+waves*.016;
float patches=dot(vec3(texture2D(field,a*.006).r,texture2D(field,a*.025).g,texture2D(field,a*.12).b),vec3(.57,.28,.15));
float fleck=texture2D(field,a*.46).r;
float algae=smoothstep(.64,.72,patches+fleck*.12-depth*.31+.09);
col=mix(col,mix(vec3(.035,.061,.012),vec3(.25,.32,.062),fleck*patches),algae);
gl_FragColor=vec4(col,1.);}`,
    },
  });
  Object.assign(water.material.uniforms, {
    time,
    wet,
    wake,
    field: { value: noise },
    bed: { value: bed },
  });
  water.position.z = -104;
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  // Integrate extinction and in-scattering only up to the visible surface.
  const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    type: T.HalfFloatType,
  });
  const sun = scene.children.find((o) => o.isDirectionalLight);
  const towardSun = sun.position.clone().normalize();
  const visibility = { value: null },
    daylight = { value: 0 };
  const pass = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  pass.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: {
          time,
          wet,
          field: { value: noise },
          image: { value: rt.texture },
          depthMap: { value: rt.depthTexture },
          inv: { value: cam.projectionMatrixInverse },
          world: { value: cam.matrixWorld },
          visibility,
          daylight,
          sunMatrix: { value: sun.shadow.matrix },
          towardSun: { value: towardSun },
          lamp: { value: scene.children.find((o) => o.isPointLight).position },
        },
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 v;uniform sampler2D field,image,depthMap;uniform mat4 inv,world;uniform float time,wet;uniform vec3 lamp,towardSun;
uniform highp sampler2DShadow visibility;
uniform mat4 sunMatrix;
uniform float daylight;
float shafts(vec3 p,vec3 dir){
 vec3 uvw=(sunMatrix*vec4(p,1.)).xyz;
 float fade=1.-smoothstep(.39,.495,max(abs(uvw.x-.5),abs(uvw.y-.5)));
 float lit=texture(visibility,uvw+vec3(0.,0.,.00022));
 float forwardScatter=pow(max(dot(dir,towardSun),0.),3.);
 return fade*lit*daylight*(.21+.48*forwardScatter)*(1.-.44*wet);
}
void main(){vec4 end=inv*vec4(v*2.-1.,texture2D(depthMap,v).r*2.-1.,1.);vec3 ray=mat3(world)*end.xyz/end.w;float stepLen=min(length(ray),60.)/24.;vec3 dir=normalize(ray);vec3 scatter=vec3(0.);float trans=1.;float jitter=texture2D(field,gl_FragCoord.xy/256.).r;
for(int i=0;i<24;i++){vec3 p=world[3].xyz+dir*(float(i)+jitter)*stepLen;vec2 uv=(p.xz+vec2(.6,-.3)*p.y-vec2(time*.28,0.))/256.;float cloud=texture2D(field,uv*.65).r*.72+texture2D(field,uv*2.3).g*.28;
float bank=texture2D(field,(p.xz-vec2(time*.32,.0))/1450.).b;
float ceiling=.52+bank*1.7+cloud*.38;
float layer=1.-smoothstep(ceiling-.62,ceiling+.62,p.y);
float rho=.014+.022*wet+(.12+.19*wet)*layer*smoothstep(.18,.8,cloud)*(.22+bank);
float absorb=1.-exp(-rho*stepLen);vec3 delta=p-lamp;vec3 light=vec3(.091,.133,.105)+layer*vec3(.061,.082,.055)+vec3(.69,1.,.43)*7./(7.+dot(delta,delta));light+=vec3(1.,.94,.62)*shafts(p,dir);
scatter+=trans*absorb*light;trans*=1.-absorb;}
gl_FragColor=vec4(scatter+trans*texture2D(image,v).rgb,1.);
#include <colorspace_fragment>
}`,
      }),
    ),
  );
  return {
    water,
    time,
    wake,
    render() {
      // Recenter the shared canopy shadow map as the player travels downstream.
      if (
        !sun.shadow.map ||
        sun.target.position.distanceTo(cam.position) > 16
      ) {
        sun.target.position.copy(cam.position);
        sun.position.copy(cam.position).addScaledVector(towardSun, 88);
        renderer.shadowMap.needsUpdate = true;
      }
      daylight.value = T.MathUtils.smoothstep(sun.intensity, 0.56, 1.85);
      rt.setSize(renderer.domElement.width, renderer.domElement.height);
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      visibility.value = sun.shadow.map.depthTexture;
      renderer.setRenderTarget(null);
      renderer.render(pass, ortho);
    },
  };
}
