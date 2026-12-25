import * as T from 'three';
import {lampKey} from './background-lighting.js';

// Keep placement transforms on the original meshes. Animate their parents so
// applying lighting, poses or material edits cannot reset the moving parts.
export function prepareActions(e,source){
 const nodes=[],entries=new Map(),bindings=new Map(),stations=new Map();
 source.updateWorldMatrix(true,true);
 source.traverse(o=>nodes.push(o));
 const saved=(e.state.partOpen??={})[e.state.asset]??={};
 const custom=e.state.partTypes?.[e.state.asset]||{};
 function register(id,objects,mode,pivot,axis='x',travel=1){
  const group=new T.Group(),parent=objects[0].parent;
  const index=parent.children.indexOf(objects[0]);
  group.position.copy(parent.worldToLocal(pivot.clone()));parent.add(group);
  const base=group.position.clone();
  for(const o of objects){group.attach(o);bindings.set(o,id);}
  parent.children.splice(parent.children.indexOf(group),1);
  parent.children.splice(index,0,group);
  const fabric=mode==='fabric';
  const set=t=>{
   if(fabric)group.scale[axis]=1-.86*t;
   else if(mode==='slide')group.position[axis]=base[axis]+travel*t;
   else group.rotation.y=travel*t;
   group.updateWorldMatrix(true,true);
  };
  set(+!!saved[id]);
  if(!entries.has(id))entries.set(id,{fabric,parts:[],value:+!!saved[id]});
  entries.get(id).parts.push(set);
  if(fabric)group.userData.noCollision=true;
  else{
   const box=new T.Box3();
   group.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(group.matrixWorld.clone().invert().multiply(o.matrixWorld)));
   });
   const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
   group.userData.dynamicDoor={spec:{width:size.x,height:size.y,depth:size.z},collisionCenter:()=>group.localToWorld(center.clone())};
  }
 }
 const name=o=>o.userData?.name||o.name||'';
 const box=o=>new T.Box3().setFromObject(o),mid=o=>box(o).getCenter(new T.Vector3());
 const hotel=e.lightProfile==='local-hotel608-r7';
 for(const [i,o] of nodes.entries()){
  const n=name(o),id='part-'+i;
  if(!n||e.villa?.handles.some(h=>h.root===o)||o.userData.villaPart||bindings.has(o)||bindings.has(o.parent)||/커튼|curtain/i.test(name(o.parent||{}))||o.userData.scrollDoor||o.userData.scrollDoorLeaf)continue;
  if(n==='DoorPivot'){
   register(id,[o],'hinge',o.getWorldPosition(new T.Vector3()),'x',-1.5);
  }else if(hotel&&/^현관.*객실문/.test(n)){
   register(id,[o,...nodes.filter(a=>/^현관.*(카드.*도어록|도어뷰어)/.test(name(a)))],'hinge',new T.Vector3(-1.01,0,13.32),'z',1.53);
  }else if(hotel&&/^욕실.*출입문/.test(n)){
   register(id,[o],'hinge',new T.Vector3(-3.38,0,12.21),'x',1.52);
  }else if(/^(스테인리스 문짝|승강장 가동문)/.test(n)){
   const train=n.startsWith('스테'),center=mid(o);
   // Line 2 is authored at the platform with the near leaves retracted.
   // Train and platform panels have different travel but one opening centre.
   if(Math.abs(o.position.z-(train?1.5:1.766))<.03){
    const x=o.position.x,car=Math.round(x/20)*20;
    const opening=car+Math.round((x-car-2.45)/4.9)*4.9+2.45;
    const side=Math.sign(x-opening),key='station-'+opening.toFixed(2);
    const pieces=nodes.filter(a=>a!==o&&a.parent===o.parent&&a.position.distanceTo(o.position)<.002);
    register(key,[o,...pieces],'slide',center,'x',opening-x+side*(train ? .337 : .458));
    stations.set(key,source.worldToLocal(new T.Vector3(opening,1.04,1.67)));
    continue;
   }
   const pair=nodes.find(a=>a!==o&&name(a).startsWith(train?'스테인리스 문짝':'승강장 가동문')&&
    Math.abs(mid(a).z-center.z)<.08&&mid(a).distanceTo(center)<(train ? .8 : 1.05));
   const pieces=train?nodes.filter(a=>name(a).startsWith('문짝 마감')&&a.position.distanceTo(o.position)<.01&&a.parent===o.parent):[];
   if(pair)register('pair-'+Math.min(i,nodes.indexOf(pair)),[o,...pieces],'slide',center,'x',(center.x<mid(pair).x?-1:1)*(train ? .68 : .91));
  }else if(/자동문.*정문/.test(n)){
   register('main-entry',[o],'slide',mid(o),'x',n.endsWith('우')?1.26:-1.26);
  }else if(/커튼(?!월)|curtain/i.test(n)&&!/rail|track|rod|레일만/i.test(n)){
   const cloth=o.children.filter(c=>c.isMesh&&/wool|lining|privacy|cotton|eucalyptus|jade|비취/i.test(c.material?.name));
   if(!cloth.length&&!o.isMesh&&o.children.length>1)continue;
   const moving=cloth.length?cloth:[o],b=box(moving[0]),p=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
   const axis=size.x>size.z?'x':'z';
   p[axis]=/right|우측/i.test(n)?b.max[axis]:b.min[axis];
   register(hotel?'hotel-curtains':id,moving,'fabric',p,axis);
  }else if(/^(?:door(?:leaf)?|문짝|여닫이문|출입문|현관문|방문|욕실문)(?:[._ -]?\d+)?$/i.test(n)){
   const b=box(o),size=b.getSize(new T.Vector3()),p=b.getCenter(new T.Vector3());
   if(size.y<1.6||size.y>2.8||Math.min(size.x,size.z)>.32||Math.max(size.x,size.z)>1.55)continue;
   const axis=size.x>size.z?'x':'z';p[axis]=b.min[axis];register(id,[o],'hinge',p,axis,1.51);
  }
 }
 const assignable=new Map();
 for(const [i,o] of nodes.entries()){
  if(!o.isMesh)continue;
  let p=o;
  while(p&&!bindings.has(p)&&!p.userData.villaPart&&!p.userData.scrollDoor)p=p.parent;
  if(p)continue;
  const id='mesh-'+i,type=custom[id];assignable.set(o,id);
  if(!['left','right','slide','fabric'].includes(type))continue;
  const b=box(o),size=b.getSize(new T.Vector3()),pivot=b.getCenter(new T.Vector3());
  const axis=size.x>=size.z?'x':'z';
  pivot[axis]=type==='right'?b.max[axis]:b.min[axis];
  register(id,[o],type,pivot,axis,type==='slide'?size[axis]:type==='right'?-1.52:1.52);
 }
 function nearby(pos){
  let nearest,limit=1.85;
  for(const [id,v] of stations){
   const d=source.localToWorld(v.clone()).distanceTo(pos);
   if(d<limit){nearest=id;limit=d;}
  }
  return nearest;
 }
 return {bindings,entries,saved,assignable,nearby};
}

