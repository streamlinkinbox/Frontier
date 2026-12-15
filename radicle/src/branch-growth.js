import { randomGenerator } from './growth.js';
import { groundHeight, clamp, smoothstep } from './surface-growth.js';
import { ROAD_TREES, trunkPosition } from './road-trees.js';

/** Oak-inspired spreading scaffolds with crooked internodes, successive forks,
 * tip recovery and a bounded gravity/load deflection. This is not beam FEA. */
export class BranchGrowth {
  constructor({seed=2841,trees=ROAD_TREES,maxBranches=360}={}) {
    this.seed=seed;this.random=randomGenerator(seed+741);this.time=0;this.accumulator=0;this.branches=[];this.version=0;
    this.gravity=1;this.crinkle=1;this.maxBranches=maxBranches;this.trees=trees;
    for(const tree of trees)for(const [tier,offset] of [-.70,.35,.90,-.16,Math.PI-.55,Math.PI+.65].entries()) {
      const h=(1.9+tier*.57)*tree.scale,p=trunkPosition(tree,h);
      const variant=randomGenerator(seed+tree.id*719+4011+tier*53);
      const sweeping=tier===(tree.id%2?3:1),descending=!sweeping&&tier===0&&variant()<.72;
      const habit=sweeping?'road-sweeper':descending?'descending':'spreading';
      const pitch=.22+this.random()*.28,maxLength=(7.5+this.random()*2.4)*tree.scale,baseRadius=(.30+this.random()*.10)*tree.scale;
      this.create({x:p.x,y:groundHeight(tree.x,tree.z)+h,z:p.z,
        angle:tree.heading+(sweeping?(variant()-.5)*.32:offset),pitch:habit==='spreading'?pitch:-(.10+variant()*.19),
        order:0,parent:null,parentS:0,treeId:tree.id,maxLength,baseRadius,habit});
    }
  }
  create({x,y,z,angle,pitch,order,parent,parentS,treeId,maxLength,baseRadius,habit='spreading',isTrunk=false}) {
    if(this.branches.length>=this.maxBranches)return null;
    const r=this.random;
    const b={id:this.branches.length,parent,parentS,treeId,habit,isTrunk,order,angle,preferred:angle,pitch,basePitch:pitch,
      phase:r()*Math.PI*2,born:this.time,length:0,speed:[.25+r()*.07,.19+r()*.05,.13+r()*.035,.09][order],
      maxLength,baseRadius,points:[{x,y,z,s:0,born:this.time}],tip:{x,y,z},
      nextBranch:1.05+r()*.55,count:0,nextBend:.55+r()*.6,yawBias:0,pitchBias:0};
    this.branches.push(b);return b;
  }
  update(dt) {
    this.accumulator+=clamp(dt,0,.15);
    const steps=Math.floor((this.accumulator+1e-10)*30);
    if(steps&&this.branches.every(b=>b.length>=b.maxLength&&b.count>=this.forkLimit(b))){this.accumulator-=steps/30;this.time+=steps/30;this.version+=steps;return;}
    while(this.accumulator+1e-10>=1/30){this.accumulator-=1/30;this.step(1/30);}
  }
  warmup(seconds){for(let i=0;i<Math.round(seconds*30);i++)this.step(1/30);}
  forkLimit(b){return b.order===0?3:b.order===1?2:b.order===2?1:0;}
  step(dt) {
    this.time+=dt;
    for(const b of this.branches.slice()) {
      if(b.length<b.maxLength){
        const ds=Math.min(b.speed*dt,b.maxLength-b.length);
        if(b.length>b.nextBend){b.yawBias=(this.random()-.5)*1.45;b.pitchBias=(this.random()-.5)*.85;b.nextBend+=.65+this.random()*.9;}
        const desired=b.preferred+(b.isTrunk?.28:1)*(b.habit==='road-sweeper'?.72:1)*this.crinkle*(Math.sin(b.length*.87+b.phase)*.42+Math.sin(b.length*2.3+b.phase*1.7)*.18+b.yawBias*.6);
        const diff=Math.atan2(Math.sin(desired-b.angle),Math.cos(desired-b.angle));b.angle+=clamp(diff,-ds*1.1,ds*1.1);
        const down=b.habit==='spreading'?0:(b.habit==='road-sweeper'?.21:.15)*smoothstep(.6,3.5,b.length);
        const recovery=b.habit==='spreading'?smoothstep(.6,1,b.length/b.maxLength)*.16:0;
        const pitchTarget=b.isTrunk?clamp(b.basePitch+Math.sin(b.length*1.5+b.phase)*.055*this.crinkle,1.32,1.54):clamp(b.basePitch-down+this.crinkle*(Math.sin(b.length*1.7+b.phase)*.29+b.pitchBias*.7)+recovery,-.73,1.13);
        b.pitch+=clamp(pitchTarget-b.pitch,-ds*.95,ds*.95);
        const horizontal=ds*Math.cos(b.pitch);b.tip={x:b.tip.x+Math.cos(b.angle)*horizontal,y:b.tip.y+Math.sin(b.pitch)*ds,z:b.tip.z+Math.sin(b.angle)*horizontal};b.length+=ds;
        if(b.length-b.points.at(-1).s>=.15||b.length>=b.maxLength-1e-8)b.points.push({...b.tip,s:b.length,born:this.time});
      }
      if(b.count<this.forkLimit(b)&&b.length>b.nextBranch+.65&&this.branches.length<this.maxBranches){
        const site=b.points.reduce((a,p)=>Math.abs(p.s-b.nextBranch)<Math.abs(a.s-b.nextBranch)?p:a,b.points[0]);
        if(this.time-site.born>2.5){
          const i=b.points.indexOf(site),prev=b.points[Math.max(0,i-1)],next=b.points[Math.min(b.points.length-1,i+1)];
          const heading=Math.atan2(next.z-prev.z,next.x-prev.x),pitch=Math.atan2(next.y-prev.y,Math.hypot(next.x-prev.x,next.z-prev.z));
          const sign=b.count%2?-1:1;
          this.create({...site,angle:(b.isTrunk?b.preferred+b.count*2.399:heading)+sign*(.50+this.random()*.50),pitch:b.isTrunk?.30+this.random()*.35:clamp(pitch+(b.count%2?.34:-.23),-.28,.95),
            order:b.order+1,parent:b.id,parentS:site.s,treeId:b.treeId,habit:!b.isTrunk&&b.habit!=='spreading'&&b.count%2===0?'descending':'spreading',maxLength:b.maxLength*(.40+this.random()*.16),baseRadius:b.baseRadius*(.48+this.random()*.13)});
          b.count++;b.nextBranch+=(b.isTrunk?.85:b.order===0?1.65:.85)+this.random()*.6;
        }
      }
    }
    this.version++;
  }
  // Cantilever-like sag increases with distance and deposited wood load. Children
  // inherit their parent's displacement so forks never detach as gravity changes.
  restPointAt(b,s) {
    const points=b.points;
    if(s>=points.at(-1).s){const last=points.at(-1),t=clamp((s-last.s)/(b.length-last.s||1),0,1);return {x:last.x+(b.tip.x-last.x)*t,y:last.y+(b.tip.y-last.y)*t,z:last.z+(b.tip.z-last.z)*t};}
    let lo=0,hi=points.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].s<s)lo=mid;else hi=mid;}
    const a=points[lo],c=points[hi],t=clamp((s-a.s)/(c.s-a.s||1),0,1);
    return {x:a.x+(c.x-a.x)*t,y:a.y+(c.y-a.y)*t,z:a.z+(c.z-a.z)*t};
  }
  deflectionAt(b,s) {
    const parent=b.parent===null?0:this.deflectionAt(this.branches[b.parent],b.parentS);
    const maturity=.25+.75*smoothstep(2,65,this.time-b.born);
    const load=s*s/(12+b.baseRadius*70)*maturity;
    const sag=parent-this.gravity*(b.isTrunk?Math.min(.12,load*.06):Math.min(2.8,load*(b.habit==='spreading'?1:1.15)));
    const rest=this.restPointAt(b,s),floor=groundHeight(rest.x,rest.z)+(b.isTrunk?-.015:this.radiusAt(b,s)+.065);
    // Ground reaction is inherited by child forks too, so road-reaching limbs
    // can settle on the surface without burying wood or disconnecting forks.
    return Math.max(sag,floor-rest.y);
  }
  path(b){
    if(b.pathVersion===this.version&&b.pathGravity===this.gravity)return b.pathCache;
    const points=b.length-b.points.at(-1).s>1e-7?[...b.points,{...b.tip,s:b.length,born:this.time}]:b.points;
    b.pathCache=points.map(p=>({...p,y:p.y+this.deflectionAt(b,p.s)}));
    b.pathVersion=this.version;b.pathGravity=this.gravity;return b.pathCache;
  }
  radiusAt(b,s) {
    const age=Math.max(0,this.time-b.born-s/b.speed);
    let radius=b.baseRadius*(.20+.80*(1-Math.exp(-age/22)))*Math.pow(Math.max(.08,1-s/(b.maxLength*1.10)),.65)*(1-Math.exp(-Math.max(0,b.length-s)/.20));
    if(b.parent!==null&&s<.5)radius=Math.min(radius,this.radiusAt(this.branches[b.parent],b.parentS)*(.92+smoothstep(0,.5,s)));
    return radius;
  }
}

// Preserve every fixed substep even at 128×; never clamp away requested model time.
export function advanceGrowth(roots,branches,seconds,branchRate=1,sprouts=null) {
  let remaining=Math.max(0,seconds);
  while(remaining>1e-8){
    const dt=Math.min(.1,remaining);roots.update(dt);sprouts?.update(dt,branchRate);
    let branchSeconds=dt*branchRate;
    while(branchSeconds>1e-8){const step=Math.min(.1,branchSeconds);branches.update(step);branchSeconds-=step;}
    remaining-=dt;
  }
}
