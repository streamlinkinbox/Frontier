import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SurfaceGrowth, groundHeight, clamp } from './surface-growth.js';
import { RootSkin } from './root-mesh.js';
import { createEnvironment } from './environment.js';
import { BranchGrowth, advanceGrowth } from './branch-growth.js';
import { BranchSkin } from './branch-mesh.js';
import { TestVehicle, ClearanceField } from './vehicle.js';
import { createVehicleView } from './vehicle-view.js';
import { PathSprouts } from './path-sprouts.js';
import { STUDIES, resolveStudy, studyView } from './studies.js';


export function startForest({study='roots'}={}){
document.body.dataset.level='forest';
const $=selector=>document.querySelector(selector);
const scene=new THREE.Scene();scene.background=new THREE.Color('#a1a99a');scene.fog=new THREE.FogExp2('#a1a99a',.023);
const camera=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,.08,180);camera.position.set(9.8,9.8,10.8);
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){$('#failure').hidden=false;throw error;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Growth scene. WASD moves camera. Arrow keys drive vehicle. Drag to orbit.');canvas.setAttribute('aria-describedby','instructions');$('#scene').appendChild(canvas);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const controls=new OrbitControls(camera,canvas);controls.target.set(0,.5,-.2);controls.enableDamping=!reducedMotion;controls.dampingFactor=.065;
controls.minDistance=1.1;controls.maxDistance=45;controls.maxPolarAngle=Math.PI*.485;controls.minPolarAngle=.10;controls.enablePan=true;controls.screenSpacePanning=false;controls.update();
scene.add(new THREE.HemisphereLight('#e3e4d2','#454433',1.75));
const sun=new THREE.DirectionalLight('#ffe4bc',3.1);sun.position.set(-10,19,9);sun.target.position.set(0,0,-3);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:55});sun.shadow.normalBias=.009;sun.shadow.bias=-.00003;sun.shadow.radius=3;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight('#c8d5c2',.55);fill.position.set(8,9,-10);scene.add(fill);
const environment=createEnvironment(scene),skin=new RootSkin(),branchSkin=new BranchSkin(environment.bark);scene.add(skin.mesh,branchSkin.mesh);
const sproutSkin=new RootSkin(145000,8);sproutSkin.mesh.name='path-sprouting-roots';scene.add(sproutSkin.mesh);
const vehicle=new TestVehicle(),field=new ClearanceField(),vehicleView=createVehicleView(scene);
let seed=2841,system=new SurfaceGrowth({seed}),branches=new BranchGrowth({seed}),sprouts=new PathSprouts({seed}),paused=false,last=performance.now(),meshAccumulator=0,uiAccumulator=0;
let speed=1,branchRate=1,branching=1,gravity=1,crinkle=1,archHeight=3.2,cameraMode='free',panelBeforeDrive=true;
const keys=new Set(),drive=new Set();
let activeStudy='roots',transition=null,needsRender=true,contextLost=false,hasPresentedFrame=false;
const renderedPosition=new THREE.Vector3(Infinity,Infinity,Infinity),renderedQuaternion=new THREE.Quaternion();let renderedVehicle='',renderedSettings='';
function refreshGeometry(){needsRender=true;skin.update(system);branchSkin.update(branches);sproutSkin.update(sprouts.roots);field.rebuild(system,branches,{roots:[sprouts.roots]});meshAccumulator=0;}
advanceGrowth(system,branches,18,1,sprouts);refreshGeometry();vehicleView.update(vehicle);
function syncUI(){
  $('#model-time').value=`${system.time.toFixed(1)} s`;$('#pause').textContent=paused?'Resume growth':'Pause growth';
  $('#run-state').textContent=paused?'Paused':'Growing';$('#run-light').classList.toggle('paused',paused);
  const contact=vehicle.contact?`${vehicle.contact} contact`:'Clear';if($('#contact').value!==contact)$('#contact').value=contact;
  $('#contact').classList.toggle('blocked',!!vehicle.contact);
  $('#free-camera').setAttribute('aria-pressed',String(cameraMode==='free'));$('#follow-camera').setAttribute('aria-pressed',String(cameraMode==='follow'));
  $('#drive-mode').setAttribute('aria-pressed',String(cameraMode==='drive'));$('#drive-mode').textContent=cameraMode==='drive'?'Exit drive mode':'Test vehicle drive mode ↗';$('#drive-mode-bar').hidden=cameraMode!=='drive';
}
function restart(nextSeed=seed){
  seed=clamp(Math.round(Number(nextSeed)||2841),1,999999);$('#seed').value=seed;
  system=new SurfaceGrowth({seed,archHeight});system.branching=branching;branches=new BranchGrowth({seed});branches.gravity=gravity;branches.crinkle=crinkle;sprouts=new PathSprouts({seed,archHeight});advanceGrowth(system,branches,6,1,sprouts);refreshGeometry();syncUI();
}
function setPanel(open){$('#panel-body').hidden=!open;$('#panel-toggle').setAttribute('aria-expanded',String(open));$('#toggle-icon').textContent=open?'−':'+';}
function setCameraMode(mode,reframe=false){
  transition=null;
  const wasDriving=cameraMode==='drive';
  if(wasDriving&&mode!=='drive')setPanel(panelBeforeDrive);
  if(mode==='drive'&&!wasDriving){paused=true;clearInput();panelBeforeDrive=!$('#panel-body').hidden;setPanel(false);}
  cameraMode=mode;controls.enabled=mode!=='drive';
  if(mode==='follow'&&reframe){controls.target.set(vehicle.x,vehicle.y+.8,vehicle.z);camera.position.set(vehicle.x+5,vehicle.y+3.6,vehicle.z+6);controls.update();}
  if(mode==='drive'){
    const s=Math.sin(vehicle.heading),c=Math.cos(vehicle.heading);camera.position.set(vehicle.x-s*5.6,vehicle.y+3.0,vehicle.z+c*5.6);controls.target.set(vehicle.x+s*2,vehicle.y+.95,vehicle.z-c*2);camera.lookAt(controls.target);
  }
  syncUI();
}
function setStudy(name,{instant=false}={}){
  activeStudy=resolveStudy(name);clearInput();setCameraMode('free');
  const view=studyView(activeStudy,vehicle,camera.aspect),eye=new THREE.Vector3(...view.eye),target=new THREE.Vector3(...view.target);
  if(instant||reducedMotion){camera.position.copy(eye);controls.target.copy(target);controls.update();}
  else transition={eyeFrom:camera.position.clone(),targetFrom:controls.target.clone(),eye,target,elapsed:0};
  for(const button of document.querySelectorAll('button[data-study]'))button.setAttribute('aria-pressed',String(button.dataset.study===activeStudy));
  $('#current-demo').textContent=STUDIES[activeStudy].title;
  $('#study-caption').textContent=STUDIES[activeStudy].caption;document.body.dataset.activeStudy=activeStudy;
  try{if(location.hash!==`#${activeStudy}`)history.replaceState(null,'',`#${activeStudy}`);}catch{/* Some embedded local-file viewers restrict History. */}
  needsRender=true;
}
const demoPicker=$('#demo-picker');
$('#switch-demo').addEventListener('click',clearInput);


