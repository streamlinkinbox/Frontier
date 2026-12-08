import * as THREE from 'three';

/* ============================================================================
   Procedural texture factory.
   Everything is generated on canvas at load: no external assets, but real
   albedo / roughness / normal detail so the materials read as metal, paint,
   rust and wet deck plating.
   ========================================================================== */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, seed) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
function smooth(t) { return t * t * (3 - 2 * t); }

function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smooth(xf), v = smooth(yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm(x, y, oct = 4, seed = 1, lac = 2.03, gain = 0.5) {
  let s = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x, y, seed + i * 13.7) * amp;
    norm += amp;
    x *= lac; y *= lac; amp *= gain;
  }
  return s / norm;
}

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(canvas, repeat = 1, srgb = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/* Height field -> tangent-space normal map */
function normalFromHeight(height, w, h, strength = 2.2) {
  const c = canvas2d(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // normal = normalize(-dx, -dy, 1)
      let nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* ---------------------------------------------------------------- hull paint */
export function hullTextures() {
  const S = 1024;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const height = new Float32Array(S * S);
  const rnd = mulberry32(7);

  // Steel plate grid
  const platesX = 16, platesY = 10;
  const seamW = 1.4 / S;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;

      // base painted steel: cold navy / slate
      let r = 96, g = 106, b = 116;

      // large scale tonal variation from welding/heat and paint batches
      const tone = fbm(u * 3.0, v * 3.0, 5, 2) - 0.5;
      r += tone * 30; g += tone * 30; b += tone * 28;

      // plate seams (welds)
      const px = (u * platesX) % 1, py = (v * platesY) % 1;
      const seam = Math.min(px, 1 - px) / platesX, seamy = Math.min(py, 1 - py) / platesY;
      const seamD = Math.min(seam, seamy);
      const weld = smooth(Math.min(1, Math.max(0, (0.0035 - seamD) / 0.0035)));
      r -= weld * 16; g -= weld * 14; b -= weld * 12;
      height[y * S + x] = weld * 0.55;

      // per-plate paint tint, some plates resprayed
      const pIdx = Math.floor(u * platesX) * 7 + Math.floor(v * platesY) * 13;
      const pTint = (hash2(pIdx, 3, 5) - 0.5) * 10;
      r += pTint; g += pTint; b += pTint;

      // rust: patchy lower areas + drips running down
      const rustBase = fbm(u * 6.5, v * 6.5, 5, 11);
      const rustMask = smooth(Math.min(1, Math.max(0, (rustBase - 0.52) * 3.6)));
      const drip = fbm(u * 42, v * 3.4, 4, 23);
      const dripMask = smooth(Math.min(1, Math.max(0, (drip - 0.56) * 3.2))) * 0.55;
      const lowMask = smooth(Math.min(1, Math.max(0, (v - 0.62) * 2.6)));
      const rust = Math.min(1, rustMask * (0.35 + lowMask * 1.2) + dripMask * 0.55);
      r = r * (1 - rust) + (122 + drip * 60) * rust;
      g = g * (1 - rust) + (63 + drip * 30) * rust;
      b = b * (1 - rust) + (34 + drip * 16) * rust;
      height[y * S + x] += rust * 0.25;

      // salt bloom / grime streaks
      const grime = fbm(u * 18, v * 9, 3, 41);
      const gMask = smooth(Math.min(1, Math.max(0, (grime - 0.6) * 2.0))) * 0.18;
      r += gMask * 34; g += gMask * 32; b += gMask * 28;

      // fine grit
      const grain = (hash2(x * 0.37, y * 0.91, 9) - 0.5) * 9;
      r += grain; g += grain; b += grain;

      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // roughness: paint = semi gloss, rust = rough
  const rc = canvas2d(S, S);
  const rctx = rc.getContext('2d');
  const rimg = rctx.createImageData(S, S);
  const rd = rimg.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;
      const rustBase = fbm(u * 6.5, v * 6.5, 5, 11);
      const rustMask = smooth(Math.min(1, Math.max(0, (rustBase - 0.52) * 3.6)));
      const drip = fbm(u * 42, v * 3.4, 4, 23);
      const dripMask = smooth(Math.min(1, Math.max(0, (drip - 0.56) * 3.2))) * 0.55;
      const lowMask = smooth(Math.min(1, Math.max(0, (v - 0.62) * 2.6)));
      const rust = Math.min(1, rustMask * (0.35 + lowMask * 1.2) + dripMask * 0.55);
      const grit = fbm(u * 60, v * 60, 2, 61) * 0.1;
      const val = 0.34 + rust * 0.6 + grit;
      rd[i] = rd[i + 1] = rd[i + 2] = Math.min(255, val * 255);
      rd[i + 3] = 255;
    }
  }
  rctx.putImageData(rimg, 0, 0);

  return {
    map: tex(c, 1, true),
    roughnessMap: tex(rc, 1, false),
    normalMap: normalFromHeight(height, S, S, 2.0),
  };
}

/* ------------------------------------------------------------- deck plating */
export function deckTextures() {
  const S = 1024;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const height = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;
      let r = 78, g = 82, b = 85;

      // plate seams
      const px = (u * 6) % 1, py = (v * 6) % 1;
      const seamD = Math.min(Math.min(px, 1 - px), Math.min(py, 1 - py)) / 6;
      const weld = smooth(Math.min(1, Math.max(0, (0.004 - seamD) / 0.004)));

      // anti-slip diamond tread: rotated squares
      const tu = (u * 34 + v * 34) % 1, tv = (u * 34 - v * 34) % 1;
      const dia = Math.max(0, 1 - Math.hypot((tu - 0.5) / 0.34, (tv - 0.5) / 0.14) * 1.5);
      const tread = smooth(Math.min(1, dia * 1.4));
      height[y * S + x] = tread * 0.7 + weld * 0.5;

      const w = tread * 15;
      r += w; g += w; b += w;
      r -= weld * 14; g -= weld * 14; b -= weld * 14;

      // grime / rust patches
      const n = fbm(u * 5, v * 5, 5, 71);
      const rust = smooth(Math.min(1, Math.max(0, (n - 0.55) * 3.0)));
      r = r * (1 - rust * 0.9) + 104 * rust * 0.9;
      g = g * (1 - rust * 0.9) + 58 * rust * 0.9;
      b = b * (1 - rust * 0.9) + 32 * rust * 0.9;

      // scuffed traffic paint: faded yellow walkway edge
      const paint = smooth(Math.min(1, Math.max(0, (fbm(u * 9, v * 9, 3, 3) - 0.45) * 2.0)));
      const worn = paint * 0.0;
      r += worn * 60; g += worn * 48; b += worn * 10;

      const grain = (hash2(x * 0.7, y * 0.3, 5) - 0.5) * 10;
      r += grain; g += grain; b += grain;

      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: tex(c, 1, true),
    normalMap: normalFromHeight(height, S, S, 3.0),
  };
}

