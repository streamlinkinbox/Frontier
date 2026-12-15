import * as THREE from 'three';

export function createVehicleView(scene) {
  const group=new THREE.Group();group.name='clearance-test-vehicle';scene.add(group);
  const paint=new THREE.MeshStandardMaterial({color:'#a07b4c',roughness:.55,metalness:.35});
  const dark=new THREE.MeshStandardMaterial({color:'#222923',roughness:.78,metalness:.22});
  const rubber=new THREE.MeshStandardMaterial({color:'#181b18',roughness:.94});
  const glass=new THREE.MeshStandardMaterial({color:'#344944',roughness:.2,metalness:.42});
  const metal=new THREE.MeshStandardMaterial({color:'#757c77',roughness:.4,metalness:.75});
  const lamp=new THREE.MeshStandardMaterial({color:'#f3e6bc',emissive:'#c0ac78',emissiveIntensity:.25,roughness:.25});
  const tail=new THREE.MeshStandardMaterial({color:'#792e22',roughness:.4});
  function box(w,h,d,x,y,z,mat=paint,parent=group) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  box(1.33,.2,2.65,0,.38,0,dark);box(1.38,.39,2.68,0,.68,0);
  box(1.31,.23,.92,0,.91,-.8); // bonnet
  box(1.25,.61,1.5,0,1.14,.32,glass);
  box(1.35,.10,1.62,0,1.48,.32);
  for(const side of [-1,1]) {
    box(.065,.63,.08,side*.635,1.14,-.4);box(.065,.63,.08,side*.635,1.14,.35);box(.065,.63,.08,side*.635,1.14,1.04);
    box(.06,.2,1.55,side*.67,.91,.3);
    box(.05,.035,.19,side*.711,.94,.6,dark);box(.18,.14,.23,side*.76,1.12,-.4,dark);
    box(.09,.13,2.03,side*.75,.42,.0,dark);
    for(const z of [-.96,.95])box(.17,.16,.85,side*.72,.70,z,dark);
    box(.045,.06,1.3,side*.47,1.58,.35,dark);
  }
  box(1.51,.17,.16,0,.47,-1.43,dark);box(1.5,.17,.14,0,.47,1.43,dark);
  box(.65,.21,.03,0,.76,-1.354,dark);
  for(const side of [-1,1]){box(.27,.16,.035,side*.5,.81,-1.36,lamp);box(.18,.22,.035,side*.55,.84,1.36,tail);}
  for(let i=0;i<5;i++)box(.018,.17,.04,(i-2)*.1,.76,-1.375,metal);
  const wheels=[];
  for(const z of [-.96,.95])for(const side of [-1,1]) {
    const pivot=new THREE.Group();pivot.position.set(side*.75,.33,z);group.add(pivot);
    const spin=new THREE.Group();pivot.add(spin);
    const tyre=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.23,20),rubber);tyre.rotation.z=Math.PI/2;tyre.castShadow=true;spin.add(tyre);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.245,12),metal);hub.rotation.z=Math.PI/2;spin.add(hub);
    const treads=new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.035,.09),dark,16),dummy=new THREE.Object3D();
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2;dummy.position.set(0,Math.cos(a)*.337,Math.sin(a)*.337);dummy.rotation.x=a;dummy.updateMatrix();treads.setMatrixAt(i,dummy.matrix);}spin.add(treads);
    wheels.push({pivot,spin,front:z<0});
  }
  return {group,update(vehicle){group.position.set(vehicle.x,vehicle.y,vehicle.z);group.rotation.set(vehicle.pitch,-vehicle.heading,-vehicle.roll,'YXZ');for(const w of wheels){w.pivot.rotation.y=w.front?-vehicle.steer:0;w.spin.rotation.x=-vehicle.distance/.34;}}};
}
