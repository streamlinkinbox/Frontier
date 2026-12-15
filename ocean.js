import * as T from "three";
// Incommensurate deep-water waves. Return elevation and both analytical derivatives.
const waves = `uniform float time;
vec3 swell(vec2 x){
 vec3 w=vec3(0.); float k=.46;float amp=.157;vec2 dir=vec2(.92,.392);
 for(int i=0;i<16;i++){
 float a=dot(x,dir)*k-time*sqrt(9.81*k)+float(i)*4.34;
 w+=amp*vec3(sin(a),cos(a)*k*dir);
 dir=mat2(-.736,.677,-.677,-.736)*dir;k*=1.348;amp*=.661;
 }return w;
}`;
export function ocean(scene, time, player) {
  const origin = { value: new T.Vector2() },
    uniforms = { time, origin };
  const surface = new T.Mesh(
    new T.PlaneGeometry(300, 420, 390, 550).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexShader:
        waves +
        `varying vec3 point;void main(){point=(modelMatrix*vec4(position,1.)).xyz;point.y+=swell(point.xz).x;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}`,
      fragmentShader:
        waves +
        `varying vec3 point;void main(){vec3 view=normalize(point-cameraPosition);vec2 grad=swell(point.xz).yz;
 vec3 normal=normalize(vec3(grad.x,-1.,grad.y));float mu=max(0.,dot(-view,normal));
 float transmission=smoothstep(.645,.693,mu);vec3 sky=refract(view,normal,1.333);
 float sun=max(0.,dot(sky,normalize(vec3(14.,47.,-14.))));
 vec3 skylight=mix(vec3(.24,.62,.76),vec3(.77,1.,.96),max(0.,sky.y))+vec3(1.,.94,.73)*(pow(sun,32.)*.8+pow(sun,480.)*5.);
 vec3 reflection=vec3(.009,.092,.117)*(1.+grad.x*.85+grad.y*.48);
 vec3 light=mix(reflection,skylight,transmission);float dist=length(point-cameraPosition);
 gl_FragColor=vec4(mix(vec3(.008,.154,.201),light,exp(-dist*.033)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  surface.position.set(0, 21, -65);
  surface.onBeforeRender = () => {
    surface.position.z = player.z;
    surface.updateMatrixWorld();
  };
  surface.frustumCulled = false;
  scene.add(surface);
  // Project sunlight through displaced water. Add flux from overlapping folds;
  // fragment derivatives measure compression of each refracted triangle.
  const target = new T.WebGLRenderTarget(1024, 1024, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const light = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sheet = new T.Mesh(
    new T.PlaneGeometry(78, 78, 360, 360),
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        waves +
        `uniform vec2 center;varying vec2 source;void main(){source=position.xy+center;vec3 w=swell(source);vec3 n=normalize(vec3(-w.y,1.,-w.z));vec3 ray=refract(normalize(vec3(-14.,-47.,14.)),n,.75);vec2 hit=source+(21.+w.x)*ray.xz/(-ray.y);gl_Position=vec4((hit-center)/31.,0.,1.);}`,
      fragmentShader: `varying vec2 source;void main(){vec2 dx=dFdx(source),dy=dFdy(source);float energy=abs(dx.x*dy.y-dx.y*dy.x)*272.78;gl_FragColor=vec4(vec3(min(energy,5.)),1.);}`,
    }),
  );
  sheet.material.uniforms.center = origin;
  sheet.frustumCulled = false;
  light.add(sheet);
  return {
    origin,
    map: { value: target.texture },
    render(renderer) {
      origin.value.set(
        Math.round(player.x / 4) * 4,
        Math.round(player.z / 4) * 4,
      );
      renderer.setRenderTarget(target);
      renderer.render(light, cam);
    },
  };
}
