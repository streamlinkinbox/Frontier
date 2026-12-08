import * as THREE from 'three';
import { stormSkyEquirect, foamTexture, softDot } from './textures.js';

/* ============================================================================
   Environment: a stormy equirect sky run through PMREM so every metal surface
   picks up believable grey-blue reflections, plus shared soft textures.
   ========================================================================== */

export function buildEnvironment(renderer) {
  const equirect = stormSkyEquirect();
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equirect);
  pmrem.dispose();

  return {
    environment: rt.texture,
    foams: null,
    foamTex: foamTexture(),
    softDot: softDot(),
    equirectSky: equirect,
  };
}
