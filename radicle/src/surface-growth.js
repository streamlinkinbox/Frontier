import { randomGenerator } from './growth.js';

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const smoothstep = (lo, hi, n) => { const t=clamp((n-lo)/(hi-lo),0,1);return t*t*(3-2*t); };
export const roadCenter = z => Math.sin(z*.034)*.7;
export function groundHeight(x,z) {
  const verge=smoothstep(4.5,6.2,Math.abs(x-roadCenter(z)));
  return Math.sin(z*.052)*.09 + Math.sin(x*1.1+z*.55)*.009
    +verge*(.035+Math.sin(x*.8+z*.36)*.07+Math.sin(z*1.3-x*.55)*.027);
}
export const DEFAULT_SOURCES=[{x:-6.1,z:-.6,heading:0},{x:6.3,z:-6.5,heading:Math.PI}];
export const DEFAULT_STONES=[
  {x:-1.35,z:-1.15,rx:.67,rz:.56,height:.39},
  {x:2.0,z:-4.7,rx:.88,rz:.63,height:.47},
  {x:-3.1,z:-5.7,rx:.43,rz:.59,height:.27},
];
export function stoneDistance(x,z,stone) {
  const dx=x-stone.x,dz=z-stone.z;
  return (Math.hypot(dx/stone.rx,dz/stone.rz)-1)*Math.min(stone.rx,stone.rz);
}
export function stoneNormal(x,z,stone) {
  const nx=(x-stone.x)/(stone.rx*stone.rx),nz=(z-stone.z)/(stone.rz*stone.rz),l=Math.hypot(nx,nz)||1;
  return {x:nx/l,z:nz/l};
}
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

