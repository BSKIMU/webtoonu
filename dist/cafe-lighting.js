import {PointLight,SpotLight} from 'three';
// Blender I01 in source metres. Only the sun casts shadows.
export function cafeRig(root){
 const lights=[],emitters=new Map();
 root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.emissive?.getHex())emitters.set(m,m.emissiveIntensity);});
 function add(key,x,y,z,color,power,range,cone){
  const light=cone?new SpotLight(color,power,range,cone,.8,2):new PointLight(color,power,range,2);
  light.position.set(x,z,-y);
  if(cone){light.target.position.set(x,0,-y);root.add(light.target);}
  root.add(light);lights.push([light,key,power]);
 }
 add('cafeDaylight',7.45,3.18,2.05,0xeaf4ff,2.6,6);
 add('cafeDaylight',3.56,.28,2.05,0xeaf4ff,2.2,6);
 // Broad downward pools approximate floor bounce without bleaching the ceiling.
 add('cafeDaylight',3.15,2.7,2.85,0xfff1df,8.5,6,1.35);
 add('cafeDaylight',5.8,5.55,2.75,0xfff1df,5.5,5,1.28);
 for(const [x,y,z] of [[1.11,5.35,2.04],[2.31,5.35,2.04],[3.54,5.35,2.04],[4.28,1.73,1.9],[4.32,3.52,1.9],[6.42,6.41,2]])
  add('cafeLamps',x,y,z,0xffdbab,1.75,3,1.05);
 add('cafeLamps',2.3,7.1,2.22,0xffdfbb,1.7,3.5);
 add('cafeLamps',7.19,2.69,.96,0xffbb78,.12,1.35);
 return s=>{
  for(const [lamp,key,power] of lights)lamp.intensity=power*s[key];
  for(const [m,power] of emitters)m.emissiveIntensity=power*s.cafeLamps;
 };
}
