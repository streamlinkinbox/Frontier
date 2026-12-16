import * as T from "three";
// All bays share the same structural grid and slab datum. Distances increase towards -Z.
export function facility(
  s,
  { scene, box, tube, put, cube, lit, noise, group, part, moves, round, cam },
) {
  const steel = 0x354453,
    graphite = 0x1a2530,
    alum = 0x83929a,
    porcelain = 0xc6ced0,
    amber = 0xd38a29,
    cyan = 0x96eaff;
  const trim = [0x31737c, 0x437960, 0x9c4566, 0xab6728, 0x426a88, 0x536683];
  const surfaces = new T.MeshStandardMaterial({
    roughness: 0.68,
    metalness: 0.19,
  });
  surfaces.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec3 locationP;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocationP=(instanceMatrix*vec4(position,1.)).xyz;",
      );
    u.fragmentShader =
      noise +
      "varying vec3 locationP;\n" +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 p=vec2(locationP.x+locationP.z,locationP.y);
 float streak=n(p*vec2(1.9,.13));float grime=fb(p*.44);vec2 panel=p/vec2(3.,2.5);vec2 border=min(fract(panel),1.-fract(panel));
 diffuseColor.rgb*=(.59+.25*grime+.11*streak+.13*hash(floor(panel))+.09*n(p*27.))*(.68+.32*smoothstep(.002,.014,min(border.x,border.y)));`,
      );
  };
  const skin = (x, y, z, w, h, d, c) =>
    put(cube, x, y, z, w, h, d, c, 0, 0, 0, surfaces);
  const glow = (x, y, z, w, h, d, c = 0xe1f5ff) =>
    put(cube, x, y, z, w, h, d, c, 0, 0, 0, lit);
  const slab = new T.MeshStandardMaterial({ roughness: 0.44, metalness: 0.23 });
  slab.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec3 P;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n P=position;",
      );
    u.fragmentShader =
      noise +
      "varying vec3 P;\n" +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 q=P.xz;vec2 panel=q/5.;vec2 edge=min(fract(panel),1.-fract(panel));float joint=smoothstep(.001,.004,min(edge.x,edge.y));
 float dust=fb(q*.64);float chips=n(q*38.);
 float gloss=pow(abs(cos(q.x*.1122)),24.)*pow(abs(sin((q.y+5.)*.15708)),3.);
 diffuseColor.rgb=vec3(.195,.22,.235)*(.47+.37*dust+.22*chips+.14*hash(floor(panel)))*(.54+.46*joint)+gloss*.07;
 diffuseColor.rgb*=1.-.31*exp(-abs(mod(q.y+120.,300.)-150.)*.031)*smoothstep(17.,42.,abs(q.x));`,
      );
  };
  const floor = new T.Mesh(
    new T.PlaneGeometry(280, 1900).rotateX(-Math.PI / 2).translate(0, 0, -830),
    slab,
  );
  floor.receiveShadow = true;
  scene.add(floor);
  function label(x, y, z, title, sub, color, w = 16) {
    const page = document.createElement("canvas");
    page.width = 1024;
    page.height = 224;
    const ctx = page.getContext("2d");
    ctx.fillStyle = "#15232f";
    ctx.fillRect(0, 0, 1024, 224);
    ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
    ctx.fillRect(0, 0, 27, 224);
    ctx.fillStyle = "#a2c5d0";
    ctx.font = "600 35px monospace";
    ctx.fillText(sub, 60, 59);
    ctx.fillStyle = "#edf8f9";
    ctx.font = "bold 96px Arial";
    ctx.fillText(title, 55, 177, 902);
    const map = new T.CanvasTexture(page);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.Mesh(
      new T.PlaneGeometry(w, w * 0.219),
      new T.MeshBasicMaterial({ map }),
    );
    m.position.set(x, y, z);
    scene.add(m);
  }
  const roofGlass = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
  });
  const height = [34, 58, 56, 70, 106, 118];
  for (let j = 0; j < 6; j++) {
    const Z = -30 - 300 * j,
      H = height[j],
      color = trim[j],
      end = Z - 150;
    // Compartment envelope, overhead sawtooth glazing and fabricated roof trusses.
    for (const side of [-1, 1]) {
      skin(side * 140, H / 2, Z, 1.2, H, 300, alum);
      skin(side * 84, H, Z, 112, 0.85, 300, steel);
      for (let k = 0; k < 3; k++)
        tube(
          side * (24 + k * 2),
          H - 6.4,
          Z,
          1.36,
          300,
          1.36,
          k === 1 ? amber : alum,
          Math.PI / 2,
        );
      for (let y = 6; y < H - 7; y += 12) {
        skin(side * 136, y, Z, 8, 0.56, 300, steel);
        box(side * 132, y + 1.3, Z, 0.11, 0.12, 300, amber);
        box(side * 132, y + 0.67, Z, 0.1, 0.1, 300, graphite);
      }
    }
    for (let k = -7; k <= 7; k++) {
      const z = Z + 20 * k;
      for (const y of [H - 1, H - 5]) box(0, y, z, 280, 0.59, 0.61, steel);
      for (let i = -17; i <= 17; i++)
        box(
          i * 8,
          H - 3,
          z,
          0.29,
          8.98,
          0.29,
          alum,
          0,
          0,
          i % 2 ? 1.107 : -1.107,
        );
      for (let i = -3; i <= 3; i++)
        box(i * 8, H - 0.48, z, 0.25, 0.45, 20, steel);
      for (const a of [-1, 1]) {
        const x = a * 125;
        skin(x, H * 0.5, z, 2.3, H, 3, porcelain);
        for (const f of [-1, 1])
          box(x, H * 0.5, z + f * 1.54, 3, H, 0.31, steel);
        box(x, 3.1, z, 3, 6.2, 3.42, color);
        for (let i = 0; i < H; i += 4) box(x, i, z, 3.34, 0.24, 3.75, steel);
        for (const X of [14, 42, 90]) {
          box(a * X, H - 5.5, z, 1.2, 0.54, 13, graphite);
          glow(a * X, H - 5.8, z, 0.78, 0.14, 12.6);
        }
      }
    }
    if (j === 0 || j === 5) {
      for (const a of [-1, 1]) {
        const x = a * 19,
          z = Z + 16;
        if (j === 5 && a < 0) continue;
        for (let k = 0; k < 3; k++) {
          const Z0 = z - k * 9;
          skin(x, 1.1, Z0, 3.6, 2.2, 7, alum);
          for (const u of [-1, 1]) {
            box(x + u * 1.84, 1.32, Z0, 0.16, 1.65, 6.8, graphite);
            for (let q = -2; q <= 2; q++)
              box(
                x + u * 1.97,
                1.26,
                Z0 + q * 1.27,
                0.13,
                1.34,
                1.18,
                porcelain,
              );
            tube(x + u * 1.59, 3.44, Z0, 0.12, 3, 0.12, steel);
          }
          box(x, 4.78, Z0, 3.94, 0.34, 6.85, color);
          glow(x, 4.56, Z0, 3.45, 0.12, 5.86);
          for (let q = -2; q <= 2; q++) {
            box(x, 2.57, Z0 + q * 1.21, 1.3, 0.81, 1, steel);
            tube(x, 3.13, Z0 + q * 1.21, 0.62, 0.47, 0.62, alum);
          }
          s.obstacles.push({ x, d: -Z0, radius: 2.85, h: 5 });
        }
      }
    }
    // An enclosed inspection gallery spans the clear transfer aisle in each cell.
    for (const offset of [-88, 86]) {
      const z = Z + offset;
      for (const a of [-1, 1]) {
        const x = 48 * a;
        skin(x, 9, z, 2.6, 18, 5.5, porcelain);
        skin(x, 3, z, 2.75, 6, 5.6, color);
        s.obstacles.push({ x, d: -z, radius: 2.6, h: 17 });
        for (const y of [2, 3.5, 5]) box(x, y, z, 2.85, 0.17, 5.72, porcelain);
        for (const b of [-1, 1])
          box(x + b * 4.3, 8.7, z, 0.67, 10, 0.8, steel, 0, 0, -b * 0.98);
      }
      skin(0, 12, z, 267, 1.64, 6.4, steel);
      skin(0, 18, z, 267, 1.04, 6.9, alum);
      box(0, 15, z, 266, 4.7, 5.84, 0x1c3642);
      for (let i = -43; i <= 43; i++) {
        box(i * 3, 15, z, 0.16, 5, 6.1, alum);
        if ((i + j) % 4)
          glow(
            i * 3 + 1.4,
            16.66,
            z + 2.94,
            2.56,
            0.12,
            0.12,
            i % 3 ? 0x99bed0 : 0xffdd9d,
          );
      }
      for (let i = -5; i <= 5; i++) {
        glow(i * 8, 11.08, z, 4.6, 0.08, 0.58);
        box(i * 8, 11.17, z, 5, 0.15, 0.84, graphite);
      }
      for (const f of [-1, 1])
        tube(
          0,
          10.2,
          z + 2 * f,
          0.71,
          258,
          0.71,
          f === 1 ? color : alum,
          0,
          0,
          Math.PI / 2,
        );
      label(
        s.path(-z),
        14.89,
        z + 3.32,
        s.stations[j],
        `HELIOS   /   0${j + 1}     •     TRANSFER GALLERY`,
        color,
        19,
      );
    }
    // Mechanical service spines and illuminated windows, tying each process bay into the next.
    for (const a of [-1, 1]) {
      const x = a * 53;
      for (let k = -6; k <= 6; k++) {
        const z = Z + k * 22;
        if (Math.abs(k) < 3) continue;
        skin(x, 5, z, 3.5, 10, 2.4, alum);
        box(x, 2, z, 3.64, 4, 2.56, color);
        for (let l = 0; l < 3; l++) {
          const y = 6 + l * 1.48;
          tube(
            x - a * 2.52,
            y,
            z,
            1.16,
            22,
            1.16,
            l === 1 ? color : porcelain,
            Math.PI / 2,
          );
          for (const o of [-9, 0, 9])
            tube(x - a * 2.52, y, z + o, 1.36, 0.22, 1.36, steel, Math.PI / 2);
        }
        s.obstacles.push({ x, d: -z, radius: 2, h: 10 });
      }
    }
    // Equipment lockups are recessed to either side of the transfer openings.
    for (const a of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const x = a * (71 + 12 * k),
          z = Z + 118;
        skin(x, 3.4, z, 10.7, 6.8, 11, alum);
        skin(x, 6.96, z, 11, 0.32, 11.45, graphite);
        for (let q = -2; q <= 2; q++) {
          const X = x + q * 2.01;
          box(X, 3.4, z + 5.55, 1.89, 5.93, 0.16, graphite);
          for (let l = 0; l < 11; l++)
            box(X, 1.03 + l * 0.47, z + 5.68, 1.76, 0.16, 0.12, steel);
          glow(X, 6.23, z + 5.68, 1.3, 0.095, 0.13, q === 0 ? 0xffb343 : cyan);
        }
        s.obstacles.push({ x, d: -z, radius: 6.55, h: 7 });
      }
      // Slotted trench covers, rack-mounted valves and expansion couplings.
      for (const side of [-1, 1]) {
        const x = a * 24,
          z = Z + side * 56;
        box(x, 0.024, z, 0.88, 0.04, 60, graphite);
        for (let k = -74; k <= 74; k++)
          box(x, 0.053, z + k * 0.4, 0.86, 0.04, 0.18, steel);
        box(x + a * 1.2, 0.014, z, 0.08, 0.024, 60, amber);
        for (let k = 0; k < 3; k++) {
          const X = a * (37 + 4 * k),
            Z0 = z + side * 4;
          box(X, 0.25, Z0, 3.9, 0.5, 6, steel);
          tube(X, 3.38, Z0, 2.84, 6.2, 2.84, alum);
          for (const h of [1, 2.4, 5.34, 6.51])
            tube(X, h, Z0, 3, 0.15, 3, graphite);
          tube(X, 7.46, Z0, 0.42, 1.9, 0.42, color);
          box(X, 4, Z0 + 1.46, 1.55, 1.17, 0.14, porcelain);
          tube(X, 1.7, Z0 + 1.8, 0.35, 1.57, 0.35, steel, Math.PI / 2);
          tube(X, 1.7, Z0 + 2.6, 0.78, 0.18, 0.78, amber, Math.PI / 2);
          s.obstacles.push({ x: X, d: -Z0, radius: 1.86, h: 7 });
        }
        tube(
          a * 41,
          8.34,
          z + side * 4,
          0.49,
          9,
          0.49,
          color,
          0,
          0,
          Math.PI / 2,
        );
      }
    }
    // Secondary gallery returns join the cross-bridges along the lab walls.
    for (const a of [-1, 1]) {
      const x = a * 115;
      skin(x, 12, Z, 7, 1.25, 300, steel);
      for (const y of [13.3, 14])
        box(x - a * 3.42, y, Z, 0.12, 0.092, 300, amber);
      for (let q = -29; q <= 29; q++)
        box(x - a * 3.42, 13.28, Z + q * 5, 0.1, 1.62, 0.11, steel);
      for (let q = -6; q <= 6; q++) {
        const z = Z + q * 23;
        skin(x, 6, z, 1.32, 12, 1.32, alum);
        s.obstacles.push({ x, d: -z, radius: 1, h: 12 });
        for (const k of [-1, 1])
          box(x, 9.72, z + 2.1 * k, 0.42, 5.49, 0.53, graphite, 0.84 * k);
      }
    }
    // Roof membrane, rails and panel joints close the glazed centre strip.
    put(cube, 0, H + 0.2, Z, 56, 0.12, 300, 0xc3e6ff, 0, 0, 0, roofGlass);
    for (let k = -6; k <= 6; k++) {
      const x = k * 20;
      skin(x, 12 + H * 0.5, end + 1.93, 0.98, H - 24, 1, steel);
      for (let y = 26; y < H; y += 13)
        box(x, y, end + 2.67, 20, 0.36, 0.82, alum);
    }
    const door = s.path(-end),
      high = Math.max(H, height[j + 1] || 27);
    for (const a of [-1, 1]) {
      const edge = door + a * 21;
      skin(
        (edge + a * 140) * 0.5,
        high / 2,
        end,
        140 - a * edge,
        high,
        3,
        porcelain,
      );
      skin(edge, 10, end, 2, 20, 6, steel);
      skin(edge, 4, end, 2.25, 8, 6.25, color);
      glow(edge - a * 1.15, 5, end, 0.19, 9, 6.36, cyan);
      for (let k = 0; k < 6; k++)
        box(
          edge,
          1 + k * 1.1,
          end + 3.16,
          2.15,
          0.31,
          0.15,
          amber,
          0,
          0,
          a * 0.35,
        );
      for (let k = 0; k < 6; k++) {
        const X = edge + a * (5 + 9 * k);
        skin(X, 5, end + 2, 7.6, 10, 1.3, steel);
        for (let i = 0; i < 14; i++)
          box(X, 1 + i * 0.56, end + 2.72, 7.34, 0.17, 0.2, alum);
      }
    }
    skin(door, (high + 14) / 2, end, 42, high - 14, 3, steel);
    for (let k = 0; k < 13; k++)
      box(door, 14.5 + k * 0.47, end + 1.6, 40, 0.34, 0.52, alum);
    label(
      door,
      18,
      end + 2.4,
      j === 5 ? "DEPARTURES" : s.stations[j + 1],
      `BULKHEAD    0${j + 1}    /    CLEARANCE   14 M`,
      color,
      25,
    );
    for (const a of [-1, 1]) {
      const X = door + a * 19;
      for (let i = 0; i < 14; i++)
        box(X, 0.035, end + 5 + i * 0.82, 1.1, 0.045, 0.28, amber, 0, a * 0.68);
    }
    // Long-travel overhead bridge cranes, with a moving hoist not a road arch.
    if (j === 0 || j === 3 || j === 5) {
      const crane = group(0, H - 10, Z);
      for (const a of [-1, 1]) {
        part(crane, cube, 0, 0, a * 3, 254, 2, 1.54, amber);
        box(a * 125, H - 12, Z, 3, 1, 298, steel);
      }
      const hoist = group(0, 0, 0);
      crane.add(hoist);
      part(hoist, round, 0, -1, 0, 10, 4, 8, amber);
      for (const a of [-1, 1])
        part(hoist, cube, a * 3, -6, 0, 0.15, 10, 0.15, graphite);
      part(hoist, cube, 0, -11, 0, 8, 1.24, 2, amber);
      moves.push((t) => {
        crane.position.z = Z + 58 * Math.sin(t * 0.093 + j);
        hoist.position.x = 32 * Math.sin(t * 0.13 + j);
      });
    }
  }
  skin(0, 17, 120, 280, 34, 2, steel);
  skin(0, 16, -1780, 280, 32, 2, steel);
  skin(0, 32, -1730, 280, 1, 100, steel);
  for (const a of [-1, 1]) skin(a * 140, 16, -1730, 1, 32, 100, steel);
  // Local luminaires track the camera's nearest ceiling bays.
  for (let i = 0; i < 3; i++) {
    const lamp = new T.PointLight(i === 0 ? 0xffeddb : 0xb5ddff, 1750, 59, 2);
    scene.add(lamp);
    moves.push(() => {
      const z = Math.round(cam.position.z / 40) * 40 + (i - 1) * 40;
      lamp.position.set(s.path(-z), 15, z);
    });
  }
}
