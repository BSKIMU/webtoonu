import * as T from 'three';
import {tailor} from './posefold-tailor.js';
let shared,loading;
const url=name=>new URL('./assets/posefold/'+name,import.meta.url).href;
async function get(name){
 const response=await fetch(url(name));
 if(!response.ok)throw Error(name);
 return name.endsWith('.json')?response.json():response.arrayBuffer();
}
async function fabric(){
 const loader=new T.TextureLoader();
 const [data,waist,rise,map,normalMap,roughnessMap]=await Promise.all([
  get('panels.bin'),get('waist.bin'),get('rise.json'),
  ...['color','normal','rough'].map(name=>loader.loadAsync(url(name+'.png')))
 ]);
 for(const texture of [map,normalMap,roughnessMap]){
  texture.flipY=false;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
 }
 map.colorSpace=T.SRGBColorSpace;
 let at=0;
 const take=(kind,n)=>{const view=new kind(data,at,n);at+=view.byteLength;return view;};
 const patterns=[0,1].map(()=>{
  const [n,count]=take(Uint32Array,2);
  return {n,bind:take(Float32Array,n*7),uv:take(Float32Array,n*2),index:take(Uint32Array,count)};
 });
 shared={patterns,waist:new Float32Array(waist),rise,map,normalMap,roughnessMap};
}
export function loadDetails(){
 return loading??=fabric().catch(error=>{loading=null;throw error;});
}
// Indexed area-weighted normals in-place. No per-face object access in
// the dense denim pass. Vertex counts and UV splits never change here.
export function panelNormals(geo,smooth=false){
 const p=geo.attributes.position.array,n=geo.attributes.normal.array,ix=geo.index.array;
 n.fill(0);
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
  const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
  n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz;
  n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz;
  n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz;
 }
 // One ring of area-weighted normals hides triangular highlights on the
 // reduced tee without moving its contact surface or blurring the denim UVs.
 if(smooth){
  const sum=geo.userData.foldNormals??=new Float32Array(n.length);
  sum.fill(0);
  for(let i=0;i<geo.index.count;i+=3){
   const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2];
   for(let k=0;k<3;k++){
    sum[a+k]+=n[b+k]+n[c+k];
    sum[b+k]+=n[a+k]+n[c+k];
    sum[c+k]+=n[a+k]+n[b+k];
   }
  }
  for(let j=0;j<n.length;j++)n[j]+=.08*sum[j];
 }
 for(let j=0;j<n.length;j+=3){
  const x=n[j],y=n[j+1],z=n[j+2],r=1/(Math.sqrt(x*x+y*y+z*z)||1);
  n[j]*=r;n[j+1]*=r;n[j+2]*=r;
 }
 geo.attributes.normal.needsUpdate=true;
}
export function attachDenim(group,baseMesh){
 if(!shared)return;
 const {patterns,waist,rise,map,normalMap,roughnessMap}=shared;
 const denim=new T.MeshStandardMaterial({map,normalMap,roughnessMap,side:T.DoubleSide,normalScale:new T.Vector2(.63,.63)});
 const c=baseMesh.material.color,base=new T.Color('#557698');
 denim.color.setRGB(c.r/base.r,c.g/base.g,c.b/base.b);
 denim.userData.celBase=c.getHex();
 const details=tailor(group,denim,waist,rise);
 details.tint(c);
 const panels=patterns.map(({n,bind,uv,index},i)=>{
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
  geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setIndex(new T.BufferAttribute(index.slice(),1));
  const mesh=new T.Mesh(geo,i?new T.MeshStandardMaterial({color:0xba8953,side:T.DoubleSide}):denim);
  mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return {geo,bind,mesh};
 });
 baseMesh.visible=false;
 group.userData.denimMeshes=[...panels.map(p=>p.mesh),...details.belt.children].filter(o=>o.geometry?.index?.count);
 return (verts,shirt,reuse=false)=>{
 if(!reuse)details.update(verts);
 if(shirt){details.clearance(shirt);return;}
 for(const {geo,bind:b} of panels){
  const pos=geo.attributes.position,p=pos.array
  for(let k=0,l=0;k<b.length;k+=7,l+=3){
   const u=3*b[k],v=3*b[k+1],w=3*b[k+2],x=verts[u],y=verts[u+1],z=verts[u+2]
   const ax=verts[v]-x,ay=verts[v+1]-y,az=verts[v+2]-z,bx=verts[w]-x,by=verts[w+1]-y,bz=verts[w+2]-z
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,h=b[k+6]/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-18)
   p[l]=x+b[k+4]*ax+b[k+5]*bx+nx*h
   p[l+1]=y+b[k+4]*ay+b[k+5]*by+ny*h
   p[l+2]=z+b[k+4]*az+b[k+5]*bz+nz*h
  }
  pos.needsUpdate=true;panelNormals(geo)
 }
 };
}
