import {SpotLight,PointLight,BufferAttribute} from 'three';

// Source-space metres (Y up). Pool nearby fixtures into a few soft cones.
// The short ranges limit spill through walls without extra shadow passes.
const fixtures={
 'local-miyaso-school':[
  ...[-5.35,-2.25].flatMap(x=>[-2.1,2.1].map(z=>[x,2.72,z,0xf3f9ff,5,4.9])),
  [1.58,2.7,-4.8,0xf4faff,4,4.5],[1.58,2.7,.5,0xf4faff,4,4.5]
 ],
 'local-miyaso-office-r13':[
  [4.05,2.57,-2.4,0xffedcd,2.8,3.7],
  [5.72,2.57,-2.4,0xffedcd,2.8,3.7],
  [4.75,2.64,-1.58,0xfff2da,2.3,2.8]
 ],
 'local-haeonnuri-r4':[
  [36.82,2.72,-29.64,0xfff5e7,9,4.4],
  [35.4,2.77,-33.24,0xf4fbff,3.4,3.3],
  [37.75,2.77,-33.24,0xf4fbff,3.4,3.3],
  [40.2,2.8,-29.8,0xf2faff,6,4.4]
 ],
 'local-su-store-r4':[
  [5.55,2.87,-1.7,0xfffaf0,5.6,3.9],
  [7.86,2.87,-1.7,0xfffaf0,5.6,3.9],
  [6.69,3.04,2.95,0xffebca,5.5,4.1],
  [2.3,2.88,.25,0xf1f9ff,8,4.6],
  [-1.8,2.88,.25,0xf1f9ff,8,4.6]
 ],
 'local-seodam-villa':[
  [2.61,5.27,-1.8,0xffdbac,6.5,4.2,'거실'],
  [3.52,5.33,-4.6,0xffedd8,4,3.3,'주방'],
  [1.1,5.22,-4.6,0xfff6ee,4,2.6,'욕실'],
  [2.98,5.31,-5,0xffdfb0,2.3,2.35,'현관'],
  [-1.73,2.53,-.75,0xffe0bf,4,3.3,'공동현관']
 ],
 'local-seoul-line02':[
  ...[-6,-2,2,6].map(x=>[x,2.13,0,0xf3faff,2.2,3.3]),
  [-2.4,2.92,3.48,0xfff6e9,5.6,4.2],
  [2.4,2.92,3.48,0xfff6e9,5.6,4.2]
 ]
};

const villaGroups={
 rocker0:'욕실',rocker3:'욕실',wetRockerBase:'욕실',rocker1:'주방',rocker2:'현관',
 pendant:'펜던트',pendantFit:'펜던트',bedLight:'침대',tasklight:'화장대',taskbase:'화장대',
 halo:'화장대',cage:'현관'
};
const villaFaces={Light:'거실',KitchenL:'주방',UnderL:'주방',EntryL:'현관',NeutralL:'욕실',
 WashPaper:'펜던트',FrameGlow:'화장대',PearlLED:'공동현관',Portico:'공동현관'};
function circuit(profile,o,m){
 let assembly='',names='';
 for(let a=o;a;a=a.parent){
  assembly ||= a.userData.assembly;
  names+=' '+a.name;
 }
 const face=m.name;
 switch(profile){
  case 'local-seodam-villa':
   return villaGroups[assembly]||villaFaces[face];
  case 'local-miyaso-coffee-v4':
   return /^(Opal|Honey glass)$/.test(face)||/\bLighting\b/i.test(names)?'카페':null;
  case 'local-hotel608-r7':
   return /스위치|천장 조명|매입 조명|침대 벽등|간접광|복도 · 조명/.test(names)||/^(Light|Ceiling disk|Shade)$/.test(face)?'호텔':null;
  case 'local-miyaso-school':return /^(lamp|StairLamp)$/.test(face)?'학교':null;
  case 'local-haeonnuri-r4':return /Warm recessed|Opal$|주광 무영등|무영등 .*렌즈/.test(face)?'병원':null;
  case 'local-miyaso-office-r13':return face==='Office finish.001'?'회사':null;
  case 'local-su-store-r4':return face==='lit'?'편의점':null;
  case 'local-seoul-line02':return face==='Q9 opal'||/등기구|형광 확산|상부 조명|벽면 조명함|유도 블록과 조명/.test(names)&&/LED|Subway lamp|Rim light|Lamp box/.test(face)?'지하철':null;
  default:return /전등|조명 스위치|천장등|전구|\b(lamp|bulb|light switch|downlight)\b/i.test(names+' '+face)?'실내':null;
 }
}

