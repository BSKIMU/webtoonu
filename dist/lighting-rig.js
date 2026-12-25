import * as T from 'three';
import {daylightProfile,environmentGain,lampKey} from './background-lighting.js';
import {rotatedHDRDirection} from './hdri-lighting.js?v=20261027-natural1';

export const lightingDefaults={environmentPower:true,environmentLevel:1,night:0,ambientColor:'#e6efff',fill:.35,fillColor:'#b9d1ff',rim:.3,rimColor:'#ffe0bb',shadowSoftness:2,shadowFocus:12,fillFollowCamera:true,rimFollowCamera:true,fillAzimuth:-45,fillAltitude:30,rimAzimuth:150,rimAltitude:40};
// Movement needs all HDRI light directions (including window occlusion), but
// not six million shadow texels per frame. Only transient previews use 512².
// Three does not resize an existing shadow target when mapSize changes.
export function setShadowQuality(e,interactive=false){
 [e.sun,e.fillLight,e.rimLight].forEach((light,i)=>{
  const shadow=light?.shadow;if(!shadow)return;
  const size=interactive?512:i?1024:2048;
  shadow.mapSize.set(size,size);
  if(shadow.map&&(shadow.map.width!==size||shadow.map.height!==size)){
   shadow.map.dispose();shadow.map=null;shadow.needsUpdate=true;
  }
 });
}
const base={hdriNatural:false,shadows:true,contrast:100,saturation:100,exposure:1,shadowFocus:12,shadowSoftness:2,...lightingDefaults};
export const lightingPresets=[
 ['창가 자연광',{...base,sun:3.2,ambient:1.4,lightColor:'#fff0d9',ambientColor:'#e3eeff',ground:'#b0bac3',azimuth:-90,altitude:32,fill:.45,rim:.15,shadowSoftness:3,shadowFocus:5,exposure:1.1}],
 ['스튜디오',{...base,sun:3,ambient:1.1,lightColor:'#fff5e9',ground:'#8893a5',azimuth:35,altitude:55}],
 ['한낮',{...base,sun:3.5,ambient:.85,lightColor:'#fff6e5',ground:'#9daabd',azimuth:-45,altitude:65,fill:.25,rim:.2}],
 ['오후',{...base,sun:3.1,ambient:.7,lightColor:'#ffd3a0',ambientColor:'#b9d4ff',ground:'#7989ad',azimuth:-55,altitude:38,fill:.2,rim:.5,rimColor:'#ffc883',contrast:105}],
 ['노을',{...base,sun:2.4,ambient:.55,lightColor:'#ffac70',ambientColor:'#b7bde6',ground:'#696a91',azimuth:110,altitude:18,fill:.15,rim:.6,rimColor:'#ffad75',exposure:1.05}],
 ['새벽',{...base,sun:2.2,ambient:.8,lightColor:'#ffd2aa',ambientColor:'#9fc8ff',ground:'#6685ba',azimuth:-110,altitude:22,fill:.3,fillColor:'#aecfff',rim:.35}],
 ['한밤',{...base,sun:.8,ambient:.3,lightColor:'#adc7ff',ambientColor:'#6c84bc',ground:'#424d74',azimuth:-30,altitude:50,fill:.1,fillColor:'#8fa9db',rim:.35,rimColor:'#aec9ff',exposure:.85,saturation:85}],
 ['흐림',{...base,sun:1,ambient:1.7,lightColor:'#e1eaff',ground:'#929cae',azimuth:25,altitude:65,fill:.2,rim:.1,shadowSoftness:4,contrast:95}],
 ['천둥',{...base,sun:5,ambient:.25,lightColor:'#cde4ff',ambientColor:'#8d9cc5',ground:'#525e86',azimuth:100,altitude:45,fill:.05,rim:.8,rimColor:'#d5e7ff',contrast:110}]
];

// A fixed-size map covers the current composition rather than the whole palace.
export function updateLightFrame(e,s){
 const center=e.controls.target.clone(),radius=T.MathUtils.clamp(s.shadowFocus||12,4,40),a=T.MathUtils.degToRad(s.azimuth),h=T.MathUtils.degToRad(s.altitude);
 const natural=s.hdriNatural!==false&&s.skyPreset?.startsWith('hdri-')&&e.hdriLighting;
 if(natural&&!(s.skyPreset==='hdri-day'&&daylightProfile(e.lightProfile))){
  [e.sun,e.fillLight,e.rimLight].forEach((light,i)=>{const lobe=natural.lobes[i];light.position.copy(center).addScaledVector(lobe?rotatedHDRDirection(lobe.direction,s.skyRotation):new T.Vector3(0,1,0),60);});
  if(s.manualSun)e.sun.position.copy(center).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h)),60);
 }else{
  e.sun.position.copy(center).add(new T.Vector3(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h)).multiplyScalar(60));
  const eye=e.camera.position.clone().sub(center);eye.y=Math.max(2,eye.y);eye.normalize();
  e.fillLight.position.copy(center).addScaledVector(eye,20);e.rimLight.position.copy(center).addScaledVector(eye,-20);e.rimLight.position.y+=10;
  for(const [light,key]of [[e.fillLight,'fill'],[e.rimLight,'rim']])if(s[key+'FollowCamera']===false){const a=T.MathUtils.degToRad(s[key+'Azimuth']),h=T.MathUtils.degToRad(s[key+'Altitude']);light.position.copy(center).add(new T.Vector3(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h)).multiplyScalar(30));}
 }
 for(const light of [e.sun,e.fillLight,e.rimLight]){light.target.position.copy(center);if(!light.target.parent)e.scene.add(light.target);}
 for(const light of [e.sun,e.fillLight,e.rimLight]){Object.assign(light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.5,far:160});light.shadow.camera.updateProjectionMatrix();}
}

