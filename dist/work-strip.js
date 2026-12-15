import {paintTools,pageCanvasTools} from './tool-policy.js?v=20261025-release1';

const $=id=>document.getElementById(id);
export function setupWorkStrip({getProject,selectedCut,select,checkpoint,save,redraw,refresh,overview}) {
 const bar=document.createElement('div');
 bar.id='workStrip';
 bar.innerHTML=`<strong id="workScope"></strong><select aria-label="그리기 대상" id="inkTarget"></select>
  <label>굵기 <input id="inkWidth" type="number" min=".7" max="2000" step=".1" aria-label="펜 굵기 px"></label>
  <label><input type="checkbox" id="localGuide">이 컷 3D</label>
  <label>농도 <input type="range" id="localAlpha" aria-label="이 컷 가이드 농도" max="100"><output></output></label>
  <label><input type="checkbox" id="pageGuide">페이지 전체 3D</label>
  <span id="workNav"><button id="prevFrame">앞 컷</button><button id="nextFrame">뒤 컷</button>
  <button id="pageMap">개요</button><button id="refBtn">참고</button></span>`;
 $('viewport').before(bar);
 const start=document.createElement('div');
 start.id='pageStart';
 start.innerHTML='<button>컷 그리기</button><button>이미지에서 컷 찾기</button><button>페이지에 바로 그리기</button><button aria-label="시작 안내 닫기">×</button>';
 bar.after(start);
 const dismissed=new WeakSet();
 start.onclick=e=>{
  const i=[...start.children].indexOf(e.target);
  if(i<0)return;
  dismissed.add(selectedCut());start.hidden=true;
  if(i===0)$('quickRect').click();
  if(i===1){$('recognizePanels').click();$('recognitionImport').click();}
  if(i===2)$('pageSketch').click();
 };
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<form method="dialog"><button>개요 닫기</button></form>';
 document.body.append(dialog);
 $('pageMap').onclick=async()=>{
  const p=getProject(),pg=p.pages.find(pg=>pg.id===p.activePage);
  dialog.querySelector('canvas')?.remove();
  dialog.showModal();
  const cv=await overview(pg);
  cv.style.cssText='display:block;max-height:74vh;max-width:75vw;margin:auto';
  if(dialog.open)dialog.append(cv);
 };
 setupReference();
 const target=$('inkTarget'),width=$('inkWidth'),alpha=$('localAlpha');
 const lastInk=new WeakMap();
 let choices=[],pending=false;
 function sync(){
  pending=false;
  const p=getProject(),c=selectedCut();
  bar.hidden=!c;
  if(!c){start.hidden=true;return;}
  const page=p.pages?.findIndex(pg=>pg.id===c.pageId)??-1;
  const key=p.pages?.[page]??c;
  const cuts=p.cuts.filter(x=>x.pageId===c.pageId),base=cuts.find(x=>x.pageBase);
  const frames=cuts.filter(x=>!x.pageBase);
  start.hidden=!base||frames.length>0||dismissed.has(base)||base.strokes?.length>0||base.bubbles?.length>0||base.paintLayers.some(l=>l.bitmap);
  $('pageMap').hidden=!base;
  $('frameMoveMode').hidden=!!c.pageBase||document.body.dataset.tool!=='select';
  const numbers=new Map(frames.map((frame,i)=>[frame,i]));
  const index=numbers.get(c)??-1;
  for(const [button,next] of [[$('prevFrame'),frames[index-1]],[$('nextFrame'),frames[index+1]]]){
   button.disabled=!next;
   button.title=next?next.name:'이 페이지에 해당 컷이 없습니다';
   button.onclick=()=>{if(next){select(next.id);document.querySelector('.panel-wrap.selected')?.scrollIntoView({block:'center',inline:'center'});}};
  }
  const scope=x=>x.pageBase?'페이지 전체':(numbers.get(x)+1)+'컷';
  const active=c.paintLayers.find(l=>l.id===c.activeLayer);
  const painting=paintTools.includes(document.body.dataset.tool);
  document.body.classList.toggle('page-rough',!!c.pageBase&&pageCanvasTools.includes(document.body.dataset.tool));
  const selection=active?(active.locked?'잠김':active.visible===false?'숨김':active.editMask?'마스크':c.pageBase?'컷 밖에도 그려짐':''):c.activeLayer==='text'?'말풍선':'가이드';
  $('workScope').textContent=(page>=0?page+1+'페이지 › ':'')+scope(c)+(selection?' · '+selection:'');
  choices=cuts.flatMap(cut=>cut.paintLayers.map(layer=>({cut,layer,label:scope(cut)+' › '+layer.name})));
  if(active)lastInk.set(key,active);
  const ink=active??(c.activeLayer==='text'?lastInk.get(key):null);
  const selectedIndex=choices.findIndex(item=>item.layer===ink);
  if(!active&&selectedIndex>=0)$('workScope').textContent+=' / 그리기';
  if(target.length!==choices.length+1||choices.some(({label},i)=>target.options[i+1].text!==label)){
   target.replaceChildren(new Option('그릴 레이어 선택',''),...choices.map(({label},i)=>new Option(label,i)));
   target.options[0].disabled=true;
  }
  target.selectedIndex=selectedIndex+1;
  width.parentElement.hidden=!painting;
  if(document.activeElement!==width)width.value=$('penSize').value;
  $('localGuide').checked=c.guideVisible!==false;
  $('pageGuide').checked=base?.pageGuidesVisible!==false;
  $('pageGuide').parentElement.hidden=!base;
  $('localGuide').parentElement.hidden=alpha.parentElement.hidden=!!c.pageBase;
  alpha.value=c.guideOpacity??100;
  alpha.nextElementSibling.value=alpha.value+'%';
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(sync);}}
 target.onchange=()=>{
  const item=choices[target.value];
  if(!item||!getProject().cuts.includes(item.cut)||!item.cut.paintLayers.includes(item.layer))return sync();
  item.cut.activeLayer=item.layer.id;
  select(item.cut.id);
  sync();
  if(!item.cut.pageBase){
   const frame=document.querySelector('#paper .panel-wrap.selected');
   const box=frame?.getBoundingClientRect(),view=$('viewport').getBoundingClientRect();
   if(box&&(box.bottom<=view.top||box.top>=view.bottom||box.right<=view.left||box.left>=view.right)){
    frame.scrollIntoView({block:'center',inline:'nearest'});
   }
  }
 };
 width.oninput=()=>{
  if(!width.value||!width.validity.valid)return;
  $('penSize').value=width.value;
  $('penSize').dispatchEvent(new Event('input',{bubbles:true}));
 };
 width.onblur=sync;
 $('localGuide').onchange=event=>{
  const c=selectedCut();
  checkpoint(c.name+' 가이드 표시');
  c.guideVisible=event.target.checked;
  $('cutGuideEnabled').checked=c.guideVisible;
  redraw(c);refresh();save();
 };
 $('pageGuide').onchange=()=>{
  const eye=document.querySelector('#layerRows input[aria-label="3D 가이드 표시"]');
  if(eye)eye.click();
  sync();
 };
 alpha.oninput=()=>{
  $('guideOpacity').value=alpha.value;
  $('guideOpacity').oninput();
  alpha.nextElementSibling.value=alpha.value+'%';
 };
 alpha.onchange=()=>{$('guideOpacity').onchange();refresh();};
 new MutationObserver(schedule).observe($('activeLayerBadge'),{childList:true});
 new MutationObserver(()=>{if(document.activeElement!==width)width.value=$('penSize').value;}).observe($('brushSizeValue'),{childList:true});
 document.addEventListener('tool-change',()=>{
  if(paintTools.includes(document.body.dataset.tool)&&selectedCut()?.activeLayer==='text'){
   sync();
   if(target.selectedIndex>0)target.onchange();
  }
  schedule();
 });
 schedule();
}

