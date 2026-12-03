import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';

// ---------- Renderer: WebGPU first, WebGL fallback ----------
let renderer;
try {
  renderer = new WebGPURenderer({ antialias:true, forceWebGL:false });
  await renderer.init();
  console.log('[Frontier] WebGPU renderer active');
} catch(e) {
  console.warn('[Frontier] WebGPU unavailable, falling back to WebGL', e);
  renderer = new THREE.WebGLRenderer({ antialias:true });
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x01030a);
scene.fog = new THREE.FogExp2(0x050a14, 0.0016);
const camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.1, 6000);
camera.position.set(24, 16, 330);

// ---------- Level definition (the design, in data) ----------
const ZONES = [
  { u:0.00, name:'1 · START DOCK',            env:'SPACE',     desc:'ORBIT / ZERO-G · race start, cargo floats' },
  { u:0.16, name:'2 · HULL BREACH',           env:'SPACE',     desc:'ZERO-G · 💨 air + loose cargo sucked out the hole · ☄️ asteroids' },
  { u:0.34, name:'3 · TWISTED DECKS — 40°',   env:'ATMOSPHERE',desc:'SHIP ROLLED 40° · gravity returns, cargo slides “downhill”' },
  { u:0.50, name:'4 · VERTICAL SHAFT — 90°',  env:'ATMOSPHERE',desc:'SHIP PITCHED 90° · straight down through the ship' },
  { u:0.64, name:'5 · SWING & DETACH BAY',    env:'ATMOSPHERE',desc:'section swings on cables, segment detaches & re-docks' },
  { u:0.78, name:'6 · REACTOR — COLLAPSING',  env:'ATMOSPHERE',desc:'explosions, fire, doors failing, hull collapsing inward' },
  { u:0.92, name:'7 · ESCAPE PODS — FINISH',  env:'SPACE',     desc:'back to vacuum · 🏁 finish gantry' },
];
const zoneAt = u => { let z=ZONES[0]; for(const s of ZONES) if(u>=s.u) z=s; return z; };

// Race line through the megasship (start -> finish)
const curve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0,0,320), new THREE.Vector3(0,0,235), new THREE.Vector3(5,3,155),
  new THREE.Vector3(-9,7,80), new THREE.Vector3(-19,-12,5), new THREE.Vector3(-21,-52,-55),
  new THREE.Vector3(-17,-88,-115), new THREE.Vector3(-4,-106,-180), new THREE.Vector3(0,-106,-255),
  new THREE.Vector3(0,-100,-335),
], false, 'catmullrom', 0.35);
const LEN = curve.getLength();
const frames = curve.computeFrenetFrames(240, false);
const ptAt = (u,lane=0,up=0)=>{ const p=curve.getPointAt(THREE.MathUtils.clamp(u,0,1)); const i=Math.min(239,Math.floor(u*240));
  return p.clone().addScaledVector(frames.normals[i],lane).addScaledVector(frames.binormals[i],up); };

// ---------- Outside world: Earth, stars, atmosphere glow ----------
const world = new THREE.Group(); scene.add(world);
function earthTexture(){ const c=document.createElement('canvas'); c.width=1024;c.height=512; const g=c.getContext('2d');
  g.fillStyle='#0b4f8a'; g.fillRect(0,0,1024,512);
  for(let i=0;i<70;i++){ g.fillStyle=`hsl(${95+Math.random()*40},55%,${28+Math.random()*22}%)`; g.beginPath();
    g.ellipse(Math.random()*1024,90+Math.random()*330,40+Math.random()*130,18+Math.random()*60,Math.random()*3,0,7); g.fill(); }
  g.fillStyle='rgba(255,255,255,.85)';
  for(let i=0;i<260;i++){ g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*512,20+Math.random()*70,4+Math.random()*10,Math.random(),0,7); g.fill(); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; }
const earth = new THREE.Mesh(new THREE.SphereGeometry(880,48,32),
  new THREE.MeshStandardMaterial({ map:earthTexture(), roughness:.85, emissive:0x0a2c55, emissiveIntensity:.35 }));