// Diffuse spill from the fixtures, independent of the sky and window light.
// One hemisphere per editor avoids adding shadow passes for ceiling panels.
const bounce={
 'local-miyaso-office-r13':[0xfff7e7,0xffecd5,1.35],
 'local-miyaso-coffee-v4':[0xffe8ca,0xffd4a7,.48],
 'local-hotel608-r7':[0xffe2b9,0xffcb91,.19],
 'local-su-store-r4':[0xfffdf6,0xfff4df,2.45],
 'local-haeonnuri-r4':[0xfff2de,0xffe4bf,1.5],
 'local-seoul-line02':[0xf6fffc,0xe6eee9,4.4]
};
function applyBounce(e,s){
 const colors=bounce[e.lightProfile];
 if(!colors){if(e.indoorBounce)e.indoorBounce.visible=false;return;}
 const lamp=e.indoorBounce??=new T.HemisphereLight();
 if(!lamp.parent)e.scene.add(lamp);
 lamp.visible=true;
 lamp.color.set(colors[0]);lamp.groundColor.set(colors[1]);
 lamp.intensity=s.indoorPower===false?0:colors[2]*(s[lampKey(e)]??1);
}
export function applyLighting(e,s){
 const natural=s.hdriNatural!==false&&s.skyPreset?.startsWith('hdri-')&&e.hdriLighting,lights=[e.sun,e.fillLight,e.rimLight];
 const day=natural&&s.skyPreset==='hdri-day'&&daylightProfile(e.lightProfile);
 if(natural&&!day){
  const gain=Math.max(0,s.hdriLight??1);
  lights.forEach((light,i)=>{const lobe=natural.lobes[i];light.color.setRGB(...(lobe?.color||[1,1,1]));light.intensity=Math.min(16,(lobe?.intensity||0)*gain*.85);light.castShadow=!!s.shadows&&light.intensity>.001;});
  // A small residual IBL approximates soft bounce; the main energy now uses
  // shadowed lights so an opaque wall no longer receives full outdoor light.
  e.scene.environmentIntensity=gain*.15;e.ambient.intensity=0;
 }else{
  e.sun.color.set(s.lightColor);e.sun.intensity=s.sun;e.sun.castShadow=s.shadows;
  e.ambient.color.set(s.ambientColor);e.ambient.intensity=s.ambient;e.ambient.groundColor.set(s.ground);
  e.fillLight.color.set(s.fillColor);e.fillLight.intensity=s.fill;e.rimLight.color.set(s.rimColor);e.rimLight.intensity=s.rim;
  e.fillLight.castShadow=e.rimLight.castShadow=false;e.scene.environmentIntensity=s.hdriLight??1;
  if(day){
   // Calibrate the HDR integral against the partly-cloudy day map. Its strongest
   // lobe lights windows, while the remaining sky cools the room's diffuse fill.
   // Enclosed interiors keep their overhead key independent of outdoor light.
   const [sun,sky]=natural.lobes;
   const gain=Math.max(0,s.hdriLight/day.hdriLight);
   if(day.shadows&&sun){
    e.sun.intensity=Math.min(16,s.sun*gain*sun.intensity/6);
    e.sun.color.multiply(new T.Color(...sun.color));
   }
   const bounce=Math.min(2,natural.mean*gain/1.15);
   const share=day.shadows?.24:.08;
   e.ambient.intensity*=1+share*(bounce-1);
   if(sky)e.ambient.color.lerp(new T.Color(...sky.color),share*bounce*.5);
  }
 }
 // Scale the evaluated rig, never the saved daylight settings.
 const t=T.MathUtils.clamp((s.night||0)/100,0,1),dusk=Math.sin(Math.PI*t);
 if(t){
  e.sun.color.lerp(new T.Color('#ff9d58'),dusk*.85).lerp(new T.Color('#95bdff'),t*t);
  e.sun.intensity*=.035+.965*(1-t)**2;
  e.ambient.intensity*=1-.74*t;
  e.ambient.color.lerp(new T.Color('#809edc'),t);
  e.ambient.groundColor.lerp(new T.Color('#514f74'),t);
  e.fillLight.intensity*=1-.89*t;e.rimLight.intensity*=1-.8*t;
  e.scene.environmentIntensity*=1-.95*t;
  if(e.scene.background?.isColor)e.scene.background.lerp(new T.Color('#111b35'),t);
 }
 const level=environmentGain(s);
 for(const source of [...lights,e.ambient])source.intensity*=level;
 e.scene.environmentIntensity*=level;
 applyBounce(e,s);
 e.renderer.toneMappingExposure=s.exposure;e.renderer.shadowMap.enabled=s.shadows;e.renderer.shadowMap.type=T.PCFShadowMap;
 setShadowQuality(e);
 lights.forEach(light=>{light.shadow.normalBias=.006;light.shadow.bias=-.00003;light.shadow.radius=natural?Math.max(2,s.shadowSoftness*2):s.shadowSoftness;});
 updateLightFrame(e,s);
}
