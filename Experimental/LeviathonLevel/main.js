//============================================================================================================================================
//  LEVIATHON LEVEL — main.js
//  A smooth, snake-bodied predator that burrows from sea / ocean / desert, leaps the surface,
//  and charges on a coordinating swarm brain. Heads steer with a bounded turn rate; the body is
//  solved as a cone-clamped ball-socket chain driving a fixed-topology tube — so it never kinks,
//  never breaks, and never tunnels through walls or its kin.
//============================================================================================================================================
import * as THREE from './vendor/three/three.module.js';

// --------------------------------------------------------------------------- boot diagnostics
const BootDiag = document.getElementById('BootDiag');
const BootDiagBody = document.getElementById('BootDiagBody');
function bootShow(msg){ if(!BootDiag||!BootDiagBody) return; const lines=[]; if(msg) lines.push(msg); BootDiagBody.textContent=lines.join('\n'); BootDiag.style.display='block'; }
window.__bootDiag = bootShow;

// --------------------------------------------------------------------------- math helpers
const TAU = Math.PI * 2;
const clamp = (v,a,b)=> v<a?a:(v>b?b:v);
const clamp01 = (v)=> v<0?0:(v>1?1:v);
const lerp = (a,b,t)=> a+(b-a)*t;
const smoothstep = (e0,e1,x)=>{ const t=clamp01((x-e0)/(e1-e0)); return t*t*(3-2*t); };
const damp = (cur,tgt,lambda,dt)=> tgt + (cur-tgt)*Math.exp(-lambda*dt);
const WORLD_UP = new THREE.Vector3(0,1,0);

function clampDirectionToCone(dir, axis, maxAngleRad, out){
  const dot = clamp(dir.dot(axis),-1,1);
  const angle = Math.acos(dot);
  if(angle <= maxAngleRad || angle < 1e-5) return out.copy(dir);
  const t = maxAngleRad/angle;
  const sinTotal = Math.sin(angle) || 1e-6;
  const wA = Math.sin((1-t)*angle)/sinTotal;
  const wB = Math.sin(t*angle)/sinTotal;
  return out.set(
    axis.x*wA + dir.x*wB,
    axis.y*wA + dir.y*wB,
    axis.z*wA + dir.z*wB
  ).normalize();
}

// shared scratch vectors (single-threaded, reused each call)
const _v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3(),_v4=new THREE.Vector3();
const _axis=new THREE.Vector3(),_pt=new THREE.Vector3();

// --------------------------------------------------------------------------- configuration
const ARENA_R       = 74;        // arena radius (play surface is a disc)
const WALL_MARGIN   = 4.5;       // how far from the rim a leviathon may travel
const SPINE_NODES   = 38;        // ball-socket chain resolution
const LINK_FACTOR   = 1.18;      // segment length = LINK_FACTOR * avg radius
const TUBE_SAMPLES  = 116;       // rings along the body
const TUBE_RADIAL   = 14;        // verts around the body
const MAX_BEND_RAD  = 0.205;     // 11.7deg hard joint cone clamp -> impossible to kink
const BURROW_DEPTH  = 17;        // how far below ground a lurking leviathon sits
const EMERGE_TIME   = 0.6;       // seconds to surface
const LEAP_HEIGHT   = 7.5;       // breach arc height when erupting
const CREATURE_R    = 1.55;       // base body radius scale

// biome palettes
const BIOMES = {
  ocean: {
    name:'Ocean',
    bg:0x0b2a3a, fog:0x0c3346, fogDensity:0.012,
    sun:0xbfe9ff, sunInt:2.3, hemiSky:0x6fc6e8, hemiGround:0x06202c, amb:0x16384a, ambInt:0.7,
    ground:0x123c4a, groundRough:0.85,
    water:0x1d7fa6, waterAlpha:0.55,
    body:0x2f6f5e, bodyBelly:0x9fe6c8, fin:0x16463a, eye:0x9bffe8,
    sand:false
  },
  desert: {
    name:'Desert',
    bg:0x3a2a17, fog:0x6b4a26, fogDensity:0.010,
    sun:0xffe6b0, sunInt:2.6, hemiSky:0xe9c489, hemiGround:0x4a2f15, amb:0x4a2f15, ambInt:0.6,
    ground:0xc79a5b, groundRough:0.95,
    water:0x2a6f8f, waterAlpha:0.0,
    body:0xb5793f, bodyBelly:0xf0d39a, fin:0x6e3f1c, eye:0xffd27a,
    sand:true
  },
  mixed: {
    name:'Mixed',
    bg:0x24343a, fog:0x2a4a52, fogDensity:0.011,
    sun:0xdfe7d0, sunInt:2.4, hemiSky:0x9fc6c8, hemiGround:0x3a2f1a, amb:0x2a3030, ambInt:0.65,
    ground:0xb98f54, groundRough:0.92,
    water:0x1e7fa6, waterAlpha:0.5,
    body:0x4f7d6a, bodyBelly:0xcfeccf, fin:0x24463a, eye:0xb6ffd9,
    sand:true, split:true
  }
};

