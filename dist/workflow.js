import {setupAppearance} from './appearance.js';
const $=id=>document.getElementById(id);

export function setupWorkflow({setTool,getTool,selectedCut,startSceneCut,splitScroll,hideDock,sceneWorkspace,openScene,flush,layout,toast}){
 const body=document.body,dock=$('sceneDialog'),nav=document.createElement('nav');
 nav.id='workflow';
 const create=document.createElement('button');
 create.type='button';create.id='createSceneCut';create.dataset.toolOrder='scene-cut';
 create.title='3D 컷 생성';create.setAttribute('aria-label',create.title);
 create.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="M10 2 2 6.5v9L10 20l8-4.5v-9ZM2 6.5l8 4.5 8-4.5M10 11v9"/><path stroke="var(--panel,#d6e1e8)" stroke-width="5" d="M18 13v10m-5-5h10"/><path stroke-width="2" d="M18 13v10m-5-5h10"/></svg>';
 create.onclick=()=>{if(dock.hidden)return;flush();if(!body.classList.contains('page-mode'))return $('addCut').click();sceneWorkspace.restore();startSceneCut();};
 $('toolPalette').append(create);
 nav.setAttribute('aria-label','작업 단계');
 const stages={rough:'러프 스케치',cuts:'컷 나누기',scene:'3D 배치',finish:'작화'};
 const last={rough:'draw',finish:'draw',cuts:'select'};
 let stage='rough',previous='rough',full=false;
 const cancel=setupScrollSplit(selectedCut,splitScroll,toast);
 const splitBar=document.createElement('div'),splitHome=$('splitCut').parentElement;
 splitBar.id='scrollCutActions';
 function show(next){
  if(next!==stage)cancel();
  stage=next;
  body.dataset.workflowStage=stage;
  document.dispatchEvent(new Event('workflow-change'));
  if(full)delete body.dataset.stage;
  else body.dataset.stage=stage;
  const host=!full&&stage==='cuts'?splitBar:splitHome;
  if($('splitCut').parentElement!==host)host.append($('splitCut'),$('scrollSplit'));
  for(const button of nav.querySelectorAll('[data-step]')){
   button.setAttribute('aria-pressed',String(button.dataset.step===stage));
   button.hidden=full;
  }
  $('allTools').textContent=full?'간편 UI':'전체 UI';
  requestAnimationFrame(()=>{
   layout();
   if(full||stage!=='cuts'||body.classList.contains('page-mode'))return;
   const viewport=$('viewport'),paper=$('paper').getBoundingClientRect();
   const left=viewport.getBoundingClientRect().left;
   if(paper.width<=viewport.clientWidth&&(paper.left<left||paper.right>left+viewport.clientWidth)){
    viewport.scrollLeft+=paper.left-left-(viewport.clientWidth-paper.width)/2;
   }
  });
 }
 function switchTo(next){
  if(next===stage){
   if(stage==='scene')sceneWorkspace.restore();
   else if(stage==='rough'&&document.body.classList.contains('page-mode'))$('pageSketch').click();
   return;
  }
  if(next==='scene'){
   previous=stage;
   setTool('select');
   openScene();
   return;
  }
  if(!dock.hidden){flush();hideDock();}
  show(next);
  if(next==='rough'&&body.classList.contains('page-mode')){$('pageSketch').click();return;}
  if(next==='finish'&&selectedCut()?.pageBase){
   const c=selectedCut(),ink=c.paintLayers.find(l=>!c.roughLayerIds?.includes(l.id)&&!l.locked&&l.visible!==false);
   if(ink)c.activeLayer=ink.id;
  }
  setTool(last[next]);
  if(next==='cuts'&&selectedCut()?.pageBase&&!document.querySelector('#paper .panel-wrap:not(.page-base)'))$('quickRect').click();
 }
 for(const [key,label] of Object.entries(stages)){
  const button=document.createElement('button');
  button.dataset.step=key;
  button.textContent=label;
  button.onclick=()=>switchTo(key);
  nav.append(button);
 }
 const toggle=document.createElement('button');
 toggle.id='allTools';
 toggle.onclick=()=>{full=!full;show(stage);};
 nav.append(toggle);
 document.querySelector('.command-bar').prepend(nav,splitBar);
 new MutationObserver(()=>{
  if(!dock.hidden&&stage!=='scene'){previous=stage;show('scene');}
  else if(dock.hidden&&stage==='scene'){show(previous);if(!full)setTool(last[previous]);}
 }).observe(dock,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('tool-change',()=>{
  cancel();
  const tool=getTool();
  if(stage==='scene')return;
  if(['text','balloon','airbrush','fill','eyedropper','wand'].includes(tool))show('finish');
  else if(stage==='cuts'&&!['select','pan'].includes(tool))show('rough');
  if(stage!=='cuts')last[stage]=tool;
 });
 setupAppearance();setupSidePanels();
 show(stage);
}

function setupScrollSplit(selectedCut,splitScroll,toast){
 const trigger=$('splitCut'),box=document.createElement('div');
 box.id='scrollSplit';
 box.innerHTML='<label>드래그 후 더블클릭<input type="range" min="160" aria-label="분할 위치"></label><output></output><div class="two"><button class="primary">적용</button><button>취소</button></div>';
 trigger.textContent='드래그 분할';
 trigger.after(box);
 const slider=box.querySelector('input'),[apply,cancel]=box.querySelectorAll('button');
 const overlay=document.createElement('div');
 overlay.className='scroll-split-guide';
 overlay.innerHTML='<span></span>';
 let cut=null;
 function clear(){
  cut=null;overlay.remove();box.hidden=true;trigger.hidden=false;
 }
 function update(){
  const y=+slider.value;
  overlay.style.setProperty('--split',100*y/cut.height+'%');
  overlay.firstChild.textContent=Math.round(100*y/cut.height)+'%';
  box.querySelector('output').textContent='위 '+y+' px · 아래 '+(cut.height-y)+' px';
 }
 function track(e){
  if(!cut||e.type==='pointermove'&&!overlay.hasPointerCapture(e.pointerId))return;
  if(e.type==='pointerdown'){
   if(e.button!==0||e.detail>1)return;
   overlay.setPointerCapture(e.pointerId);
   e.stopPropagation();e.preventDefault();return;
  }
  e.stopPropagation();e.preventDefault();
  const rect=overlay.getBoundingClientRect();
  slider.value=Math.round((e.clientY-rect.top)*cut.height/rect.height);
  update();
 }
 overlay.onpointerdown=overlay.onpointermove=track;
 overlay.ondblclick=e=>{e.stopPropagation();apply.click();};
 slider.oninput=update;
 cancel.onclick=clear;
 apply.onclick=()=>{
  const valid=cut&&cut===selectedCut()&&cut.height===+slider.max+160;
  clear();
  if(valid)splitScroll(+slider.value);
 };
 trigger.onclick=()=>{
  if(document.body.classList.contains('page-mode'))return $('frameSplit').click();
  const target=selectedCut(),wrap=document.querySelector('.panel-wrap.selected');
  if(!target||!wrap||target.height<320)return toast('높이가 320px 이상인 컷을 선택하세요.');
  cut=target;
  slider.max=cut.height-160;slider.value=Math.floor(cut.height/2);
  box.hidden=false;trigger.hidden=true;wrap.append(overlay);update();
 };
 new MutationObserver(()=>{
  if(cut&&(!overlay.isConnected||cut!==selectedCut()||cut.height!==+slider.max+160))clear();
 }).observe($('paper'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 document.addEventListener('keydown',e=>{if(cut&&e.key==='Escape')clear();});
 clear();
 return clear;
}

function setupSidePanels(){
 const layer=$('layerPanel'),actions=layer.querySelector('.layer-actions');
 const more=document.createElement('button');
 more.textContent='⋯';more.title='레이어 속성 · 가이드 · 표시색';
 more.setAttribute('aria-label',more.title);
 more.setAttribute('aria-expanded','false');
 more.onclick=()=>more.setAttribute('aria-expanded',String(layer.classList.toggle('show-options')));
 const clip=document.createElement('button');
 clip.textContent='↳';clip.title='클리핑 기준 레이어';clip.setAttribute('aria-label',clip.title);
 clip.onclick=()=>{
  if(!layer.classList.contains('show-options'))more.click();
  layer.querySelector('.coloring-layer-controls').open=true;
  $('paintClip').focus();$('paintClip').scrollIntoView({block:'nearest'});
 };
 const add=$('newPaintLayer');
 add.title='새 레이어';add.setAttribute('aria-label',add.title);add.textContent='＋';
 actions.append(clip,more);
 const tabs=document.createElement('nav'),pane=document.createElement('div');
 tabs.id='propertySwitch';tabs.setAttribute('aria-label','우측 패널');
 tabs.innerHTML='<button>레이어</button><button>3D 속성</button>';
 pane.id='sideProperties';pane.className='scene-controls';
 const [layers,properties]=tabs.children;
 const rail=$('rightPaletteDock');
 rail.append(pane);layer.querySelector('.palette-grip').append(tabs);
 let controls=null;
 function select(show){
  rail.classList.toggle('show-properties',show);
  properties.setAttribute('aria-pressed',String(show));
  layers.setAttribute('aria-pressed',String(!show));
  pane.hidden=!show;
 }
 layers.onclick=()=>select(false);
 properties.onclick=()=>select(true);
 const dialog=$('sceneDialog');
 function sync(){
  const target=dialog.querySelector('.scene-controls');
  const enabled=!dialog.hidden&&
   !document.body.classList.contains('scene-maximized')&&target?.querySelector('.scene-tabs')&&rail.offsetWidth;
  if(enabled&&!controls){
   controls=target;
   const strip=controls.querySelector('.scene-tabs');
   strip.detailPane=pane;
   for(const item of [...controls.children])if(item!==strip)pane.append(item);
   strip.addEventListener('click',properties.onclick);
   document.body.classList.add('side-inspector');
   document.dispatchEvent(new Event('palette-context-change'));
   select(true);
  }else if(!enabled&&controls){
   const strip=controls.querySelector('.scene-tabs');
   strip.removeEventListener('click',properties.onclick);
   delete strip.detailPane;
   controls.append(...pane.children);controls=null;
   document.body.classList.remove('side-inspector');
   document.dispatchEvent(new Event('palette-context-change'));
   select(false);
  }
  if(controls){
   const head=layer.querySelector('.palette-grip').getBoundingClientRect();
   pane.style.top=(head.bottom-rail.getBoundingClientRect().top)+'px';
  }
 }
 select(false);
 const observer=new MutationObserver(sync);
 observer.observe(document.body,{attributes:true,attributeFilter:['data-stage','class']});
 observer.observe(dialog,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true});
 const resize=new ResizeObserver(sync);
 resize.observe(layer);resize.observe(rail);
}