earth.position.set(120,-1010,-80); world.add(earth);
world.add(new THREE.Mesh(new THREE.SphereGeometry(905,48,32),
  new THREE.MeshBasicMaterial({ color:0x3aa0ff, transparent:true, opacity:.10, side:THREE.BackSide })));
{ const n=3500,pos=new Float32Array(n*3); for(let i=0;i<n*3;i++) pos[i]=(Math.random()-0.5)*5000;
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  world.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xcfeaff,size:2.2,sizeAttenuation:false}))); }
scene.add(new THREE.AmbientLight(0x334466,.9));
const sun = new THREE.DirectionalLight(0xbfd9ff,2.2); sun.position.set(300,400,500); scene.add(sun);

// ---------- Materials ----------
const M = {
  hull:  new THREE.MeshStandardMaterial({color:0x8fa3b8,roughness:.55,metalness:.75}),
  dark:  new THREE.MeshStandardMaterial({color:0x27313d,roughness:.7, metalness:.6}),
  floor: new THREE.MeshStandardMaterial({color:0x35424f,roughness:.45,metalness:.8}),
  accent:new THREE.MeshStandardMaterial({color:0x0e7490,roughness:.4, metalness:.6, emissive:0x0891b2, emissiveIntensity:.55}),
  warn:  new THREE.MeshStandardMaterial({color:0x7c2d12,roughness:.6, metalness:.4, emissive:0xea580c, emissiveIntensity:.35}),
  glass: new THREE.MeshPhysicalMaterial({color:0x9fd8ff,roughness:.05,metalness:0,transparent:true,opacity:.22}),
  fire:  new THREE.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:.85}),
};

// ---------- The Megasship ----------
const ship = new THREE.Group(); scene.add(ship);
const W=13,H=10; // tunnel width / height
const doors=[], cargo=[], swingPivots=[], detachSegs=[], flickerLights=[], gates=[];
let breachPos, breachU=0.22;