// --------------------------------------------------------------------------- renderer / scene
const canvas = document.getElementById('GpuCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:false, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.25, 1400);
const SUN_DIR = new THREE.Vector3(0.45,0.82,0.35).normalize();

let biome = BIOMES.ocean;
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
const hemi = new THREE.HemisphereLight(0xffffff,0x222222,0.8);
const amb = new THREE.AmbientLight(0xffffff,0.6);
scene.add(sun, hemi, amb);

// --------------------------------------------------------------------------- sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite:false,
  uniforms:{ uTop:{value:new THREE.Color(0x0a2a3a)}, uHorizon:{value:new THREE.Color(0x2a4a55)}, uSun:{value:new THREE.Vector3()}, uSunColor:{value:new THREE.Color(0xffffff)} },
  vertexShader:`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader:`varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunColor;
    void main(){ float h = clamp(vDir.y*0.5+0.5,0.0,1.0); vec3 c = mix(uHorizon,uTop,pow(h,0.8));
      float s = max(0.0, dot(normalize(vDir), normalize(uSun))); c += uSunColor*pow(s,64.0)*0.6; c += uSunColor*pow(s,8.0)*0.10;
      gl_FragColor = vec4(c,1.0);} `
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(700,32,16), skyMat);
scene.add(sky);

// --------------------------------------------------------------------------- terrain
let terrainGroup = new THREE.Group(); scene.add(terrainGroup);
let waterMesh = null, waterBase = null;
function disposeTerrain(){
  terrainGroup.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose()); } });
  scene.remove(terrainGroup); terrainGroup = new THREE.Group(); scene.add(terrainGroup); waterMesh=null; waterBase=null;
}
function buildDunes(geo){
  const p = geo.attributes.position; const arr=p.array;
  for(let i=0;i<p.count;i++){ const x=arr[i*3], y=arr[i*3+1]; // plane is XY before rotation
    const h = Math.sin(x*0.05)*1.4 + Math.cos(y*0.043)*1.1 + Math.sin((x+y)*0.02)*0.8 + Math.sin(x*0.13+y*0.07)*0.4;
    arr[i*3+2] = h; }
  p.needsUpdate=true; geo.computeVertexNormals();
}
function buildTerrain(b){
  disposeTerrain();
  const R = ARENA_R + 18;
  const seg = 96;
  // walking surface
  const gGeo = new THREE.PlaneGeometry(R*2, R*2, seg, seg);
  gGeo.rotateX(-Math.PI/2);
  if(b.sand) buildDunes(gGeo);
  const gMat = new THREE.MeshStandardMaterial({ color:b.ground, roughness:b.groundRough, metalness:0.02 });
  const ground = new THREE.Mesh(gGeo, gMat); ground.position.y = 0; terrainGroup.add(ground);

  if(b.waterAlpha > 0.001){
    const wSeg = 80;
    const wGeo = new THREE.PlaneGeometry(R*2, R*2, wSeg, wSeg);
    wGeo.rotateX(-Math.PI/2);
    const wMat = new THREE.MeshStandardMaterial({ color:b.water, transparent:true, opacity:b.waterAlpha, roughness:0.2, metalness:0.0, depthWrite:false });
    waterMesh = new THREE.Mesh(wGeo, wMat); waterMesh.position.y = 0.05; terrainGroup.add(waterMesh);
    waterBase = wGeo.attributes.position.array.slice();
    // seabed beneath
    const sGeo = new THREE.PlaneGeometry(R*2, R*2, 24, 24); sGeo.rotateX(-Math.PI/2);
    const sMat = new THREE.MeshStandardMaterial({ color:0x07202b, roughness:1.0 });
    const seabed = new THREE.Mesh(sGeo, sMat); seabed.position.y = -2.2; terrainGroup.add(seabed);
    // For 'mixed' the shoreline is the x=0 plane: clip the water to the -x ocean half.
    if(b.split){
      wMat.clippingPlanes = [ new THREE.Plane(new THREE.Vector3(-1,0,0), 0.0) ]; // keep x <= 0 (ocean side)
      wMat.opacity = b.waterAlpha*0.9;
    }
  }
  // arena rim wall (visual)
  const wallGeo = new THREE.CylinderGeometry(ARENA_R+0.6, ARENA_R+0.6, 9, 96, 1, true);
  const wallMat = new THREE.MeshStandardMaterial({ color:b.sand?0x6b4a26:0x0e3346, roughness:0.9, side:THREE.DoubleSide, transparent:true, opacity:0.55 });
  const wall = new THREE.Mesh(wallGeo, wallMat); wall.position.y=4.5; terrainGroup.add(wall);
}
function updateWater(t){
  if(!waterMesh||!waterBase) return;
  const p = waterMesh.geometry.attributes.position; const arr=p.array; const base=waterBase;
  for(let i=0;i<p.count;i++){
    const x=base[i*3], z=base[i*3+2];
    const y = Math.sin(x*0.18+t*0.9)*0.32 + Math.cos(z*0.15+t*0.7)*0.28 + Math.sin((x+z)*0.07+t*1.3)*0.18;
    arr[i*3+1] = y;
  }
  p.needsUpdate=true;
  // cheap normal refresh for nicer specular
  waterMesh.geometry.computeVertexNormals();
}

// --------------------------------------------------------------------------- body profile
const PROFILE = [
  [0.00,0.62],[0.05,0.50],[0.12,0.80],[0.22,0.97],[0.34,1.00],
  [0.50,0.90],[0.66,0.74],[0.80,0.55],[0.92,0.32],[1.00,0.10]
];
function profileRadius(u){
  u = clamp01(u);
  for(let i=0;i<PROFILE.length-1;i++){
    const a=PROFILE[i], c=PROFILE[i+1];
    if(u>=a[0] && u<=c[0]){ const t=(u-a[0])/((c[0]-a[0])||1e-6); return lerp(a[1],c[1],t); }
  }
  return 0.1;
}

// --------------------------------------------------------------------------- fixed-topology tube
function buildTubeGeometry(){
  const geo = new THREE.BufferGeometry();
  const verts = TUBE_SAMPLES*TUBE_RADIAL;
  const pos = new Float32Array(verts*3);
  const nor = new Float32Array(verts*3);
  const col = new Float32Array(verts*3);
  const uv  = new Float32Array(verts*2);
  for(let i=0;i<TUBE_SAMPLES;i++){
    const u=i/(TUBE_SAMPLES-1);
    for(let j=0;j<TUBE_RADIAL;j++){
      const idx=i*TUBE_RADIAL+j;
      uv[idx*2]=u; uv[idx*2+1]=j/TUBE_RADIAL;
      const theta=j/TUBE_RADIAL*TAU;
      const upness=Math.cos(theta);          // +1 dorsal, -1 ventral
      const dorsal=clamp01(upness*0.5+0.5);
      // base body color, darker dorsal fin-line, lighter belly, length bands
      const band = 0.78 + 0.22*Math.sin(u*42.0);
      const rC = lerp(0.62,1.0,dorsal)*band;
      const gC = lerp(0.95,1.0,dorsal)*band;
      const bC = lerp(1.0,0.78,dorsal)*band;
      col[idx*3]=rC; col[idx*3+1]=gC; col[idx*3+2]=bC;
    }
  }
  const indices=[];
  for(let i=0;i<TUBE_SAMPLES-1;i++){
    for(let j=0;j<TUBE_RADIAL;j++){
      const a=i*TUBE_RADIAL+j, b=i*TUBE_RADIAL+(j+1)%TUBE_RADIAL;
      const c=(i+1)*TUBE_RADIAL+j, d=(i+1)*TUBE_RADIAL+(j+1)%TUBE_RADIAL;
      indices.push(a,c,b, b,c,d);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('normal',   new THREE.BufferAttribute(nor,3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col,3));
  geo.setAttribute('uv',       new THREE.BufferAttribute(uv,2));
  geo.setIndex(indices);
  return geo;
}

// --------------------------------------------------------------------------- particles
const PMAX = 900;
const pPos = new Float32Array(PMAX*3), pVel = new Float32Array(PMAX*3);
const pLife = new Float32Array(PMAX), pSize = new Float32Array(PMAX);
let pHead = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos,3));
pGeo.setAttribute('aLife', new THREE.BufferAttribute(pLife,1));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize,1));
const pMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  uniforms:{ uColor:{value:new THREE.Color(0xbfeaff)} },
  vertexShader:`attribute float aLife; attribute float aSize; varying float vLife;
    void main(){ vLife=aLife; vec4 mv=modelViewMatrix*vec4(position,1.0);
      gl_PointSize = aSize*(320.0/max(1.0,-mv.z))*(0.35+0.65*clamp(aLife,0.0,1.0));
      gl_Position=projectionMatrix*mv; }`,
  fragmentShader:`varying float vLife; uniform vec3 uColor;
    void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard;
      float a=smoothstep(0.5,0.08,r)*clamp(vLife,0.0,1.0); gl_FragColor=vec4(uColor,a); }`
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled=false; scene.add(points);
function emit(pos, count, spread, speed, up, color, size){
  // single shared particle material: use one neutral splash tint to avoid per-frame color flicker
  pMat.uniforms.uColor.value.set(0xcdeeff);
  for(let n=0;n<count;n++){
    const i=pHead; pHead=(pHead+1)%PMAX;
    pPos[i*3]=pos.x; pPos[i*3+1]=pos.y; pPos[i*3+2]=pos.z;
    const a=Math.random()*TAU, el=Math.random()*Math.PI*0.5;
    const sp=speed*(0.4+Math.random()*0.8);
    pVel[i*3]=Math.cos(a)*Math.cos(el)*sp*spread;
    pVel[i*3+1]=Math.sin(el)*sp + up;
    pVel[i*3+2]=Math.sin(a)*Math.cos(el)*sp*spread;
    pLife[i]=1.0; pSize[i]=size*(0.6+Math.random()*0.8);
  }
}
function updateParticles(dt){
  for(let i=0;i<PMAX;i++){
    if(pLife[i]<=0) continue;
    pLife[i]-=dt*1.4; if(pLife[i]<0) pLife[i]=0;
    pVel[i*3+1]-=dt*9.0;
    pPos[i*3]+=pVel[i*3]*dt; pPos[i*3+1]+=pVel[i*3+1]*dt; pPos[i*3+2]+=pVel[i*3+2]*dt;
    if(pPos[i*3+1]<0.05){ pPos[i*3+1]=0.05; pVel[i*3+1]*=-0.3; pVel[i*3]*=0.6; pVel[i*3+2]*=0.6; }
  }
  pGeo.attributes.position.needsUpdate=true;
  pGeo.attributes.aLife.needsUpdate=true;
  pGeo.attributes.aSize.needsUpdate=true;
}

// --------------------------------------------------------------------------- LEVIATHON
class Leviathon{
  constructor(index, b){
    this.index=index; this.b=b;
    this.radii=[]; this.linkLen=[];
    for(let k=0;k<=SPINE_NODES;k++){ const u=k/SPINE_NODES; const r=profileRadius(u)*CREATURE_R; this.radii.push(r); }
    for(let k=1;k<=SPINE_NODES;k++){ this.linkLen.push(LINK_FACTOR*0.5*(this.radii[k-1]+this.radii[k])); }
    this.nodes=[]; this.tangents=[]; this.normals=[]; this.binormals=[];
    const home=new THREE.Vector3((Math.random()-0.5)*ARENA_R*0.6, -BURROW_DEPTH, (Math.random()-0.5)*ARENA_R*0.6);
    for(let k=0;k<=SPINE_NODES;k++){
      const u=k/SPINE_NODES;
      const p=home.clone();
      p.x+=Math.sin(u*6+index)*1.0; p.z-=u*6; p.y+=Math.cos(u*5+index)*0.4;
      this.nodes.push(p); this.tangents.push(new THREE.Vector3(0,0,1));
      this.normals.push(new THREE.Vector3(0,1,0)); this.binormals.push(new THREE.Vector3(1,0,0));
    }
    this.headForward=new THREE.Vector3(0,-0.2,1).normalize();
    this.headPos=this.nodes[0];

    // body mesh
    this.geo=buildTubeGeometry();
    this.bodyMat=new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.62, metalness:0.08, side:THREE.DoubleSide });
    this.bodyMat.color.set(b.body);
    this.mesh=new THREE.Mesh(this.geo, this.bodyMat); this.mesh.frustumCulled=false; scene.add(this.mesh);

    // dorsal spikes
    this.spikeCount=Math.ceil(TUBE_SAMPLES/5);
    const spikeGeo=new THREE.ConeGeometry(0.5,1.4,6); spikeGeo.translate(0,0.7,0);
    const spikeMat=new THREE.MeshStandardMaterial({ color:b.fin, roughness:0.7 });
    this.spikes=new THREE.InstancedMesh(spikeGeo, spikeMat, this.spikeCount);
    this.spikes.frustumCulled=false; this.spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.spikes);

    // head
    this.head=new THREE.Group(); scene.add(this.head);
    const headR=this.radii[0]; const hs=headR*1.35;
    const skin=new THREE.MeshStandardMaterial({ color:b.body, roughness:0.55, metalness:0.1 });
    const snout=new THREE.Mesh(new THREE.ConeGeometry(headR*0.9, hs*2.2, 12), skin);
    snout.rotation.x=Math.PI/2; snout.position.z=hs*1.1; this.head.add(snout);
    const jaw=new THREE.Mesh(new THREE.ConeGeometry(headR*0.7, hs*1.6, 10), new THREE.MeshStandardMaterial({color:b.fin,roughness:0.7}));
    jaw.rotation.x=Math.PI/2; jaw.position.set(0,-headR*0.35,hs*0.7); this.head.add(jaw);
    for(const sx of [-1,1]){
      const eye=new THREE.Mesh(new THREE.SphereGeometry(headR*0.26,10,10),
        new THREE.MeshStandardMaterial({ color:b.eye, emissive:b.eye, emissiveIntensity:1.6, roughness:0.3 }));
      eye.position.set(sx*headR*0.55, headR*0.4, hs*0.9); this.head.add(eye);
    }
    for(let c=0;c<4;c++){
      const cr=new THREE.Mesh(new THREE.ConeGeometry(headR*0.28, headR*0.9,6), new THREE.MeshStandardMaterial({color:b.fin,roughness:0.7}));
      cr.position.set(0,headR*0.55,-hs*0.2 - c*headR*0.5); this.head.add(cr);
    }

    // AI / state
    this.state='lurk'; this.stateTimer=Math.random()*2.0;
    this.emerge=0; this.role='hunt'; this.goal=new THREE.Vector3();
    this.ambush=new THREE.Vector3(); this.chargeTimer=0; this.recoverTimer=0; this.lurkTimer=0;
    this.speed=10.5; this.turn=2.4; this.invulnToBite=0; this.biteCool=0;
    this.headColor=new THREE.Color(b.eye);
  }

  setState(s){ this.state=s; if(s==='emerge') this.stateTimer=EMERGE_TIME; if(s==='charge') this.chargeTimer=1.15; if(s==='recover') this.recoverTimer=0.7; if(s==='lurk') this.lurkTimer=2.5+Math.random()*3.0; }

  headTargetY(){
    if(this.state==='lurk') return -BURROW_DEPTH;
    if(this.state==='emerge'){ const t=this.emerge; return -BURROW_DEPTH*(1-t) + LEAP_HEIGHT*Math.sin(t*Math.PI); }
    if(this.state==='charge'){ const t=clamp01(1-(this.chargeTimer/1.15)); return 2.2*Math.sin(t*Math.PI); }
    return 0;
  }

  solveChain(){
    // follow-the-leader with hard cone clamp from the head
    let prevBack=_v1.copy(this.headForward).negate();
    for(let k=1;k<=SPINE_NODES;k++){
      _v2.subVectors(this.nodes[k], this.nodes[k-1]);
      const d=_v2.length(); if(d<1e-5) _v2.copy(prevBack); else _v2.multiplyScalar(1/d);
      clampDirectionToCone(_v2, prevBack, MAX_BEND_RAD, _v3);
      this.nodes[k].copy(this.nodes[k-1]).addScaledVector(_v3, this.linkLen[k]);
      prevBack.copy(_v3);
    }
  }
  clampToArena(){
    for(let k=0;k<=SPINE_NODES;k++){
      const n=this.nodes[k]; const d=Math.hypot(n.x,n.z);
      const lim=ARENA_R-WALL_MARGIN - this.radii[k]*0.6;
      if(d>lim){ const s=lim/d; n.x*=s; n.z*=s; }
    }
  }

  updateBodyFrames(){
    // sample a smooth Catmull-Rom curve through the chain -> fixed-topology tube
    _curve.points=this.nodes;
    const S=TUBE_SAMPLES, R=TUBE_RADIAL;
    for(let i=0;i<S;i++) _curve.getPoint(i/(S-1), _samples[i]);
    for(let i=0;i<S;i++){
      const a=_samples[Math.max(0,i-1)], c=_samples[Math.min(S-1,i+1)];
      _tangents[i].subVectors(c,a).normalize();
    }
    // parallel-transport frame, gentle up-bias
    _v1.copy(WORLD_UP).addScaledVector(_tangents[0], -WORLD_UP.dot(_tangents[0]));
    if(_v1.lengthSq()<1e-4) _v1.set(1,0,0);
    _normals[0].copy(_v1.normalize());
    for(let i=1;i<S;i++){
      _axis.crossVectors(_tangents[i-1],_tangents[i]);
      const s=_axis.length();
      if(s>1e-5){ _axis.multiplyScalar(1/s); const ang=Math.asin(Math.min(1,s)); _normals[i].copy(_normals[i-1]).applyAxisAngle(_axis,ang); }
      else _normals[i].copy(_normals[i-1]);
      _v1.copy(WORLD_UP).addScaledVector(_tangents[i], -WORLD_UP.dot(_tangents[i]));
      if(_v1.lengthSq()>0.04){ _v1.normalize(); _normals[i].lerp(_v1,0.06).normalize(); }
      _binormals[i].crossVectors(_tangents[i],_normals[i]).normalize();
      _normals[i].crossVectors(_binormals[i],_tangents[i]).normalize();
    }
    const pos=this.geo.attributes.position.array, nor=this.geo.attributes.normal.array;
    for(let i=0;i<S;i++){
      const t=i/(S-1); const r=profileRadius(t)*CREATURE_R*(1+0.05*Math.sin(t*46.0));
      const C=_samples[i], N=_normals[i], B=_binormals[i];
      for(let j=0;j<R;j++){
        const th=j/R*TAU, ct=Math.cos(th), st=Math.sin(th);
        const nx=N.x*ct+B.x*st, ny=N.y*ct+B.y*st, nz=N.z*ct+B.z*st;
        const idx=(i*R+j)*3;
        pos[idx]=C.x+nx*r; pos[idx+1]=C.y+ny*r; pos[idx+2]=C.z+nz*r;
        nor[idx]=nx; nor[idx+1]=ny; nor[idx+2]=nz;
      }
    }
    this.geo.attributes.position.needsUpdate=true;
    this.geo.attributes.normal.needsUpdate=true;
    this.mesh.material.color.set(this.b.body);

    // head orientation
    _v1.subVectors(_samples[0],_samples[1]).normalize(); // head forward
    _v2.copy(WORLD_UP).addScaledVector(_v1,-WORLD_UP.dot(_v1)); if(_v2.lengthSq()<1e-4)_v2.set(1,0,0); _v2.normalize();
    _v3.crossVectors(_v2,_v1).normalize(); _v2.crossVectors(_v1,_v3).normalize();
    _m.makeBasis(_v3,_v2,_v1); _q.setFromRotationMatrix(_m);
    this.head.position.copy(_samples[0]).addScaledVector(_v1,0.2);
    this.head.quaternion.copy(_q);

    // dorsal spikes
    const dummy=new THREE.Object3D();
    let sidx=0;
    for(let i=3;i<TUBE_SAMPLES && sidx<this.spikeCount;i+=5){
      const t=i/(TUBE_SAMPLES-1); const r=profileRadius(t)*CREATURE_R;
      const C=_samples[i], N=_normals[i];
      dummy.position.copy(C).addScaledVector(N, r*0.7);
      dummy.quaternion.setFromUnitVectors(WORLD_UP, N);
      const sc=r*0.5; dummy.scale.set(sc,sc*(0.8+0.5*Math.sin(t*20.0)),sc);
      dummy.updateMatrix(); this.spikes.setMatrixAt(sidx++, dummy.matrix);
    }
    this.spikes.count=sidx; this.spikes.instanceMatrix.needsUpdate=true;
  }
}
// curve + per-frame scratch for body solve (shared, sequential use)
const _curve = new THREE.CatmullRomCurve3([new THREE.Vector3()], false, 'catmullrom', 0.5);
const _samples=[]; for(let i=0;i<TUBE_SAMPLES;i++) _samples.push(new THREE.Vector3());
const _tangents=[]; for(let i=0;i<TUBE_SAMPLES;i++) _tangents.push(new THREE.Vector3());
const _normals=[]; for(let i=0;i<TUBE_SAMPLES;i++) _normals.push(new THREE.Vector3());
const _binormals=[]; for(let i=0;i<TUBE_SAMPLES;i++) _binormals.push(new THREE.Vector3());
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion();

// --------------------------------------------------------------------------- PLAYER
const player = {
  pos:new THREE.Vector3(0,0,30), vel:new THREE.Vector3(), facing:0,
  radius:1.6, health:100, alive:true, invuln:0, dashCd:0, light:null
};
const playerGroup=new THREE.Group(); scene.add(playerGroup);
{
  const bodyMat=new THREE.MeshStandardMaterial({ color:0xeef6ff, emissive:0x2a6bff, emissiveIntensity:0.5, roughness:0.4, metalness:0.3 });
  const hull=new THREE.Mesh(new THREE.CapsuleGeometry(1.0,1.6,6,12), bodyMat); hull.rotation.x=Math.PI/2; playerGroup.add(hull);
  const fin=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.2,4), new THREE.MeshStandardMaterial({color:0x3a7bff,roughness:0.5}));
  fin.rotation.x=-Math.PI/2; fin.position.z=-1.6; playerGroup.add(fin);
  const glow=new THREE.PointLight(0x6fb6ff, 2.0, 26, 2.0); glow.position.y=1.5; playerGroup.add(glow);
  player.light=glow;
}

// --------------------------------------------------------------------------- SWARM COORDINATOR
const leviathons=[];
let coordTimer=0;
function intercept(P, V, lead){ return _v1.copy(P).addScaledVector(V, lead); }
function assignRoles(count, iq){
  // iq in 0..1
  const roles=[];
  let hunters=clamp(Math.round(count*(0.20+0.32*(1-iq))),1,count);
  let rem=count-hunters;
  let trappers=Math.round(rem*(0.42+0.42*iq));
  let blockers=rem-trappers;
  let lurkers=Math.round(blockers*0.45*iq);
  blockers-=lurkers;
  for(let i=0;i<count;i++){
    if(i<hunters) roles.push('hunt');
    else if(i<hunters+blockers) roles.push('block');
    else if(i<hunters+blockers+lurkers) roles.push('lurk');
    else roles.push('trap');
  }
  return roles;
}

function coordinatorStep(iq, dt){
  coordTimer-=dt;
  const n=leviathons.length;
  if(n===0) return;
  const roles=assignRoles(n, iq);
  for(let i=0;i<n;i++) leviathons[i].role=roles[i];

  const P=player.pos, V=player.vel;
  // player forward (for blocking): use velocity if moving, else toward arena center
  let fhat=_v2.copy(V); if(fhat.lengthSq()<0.5) fhat.copy(P).multiplyScalar(-1);
  if(fhat.lengthSq()<1e-3) fhat.set(0,0,1); fhat.y=0; fhat.normalize();
  const right=_v3.set(fhat.z,0,-fhat.x); // perpendicular in XZ

  let trapIdx=0, blockIdx=0, huntIdx=0;
  const trapTotal=roles.filter(r=>r==='trap').length;
  const blockTotal=roles.filter(r=>r==='block').length;
  // ring tightness grows when the player is slow / cornered
  const speed=V.length();
  const trapR = lerp(20, 9, clamp01(1 - speed/14)) * (0.9+0.1*Math.sin(time*0.3));
  for(let i=0;i<n;i++){
    const L=leviathons[i]; const g=L.goal;
    if(L.role==='hunt'){
      huntIdx++;
      g.copy(intercept(P,V,0.45+0.25*iq));
    } else if(L.role==='block'){
      const k=blockIdx++; const m=Math.max(1,blockTotal);
      const lateral=(k-(m-1)/2)*7.0;
      g.copy(P).addScaledVector(fhat, 16).addScaledVector(right, lateral);
    } else if(L.role==='trap'){
      const k=trapIdx++; const m=Math.max(1,trapTotal);
      const ang=time*0.25 + k*(TAU/m);
      g.set(P.x+Math.cos(ang)*trapR, 0, P.z+Math.sin(ang)*trapR);
    } else { // lurk -> ambush ahead of player
      const lateral=(i%2===0?1:-1)*((i*7)%18);
      g.copy(P).addScaledVector(fhat, 24).addScaledVector(right, lateral);
    }
    // keep goals inside arena
    const gd=Math.hypot(g.x,g.z); if(gd>ARENA_R-WALL_MARGIN){ const s=(ARENA_R-WALL_MARGIN)/gd; g.x*=s; g.z*=s; }
  }
}

// --------------------------------------------------------------------------- per-creature AI update
function updateLeviathon(L, iq, dt){
  L.invulnToBite=Math.max(0,L.invulnToBite-dt); L.biteCool=Math.max(0,L.biteCool-dt);
  L.stateTimer-=dt;
  const P=player.pos;
  const distToPlayer=L.headPos.distanceTo(P);

  // ---- state machine ----
  if(L.state==='lurk'){
    L.emerge=0; L.lurkTimer-=dt;
    const gh=Math.hypot(L.goal.x-L.headPos.x, L.goal.z-L.headPos.z);
    if(gh<7 || L.lurkTimer<=0) L.setState('emerge');
  } else if(L.state==='emerge'){
    L.emerge=clamp01(L.emerge + dt/EMERGE_TIME);
    emit(L.headPos, 3, 1.0, 4.0, 2.0, L.b.eye, 7); // surface spray
    if(L.emerge>=0.95) L.setState('hunt');
  } else if(L.state==='hunt'){
    L.emerge=1;
    // charge decision
    const toP=_v1.subVectors(P,L.headPos).normalize();
    const facing=L.headForward.dot(toP);
    const canCharge = distToPlayer < (20+10*iq) && facing>0.1;
    if(canCharge && distToPlayer < 40) L.setState('charge');
  } else if(L.state==='charge'){
    L.emerge=1; L.chargeTimer-=dt;
    emit(L.headPos, 2, 0.8, 5.0, 1.0, L.b.eye, 6);
    if(distToPlayer < (L.radii[0]+player.radius+1.1) && L.biteCool<=0 && player.invuln<=0){
      // BITE
      const kb=_v1.subVectors(P,L.headPos).normalize();
      player.vel.addScaledVector(kb, 16); player.health-=14; player.invuln=0.7; L.biteCool=1.4;
      emit(P, 14, 1.2, 7.0, 3.0, L.b.eye, 9);
      flashDamage();
      L.setState('recover');
    } else if(L.chargeTimer<=0){ L.setState('recover'); }
  } else if(L.state==='recover'){
    L.recoverTimer-=dt; if(L.recoverTimer<=0) L.setState('lurk');
  }

  // ---- steering ----
  let desired=_v1.subVectors(L.goal, L.headPos); desired.y=0;
  if(desired.lengthSq()<1e-4) desired.copy(L.headForward); else desired.normalize();

  // separation from other heads (no bumping into each other)
  for(const O of leviathons){
    if(O===L) continue;
    _v2.subVectors(L.headPos, O.headPos); _v2.y=0; const d=_v2.length();
    const minD=(L.radii[0]+O.radii[0])*2.4 + 3;
    if(d<minD && d>1e-3){ _v2.multiplyScalar((minD-d)/minD); desired.addScaledVector(_v2, 1.4); }
  }
  // wall avoidance (steer back toward center near the rim)
  const hd=Math.hypot(L.headPos.x,L.headPos.z);
  if(hd>ARENA_R-WALL_MARGIN-6){ _v2.set(-L.headPos.x,0,-L.headPos.z).normalize(); const w=(hd-(ARENA_R-WALL_MARGIN-6))/6; desired.addScaledVector(_v2, w*2.2); }
  if(desired.lengthSq()>1e-4) desired.normalize();

  // on a charge, lock onto the player (predicted) instead of the squad slot
  if(L.state==='charge'){
    _v4.subVectors(P, L.headPos); _v4.y=0;
    if(_v4.lengthSq()>1e-4){ _v4.normalize(); desired.copy(_v4); }
  }

  // speed / turn by state
  let moveSpeed=L.speed, turn=L.turn;
  if(L.state==='emerge'){ moveSpeed=7; turn=1.6; }
  else if(L.state==='hunt'){ moveSpeed=L.speed*(0.85+0.2*iq); turn=2.4+0.8*iq; }
  else if(L.state==='charge'){ moveSpeed=L.speed*(2.1+0.6*iq); turn=5.5+2.5*iq; }
  else if(L.state==='recover'){ moveSpeed=L.speed*0.5; turn=2.0; }
  else { moveSpeed=L.speed*0.9; turn=2.2; } // lurk
  if(L.role==='block' && (L.state==='hunt')){ // hold the line: brake near goal
    const gh=Math.hypot(L.goal.x-L.headPos.x, L.goal.z-L.headPos.z);
    if(gh<5) moveSpeed*=0.25;
  }

  // bounded-turn head steering -> smooth, never kinks
  clampDirectionToCone(desired, L.headForward, turn*dt, _v3);
  L.headForward.copy(_v3);
  L.headPos.addScaledVector(L.headForward, moveSpeed*dt);

  // vertical target (emerge breach / charge hop / lurk submersion)
  const tY=L.headTargetY();
  L.headPos.y = damp(L.headPos.y, tY, 7.0, dt);

  // solve smooth ball-socket chain
  L.solveChain();
  L.clampToArena();
}

// inter-creature body separation (bodies never pass through each other or themselves)
function separateBodies(){
  for(let a=0;a<leviathons.length;a++){
    const A=leviathons[a];
    for(let b=a;b<leviathons.length;b++){
      const B=leviathons[b]; const start=(a===b)?2:1;
      for(let i=start;i<=SPINE_NODES;i+=2){
        for(let j=(a===b?i+8:1);j<=SPINE_NODES;j+=2){
          _v2.subVectors(A.nodes[i], B.nodes[j]);
          const dSq=_v2.lengthSq(); const minD=(A.radii[i]+B.radii[j])*1.05;
          if(dSq<minD*minD && dSq>1e-5){
            const d=Math.sqrt(dSq); const push=(minD-d)*0.4/d;
            _v2.multiplyScalar(push);
            A.nodes[i].add(_v2); B.nodes[j].sub(_v2);
          }
        }
      }
    }
  }
  // re-enforce link length + cone clamp after separation
  for(const L of leviathons){ L.solveChain(); L.clampToArena(); }
}

// --------------------------------------------------------------------------- GAME LOOP
let time=0, running=false, paused=false, gameOver=false;
let fpsSmooth=60, lastMs=performance.now();
let survival=0, wave=1, waveTimer=8, iqLevel=0.8, targetCount=5, difficulty='hunt';

function spawnLeviathons(count, b){
  for(const L of leviathons){ scene.remove(L.mesh); scene.remove(L.head); scene.remove(L.spikes); L.geo.dispose(); }
  leviathons.length=0;
  for(let i=0;i<count;i++) leviathons.push(new Leviathon(i,b));
}

function startGame(opts){
  difficulty=opts.diff; iqLevel=opts.iq; targetCount=opts.count;
  biome=BIOMES[opts.biome];
  // scene look
  scene.background=new THREE.Color(biome.bg);
  scene.fog=new THREE.FogExp2(biome.fog, biome.fogDensity);
  sun.color.set(biome.sun); sun.intensity=biome.sunInt; sun.position.copy(SUN_DIR).multiplyScalar(120);
  hemi.color.set(biome.hemiSky); hemi.groundColor.set(biome.hemiGround);
  amb.color.set(biome.amb); amb.intensity=biome.ambInt;
  skyMat.uniforms.uTop.value.set(biome.bg);
  skyMat.uniforms.uHorizon.value.set(biome.fog);
  skyMat.uniforms.uSun.value.copy(SUN_DIR); skyMat.uniforms.uSunColor.value.set(biome.sun);
  buildTerrain(biome);

  player.pos.set(0,0,34); player.vel.set(0,0,0); player.health=100; player.alive=true; player.invuln=0; player.dashCd=0;
  spawnLeviathons(targetCount, biome);
  survival=0; wave=1; waveTimer=10; coordTimer=0; gameOver=false;
  running=true; paused=false;
  document.getElementById('Lobby').classList.add('hidden');
  document.getElementById('Hud').style.display='block';
  hideCenter();
}

function endGame(){
  gameOver=true; running=false; player.alive=false;
  showCenter('DEVOURED', `The swarm claimed you on wave ${wave}`, `Survived ${formatTime(survival)}`);
}

function showCenter(big, small, score){ const c=document.getElementById('CenterMsg'); c.classList.add('show');
  document.getElementById('CenterBig').textContent=big; document.getElementById('CenterSmall').textContent=small||''; document.getElementById('CenterScore').textContent=score||''; }
function hideCenter(){ document.getElementById('CenterMsg').classList.remove('show'); }
function flashDamage(){ const el=document.querySelector('.ViewportShade'); if(!el) return; el.style.background='radial-gradient(120% 90% at 50% 8%,transparent 40%,rgba(120,0,0,.5) 100%)'; setTimeout(()=>{ el.style.background=''; },120); }

function formatTime(s){ const m=Math.floor(s/60), ss=Math.floor(s%60); return String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0'); }

function updatePlayer(dt){
  if(!player.alive) return;
  // camera-relative movement
  const fwd=_v1.set(Math.sin(camYaw),0,Math.cos(camYaw));
  const right=_v2.set(fwd.z,0,-fwd.x);
  let move=_v3.set(0,0,0);
  if(keys['w']) move.add(fwd); if(keys['s']) move.sub(fwd);
  if(keys['d']) move.add(right); if(keys['a']) move.sub(right);
  const moving=move.lengthSq()>1e-4;
  if(moving) move.normalize();
  let speed = keys['shift']?20:12;
  if(player.dashCd>0) player.dashCd-=dt;
  if(keys[' '] && player.dashCd<=0){ player.vel.addScaledVector(moving?move:fwd, 22); player.dashCd=1.1; }
  // acceleration toward move dir
  const target=_v4.copy(move).multiplyScalar(speed);
  player.vel.x=damp(player.vel.x, target.x, 8, dt);
  player.vel.z=damp(player.vel.z, target.z, 8, dt);
  player.vel.y=0;
  player.pos.addScaledVector(player.vel, dt);
  // arena clamp
  const d=Math.hypot(player.pos.x,player.pos.z);
  if(d>ARENA_R-player.radius){ const s=(ARENA_R-player.radius)/d; player.pos.x*=s; player.pos.z*=s; player.vel.multiplyScalar(0.4); }
  player.pos.y=0;
  playerGroup.position.copy(player.pos);
  player.facing=camYaw;
  if(player.invuln>0) player.invuln-=dt;
  player.light.intensity = 1.6 + 0.6*Math.sin(time*8);
}

// camera
let camYaw=0, camPitch=0.35, camDist=16;
function updateCamera(dt){
  const target=_v1.copy(player.pos); target.y+=1.8;
  const ox=Math.sin(camYaw)*Math.cos(camPitch);
  const oy=Math.sin(camPitch);
  const oz=Math.cos(camYaw)*Math.cos(camPitch);
  const desired=_v2.copy(target).addScaledVector(_v3.set(ox,oy,oz), -camDist);
  desired.y=Math.max(2.0, desired.y);
  camera.position.lerp(desired, 1-Math.exp(-9*dt));
  camera.lookAt(target);
}

function updateHud(){
  document.getElementById('hud-time').textContent=formatTime(survival);
  const hp=clamp(player.health,0,100);
  document.getElementById('hud-health').style.width=hp+'%';
  document.getElementById('hud-health-bar').classList.toggle('Danger', hp<35);
  document.getElementById('hud-wave').textContent=wave;
  document.getElementById('hud-count').textContent=leviathons.length;
  document.getElementById('hud-fps').textContent=Math.round(fpsSmooth);
  const roles=leviathons.map(L=>L.role);
  const pills=document.getElementById('hud-roles');
  const counts={hunt:0,block:0,trap:0,lurk:0}; roles.forEach(r=>counts[r]++);
  pills.innerHTML=
    `<span class="Pill Hunt">HUNT ${counts.hunt}</span>`+
    `<span class="Pill Block">BLOCK ${counts.block}</span>`+
    `<span class="Pill Trap">TRAP ${counts.trap}</span>`+
    `<span class="Pill Lurk">LURK ${counts.lurk}</span>`;
}

function frameLoop(nowMs){
  requestAnimationFrame(frameLoop);
  const rawDt=Math.min(0.05, Math.max(0.0005,(nowMs-lastMs)*0.001)); lastMs=nowMs;
  const fps=1/Math.max(1e-4,rawDt); fpsSmooth=fpsSmooth*0.92+fps*0.08;
  if(running && !paused && !gameOver){
    const dt=rawDt;
    time+=dt; survival+=dt;
    updatePlayer(dt);
    // waves: the swarm grows & the coordination tightens over time
    waveTimer-=dt;
    if(waveTimer<=0){
      targetCount=Math.min(targetCount+2, 12);
      while(leviathons.length<targetCount) leviathons.push(new Leviathon(leviathons.length, biome));
      wave++; waveTimer=14+Math.random()*8;
    }
    iqLevel=clamp(iqLevel + dt*0.01, 0, 1); // they learn
    coordinatorStep(iqLevel, dt);
    for(const L of leviathons) updateLeviathon(L, iqLevel, dt);
    separateBodies();
    for(const L of leviathons) L.updateBodyFrames();
    updateParticles(dt);
    updateWater(time);
    if(player.health<=0) endGame();
    updateHud();
  }
  updateCamera(running?rawDt:rawDt);
  renderer.render(scene, camera);
}

// --------------------------------------------------------------------------- input
const keys={};
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); keys[k]=true;
  if(k==='escape'){ if(document.pointerLockElement) document.exitPointerLock(); }
  if(k==='p' && running && !gameOver){ paused=!paused; if(paused) showCenter('PAUSED','Press P to resume',''); else hideCenter(); }
  if(k==='r' && gameOver){ // return to lobby to try again
    gameOver=false; running=false; paused=false;
    document.getElementById('Hud').style.display='none';
    document.getElementById('Lobby').classList.remove('hidden');
    hideCenter();
  }
});
window.addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
canvas.addEventListener('click',()=>{ if(running && !paused && !gameOver) canvas.requestPointerLock(); });
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement===canvas){
    camYaw -= e.movementX*0.0026;
    camPitch = clamp(camPitch - e.movementY*0.0026, -0.2, 1.15);
  }
});
document.addEventListener('pointerlockchange',()=>{ if(document.pointerLockElement!==canvas && running && !gameOver && !paused){ /* released; stay paused-free */ } });

function resize(){
  const w=window.innerWidth, h=window.innerHeight;
  renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize); resize();

// --------------------------------------------------------------------------- lobby UI
const lobbyState={ biome:'ocean', diff:'hunt', count:5, iq:80 };
function bindChoice(rowId, key, attr, after){
  const row=document.getElementById(rowId);
  row.querySelectorAll('.Choice').forEach(c=>{
    c.addEventListener('click',()=>{ row.querySelectorAll('.Choice').forEach(x=>x.classList.remove('active')); c.classList.add('active'); lobbyState[key]=c.dataset[attr]; if(after) after(); });
  });
}
bindChoice('biome-row','biome','biome');
bindChoice('diff-row','diff','diff',()=>{
  const map={calm:{count:3,iq:55},hunt:{count:5,iq:80},onslaught:{count:8,iq:98}};
  const m=map[lobbyState.diff]; if(m){ lobbyState.count=m.count; lobbyState.iq=m.iq; document.getElementById('rng-count').value=m.count; document.getElementById('val-count').textContent=m.count; document.getElementById('rng-iq').value=m.iq; document.getElementById('val-iq').textContent=m.iq+'%'; }
});
document.getElementById('rng-count').addEventListener('input',e=>{ lobbyState.count=+e.target.value; document.getElementById('val-count').textContent=e.target.value; });
document.getElementById('rng-iq').addEventListener('input',e=>{ lobbyState.iq=+e.target.value; document.getElementById('val-iq').textContent=e.target.value+'%'; });
document.getElementById('btn-howto').addEventListener('click',()=>{
  alert('You are a deep-field probe stranded in leviathon territory.\n\n• WASD move · Shift sprint · Space dash · Mouse look (click to lock) · Esc release · P pause.\n• Leviathons burrow beneath sea, ocean and desert, then LEAP the surface and CHARGE.\n• HUNTERS chase you. BLOCKERS cut your escape. TRAPPERS tighten a ring. LURKERS re-ambush.\n• Their bodies are solved as a smooth cone-clamped chain — they never break, and never ram walls or each other.\n• Survive. The swarm learns. Each wave adds more.');
});
document.getElementById('btn-begin').addEventListener('click',()=>{
  startGame({ biome:lobbyState.biome, diff:lobbyState.diff, count:lobbyState.count, iq:lobbyState.iq/100 });
});

// --------------------------------------------------------------------------- boot
(function boot(){
  try{
    if(!renderer.getContext()) throw new Error('WebGL2 context unavailable.');
    // render a static frame so the canvas isn't 300x150
    camera.position.set(0,12,40); camera.lookAt(0,0,0);
    renderer.render(scene,camera);
    requestAnimationFrame(frameLoop);
  }catch(err){ bootShow((err&&(err.stack||err.message))?String(err.stack||err.message):String(err)); }
})();
