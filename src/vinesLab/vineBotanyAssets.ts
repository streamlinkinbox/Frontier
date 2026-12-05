import * as THREE from 'three';

export interface VineBotanyAssetPack {
  stemMaterial: THREE.MeshStandardMaterial;
  leafMaterial: THREE.MeshStandardMaterial;
  luxLeafMaterial: THREE.MeshStandardMaterial;
  racemeMaterial: THREE.MeshStandardMaterial;
  coronaFlowerMaterial: THREE.MeshStandardMaterial;
  lanternPodMaterial: THREE.MeshStandardMaterial;
  rootletPadMaterial: THREE.MeshStandardMaterial;
  thornClawMaterial: THREE.MeshStandardMaterial;
  tendrilSpringMaterial: THREE.MeshStandardMaterial;

  ivyLeafGeo: THREE.BufferGeometry;
  compoundLeafGeo: THREE.BufferGeometry;
  racemeClusterGeo: THREE.BufferGeometry;
  passionFlowerGeo: THREE.BufferGeometry;
  lanternPodGeo: THREE.BufferGeometry;
  rootletPadGeo: THREE.BufferGeometry;
  thornSpineGeo: THREE.BufferGeometry;
  prehensileClawHeadGeo: THREE.BufferGeometry;
  perversionTendrilGeo: THREE.BufferGeometry;

  stoneMap: THREE.CanvasTexture;
  stoneNormalMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;

  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

function heightCanvasToNormalTexture(
  heightData: Float32Array,
  w: number,
  h: number,
  strength: number,
  repeat = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      const dx = (heightData[y * w + xp] - heightData[y * w + xm]) * strength;
      const dy = (heightData[yp * w + x] - heightData[ym * w + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * w + x) * 4;
      img.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

function createLianaBarkTextures(): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const cAlb = document.createElement('canvas');
  cAlb.width = w;
  cAlb.height = h;
  const ctxAlb = cAlb.getContext('2d')!;
  const imgAlb = ctxAlb.createImageData(w, h);

  const cRgh = document.createElement('canvas');
  cRgh.width = w;
  cRgh.height = h;
  const ctxRgh = cRgh.getContext('2d')!;
  const imgRgh = ctxRgh.createImageData(w, h);

  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      // Longitudinal twisted fibrous liana bark ridges + fine lenticels
      const twistU = u * 18.0 + Math.sin(v * Math.PI * 4.0) * 1.15;
      const ridge = Math.abs(Math.sin(twistU * Math.PI + fbm(u * 8, v * 12, 3) * 2.4));
      const detail = fbm(u * 26, v * 34, 4);
      const moss = Math.max(0, fbm(u * 7 + 11.3, v * 7 + 4.1, 3) - 0.58) * 2.1;
      const hVal = ridge * 0.65 + detail * 0.35;
      heights[y * w + x] = hVal;

      // Neutral light-toned bark luminance so vertex colors cleanly tint woody vs green shoots!
      const lum = 152 + hVal * 88;
      const r = Math.min(255, Math.round(lum * (1.0 - moss * 0.16)));
      const g = Math.min(255, Math.round(lum * (1.0 + moss * 0.14)));
      const b = Math.min(255, Math.round(lum * (0.92 - moss * 0.18)));

      const idx = (y * w + x) * 4;
      imgAlb.data[idx] = r;
      imgAlb.data[idx + 1] = g;
      imgAlb.data[idx + 2] = b;
      imgAlb.data[idx + 3] = 255;

      const rgh = Math.round(THREE.MathUtils.clamp((0.92 - ridge * 0.36) * 255, 75, 245));
      imgRgh.data[idx] = rgh;
      imgRgh.data[idx + 1] = rgh;
      imgRgh.data[idx + 2] = rgh;
      imgRgh.data[idx + 3] = 255;
    }
  }

  ctxAlb.putImageData(imgAlb, 0, 0);
  ctxRgh.putImageData(imgRgh, 0, 0);

  const albedo = new THREE.CanvasTexture(cAlb);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;

  const roughness = new THREE.CanvasTexture(cRgh);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  const normal = heightCanvasToNormalTexture(heights, w, h, 3.4, true);
  return { albedo, normal, roughness };
}

