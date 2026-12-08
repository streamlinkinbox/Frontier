import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { CFG } from './config.js';
import { Ocean, surfaceY } from './ocean.js';
import { buildShip } from './ship.js';
import { Physics } from './physics.js';
import { Cargo } from './cargo.js';
import { ShipMotion } from './shipMotion.js';
import { Player } from './player.js';
import { Rain, SeaSpray, SplashSystem, Lightning, FunnelSmoke, FogBanks } from './weather.js';
import { buildSky, LightningBolt } from './fx.js';
import { buildPost } from './post.js';
import { buildEnvironment } from './env.js';
import { ObserveCamera } from './observe.js';

/* ============================================================================
   STORM DECK — a 200 m container ship in a Sea State 7 storm.
   No HUD on purpose: walk it, watch it, get out of the way of the cargo.
   ========================================================================== */

const app = document.getElementById('app');
const bootEl = document.getElementById('boot');

// ---------------------------------------------------------------- renderer --
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_HEX = 0x5d6d78;
scene.fog = new THREE.FogExp2(FOG_HEX, 0.0016);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 12000);
camera.rotation.order = 'YXZ';

// ------------------------------------------------------------------ world ---
const env = buildEnvironment(renderer);
scene.environment = env.environment;
scene.environmentIntensity = 1.45;

const ocean = new Ocean(renderer, scene, env.foamTex);
const ship = buildShip(renderer, scene);
const physics = new Physics(ship.colliders);
const cargo = new Cargo(physics, scene, ship.group);
const motion = new ShipMotion(ocean);

// ---------------------------------------------------------------- weather ---
const rain = new Rain(scene, 20000, 36);
const spray = new SeaSpray(scene, 1400);
const splash = new SplashSystem(scene, 7000);
const lightning = new Lightning(scene);
const bolt = new LightningBolt(scene);
const smoke = new FunnelSmoke(scene, new THREE.Vector3(-72, 20.0, 0), 460);
const fogBanks = new FogBanks(scene);
const sky = buildSky(scene);

// ------------------------------------------------------------- light rig ----
// Overcast storm: the whole sky is the light source, so we fake it with a big
// soft hemisphere + one weak directional for shadow shape and specular pop.
const hemi = new THREE.HemisphereLight(0xc6d8e4, 0x2a3538, 2.05);
scene.add(hemi);

const overcast = new THREE.DirectionalLight(0xd2e2ee, 1.75);
overcast.position.set(-120, 190, -230);
overcast.castShadow = true;
overcast.shadow.mapSize.set(2048, 2048);
overcast.shadow.camera.left = -140;
overcast.shadow.camera.right = 140;
overcast.shadow.camera.top = 150;
overcast.shadow.camera.bottom = -150;
overcast.shadow.camera.near = 1;
overcast.shadow.camera.far = 800;
overcast.shadow.bias = -0.0006;
overcast.shadow.normalBias = 0.06;
overcast.shadow.radius = 3;
scene.add(overcast);
scene.add(overcast.target);

// lightning flash lights (two, for direction variance)
const flashLightA = new THREE.DirectionalLight(0xcadcff, 0);
flashLightA.position.set(-400, 500, -700);
scene.add(flashLightA);
scene.add(flashLightA.target);

const flashLightB = new THREE.DirectionalLight(0xa8b8e0, 0);
flashLightB.position.set(500, 420, -600);
scene.add(flashLightB);
scene.add(flashLightB.target);

const ambientFill = new THREE.AmbientLight(0x8ba1b2, 0.32);
scene.add(ambientFill);

// warm working light pools on the cargo deck
const deckLamps = [];
for (const [x, y, z] of [[-44, 17, 0], [26, 17, 0], [-12, 17, 0]]) {
  const pl = new THREE.PointLight(0xffc98a, 52, 62, 2.0);
  pl.position.set(x, y, z);
  scene.add(pl);
  deckLamps.push(pl);
}

// ---------------------------------------------------------------- player ----
const player = new Player(camera, physics, renderer.domElement, ship.group);

