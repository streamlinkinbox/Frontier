import { Vector3 } from 'three';

export const SPECIES = {
  oak: { name: 'QUERCUS ROBUR', crown: [3.5, 3.3, 3.2], center: 5.7, trunk: 2.0, rootSpread: 4.2, leaf: '#667b3d' },
  willow: { name: 'SALIX ALBA', crown: [4, 2.6, 3.4], center: 5.6, trunk: 2.4, rootSpread: 4.7, leaf: '#82904d' },
  pine: { name: 'PINUS SYLVESTRIS', crown: [2.7, 4.2, 2.7], center: 5.3, trunk: 1.4, rootSpread: 3.6, leaf: '#3e654c' },
};
export function randomGenerator(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const key = (x, y, z) => `${x},${y},${z}`;
export class SpatialHash {
  constructor(size) { this.size = size; this.cells = new Map(); }
  add(node) { const p = node.p, s = this.size, k = key(Math.floor(p.x / s), Math.floor(p.y / s), Math.floor(p.z / s)); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(node); }
  near(p, radius) {
    const s = this.size, out = [], r = Math.ceil(radius / s), x = Math.floor(p.x / s), y = Math.floor(p.y / s), z = Math.floor(p.z / s);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const cell = this.cells.get(key(x+i,y+j,z+k)); if (cell) out.push(...cell); }
    return out;
  }
}
export function rockDistance(p, rock) {
  const q = p.clone().sub(rock.p); const r = rock.r;
  if (rock.kind === 'box') {
    q.set(Math.abs(q.x)-r.x, Math.abs(q.y)-r.y, Math.abs(q.z)-r.z);
    return new Vector3(Math.max(q.x,0),Math.max(q.y,0),Math.max(q.z,0)).length()+Math.min(Math.max(q.x,q.y,q.z),0);
  }
  return (Math.sqrt((q.x/r.x)**2+(q.y/r.y)**2+(q.z/r.z)**2)-1)*Math.min(r.x,r.y,r.z);
}
export function rockNormal(p, rock) {
  if (rock.kind === 'box') {
    const e=.001, v=new Vector3();
    for (const axis of ['x','y','z']) { const a=p.clone(),b=p.clone();a[axis]+=e;b[axis]-=e;v[axis]=rockDistance(a,rock)-rockDistance(b,rock); }
    return v.normalize();
  }
  return p.clone().sub(rock.p).divide(rock.r).divide(rock.r).normalize();
}
export function segmentClear(a, b, rocks, margin = .065) {
  const steps = Math.max(2, Math.ceil(a.distanceTo(b) / .06));
  for (let i = 0; i <= steps; i++) { const p = a.clone().lerp(b,i/steps); if (rocks.some(r => rockDistance(p,r) < margin)) return false; }
  return true;
}
export class GrowthSystem {
  constructor({ seed = 2841, species = 'oak', rocks = [] } = {}) {
    this.seed = seed; this.random = randomGenerator(seed); this.species = species; this.profile = SPECIES[species]; this.rocks = rocks;
    this.nodes = []; this.attractors = []; this.tick = 0; this.maxNodes = 8500; this.density = 1; this.gravity = .35; this.stagnant = 0;
    this.hash = new SpatialHash(2.5);
    this.addNode(new Vector3(0,0,0), -1, 'crown', new Vector3(0,1,0));
    let parent = 0;
    for (let i = 1; i <= 13; i++) parent = this.addNode(new Vector3(Math.sin(i*.2)*.045, i*this.profile.trunk/13, Math.cos(i*.2)*.025), parent,'crown',new Vector3(0,1,0));
    for (let i = 0; i < 9; i++) {
      const a = i*Math.PI*2/9; const dir = new Vector3(Math.cos(a),-.45-this.random()*.35,Math.sin(a)).normalize();
      let par = 0;
      for (let j=1;j<=3;j++) { const p=dir.clone().multiplyScalar(j*.15); if(!segmentClear(this.nodes[par].p,p,this.rocks))break; par = this.addNode(p,par,'root',dir); }
    }
    let par=0; for(let i=1;i<=4;i++) {const p=new Vector3(.03,-i*.16,0);if(!segmentClear(this.nodes[par].p,p,this.rocks))break;par=this.addNode(p,par,'root',new Vector3(0,-1,0));}
    this.seedResources(); this.updateRadii();
  }
  addNode(p, parent, type, dir) {
    const id = this.nodes.length;
    const node = { id, p, parent, type, dir:dir.clone(), children:0, born:this.tick, radius:.015, targetRadius:.015, load:1, lastGrowth:-1, leafSeed:this.random() };
    this.nodes.push(node); this.hash.add(node); if(parent>=0) this.nodes[parent].children++;
    return id;
  }
  seedResources() {
    const rand=this.random, pr=this.profile;
    for(let i=0;i<2100;i++) {
      let p;
      do { p=new Vector3((rand()*2-1)*pr.crown[0],(rand()*2-1)*pr.crown[1],(rand()*2-1)*pr.crown[2]); }
      while ((p.x/pr.crown[0])**2+(p.y/pr.crown[1])**2+(p.z/pr.crown[2])**2>1);
      p.y+=pr.center;
      if(this.species==='pine'){ const f=Math.max(.12,1-(p.y-1.6)/8); p.x*=f; p.z*=f; }
      this.attractors.push({p,type:'crown',alive:true});
    }
    for(let i=0;i<2000;i++) {
      const a=rand()*Math.PI*2, radius=Math.sqrt(rand())*pr.rootSpread;
      const y=-.25-Math.pow(rand(),.8)*3.8;
      const p=new Vector3(Math.cos(a)*radius,y,Math.sin(a)*radius*.88);
      if(!this.rocks.some(r=>rockDistance(p,r)<.12)) this.attractors.push({p,type:'root',alive:true});
    }
  }
  addWater(p) {
    for(let i=0;i<280;i++) {
      const q=p.clone().add(new Vector3((this.random()-.5)*1.6,(this.random()-.5)*1.3,(this.random()-.5)*1.6));
      if(q.y<-.15&&!this.rocks.some(r=>rockDistance(q,r)<.12)) this.attractors.push({p:q,type:'root',alive:true,water:true});
    }
    this.stagnant=0;
  }
  steer(node, dir) {
    if(node.type!=='root') return dir;
    for(const rock of this.rocks) {
      const look=node.p.clone().addScaledVector(dir,.35), dist=rockDistance(look,rock);
      if(dist<.4) {
        const normal=rockNormal(node.p,rock), into=dir.dot(normal);
        if(into<0) dir.addScaledVector(normal,-into*(1-Math.max(0,dist)/.6));
        // Tangential motion is retained while the outward correction keeps a clearance.
        dir.addScaledVector(normal,Math.max(0,.22-dist)*2.3);
        if(dir.lengthSq()<.03) dir.crossVectors(normal,new Vector3(0,1,.3));
        dir.normalize();
      }
    }
    return dir;
  }
  step() {
    if(this.nodes.length>=this.maxNodes) return 0;
    this.tick++;
    const sums=new Map(), influence=1.55+(.8/this.density), kill=.23+.11/this.density;
    for(const a of this.attractors) {
      if(!a.alive) continue;
      let nearest=null, best=influence*influence, reached=false;
      for(const n of this.hash.near(a.p,influence)) {
        if(n.type!==a.type) continue;
        const d=n.p.distanceToSquared(a.p);
        if(d<kill*kill){reached=true;break;}
        if(n.children>2 || (n.children>0&&this.tick-n.lastGrowth<5/this.density)) continue;
        if(d<best){best=d;nearest=n;}
      }
      if(reached){a.alive=false;continue;}
      if(!nearest) continue;
      if(!sums.has(nearest.id)) sums.set(nearest.id,{v:new Vector3(),count:0});
      const sum=sums.get(nearest.id);sum.v.add(a.p.clone().sub(nearest.p).normalize());sum.count++;
    }
    let added=0;
    for(const [id,sum] of sums) {
      if(this.nodes.length>=this.maxNodes) break;
      const n=this.nodes[id];
      if(sum.v.lengthSq()<.001) continue;
      let dir=sum.v.normalize().multiplyScalar(.75).addScaledVector(n.dir,.42);
      if(n.type==='root') dir.y-=this.gravity*.28;
      else { dir.y+=this.gravity*.19; if(this.species==='willow'&&n.p.y>4.5) dir.y-=Math.hypot(n.p.x,n.p.z)*.15; }
      const noise=.08;
      dir.add(new Vector3((this.random()-.5)*noise,(this.random()-.5)*noise,(this.random()-.5)*noise)).normalize();
      const maxTurn=n.children>0?.9:(n.type==='root'?.28:.24);
      const angle=n.dir.angleTo(dir);
      if(angle>maxTurn){const axis=new Vector3().crossVectors(n.dir,dir).normalize();dir.copy(n.dir).applyAxisAngle(axis,maxTurn);}
      dir=this.steer(n,dir);
      const length=n.type==='root'?.16:.18;
      let p=n.p.clone().addScaledVector(dir,length);
      if(n.type==='root') {
        if(p.y>-.12) {dir.y=-Math.abs(dir.y)-.15;dir.normalize();p=n.p.clone().addScaledVector(dir,length);}
        if(p.y < -4.25 || Math.hypot(p.x,p.z)>6) continue;
        if(!segmentClear(n.p,p,this.rocks)) {
          const r=this.rocks.reduce((best,r)=>rockDistance(n.p,r)<rockDistance(n.p,best)?r:best,this.rocks[0]);
          if(!r) continue;
          const normal=rockNormal(n.p,r);
          const tangent=dir.clone().addScaledVector(normal,-dir.dot(normal)).addScaledVector(normal,.23).normalize();
          p=n.p.clone().addScaledVector(tangent,length);
          if(!segmentClear(n.p,p,this.rocks)) continue;
          dir=tangent;
        }
      }
      if(this.hash.near(p,.14).some(other=>other.id!==id&&other.p.distanceToSquared(p)<.09**2)) continue;
      // A lateral is not allowed to duplicate the existing continuation direction.
      if(n.children>0&&this.nodes.some((c)=>c.parent===id&&c.dir.dot(dir)>.92)) continue;
      this.addNode(p,id,n.type,dir);n.lastGrowth=this.tick;added++;
    }
    this.stagnant=added===0?this.stagnant+1:0;
    this.updateRadii(); return added;
  }
  updateRadii() {
    for(const n of this.nodes)n.load=n.children===0?1:.04;
    for(let i=this.nodes.length-1;i>0;i--){const n=this.nodes[i];this.nodes[n.parent].load+=n.load;}
    for(const n of this.nodes) {
      n.targetRadius=Math.min(.38,(n.type==='root'?.016:.014)*Math.pow(n.load,.48)+.005);
      if(n.type==='root')for(const rock of this.rocks)n.targetRadius=Math.max(.006,Math.min(n.targetRadius,rockDistance(n.p,rock)-.025));
    }
  }
  obstacleAllowed(rock, ignore=-1) {
    if(rock.p.y+rock.r.y>-.12) return false;
    if(this.rocks.some((r,i)=>i!==ignore&&r.p.distanceTo(rock.p)<(Math.min(r.r.x,r.r.z)+Math.min(rock.r.x,rock.r.z))*.85)) return false;
    return !this.nodes.some(n=>n.type==='root'&&rockDistance(n.p,rock)<n.targetRadius+.1);
  }
  get tips(){return this.nodes.reduce((n,x)=>n+(x.children===0?1:0),0);}
}