// SU's white ceiling and fluorescent diffusers share a single primitive.
// Mark only the thin strips in source Z-up coordinates, keeping the GLB intact.
function storeDiffusers(o){
 if(o.name!=='Ceiling'&&o.parent?.name!=='Ceiling')return null;
 const g=o.geometry,p=g.attributes.position,faces=new Set(),ids=[];
 const count=g.index?.count??p.count;
 for(let i=0;i<count;i+=3){
  const tri=[i,i+1,i+2].map(j=>g.index?g.index.getX(j):j);
  const z=p.getZ(tri[0]);
  if(Math.min(Math.abs(z-3.088),Math.abs(z-3.1))>.001||tri.some(j=>Math.abs(p.getZ(j)-z)>.001))continue;
  const xs=tri.map(j=>p.getX(j)),ys=tri.map(j=>p.getY(j));
  if(Math.max(...xs)-Math.min(...xs)<1||Math.max(...ys)-Math.min(...ys)<.09)continue;
  faces.add(i/3);ids.push(...tri);
 }
 if(!faces.size)return null;
 const mask=new Float32Array(p.count);
 for(const i of ids)mask[i]=1;
 o.geometry=g.clone();o.userData.sharedGeometry=false;
 o.geometry.setAttribute('fixture',new BufferAttribute(mask,1));
 return faces;
}

export function indoorRig(root,profile,cabin=null){
 const restricted=new Map();
 const villa=profile==='local-seodam-villa',bindings=new Map(),outputs=[];
 const external=profile==='local-hotel608-r7'||profile==='local-miyaso-coffee-v4';
 root.traverse(o=>{
  if(!o.isMesh||!o.material)return;
  const faces=profile==='local-su-store-r4'&&storeDiffusers(o);
  const m=o.material,group=faces?'편의점':circuit(profile,o,m);
  if(!group)return;
  bindings.set(o,group);
  if(external||!m.emissive)return;
  if(villa&&!villaFaces[m.name]&&!(group==='침대'&&m.name==='LinenFace')&&
     !(group==='화장대'&&m.name==='Chantilly'))return;
  const mat=o.material=m.clone();
  if(faces){
   restricted.set(o,faces);
   mat.customProgramCacheKey=()=> 'su-diffusers';
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float fixture;varying float diffuser;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n diffuser=fixture;');
    shader.fragmentShader='varying float diffuser;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=diffuser;');
   };
  }
  if(!mat.emissive.getHex()||villa)mat.emissive.set(villa&&group!=='욕실'?0xffdfb4:0xfff8ee);
  outputs.push({target:mat,key:'emissiveIntensity',group,power:villa?1:Math.min(2,mat.emissiveIntensity||1)});
 });
 const sources=fixtures[profile]||[];
 if(!bindings.size&&!sources.length)return null;
 for(const [x,y,z,color,power,range,group] of sources){
  const light=new SpotLight(color,power,range,1.16,.9,2);
  light.position.set(x,y,z);light.target.position.set(x,y-2,z);
  root.add(light,light.target);outputs.push({target:light,key:'intensity',power,group});
 }
 if(villa)for(const [x,y,z,power,range,group] of [
  [2.5,4.98,-.79,1.25,3.25,'펜던트'],[4.41,4.16,-1.16,.42,1.65,'침대'],[.25,4.1,-.85,.35,1.55,'화장대']
 ]){
  const light=new PointLight(0xffcf97,power,range,2);light.position.set(x,y,z);
  root.add(light);outputs.push({target:light,key:'intensity',power,group});
 }
 function update({indoorLamps=0,night=0,lampOff=[]}){
  for(const {target,key,power,group} of outputs){
   const level=villa&&lampOff.includes(group)?0:indoorLamps;
   const factor=!villa ? 1 : key==='intensity' ? .16+.0084*night : .32+.019*night;
   target[key]=power*level*factor;
   if(target.isLight)target.visible=level>0;
  }
 }
 if(cabin)outputs.push({target:cabin,key:'value',power:1});
 update.cabin=cabin;
 update.bindings=bindings;
 update.pick=hit=>restricted.has(hit.object)&&!restricted.get(hit.object).has(hit.faceIndex)?null:bindings.get(hit.object);
 update.groups=villa?[...new Set(outputs.map(o=>o.group))]:[];
 return update;
}