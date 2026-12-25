// Store only lighting controls. Camera, material overrides and hidden objects belong to the cut.
const keys='lampLevel lampOff indoorPower environmentPower environmentLevel night sun ambient lightColor ambientColor ground azimuth altitude shadows shadowFocus shadowSoftness fill fillColor rim rimColor fillFollowCamera rimFollowCamera fillAzimuth fillAltitude rimAzimuth rimAltitude skyPreset hdriNatural manualSun hdriLight skyRotation hdriBrightness exposure glassOpacity hotelBake hotelLamps cafeDaylight cafeLamps indoorLamps'.split(' ');
// Glass opacity also changes material transparency and shadow casting.
export const isLightingControl=key=>key!=='glassOpacity'&&keys.includes(key);
const cafe='local-miyaso-coffee-v4';
// World-fixed daylight and indirect bounce. Keep a single shadow caster in
// sunlit rooms, and limit outdoor reflections in the enclosed train.
function day(values){
 const rotation=values.azimuth-56;
 return {
  skyPreset:'hdri-day',hdriNatural:true,manualSun:false,hdriBrightness:1,
  skyRotation:rotation < -180 ? rotation+360 : rotation,
  shadows:true,shadowSoftness:3,shadowFocus:8,
  fillFollowCamera:false,fillColor:'#e6efff',fillAltitude:24,
  rimFollowCamera:false,rimColor:'#ffeedb',rimAltitude:32,rimAzimuth:145,rim:.18,
  ...values
 };
}
const presets=new Map([
 ['local-seodam-station-r15',['서담역 R15 · 거리와 상가',day({
  night:0,azimuth:-43,altitude:48.25,sun:3.32,lightColor:'#ffecd1',shadowFocus:36,shadowSoftness:2,
  ambient:1.54,ambientColor:'#e7f2ff',ground:'#ddd4c9',fill:0,fillAzimuth:45,rim:0,
  hdriLight:.23,exposure:1.32,glassOpacity:.093
 })]],
 ['local-seodam-villa',['서담빌라 · 201호 자연광',day({
  night:0,azimuth:-19,altitude:32,sun:5.7,lightColor:'#ffebcc',shadowFocus:5,shadowSoftness:1.5,
  ambient:1.03,ambientColor:'#e5efff',ground:'#e2ceaf',fill:.32,fillAzimuth:7,rim:.09,
  hdriLight:.16,exposure:1.12,glassOpacity:.085,indoorLamps:1
 })]],
 ['local-su-store-r4',['SU 편의점 · 출입구 채광과 매장등',day({
  azimuth:-29,altitude:20,sun:3.9,lightColor:'#fff0db',shadowFocus:10,
  ambient:.72,ambientColor:'#f5faff',ground:'#d8d4ca',fill:.6,fillAzimuth:-35,
  hdriLight:.12,exposure:1.15,glassOpacity:.15,indoorLamps:1
 })]],
 ['local-haeonnuri-r4',['해온누리 · 접수대와 병동',day({
  azimuth:22,altitude:17,sun:3.6,lightColor:'#fff5e5',shadowFocus:10,
  ambient:.68,ambientColor:'#f4faff',ground:'#d6dadb',fill:.43,fillAzimuth:83,
  hdriLight:.1,exposure:.89,glassOpacity:.12,indoorLamps:1
 })]],
 ['local-seoul-line02',['2호선 · 객실과 승강장 조명',day({
  azimuth:8,altitude:76,sun:.25,lightColor:'#f7fbff',shadows:false,
  ambient:.35,ambientColor:'#f4f9ff',ground:'#c5cfd6',
  fill:.14,fillAzimuth:91,rim:.09,rimAzimuth:-90,rimAltitude:23,
  hdriLight:.025,exposure:1.42,glassOpacity:.16,indoorLamps:1
 })]],
 ['local-miyaso-office-r13',['회사 · 창가와 리셉션',day({
  azimuth:-82,altitude:36,sun:2.7,lightColor:'#fff1df',
  ambient:1.48,ambientColor:'#f3f8ff',ground:'#dad4cc',fill:.48,fillAzimuth:62,
  hdriLight:.19,exposure:1.68,glassOpacity:.12,indoorLamps:1
 })]],
 [cafe,['카페 · 창가와 펜던트등',day({
  sun:5,lightColor:'#ffe6c6',azimuth:-25,altitude:20,shadowFocus:7,
  ambient:1.28,ambientColor:'#fff1e1',ground:'#d9b895',
  fill:.5,fillColor:'#fff6eb',fillAzimuth:85,fillAltitude:22,
  rim:.25,rimAzimuth:8,exposure:1.03,hdriLight:.24,glassOpacity:.08,cafeDaylight:1.2,cafeLamps:1.25
 })]],
 ['local-hotel608-r7',['호텔 608 · 커튼 채광과 무드등',day({
  azimuth:-76,altitude:34,sun:1.35,lightColor:'#ffebcb',
  ambient:.66,ambientColor:'#ffe1af',ground:'#dcb480',fill:.16,fillAzimuth:-42,rim:.12,
  hdriLight:.075,exposure:.94,hotelBake:1.03,hotelLamps:1.8
 })]],
 ['local-miyaso-school',['고등학교 · 측면 창 채광',day({indoorLamps:1,
  sun:6.4,lightColor:'#ffedcd',ambient:1.6,ambientColor:'#f7faff',
  fill:.48,fillAzimuth:-65,fillAltitude:18,azimuth:-63.435,altitude:24.095,
  shadowSoftness:2,ground:'#dbcdb8',hdriLight:.21,exposure:1.03,glassOpacity:.08
 })]],
 ['local-korean-classroom',['한국 교실',{sun:3.3,ambient:1.7,fill:.55,azimuth:-90,altitude:30,ground:'#d4c9bc',exposure:1.1}]],
 ['local-tea-time',['티 타임',{ambient:1.7,ambientColor:'#fff2dc',ground:'#dbbda2',sun:2.6,fill:.5,lightColor:'#ffe7c4'}]],
 ['school-corridor',['학교 복도',{ambient:1.6,fill:.5,sun:3.5,azimuth:90,altitude:35}]],
 ['room',['스튜디오',{sun:2.8,ambient:1.5,fill:.55,shadowFocus:6}]],
 ['castle',['성문',{sun:3.7,ambient:1.3,azimuth:-48,altitude:42,shadowFocus:18}]],
 ['interaction-room',['상호작용 연습실',{ambient:1.8,fill:.6,shadowFocus:6}]],
 ['stair-room',['계단 연습실',{ambient:1.6,fill:.45,azimuth:-40,shadowFocus:7}]]
]);
export function daylightProfile(profile){
 const values=presets.get(profile)?.[1];
 return values?.skyPreset==='hdri-day'?values:null;
}
export const lampKey=e=>e.updateCafe?'cafeLamps':e.updateHotel?'hotelLamps':'indoorLamps';
export const environmentGain=s=>s.environmentPower===false?0:s.environmentLevel??1;
export function fixtureSettings(s){
 const windowLight=environmentGain(s)*(.035+.965*(1-(s.night||0)/100)**2);
 return {...s,cafeDaylight:s.cafeDaylight*windowLight,hotelBake:s.hotelBake*windowLight,
  ...(s.indoorPower===false?{indoorLamps:0,hotelLamps:0,cafeLamps:0}:{})};
}
export const modelDaylight=profile=>({...daylightProfile(profile)});
export function lightingProfile(asset,root){
 if(presets.has(asset))return asset;
 if(root?.getObjectByName('seodam-villa'))return 'local-seodam-villa';
 if(root?.getObjectByName('Seoul_Line02_CityHall'))return 'local-seoul-line02';
 // The exported cafe has the same nodes even after a GLB import assigns a new ID.
 if(root?.getObjectByName('01_Floor')&&root.getObjectByName('07_Brew')&&root.getObjectByName('Street_Tree_01'))return cafe;
 return asset;
}
export const profileName=id=>presets.get(id)?.[0]||'기본';
export const isCafe=id=>id===cafe;
const pick=look=>Object.fromEntries(keys.filter(k=>look[k]!==undefined).map(k=>[k,look[k]]));
export function setBackgroundLighting(state,profile,defaults,reset=false){
 const id=state.asset,previous=state.lightAsset;
 if(!reset&&previous===id)return;
 const saved=state.backgroundLights??={};
 if(previous&&previous!==id)saved['id:'+previous]=pick(state.look||{});
 // Older cuts stored a complete copy of the general defaults, even untouched ones.
 const initial=previous===undefined&&state.look&&pick(state.look);
 const customized=initial&&Object.entries(initial).some(([key,value])=>
  Array.isArray(value)?value.length>0:value!==defaults[key]);
 const values=reset?null:customized?initial:saved['id:'+id];
 const preset=presets.get(profile)?.[1];
 state.look={...state.look,...pick(defaults),manualSun:false,...preset,...values};
 state.lightAsset=id;
}