function setupReference(){
 const file=document.createElement('input'),img=new Image(),controls=document.createElement('div');
 file.type='file';file.accept='image/png,image/jpeg,image/webp';
 controls.id='referenceTools';controls.hidden=true;
 controls.innerHTML='<button>참고 변경</button><label>크기 <input type="range" min="10" max="230" value="50"></label><label>가로 <input type="range" min="-100" max="100" value="0"></label><label>세로 <input type="range" min="-100" max="100" value="0"></label><label>농도 <input type="range" value="40"></label><button>닫기</button>';
 img.id='traceReference';img.alt='참고 이미지 · 내보내기 제외';img.hidden=true;
 $('workStrip').after(controls);
 const clip=document.createElement('div');
 clip.id='referenceClip';clip.append(img);
 $('viewport').parentElement.append(clip);
 const [size,x,y,opacity]=controls.querySelectorAll('input');
 function update(){
  const v=$('viewport'),parent=clip.offsetParent;
  if(!parent||img.hidden)return;
  const r=v.getBoundingClientRect(),b=parent.getBoundingClientRect();
  Object.assign(clip.style,{left:r.left-b.left+'px',top:r.top-b.top+'px',width:r.width+'px',height:r.height+'px'});
  Object.assign(img.style,{
   objectFit:'contain',opacity:opacity.value/100,objectPosition:'center',transformOrigin:'center',
   transform:'translate('+x.value+'%,'+y.value+'%) scale('+size.value/100+')'});
 }
 function show(on){controls.hidden=clip.hidden=img.hidden=!on;update();}
 $('refBtn').onclick=()=>img.src?show(img.hidden):file.click();
 controls.firstChild.onclick=()=>file.click();
 controls.lastChild.onclick=()=>show(false);
 controls.oninput=update;
 file.onchange=()=>{
  if(!file.files.length)return;
  if(img.src)URL.revokeObjectURL(img.src);
  img.src=URL.createObjectURL(file.files[0]);file.value='';show(true);
 };
 new ResizeObserver(update).observe($('viewport'));
}
