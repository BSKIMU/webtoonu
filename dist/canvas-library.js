import {figureModels,customFigures,defaultPerson,refreshCharacterCatalog,loadFigureModel} from './mannequin.js?v=20261031-joint-handles';
import {looks} from './wardrobe-sets.js';
import {loadOutfit} from './posefold.js';
import {elementPoint} from './canvas-coordinates.js?v=20261025-release1';

function costumes(model){
 if(!['maleA','bodychan'].includes(model))return [];
 return looks.flatMap(({id,title,styles})=>styles.map(({label,outfit})=>({
  image:id,name:[title,label].filter(Boolean).join(' · '),set:outfit
 })));
}

export function setupCanvasLibrary(anchor,insert){
 const launch=document.createElement('button'),panel=document.createElement('section');
 launch.id='canvasLibrary';launch.title='3D 소재 라이브러리';launch.setAttribute('aria-label',launch.title);
 launch.innerHTML='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2 3h4v14H2zM7 3h4v14H7zM12 4l3-1 4 13-3 1zM2 6h9M2 14h9"/></svg>';
 anchor.after(launch);
 panel.id='canvasMaterials';panel.hidden=true;panel.setAttribute('aria-label',launch.title);
 panel.innerHTML='<header><b>3D 소재</b><button aria-label="닫기">×</button></header><h4>인물</h4><div></div><h4>복장</h4><div></div><button class="paste-material">캔버스에 붙여넣기</button><small>선택한 컷에 추가하거나 소재를 캔버스로 드래그하세요.</small>';
 document.body.append(panel);
 const [models,clothes]=panel.querySelectorAll('div'),paper=document.getElementById('paper');
 let key='bodychan',outfit,dragging=false;
 function show(open){
  panel.hidden=!open;launch.setAttribute('aria-expanded',String(open));
  if(open)panel.style.top=launch.getBoundingClientRect().bottom+3+'px';
 }
 function paste(drop){
  const person=defaultPerson(key);
  if(outfit)person.outfit=structuredClone(outfit);
  show(false);
  insert(person,drop,()=>Promise.all([loadFigureModel(person.model),loadOutfit(person.outfit)]));
 }
 function card(grid,name,path,choose,active){
  const b=document.createElement('button');
  b.draggable=true;b.title=name;
  if(path){
   const img=document.createElement('img');img.src=new URL('./assets/'+path+'.png',import.meta.url);img.alt='';img.draggable=false;b.append(img);
  }
  b.append(name);grid.append(b);b.setAttribute('aria-pressed',String(active));
  b.onclick=()=>{for(const el of grid.children)el.setAttribute('aria-pressed',String(el===b));choose();};
  b.ondragstart=e=>{if(b.getAttribute('aria-pressed')!=='true')b.click();dragging=true;e.dataTransfer.setData('application/x-scroll-figure',key);e.dataTransfer.effectAllowed='copy';};
  b.ondragend=()=>dragging=false;
 }
 function wardrobe(){
  clothes.replaceChildren();
  card(clothes,'기본 소체',null,()=>outfit=null,!outfit);
  for(const {image,name,set} of costumes(key))card(clothes,name,'wardrobe/'+image,()=>outfit=set,outfit===set);
 }
 const availableModels=()=>Object.entries(figureModels).filter(([id])=>!['bodychanFit','bodykunFit'].includes(id));
 function populate(){
  models.replaceChildren();
  for(const [model,name] of availableModels()){
   const icon=customFigures.has(model)||model==='maleA'?'mixamo':model;
   card(models,name,'portraits/'+icon,()=>{if(key!==model){key=model;outfit=null;wardrobe();}},key===model);
  }
  wardrobe();
 }
 launch.onclick=()=>{show(panel.hidden);if(!panel.hidden){populate();refreshCharacterCatalog().then(()=>{if(!panel.hidden&&!dragging&&models.childElementCount!==availableModels().length)populate();});}};
 panel.querySelector('header button').onclick=()=>show(false);
 panel.querySelector('.paste-material').onclick=()=>paste();
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!launch.contains(e.target))show(false);},true);
 document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){show(false);launch.focus();e.stopPropagation();}},true);
 paper.addEventListener('dragover',e=>{if(dragging){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 paper.addEventListener('drop',e=>{
  if(!dragging)return;
  e.preventDefault();e.stopPropagation();dragging=false;
  paste({id:e.target.closest('.panel-wrap')?.dataset.id,point:elementPoint(paper,e)});
 },true);
}

export function placeFigure(scene,person,aspect){
 const [cx,cy,cz]=scene.camera,[tx,,tz]=scene.target;
 const angle=Math.atan2(cx-tx,cz-tz);
 const count=scene.people.length;
 if(scene.asset==='empty'&&(!count||scene.libraryCamera&&scene.camera.every((v,i)=>Math.abs(v-scene.libraryCamera[i])<.001))){
  const y=Math.max(person.height,...scene.people.map(p=>p.height))/200;
  const spacing=.98;
  const xs=scene.people.map(p=>p.x);
  person.x=count?Math.max(...xs)+spacing:0;
  const mid=(Math.min(person.x,...xs)+person.x)/2;
  const halfWidth=person.x-mid+.65;
  scene.camera=[mid,y,Math.max(y*2.95,halfWidth*2.55/aspect)];
  scene.libraryCamera=scene.camera.slice();
  scene.target=[mid,y,0];scene.fov=45;
 }else{
  const d=count ? .67*Math.ceil(count/2)*(count%2?1:-1):0;
  const distance=Math.min(3,Math.max(1.6,Math.hypot(cx-tx,cz-tz)));
  const base=scene.people[0]||{x:cx-distance*Math.sin(angle),z:cz-distance*Math.cos(angle)};
  Object.assign(person,{x:base.x+d*Math.cos(angle),z:base.z-d*Math.sin(angle),y:base.y||0,rotation:angle*180/Math.PI});
 }
 scene.selectedPerson=count;scene.people.push(person);
}
