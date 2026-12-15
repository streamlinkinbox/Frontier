import test from 'node:test';
import assert from 'node:assert/strict';
import { BranchGrowth, advanceGrowth } from '../src/branch-growth.js';
import { BranchSkin } from '../src/branch-mesh.js';
import { SurfaceGrowth, groundHeight, roadCenter } from '../src/surface-growth.js';
import { RootSkin } from '../src/root-mesh.js';
import { ROAD_TREES } from '../src/road-trees.js';
import { ClearanceField, TestVehicle } from '../src/vehicle.js';
import { MeshStandardMaterial } from 'three';

test('eight shared roadside oaks are planted on both verges and all grow crowns',()=>{
  assert.equal(ROAD_TREES.length,8);const branches=new BranchGrowth();
  for(const tree of ROAD_TREES){assert.ok(Math.abs(tree.x-roadCenter(tree.z))>5.4);assert.ok(branches.branches.some(b=>b.treeId===tree.id));}
  assert.ok(Math.min(...ROAD_TREES.map(t=>t.z))< -55);
  const field=new ClearanceField();field.rebuild(new SurfaceGrowth(),branches);
  assert.equal([...field.cells.values()].flat().filter(p=>p.kind==='Trunk').length,ROAD_TREES.length);
});

test('oak crinkle produces non-straight internodes and multiple orders of forks',()=>{
  const crooked=new BranchGrowth(),straight=new BranchGrowth();straight.crinkle=0;crooked.warmup(55);straight.warmup(55);
  const variation=b=>{
    const points=b.points,angles=[];for(let i=1;i<points.length;i++)angles.push(Math.atan2(points[i].z-points[i-1].z,points[i].x-points[i-1].x));
    let total=0;for(let i=1;i<angles.length;i++)total+=Math.abs(Math.atan2(Math.sin(angles[i]-angles[i-1]),Math.cos(angles[i]-angles[i-1])));return total;
  };
  assert.ok(variation(crooked.branches[0])>1);assert.ok(variation(straight.branches[0])<1e-5);
  assert.ok(crooked.branches.some(b=>b.order===3));assert.ok(crooked.branches.filter(b=>b.parent!==null).length>150);
});

test('gravity deflects loaded limbs while keeping child forks attached',()=>{
  const model=new BranchGrowth();model.warmup(60);const b=model.branches.find(b=>b.order===0&&b.habit==='spreading');
  model.gravity=0;const high=model.path(b).at(-1).y;model.gravity=2;const low=model.path(b).at(-1).y;assert.ok(high-low>1);
  for(const child of model.branches.filter(b=>b.parent!==null)){
    const parent=model.branches[child.parent],site=parent.points.find(p=>Math.abs(p.s-child.parentS)<1e-6);
    assert.ok(site);const expected=site.y+model.deflectionAt(parent,site.s);
    assert.ok(Math.abs(model.path(child)[0].y-expected)<1e-7);
  }
});

test('roots rise into genuine clear arches, descend, and retain a grounded mode',()=>{
  const model=new SurfaceGrowth();model.warmup(50);const arches=model.roots.filter(r=>r.arch);assert.equal(arches.length,4);
  for(const root of arches){
    const {start,span}=root.arch,mid=start+span/2;assert.ok(root.length>start+span,'the growing tip must descend again');
    assert.ok(model.elevationAt(root,mid)>2.5);assert.ok(model.elevationAt(root,start)<1e-7);assert.ok(model.elevationAt(root,start+span)<1e-7);
    const p=model.pointAt(root,mid);assert.ok(model.centerHeight(root,mid)-model.radiusAt(root,mid)>groundHeight(p.x,p.z)+2.5);
  }
  const ground=new SurfaceGrowth({archHeight:0});assert.equal(ground.roots.filter(r=>r.arch).length,0);
  const skin=new RootSkin();skin.update(model);const vertices=skin.geometry.attributes.position.array;
  for(let i=0;i<skin.vertices;i++)assert.ok(vertices[i*3+1]>=groundHeight(vertices[i*3],vertices[i*3+2])+.0039);
  skin.geometry.dispose();skin.material.dispose();
});