function tunnelPiece(u){
  const i=Math.min(239,Math.floor(u*240)), p=curve.getPointAt(u), tan=curve.getTangentAt(u);
  const grp=new THREE.Group(); grp.position.copy(p); grp.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().lookAt(new THREE.Vector3(), tan, frames.binormals[i]));
  // 40° roll is baked in through zone 3: twist the piece around its own forward axis
  if(u>0.32&&u<0.52) grp.rotateZ(THREE.MathUtils.degToRad(40)*Math.sin((u-0.32)/0.20*Math.PI));
  const env=zoneAt(u).env;
  const wallMat = env==='ATMOSPHERE'&&u>0.6 ? M.warn : M.hull;
  const mk=(w,h,d,x,y,z,m)=>{const s=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);s.position.set(x,y,z);grp.add(s);return s;};
  mk(W,0.5,11,0,-H/2,0,M.floor); mk(W,0.5,11,0,H/2,0,M.dark);          // floor / ceiling
  const breachHere = Math.abs(u-breachU)<0.012;
  if(!breachHere) mk(0.5,H,11,-W/2,0,0,wallMat);                        // left wall
  // right wall: sometimes a GLASS WINDOW (Earth in atmosphere / stars in space)
  if(Math.floor(u*55)%4===1){ mk(0.25,H*0.62,8,W/2,0.6,0,M.glass); mk(0.5,H*0.2,11,W/2,H/2-0.8,0,wallMat); mk(0.5,H*0.2,11,W/2,-H/2+0.8,0,wallMat); }
  else if(!breachHere) mk(0.5,H,11,W/2,0,0,wallMat);
  if(breachHere){ // jagged hole in the right wall
    mk(0.5,H,3.2,W/2,0,-4.2,wallMat); mk(0.5,H,3.2,W/2,0,4.2,wallMat); mk(0.5,2.4,4.6,W/2,H/2-1.2,0,wallMat); mk(0.5,2.4,4.6,W/2,-H/2+1.2,0,wallMat);
    breachPos = p.clone(); }
  // ring frame (4 border bars only — centre stays open) + light strips
  for(const [w,h,x,y] of [[W+1.4,0.8,0,H/2+0.2],[W+1.4,0.8,0,-H/2-0.2],[0.8,H,-W/2-0.2,0],[0.8,H,W/2+0.2,0]]){
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,0.7),M.dark); b.position.set(x,y,5); grp.add(b); }
  for(const [w,h,x,y] of [[W+0.6,0.28,0,H/2-0.1],[W+0.6,0.28,0,-H/2+0.1],[0.28,H,-W/2+0.1,0],[0.28,H,W/2-0.1,0]]){
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,0.78),M.accent); b.position.set(x,y,5); grp.add(b); }
  const strip=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.18,10.6),
    new THREE.MeshStandardMaterial({color:0x111111,emissive:u>0.76?0xff3322:0x54d8ff,emissiveIntensity:2.4}));
  strip.position.set(-W/2+0.5,H/2-0.6,0); grp.add(strip); flickerLights.push(strip.material);
  // pipes
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,10.8,8),M.accent);
  pipe.rotation.x=Math.PI/2; pipe.position.set(W/2-0.7,-H/2+0.9,0); grp.add(pipe);
  return grp;
}
const N=64;
for(let k=0;k<N;k++){
  const u=k/(N-1), piece=tunnelPiece(u);
  // Swing bay & Detach bay pieces get their own pivot so they can move independently
  if(u>0.60&&u<0.66){ swingPivots.push({pivot:piece,baseQuat:piece.quaternion.clone(),phase:k}); }
  if(u>0.665&&u<0.70){ detachSegs.push(piece); }
  ship.add(piece);
}
// Detach segment: drifts away then magnetic clamps pull it back (handled in animate)
// Swing segments: handled by rotating their piece group slightly around its centre
// Exterior hull spine + engines at start, escape pods at finish
{ const spine=new THREE.Mesh(new THREE.CylinderGeometry(2,3,LEN*0.92,10),M.dark);
  spine.position.copy(ptAt(0.5,0,H/2+3)); spine.lookAt(ptAt(0.51,0,H/2+3)); spine.rotateX(Math.PI/2); ship.add(spine); }
function banner(u,text,color=0x22d3ee){
  const c=document.createElement('canvas'); c.width=1024;c.height=128; const g=c.getContext('2d');
  g.fillStyle='#02101e'; g.fillRect(0,0,1024,128); g.font='bold 62px Arial'; g.fillStyle='#aef'; g.textAlign='center';
  g.fillText(text,512,84); const t=new THREE.CanvasTexture(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(11,1.4),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide}));
  m.position.copy(ptAt(u,0,H/2-1)); m.lookAt(ptAt(Math.min(1,u+0.02),0,H/2-1)); ship.add(m); return m; }
banner(0.005,'▶ START DOCK — LEVEL 2'); banner(0.215,'⚠ HULL BREACH'); banner(0.36,'⚠ DECK ROLL 40°');
banner(0.52,'⬇ VERTICAL SHAFT 90°'); banner(0.80,'☢ REACTOR — COLLAPSING'); banner(0.985,'🏁 ESCAPE PODS');

