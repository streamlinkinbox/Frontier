import test from 'node:test';
import assert from 'node:assert/strict';
import { PathSprouts, makePathSites } from '../src/path-sprouts.js';
import { SurfaceGrowth, groundHeight, roadCenter, stoneDistance, DEFAULT_STONES } from '../src/surface-growth.js';
import { BranchGrowth, advanceGrowth } from '../src/branch-growth.js';
import { ClearanceField, TestVehicle } from '../src/vehicle.js';
import { RootSkin } from '../src/root-mesh.js';
const advance=(model,seconds)=>{for(let i=0;i<Math.round(seconds*30);i++)model.update(1/30);};

test('all path sites are roots, seeded, spaced, on-road and outside rocks/start area',()=>{
  assert.deepEqual(makePathSites(41),makePathSites(41));assert.notDeepEqual(makePathSites(41),makePathSites(42));
  for(let seed=1;seed<=60;seed++){
    const sites=makePathSites(seed);assert.equal(sites.length,14);assert.ok(sites.every(s=>s.kind==='roots'));
    for(const [i,s] of sites.entries()){
      assert.ok(Math.abs(s.x-roadCenter(s.z))<3.2);assert.ok(Math.hypot(s.x-1.37,s.z-5)>=5.5);
      for(const stone of DEFAULT_STONES)assert.ok(stoneDistance(s.x,s.z,stone)>=.75);
      for(const other of sites.slice(0,i))assert.ok(Math.hypot(s.x-other.x,s.z-other.z)>=3);
      if(i)assert.ok(s.due>sites[i-1].due);
    }
  }
});

test('path sites deposit persistent 3D root growth without trunks or a forced arch profile',()=>{
  const a=new PathSprouts({seed:41}),b=new PathSprouts({seed:41});advance(a,6);
  assert.equal(a.sprouted.length,0);assert.equal(a.roots.roots.length,0);assert.equal(a.shoots,undefined);
  advance(a,12);advance(b,18);assert.ok(a.sprouted.length>=2&&a.sprouted.length<14);
  assert.deepEqual(a.sprouted,b.sprouted);assert.deepEqual(a.roots.roots.map(r=>r.points),b.roots.roots.map(r=>r.points));
  const root=a.roots.roots[0],old=root.points.map(p=>({...p})),length=root.length;advance(a,25);
  assert.ok(root.length>length);assert.deepEqual(root.points.slice(0,old.length),old);
  assert.equal(a.shoots,undefined);assert.ok(a.roots.spatial);assert.ok(a.roots.roots.every(r=>!r.arch));
  assert.ok(a.roots.roots.some(r=>r.points.some(p=>p.y-groundHeight(p.x,p.z)>2)));
});

test('path roots share growth time but ignore branch rate and preserve roadside RNG',()=>{
  const plain=new SurfaceGrowth(),plainBranches=new BranchGrowth(),roots=new SurfaceGrowth(),branches=new BranchGrowth(),sprouts=new PathSprouts();
  advanceGrowth(plain,plainBranches,25,0);advanceGrowth(roots,branches,25,0,sprouts);
  assert.deepEqual(plain.roots.map(r=>r.points),roots.roots.map(r=>r.points));
  assert.ok(Math.abs(sprouts.time-25)<1e-6);assert.ok(sprouts.roots.roots.some(r=>r.length>0));
  assert.equal(branches.time,0);assert.equal(sprouts.shoots,undefined);
  advanceGrowth(roots,branches,10,2,sprouts);assert.ok(Math.abs(sprouts.roots.time-35)<1e-6);
});

