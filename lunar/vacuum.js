import * as T from "three";
import catalog from "./stars.json";
// Fixed near-side vista. Rotate the entire catalogue into a common local frame.
export function vacuum(sky, light, noise) {
  const rad = Math.PI / 180,
    positions = [],
    photometry = [];
  const frame = new T.Quaternion().setFromUnitVectors(
    new T.Vector3(1, 0, 0),
    light,
  );
  for (const [ra, dec, mag, colour] of catalog) {
    const a = ra * rad,
      b = dec * rad;
    const v = new T.Vector3(
      Math.cos(a) * Math.cos(b),
      Math.sin(b),
      -Math.sin(a) * Math.cos(b),
    ).applyQuaternion(frame);
    positions.push(...v.multiplyScalar(4400).toArray());
    photometry.push(mag, colour);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("photometry", new T.Float32BufferAttribute(photometry, 2));
  const stars = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec2 photometry;varying vec3 tint;varying float power;
 void main(){float m=photometry.x;float bv=photometry.y;
 tint=mix(vec3(.62,.78,1.),vec3(1.,.98,.93),smoothstep(-.28,.52,bv));tint=mix(tint,vec3(1.,.62,.37),smoothstep(.53,1.8,bv));
 power=clamp(pow(10.,-.125*(m-2.8)),.14,1.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=2.4+4.2*power;}`,
      fragmentShader: `varying vec3 tint;varying float power;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,power*(exp(-d*d*31.)+.17*exp(-d*d*11.)));}`,
    }),
  );
  sky.add(stars);
  // The photosphere subtends 0.53 degrees. Glare is optical, not atmospheric scattering.
  const sun = new T.Mesh(
    new T.PlaneGeometry(1400, 1400),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 q;void main(){q=position.xy/14.34;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q;void main(){float d=length(q);float aa=max(fwidth(d),.01);float disk=1.-smoothstep(1.-aa*.5,1.+aa*.5,d);
 float spike=exp(-min(abs(q.x),abs(q.y))*5.)*exp(-.17*d);
 float halo=.58*exp(-.46*d)+.135*exp(-.083*d)+.27*spike;
 gl_FragColor=vec4(vec3(1.,.975,.91),min(1.,disk+halo)*(1.-smoothstep(30.,47.,d)));}`,
    }),
  );
  sun.position.copy(light).multiplyScalar(3100);
  sun.lookAt(0, 0, 0);
  sky.add(sun);
  const map = new T.TextureLoader().load(
    new URL("./earth.jpg", import.meta.url).href,
  );
  map.colorSpace = T.SRGBColorSpace;
  const earth = new T.Mesh(
    new T.SphereGeometry(43.1, 80, 48),
    new T.ShaderMaterial({
      uniforms: { surface: { value: map }, sunward: { value: light } },
      vertexShader: `varying vec2 st;varying vec3 normalW,eye;void main(){st=uv;normalW=mat3(modelMatrix)*normal;vec4 world=modelMatrix*vec4(position,1.);eye=cameraPosition-world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader:
        noise +
        `uniform sampler2D surface;uniform vec3 sunward;varying vec3 normalW,eye;varying vec2 st;
 void main(){vec3 N=normalize(normalW);float angle=max(dot(N,normalize(eye)),0.);float day=dot(N,sunward);vec2 p=st*vec2(36.,18.);float clouds=fb(p+fb(p*2.)*1.7);
 vec3 c=mix(texture2D(surface,st).rgb,vec3(.95),smoothstep(.48,.75,clouds));c=(c+vec3(.008,.04,.11))*(.028+1.65*max(0.,day));c+=vec3(.11,.37,.75)*pow(1.-angle,3.)*smoothstep(-.22,.22,day);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  earth.position.set(0.48, 0.34, -1).setLength(2600);
  earth.rotation.set(0.12, -1.6, -0.35);
  sky.add(earth);
  return { stars, earth, sun };
}