// Airlocks: sliding double doors ON the race line, proximity-driven
const doorUs=[0.08,0.20,0.33,0.47,0.58,0.70,0.83,0.93];
for(const u of doorUs){
  const p=ptAt(u), tan=curve.getTangentAt(u), i=Math.min(239,Math.floor(u*240));
  const g=new THREE.Group(); g.position.copy(p);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(),tan,frames.binormals[i]));
  const mat=new THREE.MeshStandardMaterial({color:0x9a3412,roughness:.4,metalness:.7,emissive:0xff5500,emissiveIntensity:.25});
  const L=new THREE.Mesh(new THREE.BoxGeometry(W/2,H,0.6),mat); L.position.x=-W/4;
  const R=new THREE.Mesh(new THREE.BoxGeometry(W/2,H,0.6),mat); R.position.x= W/4;
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(2,0.35,0.4),new THREE.MeshStandardMaterial({emissive:0xff2222,emissiveIntensity:3}));
  lamp.position.set(0,H/2+0.4,0);
  g.add(L,R,lamp); ship.add(g); doors.push({u,g,L,R,lamp,open:0});
}
// Checkpoint gates
for(let k=1;k<8;k++){ const u=k/8, p=ptAt(u);
  const gate=new THREE.Mesh(new THREE.TorusGeometry(6.4,0.28,8,32),
    new THREE.MeshStandardMaterial({color:0x111111,emissive:0x22ff88,emissiveIntensity:1.6,transparent:true,opacity:.9}));
  gate.position.copy(p); gate.lookAt(ptAt(Math.min(1,u+0.01))); ship.add(gate); gates.push(gate); }

// Cargo: crates that float (space) / fall & slide (atmosphere), tumble and bounce
const crateGeo=new THREE.BoxGeometry(1.6,1.6,1.6);
const crateMats=[0xf59e0b,0x38bdf8,0xa3e635,0xf472b6].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.5,metalness:.3}));
for(let i=0;i<46;i++){
  const u=0.03+Math.random()*0.9, m=new THREE.Mesh(crateGeo,crateMats[i%4]);
  m.position.copy(ptAt(u,(Math.random()-0.5)*7,(Math.random()-0.5)*5));
  m.userData={vel:new THREE.Vector3((Math.random()-0.5), (Math.random()-0.5), (Math.random()-0.5)).multiplyScalar(1.2),
    rot:new THREE.Vector3(Math.random(),Math.random(),Math.random()).multiplyScalar(1.4), u};
  ship.add(m); cargo.push(m);
}
// Swinging cargo on cables (swing bay)
const swingCargo=[];
for(let i=0;i<5;i++){ const u=0.60+i*0.014, base=ptAt(u,(i-2)*2.2,H/2-0.4);
  const holder=new THREE.Group(); holder.position.copy(base); ship.add(holder);
  const cable=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,5),M.dark); cable.position.y=-2.5; holder.add(cable);
  const crate=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),crateMats[i%4]); crate.position.y=-5.2; holder.add(crate);
  swingCargo.push({holder,phase:i*1.3}); }

// Hull-breach suction particles (air escaping) + re-entry plasma + explosion pool
function points(n,color,size,op=0.9){ const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  const p=new THREE.Points(g,new THREE.PointsMaterial({color,size,transparent:true,opacity:op,depthWrite:false}));
  p.frustumCulled=false; return p; }
const breachFx=points(420,0xbfeaff,0.55); ship.add(breachFx);
const plasmaFx=points(700,0xff8c2e,1.5,0.7); scene.add(plasmaFx);
const explosions=[];
for(let i=0;i<7;i++){ const s=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),
    new THREE.MeshBasicMaterial({color:0xffa030,transparent:true,opacity:0}));
  const l=new THREE.PointLight(0xff7733,0,42); s.add(l); scene.add(s);
  explosions.push({s,l,t:9,seed:Math.random()*10}); }
function explode(pos,big=1){ const e=explosions.find(x=>x.t>1)||explosions[0];
  e.s.position.copy(pos); e.t=0; e.big=big; shake=Math.min(1.4,shake+0.35*big); alertFx('💥 EXPLOSION — HULL COLLAPSING'); }

// Asteroids (space zones only): spawn outside, strike the hull, explode
const asteroids=[];
for(let i=0;i<9;i++){ const a=new THREE.Mesh(new THREE.DodecahedronGeometry(1+Math.random()*1.6,0),
    new THREE.MeshStandardMaterial({color:0x8a7f72,roughness:.95}));
  a.userData={vel:new THREE.Vector3(),active:false,spin:Math.random()*2}; scene.add(a); asteroids.push(a); }