test('mature 3D root skins remain finite, grounded at contact, bounded and root-like',()=>{
  const model=new PathSprouts();advance(model,180);
  assert.equal(model.sprouted.length,14);assert.equal(model.shoots,undefined);
  const primaries=model.roots.roots.filter(r=>!r.order);assert.ok(primaries.length>=14&&primaries.length<=28);
  assert.ok(model.roots.nodeCount<=6500);assert.ok(model.roots.roots.some(r=>r.parent!==null));
  const skin=new RootSkin(145000,8);skin.update(model.roots);assert.ok(skin.vertices>10000&&skin.vertices<skin.maxVertices-1000);
  for(const name of ['position','normal','color']){const attr=skin.geometry.attributes[name];for(let i=0;i<skin.vertices*3;i++)assert.ok(Number.isFinite(attr.array[i]),`${name} must be finite`);}
  const pos=skin.geometry.attributes.position.array;let maxHeight=0;
  for(let i=0;i<skin.vertices;i++){
    const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],floor=groundHeight(x,z);assert.ok(y>=floor+.0039);maxHeight=Math.max(maxHeight,y-floor);
  }
  assert.ok(maxHeight>2.5&&maxHeight<7);assert.ok(primaries.filter(r=>r.landed).length>=primaries.length*.8);
  for(let i=0;i<skin.geometry.drawRange.count;i++)assert.ok(skin.geometry.index.array[i]<skin.vertices);
  skin.geometry.dispose();skin.material.dispose();
});

test('path growth contributes actual root colliders, never invisible sapling obstacles',()=>{
  const roots=new SurfaceGrowth({sources:[]}),branches=new BranchGrowth({trees:[]}),sprouts=new PathSprouts(),field=new ClearanceField();
  field.rebuild(roots,branches,{roots:[sprouts.roots]});assert.equal([...field.cells.values()].flat().filter(p=>p.kind==='Root').length,0);
  advance(sprouts,150);field.rebuild(roots,branches,{roots:[sprouts.roots]});
  const samples=[...field.cells.values()].flat();assert.ok(samples.some(p=>p.kind==='Root'));assert.ok(!samples.some(p=>p.kind==='Sapling'||p.kind==='Branch'));
  const onlyRoots=new ClearanceField();for(const p of samples.filter(p=>p.kind==='Root'))onlyRoots.add(p);
  const site=sprouts.sprouted.find(s=>onlyRoots.contact(s.x,s.z,0).kind==='Root');assert.ok(site);
  const vehicle=new TestVehicle();vehicle.x=site.x;vehicle.z=site.z+4;vehicle.heading=0;
  for(let i=0;i<240;i++)vehicle.update(1/60,{throttle:1},onlyRoots);
  assert.ok(vehicle.z>site.z);assert.equal(vehicle.contact,'Root');
});

test('natural elevated spans remain driveable without forcing every root to a clearance curve',()=>{
  for(const seed of [2841,41,4201]){
    const sprouts=new PathSprouts({seed});advance(sprouts,180);const model=sprouts.roots;let passed=0,low=0;
    for(const root of model.roots.filter(r=>!r.order)){
      const crest=root.points.reduce((a,b)=>b.y-groundHeight(b.x,b.z)>a.y-groundHeight(a.x,a.z)?b:a);
      const height=crest.y-groundHeight(crest.x,crest.z);if(height<2.5||root.length<crest.s+1){low++;continue;}
      const p=model.pointAt(root,crest.s),a=model.pointAt(root,crest.s-.1),b=model.pointAt(root,crest.s+.1),heading=Math.atan2(b.z-a.z,b.x-a.x),field=new ClearanceField();
      for(const q of model.path(root)){const radius=model.radiusAt(root,q.s);field.add({x:q.x,y:model.centerHeight(root,q.s,radius),z:q.z,radius,kind:'Root'});}
      const vehicle=new TestVehicle();vehicle.x=p.x-Math.sin(heading)*3;vehicle.z=p.z+Math.cos(heading)*3;vehicle.heading=heading;let contact=false;
      for(let i=0;i<200;i++){vehicle.update(1/60,{throttle:1},field);contact||=!!vehicle.contact;}
      if(!contact&&(vehicle.x-p.x)*Math.sin(heading)-(vehicle.z-p.z)*Math.cos(heading)>3)passed++;
    }
    assert.ok(passed>=5,`seed ${seed} should have several actual vehicle-sized elevated spans`);assert.ok(low>0,'not every root should be forced to the same high opening');
  }
  const flat=new PathSprouts({archHeight:0});advance(flat,30);
  for(const r of flat.roots.roots)for(const p of r.points)assert.ok(p.y-groundHeight(p.x,p.z)<.025);
});
