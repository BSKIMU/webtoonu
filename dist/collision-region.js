import {Vector3} from 'three';
import R from './vendor/rapier.mjs';
import {geometryBlocks} from './geometry-blocks.js';

// Keep the same walking surfaces as the full-world collider, including long
// stair nosings. Only allocate a new index array if a fastener is filtered out.
const surfaces=new WeakMap();
function surfaceIndex(g,run){
 const index=g.index?.array;
 if(!index||index.length<1500)return index;
 const key=run||g,cached=surfaces.get(key);
 const pos=g.attributes.position;
 if(cached&&cached.pos===pos&&cached.pv===pos.version&&cached.index===index&&cached.iv===g.index.version)return cached.value;
 const a=new Vector3(),b=new Vector3(),c=new Vector3();
 const source=run?index.subarray(run.start,run.end):index;
 let out,n=0;
 for(let i=0;i<source.length;i+=3){
  a.fromBufferAttribute(pos,source[i]);b.fromBufferAttribute(pos,source[i+1]).sub(a);c.fromBufferAttribute(pos,source[i+2]).sub(a);
  if(b.lengthSq()<.09&&c.lengthSq()<.09&&b.cross(c).lengthSq()<1.6e-7){
   out??=source.slice();continue;
  }
  if(out){out[n]=source[i];out[n+1]=source[i+1];out[n+2]=source[i+2];}
  n+=3;
 }
 const value=out?out.subarray(0,n):source;
 surfaces.set(key,{pos,pv:pos.version,index,iv:g.index.version,value});
 return value;
}

export function worldTriangles(mesh,kit,run){
 const g=mesh.geometry,pos=g.attributes.position,source=kit?surfaceIndex(g,run):g.index?.array;
 if(source?.length===0)return null;
 const indices=source?new Uint32Array(source):Uint32Array.from({length:pos.count},(_,i)=>i);
 const v=new Vector3(),verts=new Float32Array((run?Math.min(indices.length,pos.count):pos.count)*3);
 const add=(i,n)=>v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).toArray(verts,n*3);
 let count=pos.count;
 if(run){
  const used=new Map();
  for(let i=0;i<indices.length;i++){
   const index=indices[i];
   if(!used.has(index)){add(index,used.size);used.set(index,used.size);}
   indices[i]=used.get(index);
  }
  count=used.size;
 }else for(let i=0;i<count;i++)add(i,i);
 if(mesh.matrixWorld.determinant()<0)for(let i=0;i<indices.length;i+=3){
  const flip=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=flip;
 }
 return {verts:verts.subarray(0,count*3),indices};
}

function near(box,p,r){
 return box.min.x<=p.x+r&&box.max.x>=p.x-r&&box.min.z<=p.z+r&&box.max.z>=p.z-r;
}

// Large authored sets can span many city blocks. Keep complete vertical
// columns around the walker. An extra margin prevents churn at boundaries.
export class CollisionRegion{
 constructor(world){this.world=world;this.parts=[];}
 add(mesh,box){
  if(mesh.geometry.index?.count>1536&&(box.max.x-box.min.x>5||box.max.z-box.min.z>5)){
   for(const run of geometryBlocks(mesh.geometry)){
    this.parts.push({mesh,run,box:run.box.clone().applyMatrix4(mesh.matrixWorld)});
   }
  }else this.parts.push({mesh,box});
 }
 nearby(box){return near(box,this.center,3.5);}
 update(p){
  if(this.center&&Math.abs(p.x-this.center.x)<1.5&&Math.abs(p.z-this.center.z)<1.5)return false;
  this.center={x:p.x,z:p.z};
  for(const part of this.parts){
   if(part.collider){
    if(!near(part.box,p,10)){this.world.removeCollider(part.collider,false);part.collider=null;}
   }else if(!part.empty&&near(part.box,p,6)){
    const triangles=worldTriangles(part.mesh,true,part.run);
    if(!triangles){part.empty=true;continue;}
    const {verts,indices}=triangles;
    part.collider=this.world.createCollider(R.ColliderDesc.trimesh(verts,indices));
    part.collider.userData={name:part.mesh.name};
   }
  }
  this.world.step();
  return true;
 }
}