function launchAsteroid(){ const a=asteroids.find(x=>!x.userData.active); if(!a) return;
  const target=ptAt(0.05+Math.random()*0.22); ship.localToWorld(target);
  a.position.copy(target).add(new THREE.Vector3((Math.random()-0.5)*260,120+Math.random()*120,(Math.random()-0.5)*260));
  a.userData.vel.copy(target).sub(a.position).normalize().multiplyScalar(55+Math.random()*40);
  a.userData.target=target; a.userData.active=true; }

// Simulated racers (the user does NOT drive these)
const RACER_COLORS=[0x22d3ee,0xf43f5e,0xa3e635,0xfacc15];
const racers=RACER_COLORS.map((c,i)=>{
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.ConeGeometry(0.85,3.4,10),new THREE.MeshStandardMaterial({color:c,roughness:.25,metalness:.7,emissive:c,emissiveIntensity:.25}));
  body.rotation.x=-Math.PI/2; g.add(body);
  const glow=new THREE.Mesh(new THREE.SphereGeometry(0.55,10,8),new THREE.MeshBasicMaterial({color:0x9be8ff}));
  glow.position.z=1.9; g.add(glow);
  const light=new THREE.PointLight(c,14,20); g.add(light); scene.add(g);
  const trail=points(60,c,0.5,0.7); scene.add(trail);
  return {g,trail,name:['YOU-2 VX-9','NOVA-7','KESTREL','MULE-3'][i],u:0.004-i*0.004,speed:0.0105+Math.random()*0.002,
    base:0.0105+Math.random()*0.002,lane:(i-1.5)*1.7,finished:false,time:0,trailPos:[]};
});

// ---------- WASD Unreal-style fly camera ----------
const keys={}, camState={yaw:Math.PI, pitch:-0.12, mode:'free', tour:false};
let shake=0;
addEventListener('keydown',e=>{ keys[e.code]=true;
  if(e.code==='KeyF') setCam('follow');
  if(e.code==='KeyR'){ camera.position.copy(ptAt(0.01,10,7)); }
  const zi=parseInt(e.key); if(zi>=1&&zi<=7){ const z=ZONES[zi-1]; camera.position.copy(ptAt(z.u+0.01,9,6)); }});
addEventListener('keyup',e=>keys[e.code]=false);
renderer.domElement.addEventListener('click',()=>renderer.domElement.requestPointerLock());
document.getElementById('enter').onclick=()=>{ document.getElementById('start').style.display='none'; renderer.domElement.requestPointerLock(); };
addEventListener('mousemove',e=>{ if(document.pointerLockElement!==renderer.domElement) return;
  camState.yaw-=e.movementX*0.0022; camState.pitch=THREE.MathUtils.clamp(camState.pitch-e.movementY*0.0022,-1.45,1.45); });
function setCam(m){ camState.mode=m; document.querySelectorAll('.cam').forEach(b=>b.classList.toggle('active',b.dataset.cam===m)); }
document.querySelectorAll('.cam').forEach(b=>b.onclick=()=>setCam(b.dataset.cam));
document.getElementById('autotour').onchange=e=>camState.tour=e.target.checked;

const alertEl=document.getElementById('alert'); let alertT=0;
function alertFx(t){ alertEl.textContent=t; alertEl.style.opacity=1; alertT=2.2; }
setTimeout(()=>alertFx('⚠ SHIP IS FALLING — RE-ENTRY IN PROGRESS'),2500);

const clock=new THREE.Clock(); let raceTime=0, nextBoom=3, nextRock=6, framesCount=0, fpsT=0;
const standingsEl=document.getElementById('standings');

