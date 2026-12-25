import assert from 'node:assert/strict';
import {sceneCatalog} from '../dist/background-presets.js';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return s==='three'?{url:new URL('../dist/vendor/three.module.js',import.meta.url).href,shortCircuit:true}:next(s,c);}});
const {Group}=await import('three'),{indoorRig}=await import('../dist/indoor-lighting.js');
import {environmentGain,fixtureSettings,setBackgroundLighting,lightingProfile,modelDaylight,isLightingControl} from '../dist/background-lighting.js';
const defaults={ambient:1.1,exposure:1,cafeLamps:1,indoorLamps:0,skyPreset:null,hdriLight:1};
const cafe='local-miyaso-coffee-v4';
for(const key of ['azimuth','altitude','sun','shadowSoftness','ambient','hotelBake','indoorLamps'])assert(isLightingControl(key));
for(const key of ['glassOpacity','flat','tint','lines','roll'])assert(!isLightingControl(key));
const state={asset:cafe,look:{...defaults,hidden:[2],roll:5}};
setBackgroundLighting(state,cafe,defaults);
assert.equal(state.look.exposure,1.03);
const base={...defaults,lampOff:[],environmentPower:true,environmentLevel:1,indoorPower:true,hotelBake:1,cafeDaylight:1,hotelLamps:1};
for(const id of [cafe,'local-miyaso-office-r13','local-hotel608-r7','local-su-store-r4','local-haeonnuri-r4','local-seoul-line02']){
 const fresh={asset:id,look:structuredClone(base)};
 setBackgroundLighting(fresh,id,base);
 assert.equal(fresh.look.skyPreset,'hdri-day');
 const lamps=fixtureSettings({...fresh.look,environmentPower:false});
 assert.equal(environmentGain(lamps),0);
 assert.equal(lamps.hotelBake+lamps.cafeDaylight,0);
 const window=fixtureSettings({...fresh.look,indoorPower:false});
 assert.equal(window.indoorLamps+window.hotelLamps+window.cafeLamps,0);
 assert.equal(window.hotelBake,fresh.look.hotelBake);
 assert.equal(window.cafeDaylight,fresh.look.cafeDaylight);
 assert.equal(fixtureSettings({...fresh.look,night:100}).hotelLamps,lamps.hotelLamps);
 Object.assign(fresh.look,{environmentPower:false,environmentLevel:.6,indoorPower:false});
 fresh.asset='room';setBackgroundLighting(fresh,'room',base);
 assert(fresh.look.environmentPower&&fresh.look.indoorPower);
 fresh.asset=id;setBackgroundLighting(fresh,id,base);
 assert.equal(fresh.look.environmentLevel,.6);
 assert(!fresh.look.environmentPower&&!fresh.look.indoorPower);
 setBackgroundLighting(fresh,id,base,true);
 assert(fresh.look.environmentPower&&fresh.look.indoorPower);
}
Object.assign(state.look,{exposure:1.7,cafeLamps:.45,hdriLight:.7});
state.asset='room';
setBackgroundLighting(state,'room',defaults);
assert.equal(state.look.ambient,1.5);
assert.equal(state.look.hdriLight,1);
const copy=JSON.parse(JSON.stringify(state));
copy.asset=cafe;
setBackgroundLighting(copy,cafe,defaults);
assert.equal(copy.look.cafeLamps,.45);
assert.equal(copy.look.exposure,1.7);
assert.equal(copy.look.hdriLight,.7);
setBackgroundLighting(copy,cafe,defaults,true);
assert.equal(copy.look.cafeLamps,1.25);
assert.equal(copy.look.roll,5);
assert.deepEqual(copy.look.hidden,[2]);
const old={asset:cafe,look:{ambient:2.4,exposure:.6}};
setBackgroundLighting(old,cafe,defaults);
assert.equal(old.look.exposure,.6);
assert.equal(lightingProfile('file',{getObjectByName:n=>['01_Floor','07_Brew','Street_Tree_01'].includes(n)}),cafe);
assert.equal(lightingProfile('other'),'other');
for(const id of Object.keys(sceneCatalog)){
 const cut={asset:id};
 setBackgroundLighting(cut,id,defaults);
 const day=modelDaylight(id);
 if([cafe,'local-su-store-r4','local-haeonnuri-r4','local-miyaso-school'].includes(id)){
  assert(day.shadows&&day.altitude>0&&day.altitude<30,'Low sunlight should reach the interior');
 }
 assert.deepEqual(cut.look,{...defaults,...day});
 assert.equal(day.fillFollowCamera,false);
 assert.equal(day.rimFollowCamera,false);
 assert.ok(Math.abs((day.skyRotation+56-day.azimuth)%360)<1e-6);
 const root=new Group(),rig=indoorRig(root,id);
 assert.equal(!!rig,!!day.indoorLamps);
 if(rig){
  rig(cut.look);
  const lights=root.children.filter(o=>o.isLight);
  if(id==='local-seodam-villa'){
   assert.equal(lights.length,8);
   assert.equal(new Set(rig.groups).size,8);
   for(const group of rig.groups){
    rig({...cut.look,lampOff:[group]});
    assert.equal(lights.filter(l=>!l.visible&&l.intensity===0).length,1);
   }
   rig(cut.look);
  }else assert.ok(lights.length>0&&lights.length<=6);
  assert(lights.every(o=>o.visible&&o.intensity>0&&!o.castShadow&&(o.isPointLight||o.target.parent===root)));
  rig({indoorLamps:0});assert(lights.every(o=>!o.visible));
  rig(cut.look);assert(lights.every(o=>o.visible));
 }
 assert.equal(day.skyPreset,'hdri-day');
 assert.equal(day.hdriNatural,true);
 assert.equal(day.ambient,cut.look.ambient);
 assert.equal(day.sun,cut.look.sun);
 assert.ok(day.hdriLight>0);
 Object.assign(cut.look,day,{hdriLight:.4});
 cut.asset='room';setBackgroundLighting(cut,'room',defaults);
 cut.asset=id;setBackgroundLighting(cut,id,defaults);
 assert.equal(cut.look.hdriLight,.4);
 assert.equal(cut.look.skyPreset,'hdri-day');
 cut.look.skyPreset='hdri-night';
 setBackgroundLighting(cut,id,defaults);
 assert.equal(cut.look.skyPreset,'hdri-night');
 setBackgroundLighting(cut,id,defaults,true);
 assert.deepEqual(cut.look,{...defaults,...day});
}
console.log('PASS background lighting');

// Lighting is saved per cut. Opening a second background must not reset a night street.
const stationR15={asset:'local-seodam-station-r15'};
setBackgroundLighting(stationR15,stationR15.asset,defaults);
assert.equal(stationR15.look.night,0);
stationR15.look.night=100;
stationR15.asset='room';setBackgroundLighting(stationR15,'room',defaults);
stationR15.asset='local-seodam-station-r15';setBackgroundLighting(stationR15,stationR15.asset,defaults);
assert.equal(stationR15.look.night,100);
setBackgroundLighting(stationR15,stationR15.asset,defaults,true);
assert.equal(stationR15.look.night,0);