export function setupPartPicker(e){
 const list=e.advanced.objectList,label=document.createElement('label'),select=document.createElement('select');select.id='partAction';
 label.append('E키 동작',select);list.after(label);
 for(const [value,name] of [['','지정 안 함'],['left','여닫이 · 첫 번째 끝'],['right','여닫이 · 반대쪽 끝'],['slide','미닫이'],['fabric','커튼']])select.add(new Option(name,value));
 const current=()=>e.direct?.assignable.get(e.advanced.meshes[e.advanced.selected]);
 const sync=()=>{
  const id=current();label.hidden=!e.direct;select.disabled=!id;
  select.value=e.state?.partTypes?.[e.state.asset]?.[id]||'';
 };
 e.advanced.syncPartPicker=sync;e.advanced.inputs.push(sync);
 select.onchange=async()=>{
  const id=current();if(!id||e.loading)return;
  const types=(e.state.partTypes??={})[e.state.asset]??={};
  e.movement.stop();delete e.direct.saved[id];
  if(select.value)types[id]=select.value;else delete types[id];
  const index=e.advanced.selected;
  select.disabled=true;
  await e.buildEnvironment();
  e.advanced.selected=index;list.value=String(index);e.advanced.objectFields();sync();e.queueLive();
 };
}

function toggleLamp(e,group){
 const rig=e.updateIndoor,s=e.advanced.settings();
 const key=lampKey(e);
 const powered=s.indoorPower!==false&&s[key]>0;
 const on=!powered||s.lampOff.includes(group);
 if(rig.groups.length){
  const off=new Set(powered?s.lampOff:rig.groups);
  if(on)off.delete(group);else off.add(group);
  s.lampOff=[...off];
  s.indoorPower=off.size<rig.groups.length;
 }else s.indoorPower=on;
 if(on&&!s[key])s[key]=1;
 const shading=e.previewLoop.shading;
 if(shading.mode==='solid'){shading.mode='sky';shading.sync();}
 const targets=new Map();
 if(e.indoorBounce)targets.set(e.indoorBounce,'intensity');
 if(rig.cabin)targets.set(rig.cabin,'value');
 e.environment.traverse(o=>{
  if(o.isLight)targets.set(o,'intensity');
  if(o.material?.emissive&&o.material.emissive.getHex())targets.set(o.material,'emissiveIntensity');
 });
 const changes=Array.from(targets,([o,k])=>({o,k,from:o[k]}));
 e.advanced.applySky(s);
 const changed=changes.filter(c=>(c.to=c.o[c.k])!==c.from);
 const start=performance.now();
 function fade(now){
  if(e.lampFade!==fade)return;
  const t=T.MathUtils.smoothstep(now-start,0,190);
  for(const {o,k,from,to} of changed){
   o[k]=T.MathUtils.lerp(from,to,t);
   if(o.isLight&&key==='indoorLamps'&&o!==e.indoorBounce)o.visible=t<1||to>0;
  }
  e.invalidate();
  if(t<1)requestAnimationFrame(fade);else e.lampFade=null;
 }
 e.lampFade=fade;fade(start);
 e.advanced.sync();e.queueLive();
 return on;
}