/* ------------------------------------------------------- shipping container */
const CONTAINER_SIDE_NUMBERS = ['FRONTIER', 'MSKU', 'TGHU', 'CMAU', 'SEASPAN', 'HAPAG', 'EVERGREEN'];

export function containerTextures(baseHex) {
  const S = 1024;
  const base = new THREE.Color(baseHex);
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const height = new Float32Array(S * S);
  const ribs = 26;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;
      const br = base.r * 255, bg = base.g * 255, bb = base.b * 255;

      // vertical corrugation
      const rib = Math.sin(u * Math.PI * 2 * ribs);
      const ribShade = rib * 0.5 + 0.5;
      let shade = 0.86 + ribShade * 0.24;
      height[y * S + x] = ribShade * 0.9;

      // paint fade + dirt
      const n = fbm(u * 4, v * 4, 4, 91);
      shade *= 0.88 + n * 0.24;

      let r = br * shade, g = bg * shade, b = bb * shade;

      // rust streaks from the corrugation valleys, heaviest near bottom
      const streak = fbm(u * 70, v * 2.0, 4, 12);
      const low = smooth(Math.min(1, Math.max(0, (v - 0.55) * 2.4)));
      const rustAmt = Math.min(1, Math.max(0, (streak - 0.58) * 2.4) * (0.16 + low * 0.85));
      r = r * (1 - rustAmt) + 116 * rustAmt;
      g = g * (1 - rustAmt) + 55 * rustAmt;
      b = b * (1 - rustAmt) + 29 * rustAmt;
      height[y * S + x] += rustAmt * 0.18;

      // top edge grime / bottom shadow band
      const bot = smooth(Math.min(1, Math.max(0, (v - 0.9) * 8)));
      r *= 1 - bot * 0.5; g *= 1 - bot * 0.5; b *= 1 - bot * 0.5;

      const grain = (hash2(x * 0.31, y * 0.77, 3) - 0.5) * 8;
      r += grain; g += grain; b += grain;

      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // painted markings / stencils on top of the steel
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(20,22,26,0.85)';
  const rnd = mulberry32(baseHex.length * 977 + 13);
  const label = CONTAINER_SIDE_NUMBERS[Math.floor(rnd() * CONTAINER_SIDE_NUMBERS.length)];
  for (let k = 0; k < 3; k++) {
    const x = 40 + k * 330;
    ctx.font = `700 ${34 + rnd() * 8}px ui-sans-serif, Arial`;
    ctx.fillText(`${label}`, x, 120);
    ctx.font = `600 24px ui-monospace, monospace`;
    ctx.fillText(`${Math.floor(100000 + rnd() * 899999)} ${Math.floor(rnd() * 9)}`, x, 152);
  }
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = 'rgba(240,240,235,0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 470, 96);
  ctx.restore();

  // re-composite markings into the base image
  const out = canvas2d(S, S);
  const octx = out.getContext('2d');
  octx.drawImage(c, 0, 0);
  octx.globalAlpha = 0.75;
  octx.drawImage(c, 0, 0); // keep grime visible, markings drawn above
  ctx.clearRect(0, 0, 0, 0);
  octx.globalAlpha = 1;
  octx.drawImage(ctx.canvas, 0, 0);

  const map = tex(out, 1, true);
  return {
    map,
    normalMap: normalFromHeight(height, S, S, 2.6),
  };
}