/**
 * High-Resolution Botanical Palmately 5-Lobed Leaf Cutout + Venation Normal Map
 */
function createBotanicalLeafAtlas(): {
  albedoAlpha: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Draw crisp 5-lobed Hedera / Passiflora / Vitis botanical silhouette centered at (128, 226) base -> (128, 16) apex
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(128, 232); // Petiole attachment sinus
  // Right basal lobe
  ctx.bezierCurveTo(162, 238, 212, 216, 224, 182);
  ctx.bezierCurveTo(205, 174, 194, 168, 196, 158);
  // Right lateral lobe
  ctx.bezierCurveTo(222, 146, 244, 118, 238, 86);
  ctx.bezierCurveTo(212, 88, 190, 92, 182, 82);
  // Terminal acuminate apex lobe!
  ctx.bezierCurveTo(192, 54, 162, 24, 128, 10);
  ctx.bezierCurveTo(94, 24, 64, 54, 74, 82);
  // Left lateral lobe
  ctx.bezierCurveTo(66, 92, 44, 88, 18, 86);
  ctx.bezierCurveTo(12, 118, 34, 146, 60, 158);
  // Left basal lobe
  ctx.bezierCurveTo(62, 168, 51, 174, 32, 182);
  ctx.bezierCurveTo(44, 216, 94, 238, 128, 232);
  ctx.closePath();

  const grad = ctx.createRadialGradient(128, 155, 12, 128, 120, 138);
  grad.addColorStop(0.0, '#d8f5be');
  grad.addColorStop(0.35, '#a8de8a');
  grad.addColorStop(0.82, '#7bc265');
  grad.addColorStop(1.0, '#5a9e49');
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip inside leaf blade & paint fine primary palmate + secondary pinnate venation!
  ctx.clip();

  // Subtle cellular chlorophyll mottling
  for (let i = 0; i < 220; i++) {
    const px = hash2(i, 3.1) * size;
    const py = hash2(i, 9.7) * size;
    const rad = 6 + hash2(i, 5.4) * 18;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,220,0.06)' : 'rgba(20,55,22,0.07)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawVein = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    subBranches: number
  ) => {
    ctx.strokeStyle = 'rgba(236, 255, 208, 0.78)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const cx = (x0 + x1) * 0.5 + (x1 - 128) * 0.08;
    const cy = (y0 + y1) * 0.5;
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    for (let s = 1; s <= subBranches; s++) {
      const t = s / (subBranches + 1);
      const bx = x0 + (x1 - x0) * t;
      const by = y0 + (y1 - y0) * t;
      const dx = x1 - x0;
      const dy = y1 - y0;
      for (const side of [-1, 1]) {
        const ang = Math.atan2(dy, dx) + side * 0.68;
        const len = (1.0 - t * 0.55) * 28;
        ctx.lineWidth = Math.max(0.8, width * 0.45);
        ctx.strokeStyle = 'rgba(225, 250, 195, 0.48)';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        ctx.stroke();
      }
    }
  };

  // 5 primary palmate veins radiating from basal petiole hub (128, 222)
  drawVein(128, 224, 128, 16, 3.4, 6);
  drawVein(128, 222, 228, 92, 2.4, 4);
  drawVein(128, 222, 28, 92, 2.4, 4);
  drawVein(128, 222, 214, 180, 1.9, 3);
  drawVein(128, 222, 42, 180, 1.9, 3);
  ctx.restore();

  // Petiole stalk at bottom center
  ctx.strokeStyle = '#89b866';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 253);
  ctx.lineTo(128, 222);
  ctx.stroke();

  // Extract heightfield from green brightness for crisp raised vein normal map!
  const img = ctx.getImageData(0, 0, size, size);
  const heights = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const a = img.data[i * 4 + 3] / 255;
    const gLum = img.data[i * 4 + 1] / 255;
    heights[i] = a > 0.1 ? gLum : 0.5;
  }

  const albedoAlpha = new THREE.CanvasTexture(c);
  albedoAlpha.colorSpace = THREE.SRGBColorSpace;
  const normal = heightCanvasToNormalTexture(heights, size, size, 3.2, false);
  return { albedoAlpha, normal };
}

