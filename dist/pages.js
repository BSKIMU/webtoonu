import {numberNewLayers} from './layer-names.js?v=20261025-release1';
import {setupFramePicker} from './frame-picker.js?v=20261025-release1';
import {pageCanvasTools} from './tool-policy.js?v=20261025-release1';

import {setupPageDocuments} from './page-documents-ui.js?v=20261025-release1';
import {pageName,placeNewBodyPage} from './page-documents.js?v=20261025-release1';
import {setupNewCanvas} from './new-canvas.js?v=20261025-release1';
import {setupPublication} from './publication-manager.js?v=20261025-release1';
import {comicGuides,appendComicGuides,drawFolio,printRegion,MAX_PAGES,MAX_CUTS} from './comic-format.js?v=20261025-release1';
import {pageStack} from './page-layer-stack.js?v=20261028-guide3';
import {toolIcon} from './tool-icons.js?v=20261025-release1';
import {elementPoint,rasterScale} from './canvas-coordinates.js?v=20261025-release1';

import {eyeIcon} from './eye-icon.js?v=20261025-release1';
import {resizeCutBounds,guideRect} from './frame-geometry.js?v=20261025-release1';
import {drawOutsideBalloons,splitBalloons} from './balloon-render.js?v=20261025-release1';
import {splitFrame} from './frame-split.js?v=20261025-release1';
import {seedFigure} from './mannequin.js?v=20261031-joint-handles';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const frameOrder=(a,b)=>(a.pageBase?(a.onTop?1:-1):0)-(b.pageBase?(b.onTop?1:-1):0);
export function maskFrame(ctx,c,w,h){if(!c.frame?.path||c.frame.clip===false)return;ctx.save();ctx.globalCompositeOperation='destination-in';ctx.beginPath();c.frame.path.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.closePath();ctx.fill();ctx.restore();}
export function paintFrame(ctx,c,w,h){
 if(c.pageBase||c.frame?.visible===false)return;
 const f=c.frame||{},line=(f.size??(c.scene?.people?.length?3:2))*w/(c.widthPixels||w);
 ctx.save();ctx.strokeStyle=f.color||'#303730';ctx.lineWidth=Math.max(.5,line);ctx.lineJoin='round';if(f.path){ctx.beginPath();f.path.forEach(([x,y],i)=>i?ctx.lineTo(clamp(x*w,line/2,w-line/2),clamp(y*h,line/2,h-line/2)):ctx.moveTo(clamp(x*w,line/2,w-line/2),clamp(y*h,line/2,h-line/2)));ctx.closePath();ctx.stroke();}else ctx.strokeRect(line/2,line/2,w-line,h-line);
 ctx.globalCompositeOperation='destination-out';ctx.lineCap='round';ctx.lineJoin='round';
 for(const path of f.erased||[]){ctx.lineWidth=path.size*w;ctx.beginPath();path.points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.stroke();}
 ctx.restore();
}
export function setupPages(api){
 const {getProject,getSelected,getZoom,blankCut,select,setSelected,render,save,checkpoint,drawCut,bindCanvas,toast,closeScene,showDock}=api;
 const newCanvas=setupNewCanvas(api.create,toast);
 const publication=setupPublication({...api,makePage,jump,renderPage,getEditingView:()=>documents.state.active});
 const overview=document.createElement('aside');overview.id='pageOverview';overview.hidden=true;overview.innerHTML='<div class="page-head"><b>전체 페이지</b><span id="pageCountLabel"></span></div><div class="page-actions"><button id="pageAdd" title="빈 페이지 추가">＋</button><button id="pagePrev" title="현재 페이지를 앞으로">↑</button><button id="pageNext" title="현재 페이지를 뒤로">↓</button></div><div id="pageThumbnails"></div>';document.querySelector('aside.left').after(overview);
 const bar=document.createElement('div');bar.id='frameTools';bar.hidden=true;bar.innerHTML='<b id="activePageLabel"></b><button id="pageSketch" title="페이지 러프 작성">✎ 러프</button><button id="frameCreate">▣ 컷 그리기</button><button id="frameErase">⌫ 테두리 지우기</button><label>선 <input id="frameSize" type="number" min="1" max="40" value="4" aria-label="컷 테두리 굵기"></label><input id="frameColor" type="color" value="#303730" aria-label="컷 테두리 색상"><button id="frameRestore">테두리 복원</button><label><input id="frameVisible" type="checkbox" checked> 테두리</label>'; $('viewport').before(bar);const geometry=document.createElement('details');geometry.className='frame-geometry';geometry.innerHTML='<summary>컷 영역 · 이동 / 크기</summary><div class=two><label>X px<input id=frameX type=number min=0></label><label>Y px<input id=frameY type=number min=0></label><label>폭 px<input id=frameW type=number min=80></label><label>높이 px<input id=frameH type=number min=160 max=5000></label></div>';bar.append(geometry);for(const id of ['frameX','frameY','frameW','frameH'])$(id).onchange=()=>{const c=getSelected(),p=getProject();if(!c||c.pageBase)return;checkpoint();const w=clamp(+$('frameW').value||80,80,p.width),h=clamp(+$('frameH').value||160,160,Math.min(5000,p.pageHeight));Object.assign(c,resizeCutBounds(c,p.width,{w,h,x:clamp(+$('frameX').value||0,0,p.width-w),y:clamp(+$('frameY').value||0,0,p.pageHeight-h)}));render();save();api.refreshScene?.();};
 const documents=setupPageDocuments({getProject,jump,renderPage});
 const paperSetup=document.createElement('button');
 paperSetup.id='paperSetup';
 paperSetup.type='button';
 paperSetup.title='웹툰·만화 용지 설정 (원고당 1회)';
 paperSetup.setAttribute('aria-label','웹툰·만화 용지 설정');
 paperSetup.setAttribute('aria-haspopup','dialog');
 paperSetup.setAttribute('aria-controls','newWebtoon');
 paperSetup.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M10 2h4l.6 2.6 1.8.8 2.3-1.5 2.8 2.8L20 9l.8 1.8L23 11v3l-2.6.6-.8 1.8 1.5 2.3-2.8 2.8L16 20l-1.8.8L14 23h-4l-.6-2.6-1.8-.8-2.3 1.5-2.8-2.8L4 16l-.8-1.8L1 14v-4l2.6-.6.8-1.8-1.5-2.3 2.8-2.8L8 4l1.8-.8Z"/><circle cx="12" cy="12" r="3.5"/></svg>';
 $('pageSurface').append(paperSetup);
 paperSetup.onclick=()=>{
  const project=getProject();
  if(!project.pages)newCanvas.open(config=>api.applyPaper(project,config));
 };
 const guides=document.createElement('button');guides.id='comicGuidesToggle';guides.textContent='재단선 · 여백';guides.hidden=true;guides.title='출판만화 안내선 표시 / 숨기기 (출력 제외)';bar.append(guides);guides.onclick=()=>{const p=getProject();if(!p.comic)return;checkpoint();p.comic.showGuides=p.comic.showGuides===false;render();save();};
 const idle=document.createElement('div');idle.id='pageSceneIdle';idle.innerHTML='<span>◇</span><h3>컷과 연결되는 3D 장면</h3><p>페이지에서 컷을 그린 다음<br>컷을 선택하여 배경과 인물을 배치하세요.</p>'; $('sceneDialog').append(idle);idle.hidden=true;
 let sceneFrame=false,mode=null,drag=null,overlay=null,poly=[],thumbTimer,thumbEpoch=0;
 const shape=document.createElement('select');shape.id='frameKind';shape.setAttribute('aria-label','컷 작성 도구');shape.innerHTML='<option value=rect>직사각형 컷</option><option value=poly>꺾은선 컷</option><option value=pen>컷 테두리 펜</option>';$('frameCreate').after(shape);const extras=document.createElement('div');extras.className='frame-extras';extras.innerHTML='<label><input id=frameFill type=checkbox>컷 안쪽 흰색 채우기</label><label><input id=frameClip type=checkbox checked>컷 밖 마스크</label><button id=frameFinish>꺾은선 완료 ↵</button><button id=frameFront>컷 앞으로</button><button id=frameBack>컷 뒤로</button><label><input id=pageForeground type=checkbox>페이지 러프를 컷 위에</label>';bar.append(extras);shape.onchange=()=>{setMode(null);$('frameCreate').click();};setupFramePicker(shape);$('frameFinish').onclick=()=>finishPath(poly);$('frameFill').onchange=()=>{if(!getSelected()?.pageBase)frameChange(f=>f.fill=$('frameFill').checked);};$('frameClip').onchange=()=>{if(!getSelected()?.pageBase)frameChange(f=>f.clip=$('frameClip').checked);};$('pageForeground').onchange=()=>{checkpoint();base().onTop=$('pageForeground').checked;const stack=pageStack(getProject());stack.order.splice(stack.order.indexOf('rough'),1);stack.order.splice(base().onTop?stack.order.length:0,0,'rough');render();save();};for(const [id,front]of [['frameFront',true],['frameBack',false]])$(id).onclick=()=>{const p=getProject(),c=getSelected();if(!c||c.pageBase)return;checkpoint();p.cuts.splice(p.cuts.indexOf(c),1);front?p.cuts.push(c):p.cuts.unshift(c);render();save();};
 function showPath(points){if(!overlay){overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');overlay.classList.add('new-frame-path');overlay.setAttribute('viewBox',`0 0 ${getProject().width} ${getProject().pageHeight}`);overlay.innerHTML='<path/>';$('paper').append(overlay);}const path=overlay.querySelector('path');path.setAttribute('d',points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' ')+' Z');path.setAttribute('stroke-width',2/getZoom());}
 function finishPath(points){if(points.length<3)return;const area=Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;if(area<1000){toast('면적이 있는 닫힌 컷을 그려주세요.');return;}const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.floor(Math.min(...xs)),y=Math.floor(Math.min(...ys)),w=Math.ceil(Math.max(...xs))-x,h=Math.ceil(Math.max(...ys))-y;if(w<80||h<160||h>5000){toast('컷은 폭 80px 이상, 높이 160–5000px로 그려주세요.');return;}const path=points.map(p=>[(p[0]-x)/w,(p[1]-y)/h]);addFrame({x,y,w,h},path);}
 document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||!mode)return;if(e.key==='Escape'){setMode(null);e.preventDefault();}if(e.key==='Enter'&&poly.length){e.preventDefault();finishPath(poly);}});$('paper').addEventListener('dblclick',e=>{if(mode==='split'){
  e.preventDefault();e.stopImmediatePropagation();
  const rect=splitPreview?.getBoundingClientRect();
  if(rect&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom)$('applyFrameSplit').click();
  return;
 }if(mode==='create'&&shape.value!=='poly'){
  e.preventDefault();e.stopImmediatePropagation();setMode(null);api.setTool('select');hint.textContent='컷을 선택하세요.';return;
 }if(mode==='create'&&shape.value==='poly'){e.preventDefault();e.stopImmediatePropagation();finishPath(poly);}},true);
 const currentPage=()=>getProject().pages?.find(p=>p.id===getProject().activePage)||getProject().pages?.[0];
 const pageCuts=id=>getProject().cuts.filter(c=>c.pageId===id).sort(frameOrder);
 function setMode(m){if(m!=='create')sceneFrame=false; $('createSceneCut')?.setAttribute('aria-pressed',String(sceneFrame));if(m!=='split'){clearSplit();splitOptions.hidden=true;}if(m!==mode){poly=[];overlay?.remove();overlay=null;drag=null;}mode=m;document.querySelectorAll('#frameTools button,#cutPanel button').forEach(b=>b.classList.toggle('active',(m==='create'&&(sceneFrame?b.id==='quickSceneRect':['frameCreate','toolbarCreateCut','quickRect'].includes(b.id)))||(m==='erase'&&b.id==='frameErase')));$('paper').classList.toggle('frame-drawing',!!m);}
 function base(){return pageCuts(currentPage()?.id).find(c=>c.pageBase);}
 function jump(id,fraction=0,keepView=false){api.flushScene?.();if(!keepView)documents.state.open(getProject(),id,false);closeScene();getProject().activePage=id;setSelected(pageCuts(id).find(c=>c.pageBase)?.id);setMode(null);render();$('viewport').scrollTop=0;save();api.hideDock();requestAnimationFrame(()=>{$('viewport').dispatchEvent(new CustomEvent('canvas-home',{detail:{y:Math.max(0,fraction*getProject().pageHeight*getZoom()-$('viewport').clientHeight/2)}}));});}
 function makePage(p){const pg={id:crypto.randomUUID()};p.pages.push(pg);const c=blankCut();Object.assign(c,{name:'페이지 러프',pageBase:true,onTop:true,pageId:pg.id,x:0,y:0,width:100,height:p.pageHeight,gap:0,frame:{visible:false}});p.cuts.push(c);return pg;}
 $('pageAdd').onclick=()=>{const p=getProject();if(p.pages.length>=MAX_PAGES)return toast('페이지는 200장까지 추가할 수 있습니다.');checkpoint();const pg=makePage(p);placeNewBodyPage(p,pg,p.activePage);jump(pg.id);};
 for(const [id,d]of [['pagePrev',-1],['pageNext',1]])$(id).onclick=()=>{const p=getProject(),i=p.pages.findIndex(pg=>pg.id===p.activePage),j=i+d;if(j<0||j>=p.pages.length)return;checkpoint();[p.pages[i],p.pages[j]]=[p.pages[j],p.pages[i]];render();save();};
 $('pageSketch').onclick=()=>{const stack=pageStack(getProject());if(stack?.base.roughLayerIds?.length)stack.base.activeLayer=stack.base.roughLayerIds[0];if(base().roughVisible===false){checkpoint();base().roughVisible=true;render();save();}setMode(null);closeScene();select(base().id);api.setTool('draw');api.hideDock();};
 const createShortcut=document.createElement('button');createShortcut.id='toolbarCreateCut';createShortcut.innerHTML=toolIcon('frame')+'<span>컷 테두리</span>';createShortcut.title='드래그해서 컷 테두리 그리기';createShortcut.onclick=()=>$('quickRect').click();$('pageSketch').before(createShortcut);
 const roughEye=document.createElement('button');roughEye.id='pageRoughVisibility';roughEye.className='rough-eye';roughEye.title='페이지 러프 표시 / 숨기기';roughEye.setAttribute('aria-label','페이지 러프 표시');$('pageSketch').after(roughEye);
 roughEye.onclick=()=>{const c=base();if(!c)return;checkpoint();c.roughVisible=c.roughVisible===false;if(!c.roughVisible&&getSelected()?.pageBase)api.setTool('select');render();save();};
 $('frameCreate').onclick=()=>{api.setTool('select');setMode(mode==='create'?null:'create');toast(shape.value==='poly'?'꼭짓점을 클릭하고 Enter 또는 더블클릭으로 완성하세요. Esc: 취소':shape.value==='pen'?'자유롭게 드래그하세요. 펜을 놓으면 테두리가 닫힙니다.':'드래그해 컷을 만드세요. Shift: 정사각형');};
 $('frameErase').onclick=()=>{api.setTool('select');setMode(mode==='erase'?null:'erase');toast('테두리를 드래그해서 지웁니다. 선화와 배경은 유지됩니다.');};
 function frameChange(fn){const c=getSelected();if(!c||c.pageBase)return toast('먼저 컷을 선택하세요.');checkpoint();c.frame??={};fn(c.frame);const cv=$('paper').querySelector(`[data-id="${c.id}"] canvas`);if(cv)drawCut(c,cv);save();}
 $('frameSize').onchange=()=>frameChange(f=>f.size=clamp(+$('frameSize').value,1,40));$('frameColor').onchange=()=>frameChange(f=>f.color=$('frameColor').value);$('frameVisible').onchange=()=>frameChange(f=>f.visible=$('frameVisible').checked);$('frameRestore').onclick=()=>frameChange(f=>{f.erased=[];f.visible=true;});
 function addFrame(rect,path,figure=false){if(figure)sceneFrame=false;const p=getProject(),pg=currentPage();if(p.cuts.length>=MAX_CUTS)return toast('프로젝트는 2000개 영역까지 지원합니다.');checkpoint();api.flushScene?.();const selected=getSelected();
  const hasScene=c=>c&&!c.pageBase&&(c.scene?.people?.length||c.scene?.asset&&c.scene.asset!=='empty');
  const previous=sceneFrame?(hasScene(selected)?selected:p.cuts.findLast(c=>c.pageId===pg.id&&hasScene(c))||p.cuts.findLast(hasScene)):null;
  const c=blankCut(sceneFrame?(previous?.scene||p.defaultScene):undefined);
  if(sceneFrame){
   c.paintLayers=[];c.activeLayer='guide';
  }
  Object.assign(c,{guideVisible:sceneFrame,pageId:pg.id,x:rect.x,y:rect.y,width:rect.w/p.width*100,height:rect.h,gap:0,name:`컷 ${p.cuts.filter(c=>!c.pageBase).length+1}`,frame:{size:+$('frameSize').value,color:$('frameColor').value,visible:true,erased:[],path,fill:$('frameFill').checked,clip:$('frameClip').checked}});if(figure){
   c.frame.visible=false;c.frame.fill=false;c.paintLayers=[];c.activeLayer='guide';c.scene.transparentStage=true;
  }
  numberNewLayers(p,c);if(c.guideVisible)seedFigure(c);p.cuts.push(c);setSelected(c.id);setMode(null);render();api.setTool('select');save();if(c.guideVisible&&(c.scene?.asset!=='empty'||c.scene?.people?.length))api.refreshScene?.();return c;}
 const cutPanel=document.createElement('section');cutPanel.id='cutPanel';
 const cutHeading=document.createElement('h3');cutHeading.textContent='컷 도구';cutPanel.append(cutHeading);
 const cutActions=document.createElement('div');cutActions.className='cut-actions';
 cutActions.innerHTML='<button id="quickPencil">✎ 펜슬 B</button><button id="quickErase">▱ 지우개 E</button><button id="quickRect">컷 생성</button><button id="quickSceneRect">3D 컷 생성</button><button id="frameSplit">드래그 분할</button>';
 const hint=document.createElement('p');hint.id='cutHint';hint.textContent='먼저 가볍게 그리세요. 컷은 나중에 나눠도 됩니다.';
 const splitOptions=document.createElement('div');splitOptions.id='splitOptions';splitOptions.hidden=true;splitOptions.innerHTML='<label>기울기 <output id="splitAngleValue">0°</output><input id="splitAngle" type="range" min="-90" max="90" step="1" value="0"></label><label>분할 위치 <output id="splitPositionValue">50%</output><input id="splitPosition" type="range" min="5" max="95" value="50"></label><label>컷 사이 간격 · px<input id="splitGap" type="number" min="0" max="300" value="24"></label><div class="two"><button id="applyFrameSplit" class="primary">분할 적용</button><button id="cancelFrameSplit">취소</button></div>';
 const sceneButton=document.createElement('button');sceneButton.id='frameScene';sceneButton.className='primary full';sceneButton.textContent='◇ 3D 장면에서 이 컷 배경 잡기';sceneButton.onclick=()=>{setMode(null);splitOptions.hidden=true;api.openScene();};
 const detail=document.createElement('details');detail.className='cut-details';detail.innerHTML='<summary>테두리 · 모양 · 위치</summary>';
 for(const node of [...bar.children])if(node.id!=='activePageLabel'&&node.id!=='pageSketch'&&node.id!=='toolbarCreateCut'&&node.id!=='pageRoughVisibility')detail.append(node);
 const guideOption=document.createElement('label');guideOption.className='cut-guide-option';guideOption.title='선택한 컷의 3D 가이드 표시 · 새 컷에도 적용';
 const guideCheck=document.createElement('input');guideCheck.type='checkbox';guideCheck.id='cutGuideEnabled';guideCheck.checked=true;
 guideOption.hidden=true;guideOption.append(guideCheck,document.createTextNode('3D 가이드'));
 guideCheck.onchange=()=>{api.flushScene?.();checkpoint();const p=getProject(),c=getSelected();p.cutGuidesDefault=guideCheck.checked;if(c&&!c.pageBase)c.guideVisible=guideCheck.checked;render({preserveScene:true});api.setTool('select');setMode('create');save();};
 cutPanel.append(cutActions,hint,splitOptions,sceneButton,detail,guideOption);document.querySelector('aside.left').append(cutPanel);
 $('quickSceneRect').onclick=startSceneCut;
 $('quickRect').onclick=()=>{shape.value='rect';$('frameCreate').click();hint.textContent='캔버스를 드래그해 사각 컷을 그리세요. Shift: 정사각형';};
 $('quickPencil').onclick=()=>{api.hideDock();if(getSelected()?.pageBase)$('pageSketch').click();api.pencil();};
 $('quickErase').onclick=()=>api.setTool('erase');
 let splitPreview=null;
 function drawSplitLine(c,width){
  const rad=+$('splitAngle').value*Math.PI/180;
  const path=c.frame?.path||[[0,0],[1,0],[1,1],[0,1]];
  const d=path.map(([x,y])=>-x*width*Math.sin(rad)+y*c.height*Math.cos(rad));
  const low=Math.min(...d),offset=low+(Math.max(...d)-low)*+$('splitPosition').value/100;
  const hits=[];
  path.forEach(([x,y],i)=>{
   const j=(i+1)%path.length;
   if((d[i]<offset)===(d[j]<offset))return;
   const t=(offset-d[i])/(d[j]-d[i]);
   hits.push([100*(x+t*(path[j][0]-x)),100*(y+t*(path[j][1]-y))]);
  });
  if(hits.length!==2)return;
  const line=document.createElementNS('http://www.w3.org/2000/svg','line');
  hits.forEach(([x,y],i)=>{line.setAttribute('x'+(i+1),x);line.setAttribute('y'+(i+1),y);});
  splitPreview.append(line);
 }
 function clearSplit(){splitPreview?.remove();splitPreview=null;}
 function previewSplit(){
  clearSplit();const c=getSelected(),p=getProject();if(!c||c.pageBase||splitOptions.hidden)return;
  $('splitAngleValue').textContent=$('splitAngle').value+'°';$('splitPositionValue').textContent=$('splitPosition').value+'%';
  try{const parts=splitFrame(c.frame?.path,p.width*c.width/100,c.height,{angle:+$('splitAngle').value,position:+$('splitPosition').value,gap:+$('splitGap').value});
   splitPreview=document.createElementNS('http://www.w3.org/2000/svg','svg');splitPreview.classList.add('split-preview');splitPreview.setAttribute('viewBox','0 0 100 100');splitPreview.setAttribute('preserveAspectRatio','none');
   Object.assign(splitPreview.style,{left:c.x*getZoom()+'px',top:c.y*getZoom()+'px',width:p.width*c.width/100*getZoom()+'px',height:c.height*getZoom()+'px'});
   for(const pts of parts){const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');poly.setAttribute('points',pts.map(([x,y])=>`${x*100},${y*100}`).join(' '));splitPreview.append(poly);} drawSplitLine(c,p.width*c.width/100); $('paper').append(splitPreview);$('applyFrameSplit').disabled=false;hint.textContent='드래그 후 더블클릭';
  }catch(error){$('applyFrameSplit').disabled=true;hint.textContent=error.message;}
 }
 $('frameSplit').onclick=()=>{if(!getSelected()||getSelected().pageBase)return toast('나눌 컷을 먼저 선택하세요.');api.setTool('select');setMode('split');splitOptions.hidden=false;previewSplit();};
 for(const id of ['splitAngle','splitPosition','splitGap'])$(id).oninput=previewSplit;
 $('cancelFrameSplit').onclick=()=>{setMode(null);splitOptions.hidden=true;clearSplit();};
 $('applyFrameSplit').onclick=()=>{const c=getSelected(),p=getProject();if(!c||c.pageBase||p.cuts.length>=MAX_CUTS)return toast('컷을 선택하고 영역 수 제한을 확인하세요.');
  try{const parts=splitFrame(c.frame?.path,p.width*c.width/100,c.height,{angle:+$('splitAngle').value,position:+$('splitPosition').value,gap:+$('splitGap').value});checkpoint();const copy=structuredClone(c);copy.id=crypto.randomUUID();copy.name=c.name+' · 2';c.name+=' · 1';const balloons=splitBalloons(c.bubbles,parts);[c,copy].forEach((part,i)=>{part.frame={...part.frame,path:parts[i],transform:undefined,clip:true,erased:[]};part.bubbles=balloons[i];});p.cuts.splice(p.cuts.indexOf(c)+1,0,copy);setMode(null);splitOptions.hidden=true;clearSplit();render();save();toast('그림과 배경을 유지하며 컷을 나눴습니다. Ctrl+Z로 되돌릴 수 있습니다.');}catch(error){toast(error.message);}
 };
 function frameTargets(p){
  const xs=[0,p.width],ys=[0,p.pageHeight];
  for(const r of comicGuides(p,currentPage())){
   xs.push(r.x,r.x+r.w);ys.push(r.y,r.y+r.h);
  }
  for(const c of pageCuts(currentPage().id))if(!c.pageBase){
   xs.push(c.x,c.x+p.width*c.width/100);ys.push(c.y,c.y+c.height);
  }
  return [xs,ys];
 }
 function alignCorner(targets,x,y,bypass){
  return [x,y].map((v,i)=>{
   if(bypass)return v;
   let best=v,distance=12/getZoom(),limit=i?getProject().pageHeight:getProject().width;
   for(const line of targets[i]){
    const d=Math.abs(v-line);
    if(line>=0&&line<=limit&&d<=distance){distance=d;best=line;}
   }
   return best;
  });
 }
 function previewRect(x,y,e){
  const {targets,origin}=drag;
  const [a,b]=alignCorner(targets,...origin,e.altKey);
  let [u,v]=alignCorner(targets,x,y,e.altKey);
  if(e.shiftKey){
   const size=Math.min(Math.abs(u-a),Math.abs(v-b));
   u=a+Math.sign(u-a)*size;v=b+Math.sign(v-b)*size;
  }
  const z=getZoom(),r=drag.rect={x:Math.min(a,u),y:Math.min(b,v),w:Math.abs(u-a),h:Math.abs(v-b)};
  Object.assign(overlay.style,{left:r.x*z+'px',top:r.y*z+'px',width:r.w*z+'px',height:r.h*z+'px'});
  overlay.replaceChildren();
  if(e.altKey)return;
  for(const [i,values] of [[0,[a,u]],[1,[b,v]]]){
   for(const n of new Set(values))if(targets[i].includes(n)){
    const guide=document.createElement('i');guide.className='frame-snap-line';
    guide.style.cssText='position:absolute;pointer-events:none;background:#e349ad;'+(i?
     'height:1px;width:'+paper.clientWidth+'px;left:'+(-r.x*z)+'px;top:'+((n-r.y)*z)+'px':
     'width:1px;height:'+paper.clientHeight+'px;top:'+(-r.y*z)+'px;left:'+((n-r.x)*z)+'px');
    overlay.append(guide);
   }
  }
 }
 const paper=$('paper');paper.addEventListener('pointerdown',e=>{if(!getProject().pages||!mode||e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();const pt=elementPoint(paper,e),p=getProject(),x=clamp(pt[0]*p.width,0,p.width),y=clamp(pt[1]*p.pageHeight,0,p.pageHeight);paper.setPointerCapture(e.pointerId);
 if(mode==='split'){drag={split:true,x,y};return;}if(mode==='create'){if(shape.value==='poly'){poly.push([x,y]);showPath(poly);return;}if(shape.value==='pen'){drag={x,y,points:[[x,y]]};showPath(drag.points);return;}drag={origin:[x,y],targets:frameTargets(p)};overlay=document.createElement('div');overlay.className='new-frame-outline';overlay.style.cssText='border:0;box-shadow:inset 0 0 0 1px #777';paper.append(overlay);}
 else{const c=pageCuts(currentPage().id).filter(c=>!c.pageBase).reverse().find(c=>x>=c.x&&x<=c.x+p.width*c.width/100&&y>=c.y&&y<=c.y+c.height);if(!c)return;select(c.id);checkpoint();c.frame??={};c.frame.erased??=[];const pt=[(x-c.x)/(p.width*c.width/100),(y-c.y)/c.height];const path={size:32/(p.width*c.width/100),points:[pt,[pt[0]+.00001,pt[1]]]};c.frame.erased.push(path);drag={c,path};}
 },true);
 paper.addEventListener('pointermove',e=>{if(!drag&&poly.length){const pt=elementPoint(paper,e);showPath([...poly,[clamp(pt[0]*getProject().width,0,getProject().width),clamp(pt[1]*getProject().pageHeight,0,getProject().pageHeight)]]);return;}if(!drag)return;e.preventDefault();e.stopImmediatePropagation();const pt=elementPoint(paper,e),p=getProject(),x=clamp(pt[0]*p.width,0,p.width),y=clamp(pt[1]*p.pageHeight,0,p.pageHeight);if(drag.split){const c=getSelected(),dx=x-drag.x,dy=y-drag.y;if(Math.hypot(dx,dy)<5)return;let angle=Math.atan2(dy,dx)*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;angle=Math.round(angle);const w=p.width*c.width/100,rad=angle*Math.PI/180,nx=-Math.sin(rad),ny=Math.cos(rad),values=(c.frame?.path||[[0,0],[1,0],[1,1],[0,1]]).map(([a,b])=>a*w*nx+b*c.height*ny),lo=Math.min(...values),hi=Math.max(...values),offset=(drag.x-c.x)*nx+(drag.y-c.y)*ny;$('splitAngle').value=Math.round(angle);$('splitPosition').value=clamp((offset-lo)/(hi-lo)*100,5,95);previewSplit();return;}if(drag.points){if(drag.points.length<2000)drag.points.push([x,y]);showPath(drag.points);return;}if(drag.c){drag.path.points.push([(x-drag.c.x)/(p.width*drag.c.width/100),(y-drag.c.y)/drag.c.height]);drawCut(drag.c,paper.querySelector(`[data-id="${drag.c.id}"] canvas`));}else previewRect(x,y,e);},true);
 function finish(e){if(!drag)return;e.stopImmediatePropagation();const d=drag;drag=null;overlay?.remove();overlay=null;if(d.split||(!d.c&&!d.points&&!d.rect))return;if(d.c)save();else if(d.points)finishPath(d.points);else if(d.rect?.w>=80&&d.rect.h>=160&&d.rect.h<=5000)addFrame({x:Math.round(d.rect.x),y:Math.round(d.rect.y),w:Math.round(d.rect.x+d.rect.w)-Math.round(d.rect.x),h:Math.round(d.rect.y+d.rect.h)-Math.round(d.rect.y)});else toast('컷은 폭 80px 이상, 높이 160–5000px로 그려주세요.');}
 paper.addEventListener('pointerup',finish,true);paper.addEventListener('pointercancel',()=>{drag=null;overlay?.remove();overlay=null;},true);
 let thumbObserver,thumbQueue=Promise.resolve();
 async function thumbnails(){
  if(document.querySelector('canvas[data-drawing]')){scheduleThumbs();return;}
  const epoch=++thumbEpoch,p=getProject();thumbObserver?.disconnect();if(!p.pages)return;
  const list=$('pageThumbnails');for(const cv of list.querySelectorAll('canvas'))cv.width=1;list.replaceChildren();
  thumbObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;thumbObserver.unobserve(entry.target);const bt=entry.target,pg=p.pages.find(pg=>pg.id===bt.dataset.pageId);thumbQueue=thumbQueue.catch(()=>{}).then(async()=>{if(epoch!==thumbEpoch)return;const cv=await renderPage(pg,280);if(epoch!==thumbEpoch){cv.width=1;return;}bt.querySelector('canvas').replaceWith(cv);}).catch(()=>{});}},{root:overview,rootMargin:'150px'});
  function thumb(pg){
   const bt=document.createElement('button');bt.className='page-thumbnail'+(pg.id===p.activePage?' active':'');bt.dataset.pageId=pg.id;bt.setAttribute('aria-label',pageName(p,pg)+' 페이지 열기');bt.setAttribute('aria-current',String(pg.id===p.activePage));
   const cv=document.createElement('canvas');cv.width=1;cv.height=Math.max(1,Math.round(p.pageHeight/p.width));const label=document.createElement('b');label.textContent=p.format==='comic'?pageName(p,pg):String(p.pages.indexOf(pg)+1).padStart(2,'0');const sheet=document.createElement('span');sheet.className='page-thumb-sheet';const region=p.format==='comic'?printRegion(p,pg,'paper'):{w:p.width,h:p.pageHeight};sheet.style.setProperty('--page-ratio',region.w/region.h);sheet.append(cv);appendComicGuides({...p,activePage:pg.id},sheet);bt.append(sheet,label);
   bt.onclick=e=>{const canvas=bt.querySelector('canvas'),r=canvas.getBoundingClientRect();jump(pg.id,p.format!=='comic'&&e.target===canvas?clamp((e.clientY-r.top)/r.height,0,1):0);};thumbObserver.observe(bt);return bt;
  }
  if(p.format==='comic')for(const spread of documents.spreads()){
   const row=document.createElement('div');row.className='page-spread-row'+(spread.outer?' outer-cover':'');
   for(const side of ['left','right']){const pg=spread[side];if(pg)row.append(thumb(pg));else{const blank=document.createElement('span');blank.className='page-empty';blank.textContent='空';blank.setAttribute('aria-label','빈 면');row.append(blank);}}
   const open=document.createElement('button');open.className='open-page-spread';open.textContent=spread.outer?'표지 · 뒤표지 펼침':'두 면 펼침';open.onclick=()=>documents.open((p.comic?.binding==='right'?spread.right||spread.left:spread.left||spread.right).id,true,true);row.append(open);list.append(row);
  }else for(const pg of p.pages)list.append(thumb(pg));
 }

 async function renderPage(pg,maxEdge=220,mode='paper'){
 const p=getProject(),r=p.format==='comic'?printRegion(p,pg,mode):{x:0,y:0,w:p.width,h:p.pageHeight},scale=Math.min(1,maxEdge/Math.max(r.w,r.h)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(r.w*scale));cv.height=Math.max(1,Math.round(r.h*scale));const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);try{await api.composePage(cv,pageCuts(pg.id).map(c=>({cut:c,x:(c.x||0)-r.x,y:c.y||0})),r.y,scale);drawFolio(ctx,p,pg,scale,r.x,r.y);return cv;}catch(e){cv.width=1;throw e;}
 }
 function scheduleThumbs(){clearTimeout(thumbTimer);thumbTimer=setTimeout(thumbnails,350);}
 function renderPages(){const p=getProject();paperSetup.hidden=!!p.pages;document.body.classList.toggle("single-scroll",p.format==="webtoon"&&p.pages?.length===1);if($('cutPanel'))$('cutPanel').hidden=!p.pages;document.body.classList.toggle('page-mode',!!p.pages);documents.render(p,getZoom());overview.hidden=bar.hidden=!p.pages;if(!p.pages){document.body.classList.remove('page-rough');paper.classList.remove('paged-paper');paper.style.height='';idle.hidden=true;return false;}
 const pg=currentPage();p.activePage=pg.id;roughEye.innerHTML=eyeIcon(base()?.roughVisible!==false);roughEye.setAttribute('aria-pressed',String(base()?.roughVisible!==false));pageStack(p,pg.id);const cs=pageCuts(pg.id),z=getZoom();if(!cs.some(c=>c.id===getSelected()?.id))setSelected(cs[0]?.id);for(const old of paper.querySelectorAll('.page-render-layer'))old.width=1;paper.replaceChildren();paper.classList.add('paged-paper');paper.style.width=p.width*z+'px';paper.style.height=p.pageHeight*z+'px';$('cutList').replaceChildren();$('pageCountLabel').textContent=p.pages.length+' P';$('activePageLabel').textContent=`${pageName(p,pg)} / ${p.pages.length} 페이지`;for(const c of cs){const wrap=document.createElement('div');wrap.className='panel-wrap'+(c.pageBase?' page-base':'')+(c.id===getSelected()?.id?' selected':'');wrap.dataset.id=c.id;if(c.frame?.path&&c.frame.clip!==false)wrap.style.clipPath='polygon('+c.frame.path.map(([x,y])=>`${x*100}% ${y*100}%`).join(',')+')';Object.assign(wrap.style,{position:'absolute',left:(c.x||0)*z+'px',top:(c.y||0)*z+'px',width:p.width*c.width/100*z+'px',height:c.height*z+'px',zIndex:String(20000000+cs.indexOf(c))});const cv=document.createElement('canvas'),scale=Math.min(rasterScale(p.width*c.width/100,c.height),z*Math.min(devicePixelRatio||1,2));cv.width=Math.round(p.width*c.width/100*scale);cv.height=Math.round(c.height*scale);cv.setAttribute('role','img');cv.setAttribute('aria-label',c.name);wrap.append(cv);if(c.frame?.path){const ring=document.createElementNS('http://www.w3.org/2000/svg','svg');ring.classList.add('frame-selection');ring.setAttribute('viewBox','0 0 100 100');ring.setAttribute('preserveAspectRatio','none');const polygon=document.createElementNS('http://www.w3.org/2000/svg','polygon');polygon.setAttribute('points',c.frame.path.map(([x,y])=>`${x*100},${y*100}`).join(' '));ring.append(polygon);wrap.append(ring);}paper.append(wrap);drawCut(c,cv);bindCanvas(c,cv);const b=document.createElement('button');b.className='cut-thumb'+(c.id===getSelected()?.id?' selected':'');b.dataset.id=c.id;b.textContent=c.pageBase?'✎ 러프부터 작성':c.name;b.onclick=()=>{select(c.id);if(!c.pageBase)wrap.scrollIntoView({block:'center'});};$('cutList').append(b);}
 appendComicGuides(p,paper);const eye=$('pageRoughVisibility'),recognize=$('recognizePanels');eye.before(guides);if(recognize)eye.before(recognize);guides.hidden=p.format!=='comic';guides.setAttribute('aria-pressed',String(p.comic?.showGuides!==false));
 $('title').value=p.title;$('count').textContent=p.cuts.filter(c=>!c.pageBase).length+' CUTS';$('canvasLabel').textContent=`PAGE ${p.pages.indexOf(pg)+1} / ${p.pages.length} · ${p.width} × ${p.pageHeight}`;$('zoomLabel').textContent=Math.round(z*100)+'%';$('dimensions').textContent=`${p.width} × ${p.pageHeight} px · ${p.dpi} dpi`;scheduleThumbs();return true;}
 function selected(){const c=getSelected();guideCheck.checked=(c&&!c.pageBase?c.guideVisible:getProject().cutGuidesDefault)!==false;if(!c)return;clearSplit();splitOptions.hidden=true;mode=null;paper.classList.remove('frame-drawing');$('frameScene').disabled=$('frameSplit').disabled=!!c.pageBase;hint.textContent=c.pageBase?'페이지 전체에 그림 콘티를 그리세요. 컷은 드래그로 만듭니다.':c.name+' · 펜슬로 그리거나 3D 배경을 잡으세요.';document.body.classList.toggle('page-rough',!!c.pageBase&&pageCanvasTools.includes(api.getTool()));idle.hidden=!c.pageBase;const layerStack=pageStack(getProject());$('pageForeground').checked=layerStack?layerStack.order.indexOf('rough')>layerStack.order.indexOf('guides'):!!base()?.onTop;$('frameFill').checked=!!c.frame?.fill;$('frameClip').checked=c.frame?.clip!==false;$('frameSize').value=c.frame?.size??(c.scene?.people?.length?3:4);$('frameColor').value=c.frame?.color||'#303730';$('frameVisible').checked=c.frame?.visible!==false;for(const [id,value]of [['frameX',c.x||0],['frameY',c.y||0],['frameW',Math.round(getProject().width*c.width/100)],['frameH',c.height]]){$(id).value=value;$(id).disabled=!!c.pageBase;}if(c.pageBase)closeScene();}
 function addRecognized(rects,fade,lineWidth=8){const p=getProject(),pg=currentPage();if(p.cuts.length+rects.length>MAX_CUTS){toast('프로젝트 영역 수 2000개를 넘습니다. 후보 수를 줄여 주세요.');return false;}checkpoint();for(const rect of rects){if(rect.kind==='balloon'){const rough=base();rough.bubbles.push({x:rect.x/p.width,y:rect.y/p.pageHeight,w:rect.w/p.width,h:rect.h/p.pageHeight,text:'',shape:'ellipse',tail:rect.tailPoint?'straight':'none',...(rect.tailPoint?{tailPoint:[rect.tailPoint[0]/p.width,rect.tailPoint[1]/p.pageHeight]}:{}),fill:'#ffffff',stroke:'#171717',line:lineWidth*.75*1000/p.width,font:27});continue;}const c=blankCut({asset:'empty',people:[],camera:[4,3,6],target:[0,1,0],fov:45,grid:true,wire:false});Object.assign(c,{guideVisible:p.cutGuidesDefault!==false,pageId:pg.id,x:rect.x,y:rect.y,width:rect.w/p.width*100,height:rect.h,gap:0,name:`컷 ${p.cuts.filter(c=>!c.pageBase).length+1}`,frame:{size:lineWidth,color:'#171717',visible:true,erased:[],fill:false,clip:true,path:rect.path}});p.cuts.push(c);}if(fade){const rough=base();for(const l of rough.paintLayers)l.opacity=Math.min(l.opacity,30);}setSelected(p.cuts.at(-1).id);setMode(null);render();api.setTool('select');save();toast(rects.length+'개 컷·말풍선 적용 · 선택 도구로 위치와 크기를 편집하세요.');return true;}
 function startSceneCut(){
  const cancel=sceneFrame;api.flushScene?.();
  api.setTool('select');
  if(cancel)return;
  shape.value='rect';sceneFrame=true;setMode('create');
  hint.textContent='드래그해 3D 컷을 만드세요.';
  $('status').textContent='3D 컷 · 드래그로 크기 지정 · Esc 취소';
 }
 return {addFigureFrame:rect=>addFrame(rect,null,true),startSceneCut,renderPage,jump,getViewState:()=>documents.state.snapshot(),restoreViewState:saved=>documents.state.restore(getProject(),saved),spreadView:()=>documents.spread,addRecognized,openPublication:publication.open,previewBinding:publication.preview,openNew:()=>newCanvas.open(),makePage,render:renderPages,scheduleThumbs,selected,clearMode:()=>setMode(null),idle:()=>{api.hideDock();idle.hidden=true;},addDefault:()=>{const p=getProject(),cs=pageCuts(currentPage().id).filter(c=>!c.pageBase);const y=cs.length?Math.max(...cs.map(c=>c.y+c.height))+240:240;if(y+780>p.pageHeight)return toast('페이지가 가득 찼습니다. 옆에서 페이지를 추가하세요.');return addFrame({x:p.width*.05,y,w:p.width*.9,h:780});}};
}