// ------------------------------------------------------------------- post ---
const observe = new ObserveCamera(camera, renderer, scene);

// camera mode: WALK (parented to the hull) <-> OBSERVE (free, world space)
let camMode = 'walk';
const _parentM = new THREE.Matrix4();
function setCamMode(mode) {
  if (mode === camMode) return;
  // keep the view continuous while swapping parents
  camera.getWorldPosition(_v1);
  camera.getWorldQuaternion(_v2q);
  if (mode === 'observe') {
    ship.group.remove(camera);
    scene.add(camera);
    camera.position.copy(_v1);
    observe.enter(motion.pos);
    observe.pos.copy(_v1);
  } else {
    scene.remove(camera);
    ship.group.add(camera);
    observe.exit();
    // put the walker back on the deck under the camera
    const local = motion.worldToLocal(_v1.clone());
    player.body.position.set(local.x, Math.max(local.y, 1.2), local.z);
    player.body.velocity.setZero();
  }
  camMode = mode;
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyC') setCamMode(camMode === 'walk' ? 'observe' : 'walk');
});

const post = buildPost(renderer, scene, camera);

// ---------------------------------------------------------------- helpers ---
const clock = new THREE.Clock();
let elapsed = 0;
let flash = 0;
let gust = CFG.storm.gustBase;
let slamTimer = 1.5;
let washTimer = 4;
const gustVec = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v2q = new THREE.Quaternion();

/* ------------------------------------------------------- cargo destabilise */
// A gust tears a lashing: the container gets a shove downhill and tumbles.
function destabiliseCargo() {
  const list = cargo.items.filter(
    (it) => it.isContainer && it.body.mass > 0 &&
      it.body.position.y > 3 && it.body.position.y < 16
  );
  if (!list.length) return null;
  const it = list[Math.floor(Math.random() * list.length)];
  it.body.wakeUp();
  const downhill = Math.sign(motion.roll) || 1;
  const m = it.body.mass;
  it.body.applyImpulse(
    new CANNON.Vec3(
      (Math.random() - 0.5) * 3000 * (m / 16000),
      (700 + Math.random() * 600) * (m / 16000),
      downhill * (3200 + Math.random() * 2400) * (m / 16000)
    ),
    new CANNON.Vec3(0, 1.0, (Math.random() - 0.5) * 3)
  );
  it.body.angularVelocity.set(
    (Math.random() - 0.5) * 1.6,
    (Math.random() - 0.5) * 1.8,
    (Math.random() - 0.5) * 1.6
  );
  return it;
}

