import {figureModels,customFigures,defaultPerson,refreshCharacterCatalog,loadFigureModel} from './mannequin.js?v=20261031-joint-handles';
import {canChooseOutfit,looks} from './wardrobe-sets.js';
import {loadOutfit} from './posefold.js';
import {elementPoint} from './canvas-coordinates.js?v=20261025-release1';

export function setupCanvasLibrary(anchor,currentModel,insert){
 const launch=document.createElement('button'),panel=document.createElement('section');
 launch.id='canvasLibrary';launch.title='3D 소재 라이브러리';launch.setAttribute('aria-label',launch.title);
 launch.innerHTML='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2 3h4v14H2zM7 3h4v14H7zM12 4l3-1 4 13-3 1zM2 6h9M2 14h9"/></svg>';
 anchor.after(launch);
 panel.id='canvasMaterials';panel.hidden=true;panel.setAttribute('aria-label',launch.title);
 panel.innerHTML='<header><b>3D 소재</b><button aria-label="닫기">×</button></header><h4>인물</h4><div></div><h4>남성 의상 · Male A</h4><div></div><small>클릭하면 선택한 컷에, 드래그하면 놓은 컷에 적용됩니다.</small>';
 document.body.append(panel);
 const [models,clothes]=panel.querySelectorAll('div'),paper=document.getElementById('paper');
 let dragged;
 function show(open){
  panel.hidden=!open;launch.setAttribute('aria-expanded',String(open));
  if(open){
   clothes.previousElementSibling.hidden=clothes.hidden=!canChooseOutfit(currentModel());
   panel.style.top=launch.getBoundingClientRect().bottom+3+'px';
  }
 }
 function paste({model,outfit},drop){
  if(outfit&&!canChooseOutfit(currentModel()))return;
  const person=defaultPerson(model);
  if(outfit)person.outfit=structuredClone(outfit);
  show(false);
  insert(person,drop,()=>Promise.all([loadFigureModel(model),loadOutfit(person.outfit)]));
 }
 function card(grid,name,path,material){
  const b=document.createElement('button'),img=document.createElement('img');
  b.draggable=true;b.title=name;
  img.src=new URL('./assets/'+path+'.png',import.meta.url);img.alt='';img.draggable=false;
  b.append(img,name);grid.append(b);
  b.onclick=()=>paste(material);
  b.ondragstart=e=>{
   dragged=material;
   e.dataTransfer.setData('application/x-scroll-figure',material.model);
   e.dataTransfer.effectAllowed='copy';
  };
  b.ondragend=()=>dragged=null;
 }
 function populate(){
  models.replaceChildren();
  for(const [model,name] of Object.entries(figureModels)){
   if(['bodychanFit','bodykunFit'].includes(model))continue;
   const icon=customFigures.has(model)||model==='maleA'?'mixamo':model;
   card(models,name,'portraits/'+icon,{model});
  }
 }
 for(const {id,title,styles} of looks)for(const {label,outfit} of styles){
  card(clothes,[title,label].filter(Boolean).join(' · '),'wardrobe/'+id,{model:'maleA',outfit});
 }
 populate();
 launch.onclick=()=>{
  show(panel.hidden);
  if(panel.hidden)return;
  const count=models.childElementCount;
  refreshCharacterCatalog().then(()=>{if(!panel.hidden&&!dragged&&Object.keys(figureModels).filter(id=>!['bodychanFit','bodykunFit'].includes(id)).length!==count)populate();});
 };
 panel.querySelector('header button').onclick=()=>show(false);
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!launch.contains(e.target))show(false);},true);
 document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){show(false);launch.focus();e.stopPropagation();}},true);
 paper.addEventListener('dragover',e=>{if(dragged){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 paper.addEventListener('drop',e=>{
  if(!dragged)return;
  e.preventDefault();e.stopPropagation();
  // Resolve the target before the loading overlay covers the canvas.
  paste(dragged,{point:elementPoint(paper,e),cutId:e.target.closest('.panel-wrap')?.dataset.id});
  dragged=null;
 },true);
}
