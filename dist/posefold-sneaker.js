import * as T from 'three'
const V=(...p)=>new T.Vector3(...p), {sin,cos,PI,sqrt,abs,pow}=Math
const ramp=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const curve=(...pts)=>x=>{
 let i=0
 while(i<pts.length-2&&pts[i+1][0]<x)i++
 const [a,b]=pts[i],[c,d]=pts[i+1],[e,f]=pts[Math.max(0,i-1)],[g,h]=pts[Math.min(pts.length-1,i+2)]
 const t=T.MathUtils.clamp((x-a)/(c-a),0,1)
 return b+(d-b)*t*t*(3-2*t)+(c-a)*t*(1-t)*((1-t)*(d-f)/(c-e)-t*(h-b)/(g-a))
}
const width=curve([0,0],[2,15],[8,29],[22,42],[44,49],[73,50],[113,48],[151,52],[191,59],[213,58],[240,51],[262,38],[275,22],[279,10],[280,0])
const rise=curve([0,3],[35,0],[96,1],[172,0],[216,1],[254,6],[280,14])
const upper=curve([0,105],[16,104],[50,86],[72,84],[94,94],[115,110],[143,94],[184,73],[222,58],[253,51],[268,48],[276,39])
const center=z=>3.2*sin(z/280*PI*2)-2*ramp(z,220,280)
function grain(){
 const a=new Uint8Array(256*256*4)
 let seed=17
 for(let i=0;i<a.length;i+=4){
  seed=(1664525*seed+1013904223)>>>0
  a[i]=a[i+1]=a[i+2]=216+((seed>>>24)%38);a[i+3]=255
 }
 const m=new T.DataTexture(a,256,256);m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(4,2);m.generateMipmaps=true;m.minFilter=T.LinearMipmapLinearFilter;m.magFilter=T.LinearFilter;m.needsUpdate=true
 return m
}
const map=grain(),material=(color,roughness=.74,metalness=0,cloth=false)=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness,metalness,...(cloth?{map,bumpMap:map,bumpScale:.15}:{})})
const canvas=material(0xdad4c6,.9,0,true),rubber=material(0xdad5c9),edge=material(0xfffaee),thread=material(0xb1a899),lining=material(0x726f6b),silver=material(0xbab8b2,.38,.52),hole=material(0x534e48),lace=material(0xf3eee2,.82,0,true)
export function sneaker(bone,side){
 const shoe=new T.Group()
 shoe.name='Canvas low • 280 × 122 × 118'
 const add=(geo,mat)=>{const m=new T.Mesh(geo,mat);shoe.add(m);return m}
 function surface(n,k,fn,mat){
  const a=[],uv=[],idx=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   const p=fn(i/n,j/k);a.push(p.x,p.y,p.z);uv.push(i/n,j/k)
   if(i&&j){const b=i*(k+1)+j;idx.push(b-k-2,b-1,b,b-k-2,b,b-k-1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return add(g,mat)
 }
 function line(fn,r,mat,n=48){const path=new T.CatmullRomCurve3(Array.from({length:n+1},(_,i)=>fn(i/n)));add(new T.TubeGeometry(path,n,r,7,false),mat)}
 // Layered foxing, toe rocker, tread and a rolled welt.
 const profile=[[0,-5],[1,-2],[3,0],[21,0],[23,-.8],[24,-1.6],[25,0],[29,0],[31,-1],[32,-3]]
 function sole(t,h,w){
  const z=140-140*cos(t*PI*2),x=(width(z)+w*ramp(width(z),0,18))*Math.sign(sin(t*PI*2))
  return V(center(z)+x,rise(z)+h*(1-.19*ramp(z,170,280)),z-ramp(z,244,280)*(6*(1-ramp(h,0,11))+4*ramp(h,18,32)))
 }
 surface(224,profile.length-1,(t,j)=>sole(t,...profile[Math.round(j*(profile.length-1))]),rubber)
 for(const [h,r,m] of [[23,.52,thread],[30.5,1.05,edge],[3,.52,rubber]])line(t=>sole(t,h,-.38),r,m,208)
 for(const h of [0,31])surface(96,2,(t,k)=>{const z=t*280;return V(center(z)+(k*2-1)*width(z)*.94,rise(z)+h*(1-.19*ramp(z,170,280)),z-(h?4:6)*ramp(z,244,280))},h?lining:rubber)
 for(let i=0;i<13;i++)line(t=>sole(.30+.4*t,5+i*1.28,.02),.31,i%2?rubber:material(0xd0cbbb),84)
 // Cross sections span the vamp. The two rear quarters stop at the padded collar.
 function last(z,u,s){
  const r=width((z-4)*280/272)-3.2
  const low=rise(z)+29*(1-.19*ramp(z,170,280))
  const open=.823*sqrt(Math.max(0,1-((z-59)/52)**2))*ramp(z,6,14)
  const x=(1-(1-open)*(1-cos(u*PI/2)))*Math.max(.01,r)+3*ramp(z,15,40)*(1-ramp(z,82,125))*sin(PI*u)
  const height=low+(upper(z)-low)*pow(sin(u*PI/2),.74)
  return V(center(z)+s*x,height,z)
 }
 for(const s of [-1,1]){
  surface(132,30,(t,u)=>last(4+272*t,u,s),canvas)
  surface(48,8,(t,u)=>{const p=last(4+105*t,1,s);p.x-=s*u*4;p.y-=u*32;return p},lining)
  line(t=>last(5+101*t,1,s),3.9,canvas)
  line(t=>last(7+92*t,.79,s),.55,thread)
  // Heel tab, rounded transition to the counter.
  const tab=(t,u)=>{
   const z=4+39*t,p=last(z,.32+.68*u+.19*ramp(z,10,22)*(1-u),s)
   p.x+=s*1.65*ramp(t,0,.22);p.z-=1.45;return p
  }
  surface(36,10,tab,canvas);line(t=>tab(t,0),.84,thread);line(t=>tab(t,.065),.48,edge)
  const stay=(t,u)=>{
   const z=89+120*t+u*15
   const p=last(z,(.32+.25*u+.09*u+.055)*(1-ramp(t,.86,1)),s)
   p.x+=s*1.45;p.y+=1.25-3*ramp(t,.91,1);return p
  }
  surface(68,12,stay,canvas);line(t=>stay(t,0),1.32,thread)
  for(const k of [0,1])line(t=>stay(t,k),1.06,edge)
  line(t=>stay(t,.08),.56,thread);line(t=>stay(t,.94),.5,thread)
 }
 for(let i=0;i<38;i++){
  const z=11+i*6.9
  line(t=>V(center(z)+(t*2-1)*width(z)*.82,rise(z)-.06,z+1.8*Math.abs(t*2-1)),.68,rubber,10)
 }
 surface(48,20,(t,u)=>{
  const z=9+104*t,k=2*u-1
  return V(center(z)+k*(width(z)-7),36+6*k*k+4*(1-t),z)
 },material(0x504e4b,.96,0,true))
 const tongue=(t,u)=>{
  const a=2*u-1,z=85+132*t+8*a*a*(1-t)
  return V(center(z)+a*(30+4*t),upper(z)+3+25*(1-ramp(z,85,111))-8*a*a,z)
 }
 surface(76,20,tongue,canvas);line(t=>tongue(0,t),1.8,edge)
 for(let i=0;i<6;i++){
  const z=115+16.8*i
  const eye=sign=>{
   const p=last(z,.592,sign);p.y+=3.4;p.x+=sign*1.45
   const normal=V(.54*sign,.85,.4).normalize()
   for(const [geo,mat] of [[new T.TorusGeometry(4.25,.94,9,28),silver],[new T.CircleGeometry(4,28),hole]]){
    const obj=add(geo,mat);obj.position.copy(p);obj.quaternion.setFromUnitVectors(V(0,0,1),normal)
   }
   return p
  }
  const left=eye(-1),right=eye(1)
  function strap(t,u){
   const a=t*2-1,b=u*2-1,p=left.clone().lerp(right,t)
   p.z+=b*5.2+sin(PI*t)*1.9*(i%2?1:-1)
   p.y+=.85*b*b+Math.max(0,(upper(p.z)+6-left.y))*pow(Math.max(0,1-a*a),.6)+3.2*sin(PI*t)
   return p
  }
  surface(30,8,strap,lace)
  for(const k of [0,1])line(t=>strap(t,k),.76,edge,24)
  if(i<5)surface(25,4,(t,u)=>{const p=strap(t,u);p.z+=16.8*t;p.y=upper(p.z)+4-5*(2*t-1)**2;return p},canvas)
 }
 const bounds=new T.Box3().setFromObject(shoe),size=bounds.getSize(V())
 const holder=new T.Group();holder.add(shoe)
 shoe.position.set(-(bounds.max.x+bounds.min.x)/2,-bounds.min.y,-bounds.min.z-62)
 holder.scale.set(side*.118/size.x,.122/size.y,.28/size.z)
 holder.rotation.y=.139*side;holder.position.set(0,-.091,0);bone.add(holder)
 return holder
}

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {instantiateBackground} from './scene-resources.js?v=20261025-release1';

// Bake the individual lace, eyelet and sole primitives once per material.
// Keep the original millimetre proportions and share the immutable buffers.
let template;
function lowTop(){
 if(template)return template;
 const root=sneaker(new T.Group(),1);
 root.rotation.set(0,0,0);root.position.set(0,0,0);
 root.updateMatrixWorld(true);
 const groups=new Map();
 root.traverse(o=>{
  if(!o.isMesh)return;
  const key=o.material===canvas?'upper':o.material.color.getHex();
  if(!groups.has(key))groups.set(key,{mat:o.material,parts:[]});
  groups.get(key).parts.push(o.geometry.applyMatrix4(o.matrixWorld));
 });
 const result=new T.Group();
 for(const [name,{mat,parts}] of groups){
  const mesh=new T.Mesh(mergeGeometries(parts),mat);
  mesh.name=String(name);mesh.castShadow=mesh.receiveShadow=true;
  result.add(mesh);
 }
 template=result;
 return result;
}

export function fitSneakers(model,bones,color){
 // At this point the model is normalized to 1.75 m and still in bind pose.
 // Measure each foot before any IK or saved joint rotations are applied.
 const foot=[bones.LeftFoot,bones.RightFoot];
 if(foot.some(b=>!b))return;
 const ankles=foot.map(b=>b.getWorldPosition(V()));
 const boxes=foot.map(()=>new T.Box3());
 model.traverse(o=>{
  if(!o.isSkinnedMesh||!o.geometry.index)return;
  const geo=o.geometry,v=V(),inside=new Uint8Array(geo.attributes.position.count);
  for(let i=0;i<inside.length;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
   const k=v.distanceToSquared(ankles[0])<v.distanceToSquared(ankles[1])?0:1;
   const a=ankles[k];
   if(v.y>a.y+.048||abs(v.x-a.x)>.125||abs(v.z-a.z)>.30)continue;
   if(v.y<a.y+.025)boxes[k].expandByPoint(v);
   // The instep of the Mixamo base mesh reaches above its ankle joint.
   // Retain the ankle column inside the collar and mask forward of the tongue.
   inside[i]=v.y<.06||v.z>a.z+.038;
  }
  const old=geo.index.array,kept=[];
  for(let j=0;j<old.length;j+=3){
   if(inside[old[j]]+inside[old[j+1]]+inside[old[j+2]]>=2)continue;
   kept.push(old[j],old[j+1],old[j+2]);
  }
  if(kept.length!==old.length&&!geo.groups.length)geo.setIndex(kept);
 });
 foot.forEach((bone,i)=>{
  const a=ankles[i],size=boxes[i].getSize(V());
  const scale=T.MathUtils.clamp((size.z+.018)/.28,.93,1.12);
  const pair=instantiateBackground(lowTop()),sign=i?-1:1;
  pair.name='PoseFold sneaker '+(i?'R':'L');
  pair.scale.set(sign*scale,scale,scale);
  pair.rotation.y=.085*sign;
  pair.position.set(a.x,0,a.z);
  if(/^#[0-9a-f]{6}$/i.test(color))pair.getObjectByName('upper').material.color.set(color);
  bone.attach(pair);
 });
}