/* --------------------------------------------------- green water over deck */
// A boarding sea: the buried side of the hull digs in, a wall of water comes
// over the bulwark and washes across the cargo deck.
function greenWater(xCenter, strength = 1) {
  const side = motion.roll > 0 ? -1 : 1;   // low side
  const halfBeam = CFG.ship.beam * 0.5;

  // impact point at the rail, in ship-local space
  const railLocal = new THREE.Vector3(xCenter, 0.9, side * halfBeam * 0.94);
  const railWorld = motion.localToWorld(railLocal);

  splash.burst(railWorld, Math.round(2600 * strength), {
    spread: 6.5,
    up: 11 * strength,
    dir: new THREE.Vector3(0, 0, -side * 3.2),
  });
  // secondary eruption further along the deck
  splash.burst(motion.localToWorld(new THREE.Vector3(xCenter + 6, 0.7, side * halfBeam * 0.6)),
    Math.round(1400 * strength), { spread: 5, up: 8 * strength });

  // the vertical wall of water breaking over the rail
  splash.curtain(
    motion.localToWorld(new THREE.Vector3(xCenter, 2.6, side * halfBeam * 0.86)),
    new THREE.Vector3(24 * strength, 5.5 * strength, 1),
    new THREE.Vector3(0, 0, -side),
    1.7
  );

  // the sheet of water running across the deck
  splash.wash(
    new THREE.Vector3(xCenter, 0.26, side * halfBeam * 0.2),
    new THREE.Vector3(30, 1, CFG.ship.beam * 1.25),
    new THREE.Vector3(0, 0, -side),
    2.2
  );

  // shove everything loose in the flooded strip
  for (const it of cargo.items) {
    if (it.body.mass <= 0) continue;
    const dx = it.body.position.x - xCenter;
    const dz = it.body.position.z - side * halfBeam * 0.4;
    const d = Math.hypot(dx, dz);
    if (d > 22) continue;
    const f = (1 - d / 22) * strength;
    const m = it.body.mass;
    it.body.wakeUp();
    it.body.applyImpulse(
      new CANNON.Vec3(
        (Math.random() - 0.5) * 200 * m * f / 1000,
        (260 + Math.random() * 260) * m * f / 1000,
        -side * (900 + Math.random() * 700) * m * f / 1000
      ),
      new CANNON.Vec3(0, 0.5, 0)
    );
  }

  // camera reaction if the player is in the wash
  const camWorld = motion.localToWorld(_v1.copy(player.body.position));
  const dist = camWorld.distanceTo(railWorld);
  if (dist < 34) {
    const k = (1 - dist / 34) * strength;
    player.camShake.x += (Math.random() - 0.5) * 0.5 * k;
    player.camShake.y += -0.42 * k;
    player.camShake.z += (Math.random() - 0.5) * 0.5 * k;
    player.camRoll += (Math.random() - 0.5) * 0.16 * k;
  }
}

/* ------------------------------------------------------------------ resize -- */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  post.composer.setSize(w, h);
  post.grade.uniforms.uAspect.value = w / h;
}
window.addEventListener('resize', onResize);

/* ------------------------------------------------------- adaptive quality -- */
// We can't know the player's GPU, so watch real frame time and step the
// renderer down until it is smooth. Movement is frame-rate coupled at the
// dt clamp, so a steady frame rate matters for feel, not just looks.
const QUALITY = {
  level: 0,
  avgMs: 16,
  samples: 0,
  cooldown: 4.0,
  applied: -1,
};
function applyQuality(level) {
  if (QUALITY.applied === level) return;
  QUALITY.applied = level;
  ocean.setResolution(level);
  if (level === 0) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    post.bloom.enabled = true;
    scene.environmentIntensity = 1.45;
  } else if (level === 1) {
    renderer.setPixelRatio(1.0);
    renderer.shadowMap.enabled = true;
    post.bloom.enabled = true;
  } else if (level === 2) {
    renderer.setPixelRatio(0.85);
    renderer.shadowMap.enabled = true;
    post.bloom.enabled = false;
  } else {
    renderer.setPixelRatio(0.7);
    renderer.shadowMap.enabled = false;
    post.bloom.enabled = false;
    overcast.castShadow = false;
  }
  // shadow map toggling needs every material to recompile
  scene.traverse((o) => {
    if (o.isMesh) o.material && (o.material.needsUpdate = true);
  });
  onResize();
}
function updateQuality(dt) {
  QUALITY.cooldown -= dt;
  QUALITY.avgMs += (dt * 1000 - QUALITY.avgMs) * 0.06;
  if (QUALITY.cooldown > 0) return;
  if (QUALITY.avgMs > 52 && QUALITY.level < 3) {
    QUALITY.level++;
    QUALITY.cooldown = 3.0;
    applyQuality(QUALITY.level);
  }
}

