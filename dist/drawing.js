import {airbrushPresets,watercolorPresets} from './brush-presets.js?v=20261025-release1';
import {brushTools,paintTools} from './tool-policy.js?v=20261025-release1';
import {setupArtworkSelection} from './artwork-selection.js?v=20261102-startup';
import {brushBoundary,correctStroke,vectorHit} from './brush-correction.js?v=20261028-guide3';
import {setupBrushDetails} from './brush-details.js?v=20261025-release1';
import {paintBrushStroke} from './brush-engine.js?v=20261025-release1';
import {folderPath} from './layer-compositor.js?v=20261025-release1';
import {cachedBitmap} from './layer-effects.js?v=20261025-release1';
import {drawFade} from './postprocess.js?v=20261028-guide3';
import {fillReferenceLayers} from './coloring.js?v=20261028-guide3';
import {drawAntialiased} from './pen-antialias.js?v=20261025-release1';
import {curvePoints,shapeTools} from './shape-tools.js?v=20261025-release1';
import {elementPoint} from './canvas-coordinates.js?v=20261025-release1';
import {numberNewLayers} from './layer-names.js?v=20261025-release1';
import {activePaint,layerVisible} from './layers.js?v=20261028-guide3';
import {setupBrushStudio} from './brush-studio.js';
import {setupDrawingAssist} from './drawing-assist.js?v=20261025-release1';
import {readSut} from './brush-import.js?v=20261025-release1';
import {setupBrushPicker,setupBrushSwitching} from './brush-picker.js?v=20261025-release1';
import {fillRegionPath} from './fill-region.js?v=20261025-release1';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function paintStrokes(ctx,strokes,w,h,{start=0,end=Infinity,dot=true,surface}={}){
 const outline=strokes.find(s=>s.layerOutline);if(outline){const tmp=document.createElement('canvas');tmp.width=surface?.width||w;tmp.height=surface?.height||h;const tc=tmp.getContext('2d');if(surface)tc.translate(-surface.x,-surface.y);paintStrokes(tc,strokes.map(({layerOutline,...s})=>s),w,h);const edge=document.createElement('canvas');edge.width=tmp.width;edge.height=tmp.height;const ec=edge.getContext('2d'),r=Math.max(1,(outline.outlineWidth||2)*w/1000);for(let i=0;i<16;i++)ec.drawImage(tmp,Math.cos(i*Math.PI/8)*r,Math.sin(i*Math.PI/8)*r);ec.globalCompositeOperation='source-in';ec.fillStyle=outline.layerOutline;ec.fillRect(0,0,edge.width,edge.height);ctx.drawImage(edge,surface?.x||0,surface?.y||0);ctx.drawImage(tmp,surface?.x||0,surface?.y||0);tmp.width=edge.width=1;return;}
 for(const s of strokes){if(s.erase&&s.alphaLock)continue;if(s.selectionMask&&(s.selectionImage||cachedBitmap(s.selectionMask))){const tmp=document.createElement('canvas');tmp.width=surface?.width||w;tmp.height=surface?.height||h;const tc=tmp.getContext('2d');if(surface)tc.translate(-surface.x,-surface.y);paintStrokes(tc,[{...s,selectionMask:null,erase:false,alphaLock:false}],w,h,{start,end,dot,surface});tc.globalCompositeOperation='destination-in';tc.drawImage(s.selectionImage||cachedBitmap(s.selectionMask),0,0,w,h);ctx.save();ctx.globalCompositeOperation=s.erase?'destination-out':s.alphaLock?'source-atop':'source-over';ctx.drawImage(tmp,surface?.x||0,surface?.y||0);ctx.restore();tmp.width=1;continue;}ctx.save();ctx.globalCompositeOperation=s.erase?'destination-out':s.alphaLock?'source-atop':'source-over';ctx.globalAlpha=(s.opacity??100)/100;ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineCap='round';ctx.lineJoin='round';
 if(s.kind==='fade'){drawFade(ctx,s,w,h);ctx.restore();continue;}
 if(s.fillRuns){
  ctx.translate((s.offset?.[0]||0)*w,(s.offset?.[1]||0)*h);
  // Apply opacity once to the region, without internal antialiased row edges.
  ctx.scale(w,h);ctx.fill(fillRegionPath(s.fillRuns,s.rowHeight));ctx.restore();continue;
 }
  if(s.kind==='fill'){ctx.beginPath();s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.closePath();ctx.fill();ctx.restore();continue;}
  if(s.brush==='outline-pen'&&!s.erase){
   const width=s.size*w/1000, pts=s.points;
   for(const [color,diameter] of [[s.color,width],['#ffffff',width*.64]]){
    ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=diameter;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();
    if(pts.length===1){ctx.arc(pts[0][0]*w,pts[0][1]*h,diameter/2,0,Math.PI*2);ctx.fill();}
    else{pts.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.stroke();}
   }
   ctx.restore();continue;
  }
  if(s.brushSettings){paintBrushStroke(ctx,s,w,h);ctx.restore();continue;}
  if(drawAntialiased(ctx,s,w,h,{start,end,dot,surface},paintStrokes)){ctx.restore();continue;}
 const base=s.size*w/1000;
 if(s.brush==='airbrush'){for(let i=start;i<Math.min(end,s.points.length);i++){const a=s.points[Math.max(0,i-1)],b=s.points[i],distance=Math.hypot((b[0]-a[0])*w,(b[1]-a[1])*h),steps=Math.max(1,Math.ceil(distance/Math.max(1,base*.15)));for(let n=1;n<=steps;n++){const t=n/steps,x=(a[0]+(b[0]-a[0])*t)*w,y=(a[1]+(b[1]-a[1])*t)*h,r=Math.max(.5,base*(b[2]??1)/2),g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,s.color+'38');g.addColorStop(1,s.color+'00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}}ctx.restore();continue;}
 ctx.shadowColor=s.color;ctx.shadowBlur=s.erase?0:base*(1-(s.hardness??100)/100)*.45;
 if(s.points.length===1&&dot){const p=s.points[0];ctx.beginPath();ctx.arc(p[0]*w,p[1]*h,base*(p[2]??1)/2,0,Math.PI*2);ctx.fill();}
 else if(!s.curve)for(let i=Math.max(1,start);i<Math.min(end,s.points.length);i++){const a=s.points[i-1],b=s.points[i];ctx.lineWidth=base*((a[2]??1)+(b[2]??1))/2;ctx.beginPath();ctx.moveTo(a[0]*w,a[1]*h);ctx.lineTo(b[0]*w,b[1]*h);ctx.stroke();}
 else for(let i=Math.max(1,start);i<Math.min(end,s.points.length);i++){const a=s.points[i-1],b=s.points[i];ctx.lineWidth=base*((a[2]??1)+(b[2]??1))/2;ctx.beginPath();const prev=s.points[Math.max(0,i-2)],end=i===s.points.length-1?b:[(a[0]+b[0])/2,(a[1]+b[1])/2];ctx.moveTo((i===1?a[0]:(prev[0]+a[0])/2)*w,(i===1?a[1]:(prev[1]+a[1])/2)*h);ctx.quadraticCurveTo(a[0]*w,a[1]*h,end[0]*w,end[1]*h);ctx.stroke();}
 ctx.restore();}
}
export function setupDrawing({getSelectedCut,getProject,getTool,setTool,checkpoint,save,select,drawCut,toast,prepareGuide=()=>{},changed=()=>{},beginStroke=()=>null,clearFrame=()=>{}}){
 const pane=document.createElement('aside');pane.id='drawingTools';pane.hidden=true;pane.innerHTML='<div class="drawing-head"><b>도구 · 브러시</b><button id="closeDrawing" title="도구 접기">✕</button></div><div class="swatches"></div><div id="penFields" class="two"></div><label>브러시<select id="brushPreset"><option value="0">콘티 펜슬</option><option value="1">연한 연필</option><option value="2">마커</option><option value="3">부드러운 펜</option></select></label><canvas id="brushPreview" width="220" height="46"></canvas><label>불투명도 <output id="opacityValue">100%</output><input id="brushOpacity" type="range" min="1" max="100" value="100"></label><label>경도<input id="brushHardness" type="range" min="0" max="100" value="100"></label><label>손떨림 보정<input id="brushSmoothing" type="range" min="0" max="90" value="10"></label><label class="check"><input id="brushPressure" type="checkbox" checked> 펜 압력으로 굵기 조절</label><div class="drawing-shapes"><button data-draw-tool="line">╱ 직선</button><button data-draw-tool="rect">□ 사각형</button><button data-draw-tool="ellipse">○ 타원</button><button data-draw-tool="lasso">♧ 올가미 L</button><button data-draw-tool="lassofill">▰ 올가미 채색</button><button data-draw-tool="fill">▨ 채우기 G</button><button data-draw-tool="pan">✋ 이동 H</button></div><button id="importBrush" class="full">＋ SUT / ABR 설정 가져오기</button><input id="brushFile" type="file" accept=".sut,.abr" multiple hidden><p id="brushNotice">SUT / ABR 기본 설정을 변환합니다. 원본의 전용 팁·질감·혼색은 재현되지 않습니다.</p><div id="selectionActions" hidden><b>올가미 · 러프 선 선택</b><p>선택 영역을 끌어 이동하세요. 영역에 닿은 선 전체가 선택됩니다.</p><button id="eraseSelection">선택 선 삭제</button><button id="clearSelection">선택 해제</button></div>';
 document.querySelector('main').append(pane);$('penFields').append($('penColor').parentElement,$('penSize').parentElement);$('penSize').type='range';$('penSize').min=.7;$('penSize').max=2000;$('penSize').step=.1;const sizeLabel=document.createElement('span');sizeLabel.id='brushSizeLabel';sizeLabel.innerHTML='<span id=brushSizeName>브러시 크기</span><output id=brushSizeValue></output>';$('penSize').parentElement.replaceChildren(sizeLabel,$('penSize'));$('penSize').setAttribute('aria-label','브러시 크기');
 const toggle=document.createElement('button');toggle.id='drawingToggle';toggle.textContent='✎ 도구';toggle.onclick=()=>pane.hidden=!pane.hidden;$('fitWidth').before(toggle);$('closeDrawing').onclick=()=>pane.hidden=true;
 const presets=[{name:'콘티 펜슬',size:5,opacity:100,hardness:100,smoothing:10},{name:'연한 연필',size:3,opacity:45,hardness:80,smoothing:15},{name:'마커',size:22,opacity:35,hardness:100,smoothing:20},{name:'부드러운 펜',size:30,opacity:45,hardness:10,smoothing:30}];
 presets.push({name:'G 펜',size:8,opacity:100,hardness:100,smoothing:18},{name:'가는 펜',size:2,opacity:100,hardness:100,smoothing:25},{name:'굵은 잉크',size:20,opacity:100,hardness:100,smoothing:30},{name:'넓은 마커',size:65,opacity:60,hardness:90,smoothing:15},{name:'에어브러시',size:100,opacity:45,hardness:0,smoothing:0,brush:'airbrush'},{name:'소프트 지우개',size:60,opacity:50,hardness:5,smoothing:0,brush:'airbrush',erase:true});
 presets[8]=airbrushPresets[0];presets.push(...airbrushPresets.slice(1),...watercolorPresets);
 presets.push({name:'테두리 효과선 펜',size:18,opacity:100,hardness:100,smoothing:18,brush:'outline-pen'});
 const rememberColor=color=>document.dispatchEvent(new CustomEvent('used-paint-color',{detail:color}));
 const builtins=presets.length;
 try{presets.push(...JSON.parse(localStorage.getItem('scroll-brushes')||'[]').filter(p=>p.name&&Number.isFinite(p.size)));}catch{}
 for(let i=4;i<presets.length;i++)$('brushPreset').add(new Option(presets[i].name,String(i)));
 let details;const settings=(c)=>({brushSettings:details?.read(),antialias:$('penAntialias')?.value||'middle',brush:getTool()==='airbrush'?'airbrush':presets[+$('brushPreset').value]?.brush,size:clamp(+$('penSize').value||5,.7,2000)*(c?1000/((getProject().width+getProject().bleed)*c.width/100):1),color:$('penColor').value,opacity:+$('brushOpacity').value,hardness:+$('brushHardness').value,pressure:$('brushPressure').checked,smoothing:+$('brushSmoothing').value});
 function preview(){
  for(const b of icons.children)b.setAttribute('aria-pressed',String(b.dataset.level===levels.value));
  const c=$('brushPreview'),cx=c.getContext('2d');cx.clearRect(0,0,c.width,c.height);const s=settings();$('brushSizeValue').textContent=s.size+' px';s.size=(1+36*Math.log1p(s.size)/Math.log(2001))*1000/c.width;s.erase=false;s.color='#ffffff';s.curve=true;s.points=Array.from({length:70},(_,i)=>[.05+i*.013,.5+Math.sin(i*.09)*.19,.5+Math.sin(i/70*Math.PI)*.5]);paintStrokes(cx,[s],c.width,c.height);$('opacityValue').textContent=s.opacity+'%';$('smoothingValue').textContent=s.smoothing;$('hardnessValue').textContent=s.hardness+'%';}
 setupBrushSwitching({presets,getTool,setTool,preview});
 for(const id of ['penSize','penColor','brushOpacity','brushHardness','brushPressure','brushSmoothing'])$(id).addEventListener('input',preview);
 for(const color of ['#222833','#ffffff','#e34742','#ec9850','#e6d856','#66b779','#489acb','#6f60ad','#d88cba','#8b6255','#a0a6a6','#000000']){const b=document.createElement('button');b.style.background=color;b.title=color;b.setAttribute('aria-label',color+' 색상');b.onclick=()=>{$('penColor').value=color;$('penColor').dispatchEvent(new Event('input'));preview();};pane.querySelector('.swatches').append(b);}
 pane.querySelectorAll('[data-draw-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.drawTool));
 $('importBrush').onclick=()=>$('brushFile').click();$('brushFile').onchange=async e=>{for(const f of e.target.files){try{const imported=await readSut(f);for(const p of imported){presets.push(p);$('brushPreset').add(new Option(p.name,String(presets.length-1)));}localStorage.setItem('scroll-brushes',JSON.stringify(presets.slice(builtins)));$('brushPreset').value=String(presets.length-imported.length);$('brushPreset').dispatchEvent(new Event('change'));toast(f.name+' · 기본 브러시 설정을 가져왔습니다. 전용 질감은 적용되지 않습니다.');}catch(err){toast(err.message);}}e.target.value='';};
 let fillQueue=Promise.resolve(),fillPending=0;
 function fill(c,cv,p,layer){
  if(fillPending>=32){toast('채우기 계산 중입니다. 잠시 후 다시 눌러 주세요.');return;}
  const job={project:getProject(),strokes:c.strokes,style:settings(),mode:$('fillReferenceMode').value,expand:+$('fillExpand').value};
  fillPending++;$('fillStatus').textContent=`채우기 계산 중 · ${fillPending}`;
  fillQueue=fillQueue.then(()=>runFill(c,cv,p,layer,job)).catch(e=>toast(e.message)).finally(()=>{fillPending--;$('fillStatus').textContent=fillPending?`채우기 계산 중 · ${fillPending}`:'채우기 완료';});
 }
 async function runFill(c,cv,p,layer,{project,strokes,style,mode,expand}){
  if(getProject()!==project||c.strokes!==strokes||!cv.isConnected||!c.paintLayers.includes(layer)||layer.locked||!layerVisible(c,layer))return;
  const {prepareLayerImages}=await import('./layer-effects.js?v=20261025-release1'),{paintLayerCanvas,layerMaskCanvas}=await import('./paint-layer-render.js?v=20261028-guide3');
  const version=strokes.length,nativeWidth=(project.width+project.bleed)*c.width/100;
  const scale=Math.min(1,Math.sqrt(8000000/(nativeWidth*c.height))),ref=document.createElement('canvas');
  ref.width=Math.max(1,Math.round(nativeWidth*scale));ref.height=Math.max(1,Math.round(c.height*scale));
  const cx=ref.getContext('2d',{willReadFrequently:true});
  const parts=c.pageBase&&mode!=='current'?project.cuts.filter(x=>x.pageId===c.pageId):[c];
  for(const part of parts){
   const ls=fillReferenceLayers(part,layer,mode);if(!part.visible.sketch)continue;
   const temp=document.createElement('canvas');temp.width=ref.width;temp.height=ref.height;const tc=temp.getContext('2d');
   for(const l of ls){
    tc.clearRect(0,0,temp.width,temp.height);tc.save();
    if(part!==c)tc.translate(((part.x||0)-(c.x||0))*scale,((part.y||0)-(c.y||0))*scale);
    const images=await prepareLayerImages(part,l.id);const image=(l.editMask?((c,l,w,h)=>layerMaskCanvas(c,l,w,h,images)):((c,l,w,h)=>paintLayerCanvas(c,l,w,h,new Set(),images)))(part,l,part===c?ref.width:(project.width+project.bleed)*part.width/100*scale,part===c?ref.height:part.height*scale);tc.drawImage(image,0,0);image.width=1;
    tc.restore();cx.globalAlpha=mode==='reference'?1:l.opacity/100;cx.drawImage(temp,0,0);
   }temp.width=1;
  }
  cx.globalAlpha=1;const bytes=cx.getImageData(0,0,ref.width,ref.height),width=ref.width,height=ref.height;ref.width=1;
  const worker=new Worker(new URL('./fill-worker.js?v=20261025-release1',import.meta.url),{type:'module'});
  try{
   const result=await new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);worker.onerror=()=>reject(Error('채우기 계산 실패'));worker.postMessage({data:bytes.data.buffer,w:width,h:height,x:p[0]*width,y:p[1]*height,tolerance:24,options:{expand:Math.round(expand*scale),alphaThreshold:32}},[bytes.data.buffer]);});
   if(!cv.isConnected||c.strokes!==strokes||strokes.length!==version||layer.locked||!layerVisible(c,layer))return;
   checkpoint();rememberColor(style.color);c.strokes.push({...style,layerId:layer.id,mask:!!layer.editMask,alphaLock:!!layer.alphaLock,selectionMask:art.paintMaskFor(c)||c.pixelSelection?.bitmap,points:[p],fillRuns:result.spans,rowHeight:result.rowHeight});drawCut(c,cv);save();changed(c);
  }catch(e){toast(e.message);}finally{worker.terminate();}
 }

 function clearSelection(){art.clear();}
 function overlay(cv){const o=document.createElement('canvas');o.width=cv.width;o.height=cv.height;o.className='selection-overlay';cv.parentElement.append(o);return o;}
 function outline(o,path){const cx=o.getContext('2d');cx.clearRect(0,0,o.width,o.height);if(!path.length)return;cx.strokeStyle='#5c9eff';cx.lineWidth=2*o.width/o.clientWidth;cx.setLineDash([6*o.width/o.clientWidth,4*o.width/o.clientWidth]);cx.beginPath();path.forEach(([x,y],i)=>i?cx.lineTo(x*o.width,y*o.height):cx.moveTo(x*o.width,y*o.height));cx.closePath();cx.stroke();}
 function bind(c,cv){let moving=null;art.bind(c,cv);let active=null,path=null,start=null,shape=null,pan=null,temp=null,ink=null,paintFrame=0,vectorErasing=false,sprayTimer=null;const pos=e=>{const p=elementPoint(cv,e);return [clamp(p[0],0,1),clamp(p[1],0,1),e.pointerType==='pen'&&$('brushPressure').checked?Math.max(.001,e.pressure):1,e.pointerType==='pen'?e.tiltX||0:0,e.pointerType==='pen'?e.tiltY||0:0,e.timeStamp];};
 const schedulePaint=()=>{if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;if(ink)ink.update();else drawCut(c,cv);});};
 cv.addEventListener('pointerdown',e=>{const tool=getTool();if(tool!=='pan'&&(!paintTools.includes(tool)||tool==='lasso'))return;e.preventDefault();
 // The hit canvas owns the first sample as well as the rest of this stroke.
 if(tool!=='pan'&&c.pageId&&!c.pageBase&&c.activeLayer==='guide'){
  if(!c.paintLayers.length){
   delete c.paintLayers;
   numberNewLayers(getProject(),c);
  }
  const ink=c.paintLayers.findLast(l=>!l.locked&&layerVisible(c,l));
  if(ink)c.activeLayer=ink.id;
 }
 select(c.id);cv.setPointerCapture(e.pointerId);start=pos(e);if(tool==='pan'){pan=[e.clientX,e.clientY,$('viewport').scrollLeft,$('viewport').scrollTop];return;}const layer=activePaint(c),folders=folderPath(getProject().pages?.find(pg=>pg.id===c.pageId),'paint:'+c.id+':'+layer?.id);if(document.getElementById('layerPanel')?.dataset.folder||folders.some(f=>f.locked||f.visible===false)){toast('표시된 잠금 해제 레이어를 폴더 안에서 선택하세요.');return;}if(!layer||layer.locked||!layerVisible(c,layer)){toast(!layer?'위에서 그릴 레이어를 선택하세요.':layer.locked?'레이어가 잠겼습니다. 자물쇠를 해제하세요.':'숨긴 레이어입니다. 눈 아이콘을 켜세요.');return;}if((layer.bitmap&&layer.type==='file')||layer.generated||layer.adjustment){if(!layer.editMask){toast('직접 그리려면 우클릭 → 래스터화하거나 레이어 마스크를 선택하세요.');return;}}if((e.ctrlKey||e.metaKey)&&brushTools.includes(tool)){
  const w=(getProject().width+getProject().bleed)*c.width/100;
  const stroke=c.strokes.findLast(s=>(s.layerId||'rough')===layer.id&&!s.mask&&!s.erase&&!s.fillRuns&&s.points?.length&&vectorHit(s,start,6*w/cv.clientWidth,w,c.height));
  if(stroke)moving={id:e.pointerId,stroke,original:stroke.points,changed:false};
  return;
 }if(tool==='fill'){fill(c,cv,start,layer);return;}if(tool==='erase'&&settings().brushSettings?.vectorErase==='stroke'&&layer.type==='vector'){checkpoint();vectorErasing=true;eraseVectors(start);return;}cv.dataset.drawing='1';if(tool==='lassofill'){path=[start];shape='fill';temp=overlay(cv);return;}checkpoint(tool==='erase'?'지우개':'선화 획');if(assist.trace()&&tool!=='erase')prepareGuide(c);active={...settings(c),brushSeed:crypto.getRandomValues(new Uint32Array(1))[0],curve:brushTools.includes(tool),layerId:layer.id,mask:!!layer.editMask,alphaLock:!layer.editMask&&!!layer.alphaLock,selectionMask:art.paintMaskFor(c)||c.pixelSelection?.bitmap,points:[start],erase:tool==='erase'||document.body.dataset.paintTransparent==='true'};if(active.brushSettings?.antiOverflow){try{active.brushClip=brushBoundary(c,layer,start,(getProject().width+getProject().bleed)*c.width/100);if(!active.brushClip)toast('참조 선화 레이어를 지정하면 경계를 넘지 않고 칠합니다.');}catch(error){toast(error.message);}}c.strokes.push(active);if(active.brushSettings?.continuousSpray)sprayTimer=setInterval(()=>{if(!active)return;const p=[...active.points.at(-1)];p[5]=performance.now();active.points.push(p);schedulePaint();},50);shape=shapeTools.includes(tool)?tool:null;ink=beginStroke(c,cv,active,{replace:!!shape||active.brush==='outline-pen'});schedulePaint();});
 function eraseVectors(p){const layer=activePaint(c),r=+ $('penSize').value/2,native=(getProject().width+getProject().bleed)*c.width/100;c.strokes=c.strokes.filter(s=>s.layerId!==layer.id||s.mask||!vectorHit(s,p,r,native,c.height));drawCut(c,cv);}
 cv.addEventListener('pointermove',e=>{let p=pos(e);if(moving){
  if(e.pointerId!==moving.id)return;
  const dx=p[0]-start[0],dy=p[1]-start[1];
  if(!moving.changed){if(Math.hypot(dx*cv.clientWidth,dy*cv.clientHeight)<2)return;checkpoint();moving.changed=true;}
  moving.stroke.points=moving.original.map(([x,y,...sample])=>[x+dx,y+dy,...sample]);schedulePaint();return;
 }if(vectorErasing){eraseVectors(p);return;}const ruler=activePaint(c)?.ruler;if(active&&ruler?.snap){const angle=ruler.angle*Math.PI/180,dx=(p[0]-start[0])*cv.width,dy=(p[1]-start[1])*cv.height,along=dx*Math.cos(angle)+dy*Math.sin(angle);p=[start[0]+along*Math.cos(angle)/cv.width,start[1]+along*Math.sin(angle)/cv.height,p[2]];}if(pan){$('viewport').scrollTo(pan[2]+pan[0]-e.clientX,pan[3]+pan[1]-e.clientY);return;}if(path){path.push(p);outline(temp,path);return;}if(!active)return;if(shape==='line')active.points=[start,p];else if(shape==='curve')active.points=curvePoints(start,p,cv.width,cv.height,Number($('curveBend')?.value??40)/100);else if(shape==='rect')active.points=[start,[p[0],start[1]],p,[start[0],p[1]],start];else if(shape==='ellipse')active.points=Array.from({length:81},(_,i)=>[(start[0]+p[0])/2+Math.cos(i*Math.PI/40)*(p[0]-start[0])/2,(start[1]+p[1])/2+Math.sin(i*Math.PI/40)*(p[1]-start[1])/2]);else {const samples=e.getCoalescedEvents?.()||[];for(const sample of samples.length?samples:[e]){const q=ruler?.snap?p:pos(sample),last=active.points.at(-1),factor=Math.max(.05,1-active.smoothing/100);if(q[0]===last[0]&&q[1]===last[1])continue;if(sample.pointerType==="pen"){const dt=Math.max(1,(q[5]||0)-(last[5]||0)),tau=(active.brushSettings?.pressureSmoothing??35)*.32;q[2]=last[2]+(q[2]-last[2])*(tau?1-Math.exp(-dt/tau):1);}active.points.push([last[0]+(q[0]-last[0])*factor,last[1]+(q[1]-last[1])*factor,...q.slice(2)]);}}schedulePaint();});
 function end(e){if(moving){if(e.pointerId!==moving.id)return;const m=moving;moving=null;if(m.changed){if(e.type==="pointercancel")m.stroke.points=m.original;drawCut(c,cv);save();changed(c);}return;}clearInterval(sprayTimer);sprayTimer=null;if(vectorErasing){vectorErasing=false;save();changed(c);return;}if(active?.brushSettings?.postCorrection&&!active.brushSettings.continuousSpray)active.points=correctStroke(active.points,active.brushSettings.postCorrection);const wasDrawing=!!cv.dataset.drawing;delete cv.dataset.drawing;if(paintFrame){cancelAnimationFrame(paintFrame);paintFrame=0;}if(ink){ink.finish();ink=null;}else if(active)drawCut(c,cv);if(path&&shape==='fill'){if(path.length>2&&Math.abs(path.reduce((a,p,i)=>{const q=path[(i+1)%path.length];return a+p[0]*q[1]-q[0]*p[1];},0))*cv.width*cv.height>2){checkpoint();const layer=activePaint(c);if(layer&&!layer.locked&&layerVisible(c,layer)){rememberColor($('penColor').value);c.strokes.push({...settings(),kind:'fill',layerId:layer.id,mask:!!layer.editMask,alphaLock:!!layer.alphaLock,selectionMask:art.paintMaskFor(c)||c.pixelSelection?.bitmap,points:path});drawCut(c,cv);save();changed(c);}}temp.remove();path=temp=null;}if(active){if(!active.erase)rememberColor(active.color);save();changed(c);}active=pan=shape=null;if(wasDrawing)document.dispatchEvent(new Event('drawing-ended'));}
 cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('lostpointercapture',end);
 }
 for(const [id,label,outId]of [['brushOpacity','불투명도','opacityValue'],['brushSmoothing','손떨림 보정','smoothingValue'],['brushHardness','경도','hardnessValue']]){const input=$(id),row=input.parentElement,out=$(outId)||document.createElement('output'),name=document.createElement('span');name.textContent=label;out.id=outId;out.setAttribute('for',id);input.setAttribute('aria-label',id==='brushSmoothing'?'손떨림 보정':label);row.classList.add('compact-range');row.replaceChildren(name,input,out);}
 const advanced=document.createElement('div');advanced.className='brush-advanced';
 const basic=new Set([pane.querySelector('.drawing-head'),pane.querySelector('.swatches'),$('penFields'),$('brushPreset').parentElement,$('brushPreview'),$('brushOpacity').parentElement,$('brushSmoothing').parentElement,$('selectionActions')]);
 for(const child of [...pane.children])if(!basic.has(child))advanced.append(child);
 $('brushPreview').after($('penFields'));pane.append(advanced);
 const pressure=$('brushPressure').closest('label');advanced.prepend(pressure);
 const aa=document.createElement('div');aa.className='pen-antialias';aa.innerHTML='<span>안티에일리어싱</span><select hidden id="penAntialias" aria-label="펜 안티에일리어싱"><option value="none">없음</option><option value="weak">약</option><option value="middle" selected>중</option><option value="strong">강</option></select>';$('brushSmoothing').closest('label').after(aa);
 const levels=$('penAntialias');
 const icons=document.createElement('div');icons.setAttribute('role','group');icons.setAttribute('aria-label','펜 안티에일리어싱');aa.append(icons);
 for(const [i,option] of [...levels.options].entries()){
  const button=document.createElement('button');button.type='button';button.title='안티에일리어싱 · '+option.text;
  button.setAttribute('aria-label',button.title);button.dataset.level=option.value;
  const size=[9,12,18,32][i],canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const distance=Math.hypot(x+.5-size/2,y+.5-size/2);
   ctx.globalAlpha=Math.min(1,Math.max(0,(size*.418-distance)/[.01,.8,1.6,5][i]+.5));
   ctx.fillRect(x,y,1,1);
  }
  button.append(canvas);icons.append(button);
  button.onclick=()=>{levels.value=option.value;levels.dispatchEvent(new Event('change',{bubbles:true}));};
 }
 try{$('penAntialias').value=localStorage.getItem('scroll-pen-antialias')||'middle';}catch{}
 $('penAntialias').onchange=()=>{try{localStorage.setItem('scroll-pen-antialias',$('penAntialias').value);}catch{}preview();};

 const fillControls=document.createElement('div');fillControls.id='fillControls';fillControls.innerHTML='<label>참조<select id="fillReferenceMode"><option value="reference">지정 선화 · 자동</option><option value="visible">보이는 그리기 레이어</option><option value="current">현재 레이어</option></select></label><label>선 아래 확장 <output id="fillExpandValue">2 px</output><input id="fillExpand" type="range" min="0" max="8" step="1" value="2" aria-label="채우기 영역 확장"></label><small>선화 아래 밑색 레이어에 채우세요. 확대 비율과 관계없이 원고 해상도로 계산합니다.</small><small id="fillStatus" role="status"></small>';pane.querySelector('#penFields').before(fillControls);$('fillExpand').oninput=()=>$('fillExpandValue').textContent=$('fillExpand').value+' px';
 const picker=setupBrushPicker($('brushPreset'),presets,paintStrokes);
 const art=setupArtworkSelection({getSelectedCut,getProject,getTool,setTool,checkpoint,save,select,drawCut,toast,changed,clearFrame});const assist=setupDrawingAssist(pane,getTool,settings);details=setupBrushDetails({pane,presets,builtins,preview,presetsChanged:picker.refresh,persist:()=>localStorage.setItem('scroll-brushes',JSON.stringify(presets.slice(builtins)))});setupBrushStudio({presets,builtins,details,getTool,picker});preview();return {bind,selectLayer:art.selectLayer,show:()=>pane.hidden=false,clearSelection,hasSelection:()=>art.hasSelection(),removeSelected:()=>art.remove()};
}
