import {BatchedMesh,Group,Material,WebGLRenderTarget} from 'three';
import {NavigationRanges} from './geometry-blocks.js';

// The editable hierarchy and its picking/collision IDs remain authoritative.
// During navigation, draw compatible rigid parts together. Bound the extra
// vertex/index buffers even when the source is a city-sized environment.
function candidates(meshes){
 const groups=new Map(),parts=[];
 for(const o of meshes){
  const g=o.geometry,m=o.material;
  if(!o.userData.sharedGeometry||o.children.length||o.isInstancedMesh||o.isSkinnedMesh||
   !g.index||g.groups.length||g.drawRange.start||g.drawRange.count<g.index.count||
   o.morphTargetInfluences||Array.isArray(m)||m.wireframe||m.onBeforeCompile!==Material.prototype.onBeforeCompile||
   o.matrixWorld.determinant()<0)continue;
  const layout=Object.entries(g.attributes).map(([k,a])=>k+a.itemSize+a.array.constructor.name+a.normalized).join();
  const key=[m.id,o.renderOrder,o.layers.mask,o.castShadow,o.receiveShadow,layout].join('/');
  let bucket=groups.get(key);
  if(!bucket)groups.set(key,bucket={source:new Map(),objects:[],parts:[],vertices:0,indices:0,bytes:0});
  let part=bucket.source.get(g);
  if(!part){
   let bytes=g.index.count*4;
   for(const a of Object.values(g.attributes))bytes+=a.count*a.itemSize*a.array.BYTES_PER_ELEMENT;
   part={bucket,g,objects:[],bytes};
   bucket.source.set(g,part);parts.push(part);
  }
  part.objects.push(o);
 }
 // A single large shell shouldn't disqualify hundreds of small fittings
 // sharing a material. Prioritise the most draws saved per byte copied.
 let remaining=(meshes.length>8000?48:32)*1024*1024;
 parts.sort((a,b)=>b.objects.length*a.bytes-a.objects.length*b.bytes);
 for(const {bucket,g,objects,bytes} of parts){
  if(bytes>remaining||bucket.source.size<2&&objects.length<8)continue;
  remaining-=bytes;bucket.bytes+=bytes;
  bucket.objects.push(...objects);bucket.parts.push(g);
  bucket.vertices+=g.attributes.position.count;bucket.indices+=g.index.count;
 }
 return [...groups.values()].filter(g=>g.objects.length>=8);
}

export class NavigationBatches{
 constructor(meshes){
  this.meshes=meshes;this.groups=[];this.bytes=0;
  this.instances=new Map();
  this.display=new Group();
  // These leaves borrow their original, already evaluated world matrices.
  this.display.updateMatrixWorld=()=>{};
 }
 *prepare(e){
  const warmup=new Group();
  for(const {objects,parts,vertices,indices,bytes} of candidates(this.meshes)){
   const first=objects[0],batch=new BatchedMesh(objects.length,vertices,indices,first.material);
   this.groups.push({batch,objects});this.bytes+=bytes;
   batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
   batch.layers.mask=first.layers.mask;batch.renderOrder=first.renderOrder;
   batch.matrixAutoUpdate=batch.matrixWorldAutoUpdate=batch.frustumCulled=false;
   batch.sortObjects=first.material.transparent;
   const ids=new Map();
   for(const g of parts){ids.set(g,batch.addGeometry(g));yield;}
   for(const o of objects){
    const id=batch.addInstance(ids.get(o.geometry));
    this.instances.set(o,{batch,id,geometry:o.geometry});
   }
   warmup.children.push(batch);
   yield;
  }
  if(this.groups.length){
   this.sync(e.environment);
   const r=e.renderer;
   r.compile(warmup,e.camera,e.scene);
   if(this.meshes.some(o=>o.material.transmission>0)){
    // Glass needs a linear, off-screen shader variant as well. Compile it
    // before the first pointer drag, without drawing into the active canvas.
    const previous=r.getRenderTarget(),linear=new WebGLRenderTarget(1,1);
    try{r.setRenderTarget(linear);r.compile(warmup,e.camera,e.scene);}
    finally{r.setRenderTarget(previous);linear.dispose();}
   }
  }
  this.ready=true;
  if(e.geometryBytes>256*1024*1024){
   this.ranges=new NavigationRanges(this.meshes.filter(o=>!this.instances.has(o)));
   yield* this.ranges.prepare();
  }
 }
 invalidate(){this.valid=false;}
 sync(root){
  root.updateWorldMatrix(true,true);
  const list=this.display.children;
  list.length=0;
  for(const {batch,objects} of this.groups){
   for(let i=0;i<objects.length;i++)batch.setVisibleAt(i,false);
   list.push(batch);
  }
  const collect=o=>{
   if(!o.visible)return;
   const instance=this.instances.get(o);
   if(instance&&o.material===instance.batch.material&&o.geometry===instance.geometry&&
     !o.children.length&&o.matrixWorld.determinant()>=0){
    const {batch,id}=instance;
    batch.setVisibleAt(id,true);batch.setMatrixAt(id,o.matrixWorld);
   }else if((o.type==='Object3D'||o.isGroup)&&!o.renderOrder){
    for(const child of o.children)collect(child);
   }else list.push(o);
  };
  for(const child of root.children)collect(child);
  this.valid=true;
 }
 paint(e,draw){
  const root=e.environment;
  if(!this.valid)this.sync(root);
  const children=root.children;
  try{
   root.children=[this.display];
   // Shadow maps need casters outside the viewing frustum too.
   if(this.ranges&&!e.renderer.shadowMap.autoUpdate)return this.ranges.paint(e.camera,draw);
   return draw();
  }
  finally{root.children=children;}
 }
 release(){
  for(const {batch} of this.groups)batch.dispose();
  this.groups.length=this.display.children.length=0;this.instances.clear();
 }
}