/* -------------------------------------------------------------------- loop -- */
window.__fps = 60;
window.__realFps = 60;
let started = false;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 9);
  elapsed += dt;

  // ---------------- storm envelope ----------------------------------------
  gust = CFG.storm.gustBase
    + CFG.storm.gustAmp * (0.5 * Math.sin(elapsed * 0.27)
      + 0.3 * Math.sin(elapsed * 0.61 + 1.1)
      + 0.2 * Math.sin(elapsed * 1.7 + 2.3));
  gust = Math.min(1.2, Math.max(0.2, gust));
  gustVec.set(0.72, 0, 0.69).multiplyScalar(0.6 + gust * 0.8);

  // ---------------- ship motion -------------------------------------------
  motion.step(dt, elapsed);
  ship.group.position.copy(motion.pos);
  ship.group.quaternion.copy(motion.quat);

  // ---------------- physics (ship-frame gravity + pseudo-forces) ----------
  physics.setGravityFromShip(motion.invQuat, new CANNON.Vec3(0, -CFG.gravity, 0), motion.accelLocal);
  physics.step(dt);

  for (const it of cargo.items) {
    if (it.body.mass <= 0) continue;
    it.mesh.position.set(it.body.position.x, it.body.position.y, it.body.position.z);
    it.mesh.quaternion.set(
      it.body.quaternion.x, it.body.quaternion.y,
      it.body.quaternion.z, it.body.quaternion.w
    );
    // lost over the side: recycle onto the deck rather than deleting gameplay
    if (it.body.position.y < -55) {
      it.body.position.set(
        -60 + Math.random() * 130,
        12 + Math.random() * 8,
        (Math.random() - 0.5) * 14
      );
      it.body.velocity.setZero();
      it.body.angularVelocity.setZero();
    }
  }

  // ---------------- deck events -------------------------------------------
  slamTimer -= dt;
  if (slamTimer <= 0) {
    slamTimer = 3.5 + Math.random() * 6.0;
    destabiliseCargo();
  }
  washTimer -= dt;
  if (washTimer <= 0) {
    washTimer = 2.6 + Math.random() * 5.5;
    greenWater(-60 + Math.random() * 135, 0.55 + Math.random() * 0.75);
  }
  // bow slam throws spray over the forecastle
  if (motion.telemetry.slam) {
    const bowWorld = motion.localToWorld(_v1.set(CFG.ship.bowX - 14, 1.5, 0));
    splash.burst(bowWorld, 1600, { spread: 9, up: 16, dir: new THREE.Vector3(0.6, 0, 0) });
    const camW = motion.localToWorld(_v2.copy(player.body.position));
    const d = camW.distanceTo(bowWorld);
    if (d < 55) {
      const k = 1 - d / 55;
      player.camShake.y += -0.3 * k;
      player.camRoll += (Math.random() - 0.5) * 0.08 * k;
    }
  }

  // ---------------- player ------------------------------------------------
  player.update(dt);
  if (window.__camOverride) {
    const o = window.__camOverride;
    // __pos is ship-local, and the camera is a child of the hull, so assign
    // the local point directly (do NOT transform it to world).
    camera.position.set(o.pos[0], o.pos[1], o.pos[2]);
    if (o.look) {
      camera.lookAt(o.look[0], o.look[1], o.look[2]);
      o.yaw = camera.rotation.y; o.pitch = camera.rotation.x;
    }
  }

  if (camMode === 'observe') observe.update(dt, player.keys);

  // ---------------- ocean -------------------------------------------------
  ocean.update(elapsed, motion.pos, motion.forward, flash);

  // ---------------- weather ----------------------------------------------
  // rain works in world space, so hand it the camera's world position
  camera.getWorldPosition(_v2);
  rain.update(elapsed, _v2, gust, flash);
  spray.update(elapsed, flash);
  splash.update(dt, elapsed, flash);
  smoke.update(dt, elapsed, gustVec, flash);
  fogBanks.update(dt, elapsed, gustVec, camera.position);
  sky.material.uniforms.uTime.value = elapsed;
  sky.material.uniforms.uFlash.value = flash;

  // ambient rain splash on deck near the player
  if (Math.random() < dt * 2.2) {
    splash.burst(
      new THREE.Vector3(
        player.body.position.x + (Math.random() - 0.5) * 26,
        0.25,
        player.body.position.z + (Math.random() - 0.5) * 16
      ),
      70, { spread: 1.3, up: 4.0 }
    );
  }

  // ---------------- lightning --------------------------------------------
  lightning.update(dt, elapsed);
  if (lightning.intensity > 1.7) {
    const dir = lightning.dir || new THREE.Vector3(0, 0, -1);
    const far = _v1.copy(dir).setY(0).normalize().multiplyScalar(2600);
    bolt.generate(far, 1500, 1400);
    flashLightA.position.set(far.x * 0.5, 520, far.z * 0.5);
    flashLightB.position.set(-far.x * 0.35, 420, far.z * 0.3);
    sky.material.uniforms.uFlashDir.value.copy(dir);
  }
  flash = Math.max(flash * Math.exp(-dt * 9), lightning.intensity);
  bolt.update(dt, flash);
  flashLightA.intensity = flash * 2.4;
  flashLightB.intensity = flash * 1.3;

  // ---------------- light rig follows the ship ---------------------------
  overcast.target.position.copy(motion.pos);
  overcast.position.copy(motion.pos).add(_v1.set(-160, 230, -260));
  flashLightA.target.position.copy(motion.pos);
  flashLightB.target.position.copy(motion.pos);
  for (let i = 0; i < deckLamps.length; i++) {
    deckLamps[i].position.copy(
      motion.localToWorld(_v1.set([-44, 26, -12][i], 17, 0))
    );
  }

  // ---------------- ship furniture ---------------------------------------
  if (ship.group.userData.radar) ship.group.userData.radar.rotation.y += dt * 1.5;

  // ---------------- camera FX --------------------------------------------
  player.camShake.multiplyScalar(Math.exp(-dt * 3.0));
  const shakeAmt = 0.006 + gust * 0.014;
  camera.position.x += Math.sin(elapsed * 7.1) * shakeAmt;
  camera.position.y += Math.sin(elapsed * 9.3 + 1.3) * shakeAmt;
  camera.rotation.z += Math.sin(elapsed * 5.3) * shakeAmt * 0.3;
  if (camera.fov !== player.fovTarget) {
    camera.fov += (player.fovTarget - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
  }

  // ---------------- grade / post -----------------------------------------
  post.grade.uniforms.uTime.value = elapsed;
  post.grade.uniforms.uFlash.value = flash * 0.022;
  post.grade.uniforms.uShake.value = 0.5 + gust * 0.9;
  post.grade.uniforms.uWet.value += (0.30 + gust * 0.35 - post.grade.uniforms.uWet.value) * Math.min(1, dt * 1.2);
  post.bloom.strength = 0.30 + Math.min(flash,1.5) * 0.16;
  hemi.intensity = 2.05 + flash * 0.55;
  overcast.intensity = 1.75 + flash * 0.8;
  scene.fog.color.setRGB(
    0.365 + Math.min(flash, 1.2) * 0.12,
    0.428 + Math.min(flash, 1.2) * 0.13,
    0.470 + Math.min(flash, 1.2) * 0.16
  );

  post.composer.render(dt);

  updateQuality(dt);
  if (QUALITY.samples % 15 === 0) {
    window.__realFps = Math.round(1000 / Math.max(QUALITY.avgMs, 1));
    window.__fps = window.__realFps;
  }
  QUALITY.samples++;

  if (!started) {
    started = true;
    requestAnimationFrame(() => bootEl && bootEl.classList.add('hide'));
  }
}

requestAnimationFrame(frame);

// console handle for inspection
window.__scene = {
  scene, camera, motion, player, physics, cargo, ship, ocean, renderer, CFG,
  lightning, splash, greenWater, destabiliseCargo, observe, setCamMode,
  get camMode() { return camMode; },
  storm(level = 1) {   // crank the sea state for testing
    CFG.storm.gustBase = 0.55 + level * 0.4;
    CFG.storm.gustAmp = 0.35 + level * 0.4;
    washTimer = 0.2;
    slamTimer = 0.2;
    for (let i = 0; i < 8; i++) destabiliseCargo();
  },
  setCam(p, l) {
    window.__camOverride = { pos: p, look: l };
  },
};
