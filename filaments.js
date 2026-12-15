import * as T from "three";
// Camera-facing silk with an analytic coverage profile. Widths are in world units.
export function filaments(scene) {
  const positions = [],
    tangent = [],
    data = [],
    indices = [];
  function lay(points, width, opacity = 1) {
    const dir = new T.Vector3();
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        n = positions.length / 3;
      dir
        .subVectors(
          points[Math.min(i + 1, points.length - 1)],
          points[Math.max(0, i - 1)],
        )
        .normalize();
      for (const side of [-1, 1]) {
        positions.push(p.x, p.y, p.z);
        tangent.push(dir.x, dir.y, dir.z);
        data.push(side, width, opacity);
      }
      if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    for (const [key, list] of Object.entries({
      position: positions,
      axis: tangent,
      fiber: data,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(list, 3));
    g.setIndex(indices);
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { height: { value: 1 } },
      vertexShader: `
attribute vec3 axis,fiber;uniform float height;varying float across,alpha,shine;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 t=mat3(modelViewMatrix)*axis;vec3 eye=normalize(-p.xyz);vec3 normal=cross(eye,t);float px=max(.000001,-2.*p.z/(height*projectionMatrix[1][1]));float radius=max(px*1.1,fiber.y);p.xyz+=normal/max(length(normal),.0001)*fiber.x*radius;across=fiber.x;alpha=fiber.z*fiber.y/radius;vec3 h=normalize(eye+mat3(viewMatrix)*normalize(vec3(-.4,.8,.3)));shine=pow(max(0.,1.-pow(abs(dot(t,h)),2.)),14.);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float across,alpha,shine;void main(){float profile=1.-smoothstep(.04,1.,abs(across));gl_FragColor=vec4(vec3(.54,.69,.78)+shine*.55,profile*alpha*(.66+.34*shine));
#include <colorspace_fragment>
}`,
    });
    const o = new T.Mesh(g, m);
    o.onBeforeRender = (renderer) =>
      (m.uniforms.height.value = renderer.domElement.height);
    scene.add(o);
  }
  return { lay, finish };
}