function createStoneAndWoodTextures(): {
  stoneMap: THREE.CanvasTexture;
  stoneNormalMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const cStone = document.createElement('canvas');
  cStone.width = w;
  cStone.height = h;
  const ctxS = cStone.getContext('2d')!;
  const imgS = ctxS.createImageData(w, h);
  const stoneHeights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const base = fbm(u * 9, v * 9, 4);
      const pores = fbm(u * 36, v * 36, 3);
      // Ashlar masonry joints
      const row = Math.floor(v * 6);
      const brickU = (u * 3 + (row % 2) * 0.5) % 1;
      const brickV = (v * 6) % 1;
      const mortar =
        brickU < 0.025 || brickU > 0.975 || brickV < 0.04 || brickV > 0.96 ? 0.25 : 1.0;

      const hVal = (base * 0.65 + pores * 0.35) * mortar;
      stoneHeights[y * w + x] = hVal;

      const warm = 148 + hVal * 72;
      const mossHint = Math.max(0, fbm(u * 5 + 3.7, v * 5 + 8.2, 3) - 0.62) * 1.6;
      const idx = (y * w + x) * 4;
      imgS.data[idx] = Math.round(warm * (1.0 - mossHint * 0.2));
      imgS.data[idx + 1] = Math.round((warm - 4) * (1.0 + mossHint * 0.12));
      imgS.data[idx + 2] = Math.round((warm - 14) * (1.0 - mossHint * 0.25));
      imgS.data[idx + 3] = 255;
    }
  }
  ctxS.putImageData(imgS, 0, 0);
  const stoneMap = new THREE.CanvasTexture(cStone);
  stoneMap.wrapS = THREE.RepeatWrapping;
  stoneMap.wrapT = THREE.RepeatWrapping;
  stoneMap.colorSpace = THREE.SRGBColorSpace;
  const stoneNormalMap = heightCanvasToNormalTexture(stoneHeights, w, h, 3.8, true);

  const cWood = document.createElement('canvas');
  cWood.width = w;
  cWood.height = h;
  const ctxW = cWood.getContext('2d')!;
  const imgW = ctxW.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const grain = Math.sin((u * 24 + fbm(u * 6, v * 3, 3) * 3.5) * Math.PI);
      const lum = 92 + grain * 24 + fbm(u * 18, v * 4, 3) * 28;
      const idx = (y * w + x) * 4;
      imgW.data[idx] = Math.round(lum * 1.12);
      imgW.data[idx + 1] = Math.round(lum * 0.82);
      imgW.data[idx + 2] = Math.round(lum * 0.56);
      imgW.data[idx + 3] = 255;
    }
  }
  ctxW.putImageData(imgW, 0, 0);
  const woodMap = new THREE.CanvasTexture(cWood);
  woodMap.wrapS = THREE.RepeatWrapping;
  woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.colorSpace = THREE.SRGBColorSpace;

  return { stoneMap, stoneNormalMap, woodMap };
}

/**
 * Builds a 3D Cambered & V-Folded Botanical Leaf Blade with Petiole at Origin (0,0,0)
 * extending outward along +Z and arching naturally downward at the tip!
 */
function buildCamberedLeafGeometry(width = 0.16, length = 0.18): THREE.BufferGeometry {
  const segX = 6;
  const segZ = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ; // 0 = base petiole, 1 = leaf apex
    const z = tz * length;
    // Natural arch: rises slightly from petiole, then droops gracefully toward tip
    const archY = Math.sin(tz * Math.PI * 0.82) * 0.024 - tz * tz * 0.028;

    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX; // 0..1 across width
      const sx = (tx - 0.5) * 2.0; // -1..+1
      const x = sx * width * 0.5;
      // Midrib V-crease + slight marginal curl
      const vFoldY = Math.abs(sx) * 0.014 * Math.sin(tz * Math.PI) - sx * sx * 0.006;
      positions.push(x, archY + vFoldY, z);
      // UV v=0 at bottom of canvas (petiole), v=1 at top of canvas (apex)!
      uvs.push(tx, tz);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges multiple sub-geometries with per-vertex RGB colors into a single InstancedMesh-ready BufferGeometry
 */
function mergeColoredParts(
  parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }>
): THREE.BufferGeometry {
  const posOut: number[] = [];
  const normOut: number[] = [];
  const colOut: number[] = [];
  const idxOut: number[] = [];
  let vertOffset = 0;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normMat = new THREE.Matrix3();

  for (const p of parts) {
    const g = p.geo;
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const norm = g.attributes.normal;
    if (p.matrix) normMat.getNormalMatrix(p.matrix);

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(norm, i);
      if (p.matrix) {
        v.applyMatrix4(p.matrix);
        n.applyMatrix3(normMat).normalize();
      }
      posOut.push(v.x, v.y, v.z);
      normOut.push(n.x, n.y, n.z);
      colOut.push(p.color.r, p.color.g, p.color.b);
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        idxOut.push(g.index.getX(i) + vertOffset);
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        idxOut.push(i + vertOffset);
      }
    }
    vertOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normOut, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colOut, 3));
  merged.setIndex(idxOut);
  return merged;
}