test('overhead root arches do not teleport wheel support upward',()=>{
  const field=new ClearanceField();field.add({x:0,y:3,z:0,radius:.2,kind:'Root'});
  assert.equal(field.wheelHeight(0,0),groundHeight(0,0));assert.equal(field.contact(0,0,0).kind,null);
  field.add({x:0,y:.06,z:0,radius:.055,kind:'Root'});assert.ok(field.wheelHeight(0,0)>.1);
});

test('128x integration preserves all model time and mature oak meshes stay within capacity',()=>{
  const roots=new SurfaceGrowth(),branches=new BranchGrowth();advanceGrowth(roots,branches,128,1);
  assert.ok(Math.abs(roots.time-128)<1e-6);assert.ok(Math.abs(branches.time-128)<1e-6);
  const skin=new BranchSkin(new MeshStandardMaterial());skin.update(branches);assert.ok(skin.vertices>80000&&skin.vertices<skin.maxVertices-1000);
  for(let i=0;i<skin.geometry.drawRange.count;i++)assert.ok(skin.geometry.index.array[i]<skin.vertices);
  skin.geometry.dispose();skin.mesh.material.dispose();
});


test('arch randomness is seeded, asymmetric and fixed in arclength rather than animation time',()=>{
  const a=new SurfaceGrowth({seed:2841}),b=new SurfaceGrowth({seed:2841}),c=new SurfaceGrowth({seed:4201});
  const shape=m=>m.roots.filter(r=>r.arch).map(r=>r.arch);
  assert.deepEqual(shape(a),shape(b));assert.notDeepEqual(shape(a),shape(c));
  assert.equal(new Set(shape(a).map(p=>p.peak.toFixed(3))).size,4);
  assert.ok(Math.max(...shape(a).map(p=>p.height))-Math.min(...shape(a).map(p=>p.height))>.4);
  const root=a.roots.find(r=>r.arch),s=root.arch.start+root.arch.span*.3,height=a.elevationAt(root,s);a.warmup(60);
  assert.equal(a.elevationAt(root,s),height);
  const u=.2;assert.notEqual(a.elevationAt(root,root.arch.start+root.arch.span*u),a.elevationAt(root,root.arch.start+root.arch.span*(1-u)));
});

test('the test vehicle can actually drive beneath the randomized default arches',()=>{
  for(const seed of [2841,41,4201,7,902]){
    const model=new SurfaceGrowth({seed});model.warmup(80);
    for(const root of model.roots.filter(r=>r.arch)){
      const s=root.arch.start+root.arch.span*root.arch.peak,p=model.pointAt(root,s),before=model.pointAt(root,s-.1),after=model.pointAt(root,s+.1);
      const heading=Math.atan2(after.z-before.z,after.x-before.x),field=new ClearanceField();
      // Isolate each real root skin/collision path to test its aperture; other
      // branches, stones and side roots remain independent scene obstacles.
      for(const q of model.path(root)){const radius=model.radiusAt(root,q.s);field.add({x:q.x,y:model.centerHeight(root,q.s,radius),z:q.z,radius,kind:'Root'});}
      const vehicle=new TestVehicle();vehicle.x=p.x-Math.sin(heading)*3;vehicle.z=p.z+Math.cos(heading)*3;vehicle.heading=heading;
      for(let i=0;i<200;i++){vehicle.update(1/60,{throttle:1},field);assert.equal(vehicle.contact,null,`seed ${seed}, root ${root.id} blocks its opening`);}
      const progress=(vehicle.x-p.x)*Math.sin(heading)-(vehicle.z-p.z)*Math.cos(heading);assert.ok(progress>3);
    }
  }
});

test('each oak mixes spreading crowns with downward road-reaching variants that stay above the road',()=>{
  const model=new BranchGrowth();model.warmup(85);
  assert.ok(model.branches.filter(b=>b.order===0&&b.habit==='spreading').length>=30);
  assert.ok(model.branches.some(b=>b.habit==='descending'));
  for(const tree of ROAD_TREES){
    const sweeper=model.branches.find(b=>b.treeId===tree.id&&b.habit==='road-sweeper');assert.ok(sweeper);
    const road=model.path(sweeper).filter(p=>Math.abs(p.x-roadCenter(p.z))<4.3);
    assert.ok(road.some(p=>p.y-groundHeight(p.x,p.z)<.3),'some limbs should reach down onto the actual road');
    for(const p of model.path(sweeper))assert.ok(p.y-model.radiusAt(sweeper,p.s)>=groundHeight(p.x,p.z)+.0649);
  }
});