/* ------------------------------------------------------------ generic metal */
export function metalTextures(tone = 0.5, rustAmt = 0.4) {
  const S = 512;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;
      const base = 96 + tone * 78;
      const n = fbm(u * 5, v * 5, 4, 31);
      let val = base * (0.75 + n * 0.4);
      const r = fbm(u * 7, v * 7, 4, 8);
      const rust = smooth(Math.min(1, Math.max(0, (r - 0.55) * 3))) * rustAmt;
      val = val * (1 - rust) + 118 * rust;
      height[y * S + x] = rust * 0.6 + n * 0.2;
      const g2 = (hash2(x * 0.4, y * 0.4, 2) - 0.5) * 10;
      d[i] = Math.max(0, Math.min(255, val + g2));
      d[i + 1] = Math.max(0, Math.min(255, val * 0.86 + g2));
      d[i + 2] = Math.max(0, Math.min(255, val * 0.8 + g2));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, 1, true), normalMap: normalFromHeight(height, S, S, 1.6) };
}

/* --------------------------------------------------------------- foam sheet */
export function foamTexture() {
  const S = 512;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const i = (y * S + x) * 4;
      const n = fbm(u * 9, v * 9, 6, 55);
      const m = fbm(u * 26, v * 26, 4, 21);
      const a = Math.pow(Math.min(1, Math.max(0, (n * 0.7 + m * 0.45 - 0.42) * 2.6)), 1.3);
      d[i] = 232; d[i + 1] = 241; d[i + 2] = 246;
      d[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ spray d */
export function softDot(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const S = 128;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------ stormy sky eq */
export function stormSkyEquirect() {
  const W = 2048, H = 1024;
  const c = canvas2d(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    // v=0 top (zenith), v=0.5 horizon, v=1 bottom
    const up = Math.max(0, 1 - v / 0.5);
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const i = (y * W + x) * 4;
      // base gradient: deep storm slate at zenith -> grey-green haze at horizon
      let r = 26 + up * -8;
      let g = 32 + up * -8;
      let b = 40 + up * -10;
      const horizon = Math.exp(-Math.pow((v - 0.52) / 0.11, 2));
      r += horizon * 74; g += horizon * 78; b += horizon * 66;

      // cloud banks: fbm on a cylindrical-ish domain
      const cu = u * 8, cv = v * 9;
      let n = fbm(cu, cv, 6, 3);
      const n2 = fbm(cu * 2.6 + 11, cv * 2.2, 5, 17);
      n = n * 0.65 + n2 * 0.45;
      const cloud = Math.pow(Math.max(0, n - 0.34) * 1.85, 0.9) * smooth(Math.min(1, Math.max(0, (0.86 - v) * 3.0)));
      // dark storm clouds, slightly lighter undersides
      r = r * (1 - cloud * 0.85) + (70 + n * 60) * cloud * 0.75;
      g = g * (1 - cloud * 0.85) + (74 + n * 58) * cloud * 0.75;
      b = b * (1 - cloud * 0.85) + (80 + n * 52) * cloud * 0.75;

      // subtle warm break in the cloud base (light bleeding through)
      const breakMask = Math.max(0, fbm(u * 3.2 + 5, v * 3.6, 4, 44) - 0.62) * 3.2;
      r += breakMask * 30; g += breakMask * 26; b += breakMask * 16;

      // bottom hemisphere: sea-ish dark
      if (v > 0.5) {
        const k = (v - 0.5) / 0.5;
        r = r * (1 - k * 0.7) + 14 * k * 0.7;
        g = g * (1 - k * 0.7) + 22 * k * 0.7;
        b = b * (1 - k * 0.7) + 26 * k * 0.7;
      }
      d[i] = Math.min(255, r); d[i + 1] = Math.min(255, g); d[i + 2] = Math.min(255, b);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* --------------------------------------------------------- window/emissive */
export function windowTexture(cols = 8, rows = 6) {
  const S = 512;
  const c = canvas2d(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1a1d20';
  ctx.fillRect(0, 0, S, S);
  const rnd = mulberry32(4242);
  const cw = S / cols, ch = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = rnd();
      const x0 = x * cw + cw * 0.12, y0 = y * ch + ch * 0.18;
      const w = cw * 0.76, h = ch * 0.56;
      if (lit > 0.55) {
        const warm = 0.55 + rnd() * 0.45;
        ctx.fillStyle = `rgba(${Math.floor(255 * warm)}, ${Math.floor(226 * warm)}, ${Math.floor(176 * warm)}, 1)`;
      } else {
        ctx.fillStyle = '#0b0e10';
      }
      ctx.fillRect(x0, y0, w, h);
      // frame highlight
      ctx.strokeStyle = 'rgba(120,130,140,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0, y0, w, h);
    }
  }
  return tex(c, 1, true);
}
