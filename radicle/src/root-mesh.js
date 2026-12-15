import * as THREE from 'three';
import { groundHeight, smoothstep } from './surface-growth.js';

const a=new THREE.Vector3(),b=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3(),vertical=new THREE.Vector3();
const oldColor=new THREE.Color('#453c30'),youngColor=new THREE.Color('#6d5a43'),tipColor=new THREE.Color('#a59778'),color=new THREE.Color();
const hermite=(p0,p1,m0,m1,t)=>{const t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*p0+(t3-2*t2+t)*m0+(-2*t3+3*t2)*p1+(t3-t2)*m1;};

/** Continuous, shared-ring skin: no cylinder seams, bead joints, or glowing caps. */
export class RootSkin {
  constructor(maxVertices=155000,radialSegments=10) {
    this.radialSegments=radialSegments;this.maxVertices=maxVertices;
    this.geometry=new THREE.BufferGeometry();
    for(const [name,size] of [['position',3],['normal',3],['color',3],['uv',2]]) {
      this.geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(maxVertices*size),size).setUsage(THREE.DynamicDrawUsage));
    }
    this.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(maxVertices*6),1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setDrawRange(0,0);
    this.material=new THREE.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.96,metalness:0});
    this.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vRootUV;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvRootUV=uv;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 vRootUV;
        float rootHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float rootNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rootHash(i),rootHash(i+vec2(1,0)),f.x),mix(rootHash(i+vec2(0,1)),rootHash(i+vec2(1,1)),f.x),f.y);}
        vec3 rootNormal(vec3 p,vec3 n,vec2 dh){vec3 sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1);return normalize(abs(det)*n-sign(det)*(dh.x*r1+dh.y*r2));}
      `).replace('#include <color_fragment>',`#include <color_fragment>
        float grain=rootNoise(vRootUV*vec2(48.0,6.0));
        float flecks=rootNoise(vRootUV*vec2(140.0,44.0));
        float ridges=sin(vRootUV.x*94.2478+rootNoise(vRootUV*vec2(11.0,1.3))*2.8);
        float furrow=pow(.5+.5*ridges,6.0);
        float barkHeight=grain*.27+furrow*.60+flecks*.13;
        diffuseColor.rgb*=.88+grain*.13+flecks*.06-furrow*.15;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=rootNormal(-vViewPosition,normal,vec2(dFdx(barkHeight),dFdy(barkHeight))*.0019);
      `);
    };
    this.mesh=new THREE.Mesh(this.geometry,this.material);this.mesh.name='continuous-surface-roots';
    this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;
    this.vertices=0;this.triangles=0;
  }
  update(system) {
    const pos=this.geometry.attributes.position.array,norm=this.geometry.attributes.normal.array,colors=this.geometry.attributes.color.array,uv=this.geometry.attributes.uv.array,indices=this.geometry.index.array;
    const radial=this.radialSegments;let vertex=0,index=0;
    for(const root of system.roots) {
      const path=system.path(root);if(path.length<2||root.length<.005)continue;
      let previousRing=-1;
      for(let i=0;i<path.length-1;i++) {
        const p0=path[Math.max(0,i-1)],p1=path[i],p2=path[i+1],p3=path[Math.min(path.length-1,i+2)];
        const chord=Math.hypot(p2.x-p1.x,p2.z-p1.z,system.spatial?p2.y-p1.y:0);if(chord<1e-7)continue;
        let m0x=p2.x-p0.x,m0z=p2.z-p0.z,m1x=p3.x-p1.x,m1z=p3.z-p1.z;
        const l0=Math.hypot(m0x,m0z)||1,l1=Math.hypot(m1x,m1z)||1;
        m0x=m0x/l0*chord;m0z=m0z/l0*chord;m1x=m1x/l1*chord;m1z=m1z/l1*chord;
        if(i===path.length-2){m1x=Math.cos(root.angle)*chord;m1z=Math.sin(root.angle)*chord;}
        const divisions=Math.max(1,Math.ceil(chord/(system.spatial?.055:.033)));
        for(let j=i===0?0:1;j<=divisions;j++) {
          if(vertex+radial+1>=this.maxVertices)break;
          const u=j/divisions,s=p1.s+(p2.s-p1.s)*u;
          const deposited=system.spatial?system.pointAt(root,s):null;
          const x=deposited?.x??hermite(p1.x,p2.x,m0x,m1x,u),z=deposited?.z??hermite(p1.z,p2.z,m0z,m1z,u);
          const radius=system.radiusAt(root,s),y=system.centerHeight(root,s,radius);
          const eps=.012,sa=Math.max(0,s-eps),sb=Math.min(root.length,s+eps),pa=system.pointAt(root,sa),pb=system.pointAt(root,sb);
          a.set(pa.x,system.centerHeight(root,sa),pa.z);b.set(pb.x,system.centerHeight(root,sb),pb.z);
          tangent.subVectors(b,a).normalize();if(tangent.lengthSq()<.1)tangent.set(Math.cos(root.angle),0,Math.sin(root.angle));
          side.set(-tangent.z,0,tangent.x).normalize();vertical.crossVectors(tangent,side).negate().normalize();
          const behind=root.length-s,age=Math.max(0,system.time-root.born-s/root.speed);
          color.copy(youngColor).lerp(oldColor,smoothstep(3,45,age)).lerp(tipColor,1-smoothstep(.01,.20,behind));
          color.multiplyScalar(.94+Math.sin(root.phase)*.065);
          const ring=vertex;
          for(let k=0;k<=radial;k++) {
            const theta=k/radial*Math.PI*2,cs=Math.cos(theta),sn=Math.sin(theta);
            const nx=side.x*cs+vertical.x*sn,ny=side.y*cs+vertical.y*sn,nz=side.z*cs+vertical.z*sn;
            const flare=1+Math.sin(theta*3+root.phase+s*.75)*(root.rugosity??.025)*smoothstep(.05,.6,behind);
            const px=x+nx*radius*flare,pz=z+nz*radius*flare,py=Math.max(groundHeight(px,pz)+.004,y+ny*radius*flare);
            pos.set([px,py,pz],vertex*3);norm.set([nx,ny,nz],vertex*3);colors.set([color.r,color.g,color.b],vertex*3);uv.set([k/radial,s],vertex*2);vertex++;
          }
          if(previousRing>=0)for(let k=0;k<radial;k++) {
            indices[index++]=previousRing+k;indices[index++]=ring+k;indices[index++]=previousRing+k+1;
            indices[index++]=ring+k;indices[index++]=ring+k+1;indices[index++]=previousRing+k+1;
          }
          previousRing=ring;
        }
      }
    }
    for(const attribute of Object.values(this.geometry.attributes)){attribute.clearUpdateRanges();attribute.addUpdateRange(0,vertex*attribute.itemSize);attribute.needsUpdate=true;}
    this.geometry.index.clearUpdateRanges();this.geometry.index.addUpdateRange(0,index);this.geometry.index.needsUpdate=true;this.geometry.setDrawRange(0,index);
    this.vertices=vertex;this.triangles=index/3;
  }
}