function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.05), t=clock.elapsedTime; raceTime+=dt;

  // Whole-ship motion: falling, rocking, and the big attitude events
  const atmo = Math.sin(t*0.10)>-0.2; // long cycle drifting between orbit calm & re-entry violence
  ship.rotation.z = THREE.MathUtils.degToRad(6)*Math.sin(t*0.24) + THREE.MathUtils.degToRad(40)*0.12*Math.sin(t*0.07);
  ship.rotation.x = THREE.MathUtils.degToRad(4)*Math.sin(t*0.17+1);
  ship.position.y = Math.sin(t*0.5)*0.7;
  const violence = atmo?1:0.35;
  ship.position.x = (Math.random()-0.5)*0.06*violence; // re-entry shudder

  // Swinging detached sections + detach/reattach segment
  for(const s of swingPivots){ const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(t*0.7+s.phase)*0.10,0,Math.sin(t*0.9+s.phase)*0.16)); s.pivot.quaternion.copy(s.baseQuat).multiply(q); }
  detachSegs.forEach((p,i)=>{ const cyc=(Math.sin(t*0.35+i)+1)/2; // 0 = docked, 1 = fully detached
    const base=curve.getPointAt(0.667+i*0.011);
    p.position.copy(base).add(new THREE.Vector3(Math.sin(i*7)*cyc*7, cyc*4.5, 0));
    p.rotation.z = cyc*0.12*Math.sin(i+2); if(cyc>0.97&&!p.userData.warned){p.userData.warned=true;alertFx('🧲 SEGMENT DETACHED — MAGNETIC CLAMPS RE-DOCKING');}
    if(cyc<0.05) p.userData.warned=false; });
  for(const s of swingCargo){ s.holder.rotation.z=Math.sin(t*1.1+s.phase)*0.55; s.holder.rotation.x=Math.cos(t*0.8+s.phase)*0.3; }

  // Flickering lights in collapsing zones
  flickerLights.forEach((m,i)=>{ m.emissiveIntensity = (Math.sin(t*40+i*9)>0.86)?0.15:2.2; });

  // Cargo physics: zero-G float in SPACE, gravity+slide in ATMOSPHERE (Earth "down" via ship tilt)
  for(const c of cargo){ const z=zoneAt(c.userData.u), v=c.userData.vel;
    if(z.env==='SPACE'){ v.multiplyScalar(1-dt*0.05); v.x+=Math.sin(t+c.position.z)*dt*0.25; }
    else { v.y-=9.8*dt*0.55; v.x+=Math.sin(ship.rotation.z)*9.8*dt*0.8; v.multiplyScalar(1-dt*0.25); }
    // hull breach: everything near the hole gets sucked toward it
    if(breachPos && c.position.distanceTo(breachPos)<26) v.addScaledVector(breachPos.clone().sub(c.position).normalize(),dt*14);
    c.position.addScaledVector(v,dt);
    c.position.x=THREE.MathUtils.clamp(c.position.x,-W/2+1,W/2-1+ (breachPos&&c.position.distanceTo(breachPos)<4?8:0));
    c.position.y=THREE.MathUtils.clamp(c.position.y,-H/2+1,H/2-1);
    if(Math.abs(c.position.x)>=W/2-1.05||Math.abs(c.position.y)>=H/2-1.05){ v.x*=-0.6; v.y*=-0.6; }
    c.rotation.x+=c.userData.rot.x*dt; c.rotation.y+=c.userData.rot.y*dt; }

  // Breach air-jet particles: stream from inside tunnel out through the hole
  if(breachPos){ const pos=breachFx.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){ const life=((t*0.7+i*0.37)%1);
      pos.setXYZ(i, breachPos.x-life*16+Math.sin(i)*1.5, breachPos.y+Math.cos(i*3)*2.5*(1-life), breachPos.z+Math.sin(i*7)*3*(1-life)+life*2); }
    pos.needsUpdate=true; }

  // Re-entry plasma streaming past the ship (atmosphere zones, world space)
  { const pos=plasmaFx.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){ let z=pos.getZ(i)+dt*260; if(z>360||pos.count&&z===0){ }
      if(i%3===0&&Math.random()<0.02) z=-380;
      const anchor=ptAt(0.35+((i*37)%50)/100); ship.localToWorld(anchor);
      pos.setXYZ(i, anchor.x+(Math.random()-0.5)*4, anchor.y+(Math.random()-0.5)*4, z>360?-380:z); }
    plasmaFx.material.opacity = atmo?0.65:0.06; pos.needsUpdate=true; }

  // Racers: follow race line, rubber-band, slow at hazards, weave around cargo
  let leader=racers[0];
  for(const r of racers){ if(r.u>leader.u) leader=r;
    const hazard=(Math.abs(r.u-breachU)<0.03||(r.u>0.76&&r.u<0.9)||(r.u>0.60&&r.u<0.70))?0.55:1;
    const rubber=THREE.MathUtils.clamp(1+(leader.u-r.u)*1.6,0.85,1.25);
    r.speed=THREE.MathUtils.lerp(r.speed, r.base*hazard*rubber, dt*2);
    if(!r.finished){ r.u+=r.speed*dt; r.time=raceTime; if(r.u>=0.995){r.finished=true;r.u=0.995; alertFx(`🏁 ${r.name} REACHED THE ESCAPE PODS — ${raceTime.toFixed(1)}s`);} }
    const weave=Math.sin(t*1.6+r.lane*4)*1.1;
    const p=ptAt(r.u, r.lane+weave, Math.sin(t*2+r.lane)*0.7+0.4);
    r.g.position.copy(p); ship.localToWorld(r.g.position);
    const ahead=ptAt(Math.min(1,r.u+0.008), r.lane+weave,0.4); ship.localToWorld(ahead); r.g.lookAt(ahead);
    // trail
    r.trailPos.unshift(r.g.position.clone()); if(r.trailPos.length>60) r.trailPos.pop();
    const tp=r.trail.geometry.attributes.position; r.trailPos.forEach((q,i)=>tp.setXYZ(i,q.x,q.y,q.z)); tp.needsUpdate=true; }
  // restart race once everyone is home
  if(racers.every(r=>r.finished)) setTimeout(()=>{racers.forEach((r,i)=>{r.u=0.004-i*0.004;r.finished=false;});raceTime=0;},4000);

  // Airlocks: open when a racer OR the camera is close, close when they leave
  const camU = nearestU(camera.position);
  for(const d of doors){ let nearest=1e9;
    for(const r of racers) nearest=Math.min(nearest,Math.abs(r.u-d.u));
    nearest=Math.min(nearest,Math.abs(camU-d.u));
    const target=nearest<0.035?1:0; d.open=THREE.MathUtils.lerp(d.open,target,dt*4);
    d.L.position.x=-W/4-d.open*W/2.1; d.R.position.x=W/4+d.open*W/2.1;
    d.lamp.material.emissive.setHex(d.open>0.6?0x22ff66:0xff2222); }
  gates.forEach((g,i)=>{ g.material.emissive.setHex(leader.u>(i+1)/8?0x22ff88:0x147a44); });

  // Explosions inside collapsing zones + asteroid impacts in space zones
  nextBoom-=dt; if(nextBoom<0){ nextBoom=2.5+Math.random()*4;
    const u=0.62+Math.random()*0.3, p=ptAt(u,(Math.random()-0.5)*8,2); ship.localToWorld(p); explode(p,1); }
  nextRock-=dt; if(nextRock<0){ nextRock=3+Math.random()*5; launchAsteroid(); }
  for(const a of asteroids){ if(!a.userData.active) continue;
    a.position.addScaledVector(a.userData.vel,dt); a.rotation.x+=dt*a.userData.spin; a.rotation.y+=dt;
    if(a.position.distanceTo(a.userData.target)<7){ a.userData.active=false; a.position.set(0,-9999,0); explode(a.userData.target,1.5); alertFx('☄️ ASTEROID IMPACT — SPACE ZONE'); } }
  for(const e of explosions){ e.t+=dt*1.4; const s=1+e.t*16*(e.big||1);
    e.s.scale.setScalar(Math.max(0.01,s)); e.s.material.opacity=Math.max(0,0.85-e.t);
    e.l.intensity=Math.max(0,(1-e.t))*260; }

  // Camera modes
  const speedBase=(keys.ShiftLeft||keys.ShiftRight)?46:16;
  if(camState.mode==='follow'||camState.tour&&camState.mode==='free'){
    const back=ptAt(Math.max(0,leader.u-0.018),leader.lane,4.5); ship.localToWorld(back);
    camera.position.lerp(back,1-Math.pow(0.001,dt)); const ah=ptAt(Math.min(1,leader.u+0.03),0,0); ship.localToWorld(ah); camera.lookAt(ah);
  } else if(camState.mode==='cine'){
    const u=(t*0.018)%0.95, p=ptAt(u,10,6); ship.localToWorld(p); camera.position.lerp(p,1-Math.pow(0.01,dt));
    const ah=ptAt(Math.min(1,u+0.05),0,0); ship.localToWorld(ah); camera.lookAt(ah);
  } else if(camState.mode==='over'){ camera.position.lerp(new THREE.Vector3(150,90,40),1-Math.pow(0.01,dt)); camera.lookAt(ptAt(0.5,0,0)); }
  else { // FREE: Unreal WASD fly-cam
    const dir=new THREE.Vector3(-Math.sin(camState.yaw)*Math.cos(camState.pitch),Math.sin(camState.pitch),-Math.cos(camState.yaw)*Math.cos(camState.pitch));
    camera.quaternion.setFromEuler(new THREE.Euler(camState.pitch,camState.yaw,0,'YXZ'));
    const right=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0)).normalize();
    const mv=new THREE.Vector3();
    if(keys.KeyW)mv.add(dir); if(keys.KeyS)mv.sub(dir); if(keys.KeyD)mv.add(right); if(keys.KeyA)mv.sub(right);
    if(keys.KeyE)mv.y+=1; if(keys.KeyQ)mv.y-=1;
    if(keys.Space)mv.multiplyScalar(0.2);
    camera.position.addScaledVector(mv.normalize(), speedBase*dt*(mv.length()?1:0));
  }
  if(shake>0){ shake-=dt; camera.position.x+=(Math.random()-0.5)*shake*0.5; camera.position.y+=(Math.random()-0.5)*shake*0.5; }
  earth.rotation.y+=dt*0.004;

  // HUD
  if(alertT>0){ alertT-=dt; if(alertT<=0) alertEl.style.opacity=0; }
  const z=zoneAt(camState.mode==='free'?camU:leader.u);
  document.getElementById('zone').textContent=`ZONE: ${z.name} — ${z.desc}`;
  document.getElementById('shipstate').textContent=
    `HULL 38% · ENV: ${z.env}${z.env==='SPACE'?' · ZERO-G · ☄️ DEBRIS FIELD':' · GRAVITY + RE-ENTRY FIRE'} · LEADER ${(leader.u*100).toFixed(0)}% · ${raceTime.toFixed(1)}s`;
  document.getElementById('racebar').style.width=`${leader.u*100}%`;
  const sorted=[...racers].sort((a,b)=>b.u-a.u);
  standingsEl.innerHTML=sorted.map((r,i)=>`<div><span class="pos">P${i+1}</span> <span style="color:#${r.g.children[0].material.color.getHexString()}">●</span> ${r.name} — ${(r.u*100).toFixed(0)}% ${r.finished?'🏁':''} <span class="dim">${(r.speed*26000).toFixed(0)} km/h</span></div>`).join('');
  framesCount++; fpsT+=dt; if(fpsT>0.5){ document.getElementById('fps').textContent=`${Math.round(framesCount/fpsT)} FPS · ${renderer.info.render.calls} calls`; framesCount=0;fpsT=0; }

  renderer.render(scene,camera);
}
// approximate progress-u of a world position (for doors / zone display)
const _v=new THREE.Vector3();
function nearestU(worldPos){ let best=0,bd=1e18; for(let i=0;i<=40;i++){ const u=i/40,p=ptAt(u); ship.localToWorld(p);
  const d=p.distanceToSquared(worldPos); if(d<bd){bd=d;best=u;} } return best; }

camera.position.copy(ptAt(0.01,10,7));
animate();
addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
