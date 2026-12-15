import test from 'node:test';
import assert from 'node:assert/strict';
import { SurfaceGrowth, groundHeight, stoneDistance } from '../src/surface-growth.js';
import { RootSkin } from '../src/root-mesh.js';

test('surface growth is reproducible, incremental and not a prerecorded reveal',()=>{
  const a=new SurfaceGrowth({seed:902}),b=new SurfaceGrowth({seed:902});a.warmup(18);b.warmup(18);
  assert.deepEqual(a.roots.map(r=>r.points),b.roots.map(r=>r.points));
  const old=a.roots.map(r=>r.length);a.update(.1);assert.ok(a.roots.some((r,i)=>r.length>old[i]));
  for(const r of a.roots)assert.ok(r.points.length>0);
});
test('established points stay fixed and tip curvature is bounded',()=>{
  const system=new SurfaceGrowth();system.warmup(12);
  const snapshot=system.roots[0].points.map(p=>({...p}));const before=system.roots.map(r=>({angle:r.angle,length:r.length}));
  system.step(1/30);
  assert.deepEqual(system.roots[0].points.slice(0,snapshot.length),snapshot);
  for(let i=0;i<before.length;i++){
    const root=system.roots[i],turn=Math.abs(Math.atan2(Math.sin(root.angle-before[i].angle),Math.cos(root.angle-before[i].angle)));
    assert.ok(turn<=(root.order===0?.85:1.5)*(root.length-before[i].length)+1e-9);
  }
});
test('laterals emerge from older parent wood and are smaller, delayed, and connected',()=>{
  const system=new SurfaceGrowth();system.warmup(24);
  const laterals=system.roots.filter(r=>r.parent!==null);assert.ok(laterals.length>10);
  for(const root of laterals){
    const parent=system.roots[root.parent],site=system.pointAt(parent,root.parentS),origin=root.points[0];
    assert.ok(Math.hypot(origin.x-site.x,origin.z-site.z)<1e-7);
    assert.ok(root.born>parent.born+2.5);assert.ok(root.baseRadius<parent.baseRadius);assert.ok(root.order===parent.order+1);
    assert.ok(Math.abs(system.centerHeight(root,0)-system.centerHeight(parent,root.parentS))<.04);
  }
});
test('surface solver avoids stone footprints throughout growth',()=>{
  const system=new SurfaceGrowth();system.warmup(65);let near=0;
  for(const root of system.roots)for(const p of system.path(root))for(const stone of system.stones){
    const d=stoneDistance(p.x,p.z,stone);assert.ok(d>=.034,`root ${root.id} intersects a rock`);if(d<.7)near++;
  }
  assert.ok(near>10,'roots should explore near rocks rather than all stopping far away');
});
test('zero arch height keeps every rendered root vertex on the surface with finite geometry',()=>{
  const system=new SurfaceGrowth({archHeight:0});system.warmup(28);const skin=new RootSkin();skin.update(system);
  const p=skin.geometry.attributes.position.array,n=skin.geometry.attributes.normal.array;
  assert.ok(skin.vertices>10000);assert.ok(skin.triangles>10000);
  for(let i=0;i<skin.vertices;i++){
    const x=p[i*3],y=p[i*3+1],z=p[i*3+2];assert.ok(Number.isFinite(x+y+z));assert.ok(y>=groundHeight(x,z)+.0039,`vertex ${i} is below ground`);assert.ok(y<groundHeight(x,z)+.72,'roots must hug the surface, not form aerial arches');
    assert.ok(Number.isFinite(n[i*3]+n[i*3+1]+n[i*3+2]));
  }
  for(let i=0;i<skin.geometry.drawRange.count;i++)assert.ok(skin.geometry.index.array[i]<skin.vertices);
  skin.geometry.dispose();skin.material.dispose();
});
test('roots taper to a fine tip and thicken gradually behind it',()=>{
  const system=new SurfaceGrowth();system.warmup(20);const root=system.roots[0];
  assert.equal(system.radiusAt(root,root.length),0);assert.ok(system.radiusAt(root,.2)>system.radiusAt(root,root.length-.02));
  const r=system.radiusAt(root,.2);system.warmup(3);const later=system.radiusAt(root,.2);assert.ok(later>r);assert.ok(later-r<.04);
});
test('fixed integration is consistent across frame rates and respects budgets',()=>{
  const a=new SurfaceGrowth({maxRoots:28,maxNodes:800}),b=new SurfaceGrowth({maxRoots:28,maxNodes:800});
  for(let i=0;i<360;i++)a.update(1/30);for(let i=0;i<720;i++)b.update(1/60);
  assert.equal(a.version,b.version);assert.deepEqual(a.roots.map(r=>r.tip),b.roots.map(r=>r.tip));
  a.warmup(60);assert.ok(a.nodeCount<=800);assert.ok(a.roots.length<=28);
});
test('click influence adds local resource points without moving established roots',()=>{
  const system=new SurfaceGrowth();system.warmup(12);const before=system.resources.length,points=JSON.stringify(system.roots.map(r=>r.points));
  assert.equal(system.addMoisture(0,3),true);assert.ok(system.resources.length>before);assert.equal(JSON.stringify(system.roots.map(r=>r.points)),points);
});
