import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialRoots } from '../src/spatial-roots.js';
import { groundHeight } from '../src/surface-growth.js';
const make=(seed=2841)=>{const m=new SpatialRoots({seed,stones:[]});for(let i=0;i<12;i++)m.createRoot({x:i*3,z:0,angle:-Math.PI/2+(i%3)*.2,explorer:i%5===0,vigor:.9+i/30});return m;};
const advance=(m,t)=>{for(let i=0;i<Math.round(t*30);i++)m.update(1/30);};

test('spatial tips are deterministic and independent of playback chunk size',()=>{
  const a=make(),b=make();advance(a,45);for(let i=0;i<450;i++)b.update(.1);
  assert.deepEqual(a.roots.map(r=>r.points),b.roots.map(r=>r.points));
  const c=make(41);advance(c,45);assert.notDeepEqual(a.roots[0].points,c.roots[0].points);
});

test('growth appends fixed 3D internodes, not a recomputed length-dependent envelope',()=>{
  const m=make();advance(m,9);const r=m.roots[0],snapshot=r.points.map(p=>({...p}));assert.ok(snapshot.length>10);
  const sample=m.pointAt(r,snapshot[8].s);advance(m,35);
  assert.deepEqual(r.points.slice(0,snapshot.length),snapshot);assert.deepEqual(m.pointAt(r,snapshot[8].s),sample);
  assert.ok(!('arch' in r));assert.ok(r.internodes>3);assert.ok(Number.isFinite(r.phase));
});

test('different tip histories yield asymmetric lift, bends, contact and thin descending laterals',()=>{
  const m=make();advance(m,140);const roots=m.roots.filter(r=>!r.order),peaks=[];let turns=0;
  for(const r of roots){
    const peak=r.points.reduce((a,b)=>b.y-groundHeight(b.x,b.z)>a.y-groundHeight(a.x,a.z)?b:a);peaks.push(peak.s/r.length);
    assert.ok(r.landed);assert.ok(peak.s>0&&peak.s<r.length-1);assert.ok(r.points.every(p=>Number.isFinite(p.x+p.y+p.z)));
    for(let i=2;i<r.points.length;i++){
      const a=r.points[i-2],b=r.points[i-1],c=r.points[i];
      if(Math.abs(Math.atan2(c.z-b.z,c.x-b.x)-Math.atan2(b.z-a.z,b.x-a.x))>.002)turns++;
    }
    const end=r.points.at(-1);assert.ok(Math.abs(end.y-groundHeight(end.x,end.z))<.001);
  }
  assert.ok(Math.max(...peaks)-Math.min(...peaks)>.07);assert.ok(turns>30);
  const laterals=m.roots.filter(r=>r.order);assert.ok(laterals.length>0);
  for(const r of laterals){const parent=m.roots[r.parent];assert.ok(r.baseRadius<parent.baseRadius*.5);assert.ok(r.maxLength<parent.maxLength);}
});
