import { randomGenerator } from './growth.js';
import { SpatialRoots } from './spatial-roots.js';
import { roadCenter, DEFAULT_STONES, stoneDistance } from './surface-growth.js';

/** Seeded, spaced root-emergence sites on the carriageway, not the verges.
 * The starting vehicle area and stone footprints are excluded. */
export function makePathSites(seed=2841,count=14) {
  const random=randomGenerator(seed+67139),sites=[];
  for(let i=0;i<count;i++){
    for(let attempt=0;attempt<80;attempt++){
      const z=-2.5-i*4.1+(random()-.5)*2.2,x=roadCenter(z)+(random()-.5)*6.3;
      if(Math.hypot(x-1.37,z-5)<5.5||DEFAULT_STONES.some(s=>stoneDistance(x,z,s)<.75)||sites.some(s=>Math.hypot(x-s.x,z-s.z)<3))continue;
      sites.push({id:i,x,z,kind:'roots',due:7+i*3.8+random()*3.5,phase:random()*Math.PI*2,vigor:.8+random()*.4});break;
    }
  }
  return sites;
}

/** Arching root clusters emerge in the road. No trunk, sapling or crown
 * is created here; the independent roadside oak growth remains untouched. */
export class PathSprouts {
  constructor({seed=2841,archHeight=3.2}={}) {
    this.seed=seed;this.archHeight=archHeight;this.time=0;this.sites=makePathSites(seed);this.sprouted=[];this.next=0;
    this.roots=new SpatialRoots({seed:seed+1907,archHeight});
    this.random=randomGenerator(seed+19773);
  }
  germinate(site){
    const random=this.random,count=random()<.32?2:1;
    for(let i=0;i<count;i++){
      const angle=site.phase+(i?(random()<.5?-1:1)*(.6+random()*.8):0)+(random()-.5)*.3;
      this.roots.createRoot({x:site.x+Math.cos(angle)*.025,z:site.z+Math.sin(angle)*.025,
        angle,vigor:site.vigor,explorer:i>0&&random()<.55});
    }
    for(let i=0;i<45;i++){
      const angle=random()*Math.PI*2,r=.4+random()*2.4;this.roots.addResource(site.x+Math.cos(angle)*r,site.z+Math.sin(angle)*r,1.4);
    }
    this.sprouted.push(site);
  }
  update(dt){
    this.time+=dt;
    while(this.next<this.sites.length&&this.sites[this.next].due<=this.time+1e-8)this.germinate(this.sites[this.next++]);
    this.roots.update(dt);
  }
}
