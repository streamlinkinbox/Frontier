/** Inspection presets for the existing shared growth simulation. Switching a
 * study never resets the seed, hides colliders, or advances model time. */
export const STUDIES=Object.freeze({
  roots:{title:'Surface roots',caption:'Persistent growth · stone avoidance · branching',eye:[8.4,5.6,9.0],target:[0,.35,-.7]},
  oaks:{title:'Oak structure',caption:'Leafless forks · gravity sag · road-sweeping limbs',eye:[3.2,6.4,8.2],target:[-5.2,3.0,-1.5]},
  clearance:{title:'Road clearance',caption:'Inspect headroom, then enter vehicle drive mode',eye:[2.4,4.2,12.0],target:[0,.9,2.5]},
});
export function resolveStudy(hash=''){
  const key=String(hash).replace(/^#/,'');return Object.hasOwn(STUDIES,key)?key:'roots';
}
export function studyView(name,vehicle,aspect=1.5){
  const key=resolveStudy(name),study=STUDIES[key];
  if(key==='clearance'&&vehicle){
    const x=vehicle.x,y=vehicle.y,z=vehicle.z,s=Math.sin(vehicle.heading),c=Math.cos(vehicle.heading),side=aspect<1?1.4:2.4;
    return {eye:[x+side*c-7*s,y+4.2,z+side*s+7*c],target:[x+2.5*s,y+.9,z-2.5*c]};
  }
  return {eye:[...study.eye],target:[...study.target]};
}
