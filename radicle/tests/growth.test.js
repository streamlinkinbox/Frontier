import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GrowthSystem, SpatialHash, rockDistance, segmentClear } from '../src/growth.js';

const rock = { p: new Vector3(.1,-1.9,0), r: new Vector3(1.6,1.25,1.5) };
test('a seed produces reproducible live growth',()=>{
  const a=new GrowthSystem({seed:123}), b=new GrowthSystem({seed:123});
  for(let i=0;i<35;i++){a.step();b.step();}
  assert.equal(a.nodes.length,b.nodes.length);
  assert.deepEqual(a.nodes.map(n=>n.p.toArray()),b.nodes.map(n=>n.p.toArray()));
  assert.ok(a.nodes.length>400);
  assert.ok(a.nodes.some(n=>n.type==='root'&&n.p.y< -2));
  assert.ok(a.nodes.some(n=>n.type==='crown'&&n.p.y>5));
});
test('roots grow around a central obstacle without crossing its interior',()=>{
  const s=new GrowthSystem({rocks:[rock]});
  for(let i=0;i<100;i++)s.step();
  let skirt=0, below=0;
  for(const n of s.nodes){
    if(n.type!=='root')continue;
    assert.ok(rockDistance(n.p,rock)>=.064,`node ${n.id} intersects rock`);
    assert.ok(segmentClear(s.nodes[n.parent].p,n.p,[rock],.064),`segment ${n.id} intersects rock`);
    if(rockDistance(n.p,rock)<.4)skirt++;
    if(n.p.y< -3.3)below++;
  }
  assert.ok(skirt>20,'a substantial network should follow the rock surface');
  assert.ok(below>20,'growth should reach beyond the obstacle');
});
test('box obstacles use box geometry, not a spherical approximation',()=>{
  const box={p:new Vector3(0,0,0),r:new Vector3(1,2,1),kind:'box'};
  assert.equal(rockDistance(new Vector3(.9,1.9,.9),box),-.09999999999999998);
  assert.ok(rockDistance(new Vector3(1.3,0,0),box)>.29);
  assert.equal(segmentClear(new Vector3(-2,0,0),new Vector3(2,0,0),[box]),false);
});
test('new obstacles cannot overwrite existing wood',()=>{
  const s=new GrowthSystem();for(let i=0;i<20;i++)s.step();
  const n=s.nodes.find(n=>n.type==='root'&&n.p.y< -1);
  assert.equal(s.obstacleAllowed({p:n.p.clone(),r:new Vector3(.3,.3,.3)}),false);
  assert.equal(s.obstacleAllowed({p:new Vector3(4,-2,0),r:new Vector3(.3,.3,.3)}),true);
});
test('water adds consumable resources and permits renewed growth',()=>{
  const s=new GrowthSystem();for(let i=0;i<65;i++)s.step();
  const before=s.attractors.length, nodes=s.nodes.length;
  s.stagnant=9;s.addWater(new Vector3(3.7,-2.6,0));
  assert.equal(s.stagnant,0);assert.ok(s.attractors.length>before);
  assert.ok(s.attractors.some(a=>a.water));
  for(let i=0;i<12;i++)s.step();assert.ok(s.nodes.length>nodes);
});
test('architectures differ and respect the geometry budget',()=>{
  const counts=[];
  for(const species of ['oak','willow','pine']){
    const s=new GrowthSystem({species});s.maxNodes=2200;
    for(let i=0;i<70;i++)s.step();
    assert.ok(s.nodes.length<=2200);assert.ok(s.nodes.length>300);
    assert.ok(s.nodes.every(n=>Number.isFinite(n.p.length())));
    counts.push(s.nodes.at(-1).p.toArray());
  }
  assert.notDeepEqual(counts[0],counts[1]);assert.notDeepEqual(counts[1],counts[2]);
});
test('spatial neighborhoods include negative coordinates and cell boundaries',()=>{
  const h=new SpatialHash(1);const a={p:new Vector3(-.1,0,0)},b={p:new Vector3(1.1,0,0)};h.add(a);h.add(b);
  const found=h.near(new Vector3(.5,0,0),1);assert.ok(found.includes(a));assert.ok(found.includes(b));
});
