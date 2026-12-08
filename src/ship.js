import * as THREE from 'three';
import { CFG } from './config.js';
import { hullTextures, deckTextures, metalTextures, windowTexture } from './textures.js';

/* ============================================================================
   Ship geometry.  Ship-local space: +X forward, +Y up, +Z starboard,
   main deck plane at y = 0.  Built once, animated as a rigid body.
   ========================================================================== */

const L = CFG.ship.length;
const HULL = CFG.ship.beam / 2;
const DEPTH = CFG.ship.depth;

// ---- hull plan / profile helpers -------------------------------------------
function halfBeam(t) {
  // t 0 = stern, 1 = bow
  let s;
  if (t < 0.16) {
    const u = t / 0.16;
    s = 0.855 + 0.145 * (u * u * (3 - 2 * u));
  } else if (t < 0.60) {
    s = 1.0;
  } else {
    const u = (t - 0.60) / 0.40;
    s = 1.0 - Math.pow(u, 1.45) * 0.995;
    // fine entrance: keep a little fullness just forward of midships
    s = Math.max(0.004, s);
  }
  // a touch of sheer flare forward
  return HULL * s;
}

function bottomDepth(t) {
  // forward rise of the floor, stern rise
  let rise = 0;
  if (t > 0.70) {
    const u = (t - 0.70) / 0.30;
    rise = (u * u) * 0.72;
  }
  if (t < 0.12) {
    const u = 1 - t / 0.12;
    rise = Math.max(rise, (u * u) * 0.34);
  }
  return DEPTH * (1 - rise);
}

let shipGroupRef = null;

