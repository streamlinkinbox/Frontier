import { parser } from '@shaderfrog/glsl-parser';
import { shared, injectCaustics } from '../src/core/materials.js';
import * as THREE from 'three';

const shaders = {};

// capture the shaders generated at runtime via onBeforeCompile
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
injectCaustics(mat, 1);
const fakeShader = {
  uniforms: {},
  vertexShader: `#include <common>
void main() {
  #include <beginnormal_vertex>
  #include <begin_vertex>
}`,
  fragmentShader: `#include <common>
void main() {
  vec4 diffuseColor = vec4(1.0);
  #include <tonemapping_fragment>
}`,
};
// simple include expander for the chunks we inject (the rest is validated by three itself)
mat.onBeforeCompile(fakeShader);
shaders.causticVert = fakeShader.vertexShader;
shaders.causticFrag = fakeShader.fragmentShader;

const style = (m) => m;
// inline the three.js chunks referenced so the parser sees complete GLSL
const expand = (src) => src
  .replace(/#include <common>/g, `
    #define PI 3.141592653589793
    precision highp float;
    uniform mat4 modelMatrix;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    uniform mat3 normalMatrix;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    attribute vec3 color;
  `)
  .replace(/#include <beginnormal_vertex>/g, 'vec3 objectNormal = vec3(normal);')
  .replace(/#include <begin_vertex>/g, 'vec3 transformed = vec3(position);')
  .replace(/#include <tonemapping_fragment>/g, 'gl_FragColor.rgb = gl_FragColor.rgb;');

for (const [name, src] of Object.entries(shaders)) {
  const glsl = expand(src);
  try {
    parser.parse(glsl);
    console.log('OK  ', name);
  } catch (e) {
    console.log('FAIL', name, e.message.split('\n')[0]);
    console.log(glsl.split('\n').slice(0, 40).join('\n'));
  }
}
