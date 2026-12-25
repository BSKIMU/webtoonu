import * as T from 'three';
import {clothPositions,resolveContacts} from './posefold-contact.js';

export const fittedBase={bodykunFit:'bodykun'};
export const bodyKey=key=>Object.hasOwn(fittedBase,key)?fittedBase[key]:key;
const fits=new Map();
export async function loadFit(key){
 if(!Object.hasOwn(fittedBase,key))throw Error('Unsupported fit');
 if(fits.has(key))return;
 const r=await fetch(new URL('./assets/'+key+'.json',import.meta.url),{cache:'no-cache'});
 if(!r.ok)throw Error('Blender 피팅 파일을 찾지 못했습니다.');
 const data=await r.json(),{points,indices,bones,weights}=data,n=points.length/3;
 if(data.source!==bodyKey(key)||!Number.isInteger(n)||n>100000||!n||!points.every(Number.isFinite)||
    !indices.length||indices.length%3||!indices.every(i=>Number.isInteger(i)&&i>=0&&i<n)||
    weights.length!==8*n||!weights.every((v,i)=>i%2?Number.isFinite(v)&&v>=0&&v<=1:Number.isInteger(v)&&v>=0&&v<bones.length))
  throw Error('Blender 피팅 데이터가 올바르지 않습니다.');
 fits.set(key,{points:Float32Array.from(points),indices,weights:Float32Array.from(weights),bones});
}

// Capture the GLB bind matrices before the editor lowers the arms.
export function bindFit(g,key,model,bones){
 const {points,indices,weights,bones:names}=fits.get(key);
 const joints=names.map(name=>{
  const bone=bones[name];
  if(!bone)throw Error('피팅 관절 누락 · '+name);
  return {bone,bind:bone.matrixWorld.clone().invert().multiply(model.matrixWorld),matrix:new T.Matrix4()};
 });
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(points.slice(),3));
 geometry.setIndex(indices);
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x343539,roughness:.92,side:T.DoubleSide}));
 mesh.name='Blender · Crew';mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
 g.add(mesh);
 const inverse=new T.Matrix4(),v=new T.Vector3();
 g.userData.updateFit=()=>{
  inverse.copy(g.matrixWorld).invert();
  for(const j of joints)j.matrix.multiplyMatrices(inverse,j.bone.matrixWorld).multiply(j.bind);
  const pos=clothPositions(mesh);
  for(let i=0,k=0;i<points.length;i+=3){
   pos[i]=pos[i+1]=pos[i+2]=0;
   for(let j=0;j<4;j++,k+=2){
    const w=weights[k+1];if(!w)continue;
    v.fromArray(points,i).applyMatrix4(joints[weights[k]].matrix);
    pos[i]+=v.x*w;pos[i+1]+=v.y*w;pos[i+2]+=v.z*w;
   }
  }
  resolveContacts(g,[mesh]);
  geometry.attributes.position.needsUpdate=true;
  geometry.computeVertexNormals();
 };
}
