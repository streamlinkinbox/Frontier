import * as THREE from 'three';
import { randomGenerator } from './growth.js';
import { ROAD_TREES, trunkPosition } from './road-trees.js';
import { groundHeight, roadCenter, DEFAULT_SOURCES, DEFAULT_STONES } from './surface-growth.js';

function barkTextures() {
  const width=256,height=512,data=new Uint8ClampedArray(width*height*4),heights=new Float32Array(width*height);
  const rand=randomGenerator(1991);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const u=x/width*Math.PI*2;
    const h=.5+Math.sin(u*17+Math.sin(y*.018)*.8)*.17+Math.sin(u*37+Math.sin(y*.042))*.08+(rand()-.5)*.09;
    heights[y*width+x]=h;
    const i=(y*width+x)*4,f=.75+h*.40;data.set([94*f,76*f,55*f,255],i);
  }
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').putImageData(new ImageData(data,width,height),0,0);
  const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const normals=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const dx=(heights[y*width+(x+1)%width]-heights[y*width+(x+width-1)%width])*2.6;
    const dy=(heights[((y+1)%height)*width+x]-heights[((y+height-1)%height)*width+x])*1.4;
    const n=new THREE.Vector3(-dx,-dy,1).normalize();normals.set([(n.x*.5+.5)*255,(n.y*.5+.5)*255,(n.z*.5+.5)*255,255],(y*width+x)*4);
  }
  const normalMap=new THREE.DataTexture(normals,width,height);normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;normalMap.needsUpdate=true;
  return {map,normalMap};
}
function noiseMaterial(color,scale=80) {
  const material=new THREE.MeshStandardMaterial({color,roughness:1});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSoil;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSoil=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSoil;').replace('#include <color_fragment>',`#include <color_fragment>
      float grit=fract(sin(dot(floor(vSoil.xz*${scale.toFixed(1)}),vec2(12.9898,78.233)))*43758.5453);
      float mottling=sin(vSoil.x*2.3+sin(vSoil.z*.5))*sin(vSoil.z*1.7)*.04;
      diffuseColor.rgb*=.85+grit*.23+mottling;`);
  };
  return material;
}
function groundGeometry(road=false) {
  const vertices=[],uv=[],indices=[],nx=road?30:120,nz=road?250:250;
  for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++) {
    const z=-95+iz/nz*135,x=road?roadCenter(z)+(ix/nx*2-1)*4.6:(ix/nx*2-1)*48;
    vertices.push(x,groundHeight(x,z)+(road?.002:0),z);uv.push(ix/nx,iz/nz);
  }
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++) {
    const a=iz*(nx+1)+ix,b=a+1,c=a+nx+1,d=c+1;indices.push(a,c,b,b,c,d);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
function woodTube(points,radii,material,segments=48,radial=10) {
  const curve=new THREE.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(segments,false),vertices=[],normals=[],uv=[],indices=[];
  for(let i=0;i<=segments;i++) {
    const t=i/segments,p=curve.getPoint(t),f=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(f)),radius=THREE.MathUtils.lerp(radii[j],radii[j+1],f-j);
    for(let k=0;k<=radial;k++) {
      const theta=k/radial*Math.PI*2,normal=frames.normals[i].clone().multiplyScalar(Math.cos(theta)).addScaledVector(frames.binormals[i],Math.sin(theta));
      const flare=1+(1-t)*Math.sin(theta*5+.7)*.065;
      vertices.push(p.x+normal.x*radius*flare,p.y+normal.y*radius*flare,p.z+normal.z*radius*flare);normals.push(normal.x,normal.y,normal.z);uv.push(k/radial,t*3);
      if(i<segments&&k<radial){const a=i*(radial+1)+k,b=a+radial+1;indices.push(a,a+1,b,b,a+1,b+1);}
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
export function createEnvironment(scene) {
  const group=new THREE.Group();group.name='bare-forest-road';scene.add(group);
  const soil=new THREE.Mesh(groundGeometry(),noiseMaterial('#565449',46));soil.receiveShadow=true;group.add(soil);
  const road=new THREE.Mesh(groundGeometry(true),noiseMaterial('#41463f',110));road.name='forest-road';road.receiveShadow=true;group.add(road);
  const bark=new THREE.MeshStandardMaterial({color:'#b8a98e',roughness:1,...barkTextures(),normalScale:new THREE.Vector2(.55,.3)});
  const rand=randomGenerator(1737);
  for(const tree of ROAD_TREES) {
    const y=groundHeight(tree.x,tree.z),scale=tree.scale;
    const heights=[-.06,.34,1.2,2.5,3.8,5.8].map(h=>h*scale);
    const points=heights.map(h=>{const p=trunkPosition(tree,h);return new THREE.Vector3(p.x,y+h,p.z);});
    group.add(woodTube(points,[.87,.70,.55,.46,.30,.055].map(r=>r*scale),bark,65,14));
    // Buttress flutes and irregular old growth at the base of each roadside oak.
    for(let j=0;j<5;j++) {
      const angle=j*1.256+tree.id*.71,reach=(1.1+rand()*.7)*scale;
      const end=new THREE.Vector3(tree.x+Math.cos(angle)*reach,0,tree.z+Math.sin(angle)*reach);end.y=groundHeight(end.x,end.z)+.025;
      const origin=new THREE.Vector3(tree.x+Math.cos(angle)*.26,y+.3,tree.z+Math.sin(angle)*.26);
      const mid=origin.clone().lerp(end,.55);mid.y=groundHeight(mid.x,mid.z)+.09;
      group.add(woodTube([origin,mid,end],[.27*scale,.13*scale,.005],bark,18,8));
    }
    for(let j=0;j<2;j++) {
      const h=(1.3+j*1.8)*scale,p=trunkPosition(tree,h),a=tree.id+j*2.4;
      const burl=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),bark);burl.position.set(p.x+Math.cos(a)*.38,y+h,p.z+Math.sin(a)*.38);burl.scale.set(.20,.31,.23);burl.castShadow=true;group.add(burl);
    }
  }
  // Far trees are instanced; the foreground trunks and roots use continuous skins.
  const cylinders=new THREE.CylinderGeometry(.75,1,1,6),segments=[];
  for(let z=-85;z< -10;z+=6)for(const sign of [-1,1])for(let row=0;row<2;row++) {
    const x=sign*(8.7+row*11+rand()*6),zz=z+rand()*4;
    if(ROAD_TREES.some(s=>Math.hypot(s.x-x,s.z-zz)<3))continue;
    const base=new THREE.Vector3(x,groundHeight(x,zz),zz),height=7+rand()*8,radius=.20+rand()*.28;
    let previous=base;
    for(let i=1;i<=5;i++){const p=base.clone().add(new THREE.Vector3(Math.sin(i*.5+x)*i*.07,height*i/5,Math.cos(i*.7+zz)*i*.05));segments.push([previous,p,radius*(1-i/6.5)]);previous=p;}
    for(let j=0;j<5;j++) {
      const origin=base.clone().add(new THREE.Vector3(0,height*(.27+j*.08),0)),angle=rand()*Math.PI*2,reach=3+rand()*3.4;
      let previous=origin;
      for(let i=1;i<=6;i++){
        const t=i/6,bend=angle+Math.sin(t*6+j)*.35,p=origin.clone().add(new THREE.Vector3(Math.cos(bend)*reach*t,Math.sin(t*2.6)*1.8+t*.5,Math.sin(bend)*reach*t));
        segments.push([previous,p,radius*.58*(1-t*.9)]);
        if(i===3||i===5){const fork=p.clone().add(new THREE.Vector3(Math.cos(bend+1.1)*1.5,.8,Math.sin(bend+1.1)*1.5)),tip=fork.clone().add(new THREE.Vector3(Math.cos(bend+.7),.55,Math.sin(bend+.7)));segments.push([p,fork,radius*.16],[fork,tip,radius*.055]);}
        previous=p;
      }
    }
  }

  const forest=new THREE.InstancedMesh(cylinders,bark,segments.length),dummy=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
  segments.forEach(([a,b,r],i)=>{const delta=b.clone().sub(a);dummy.position.copy(a).lerp(b,.5);dummy.quaternion.setFromUnitVectors(up,delta.clone().normalize());dummy.scale.set(r,delta.length(),r);dummy.updateMatrix();forest.setMatrixAt(i,dummy.matrix);});forest.castShadow=true;forest.receiveShadow=true;forest.computeBoundingSphere();group.add(forest);
  const stoneMaterial=new THREE.MeshStandardMaterial({color:'#737568',roughness:1,flatShading:true});
  for(const [i,stone] of DEFAULT_STONES.entries()) {
    const geometry=new THREE.IcosahedronGeometry(1,2),attribute=geometry.attributes.position,rng=randomGenerator(920+i);
    for(let j=0;j<attribute.count;j++){const f=.93+rng()*.07;attribute.setXYZ(j,attribute.getX(j)*f,attribute.getY(j)*f,attribute.getZ(j)*f);}geometry.computeVertexNormals();
    const rock=new THREE.Mesh(geometry,stoneMaterial);rock.position.set(stone.x,groundHeight(stone.x,stone.z)+stone.height*.36,stone.z);rock.scale.set(stone.rx,stone.height,stone.rz);rock.castShadow=true;rock.receiveShadow=true;group.add(rock);
  }
  const pebbles=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),stoneMaterial,450);
  for(let i=0;i<450;i++) {
    const x=(rand()-.5)*33,z=(rand()-.5)*58-8,isRoad=Math.abs(x-roadCenter(z))<4.6;
    dummy.position.set(x,groundHeight(x,z)+.008,z);dummy.rotation.set(rand(),rand()*6,rand());const size=(isRoad?.008:.025)+rand()*(isRoad?.014:.07);dummy.scale.set(size*1.3,size*.5,size);dummy.updateMatrix();pebbles.setMatrixAt(i,dummy.matrix);
  }
  pebbles.receiveShadow=true;group.add(pebbles);
  return {group,ground:road,bark};
}
