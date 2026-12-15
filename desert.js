import { seasons, clay, alluvium } from "./seasonal.js";

import { readSurface } from "./dune-field.js";
import { weatherPass } from "./dust.js";
import { hunter } from "./spider.js";
import { spunSilk, anchors } from "./silk.js";
import { oasis } from "./oasis.js";
import * as T from "three";
import { erg, palettes } from "./dune-field.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
export async function start(report) {
  const el = (id) => document.getElementById(id),
    args = new URLSearchParams(location.search),
    seed =
      Number(args.get("seed")) >>> 0 ||
      crypto.getRandomValues(new Uint32Array(1))[0],
    canyon = document.body.hasAttribute("data-canyon"),
    rand = createRng(seed + 9).float;
  const { sin, cos, PI, abs, max, min } = Math,
    V = (...a) => new T.Vector3(...a),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.16, 4100),
    renderer = new T.WebGLRenderer({ antialias: true }),
    canvas = renderer.domElement,
    p = camera.position;
  document.body.append(canvas);
  renderer.setPixelRatio(min(devicePixelRatio, 1.55));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  onresize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  onresize();
  const generate = canyon ? (await import("./erg.js")).erg : erg;
  const field = generate(seed, canyon),
    { shore, n, wind, phase, angle } = field,
    { terrain, rocks } = await new Promise((resolve, reject) => {
      report(4, `Starting terrain worker · seed ${seed}`);
      const worker = new Worker(new URL("./erg-worker.js", import.meta.url), {
        type: "module",
      });
      worker.onerror = (e) => {
        worker.terminate();
        reject(new Error(e.message || "Terrain worker could not load"));
      };
      worker.onmessage = ({ data }) => {
        if (data.message) return report(data.percent, data.message);
        worker.terminate();
        if (data.error) reject(new Error(data.error));
        else resolve(data);
      };
      worker.postMessage({ seed, canyon });
    }),
    height = readSurface(terrain),
    { h, size, half, step } = terrain;
  terrain.height = height;
  report(85, "Building render mesh and collision heights");
  const solid = canyon
    ? (await import("./rock-grid.js")).sampler(rocks.grid)
    : null;
  const axis = (z) => field.axis(z / 2.45),
    rock = (x, y, z) => (canyon ? solid(x, y / 1.62, z / 2.45) : 100);

  const time = { value: 0 },
    tint = { value: new T.Color() },
    gust = { value: 0 },
    sunDir = V(-0.92, 0.305, 0.23).normalize();
  const river = seasons(
    scene,
    field,
    height,
    time,
    el("season"),
    args.get("water"),
  );
  let palette = seed % palettes.length;
  function pigment() {
    const [label, hex] = palettes[palette];
    tint.value.set(hex);
    el("palette").querySelector("span").textContent = label.toUpperCase();
    el("swatch").style.background = "#" + tint.value.getHexString();
  }
  pigment();
  el("palette").onclick = () => {
    palette = (palette + 1) % palettes.length;
    pigment();
  };
  el("seed").textContent = `ERG　/　${seed}`;
  el("entry").textContent = canyon
    ? "DUNE SEA ↗"
    : "06 / ROCK FORMATION EDITOR ↗";
  el("entry").onclick = () =>
    location.assign(`./${canyon ? "desert" : "narrows"}.html?seed=${seed}`);
  const haze = new T.Color(0xf4c79f);
  scene.fog = new T.FogExp2(haze, 0.00156);
  const sky = new T.Mesh(
    new T.SphereGeometry(3400, 56, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        sun: { value: sunDir },
        gust,
        haze: { value: scene.fog.color },
      },
      vertexShader: `varying vec3 viewRay;void main(){viewRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 viewRay;uniform vec3 sun,haze;uniform float gust;void main(){vec3 d=normalize(viewRay);float y=max(d.y,0.);float s=max(dot(d,sun),0.);vec3 c=mix(haze,mix(vec3(.245,.513,.78),vec3(.033,.124,.295),smoothstep(.12,.81,y)),(1.-exp(-y*8.))*(1.-gust*.84));c+=vec3(1.,.69,.35)*(pow(s,12.)*.28+pow(s,300.)*.82+smoothstep(.99991,.99996,s)*3.);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    }),
  );
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffe2c2, 3.37);
  sun.position.copy(sunDir).multiplyScalar(580);
  sun.position.z -= 100;
  sun.target.position.z = -100;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -285,
    right: 285,
    top: 285,
    bottom: -285,
    near: 1,
    far: 1180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.39;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff7ff, 0xe09271, 1.02));
  function mesh(g, m, shadow = true) {
    const o = new T.Mesh(g, m);
    scene.add(o);
    o.castShadow = shadow;
    o.receiveShadow = true;
    return o;
  }

  function material(stone) {
    const m = new T.MeshStandardMaterial({
      roughness: 0.93,
      vertexColors: true,
    });
    m.customProgramCacheKey = () => (stone ? "beds" : "sand");
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { time, tint, gust });
      if (!stone) {
        s.uniforms.waterShift = river.shift;
        s.uniforms.dryness = river.dryness;
        s.vertexShader =
          "attribute float channel;varying float riverbed;\n" +
          s.vertexShader.replace(
            "void main() {",
            "void main(){riverbed=channel;",
          );
        s.fragmentShader =
          "varying float riverbed;\n" + clay + "\n" + s.fragmentShader;
      }
      s.vertexShader =
        "varying vec3 land;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
 land=position;`,
        );
      s.fragmentShader =
        "varying vec3 land;uniform vec3 tint;uniform float time,gust;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float dist=length(cameraPosition-land);float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 ${stone ? `float b=land.y+.08*land.x+.031*land.z+.28*sin(.25*land.x+land.z*.18);float bed=sin(b*3.4+.67*sin(b*.97));diffuseColor.rgb*=mix(vec3(.39,.161,.079),tint,.23)*(.99+.082*bed+.035*sin(18.*b));` : `diffuseColor.rgb*=tint;${alluvium}`}
 diffuseColor.rgb*=.966+.067*grain;`,
        );
    };
    return m;
  }
  const ground = new T.PlaneGeometry(
      half * 2,
      half * 2,
      size - 1,
      size - 1,
    ).rotateX(-PI / 2),
    channel = new Float32Array(h.length),
    colors = new Float32Array(3 * h.length);
  // Horizon scan from the sunward edge for self-shadowing outside the local shadow camera.
  const horizons = new Float32Array(size);
  horizons.fill(-1000);
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const id = j * size + i,
        y = h[id];
      ground.attributes.position.setY(id, y);
      const shade =
        0.75 * horizons[j] + 0.25 * (horizons[j + 1] ?? -1000) - step * 0.332;
      horizons[j] = max(y, shade);
      const k =
        (1 - 0.48 * T.MathUtils.smoothstep(shade - y, 0, 2)) *
        (0.95 + 0.055 * n(i * 0.032, j * 0.032));
      const d = shore(i * step - half, j * step - half),
        green =
          (1 - T.MathUtils.smoothstep(d, 2, 9)) *
          (0.39 + 0.38 * n(i * 0.12, j * 0.1)) *
          T.MathUtils.smoothstep(d, -1, 2);
      channel[id] = 1 - T.MathUtils.smoothstep(d, 4, 10);
      colors.set(
        [
          k * (1 - green * 0.73),
          k * (1 - green * 0.19),
          k * (1 - green * 0.67),
        ],
        3 * id,
      );
    }
  ground.setAttribute("channel", new T.BufferAttribute(channel, 1));
  ground.setAttribute("color", new T.BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  mesh(ground, material(false), false);
  if (canyon) {
    const { positions, indices } = rocks,
      cliff = new T.BufferGeometry(),
      c = new Float32Array(positions.length);
    cliff.setAttribute("position", new T.BufferAttribute(positions, 3));
    cliff.setIndex(new T.BufferAttribute(indices, 1));
    cliff.scale(1, 1.62, 2.45);
    cliff.computeVertexNormals();
    for (let i = 0; i < c.length; i += 3) {
      const x = positions[i],
        y = positions[i + 1],
        z = positions[i + 2],
        b = y + 0.09 * x + 0.035 * z;
      const k =
        0.85 +
        0.29 * n(0.23 * b, z * 0.035) +
        0.13 * n(x * 0.69 + z * 0.36, b * 0.87) +
        0.16 * n(x * 0.045, b * 0.07);
      c.set([k, k, k], i);
    }
    cliff.setAttribute("color", new T.BufferAttribute(c, 3));
    mesh(cliff, material(true));
    // Eroded rubble fans along the cliff toes.
    for (let j = 0; j < 6; j++) {
      const g = new T.IcosahedronGeometry(1, 2),
        v = g.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const a = V().fromBufferAttribute(v, i);
        a.multiplyScalar(1 + 0.24 * n(a.x + j + a.z * 0.94, a.y * 2));
        v.setXYZ(i, a.x, a.y, a.z);
      }
      g.computeVertexNormals();
      const m = new T.InstancedMesh(
          g,
          new T.MeshStandardMaterial({ color: 0xa2583a }),
          630,
        ),
        o = new T.Object3D();
      scene.add(m);
      m.receiveShadow = m.castShadow = true;
      for (let i = 0; i < 630; i++) {
        const z = (-272 + rand() * 318) * 2.45,
          x = axis(z) + (rand() < 0.5 ? -1 : 1) * (6 + rand() * 14),
          r = 0.064 + rand() ** 4 * 0.85;
        o.position.set(x, height(x, z), z);
        o.rotation.y = rand() * 6;
        o.scale.set(r, r * 0.57, r * 0.84);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
    }
  }
  report(92, "Growing oasis vegetation");
  const grove = oasis(
    scene,
    height,
    shore,
    createRng(seed + 14).float,
    time,
    field,
  );
  // A second habitat: thread the grove between actual points on the palm trunks.
  const thicket = grove.trees
    .filter((t) => t.x > 110 && t.x < 240 && Math.abs(t.z - 104) < 49)
    .sort((a, b) => b.x - a.x)
    .slice(0, 6);
  const den = V((thicket[0]?.x ?? 193) + 4, 0, thicket[0]?.z ?? 104);
  den.y = height(den.x, den.z) + 1;
  const silk = spunSilk(scene, rand);
  const threads = [];
  for (const t of thicket) {
    const from = den.clone().add(V(0, 2, 0)),
      toward = V(t.x + t.lean * 0.16, t.y + t.h * 0.4, t.z + t.leanZ * 0.16);
    const hit = anchors([t.stem], from, [toward.sub(from)])[0];
    if (hit) threads.push(hit);
  }
  for (let i = 1; i < threads.length; i++) {
    const a = threads[i - 1],
      b = threads[i];
    silk.cable(a, b, 0.31);
    silk.sheet(
      a,
      b,
      V(a.x, height(a.x, a.z), a.z),
      V(b.x, height(b.x, b.z), b.z),
      0.55,
    );
  }
  const inhabitant = hunter(scene, {
    home: den,
    ground: height,
    allowed: (q) => !grove.blocked(q) && shore(q.x, q.z) > 1,
    random: rand,
    range: 20,
    scale: 0.78,
  });
  const stops = canyon
    ? [43, -53, -106, -163, -214, -264].map((z) => [axis(z * 2.45), z * 2.45])
    : [
        [194, 84],
        [44, 12],
        [-83, -161],
        [-211, -254],
        [12, -372],
      ];
  const flags = stops.map(([x, z], i) => {
    const base = height(x, z),
      pole = mesh(
        new T.CylinderGeometry(0.047, 0.075, 5.6, 12),
        new T.MeshStandardMaterial({ color: 0x412b23 }),
      );
    pole.position.set(x, base + 2.65, z);
    const cloth = mesh(
      new T.PlaneGeometry(2, 1.1, 22, 5),
      new T.MeshStandardMaterial({ color: 0x107b88, side: T.DoubleSide }),
    );
    cloth.position.set(x + 1, base + 4.75, z);
    const pot = mesh(
      new T.LatheGeometry(
        [
          [0, 0],
          [0.45, 0],
          [0.53, 0.48],
          [0.4, 0.81],
          [0.17, 0.91],
          [0.19, 1.01],
          [0, 1.01],
        ].map((q) => new T.Vector2(...q)),
        28,
      ),
      new T.MeshStandardMaterial({ color: 0x387b82 }),
    );
    pot.position.set(x + 0.55, base, z);
    return { cloth, loc: V(x, base, z), found: false };
  });
  let flying = !canyon,
    water = 100,
    finished = false;
  const keys = new Set();
  camera.rotation.order = "YXZ";
  function visit(name) {
    flying = name !== "rock";
    if (name === "den") {
      inhabitant.reset();
      p.set(den.x + 3, height(den.x + 3, den.z + 10) + 2.2, den.z + 10);
      camera.lookAt(den);
    } else if (name === "west" || name === "east") {
      const b = field.basins[name === "west" ? 1 : 2],
        z = name === "west" ? 203 : 4,
        x = field.center(z, b);
      p.set(x + 26, field.stage(z) + 62, z + 56);
      camera.lookAt(x, field.stage(z), z);
    } else if (name === "oasis") {
      p.set(180, 19, 146);
      camera.rotation.set(-0.32, 0.55, 0);
    } else if (["river", "source", "delta", "outlet"].includes(name)) {
      const z = { river: 4, source: -108, delta: 311, outlet: 190 }[name],
        x = field.center(z);
      p.set(x + 21, field.stage(z) + 36, z + 26);
      camera.lookAt(x, field.stage(z), z);
    } else if (name === "rock") {
      p.set(0, height(0, 122) + 1.78, 122);
      camera.rotation.set(0.295, Math.atan2(p.x - axis(-9), 30), 0);
    } else {
      p.set(342, height(342, 216) + 49, 216);
      camera.rotation.set(
        args.get("weather") === "tornado" ? 0.055 : -0.235,
        0.804,
        0,
      );
    }
    el("spring").value = name;
  }
  visit(args.get("entry") || (canyon ? "rock" : "erg"));
  el("spring").onchange = (e) => {
    visit(e.target.value);
    e.target.blur();
  };
  function nearest() {
    return flags
      .filter((f) => !f.found)
      .sort(
        (a, b) => p.distanceToSquared(a.loc) - p.distanceToSquared(b.loc),
      )[0];
  }
  onkeydown = (e) => {
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "Space") inhabitant.repel();
    if (e.code === "KeyH") river.cycle();
    if (e.code === "KeyT") setWeather((mode + 1) % 4);
    if (e.code === "KeyR")
      location.assign(canyon ? "./narrows.html" : "./desert.html");
    if (e.code === "KeyG" && rock(p.x, height(p.x, p.z) + 1.78, p.z) > 1)
      flying = !flying;
    if (e.code === "KeyF" && !finished) {
      if (river.near(p)) water = 100;
      const f = nearest();
      if (f && p.distanceTo(f.loc) < 4.5) {
        f.found = true;
        water = 100;
        f.cloth.material.color.set(0xf6e4af);
        finished = !nearest();
      }
    }
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => keys.clear();
  canvas.onclick = () => canvas.requestPointerLock?.()?.catch(() => {});
  onpointermove = (e) => {
    if (!document.pointerLockElement && !e.buttons) return;
    camera.rotation.y -= e.movementX * 0.0024;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.0024,
      -1.53,
      1.53,
    );
  };
  const dustGeo = new T.BufferGeometry(),
    dustPos = new Float32Array(15000);
  dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: 0xffedc6,
      size: 0.032,
      transparent: true,
      depthWrite: false,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const core = V(),
    funnel = { value: 0 },
    draw = weatherPass(
      renderer,
      scene,
      camera,
      seed,
      terrain,
      time,
      gust,
      tint,
      core,
      funnel,
    );
  const modes = ["AUTO", "CLEAR", "SANDSTORM", "TORNADO"];
  let mode = Math.max(
    0,
    modes.indexOf((args.get("weather") || "").toUpperCase()),
  );
  function setWeather(i) {
    mode = i;
    el("mode").textContent = modes[i] + " ↻";
  }
  setWeather(mode);
  el("mode").onclick = () => setWeather((mode + 1) % 4);
  report(97, "Compiling shaders and drawing first frame");
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = min(0.08, max(0, (now - last) / 1000));
    last = now;
    const t = (time.value += dt);
    river.update(p);
    const pulse = sin(t * 0.047 + phase * 0.16 - 0.4);
    const storm = (gust.value =
      mode === 0
        ? T.MathUtils.smoothstep(pulse, 0.76, 1)
        : [0, 0, 1, 0.15][mode]);
    funnel.value =
      mode === 3
        ? 1
        : mode === 0
          ? T.MathUtils.smoothstep(-pulse, 0.68, 0.96)
          : 0;
    const cx = 187 + 67 * sin(t * 0.075),
      cz = 45 + 54 * sin(t * 0.096);
    core.set(cx, height(cx, cz), cz);
    scene.fog.density = 0.00186;
    sun.intensity = 3.37 - storm * 2.1;
    const fast = keys.has("ShiftLeft"),
      dir = V(
        +keys.has("KeyD") - keys.has("KeyA"),
        0,
        +keys.has("KeyS") - keys.has("KeyW"),
      ).applyAxisAngle(V(0, 1, 0), camera.rotation.y);
    if (flying) dir.y = +keys.has("KeyE") - keys.has("KeyQ");
    dir
      .normalize()
      .multiplyScalar(
        dt * (flying ? (fast ? 69 : 24) : fast ? 9 : 4.6) * (1 - storm * 0.32),
      );
    const rel = p.clone().sub(core),
      radius = Math.hypot(rel.x, rel.z),
      force =
        (funnel.value * (1 - T.MathUtils.smoothstep(radius, 9, 68)) * dt) /
        max(1, radius);
    dir.x += force * (-rel.z * 16 - rel.x * 4);
    dir.z += force * (rel.x * 16 - rel.z * 4);
    if (!flying) {
      if (river.near(p)) dir.multiplyScalar(0.52);
      else if (river.muddy(p)) dir.multiplyScalar(0.69);
    }
    const count = max(1, Math.ceil(dir.length() / 0.48));
    for (let i = 0; i < count; i++)
      for (const key of ["x", "z", "y"]) {
        const q = p.clone();
        q[key] += dir[key] / count;
        const base = height(q.x, q.z);
        const pool = river.level(q.x, q.z);
        q.y = flying
          ? max(pool + 0.5, base + 1.1, min(410, q.y))
          : max(pool + 0.59, base + 1.78);
        if (
          !grove.blocked(q) &&
          abs(q.x) < 1120 &&
          abs(q.z) < 1120 &&
          rock(q.x, q.y, q.z) > 0.84 &&
          rock(q.x, q.y - 0.79, q.z) > 0.5
        )
          p.copy(q);
      }
    if (!finished && !flying) {
      water = max(0, water - dt * (0.38 + (fast ? 0.54 : 0) + storm * 0.54));
      if (!water) {
        p.set(0, height(0, 56) + 1.78, 56);
        water = 100;
        for (const f of flags) {
          f.found = false;
          f.cloth.material.color.set(0x107b88);
        }
      }
    }
    for (const { cloth } of flags) {
      const a = cloth.geometry.attributes.position;
      for (let i = 0; i < a.count; i++)
        a.setZ(
          i,
          (a.getX(i) + 1) * 0.126 * sin(a.getX(i) * 5 - t * 6 + a.getY(i)),
        );
      a.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
    }
    for (let i = 0; i < 5000; i++) {
      const x = p.x + ((i * 23.3 + t * wind) % 140) - 70,
        z = p.z + ((i * 57.217 - t * 3 + 140000) % 140) - 70;
      dustPos.set(
        [
          x,
          height(x, z) +
            0.18 +
            (i % 17) * (0.052 + storm * 0.51) +
            0.12 * sin(t * 3 + i),
          z,
        ],
        3 * i,
      );
    }
    dustGeo.attributes.position.needsUpdate = true;
    dust.material.opacity = 0.105 + 0.32 * storm;
    const target = nearest(),
      d = target?.loc
        .clone()
        .sub(p)
        .applyQuaternion(camera.quaternion.clone().invert());
    el("guide").textContent = !d
      ? "TRAVERSE COMPLETE"
      : d.length() < 4.5
        ? "F　/　CLAIM WATER CACHE"
        : `${d.z < 0 && abs(d.x) < abs(d.z) * 0.18 ? "↑" : d.x > 0 ? "→" : "←"}　${Math.round(d.length())} M　/　WATER CACHE`;

    if (!flying && river.muddy(p) && !finished)
      el("guide").textContent = "SOFT MUD　/　REDUCED PACE";
    if (river.near(p) && !finished)
      el("guide").textContent = "F　/　DRINK FROM SPRING";
    silk.update(t);
    const response = inhabitant.update(t, dt, p, dir.lengthSq() > 0.001);
    if (response.chase || p.distanceTo(den) < 21)
      renderer.shadowMap.needsUpdate = true;
    if (response.chase) {
      el("guide").textContent = "SPIDER　/　SPACE TO REPEL";
      if (response.hit && !flying) water = Math.max(0, water - 16);
    }
    el("weather").textContent =
      `${funnel.value > 0.4 ? "TORNADO" : storm > 0.35 ? "DUST STORM" : "TRADE WIND"}　${Math.round(wind * (1 + storm * 1.6))} M/S`;
    el("water").textContent =
      `${flying ? "FLIGHT" : "ON FOOT"}　·　WATER ${Math.ceil(water)}%`;
    el("supply").value = water;
    el("mission").textContent =
      `CACHES　${flags.filter((f) => f.found).length} / ${flags.length}`;
    sky.position.copy(p);
    canvas.dataset.position = p.toArray().join(",");
    draw();
    if (el("loading")) {
      report(100, "Ready");
      el("loading").remove();
    }
  });
}
