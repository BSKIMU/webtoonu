import {Box3,Frustum,Matrix4,Vector3} from 'three';

// Keep original triangles in index order. A box covers an entire run, so
// rejecting a box never cuts a triangle at a camera or collision boundary.
const blocks=new WeakMap();
export function geometryBlocks(g){
 const pos=g.attributes.position,index=g.index,source=index.array,old=blocks.get(g);
 if(old&&old.pos===pos&&old.index===index&&old.pv===pos.version&&old.iv===index.version)return old.runs;
 const runs=[],v=new Vector3(),stride=256*3;
 const xyz=pos.isBufferAttribute&&!pos.normalized&&!pos.isFloat16BufferAttribute&&pos.itemSize===3?pos.array:null;
 for(let start=0;start<source.length;start+=stride){
  const box=new Box3(),end=Math.min(start+stride,source.length);
  for(let i=start;i<end;i++){
   if(xyz)v.fromArray(xyz,source[i]*3);
   else v.fromBufferAttribute(pos,source[i]);
   box.expandByPoint(v);
  }
  runs.push({box,start,end});
 }
 blocks.set(g,{pos,index,pv:pos.version,iv:index.version,runs});
 return runs;
}

export class NavigationRanges{
 constructor(meshes){
  this.meshes=meshes;
  const seen=new Set(),shared=new Set();
  for(const {geometry:g} of meshes){if(seen.has(g))shared.add(g);seen.add(g);}
  this.large=meshes.filter(o=>{
   const g=o.geometry;
   return g.index?.count>30000&&!shared.has(g)&&!g.groups.length&&!g.drawRange.start&&g.drawRange.count>=g.index.count&&
    !o.children.length&&!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences&&!Array.isArray(o.material)&&!o.material.transparent;
  });
  this.frustum=new Frustum();this.view=new Matrix4();this.local=new Matrix4();
  this.ranges=new Map();
 }
 *prepare(){
  for(const o of this.large){
   const blocks=geometryBlocks(o.geometry),runs=[];
   // Frustum checks are per frame. Work in larger units than the collision grid.
   for(let i=0;i<blocks.length;i+=4){
    const box=blocks[i].box.clone(),last=Math.min(i+3,blocks.length-1);
    for(let k=i+1;k<=last;k++)box.union(blocks[k].box);
    runs.push({box,start:blocks[i].start,end:blocks[last].end});
   }
   this.ranges.set(o,{blocks,runs});
   yield;
  }
 }
 paint(camera,draw){
  camera.updateMatrixWorld();
  this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const changes=[];
  try{
   for(const [o,{blocks,runs}] of this.ranges){
    if(!o.visible||!o.geometry.index||geometryBlocks(o.geometry)!==blocks)continue;
    const g=o.geometry;
    this.frustum.setFromProjectionMatrix(this.local.multiplyMatrices(this.view,o.matrixWorld));
    const groups=[];
    for(const {start,end,box} of runs){
     if(!this.frustum.intersectsBox(box))continue;
     const last=groups.at(-1);
     if(last&&last.start+last.count===start)last.count+=end-start;
     else groups.push({start,count:end-start,materialIndex:0});
    }
    if(groups.length===1&&groups[0].count===g.index.count)continue;
    changes.push([o,g.groups,o.material]);
    if(!groups.length)o.visible=false;
    else{g.groups=groups;o.material=[o.material];}
   }
   draw();
  }finally{
   for(const [o,groups,material] of changes){o.visible=true;o.geometry.groups=groups;o.material=material;}
  }
 }
}