for(const button of document.querySelectorAll('button[data-study]'))button.addEventListener('click',()=>{setStudy(button.dataset.study);demoPicker.close();});
$('#drive-mode').addEventListener('click',()=>{setCameraMode(cameraMode==='drive'?'free':'drive',true);canvas.focus({preventScroll:true});});
$('#exit-drive').addEventListener('click',()=>{setCameraMode('free');clearInput();canvas.focus({preventScroll:true});});
$('#panel-toggle').addEventListener('click',()=>{const open=$('#panel-body').hidden;$('#panel-body').hidden=!open;$('#panel-toggle').setAttribute('aria-expanded',String(open));$('#toggle-icon').textContent=open?'−':'+';});
if(matchMedia('(max-width: 600px)').matches){$('#panel-body').hidden=true;$('#panel-toggle').setAttribute('aria-expanded','false');$('#toggle-icon').textContent='+';}
$('#pause').addEventListener('click',()=>{paused=!paused;syncUI();});
for(const [id,seconds] of [['#step',10],['#step-minute',60]])$(id).addEventListener('click',()=>{paused=true;advanceGrowth(system,branches,seconds,branchRate,sprouts);refreshGeometry();syncUI();});
function setSpeed(value){speed=clamp(Number(value),.1,128);$('#growth-speed').value=speed;$('#speed-value').value=`${speed.toFixed(1).replace('.0','')}×`;for(const button of document.querySelectorAll('[data-speed]'))button.setAttribute('aria-pressed',String(Number(button.dataset.speed)===speed));}
$('#growth-speed').addEventListener('input',event=>setSpeed(event.target.value));
for(const button of document.querySelectorAll('[data-speed]'))button.addEventListener('click',()=>setSpeed(button.dataset.speed));
setSpeed(1);
$('#gravity').addEventListener('input',event=>{gravity=Number(event.target.value);branches.gravity=gravity;$('#gravity-value').value=`${gravity.toFixed(1).replace('.0','')}×`;refreshGeometry();});
$('#crinkle').addEventListener('input',event=>{crinkle=Number(event.target.value);branches.crinkle=crinkle;$('#crinkle-value').value=`${crinkle.toFixed(1).replace('.0','')}×`;});
$('#arch-height').addEventListener('input',event=>{archHeight=Number(event.target.value);$('#arch-value').value=`${archHeight.toFixed(1)} m`;});
$('#root-branching').addEventListener('input',event=>{branching=Number(event.target.value);system.branching=branching;$('#branching-value').value=`${branching.toFixed(1).replace('.0','')}×`;});
$('#branch-rate').addEventListener('input',event=>{branchRate=Number(event.target.value);$('#branch-rate-value').value=`${branchRate.toFixed(1).replace('.0','')}×`;});
$('#restart').addEventListener('click',()=>restart($('#seed').value));$('#new-seed').addEventListener('click',()=>restart(1+Math.floor(Math.random()*999998)));
$('#free-camera').addEventListener('click',()=>setCameraMode('free'));$('#follow-camera').addEventListener('click',()=>setCameraMode('follow',true));
$('#reset-vehicle').addEventListener('click',()=>{vehicle.reset();vehicleView.update(vehicle);if(cameraMode==='follow'||cameraMode==='drive')setCameraMode(cameraMode,true);syncUI();});
const editable=target=>target instanceof HTMLElement&&!!target.closest('input,textarea,select,[contenteditable=true]');
const captured=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyB','Space']);
canvas.addEventListener('pointerdown',()=>{transition=null;canvas.focus({preventScroll:true});});
window.addEventListener('keydown',event=>{
  if(demoPicker.open)return;
  if(event.code==='Escape'&&cameraMode==='drive'){event.preventDefault();setCameraMode('free');clearInput();return;}
  if(editable(event.target)||(event.code==='Space'&&event.target instanceof HTMLElement&&event.target.closest('button,summary')))return;
  if(captured.has(event.code))event.preventDefault();keys.add(event.code);
  if(event.code==='Space'&&!event.repeat){paused=!paused;syncUI();}
  if(event.code==='KeyR'&&!event.repeat)restart(seed);
});
window.addEventListener('keyup',event=>keys.delete(event.code));
function clearInput(){keys.clear();drive.clear();document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();contextLost=true;hasPresentedFrame=false;paused=true;clearInput();syncUI();
  window.dispatchEvent(new CustomEvent('radicle-startup-error',{detail:'The browser interrupted the 3D graphics context. Growth is paused. It may recover automatically; otherwise reload the study or open it in a new tab.'}));
});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;needsRender=true;});
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{clearInput();last=performance.now();});
for(const button of document.querySelectorAll('[data-drive]')) {
  const release=()=>{drive.delete(button.dataset.drive);button.classList.remove('held');};
  button.addEventListener('pointerdown',event=>{event.preventDefault();button.setPointerCapture(event.pointerId);drive.add(button.dataset.drive);button.classList.add('held');});
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
  button.addEventListener('keydown',event=>{if(event.code==='Space'||event.code==='Enter'){event.preventDefault();drive.add(button.dataset.drive);button.classList.add('held');}});
  button.addEventListener('keyup',release);button.addEventListener('blur',release);
}
window.addEventListener('resize',()=>{needsRender=true;renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
let pointerStart=null;
canvas.addEventListener('pointerdown',event=>{if(event.button===0)pointerStart={x:event.clientX,y:event.clientY};});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
canvas.addEventListener('pointerup',event=>{
  if(cameraMode==='drive'){pointerStart=null;return;}
  if(!pointerStart||Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>5){pointerStart=null;return;}
  pointerStart=null;const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObject(environment.ground);if(hits[0])system.addMoisture(hits[0].point.x,hits[0].point.z);
});
canvas.addEventListener('pointercancel',()=>pointerStart=null);
const forward=new THREE.Vector3(),right=new THREE.Vector3(),move=new THREE.Vector3();
function updateCamera(dt,dx,dy,dz){
  if(cameraMode==='drive'){
    const s=Math.sin(vehicle.heading),c=Math.cos(vehicle.heading),blend=1-Math.exp(-dt*7);
    forward.set(vehicle.x-s*5.6,vehicle.y+3.0,vehicle.z+c*5.6);camera.position.lerp(forward,blend);
    forward.set(vehicle.x+s*2,vehicle.y+.95,vehicle.z-c*2);controls.target.lerp(forward,blend);
    camera.position.y=Math.max(camera.position.y,groundHeight(camera.position.x,camera.position.z)+.4);camera.lookAt(controls.target);return;
  }
  const horizontal=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),vertical=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
  if(horizontal||strafe||vertical){
    transition=null;
    cameraMode='free';camera.getWorldDirection(forward);forward.y=0;forward.normalize();right.set(-forward.z,0,forward.x);
    move.copy(forward).multiplyScalar(horizontal).addScaledVector(right,strafe);move.y=vertical;move.normalize().multiplyScalar(dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?12:4));
    move.x=clamp(camera.position.x+move.x,-43,43)-camera.position.x;move.z=clamp(camera.position.z+move.z,-89,34)-camera.position.z;
    const minY=groundHeight(camera.position.x+move.x,camera.position.z+move.z)+.35;
    move.y=clamp(camera.position.y+move.y,minY,32)-camera.position.y;camera.position.add(move);controls.target.add(move);
  } else if(cameraMode==='follow'){move.set(dx,dy,dz);camera.position.add(move);controls.target.add(move);}
  if(transition){
    transition.elapsed+=dt;const t=Math.min(1,transition.elapsed/.9),u=t*t*(3-2*t);
    camera.position.lerpVectors(transition.eyeFrom,transition.eye,u);controls.target.lerpVectors(transition.targetFrom,transition.target,u);if(t===1)transition=null;
  }
  controls.update();const floor=groundHeight(camera.position.x,camera.position.z)+.20;if(camera.position.y<floor)camera.position.y=floor;
}
function animate(now){
  requestAnimationFrame(animate);const dt=Math.min(.075,Math.max(0,(now-last)/1000));last=now;
  if(document.hidden||contextLost)return;
  {
    if(!paused){advanceGrowth(system,branches,dt*speed,branchRate,sprouts);meshAccumulator+=dt;const interval=camera.position.distanceTo(controls.target)<4?1/24:1/15;if(meshAccumulator>=interval)refreshGeometry();}
    const vx=vehicle.x,vy=vehicle.y,vz=vehicle.z;
    vehicle.update(dt,{throttle:Number(keys.has('ArrowUp')||drive.has('forward')||(cameraMode==='drive'&&keys.has('KeyW')))-Number(keys.has('ArrowDown')||drive.has('reverse')||(cameraMode==='drive'&&keys.has('KeyS'))),steering:Number(keys.has('ArrowRight')||drive.has('right')||(cameraMode==='drive'&&keys.has('KeyD')))-Number(keys.has('ArrowLeft')||drive.has('left')||(cameraMode==='drive'&&keys.has('KeyA'))),brake:keys.has('KeyB')||drive.has('brake')},field);
    vehicleView.update(vehicle);updateCamera(dt,vehicle.x-vx,vehicle.y-vy,vehicle.z-vz);
  }
  uiAccumulator+=dt;if(uiAccumulator>.15){syncUI();uiAccumulator=0;}
  const vehicleSignature=[vehicle.x,vehicle.y,vehicle.z,vehicle.heading,vehicle.pitch,vehicle.roll,vehicle.steer,vehicle.distance].map(n=>Math.round(n*1e5)).join(',');
  const settingsSignature=[renderer.getPixelRatio(),Number(renderer.shadowMap.enabled),innerWidth,innerHeight].join(',');
  if(needsRender||vehicleSignature!==renderedVehicle||settingsSignature!==renderedSettings||camera.position.distanceToSquared(renderedPosition)>1e-7||1-Math.abs(camera.quaternion.dot(renderedQuaternion))>1e-10){
    renderer.render(scene,camera);if(!hasPresentedFrame&&renderer.info.render.calls>0){hasPresentedFrame=true;window.dispatchEvent(new Event('radicle-ready'));}needsRender=false;renderedPosition.copy(camera.position);renderedQuaternion.copy(camera.quaternion);renderedVehicle=vehicleSignature;renderedSettings=settingsSignature;
  }
}
window.radicle={setStudy,get activeStudy(){return activeStudy;},get transitioning(){return !!transition;},get simulation(){return system;},get sprouts(){return sprouts;},get sproutSkin(){return sproutSkin;},get branches(){return branches;},get branchSkin(){return branchSkin;},get renderer(){return renderer;},get scene(){return scene;},get camera(){return camera;},get controls(){return controls;},get skin(){return skin;},get paused(){return paused;},get vehicle(){return vehicle;},get field(){return field;},get speed(){return speed;},get branchRate(){return branchRate;},get cameraMode(){return cameraMode;}};
setStudy(study,{instant:true});syncUI();requestAnimationFrame(now=>{last=now;requestAnimationFrame(animate);});

}