/** Incremental tip steering with optional raised-root elevation envelopes. */
export class SurfaceGrowth {
  constructor({seed=2841,sources=DEFAULT_SOURCES,stones=DEFAULT_STONES,maxNodes=3200,maxRoots=130,archHeight=3.2}={}) {
    this.seed=seed;this.random=randomGenerator(seed);this.sources=sources.map(s=>({...s}));this.stones=stones.map(s=>({...s}));
    this.maxNodes=maxNodes;this.maxRoots=maxRoots;this.archHeight=archHeight;this.time=0;this.accumulator=0;this.roots=[];this.nodeCount=0;this.version=0;
    this.branching=1;this.resources=[];this.resourceGrid=new Map();this.pending=[];
    for(let i=0;i<1600;i++)this.addResource((this.random()-.5)*21,(this.random()-.5)*26-2,1);
    for(const source of this.sources) {
      for(const offset of [-.76,-.3,.15,.65,2.4,3.65]) {
        const angle=source.heading+offset+(this.random()-.5)*.18;
        this.createRoot({x:source.x+Math.cos(angle)*.34,z:source.z+Math.sin(angle)*.34,angle,order:0,parent:null,parentS:0,arch:(offset===-.3||offset===.15)&&archHeight>0?{start:.8+this.random()*.4,span:5.8+this.random()*.8,height:archHeight*(.82+this.random()*.26)}:null});
      }
    }
  }
  addResource(x,z,strength=1) {
    if(this.stones.some(s=>stoneDistance(x,z,s)<.12))return;
    const p={x,z,strength,alive:true};this.resources.push(p);
    const key=`${Math.floor(x)},${Math.floor(z)}`;
    if(!this.resourceGrid.has(key))this.resourceGrid.set(key,[]);this.resourceGrid.get(key).push(p);
  }
  addMoisture(x,z) {
    if(this.resources.length>3200)return false;
    for(let i=0;i<110;i++){const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*1.1;this.addResource(x+Math.cos(a)*r,z+Math.sin(a)*r,3.5);}
    return true;
  }
  createRoot({x,z,angle,order,parent,parentS,arch=null}) {
    if(this.roots.length>=this.maxRoots||this.nodeCount>=this.maxNodes)return null;
    const r=this.random;
    const root={id:this.roots.length,order,parent,parentS,arch,born:this.time,angle,preferred:angle,phase:r()*Math.PI*2,
      speed:(.17+r()*.085)*Math.pow(.77,order),baseRadius:[.26,.088,.031,.011][order]*(.86+r()*.25),
      maxLength:[10.5+r()*3.5,3.1+r()*2.8,1.1+r()*1.7,.45+r()*.65][order],
      length:0,tip:{x,z},points:[{x,z,s:0,born:this.time}],active:true,blocked:0,
      nextBranch:(order===0?.85:.6)+r()*.6,branchCount:0,branchSign:r()>.5?1:-1,obstacleSides:new Map()};
    if(arch){
      // A separate seed stream varies vertical shape without disturbing the
      // horizontal tip steering, branching schedule or accepted growth style.
      const ar=randomGenerator(this.seed+9001+root.id*137);
      root.arch={start:.65+ar()*.45,span:5.2+ar()*1.05,height:this.archHeight*(.94+ar()*.39),
        peak:.39+ar()*.22,risePower:1.35+ar()*.65,fallPower:1.3+ar()*.8,
        ripple:.035+ar()*.055,frequency:1.25+ar()*1.5,phase:ar()*Math.PI*2};
    }
    if(parent!==null)root.preferred=angle+root.branchSign*(.65+r()*.35);
    this.roots.push(root);this.nodeCount++;return root;
  }
  update(dt) {
    this.accumulator+=clamp(dt,0,.15);
    const fixed=1/30;
    if(this.pending.length===0&&this.roots.every(r=>!r.active)){
      const steps=Math.floor((this.accumulator+1e-10)/fixed);this.accumulator-=steps*fixed;this.time+=steps*fixed;this.version+=steps;return;
    }
    while(this.accumulator+1e-10>=fixed){this.accumulator-=fixed;this.step(fixed);}
  }
  warmup(seconds) {for(let i=0;i<Math.round(seconds*30);i++)this.step(1/30);}
  neighborhood(x,z,radius=2.4) {
    const out=[],sx=Math.floor(x-radius),ex=Math.floor(x+radius),sz=Math.floor(z-radius),ez=Math.floor(z+radius);
    for(let i=sx;i<=ex;i++)for(let j=sz;j<=ez;j++){const cell=this.resourceGrid.get(`${i},${j}`);if(cell)out.push(...cell);}
    return out;
  }
  desiredDirection(root) {
    const {x,z}=root.tip,dx=Math.cos(root.angle),dz=Math.sin(root.angle);
    let ax=0,az=0,total=0;
    for(const p of this.neighborhood(x,z)) {
      if(!p.alive)continue;
      const vx=p.x-x,vz=p.z-z,d=Math.hypot(vx,vz);
      if(d<.22){p.alive=false;continue;}
      if(d>2.4)continue;
      const alignment=(vx*dx+vz*dz)/d;
      if(alignment<.12)continue;
      const w=(1-d/2.4)*alignment*alignment*p.strength;
      ax+=vx/d*w;az+=vz/d*w;total+=w;
    }
    if(total>0){ax/=total;az/=total;}
    // Correlated noise evolves in arclength, not independently each frame.
    const wander=Math.sin(root.length*.9+root.phase)*.38+Math.sin(root.length*1.8+root.phase*2)*.16;
    const emergence=root.parent===null?1:smoothstep(.02,.65,root.length);
    const preferred=root.angle+wrapAngle(root.preferred-root.angle)*emergence;
    let tx=dx*.78+Math.cos(preferred+wander)*.48+ax*.32;
    let tz=dz*.78+Math.sin(preferred+wander)*.48+az*.32;
    // A gentle boundary, rather than a hard wall or abrupt reversal.
    if(Math.abs(x)>10)tx-=Math.sign(x)*smoothstep(10,13,Math.abs(x))*.7;
    if(z< -15)tz+=smoothstep(15,18,-z)*.7;
    if(z>10)tz-=smoothstep(10,13,z)*.7;
    for(const stone of this.stones) {
      const distance=stoneDistance(x,z,stone),lookX=x+dx*.7,lookZ=z+dz*.7;
      const ahead=stoneDistance(lookX,lookZ,stone);
      if(distance>1.8||ahead>1.25)continue;
      const n=stoneNormal(x,z,stone);
      let side=root.obstacleSides.get(stone);
      if(side===undefined){const cross=dx*n.z-dz*n.x;side=Math.abs(cross)>.08?(cross>0?-1:1):(Math.sin(root.phase)>0?1:-1);root.obstacleSides.set(stone,side);}
      const tangentX=-n.z*side,tangentZ=n.x*side;
      const strength=1-smoothstep(.1,1.5,ahead);
      const dot=tx*n.x+tz*n.z;
      if(dot<0){tx-=n.x*dot*strength;tz-=n.z*dot*strength;}
      tx+=tangentX*strength*1.35+n.x*Math.max(0,.38-distance)*3;
      tz+=tangentZ*strength*1.35+n.z*Math.max(0,.38-distance)*3;
    }
    // Crowding changes future heading; old wood never wiggles or teleports.
    for(const other of this.roots) {
      if(other.id===root.id||other.id===root.parent||other.parent===root.id)continue;
      if(Math.abs(other.tip.x-x)>1||Math.abs(other.tip.z-z)>1)continue;
      const vx=x-other.tip.x,vz=z-other.tip.z,d=Math.hypot(vx,vz);
      if(d>.03&&d<.8){const w=(.8-d)*.35;tx+=vx/d*w;tz+=vz/d*w;}
    }
    return Math.atan2(tz,tx);
  }
  clearStep(root,x,z) {
    const margin=root.order===0?.19:root.order===1?.075:.035;
    for(const stone of this.stones)for(let i=0;i<=3;i++){
      const t=i/3,px=root.tip.x+(x-root.tip.x)*t,pz=root.tip.z+(z-root.tip.z)*t;
      if(stoneDistance(px,pz,stone)<margin)return false;
    }
    return true;
  }
  step(dt) {
    this.time+=dt;
    const existing=this.roots.slice();
    for(const root of existing) {
      if(!root.active)continue;
      if(this.nodeCount>=this.maxNodes||root.length>=root.maxLength){root.active=false;continue;}
      const ds=Math.min(root.speed*dt,root.maxLength-root.length);
      const desired=this.desiredDirection(root);
      const curvature=root.order===0?.85:1.5;
      const turn=clamp(wrapAngle(desired-root.angle),-curvature*ds,curvature*ds);
      const angle=root.angle+turn;
      let x=root.tip.x+Math.cos(angle)*ds,z=root.tip.z+Math.sin(angle)*ds;
      if(!this.clearStep(root,x,z)){root.blocked++;if(root.blocked>45)root.active=false;continue;}
      root.blocked=0;root.angle=angle;root.tip.x=x;root.tip.z=z;root.length+=ds;
      const last=root.points.at(-1);
      if(root.length-last.s>=.10||root.length>=root.maxLength-1e-6){root.points.push({x,z,s:root.length,born:this.time});this.nodeCount++;}
      if(root.order<3&&root.branchCount<[6,4,2][root.order]&&root.length>root.nextBranch+.55) {
        const site=root.points.reduce((a,b)=>Math.abs(b.s-root.nextBranch)<Math.abs(a.s-root.nextBranch)?b:a,root.points[0]);
        const i=root.points.indexOf(site),next=root.points[Math.min(i+1,root.points.length-1)],prev=root.points[Math.max(0,i-1)];
        const heading=Math.atan2(next.z-prev.z,next.x-prev.x);
        this.pending.push({rootId:root.id,site,heading,due:this.time+2.5+this.random()*3.5,sign:root.branchSign});
        root.branchSign*=-1;root.branchCount++;root.nextBranch+=(.9+this.random()*.85)/clamp(this.branching,.3,2);
      }
    }
    for(let i=this.pending.length-1;i>=0;i--) {
      const b=this.pending[i];if(this.time<b.due)continue;
      const parent=this.roots[b.rootId];
      const child=this.createRoot({x:b.site.x,z:b.site.z,angle:b.heading+b.sign*.08,order:parent.order+1,parent:parent.id,parentS:b.site.s});
      if(child){child.branchSign=b.sign;child.preferred=b.heading+b.sign*(.7+this.random()*.35);}
      this.pending.splice(i,1);
    }
    this.version++;
  }
  path(root) {
    if(root.pathVersion===this.version)return root.pathCache;
    const points=root.points;
    root.pathCache=root.length-points.at(-1).s>1e-6?[...points,{x:root.tip.x,z:root.tip.z,s:root.length,born:this.time}]:points;
    root.pathVersion=this.version;return root.pathCache;
  }
  radiusAt(root,s) {
    const age=Math.max(0,this.time-root.born-s/root.speed),maturation=1-Math.exp(-age/(root.order===0?24:14));
    const axial=Math.pow(Math.max(.06,1-s/(root.maxLength*1.1)),.65);
    const behind=Math.max(0,root.length-s),tip=1-Math.exp(-behind/(root.order===0?.23:.13));
    let radius=root.baseRadius*(.09+.91*maturation)*axial*tip;
    const p=this.pointAt(root,s);
    for(const stone of this.stones)radius=Math.min(radius,Math.max(.001,stoneDistance(p.x,p.z,stone)-.012));
    return Math.max(0,radius);
  }
  pointAt(root,s) {
    const path=this.path(root);if(path.length===1)return path[0];
    let lo=0,hi=path.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].s<s)lo=mid;else hi=mid;}
    const a=path[lo],b=path[hi],t=clamp((s-a.s)/(b.s-a.s||1),0,1);
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,s};
  }
  elevationAt(root,s) {
    if(!root.arch)return 0;
    const u=clamp((s-root.arch.start)/root.arch.span,0,1);
    const a=root.arch;
    // Different ascent/descent lengths, rounded crests and correlated vertical
    // undulations: deposited wood does not oscillate with animation time.
    const rise=u<a.peak;
    const t=rise?u/a.peak:(1-u)/(1-a.peak);
    const envelope=Math.pow(Math.max(0,Math.sin(Math.PI*.5*t)),rise?a.risePower:a.fallPower);
    const ripple=1+a.ripple*Math.sin(u*Math.PI*2*a.frequency+a.phase)*Math.sin(Math.PI*u);
    const height=a.height*envelope*ripple;
    // Default arches retain a broad car-sized opening, not just a tall needle
    // peak. Deliberately low arch-height settings remain deliberately low.
    const crestDistance=Math.abs(s-(a.start+a.span*a.peak));
    const headroom=Math.min(2.4,a.height*.79)*(1-smoothstep(.98,1.4,crestDistance));
    return Math.max(0,height,headroom);
  }
  centerHeight(root,s,radius=this.radiusAt(root,s)) {
    const p=this.pointAt(root,s),surface=groundHeight(p.x,p.z)+radius+.004;
    let y=surface+this.elevationAt(root,s);
    if(root.parent!==null){
      if(root.attachmentVersion!==this.version){root.attachmentHeight=this.centerHeight(this.roots[root.parent],root.parentS);root.attachmentVersion=this.version;}
      const py=root.attachmentHeight,blendLength=Math.max(.45,(py-groundHeight(p.x,p.z))*1.65);
      if(s<blendLength){const t=smoothstep(0,blendLength,s);y=Math.max(y,py*(1-t)+surface*t);}
    }
    return y;
  }
}
