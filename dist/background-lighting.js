// Store only lighting controls. Camera, material overrides and hidden objects belong to the cut.
const keys='sun ambient lightColor ambientColor ground azimuth altitude shadows shadowFocus shadowSoftness fill fillColor rim rimColor fillFollowCamera rimFollowCamera fillAzimuth fillAltitude rimAzimuth rimAltitude skyPreset hdriNatural manualSun hdriLight skyRotation hdriBrightness exposure glassOpacity hotelBake hotelLamps cafeDaylight cafeLamps'.split(' ');
const cafe='local-miyaso-coffee-v4';
const presets=new Map([
 ['local-miyaso-office-r13',['미야소 회사',{sun:2.4,ambient:2.05,fill:.7,azimuth:-82,altitude:36,ground:'#dfd6cb',ambientColor:'#fff8ee',lightColor:'#fff1df',exposure:1.05,glassOpacity:.12}]],
 [cafe,['미야소 커피',{
  sun:3.5,lightColor:'#ffe5bf',azimuth:74,altitude:32,shadowFocus:7,shadowSoftness:3,
  ambient:1.4,ambientColor:'#ffebd2',ground:'#d9b895',
  fill:.55,fillColor:'#fff6eb',fillFollowCamera:false,fillAzimuth:85,fillAltitude:22,
  rim:.3,rimFollowCamera:false,rimAzimuth:8,exposure:.8,glassOpacity:.08
 }]],
 ['local-hotel608-r7',['호텔 608',{ambient:.74,sun:1.45,fill:.16,rim:.12,ground:'#dcb480',ambientColor:'#ffe1af',lightColor:'#ffebcb',hotelBake:1.03,hotelLamps:1.65}]],
 ['local-miyaso-school',['미야소고등학교',{sun:6.8,lightColor:'#ffedcd',ambient:1.75,ambientColor:'#fff9ef',fill:.48,fillFollowCamera:false,fillAzimuth:-65,fillAltitude:18,azimuth:-63.435,altitude:24.095,shadowFocus:8,shadowSoftness:2,ground:'#dbcdb8',exposure:1.04,glassOpacity:.08}]],
 ['local-korean-classroom',['한국 교실',{sun:3.3,ambient:1.7,fill:.55,azimuth:-90,altitude:30,ground:'#d4c9bc',exposure:1.1}]],
 ['local-tea-time',['티 타임',{ambient:1.7,ambientColor:'#fff2dc',ground:'#dbbda2',sun:2.6,fill:.5,lightColor:'#ffe7c4'}]],
 ['school-corridor',['학교 복도',{ambient:1.6,fill:.5,sun:3.5,azimuth:90,altitude:35}]],
 ['room',['스튜디오',{sun:2.8,ambient:1.5,fill:.55,shadowFocus:6}]],
 ['castle',['성문',{sun:3.7,ambient:1.3,azimuth:-48,altitude:42,shadowFocus:18}]],
 ['interaction-room',['상호작용 연습실',{ambient:1.8,fill:.6,shadowFocus:6}]],
 ['stair-room',['계단 연습실',{ambient:1.6,fill:.45,azimuth:-40,shadowFocus:7}]]
]);
export function modelDaylight(profile){
 if(!['local-miyaso-office-r13',cafe,'local-hotel608-r7','local-miyaso-school'].includes(profile))return {};
 return {...presets.get(profile)[1],hdriNatural:false,hdriLight:profile==='local-hotel608-r7'?.09:.22,shadows:true};
}
export function lightingProfile(asset,root){
 if(presets.has(asset))return asset;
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
 const customized=initial&&Object.entries(initial).some(([key,value])=>value!==defaults[key]);
 const values=reset?null:customized?initial:saved['id:'+id];
 state.look={...state.look,...pick(defaults),manualSun:false,...presets.get(profile)?.[1],...modelDaylight(profile),...values};
 state.lightAsset=id;
}
