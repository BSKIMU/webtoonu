import * as T from 'three';

export const hotelId='local-hotel608-r7';
export const hotelLooks=[
 ['객실 기본',{hotelBake:1,hotelLamps:1,exposure:1}],
 ['밝은 낮',{hotelBake:1.22,hotelLamps:.7,exposure:1.24}],
 ['무드등',{hotelBake:.36,hotelLamps:.8,exposure:.76}]
];

// GLB carries the Cycles irradiance atlas in a zero-strength occlusion slot
// so the existing asset serializer can keep the cut completely self contained.
export function hotelRig(root){
 const surfaces=new Set(),lamps=[],emitters=new Map();
 root.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  for(const m of [].concat(o.material)){
   if(m.emissive?.getHex()&&!/exit sign|^Apartment$/i.test(m.name))emitters.set(m,m.emissiveIntensity);
   if(m.name.startsWith('LM_')&&m.aoMap){
    m.lightMap=m.aoMap;m.aoMap=null;
    m.lightMap.colorSpace=T.SRGBColorSpace;
    surfaces.add(m);
   }
  }
 });
 // Source coordinates after glTF Y-up conversion. Lights move with the room.
 for(const [x,y,z,color,power,range,key='hotelLamps'] of [
  [-7.82,1.92,12.81,0xfff1de,3,4.6,'hotelBake'],
  [-6.99,1.39,11.14,0xffc384,.62,2.15],
  [-4.61,1.39,11.14,0xffc384,.7,2.15],
  [-2.2,2.18,10.53,0xffe1be,3.4,3.3],
  [-2.18,2.19,13.07,0xffdfb5,1.25,3.1]
 ]){
  const lamp=new T.PointLight(color,power,range,2);
  lamp.position.set(x,y,z);root.add(lamp);lamps.push([lamp,power,key]);
 }
 return s=>{
  for(const m of surfaces)m.lightMapIntensity=6.6*s.hotelBake;
  for(const [lamp,power,key] of lamps)lamp.intensity=power*s[key];
  for(const [m,base] of emitters)m.emissiveIntensity=base*(m.name==='Ivory voile'?s.hotelBake:s.hotelLamps);
 };
}
