import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ============================================================================
   Post chain: HDR render -> bloom -> grade (vignette, chromatic aberration,
   film grain, cold storm grade, water droplets on the lens) -> tonemap.
   ========================================================================== */

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uVignette: { value: 1.0 },
    uGrain: { value: 0.018 },
    uAberration: { value: 0.0016 },
    uWet: { value: 0.0 },
    uAspect: { value: 1.7 },
    uShake: { value: 0.0 },
    uSat: { value: 1.02 },
    uLift: { value: new THREE.Color(0.008, 0.017, 0.026) },
    uGain: { value: new THREE.Color(1.03, 1.0, 0.97) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime,uFlash,uVignette,uGrain,uAberration,uWet,uAspect,uShake,uSat;
    uniform vec3 uLift,uGain;

    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<4;i++){s+=vnoise(p)*a;p*=2.03;a*=0.5;}return s;}

    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c,c);

      // barrel-ish lens distortion + subtle handheld drift
      vec2 duv = uv + c * r2 * 0.012;
      duv += vec2(sin(uTime*0.7)*0.0006, cos(uTime*0.53)*0.0007) * uShake;

      // chromatic aberration scales with radius
      vec2 off = c * uAberration * (1.0 + r2*3.0);
      vec3 col;
      col.r = texture2D(tDiffuse, duv + off).r;
      col.g = texture2D(tDiffuse, duv).g;
      col.b = texture2D(tDiffuse, duv - off).b;

      // --- lens water droplets ------------------------------------------
      if (uWet > 0.001) {
        vec2 g = uv * vec2(uAspect,1.0) * 9.0;
        float d = 0.0;
        for (int i=0;i<3;i++){
          float n = fbm(g * (1.0 + float(i)*0.7) + vec2(float(i)*3.1, uTime*0.03));
          d = max(d, smoothstep(0.62, 0.86, n) * (1.0 - float(i)*0.22));
        }
        // refract through the droplet plus a wet sheen
        vec3 refr = texture2D(tDiffuse, duv + (c * d * 0.06)).rgb;
        col = mix(col, refr * 1.06 + 0.02, d * uWet * 0.65);
        // droplets darken edges toward the top of frame (rain running down)
        float streak = smoothstep(0.5,1.0, fbm(vec2(uv.x*60.0, uv.y*3.0 - uTime*0.7))) * smoothstep(0.35,0.0,uv.y);
        col *= 1.0 - streak * 0.12 * uWet;
      }

      // --- grade ---------------------------------------------------------
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(l), col, uSat);
      col = col * uGain + uLift * (1.0 - l);
      // cool the shadows, warm the speculars a touch
      col.b *= 1.03 + (1.0-l)*0.05;
      col.r *= 0.99;
      // gentle S-curve contrast
      col = clamp(col, 0.0, 4.0);
      col = col*col*(3.0-2.0*clamp(col,0.0,1.0))*0.35 + col*0.65;

      // lightning lift
      col += vec3(0.10,0.13,0.19) * uFlash;

      // vignette
      float vig = smoothstep(0.95, 0.28, sqrt(r2)*1.32);
      col *= mix(1.0, vig, uVignette);

      // grain
      float g2 = hash(uv * vec2(1920.0,1080.0) + fract(uTime)*97.0);
      col += (g2 - 0.5) * uGrain;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function buildPost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.42, 0.75, 0.72);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  grade.uniforms.uAspect.value = size.x / size.y;
  composer.addPass(grade);

  const output = new OutputPass();
  composer.addPass(output);

  return { composer, bloom, grade, renderPass };
}
