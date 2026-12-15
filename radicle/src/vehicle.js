import { groundHeight, roadCenter, DEFAULT_STONES, clamp } from './surface-growth.js';
import { ROAD_TREES } from './road-trees.js';

/** Spatially indexed wood spheres; an oriented chassis tests clearance against them.
 * This is an inspection proxy, not a rigid-body tyre or wood-fracture simulation. */
export class ClearanceField {
  constructor(){this.cells=new Map();}
  add(p){const k=`${Math.floor(p.x/2)},${Math.floor(p.z/2)}`;if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push(p);}
  rebuild(roots,branches,extras={}) {
    this.cells.clear();
    for(const model of [roots,...(extras.roots||[])])for(const root of model.roots)for(const p of model.path(root)) {
      const radius=model.radiusAt(root,p.s);if(radius<.012)continue;
      this.add({x:p.x,y:model.centerHeight(root,p.s,radius),z:p.z,radius,kind:'Root'});
    }
    for(const model of [branches,...(extras.branches||[])])for(const b of model.branches)for(const p of model.path(b)) {
      const radius=model.radiusAt(b,p.s);if(radius<.008)continue;
      this.add({...p,radius,kind:b.isTrunk?'Sapling':'Branch'});
    }
    for(const s of DEFAULT_STONES)this.add({x:s.x,z:s.z,y:groundHeight(s.x,s.z)+s.height*.36,radius:Math.max(s.rx,s.rz),height:s.height,kind:'Rock'});
    for(const s of ROAD_TREES)this.add({x:s.x,z:s.z,y:1.5,radius:.72,height:6,kind:'Trunk'});
  }
  nearby(x,z) {
    const found=[];
    for(let i=Math.floor((x-2.5)/2);i<=Math.floor((x+2.5)/2);i++)for(let j=Math.floor((z-2.5)/2);j<=Math.floor((z+2.5)/2);j++){
      const cell=this.cells.get(`${i},${j}`);if(cell)found.push(...cell);
    }
    return found;
  }
  contact(x,z,heading) {
    const c=Math.cos(heading),s=Math.sin(heading),ground=groundHeight(x,z),centerY=ground+.98;
    let depth=0,kind=null;
    for(const p of this.nearby(x,z)) {
      const dx=p.x-x,dz=p.z-z,lx=dx*c+dz*s,lz=dx*s-dz*c;
      const ex=Math.max(0,Math.abs(lx)-.74),ez=Math.max(0,Math.abs(lz)-1.43);
      let penetration;
      if(p.kind==='Trunk'||p.kind==='Rock') {
        if(p.kind==='Rock'&&p.y+p.height*.65<ground+.27)continue;
        penetration=p.radius-Math.hypot(ex,ez);
      } else {
        const ey=Math.max(0,Math.abs(p.y-centerY)-.69);
        penetration=p.radius-Math.hypot(ex,ey,ez);
      }
      if(penetration>depth){depth=penetration;kind=p.kind;}
    }
    return {depth,kind};
  }
  wheelHeight(x,z) {
    let y=groundHeight(x,z);
    for(const p of this.nearby(x,z)) {
      if(p.kind!=='Root'||p.y-p.radius>groundHeight(x,z)+.24)continue;
      const d=Math.hypot(p.x-x,p.z-z),r=p.radius+.07;
      if(d<r)y=Math.max(y,p.y+Math.sqrt(Math.max(0,p.radius*p.radius-Math.max(0,d-.07)**2)));
    }
    return y;
  }
}

export class TestVehicle {
  constructor(){this.reset();}
  reset(){this.x=roadCenter(5)+1.2;this.z=5;this.heading=0;this.speed=0;this.steer=0;this.distance=0;this.contact=null;this.y=groundHeight(this.x,this.z);this.pitch=0;this.roll=0;}
  update(dt,input,field) {
    let left=Math.min(.1,Math.max(0,dt));while(left>1e-8){const step=Math.min(1/60,left);this.step(step,input,field);left-=step;}
  }
  step(dt,input,field) {
    const throttle=clamp(input.throttle||0,-1,1),steering=clamp(input.steering||0,-1,1);
    this.steer+=(steering*.48-this.steer)*Math.min(1,dt*9);
    const drag=input.brake?10:1.1;
    this.speed+=throttle*3.8*dt;
    this.speed*=Math.exp(-drag*dt);this.speed=clamp(this.speed,-2.2,5.5);
    if(Math.abs(this.speed)<.008)this.speed=0;
    const heading=this.heading+Math.tan(this.steer)*this.speed/2.1*dt;
    const nx=this.x+Math.sin(heading)*this.speed*dt,nz=this.z-Math.cos(heading)*this.speed*dt;
    const contact=field.contact(nx,nz,heading),before=field.contact(this.x,this.z,this.heading);
    const boundary=Math.abs(nx)>20||nz< -70||nz>28;
    if(boundary||(contact.depth>.004&&contact.depth>=before.depth-1e-5)) {
      this.contact=boundary?'Boundary':contact.kind;this.speed=0;
    } else {
      this.x=nx;this.z=nz;this.heading=heading;this.distance+=this.speed*dt;this.contact=contact.depth>.004?contact.kind:null;
    }
    const c=Math.cos(this.heading),s=Math.sin(this.heading),heights=[];
    for(const forward of [1,-1])for(const right of [-1,1])heights.push(field.wheelHeight(this.x+right*.63*c+forward*1.02*s,this.z+right*.63*s-forward*1.02*c));
    const base=heights.reduce((a,b)=>a+b,0)/4;
    this.y+=(base-this.y)*Math.min(1,dt*10);
    const pitch=clamp(Math.atan2((heights[0]+heights[1]-heights[2]-heights[3])*.5,2.04),-.22,.22);
    const roll=clamp(Math.atan2((heights[1]+heights[3]-heights[0]-heights[2])*.5,1.26),-.22,.22);
    this.pitch+=(pitch-this.pitch)*Math.min(1,dt*8);this.roll+=(roll-this.roll)*Math.min(1,dt*8);
  }
}
