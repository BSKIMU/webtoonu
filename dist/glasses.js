import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {syncCloth} from './cloth-cel.js';
import {bodyKey} from './body-fit.js';

// Measurements in the 1750 mm bind pose. Depth starts at the back of the pads.
// Each style has a different bridge and a different bend behind the ears.
const profiles={
 maleA:   {balance:true,height:1653.5,width:1,   ear:[74,1662.73,-50],bend:0,roundPad:2,round:56,classic:52.75,slim:53.1,pad:2.85},
 bodykun: {highTemple:true,height:1636,width:1.08,ear:[76,1657.85,28],bend:1,roundPad:2.2,round:138,classic:137.65,slim:137,pad:2.85},
 bodychan:{highTemple:true,height:1634,width:1.09,ear:[78,1642.1,24],bend:1,roundPad:3.3,round:124.15,classic:126.9,slim:123,pad:1.45},
 mixamo:  {height:1630,width:1.23,ear:[88.4,1644,5],bend:2,roundPad:2.2,round:119,classic:117.6,slim:119,pad:1.8}
};
// Skull bounds above the ears in the normalized 1750 mm bind pose.
// Width, depth, sagittal centre. Head bone scaling applies after placement.
const skulls={maleA:[145,182,-33],bodychan:[146,188,32],bodykun:[146,200,46],mixamo:[168,224,-3]};
// Drop at the ear line (mm) for baseball, street, star and knit.
const seat={bodychan:[15,19,18,3],mixamo:[11,14,13,1],bodykun:[3,6,5,0],maleA:[0,3,0,0]};
const caps={
 baseball:[0.9025,1.16,17.09,-6,.93],
 street:[0.9025,1.16,21.74,-17,.93],
 star:[0.96,0.96,15,7],
 sport:[1.01,.987,62,19.5]
};
export const accessories={
 glasses:{classic:'클래식',slim:'하프림',round:'라운드'},
 hat:{baseball:'베이스볼',street:'스트리트',star:'아톰 · 별',sport:'아톰 · 스포츠'}
};
function setHat(group,head,p){
 const prior=head.getObjectByName('Headwear');
 if(prior){prior.removeFromParent();prior.traverse(o=>{if(o.isMesh)o.material.dispose();});}
 const base=bodyKey(p.model),source=cache.get(p.hat);
 if(!source||!Object.hasOwn(caps,p.hat)||!skulls[base])return;
 const [width,depth,center]=skulls[base], [sx,sz,rise,offset,sy=1]=caps[p.hat];
 const cap=source.clone();
 cap.name='Headwear';

 const drop=seat[base][Object.keys(caps).indexOf(p.hat)],pitch=1+drop/90;
 const brim=sy<1?drop*.006:0;
 cap.scale.set(width/145*sx,sy*pitch,depth/182*sz);
 cap.position.set(0,1.755+(rise-5)*pitch*.001,(center+offset)*.001);
 // Keep the original brim and crown, applying only measured local clearances.
 const id=base+'-'+p.hat;
 let start=0,offsets;
 cap.traverse(o=>{
  if(!o.isMesh)return;
  const key=id+'/'+start;
  if(!fitted.has(key)){
   offsets??=atob(clearance[id]);
   const geo=o.geometry.clone(),a=geo.attributes.position,up=new T.Vector3(0,1,0),v=new T.Vector3(),dir=new T.Vector3();
   for(let i=0;i<a.count;i++){
    const shift=offsets.charCodeAt(start+i);
    if(!shift&&!brim&&p.hat!=='street'&&p.hat!=='star')continue;
    v.fromBufferAttribute(a,i).multiply(cap.scale).add(cap.position);
    v.y+=Math.max(0,v.z-(center+23)*.001)*brim;
    if(p.hat==='street'){
     const front=T.MathUtils.smoothstep(v.z-center*.001,-.075,.159);
     v.y-=(.003+.013*front)*(1-T.MathUtils.smoothstep(v.y,1.705,1.77));
     // Reduce the high central arch beyond the glasses, leaving hinge clearance.
     const tip=T.MathUtils.smoothstep(v.z-center*.001,.107,.185);
     const arch=1-T.MathUtils.smoothstep(Math.abs(v.x),0,.064);
     v.y-=tip*arch*(base==='bodychan'?.019:.009);
    }
    if(p.hat==='star')v.y-=(.006+.008*T.MathUtils.smoothstep(v.z-center*.001,-.06,.11))*(1-T.MathUtils.smoothstep(v.y,1.706,1.766));
    dir.set(v.x,Math.max(0,v.y-1.651)*.82,v.z-center*.001).normalize();
    if(sy<1)dir.lerp(up,T.MathUtils.clamp((v.z*1000-center-20)/50,0,1));
    v.addScaledVector(dir,shift*.0002).sub(cap.position).divide(cap.scale);
    a.setXYZ(i,v.x,v.y,v.z);
   }
   geo.computeBoundingSphere();geo.computeBoundingBox();
   fitted.set(key,geo);
  }
  o.geometry=fitted.get(key);
  start+=o.geometry.attributes.position.count;
  o.userData.sharedGeometry=true;o.material=o.material.clone();o.material.side=T.DoubleSide;o.castShadow=true;
 });
 cap.applyMatrix4(group.userData.eyewearBind);
 head.add(cap);
}
function roundFit(a,fit,depth,part){
 const [x,y,z]=fit.ear;
 for(let i=0;i<a.count;i++){
  const d=-a.getZ(i)*1000;
  let X=a.getX(i)*1000*fit.width,Y=a.getY(i)*1000*fit.width,Z=-d;
  if(part==='Pad')Z-=fit.roundPad;
  if(part==='Arm'||part==='Tip'){
   const t=T.MathUtils.smoothstep(d,3,96);
   X+=Math.sign(X)*(x-74*fit.width+(fit.bend===2?6:0))*t;
   Y+=(y-fit.height-3*fit.width)*t;
   Z-=t*(depth-z-94);
  }
  a.setXYZ(i,X*.001,Y*.001,Z*.001);
 }
}
const sources={
 round:new URL('./assets/glasses-round.glb',import.meta.url),
 ...Object.fromEntries(Object.keys(caps).map(id=>[id,new URL(`./assets/cap-${id}.glb?v=fit3`,import.meta.url)])),
 classic:new URL('./assets/glasses-classic.glb?v=ear2',import.meta.url),
 slim:new URL('./assets/glasses-slim.glb?v=ear2',import.meta.url)
};
let clearance;
const cache=new Map(),pending=new Map(),fitted=new Map();
export function loadGlasses(id){
 if(!Object.hasOwn(sources,id)||cache.has(id))return;
 if(!pending.has(id))pending.set(id,Promise.all([
  new GLTFLoader().loadAsync(sources[id].href),
  Object.hasOwn(caps,id)&&import('./hat-fit.js').then(module=>{clearance=module.clearance;})
 ])
  .then(([{scene}])=>cache.set(id,scene)).finally(()=>pending.delete(id)));
 return pending.get(id);
}
export function prepareGlasses(group,head,p){
 const fit=profiles[bodyKey(p.model)];
 if(!fit||!head)return;
 // Convert the neutral fit into bone space once, before any pose or head scaling.
 head.updateWorldMatrix(true,false);
 group.userData.eyewearBind=head.matrixWorld.clone().invert();
 setGlasses(group,head,p);
 setHat(group,head,p);
}
function material(part,slim){
 if(part==='Lens'||part==='Pad'){
  const lens=part==='Lens';
  return new T.MeshStandardMaterial({color:lens?0x92bfdb:0xbfc7ce,roughness:.23,transparent:true,opacity:lens?.105:.55,depthWrite:false,side:lens?T.FrontSide:T.DoubleSide});
 }
 const metal=part==='Metal';
 return new T.MeshStandardMaterial({color:metal?0xa9a29a:slim?0x525965:0x30292b,metalness:metal?.64:slim?.42:.08,roughness:metal?.32:.38,side:T.DoubleSide});
}
// Preserve the hinges and bend only the arms. Each entry describes distance
// from the bridge, source half-width, height and distance past the upper ear (mm).
const temples={
 classic:[[65,74,14,-36],[80,74.4,14.6,-21],[90,74,14,-11],[95,73,13, -6],[100,72,11.8,-1],[105,70.8,10,4],[110,69,7,8],[115,67,2,12],[120,64,-5,16],[125,62,-9,20],[135,58,-16,26]],
 slim:[[70,70,4.3,-40],[90,70,4,-20],[105,70,3.6,-5],[110,70,3.6,0],[115,70,3.3,4],[120,69.7,2.6,8],[125,69,1.6,11],[130,68.5,.6,14],[135,67.3,-2,16],[140,65.6,-6,18],[150,64,-10,21],[165,61,-14,25]]
};
function bendArms(a,fit,id,depth,part){
 const slim=id==='slim',points=temples[id],start=points[0][0];
 const [earX,earY,earZ]=fit.ear;
 for(let i=0;i<a.count;i++){
  let x=a.getX(i)*1000*fit.width,y=a.getY(i)*1000*fit.width,d=-a.getZ(i)*1000;
  const originalDepth=d;
  const lift=slim?1.8*T.MathUtils.smoothstep(d,14,28):0;
  if(slim&&part==='Pad')d+=fit.pad;
  if(slim&&part==='Metal'&&Math.abs(x)<20)d+=fit.pad*T.MathUtils.smoothstep(d,-4.5,-1.2);
  if(d>17){
   const t=Math.min(1,(d-17)/(start-17));
   let k=1;
   while(k<points.length-1&&d>points[k][0])k++;
   const l=points[k-1],r=points[k],f=Math.max(0,(d-l[0])/(r[0]-l[0]));
   const at=j=>l[j]+(r[j]-l[j])*f;
   const behind=at(3),arc=Math.max(0,behind);
   const drop=.038*arc*arc;
   const slope=Math.min(1,(d-17)/(slim?110:100));
   x+=Math.sign(x)*(earX-(fit.bend===2?0:.006)*arc*arc-at(1)*fit.width)*t;
   y+=(earY-fit.height+(slim?(fit.highTemple?5.4:4.7):2.48)-drop-at(2)*fit.width)*slope;
   const hook=!slim&&d>100;
   const run=d-100;
   d=d<start?17+(depth-earZ+behind-17)*t:depth-earZ+behind+Math.min(4,arc*.27);
   if(hook){
    // Round off the turn without flattening the cross section of the temple tip.
    const raw=a.getY(i)*1000;
    const bend=Math.min(1,run/18);
    const angle=Math.min(1.48,run*(fit.bend===1?.041:.047));
    const center=12-.315*run-.016*run*run;
    const offset=(raw-center)*fit.width*.72;
    const radius=fit.bend===1?29:23;
    const tail=Math.max(0,run-31);
    d=T.MathUtils.lerp(d,depth-earZ+radius*Math.sin(angle)+offset*Math.sin(angle)+tail*.18,bend);
    y=T.MathUtils.lerp(y,earY-fit.height+1.75-radius*(1-Math.cos(angle))+offset*Math.cos(angle)-tail,bend);
   }
  }
  // Male A has a slightly uneven bridge and ear ridge. Adjust each contact
  // locally rather than rolling the front of the frame.
  if(fit.balance){
   const front=1-T.MathUtils.smoothstep(d,12,87);
   y-=7.5*front;
   d-=(slim?5.6:8.7)*front;
   // Sweep the temples into the groove behind the helix.
   const rear=d-depth;
   const seat=T.MathUtils.smoothstep(rear,12,43)*(1-T.MathUtils.smoothstep(rear,54,73));
   
   y-=(slim?1.12:2.23)*seat;
   if(originalDepth>15&&d<99){
    const center=slim?5.55-.017*originalDepth:12.15+.032*originalDepth;
    const target=2.15+.077*d+(a.getY(i)*1000-center);
    const weight=T.MathUtils.smoothstep(originalDepth,15,28)*(1-T.MathUtils.smoothstep(d,79,99));
    y=T.MathUtils.lerp(y,target-lift*(1-T.MathUtils.smoothstep(d,15,depth-earZ)),weight);
   }
   if(slim&&rear>52)d-=4*T.MathUtils.smoothstep(rear,52,77);
   const inner=70.08+.044*(rear-44);
   x=T.MathUtils.lerp(x,Math.sign(x)*(inner+(Math.abs(x)-(slim?70:72.1))*.29),seat);

  }
  a.setXYZ(i,x*.001,(y+lift*(1-T.MathUtils.smoothstep(d,15,depth-earZ)))*.001,-d*.001);
 }
}
// One immutable buffer per head, style and part, shared across shots and poses.
function narrowFront(a,id){
 const round=id==='round',tilt=round?.082:.055;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
  // A single plane for both lenses. Fade into the original temple behind the hinge.
  const t=T.MathUtils.smoothstep(z,-.052,-.004);
  const h=round?y:y+.007;
  const width=round?.14:.075;
  const inset=Math.sign(x)*Math.max(0,Math.abs(x)-.010)*width;
  a.setXYZ(i,x-inset*t,y-t*((round?.15:.08)*h+(round?.005:0)),z+t*(h*tilt-(round?.00385:.00245)));
 }
}
function straightenTemple(a,id,part){
 if(id==='round'?!['Arm','Tip'].includes(part):part!=='Frame')return;
 // Centreline relative to the hinge. Preserve cross sections and the hook.
 const samples=id==='round'?[0,1.2,2.4,1.7,.55,-.2,-.7,-1.3,-1.7,-1.2,0]:
  id==='slim'?[0,0,1.6,.6,.3,-.6,1.25,.45,.3,0,0]:[0,0,.82,.28,.55,.32,.3,.12,0,0,0];
 for(let i=0;i<a.count;i++){
  const t=(55-1000*a.getZ(i))/10;
  if(t<=0||t>=10||Math.abs(a.getX(i))<.05)continue;
  const j=Math.floor(t);
  a.setY(i,a.getY(i)+T.MathUtils.lerp(samples[j],samples[j+1],t-j)*.001);
 }
}
function fittedGeometry(mesh,model,id){
 const key=model+'/'+id+'/'+mesh.name;
 if(!fitted.has(key)){
  const geo=mesh.geometry.clone(),fit=profiles[model];
  if(id==='round')roundFit(geo.attributes.position,fit,fit[id],mesh.material.name);
  else bendArms(geo.attributes.position,fit,id,fit[id],mesh.name);
  if(model==='maleA'&&id!=='classic')narrowFront(geo.attributes.position,id);
  if(model==='maleA')straightenTemple(geo.attributes.position,id,mesh.name);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  fitted.set(key,geo);
 }
 return fitted.get(key);
}
function setGlasses(group,head,p){
 const old=head.getObjectByName('Eyewear');
 if(old){
  old.removeFromParent();
  old.traverse(o=>{if(o.isMesh)o.material.dispose();});
 }
 const fit=profiles[bodyKey(p.model)],source=cache.get(p.glasses);
 if(!Object.hasOwn(accessories.glasses,p.glasses)||!source||!fit||!group.userData.eyewearBind)return;
 const z=fit[p.glasses],pair=source.clone();
 pair.name='Eyewear';
 pair.traverse(o=>{
  if(!o.isMesh)return;
  if(p.glasses==='round')o.name=o.material.name;
  o.geometry=fittedGeometry(o,bodyKey(p.model),p.glasses);
  o.userData.sharedGeometry=true;
  o.material=material(o.name,p.glasses==='slim');
  o.castShadow=!o.material.transparent;
 });
 pair.position.set(0,fit.height*.001,z*.001);
 pair.applyMatrix4(group.userData.eyewearBind);
 head.add(pair);
}
export function accessoryControls(editor,ui){
 const tabs=document.createElement('div');
 tabs.className='accessory-tabs';
 ui.search.before(tabs);
 const person=()=>editor.state?.people[editor.index];
 let category='glasses',ticket=0;
 const categories={glasses:'안경',hat:'모자',hands:'손 소품'};
 for(const [id,title] of Object.entries(categories)){
  const tab=document.createElement('button');
  tab.textContent=title;tab.dataset.kind=id;
  tab.onclick=()=>{category=id;ui.search.value='';ui.filter.value='';ui.cards();};
  tabs.append(tab);
 }
 const launch=ui.launch;
 function sync(){
  const p=person();
  launch.querySelector('b').textContent='▦ 소품 라이브러리';
  launch.title=[accessories.glasses[p?.glasses],accessories.hat[p?.hat]].filter(Boolean).join(' · ')||'안경 · 모자 · 손 소품';
  if(ui.libraryTab?.isOpen()&&category!=='hands')ui.cards();
 }
 async function select(key,id){
  const p=person(),token=++ticket;
  if(!p)return;
  if(id&&!cache.has(id))ui.message.textContent='불러오는 중…';
  try{await loadGlasses(id);}
  catch{if(token===ticket)ui.message.textContent='소품을 불러오지 못했습니다. 다시 선택하세요.';return;}
  if(token!==ticket||p!==person()||!editor.isOpen)return;
  const group=editor.figures.children[editor.index],head=group?.userData.motionRig?.bones.Head;
  if(!head||!group.userData.eyewearBind){ui.message.textContent='인물을 불러온 뒤 선택하세요.';return;}
  if(id)p[key]=id;else delete p[key];
  if(key==='hat')setHat(group,head,p);else setGlasses(group,head,p);
  if(editor.state.look?.clothCel)syncCloth(editor);
  sync();editor.queueLive();editor.flush();
 }
 function render(){
  for(const t of tabs.children)t.setAttribute('aria-pressed',String(t.dataset.kind===category));
  ui.filter.hidden=category!=='hands';
  if(category==='hands')return false;
  const p=person(),ok=!!p&&Object.hasOwn(profiles,bodyKey(p.model)),key=category;
  const query=ui.search.value.trim().toLowerCase();
  const items=Object.entries(accessories[key]).filter(([id,name])=>(name+' '+id+' '+categories[key]).toLowerCase().includes(query));
  ui.message.textContent=!ok?'기본 인물을 선택하세요':!items.length?'검색 결과가 없습니다.':'인물 '+(editor.index+1)+' · '+(accessories[key][p[key]]||'착용 안 함');
  for(const [id,name] of [['',categories[key]+' 벗기'],...items]){
   const card=document.createElement('button'),label=document.createElement('b');
   card.className='prop-card';card.dataset.accessory=id;card.disabled=!ok;
   card.setAttribute('aria-pressed',String(ok&&id===(p[key]||'')));
   if(id){
    const img=document.createElement('img');img.alt='';
    img.src=new URL(`./assets/gear-${id}.png`,import.meta.url).href;
    card.append(img);
   }else{
    const icon=document.createElement('span');icon.textContent='∅';card.classList.add('prop-none');card.append(icon);
   }
   label.textContent=name;card.append(label);
   card.onclick=()=>select(key,id);
   ui.grid.append(card);
  }
  return true;
 }
 return {sync,render};
}