export function buildShip(renderer, scene) {
  const group = new THREE.Group();
  group.name = 'ship';

  const hullT = hullTextures();
  const deckT = deckTextures();
  const metal = metalTextures(0.35, 0.55);

  // ------------------------------------------------------------------ hull --
  const STATIONS = 110;
  const SECTIONS = 16;
  const positions = [];
  const uvs = [];
  const indices = [];

  // closed section: stbd deck edge -> stbd keel -> port keel -> port deck edge
  function sectionPoint(t, s) {
    // s in [-1,1]: -1 port deck edge, 0 keel, +1 stbd deck edge
    const side = Math.sign(s) || 1;
    const k = Math.abs(s);
    const hb = halfBeam(t);
    const dep = bottomDepth(t);
    const z = side * hb * Math.pow(1 - k, 0.62);
    // profile from deck edge down to keel
    const y = -dep * (1 - Math.pow(1 - k, 2.15));
    return [z, y, k * side];
  }

  for (let i = 0; i <= STATIONS; i++) {
    // denser sampling at the ends for a crisp bow
    let t = i / STATIONS;
    t = t; // uniform is fine with 110 stations
    const x = -L / 2 + t * L;
    // bulge the bow stem forward with an angled rake
    for (let j = 0; j <= SECTIONS; j++) {
      const s = -1 + (2 * j) / SECTIONS;
      const [z, y] = sectionPoint(t, s);
      positions.push(x, y, z);
      // hull UV: u runs along length, v around girth
      uvs.push((x + L / 2) / L * 22, (j / SECTIONS) * 3.0);
    }
  }
  for (let i = 0; i < STATIONS; i++) {
    for (let j = 0; j < SECTIONS; j++) {
      const a = i * (SECTIONS + 1) + j;
      const b = a + 1;
      const c = a + (SECTIONS + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  const hullMat = new THREE.MeshPhysicalMaterial({
    map: hullT.map,
    roughnessMap: hullT.roughnessMap,
    normalMap: hullT.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.66,
    metalness: 0.42,
    color: 0xaeb9c2,
    side: THREE.DoubleSide,
    clearcoat: 0.85,
    clearcoatRoughness: 0.22,
  });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // flat main deck ------------------------------------------------------------
  const deckPos = [];
  const deckUv = [];
  const deckIdx = [];
  const DK = 60;
  for (let i = 0; i <= DK; i++) {
    const t = i / DK;
    const x = -L / 2 + t * L;
    const hb = halfBeam(t) * 0.998;
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      const z = -hb + u * 2 * hb;
      // deck camber: crown at centreline
      const y = 0.16 * (1 - Math.pow(Math.abs(z) / Math.max(hb, 0.001), 2));
      deckPos.push(x, y, z);
      deckUv.push((x + L / 2) / 9, z / 9);
    }
  }
  for (let i = 0; i < DK; i++) {
    for (let j = 0; j < 8; j++) {
      const a = i * 9 + j, b = a + 1, c = a + 9, d = c + 1;
      deckIdx.push(a, c, b, b, c, d);
    }
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUv, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  const deckMat = new THREE.MeshPhysicalMaterial({
    map: deckT.map,
    normalMap: deckT.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.48,
    metalness: 0.55,
    color: 0x777f85,
    // standing water: a smooth clear layer over the tread plate
    clearcoat: 0.82,
    clearcoatRoughness: 0.16,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // -------- deck markings: worn yellow walkway edges down the corridor ----
  const paintYellow = new THREE.MeshStandardMaterial({
    color: 0xb8992f, roughness: 0.7, metalness: 0.15,
    map: deckT.map, transparent: false,
  });
  const paintWhiteMark = new THREE.MeshStandardMaterial({
    color: 0x9aa2a8, roughness: 0.75, metalness: 0.1, map: deckT.map,
  });
  for (let i = 0; i < 26; i++) {
    const x = -64 + i * 5.6;
    for (const side of [-1, 1]) {
      // broken dashed line, some segments worn away
      if (Math.random() < 0.18) continue;
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.22), paintYellow);
      seg.rotation.x = -Math.PI / 2;
      seg.position.set(x, 0.175, side * 5.15);
      seg.receiveShadow = true;
      group.add(seg);
    }
  }
  // hazard chevrons at the walkway ends + hatch coaming numbering strips
  for (const x of [-66, 88]) {
    for (let k = 0; k < 12; k++) {
      const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), paintYellow);
      ch.rotation.x = -Math.PI / 2;
      ch.rotation.z = 0.6;
      ch.position.set(x + (k % 6) * 1.5 - 4, 0.175, (k < 6 ? -1 : 1) * 6.4);
      group.add(ch);
    }
  }

  // ------------------------------------------------------------- materials --
  const paintWhite = new THREE.MeshStandardMaterial({
    map: hullT.map, roughnessMap: hullT.roughnessMap, normalMap: hullT.normalMap,
    color: 0xd8dde1, roughness: 0.55, metalness: 0.18,
  });
  const paintDark = new THREE.MeshStandardMaterial({
    map: hullT.map, roughnessMap: hullT.roughnessMap, normalMap: hullT.normalMap,
    color: 0x515c66, roughness: 0.58, metalness: 0.42,
  });
  const steel = new THREE.MeshStandardMaterial({
    map: metal.map, normalMap: metal.normalMap, color: 0xb9c3cb,
    roughness: 0.55, metalness: 0.6,
  });
  const rustSteel = new THREE.MeshStandardMaterial({
    map: metal.map, normalMap: metal.normalMap, color: 0xc09070,
    roughness: 0.82, metalness: 0.5,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.92, metalness: 0.0 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0x111111, emissive: 0xffe6b8, emissiveIntensity: 3.2, roughness: 0.4, metalness: 0.2,
  });

  function box(w, h, d, mat, x, y, z, parent = group) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ------------------------------------------------------------- bulwarks --
  // Deck-edge bulwark/railing: solid plating up to 1.15 m with a rail on top.
  const bulwarkH = 1.15;
  const portRail = new THREE.Group();
  group.add(portRail);
  const railSegs = [];
  const railZ = (t) => halfBeam(t) * 0.985;
  const NSEG = 46;
  for (let i = 0; i < NSEG; i++) {
    const t0 = i / NSEG, t1 = (i + 1) / NSEG;
    const x0 = -L / 2 + t0 * L, x1 = -L / 2 + t1 * L;
    for (const side of [-1, 1]) {
      const z0 = side * railZ(t0), z1 = side * railZ(t1);
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const g = new THREE.BoxGeometry(len + 0.06, bulwarkH, 0.16);
      const m = new THREE.Mesh(g, paintDark);
      m.position.set((x0 + x1) / 2, bulwarkH / 2, (z0 + z1) / 2);
      m.rotation.y = Math.atan2(-dz, dx);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
      railSegs.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, rot: m.rotation.y, len, side });

      // top rail tube
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 6), steel);
      tube.rotation.z = Math.PI / 2;
      tube.position.set((x0 + x1) / 2, bulwarkH + 0.62, (z0 + z1) / 2);
      tube.rotation.y = Math.atan2(-dz, dx);
      group.add(tube);
      // stanchions
      const n = Math.max(1, Math.round(len / 2.4));
      for (let k = 0; k <= n; k++) {
        const f = k / n;
        const px = x0 + dx * f, pz = z0 + dz * f;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 5), steel);
        st.position.set(px, bulwarkH + 0.31, pz);
        group.add(st);
      }
    }
  }

  // transom / stern face
  box(1.2, 7.5, HULL * 2 * 0.86, paintDark, -L / 2, 3.0, 0);

  // ----------------------------------------------------------- forecastle --
  box(16, 1.5, 26, deckMat, 84, 0.75, 0);
  box(16.4, 0.5, 26.4, paintDark, 84, 1.6, 0);

  // bow thruster / windlass bits
  for (const z of [-7.5, -3.2, 3.2, 7.5]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.9, 14), steel);
    w.position.set(82, 2.3, z); w.castShadow = true; group.add(w);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 12), rustSteel);
    drum.position.set(82, 2.9, z); drum.castShadow = true; group.add(drum);
  }
  // anchor chains
  for (const z of [-9, 9]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 14, 6), rustSteel);
    chain.rotation.z = Math.PI / 2.3; chain.position.set(88, 0.6, z);
    group.add(chain);
    const hawse = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.28, 8, 14), paintDark);
    hawse.position.set(95.5, -1.2, z); hawse.rotation.y = Math.PI / 2;
    group.add(hawse);
  }

  // ---------------------------------------------------------- accommodation --
  const houseX = -82;
  const houseW = 22, houseD = 26;
  // main block, 5 decks
  const decksH = 3.0, nDecks = 5;
  for (let d = 0; d < nDecks; d++) {
    const w = houseW - d * 0.6;
    const b = box(w, decksH, houseD - d * 0.5, paintWhite, houseX, 1.5 + d * decksH + decksH / 2, 0);
    // window band
    const winTex = windowTexture(10, 2);
    winTex.repeat.set(4, 1);
    const winMat = new THREE.MeshStandardMaterial({
      map: winTex, emissiveMap: winTex, emissive: 0xffd9a0, emissiveIntensity: 1.15,
      roughness: 0.18, metalness: 0.9, color: 0xffffff,
    });
    for (const sgn of [1, -1]) {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, decksH * 0.62), winMat);
      band.position.set(houseX, 1.5 + d * decksH + decksH * 0.62, sgn * (houseD / 2 - d * 0.25 + 0.03));
      band.rotation.y = sgn > 0 ? 0 : Math.PI;
      group.add(band);
    }
  }
  const topY = 1.5 + nDecks * decksH;

  // bridge deck (wider, with wings)
  box(houseW * 0.82, 3.4, houseD + 9, paintWhite, houseX + 2.0, topY + 1.7, 0);
  // bridge windows: dark glass wrapping the front
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1216, roughness: 0.08, metalness: 0.95,
    emissive: 0x18242b, emissiveIntensity: 0.6,
  });
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, (houseD + 8.4) / 7 * 0.9), glassMat);
    g.position.set(houseX + 2.0 + houseW * 0.41 + 0.05, topY + 2.1, -(houseD + 8.4) / 2 + (i + 0.5) * (houseD + 8.4) / 7);
    group.add(g);
  }
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(houseD + 8.2, 2.0), glassMat);
  frontGlass.position.set(houseX + 2.0 + houseW * 0.41 + 0.06, topY + 2.1, 0);
  frontGlass.rotation.y = Math.PI / 2;
  group.add(frontGlass);

  // bridge roof + radar mast
  box(houseW * 0.7, 0.4, houseD + 8, paintDark, houseX + 2.0, topY + 3.6, 0);
  const mastY = topY + 3.8;
  const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 9, 10), paintWhite);
  mastBase.position.set(houseX + 4, mastY + 4.5, 0); mastBase.castShadow = true; group.add(mastBase);
  const yard = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 9), steel);
  yard.position.set(houseX + 4, mastY + 7.2, 0); group.add(yard);
  // radar scanner
  const radar = box(0.3, 1.5, 5.5, steel, houseX + 4, mastY + 8.2, 0);
  radar.name = 'radar';
  const scanner = new THREE.Group();
  scanner.position.set(houseX + 4, mastY + 9.2, 0);
  const sc = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.16, 0.5), paintWhite);
  scanner.add(sc); group.add(scanner);
  group.userData.radar = scanner;

  // ----------------------------------------------------------------- funnel --
  const funX = -72, funZ = 0;
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 9, 18), paintDark);
  funnel.position.set(funX, topY - 1.0, funZ);
  funnel.castShadow = true;
  group.add(funnel);
  // funnel cap + stripe
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 1.1, 18),
    new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.7, metalness: 0.6 }));
  cap.position.set(funX, topY + 4.0, funZ);
  group.add(cap);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.78, 2.9, 1.0, 18),
    new THREE.MeshStandardMaterial({ color: 0xb8342b, roughness: 0.55, metalness: 0.3 }));
  stripe.position.set(funX, topY + 2.2, funZ);
  group.add(stripe);

  // navigation lights on bridge wings
  const navLightGeo = new THREE.SphereGeometry(0.22, 8, 8);
  const navRed = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2200, emissiveIntensity: 8 });
  const navGreen = new THREE.MeshStandardMaterial({ color: 0x002200, emissive: 0x22ff44, emissiveIntensity: 8 });
  const navWhite = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff4d0, emissiveIntensity: 8 });
  const L1 = new THREE.Mesh(navLightGeo, navRed); L1.position.set(houseX + 1, topY + 2.4, -houseD / 2 - 4.2); group.add(L1);
  const L2 = new THREE.Mesh(navLightGeo, navGreen); L2.position.set(houseX + 1, topY + 2.4, houseD / 2 + 4.2); group.add(L2);
  const L3 = new THREE.Mesh(navLightGeo, navWhite); L3.position.set(houseX + 4, mastY + 9.6, 0); group.add(L3);

  // deck flood lights
  const floods = [];
  const floodPositions = [
    [houseX + 10, topY + 1.0, houseD / 2 - 1],
    [houseX + 10, topY + 1.0, -houseD / 2 + 1],
    [60, 4.6, 0],
    [20, 4.6, 0],
    [-30, 4.6, 0],
  ];
  for (const [x, y, z] of floodPositions) {
    const housing = box(0.8, 0.55, 0.5, steel, x, y, z);
    housing.rotation.z = -0.25;
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), lampMat);
    lens.position.set(x + 0.42, y - 0.05, z);
    lens.rotation.y = Math.PI / 2;
    group.add(lens);
    const sp = new THREE.SpotLight(0xffe2b0, 0, 130, 0.6, 0.55, 1.4);
    sp.position.set(x, y, z);
    sp.target.position.set(x + 26, -3, z * 0.6);
    group.add(sp); group.add(sp.target);
    floods.push(sp);

    // volumetric cone so the lamp reads in the rain
    const coneGeo = new THREE.ConeGeometry(7.2, 13.5, 20, 1, true);
    coneGeo.translate(0, -6.75, 0);
    const coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xffd9a0) } },
      vertexShader: `
        varying float vH;
        void main(){
          vH = clamp(-position.y / 13.5, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying float vH;
        uniform vec3 uColor;
        void main(){
          // fade out at the mouth and the far end of the beam
          float a = smoothstep(0.0, 0.14, vH) * smoothstep(1.0, 0.25, vH) * 0.085;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(x, y, z);
    cone.rotation.z = Math.PI;
    cone.renderOrder = 8;
    group.add(cone);
  }

  // ------------------------------------------------------------- ladders ---
  function ladder(x, z, h = 6) {
    const g = new THREE.Group();
    const railGeo = new THREE.BoxGeometry(0.08, h, 0.08);
    for (const dz of [-0.32, 0.32]) {
      const r = new THREE.Mesh(railGeo, steel); r.position.set(0, h / 2, dz); g.add(r);
    }
    for (let i = 0; i < h / 0.34; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.7), steel);
      s.position.set(0, 0.2 + i * 0.34, 0); g.add(s);
    }
    g.position.set(x, 0, z);
    group.add(g);
  }
  ladder(-70.5, -houseD / 2 - 0.3, 16);
  ladder(-70.5, houseD / 2 + 0.3, 16);
  ladder(-92, -houseD / 2 - 0.3, 16);

  // ------------------------------------------------- lashing bridges/cranes --
  // Cross-deck structures spanning the cargo area, walkable above the stacks.
  const bridges = [];
  for (const x of [-48, 4, 66]) {
    const bg = new THREE.Group();
    bg.position.set(x, 0, 0);
    const span = HULL * 2 * 0.94;
    // legs
    for (const z of [-HULL * 0.86, HULL * 0.86]) {
      for (const dz of [-1.1, 1.1]) {
        box(0.55, 15.5, 0.55, paintDark, x, 7.75, z + dz);
      }
    }
    // platform
    box(3.0, 0.35, span, deckMat, x, 15.6, 0);
    // railings
    for (const z of [-span / 2 + 0.1, span / 2 - 0.1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.06), steel);
      r.position.set(x, 16.9, z); group.add(r);
      for (let i = 0; i < 7; i++) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5), steel);
        p.position.set(x - 1.3 + i * 0.45, 16.25, z); group.add(p);
      }
    }
    bridges.push({ x, y: 15.6, span });
  }

  // ------------------------------------------------------------- cranes -----
  // Two shipboard gantry cranes for silhouette + vertical interest.
  const cranes = [];
  for (const cx of [34, -28]) {
    const g = new THREE.Group();
    g.position.set(cx, 0, 0);
    const legH = 22;
    for (const z of [-9, 9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.5, legH, 1.5), paintDark);
      leg.position.set(0, legH / 2, z); leg.castShadow = true; g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 2.4), rustSteel);
      foot.position.set(0, 0.3, z); g.add(foot);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 22), paintDark);
    beam.position.set(0, legH, 0); beam.castShadow = true; g.add(beam);
    // boom reaching over the deck
    const boom = new THREE.Mesh(new THREE.BoxGeometry(26, 1.6, 1.6), paintWhite);
    boom.position.set(-9, legH + 1.0, 0); boom.rotation.z = 0.12; boom.castShadow = true; g.add(boom);
    // trolley + hook block
    const trolley = new THREE.Group();
    trolley.position.set(-14, legH + 0.4, 0);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.0), steel);
    hook.position.y = -8; trolley.add(hook);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 4), steel);
    cable.position.y = -4; trolley.add(cable);
    g.add(trolley);
    group.add(g);
    cranes.push({ g, trolley, baseX: cx });
  }

  // ------------------------------------------------------------- pipes/vent --
  for (let i = 0; i < 5; i++) {
    const x = -60 + i * 12;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 24, 8), rustSteel);
    p.rotation.x = Math.PI / 2;
    p.position.set(x, 0.35, -HULL * 0.92);
    group.add(p);
  }
  // vents, winches, bollards, capstans
  for (let i = 0; i < 8; i++) {
    const x = -64 + i * 17;
    for (const z of [-HULL * 0.9, HULL * 0.9]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.62, 10), paintDark);
      b.position.set(x, 0.42, z); b.castShadow = true; group.add(b);
    }
  }
  // life rings
  for (const [x, y, z, ry] of [[-70, 3.2, -houseD / 2 - 0.15, 0], [-70, 3.2, houseD / 2 + 0.15, 0]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9462b, roughness: 0.7 }));
    ring.position.set(x, y, z); ring.rotation.y = Math.PI / 2; group.add(ring);
  }

  // --------------------------------------------------------- workboat (davit) --
  // A small free-fall lifeboat on the stern quarter.
  const boat = new THREE.Group();
  boat.position.set(-86, 6.2, HULL * 0.78);
  const hullB = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 4.2, 6, 12), paintWhite);
  hullB.rotation.z = Math.PI / 2; hullB.scale.set(1, 1, 1.35);
  boat.add(hullB);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 2.6), paintDark);
  cab.position.y = 1.2; boat.add(cab);
  boat.traverse(o => { o.castShadow = true; });
  group.add(boat);
  boat.userData.swing = true;

  // deck stores (dynamic-ish props, visual)
  const props = [];
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group();
    const kind = i % 4;
    if (kind === 0) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 10), rustSteel);
      d.rotation.z = Math.PI / 2; g.add(d);
    } else if (kind === 1) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), rustSteel); g.add(m);
    } else if (kind === 2) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 12), paintDark); g.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.8), steel); g.add(m);
    }
    g.position.set(-66 + Math.random() * 130, 0.6, (Math.random() - 0.5) * HULL * 1.6);
    g.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
    group.add(g);
    props.push(g);
  }

  scene.add(group);
  shipGroupRef = group;

  // ---- low-poly collision proxy (also used to build the physics collider) ---
  const colliders = [];
  const addC = (hx, hy, hz, x, y, z) => colliders.push({ h: [hx, hy, hz], p: [x, y, z] });

  // main deck slab
  addC(L / 2 - 2, 0.6, HULL * 0.985, 0, -0.6, 0);
  // bulwark walls along both sides (segmented to follow the taper)
  for (let i = 0; i < 24; i++) {
    const t0 = i / 24, t1 = (i + 1) / 24;
    const x0 = -L / 2 + t0 * L, x1 = -L / 2 + t1 * L;
    const zt = (t) => halfBeam(t) * 0.985;
    for (const side of [-1, 1]) {
      const xc = (x0 + x1) / 2;
      const z0 = side * zt(t0), z1 = side * zt(t1);
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (Math.abs(z1) < 1.5) continue;
      colliders.push({
        h: [len / 2 + 0.05, 0.95, 0.14],
        p: [xc, 0.62, (z0 + z1) / 2],
        ry: Math.atan2(-(z1 - z0), x1 - x0),
      });
    }
  }
  // stern face
  addC(0.7, 2.0, HULL * 0.9, -L / 2 + 0.6, 1.4, 0);
  // forecastle step
  addC(8, 1.0, 13, 84, 0.9, 0);
  // accommodation
  addC(houseW / 2, 10, houseD / 2, houseX, 8.5, 0);
  addC((houseW * 0.82) / 2, 2.0, (houseD + 9) / 2, houseX + 2.0, topY + 1.6, 0);
  // funnel
  addC(2.6, 5, 2.6, funX, topY + 2.5, 0);
  // bridge decks
  for (const b of bridges) addC(1.5, 0.2, b.span / 2, b.x, 15.6, 0);
  // crane legs
  for (const cx of [34, -28]) {
    for (const z of [-9, 9]) addC(0.8, 11, 0.8, cx, 11, z);
    addC(1.0, 0.9, 11, cx, 22, 0);
  }

  return {
    group,
    colliders,
    deckMat,
    hull,
    radar: scanner,
    floods,
    ladders: bridges,
    house: { x: houseX, w: houseW, d: houseD, topY },
  };
}
