import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { abyssUniforms } from './abyssShading';

/**
 * Post chain for the level.
 *
 * Underwater look, in order: bloom for the surface web and the eel discharges, then a composite pass
 * that adds depth-tinted god rays through screen space, a subtle radial vignette, chromatic fringe at
 * the corners, and a final grade that lifts the teal in the shadows and warms the highlights.
 */

export const GodRayShader: {
  uniforms: Record<string, THREE.IUniform>;
  vertexShader: string;
  fragmentShader: string;
} = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.85) },
    uIntensity: { value: 0.55 },
    uAspect: { value: 1.0 },
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0xffe6b8) },
    uAperture: { value: 0.62 },
    uDecay: { value: 0.955 },
    uDensity: { value: 0.82 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreen;
    uniform float uIntensity;
    uniform float uAspect;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uAperture;
    uniform float uDecay;
    uniform float uDensity;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D( tDiffuse, vUv );

      // Screen-space scattering: march from the pixel towards the sun, accumulating the bright bits.
      vec2 delta = ( uSunScreen - vUv ) * ( uDensity / 28.0 );
      vec2 coord = vUv;
      float illum = 1.0;
      vec3 rays = vec3( 0.0 );
      for ( int i = 0; i < 28; i++ ) {
        coord += delta;
        vec3 s = texture2D( tDiffuse, clamp( coord, 0.001, 0.999 ) ).rgb;
        float l = clamp( dot( s, vec3( 0.299, 0.587, 0.114 ) ) - 0.62, 0.0, 1.0 );
        rays += s * l * illum;
        illum *= uDecay;
      }
      rays *= ( uAperture / 28.0 ) * uIntensity;

      // Vertical shafts, phase-animated so the light looks like it is moving through the swell.
      float shaft = sin( vUv.x * 26.0 + sin( vUv.y * 5.0 + uTime * 0.4 ) * 2.6 ) * 0.5 + 0.5;
      shaft = pow( shaft, 12.0 ) * smoothstep( 0.95, 0.1, vUv.y ) * 0.022 * uIntensity;
      rays += uColor * shaft;

      vec3 col = base.rgb + rays * uColor;

      // Vignette and a whisper of chromatic fringing towards the corners.
      vec2 d = vUv - 0.5;
      float r2 = dot( d, d );
      float vig = smoothstep( 0.62, 0.02, r2 * 1.6 );
      col *= mix( 0.72, 1.0, vig );

      float fringe = r2 * 0.01;
      col.r += texture2D( tDiffuse, vUv + d * fringe ).r * 0.06;
      col.b += texture2D( tDiffuse, vUv - d * fringe ).b * 0.06;

      // Grade: teal shadows, warm highlights, slight lift.
      float luma = dot( col, vec3( 0.299, 0.587, 0.114 ) );
      col = mix( col, col * vec3( 0.86, 1.04, 1.1 ), ( 1.0 - luma ) * 0.5 );
      col = mix( col, col * vec3( 1.06, 1.0, 0.94 ), luma * 0.35 );
      col += vec3( 0.012, 0.03, 0.04 ) * ( 1.0 - luma );

      gl_FragColor = vec4( col, base.a );
    }
  `,
};

export class AbyssPost {
  public readonly composer: EffectComposer;
  private readonly godRay: ShaderPass;
  private readonly bloom: UnrealBloomPass;
  private readonly sunWorld = new THREE.Vector3();

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    withBloom = true
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.52, 0.72, 0.82);
    if (withBloom) this.composer.addPass(this.bloom);

    this.godRay = new ShaderPass(GodRayShader);
    this.composer.addPass(this.godRay);
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.bloom.setSize(width, height);
    this.godRay.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  update(elapsed: number, sunDir: THREE.Vector3, ceilingY: number): void {
    // Project the sun's position on the water ceiling into screen space for the ray march.
    this.sunWorld.copy(sunDir).normalize().multiplyScalar(220);
    this.sunWorld.y = ceilingY;
    this.sunWorld.add(this.camera.position);
    const projected = this.sunWorld.clone().project(this.camera);
    this.godRay.uniforms.uSunScreen.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
    this.godRay.uniforms.uTime.value = abyssUniforms.uTime.value;
    void elapsed;
  }
}