/**
 * Pendulous Wisteria Blossom Raceme hanging downward along -Y from attachment point (0,0,0)
 */
function buildWisteriaRacemeGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }> = [];
  const rachisLen = 0.34;
  const stemGeo = new THREE.CylinderGeometry(0.004, 0.0018, rachisLen, 6);
  const stemMat = new THREE.Matrix4().makeTranslation(0, -rachisLen * 0.5, 0);
  parts.push({ geo: stemGeo, color: new THREE.Color(0x6c9a4b), matrix: stemMat });

  const petalBaseGeo = new THREE.SphereGeometry(0.022, 7, 6);
  petalBaseGeo.scale(0.85, 1.35, 0.85);

  const tiers = 16;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1); // 0 = top royal violet, 1 = lower pale lilac tip bud
    const y = -0.03 - t * (rachisLen - 0.04);
    const ringCount = t < 0.72 ? 4 : 2;
    const spreadR = (1.0 - t * 0.72) * 0.038;
    const scale = 1.05 - t * 0.58;

    const col = new THREE.Color().lerpColors(
      new THREE.Color(0x7c4dff),
      new THREE.Color(0xf0d6ff),
      t
    );

    for (let k = 0; k < ringCount; k++) {
      const ang = i * 2.39996 + (k / ringCount) * Math.PI * 2;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, ang, 0));
      m.compose(
        new THREE.Vector3(Math.cos(ang) * spreadR, y, Math.sin(ang) * spreadR),
        q,
        new THREE.Vector3(scale, scale, scale)
      );
      parts.push({ geo: petalBaseGeo, color: col, matrix: m });
    }
  }

  return mergeColoredParts(parts);
}

/**
 * Intricate Passiflora Corona Flower facing +Y from receptacle (0,0,0)
 */
function buildPassionFlowerGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }> = [];
  const petalGeo = new THREE.SphereGeometry(0.032, 8, 6);
  petalGeo.scale(0.38, 0.12, 1.15);

  // 10 Star Sepals & Petals
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(ang) * 0.034, 0.008, Math.sin(ang) * 0.034),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, -ang + Math.PI * 0.5, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    parts.push({
      geo: petalGeo,
      color: new THREE.Color(i % 2 === 0 ? 0xf4f6ff : 0xdde5ff),
      matrix: m,
    });
  }

  // Royal Purple-Blue Corona Filament Ring
  const coronaGeo = new THREE.TorusGeometry(0.032, 0.006, 6, 18);
  const cm = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0.015, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  parts.push({ geo: coronaGeo, color: new THREE.Color(0x5e35ff), matrix: cm });

  // Central Androgynophore Column + 3 Club Stigmas
  const colGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.034, 8);
  parts.push({
    geo: colGeo,
    color: new THREE.Color(0xc5e86c),
    matrix: new THREE.Matrix4().makeTranslation(0, 0.022, 0),
  });
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2;
    const stGeo = new THREE.SphereGeometry(0.0065, 6, 6);
    parts.push({
      geo: stGeo,
      color: new THREE.Color(0xffe066),
      matrix: new THREE.Matrix4().makeTranslation(
        Math.cos(ang) * 0.014,
        0.04,
        Math.sin(ang) * 0.014
      ),
    });
  }

  return mergeColoredParts(parts);
}

/**
 * Bioluminescent Spore-Lantern Pod for Lux-Liana
 */
function buildLanternPodGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }> = [];
  const core = new THREE.OctahedronGeometry(0.032, 1);
  core.scale(0.75, 1.35, 0.75);
  parts.push({
    geo: core,
    color: new THREE.Color(0x5efce8),
    matrix: new THREE.Matrix4().makeTranslation(0, -0.045, 0),
  });
  const cap = new THREE.ConeGeometry(0.026, 0.022, 7);
  parts.push({
    geo: cap,
    color: new THREE.Color(0x165b68),
    matrix: new THREE.Matrix4().makeTranslation(0, -0.012, 0),
  });
  return mergeColoredParts(parts);
}

/**
 * Splayed Adventitious Aerial Rootlet Holdfast Pad (English Ivy / Lux-Vine surface anchor)
 */
function buildRootletPadGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }> = [];
  const disc = new THREE.CylinderGeometry(0.014, 0.018, 0.006, 8);
  parts.push({ geo: disc, color: new THREE.Color(0x6e5842) });
  const fingerGeo = new THREE.CylinderGeometry(0.0018, 0.0032, 0.028, 5);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(ang) * 0.014, 0.002, Math.sin(ang) * 0.014),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.46, -ang, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    parts.push({ geo: fingerGeo, color: new THREE.Color(0x8a6f52), matrix: m });
  }
  return mergeColoredParts(parts);
}

/**
 * Curved Cat's-Claw Rattan Thorn & 3-Jaw Prehensile Hunting Apex Head
 */
function buildThornAndPrehensileClawGeometries(): {
  thornSpineGeo: THREE.BufferGeometry;
  prehensileClawHeadGeo: THREE.BufferGeometry;
} {
  const thornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.016, 0.004),
    new THREE.Vector3(0, 0.028, -0.009),
  ]);
  const thornRaw = new THREE.TubeGeometry(thornCurve, 6, 0.0045, 5, false);
  // Taper tip to sharp needle point!
  const pos = thornRaw.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.028, 0, 1);
    const taper = 1.0 - t * 0.86;
    pos.setX(i, pos.getX(i) * taper);
  }
  thornRaw.computeVertexNormals();
  const thornSpineGeo = mergeColoredParts([
    { geo: thornRaw, color: new THREE.Color(0xa82436) },
  ]);

  // 3-Jaw Prehensile Grasping Apex (points forward along +Z)
  const jawParts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color; matrix?: THREE.Matrix4 }> = [];
  const bulb = new THREE.SphereGeometry(0.028, 10, 8);
  bulb.scale(1, 1, 1.3);
  jawParts.push({ geo: bulb, color: new THREE.Color(0x7a1e2e) });

  const clawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.016, 0.01),
    new THREE.Vector3(0, 0.042, 0.055),
    new THREE.Vector3(0, 0.018, 0.098),
  ]);
  const singleJaw = new THREE.TubeGeometry(clawCurve, 8, 0.007, 6, false);
  const jPos = singleJaw.attributes.position;
  for (let i = 0; i < jPos.count; i++) {
    const z = jPos.getZ(i);
    const t = THREE.MathUtils.clamp((z - 0.01) / 0.088, 0, 1);
    const s = 1.0 - t * 0.78;
    jPos.setX(i, jPos.getX(i) * s);
  }
  singleJaw.computeVertexNormals();

  for (let k = 0; k < 3; k++) {
    const roll = (k / 3) * Math.PI * 2;
    const m = new THREE.Matrix4().makeRotationZ(roll);
    jawParts.push({ geo: singleJaw, color: new THREE.Color(0xd9384a), matrix: m });
  }
  const prehensileClawHeadGeo = mergeColoredParts(jawParts);

  return { thornSpineGeo, prehensileClawHeadGeo };
}

/**
 * Goriely & Neukirch / Gerbode et al. (Science 2012) Dual-Handed Helical Tendril with Central Perversion!
 * Spans from (0,0,0) to (0,0,1) so any tendril can stretch/orient cleanly between stem node & anchor!
 */
function buildPerversionTendrilGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const samples = 44;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0..1 along +Z
    // Envelope zero at both ends and zero at t=0.5 perversion inversion point!
    const env = Math.sin(t * Math.PI) * Math.abs(Math.sin((t - 0.5) * Math.PI * 2.0));
    // Handedness flips across t = 0.5 (Darwin's zero-net-twist perversion!)
    const phase =
      t < 0.5
        ? t * Math.PI * 2.0 * 5.0
        : (1.0 - t) * Math.PI * 2.0 * 5.0 + Math.PI * 0.5;
    const r = 0.026 * env;
    pts.push(new THREE.Vector3(Math.cos(phase) * r, Math.sin(phase) * r, t));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 44, 0.0038, 5, false);
}

export function createVineBotanyAssetPack(): VineBotanyAssetPack {
  const bark = createLianaBarkTextures();
  const leafAtlas = createBotanicalLeafAtlas();
  const envTex = createStoneAndWoodTextures();

  const stemMaterial = new THREE.MeshStandardMaterial({
    map: bark.albedo,
    normalMap: bark.normal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: bark.roughness,
    roughness: 0.78,
    metalness: 0.04,
    vertexColors: true,
  });

  const leafMaterial = new THREE.MeshStandardMaterial({
    map: leafAtlas.albedoAlpha,
    normalMap: leafAtlas.normal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.34,
    metalness: 0.03,
  });

  const luxLeafMaterial = new THREE.MeshStandardMaterial({
    map: leafAtlas.albedoAlpha,
    normalMap: leafAtlas.normal,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.26,
    metalness: 0.08,
    emissive: new THREE.Color(0x16a89a),
    emissiveIntensity: 0.65,
  });

  const racemeMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.02,
    emissive: new THREE.Color(0x2d1459),
    emissiveIntensity: 0.22,
  });

  const coronaFlowerMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.04,
    emissive: new THREE.Color(0x1e1854),
    emissiveIntensity: 0.18,
  });

  const lanternPodMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.1,
    emissive: new THREE.Color(0x28f0d8),
    emissiveIntensity: 1.35,
  });

  const rootletPadMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  const thornClawMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.14,
    emissive: new THREE.Color(0x3a0710),
    emissiveIntensity: 0.25,
  });

  const tendrilSpringMaterial = new THREE.MeshStandardMaterial({
    color: 0x7dd664,
    roughness: 0.44,
    metalness: 0.04,
  });

  const ivyLeafGeo = buildCamberedLeafGeometry(0.18, 0.19);
  const compoundLeafGeo = buildCamberedLeafGeometry(0.13, 0.23);
  const racemeClusterGeo = buildWisteriaRacemeGeometry();
  const passionFlowerGeo = buildPassionFlowerGeometry();
  const lanternPodGeo = buildLanternPodGeometry();
  const rootletPadGeo = buildRootletPadGeometry();
  const { thornSpineGeo, prehensileClawHeadGeo } = buildThornAndPrehensileClawGeometries();
  const perversionTendrilGeo = buildPerversionTendrilGeometry();

  return {
    stemMaterial,
    leafMaterial,
    luxLeafMaterial,
    racemeMaterial,
    coronaFlowerMaterial,
    lanternPodMaterial,
    rootletPadMaterial,
    thornClawMaterial,
    tendrilSpringMaterial,
    ivyLeafGeo,
    compoundLeafGeo,
    racemeClusterGeo,
    passionFlowerGeo,
    lanternPodGeo,
    rootletPadGeo,
    thornSpineGeo,
    prehensileClawHeadGeo,
    perversionTendrilGeo,
    stoneMap: envTex.stoneMap,
    stoneNormalMap: envTex.stoneNormalMap,
    woodMap: envTex.woodMap,
    dispose: () => {
      bark.albedo.dispose();
      bark.normal.dispose();
      bark.roughness.dispose();
      leafAtlas.albedoAlpha.dispose();
      leafAtlas.normal.dispose();
      envTex.stoneMap.dispose();
      envTex.stoneNormalMap.dispose();
      envTex.woodMap.dispose();
      ivyLeafGeo.dispose();
      compoundLeafGeo.dispose();
      racemeClusterGeo.dispose();
      passionFlowerGeo.dispose();
      lanternPodGeo.dispose();
      rootletPadGeo.dispose();
      thornSpineGeo.dispose();
      prehensileClawHeadGeo.dispose();
      perversionTendrilGeo.dispose();
    },
  };
}
