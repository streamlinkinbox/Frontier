// Shared deterministic roadside planting: visible trunks, growing crowns and
// vehicle colliders all use these exact positions. Keep the carriageway open.
export const ROAD_TREES=[
  {id:0,x:-6.1,z:-.6,heading:0,scale:1.06,lean:.22},
  {id:1,x:6.3,z:-6.5,heading:Math.PI,scale:1.0,lean:-.18},
  {id:2,x:-6.4,z:-18.5,heading:.10,scale:.95,lean:.28},
  {id:3,x:6.15,z:-23,heading:Math.PI-.13,scale:1.1,lean:-.3},
  {id:4,x:-6.2,z:-34,heading:.12,scale:1.12,lean:.16},
  {id:5,x:6.5,z:-40,heading:Math.PI+.16,scale:.94,lean:-.2},
  {id:6,x:-6.35,z:-52,heading:-.1,scale:.98,lean:.31},
  {id:7,x:6.4,z:-59,heading:Math.PI,scale:1.08,lean:-.27},
];

export function trunkPosition(tree,height) {
  const t=height/(6*tree.scale);
  return {x:tree.x+tree.lean*t+Math.sin(t*7+tree.id)*.12*t,z:tree.z+Math.sin(t*5+tree.id*.8)*.19*t};
}
