import { randomGenerator } from './growth.js';
import { groundHeight, clamp, smoothstep, stoneDistance, stoneNormal, DEFAULT_STONES } from './surface-growth.js';

const angleDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const hermite=(a,b,ma,mb,t)=>{const t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a+(t3-2*t2+t)*ma+(-2*t3+3*t2)*b+(t3-t2)*mb;};

/** Deposited 3D tip trajectories. There is deliberately no arch span, peak,
 * waveform, elevation envelope, clearance clamp or post-growth reshaping. */
export class SpatialRoots {
  constructor({seed=2841,archHeight=3.2,maxNodes=6500,maxRoots=96,stones=DEFAULT_STONES}={}) {
    this.seed=seed;this.archHeight=archHeight;this.maxNodes=maxNodes;this.maxRoots=maxRoots;
    this.spatial=true;this.time=0;this.version=0;this.accumulator=0;this.nodeCount=0;this.roots=[];
    this.stones=stones;this.resources=[];
  }
  addResource(x,z,strength=1){if(this.resources.length<1600)this.resources.push({x,z,strength});}
  createRoot({x,z,y=groundHeight(x,z),angle,order=0,parent=null,parentS=0,vigor=1,explorer=false}) {
    if(this.nodeCount>=this.maxNodes||this.roots.length>=this.maxRoots)return null;
    const random=randomGenerator(this.seed+this.roots.length*1307+11731),lift=this.archHeight>0;
    const pitch=order?-.35+random()*.25:lift?(explorer?.50+random()*.32:.95+random()*.20):0;
    const root={id:this.roots.length,parent,parentS,order,born:this.time,random,angle,preferred:angle,pitch,
      pitchRate:0,yawRate:0,pitchDrive:0,yawDrive:0,load:1,stiffness:.26+random()*.38,
      gravity:order?.22+random()*.12:.11+random()*.045,ceiling:this.archHeight*(.82+random()*.43),
      speed:(order?.13+random()*.06:.31+random()*.10),baseRadius:(order?.035+random()*.02:.16+random()*.055)*vigor,
      maxLength:order?2.2+random()*1.5:lift?18+random()*3:2.4+random()*1.6,
      length:0,unsupported:0,groundTail:0,landed:!lift&&order===0,active:true,branched:false,
      nextInternode:.35+random()*.55,internodes:0,rugosity:.035+random()*.035,phase:random()*Math.PI*2,
      points:[{x,y,z,s:0,born:this.time}],tip:{x,y,z}};
    this.roots.push(root);this.nodeCount++;return root;
  }
  update(dt) {
    this.accumulator+=clamp(dt,0,.15);const fixed=1/30;
    if(this.roots.every(r=>!r.active)){
      const steps=Math.floor((this.accumulator+1e-10)/fixed);this.accumulator-=steps*fixed;this.time+=steps*fixed;this.version+=steps;return;
    }
    while(this.accumulator+1e-10>=fixed){this.accumulator-=fixed;this.step(fixed);}
  }
  step(dt) {
    this.time+=dt;const count=this.roots.length;
    for(let i=0;i<count;i++){
      const r=this.roots[i];if(!r.active)continue;
      if(this.nodeCount>=this.maxNodes||r.length>=r.maxLength||r.groundTail>1.0+r.stiffness*1.6){r.active=false;continue;}
      const ds=Math.min(r.speed*dt,r.maxLength-r.length),height=r.tip.y-groundHeight(r.tip.x,r.tip.z);
      if(r.length>=r.nextInternode){
        r.yawDrive=(r.random()-.5)*1.15;r.pitchDrive=(r.random()-.5)*.42;r.load=.65+r.random()*.85;
        r.nextInternode+=.48+r.random()*1.05;r.internodes++;
      }
      // Persistent heading plus local resources/contact; no repeated noise wave.
      let turn=angleDifference(r.preferred,r.angle)*.16+r.yawDrive;
      for(const resource of this.resources){
        const dx=resource.x-r.tip.x,dz=resource.z-r.tip.z,d=Math.hypot(dx,dz);
        if(d>.4&&d<2.5)turn+=clamp(angleDifference(Math.atan2(dz,dx),r.angle),-.5,.5)*resource.strength*.003;
      }
      for(const stone of this.stones){
        if(height>stone.height+.22)continue;
        const distance=stoneDistance(r.tip.x,r.tip.z,stone);if(distance>1)continue;
        const normal=stoneNormal(r.tip.x,r.tip.z,stone),outward=Math.atan2(normal.z,normal.x);
        turn+=clamp(angleDifference(outward,r.angle),-1,1)*(1-smoothstep(.1,1,distance))*1.7;
      }
      const response=1-Math.exp(-ds/(r.stiffness*.48));
      r.yawRate+=(clamp(turn,-.75,.75)-r.yawRate)*response;r.angle+=r.yawRate*ds;
      if(!r.landed){
        r.unsupported+=ds;
        // Gravity/load and irregular local growth drive alter FUTURE pitch.
        // A soft growth-height limit is a tropism setting, not a target curve.
        const heightLoad=.34*smoothstep(Math.max(.5,r.ceiling-.6),r.ceiling+.8,height);
        const gravity=r.gravity*r.load*(1+r.unsupported*.035)+heightLoad;
        const pitchForce=r.pitchDrive-gravity;
        r.pitchRate+=(clamp(pitchForce,-.65,.38)-r.pitchRate)*response;
        r.pitch=clamp(r.pitch+r.pitchRate*ds,-1.10,1.20);
      } else r.pitch=0;
      const horizontal=ds*Math.cos(r.pitch);
      let x=r.tip.x+Math.cos(r.angle)*horizontal,z=r.tip.z+Math.sin(r.angle)*horizontal;
      let y=r.tip.y+Math.sin(r.pitch)*ds;
      const floor=groundHeight(x,z);
      if(y<=floor+.003&&r.pitch<=0){y=floor;r.landed=true;r.pitch=0;}
      if(r.landed){y=floor;r.groundTail+=ds;}
      // A grounded tip deflects at a stone instead of burying into it.
      if(y-floor<.15&&this.stones.some(s=>stoneDistance(x,z,s)<.13)){
        r.angle+=ds*.7;continue;
      }
      r.tip={x,y,z};r.length+=ds;
      if(r.length-r.points.at(-1).s>=.12||r.length>=r.maxLength-1e-8){r.points.push({x,y,z,s:r.length,born:this.time});this.nodeCount++;}
      // A few delayed, thin descending laterals read as roots, not crown twigs.
      if(!r.order&&!r.branched&&r.length>3.6&&this.time-r.born>9){
        r.branched=true;
        if(r.random()<.65){
          const site=r.points[Math.max(1,Math.floor(r.points.length*(.38+r.random()*.25)))];
          this.createRoot({...site,angle:r.angle+(r.random()<.5?-1:1)*(.45+r.random()*.6),order:1,parent:r.id,parentS:site.s,vigor:1});
        }
      }
    }
    this.version++;
  }
  path(root){
    if(root.pathVersion===this.version)return root.pathCache;
    root.pathCache=root.length-root.points.at(-1).s>1e-7?[...root.points,{...root.tip,s:root.length,born:this.time}]:root.points;
    root.pathVersion=this.version;return root.pathCache;
  }
  pointAt(root,s){
    const path=this.path(root);if(path.length<2)return path[0];s=clamp(s,0,root.length);
    let lo=0,hi=path.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].s<s)lo=mid;else hi=mid;}
    const a=path[lo],b=path[hi],before=path[Math.max(0,lo-1)],after=path[Math.min(path.length-1,hi+1)],width=b.s-a.s,t=(s-a.s)/(width||1),point={s};
    for(const axis of ['x','y','z']){
      const m0=(b[axis]-before[axis])/(b.s-before.s||1)*width,m1=(after[axis]-a[axis])/(after.s-a.s||1)*width;
      point[axis]=hermite(a[axis],b[axis],m0,m1,t);
    }
    point.y=Math.max(groundHeight(point.x,point.z),point.y);return point;
  }
  radiusAt(root,s){
    const age=Math.max(0,this.time-root.born-s/root.speed),mature=1-Math.exp(-age/(root.order?15:25));
    const axial=Math.pow(Math.max(.08,1-s/(root.maxLength*1.12)),.6),tip=1-Math.exp(-Math.max(0,root.length-s)/.22);
    let radius=root.baseRadius*(.12+.88*mature)*axial*tip;
    const p=this.pointAt(root,s);
    for(const stone of this.stones)if(p.y-groundHeight(p.x,p.z)<stone.height+.05)radius=Math.min(radius,Math.max(.001,stoneDistance(p.x,p.z,stone)-.012));
    return Math.max(0,radius);
  }
  centerHeight(root,s,radius=this.radiusAt(root,s)){return this.pointAt(root,s).y+radius+.004;}
  elevationAt(root,s){const p=this.pointAt(root,s);return p.y-groundHeight(p.x,p.z);}
}