// A distant recessed lamp can be only one or two pixels high in a cut.
// Test nearby rays on lamp meshes first, then reject occluded candidates.
function nearbyLamp(e,ray,x,y,r){
 const rig=e.updateIndoor;
 if(!rig||rig.groups.length||!rig.bindings.size)return;
 const fixtures=[...rig.bindings.keys()];
 for(const [dx,dy] of [[0,3],[0,-3],[3,0],[-3,0],[0,6],[0,-6]]){
  ray.setFromCamera(new T.Vector2((x+dx-r.left)*2/r.width-1,1-(y+dy-r.top)*2/r.height),e.camera);
  const lamp=ray.intersectObjects(fixtures,false).find(hit=>rig.pick(hit)&&visibleSurface(hit));
  if(!lamp)continue;
  const front=ray.intersectObject(e.environment,true).find(hit=>visibleSurface(hit)&&
   (!hit.object.material?.transparent||hit.object.material.opacity>.5));
  if(!front||lamp.distance<=front.distance+.025)return rig.pick(lamp);
 }
}
function visibleSurface(hit){
 if(!hit.object.isMesh||hit.object.userData.contiEdge)return false;
 for(let o=hit.object;o;o=o.parent)if(!o.visible)return false;
 return true;
}
export function installDirectActions(e){
 const view=document.getElementById('sceneView'),surface=e.renderer.domElement;
 const label=document.createElement('span');label.hidden=true;
 label.style.cssText='position:absolute;bottom:18px;left:50%;transform:translateX(-50%);padding:5px 10px;background:#18232cdd;color:white;font-size:12px;pointer-events:none;z-index:6;white-space:nowrap';
 view.append(label);
 let selected=null,start=null,notice;
 function clear(){clearTimeout(notice);selected=null;label.hidden=true;}
 e.resetActions=()=>{clear();e.direct=null;e.lampFade=null;};
 view.addEventListener('pointerdown',ev=>{
  start=ev.button===0&&[view,surface].includes(ev.target)?[ev.clientX,ev.clientY]:null;
 },true);
 view.addEventListener('pointerup',ev=>{
  if(!start||ev.button!==0)return;
  const [x,y]=start;start=null;clear();
  if(Math.hypot(x-ev.clientX,y-ev.clientY)>5||e.loading)return;
  const r=surface.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),e.camera);
  const plain=!ev.altKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.metaKey;
  function switchLight(group){
   const on=toggleLamp(e,group);
   label.textContent=group+' 조명 · '+(on?'켬':'끔');label.hidden=false;
   notice=setTimeout(clear,1100);
   surface.focus({preventScroll:true});
  }
  for(const hit of ray.intersectObject(e.environment,true)){
   if(!visibleSurface(hit))continue;
   const group=e.updateIndoor?.pick(hit);
   if(group&&plain)return switchLight(group);
   for(let o=hit.object;o;o=o.parent){
    const part=e.villa?.handles.find(h=>h.root===o),id=e.direct?.bindings.get(o);
    const door=e.doors.items.find(d=>o===d.leaf||o===d.handle||o===d.hinge);
    if(part||door||id){
     selected={part,door,id};label.hidden=false;
     label.textContent=(part?.fabric||e.direct?.entries.get(id)?.fabric?'커튼':'문')+'  ·  E 열기 / 닫기';
     surface.focus({preventScroll:true});return;
    }
   }
   if(!hit.object.material?.transparent||hit.object.material.opacity>.5)break;
  }
  const near=plain&&nearbyLamp(e,ray,x,y,r);
  if(near)switchLight(near);
 },true);
 document.addEventListener('keydown',ev=>{
  if(!e.isOpen||e.loading||ev.ctrlKey||ev.metaKey||ev.altKey||ev.isComposing||
   ev.target.closest('input,select,textarea,[contenteditable=true]')||document.querySelector('dialog[open]:not(#sceneDialog)'))return;
  if(ev.code==='Escape'){clear();return;}
  if(ev.code!=='KeyE')return;
  let action=selected;
  if(!action&&e.direct){
   const feet=e.movement?.active&&e.movement.physics?.feet;
   const id=e.direct.nearby(feet?feet.clone().add(new T.Vector3(0,1,0)):e.camera.position);
   if(id)action={id};
  }
  if(!action)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  if(ev.repeat)return;
  const {part,door,id}=action;
  if(part){e.villa.toggle(part.id);return;}
  const rig=e.direct,item=rig?.entries.get(id),token=e.rebuildToken;
  const motion=door||item;
  if(!motion)return;
  const from=door?door.data.angle:item.value,open=!(motion.goal??(door?door.open:!!rig.saved[id]));
  const to=open?(door&&door.data.kind!=='sliding'?Math.PI/2:1):0;
  motion.goal=open;
  if(item)rig.saved[id]=open;
  const start=performance.now(),duration=(item?.fabric?975:630)/1.5;
  cancelAnimationFrame(motion.animation);
  function step(now){
   if(e.rebuildToken!==token||!e.isOpen)return;
   const t=T.MathUtils.smoothstep(now-start,0,duration),v=T.MathUtils.lerp(from,to,t);
   if(door)door.setAngle(v);else{item.value=v;for(const apply of item.parts)apply(v);}
   e.movement?.physics?.syncDoors();e.invalidate();
   if(t<1)motion.animation=requestAnimationFrame(step);
   else{delete motion.goal;e.queueLive();}
  }
  motion.animation=requestAnimationFrame(step);
 },true);
}
