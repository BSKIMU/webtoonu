// Run with Node 24 from a clean checkout, without a server or local model cache.

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

import {registerHooks} from 'node:module';
const root=new URL('../',import.meta.url);
registerHooks({resolve(s,c,n){if(s==='three')return {url:new URL('dist/vendor/three.module.js',root).href,shortCircuit:true};if(s.startsWith('three/addons/'))return {url:new URL('dist/vendor/addons/'+s.slice(13),root).href,shortCircuit:true};const r=n(s,c);if(r.url.startsWith('file:')){const u=new URL(r.url);u.search='';return {...r,url:u.href};}return r;}});
const BaseRequest=globalThis.Request;globalThis.Request=class extends BaseRequest{constructor(url,init){super(new URL(typeof url==='string'?url:url.url,'http://localhost'),init);}};
const nativeFetch=globalThis.fetch;
globalThis.fetch=async input=>{
 const raw=typeof input==='string'?input:input.href||input.url;
 if(raw.startsWith('data:'))return nativeFetch(input);
 const p=new URL(raw,'http://localhost').pathname;
 if(p==='/api/character-library/catalog')return Response.json({available:true,entries:[]});
 const b=await readFile(new URL('dist/'+(p.includes('/dist/')?p.split('/dist/').at(-1):p.slice(1)),root));
 return new Response(b,{headers:{'Content-Length':b.length}});
};
globalThis.ProgressEvent=class{constructor(t,v){Object.assign(this,v);}};
globalThis.self=globalThis;
const T=await import('three'),{loadMannequin,mannequin,defaultPerson}=await import('../dist/mannequin.js'),{loadPoseLab,PoseLabMotion}=await import('../dist/pose-lab-motion.js');
await loadMannequin([]);
const controller=await loadPoseLab();
const {loadOutfit,updateOutfit}=await import('../dist/posefold.js');

const {looks,matchLook}=await import('../dist/wardrobe-sets.js');
const {syncCloth}=await import('../dist/cloth-cel.js');
for(const file of ['color.png','rough.png','normal.png','panels.bin','waist.bin','rise.json']){
 assert((await readFile(new URL('../dist/assets/posefold/'+file,import.meta.url))).length>0);
}
for(const [i,look] of looks.entries()){
 assert((await readFile(new URL('../dist/assets/wardrobe/'+look.id+'.png',import.meta.url))).length>0);
 for(const {outfit} of look.styles){
  assert.equal(matchLook(outfit),i);
  await loadOutfit(outfit);
  const p={...defaultPerson('maleA'),pose:'stand',outfit};
  const g=mannequin(p,0),motion=new PoseLabMotion(controller,g,p);
  const e={figures:new T.Group(),sun:new T.DirectionalLight(),ambient:new T.HemisphereLight(),fillLight:new T.DirectionalLight(),state:{look:{clothCel:true}}};
  e.figures.add(g);syncCloth(e);
  motion.idleWeight=0;
  for(const name of ['walk','run']){
   const poses=new Set(),changes=new Set();
   for(const t of [.1,.35,.55,.8]){
    motion.sampleCut(name,t);g.updateMatrixWorld(true);
    updateOutfit(g,g.userData.foldPhase);
    poses.add(g.userData.motionRig.bones.LeftLeg.quaternion.toArray().join());
    let panels=0,key='',cloth=false;
    g.traverseVisible(o=>{
     if(!o.isMesh||!/^PoseFold |^Tailor /.test(o.name))return;
     panels++;
     const a=o.geometry.attributes;
     assert(a.position.array.every(Number.isFinite));
     if(a.clothBend){assert(a.clothBend.array.every(Number.isFinite));key+=a.clothBend.array.slice(0,25).join();}
     if(o.isSkinnedMesh){
      const v=o.getVertexPosition(0,new T.Vector3());
      assert(v.toArray().every(Number.isFinite));
      if(o.name==='Tailor coat'){cloth=true;key+=v.toArray().join();}
     }
    });
    assert(panels>0);
    if(i>=2)assert(cloth,'missing tailored coat');
    changes.add(key);
   }
   assert.equal(poses.size,4);
   assert(changes.size>1,'cloth must change during '+name);
  }
  e.state.look.clothCel=false;syncCloth(e);
  console.log('PASS',look.id,outfit.top,outfit.topColor,'walk/run');
 }
}
