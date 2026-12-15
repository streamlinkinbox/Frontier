import * as THREE from 'three';

export class BranchSkin {
  constructor(material,maxVertices=150000,radial=8) {
    this.maxVertices=maxVertices;this.radial=radial;this.geometry=new THREE.BufferGeometry();
    for(const [name,size] of [['position',3],['normal',3],['uv',2]])this.geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(maxVertices*size),size).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(maxVertices*6),1).setUsage(THREE.DynamicDrawUsage));this.geometry.setDrawRange(0,0);
    this.mesh=new THREE.Mesh(this.geometry,material);this.mesh.name='growing-roadside-branches';this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;this.vertices=0;
  }
  update(system) {
    const pos=this.geometry.attributes.position.array,norm=this.geometry.attributes.normal.array,uv=this.geometry.attributes.uv.array,index=this.geometry.index.array;
    let v=0,n=0;
    const side=new THREE.Vector3(),up=new THREE.Vector3(),worldUp=new THREE.Vector3(0,1,0);
    for(const branch of system.branches) {
      const path=system.path(branch);if(path.length<2)continue;
      const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(p.x,p.y,p.z))),rings=Math.max(2,Math.ceil(branch.length/.11));
      let previous=-1;
      for(let i=0;i<=rings;i++) {
        if(v+this.radial+1>=this.maxVertices)break;
        const t=i/rings,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize(),s=branch.length*t,r=system.radiusAt(branch,s);
        side.crossVectors(tangent,worldUp).normalize();if(side.lengthSq()<.1)side.set(1,0,0);up.crossVectors(side,tangent).normalize();
        const ring=v;
        for(let k=0;k<=this.radial;k++) {
          const a=k/this.radial*Math.PI*2,bulge=1+Math.sin(a*3+s*1.7+branch.phase)*.055+Math.sin(s*6.7+branch.phase)*.025,normal=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
          pos.set([p.x+normal.x*r*bulge,p.y+normal.y*r*bulge,p.z+normal.z*r*bulge],v*3);norm.set(normal.toArray(),v*3);uv.set([k/this.radial,s*.65],v*2);v++;
          if(previous>=0&&k<this.radial){index.set([previous+k,ring+k,previous+k+1,ring+k,ring+k+1,previous+k+1],n);n+=6;}
        }
        previous=ring;
      }
    }
    for(const attr of Object.values(this.geometry.attributes)){attr.clearUpdateRanges();attr.addUpdateRange(0,v*attr.itemSize);attr.needsUpdate=true;}
    this.geometry.index.clearUpdateRanges();this.geometry.index.addUpdateRange(0,n);this.geometry.index.needsUpdate=true;this.geometry.setDrawRange(0,n);this.vertices=v;
  }
}
