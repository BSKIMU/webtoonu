import {sceneLibraryTabs} from './scene-library-tabs.js';
import {figureModels,defaultPerson,customFigures,refreshCharacterCatalog,loadFigureModel} from './mannequin.js?v=20261031-joint-handles';

import {loadOutfit} from './posefold.js';
import {casual} from './wardrobe-sets.js';
export const maleOutfit=()=>({...casual});
export function baseOutfit(key){
 if(key==='maleA'||key==='bodychan')return maleOutfit();
}
export async function addFigure(editor,key,outfit=baseOutfit(key)){
 const state=editor.state,person=defaultPerson(key);
 if(!editor.isOpen||editor.loading)return;
 editor.movement.stop();
 if(outfit)person.outfit=outfit;
 await Promise.all([loadFigureModel(key),loadOutfit(person.outfit)]);
 if(editor.state!==state||!editor.isOpen||editor.loading)return;
 const current=state.people[editor.index];
 if(current){
  // Keep the pair at the same camera depth, including in a side view.
  const right=editor.camera.position.clone().set(1,0,0).applyQuaternion(editor.camera.quaternion);
  right.y=0;
  if(right.lengthSq()<1e-6)right.set(1,0,0);
  right.normalize();
  const reach=current.pose==='fitting'&&!current.motionPose?(current.height||175)*.0031:0;
  const gap=Math.max(.58,((current.height||175)+person.height)*.00175)+reach;
  for(let i=0;i<=state.people.length*2;i++){
   const d=gap*(1+(i>>1))*(i%2?-1:1);
   Object.assign(person,{x:(current.x??0)+d*right.x,y:current.y??0,z:(current.z??0)+d*right.z});
   if(state.people.every(other=>Math.hypot(person.x-other.x,person.z-other.z)>=gap*.95))break;
  }
 }
 state.people.push(person);editor.index=state.people.length-1;
 editor.updatePeople();editor.gizmo.selectPerson(editor.index);editor.flush();
}
export function setupFigurePicker(editor){
 const trigger=document.getElementById('addPerson'),view=document.getElementById('sceneView'),panel=document.createElement('section');
 panel.className='figure-picker';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','인물 가이드 선택');panel.id='figurePicker';trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
 const heading=document.createElement('header'),title=document.createElement('b'),close=document.createElement('button');title.textContent='인물 가이드';close.textContent='×';close.setAttribute('aria-label','인물 선택 닫기');heading.append(title,close);panel.append(heading);
 const grid=document.createElement('div');grid.className='figure-picker-grid';panel.append(grid);
 function populate(){grid.replaceChildren();for(const [key,name]of Object.entries({maleA:figureModels.maleA,...figureModels})){
  const card=document.createElement('button'),img=document.createElement('img'),label=document.createElement('b'),hint=document.createElement('small');
  card.className='figure-card';card.setAttribute('aria-label',name+' 인물 추가');img.src=new URL(`./assets/portraits/${customFigures.has(key)||key==='maleA'?'mixamo':key.replace(/Fit$/,'')}.png`,import.meta.url).href;img.alt=customFigures.has(key)?'사용자 캐릭터 표시 아이콘':'';img.loading='lazy';label.textContent=name;hint.textContent=customFigures.has(key)?'내 캐릭터 · 로컬':key==='mixamo'?'동작 · 175 cm':key==='maleA'?'반팔 · 데님 190 cm':key.startsWith('bodykun')?'180 cm':'165 cm';card.append(img,label,hint);grid.append(card);
  card.onclick=async()=>{if(!editor.isOpen||editor.loading)return;editor.movement.stop();card.disabled=true;try{await addFigure(editor,key);hide();}catch(error){note.textContent=error.message;}finally{card.disabled=false;}};
 }}populate();
 const note=document.createElement('p');note.textContent='인물을 선택하면 현재 장면에 추가합니다.';panel.append(note);view.append(panel);
 const library=sceneLibraryTabs(editor).host;
 function place(){
  if(panel.hidden)return;
  const w=view.clientWidth,h=view.clientHeight;
  let right=52,top=50,width=Math.min(350,w-64),height=h-58;
  if(library&&!library.hidden){
   const x=library.offsetLeft,y=library.offsetTop;
   const room=Math.max(x,w-x-library.offsetWidth);
   if(room>=225){
    width=Math.min(width,room-16);
    right=x===room?w-x+8:8;
   }else{
    const edge=Math.floor(h*.48);
    const max=Math.max(80,edge-y)+'px';if(library.style.maxHeight!==max)library.style.maxHeight=max;
    top=edge+8;right=8;height=h-top-8;width=Math.min(350,w-16);
   }
  }
  Object.assign(panel.style,{top:top+'px',right:right+'px',width:width+'px',maxHeight:height+'px',overflow:'auto'});
 }
 if(library){
  new MutationObserver(()=>{if(!panel.hidden)place();}).observe(library,{attributes:true,attributeFilter:['hidden','style']});
  new ResizeObserver(place).observe(view);
 }
 function hide(focus=true){if(panel.hidden)return;panel.hidden=true;if(library)library.style.maxHeight="";trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true});}
 trigger.onclick=async()=>{if(!editor.isOpen||editor.loading)return;if(!panel.hidden){hide();return;}editor.fly?.finish(true);panel.hidden=false;place();trigger.setAttribute('aria-expanded','true');populate();grid.querySelector('button').focus({preventScroll:true});await refreshCharacterCatalog();if(!panel.hidden)populate();};
 close.onclick=()=>hide();document.addEventListener('pointerdown',e=>{if(view.contains(e.target)&&!panel.contains(e.target)&&!library?.contains(e.target)&&!e.target.closest('button'))hide(false);},true);
 panel.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();hide();}if(e.code==='Tab'){const buttons=[...panel.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.shiftKey&&i===0||!e.shiftKey&&i===buttons.length-1){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}}});
 return {close:()=>hide(false)};
}
