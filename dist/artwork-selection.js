import {setupFocusLinesTool} from './focus-lines-tool.js';
import {invertSelectionMask,expandSelectionMask,selectionIcon} from './selection-actions.js';
import {connectedMask} from './selection-connected.js';
import {setupLassoStamp} from './lasso-stamp.js?v=20261102-startup';
import {nearestLassoEdge} from './lasso-edge.js';
import {elementPoint} from './canvas-coordinates.js?v=20261025-release1';
import {paintLayerCanvas} from './paint-layer-render.js?v=20261028-guide3';
import {prepareLayerImages,rememberBitmap,rememberTransientBitmap,forgetBitmap,makeSurface} from './layer-effects.js?v=20261025-release1';
import {layerVisible} from './layers.js?v=20261028-guide3';
import {folderPath} from './layer-compositor.js?v=20261025-release1';
import {pageDisplayLayers} from './page-layer-view.js?v=20261028-guide3';
import {affinePoint,transformContext,quadPoint,warpSelection,alphaBounds,combineMask,maskOutline,liftPixels} from './selection-geometry.js?v=20261102-startup';

// Selection is transient. Transform previews use a detached cut; only Apply writes
// artwork and creates one history checkpoint, so Cancel never touches the original.
export function setupArtworkSelection(api){
 const $=id=>document.getElementById(id),paper=$('paper'),bindings=new WeakMap();let selection=null,session=null,path=null,drag=null,epoch=0,painting=0,previewKey=null;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='artSelectionOverlay';svg.hidden=true;
 const bar=document.createElement('div');bar.id='artTransformBar';bar.hidden=true;bar.innerHTML='<span id="artSelectionStatus" role="status"></span><button id="artBeginTransform">변형 Ctrl+Alt+T</button><div class="transform-fields" hidden><label>방식 <select id="artTransformMode"><option value="scale">확대·축소·회전</option><option value="free">자유 변형</option></select></label><label>X <input id="artDX" type="number" value="0" step="1"></label><label>Y <input id="artDY" type="number" value="0" step="1"></label><label>가로 % <input id="artSX" type="number" value="100" step="1"></label><label>세로 % <input id="artSY" type="number" value="100" step="1"></label><label><input id="artAspect" type="checkbox" checked>비율</label><label>회전 ° <input id="artAngle" type="number" value="0" step="1"></label><button id="artFlipX" title="좌우 반전">↔</button><button id="artFlipY" title="상하 반전">↕</button><button id="artApply">확정 Enter</button><button id="artCancel">취소 Esc</button></div><button id="artDelete">선택 삭제</button><button id="artClear">선택 해제</button>';document.body.append(bar);
 const fields=bar.querySelector('.transform-fields'),properties=document.createElement('section');properties.id='artTransformProperties';properties.hidden=true;properties.innerHTML='<h3>변형</h3><p>안쪽 이동<br>바깥 회전<br>모서리 크기</p>';properties.append(fields);fields.hidden=false;
 $('drawingTools').append(properties);
 const actions=[['artClear','clear','선택범위 해제 · Ctrl+D'],['artInvert','invert','선택범위 반전'],['artBeginTransform','transform','확대·축소·회전·반전 · Ctrl+Alt+T'],['artCutPaste','cut','잘라내기 + 새 레이어에 붙여넣기'],['artExpand','expand','선택범위 확장'],['artFill','fill','선택범위 채우기'],['artApply','apply','변형 확정 · Enter'],['artCancel','cancel','변형 취소 · Esc']];
 $('artDelete').hidden=true;
 // Flips belong to the tool properties; the floating transform bar has only Apply / Cancel.
 fields.append($('artFlipX'),$('artFlipY'));
 for(const [id,icon,label] of actions){const b=$(id)||document.createElement('button');b.id=id;b.type='button';b.innerHTML=selectionIcon(icon);b.title=label;b.setAttribute('aria-label',label);bar.append(b);}
 const expansion=document.createElement('div');expansion.id='artExpandOptions';expansion.hidden=true;expansion.innerHTML='<label>확장 폭'+' <input id="artExpandPixels" type="number" min="1" max="100" value="5"> px</label><button id="artExpandApply">확장</button>';bar.append(expansion);
 function transformUI(active){bar.classList.toggle('editing-selection',active);paper.classList.toggle('editing-selection',active);properties.hidden=!active;expansion.hidden=true;for(const [id] of actions)$(id).hidden=['artApply','artCancel'].includes(id)?!active:active;}
 transformUI(false);
 const options=document.createElement('div');options.id='lassoOptions';options.innerHTML='<label>선택 방법<select id="lassoPath"><option value="rectangle">직사각형 선택</option><option value="free" selected>자유 올가미</option><option value="polygon">꺾은선 올가미</option><option value="magnetic">자석 올가미</option></select></label><label>선택 범위<select id="lassoCombine"><option value="replace">새 선택</option><option value="add">선택 추가</option><option value="subtract">선택 빼기</option><option value="intersect">교차 영역</option></select></label><label>대상<select id="lassoTarget"><option value="current">현재 레이어만</option><option value="auto">빈 곳은 다른 레이어 자동 선택</option></select></label><label>가장자리 흐림 <input id="lassoFeather" type="number" min="0" max="40" value="0">px</label><label><input id="lassoAntialias" type="checkbox" checked>가장자리 매끄럽게</label><label><input id="lassoClipPaint" type="checkbox">선택 영역 안에만 칠하기</label><label>자석 감지 폭 <input id="lassoMagnet" type="range" min="1" max="24" value="10"></label><small>Shift: 추가 · Alt: 빼기 · Shift+Alt: 교차<br>꺾은선: 클릭으로 점 추가 · Backspace로 점 취소<br>더블클릭 / Enter / 시작점 클릭으로 닫기.<br>Esc: 그리기 취소 · Ctrl+D: 선택 해제.<br>선택 후 Ctrl+Alt+T · 모서리: 크기 · 바깥 회전.</small>';$('selectionActions').before(options);
 const mode=document.createElement('label');mode.innerHTML='올가미 기능<select id=lassoMode><option value=select>영역 선택</option><option value=fill>둘러싸서 채우기</option><option value=stamp>올가미 스탬프</option></select>';options.prepend(mode);
 $('lassoAntialias').checked=false;
 const shapes=document.createElement('div');shapes.className='selection-shapes';shapes.setAttribute('role','group');shapes.setAttribute('aria-label','선택 모양');
 const shapeIcons=[
  ['rectangle','직사각형','M3 5h18v14H3z'],
  ['free','올가미','M6 17C0 13 4 3 13 4c11 0 9 14-1 15-7 1-8-4-4-5 4-1 4 7-2 8'],
  ['circle','원형','M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z'],
  ['ellipse','타원','M2 12a10 6 0 1 0 20 0 10 6 0 1 0-20 0z'],
  ['polygon','꺾은선','M3 18 7 6l6 7 7-9-2 16z'],
  ['shrink','슈링크','M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m4-8h9v8H7z'],
  ['wand','자동 선택','m3 19 11-11 3 3L6 22zm12-16v3m5 0-2 2m2 5h3M7 3v4m-2-2h4']
 ];
 for(const [value,label,path] of shapeIcons){const button=document.createElement('button');button.type='button';button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';button.append(label);button.dataset.shape=value;button.onclick=()=>{$('lassoPath').value=value;$('lassoPath').dispatchEvent(new Event('change'));};shapes.append(button);}
 mode.after(shapes);for(const b of shapes.children){if(![...$('lassoPath').options].some(o=>o.value===b.dataset.shape))$('lassoPath').add(new Option(b.textContent,b.dataset.shape));}$('lassoPath').closest('label').hidden=true;
 const advanced=document.createElement('details');advanced.className='selection-advanced';advanced.innerHTML='<summary>가장자리 설정</summary>';
 for(const id of ['lassoFeather','lassoAntialias','lassoMagnet'])advanced.append($(id).closest('label'));
 options.querySelector('small').before(advanced);
 const help=options.querySelector('small');
 function syncShape(){const kind=$('lassoPath').value;for(const b of shapes.children)b.setAttribute('aria-pressed',String(b.dataset.shape===kind));paper.classList.toggle('rectangle-selecting',kind==='rectangle');$('lassoMagnet').closest('label').hidden=kind!=='magnetic';help.textContent=(kind==='polygon'?'Enter 닫기 · ⌫ 취소':kind==='rectangle'?'드래그로 선택':'둘러서 선택')+'\nShift 추가 · Alt 빼기\nCtrl+D 해제\nCtrl+Alt+T 변형';}
 $('lassoPath').addEventListener('change',syncShape);syncShape();
 const transformNote=document.createElement('small');transformNote.className='selection-transform-note';transformNote.textContent='확정 시 이 레이어의 선화가 픽셀로 변환됩니다. Ctrl+Z로 되돌릴 수 있습니다.';fields.append(transformNote);
 const stamp=setupLassoStamp({options,paper,bindings,nativeSize:c=>nativeSize(c),point:(...args)=>point(...args),valid:(...args)=>valid(...args),capture,commit:commitRaster,getColor:()=>api.getColor?.()||document.getElementById('penColor')?.value||'#000000',toast:api.toast});
 $('lassoMode').onchange=()=>{clear();stamp.stop();stamp.show($('lassoMode').value==='stamp');};
 $('selectionActions').hidden=true;document.addEventListener('tool-change',()=>{paper.classList.toggle('lasso-selecting',['lasso','lassofill'].includes(api.getTool()));stamp.stop();if(api.getTool()==='lassofill')$('lassoMode').value='fill';else if(api.getTool()==='lasso'&&$('lassoMode').value==='fill')$('lassoMode').value='select';stamp.show(api.getTool()==='lasso'&&$('lassoMode').value==='stamp');options.hidden=!['lasso','lassofill'].includes(api.getTool());if(path){path=null;outline();}if(session)cancel();});options.hidden=true;
 const nativeSize=c=>[Math.round((api.getProject().width+api.getProject().bleed)*c.width/100),c.height];
 const point=(cv,e)=>elementPoint(cv,e).slice(0,2);
 const valid=(c,l)=>l&&layerVisible(c,l)&&!l.locked&&!l.generated&&!l.adjustment&&!folderPath(api.getProject().pages?.find(p=>p.id===c.pageId),'paint:'+c.id+':'+l.id).some(f=>f.locked||f.visible===false);
 function positionBar(){
  const s=selection;if(!s||bar.hidden)return;
  const viewport=$('viewport').getBoundingClientRect(),r=s.cv.getBoundingClientRect(),b=s.box;
  const corners=session?.quad.map(pt=>affinePoint(pt,session.box,session.t));
  const x=corners?r.left+corners.reduce((v,p)=>v+p[0],0)*r.width/(4*session.raw.width):b?r.left+(b.x+b.w/2)/s.mask.width*r.width:r.left+r.width/2;
  const y=corners?r.top+Math.max(...corners.map(p=>p[1]))*r.height/session.raw.height:b?r.top+(b.y+b.h)/s.mask.height*r.height:r.bottom;
  bar.style.maxWidth=Math.max(180,Math.min(640,viewport.width-16))+'px';
  bar.style.left=Math.max(viewport.left+8,Math.min(x-bar.offsetWidth/2,viewport.right-bar.offsetWidth-8))+'px';
  bar.style.top=Math.max(viewport.top+8,Math.min(y+12,viewport.bottom-bar.offsetHeight-8))+'px';
 }
 window.addEventListener('resize',positionBar);document.addEventListener('scroll',positionBar,true);
 function status(text){$('artSelectionStatus').textContent=text;bar.hidden=false;positionBar();}

 function place(c,cv){if(!svg.isConnected)paper.append(svg);const [w,h]=nativeSize(c);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);const wrap=cv.parentElement;Object.assign(svg.style,{left:wrap.offsetLeft+'px',top:wrap.offsetTop+'px',width:wrap.clientWidth+'px',height:wrap.clientHeight+'px'});svg.hidden=false;}
 function node(name,attrs){const el=document.createElementNS(svg.namespaceURI,name);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;}
 function outline(){if(path)bar.hidden=true;else if(selection)bar.hidden=false;positionBar();svg.replaceChildren();const s=path||selection;if(!s){svg.hidden=true;return;}place(s.c,s.cv);const [w,h]=nativeSize(s.c),paths=path?[path.hover?[...path.points,path.hover]:path.points]:s.paths||[];
  if(!session&&!path&&s.edgePath)svg.append(node('path',{d:selectionContours(s).map(loop=>'M'+loop.map(p=>p.join(',')).join('L')).join(''),class:'selection-boundary'}));for(const p of (path?paths:[]))if(p.length)svg.append(node('path',{d:p.map((v,i)=>(i?'L':'M')+v[0]*w+','+v[1]*h).join(' '),class:'lasso-trace'}));
  for(const edge of [...svg.querySelectorAll('.selection-boundary')]){const under=edge.cloneNode();under.setAttribute('class','selection-underlay');edge.before(under);}
  if(!session)return;const {box:b,t}=session,at=(x,y)=>affinePoint(quadPoint(session.quad,x,y),b,t),corners=[[0,0],[1,0],[1,1],[0,1]].map(p=>at(...p));if(s.edgePath){
   // Reproject the mask perimeter, including holes and disconnected regions.
   const contour=selectionContours(s).map(loop=>loop.map(([x,y],i)=>(i?'L':'M')+at((x-b.x)/b.w,(y-b.y)/b.h).join(',')).join('')).join('');
   for(const cls of ['selection-underlay','selection-boundary'])svg.append(node('path',{d:contour,class:cls}));
  }
  svg.append(node('polygon',{points:corners.map(p=>p.join(',')).join(' '),class:'transform-edge','data-handle':'move'}));const unit=w/s.cv.clientWidth;
 for(const [x,y,key]of [[0,0,'nw'],[.5,0,'n'],[1,0,'ne'],[1,.5,'e'],[1,1,'se'],[.5,1,'s'],[0,1,'sw'],[0,.5,'w']]){const p=at(x,y),center=at(.5,.5);
  const angle=Math.atan2(p[1]-center[1],p[0]-center[0]);
  const cursor=resizeCursors[(Math.round(angle*4/Math.PI)+4)%4];
  svg.append(node('rect',{x:p[0]-10*unit,y:p[1]-10*unit,width:20*unit,height:20*unit,fill:'transparent','pointer-events':'all','data-handle':key,style:`cursor:${cursor}`}));svg.append(node('rect',{x:p[0]-4*unit,y:p[1]-4*unit,width:8*unit,height:8*unit,class:'transform-handle','data-handle':key,style:`cursor:${cursor}`}));}
  const center=at(.5,.5);svg.append(node('path',{d:`M${center[0]-6*unit} ${center[1]}h${12*unit} M${center[0]} ${center[1]-6*unit}v${12*unit}`,class:'pivot-mark'}));
 }
 function clear(){epoch++;cancel();selection=null;path=null;svg.replaceChildren();svg.hidden=true;bar.hidden=true;$('selectionActions').hidden=true;}
 function cancel(){epoch++;if(painting)cancelAnimationFrame(painting);painting=0;const old=session;session=drag=null;surface.style.cursor='';if(previewKey){forgetBitmap(previewKey);previewKey=null;}if(old){api.drawCut(old.c,old.cv);for(const cv of [old.raw,old.rest,old.selected,old.preview])cv.width=1;}$('artBeginTransform').hidden=false;transformUI(false);if(old&&selection)status((selection.layer?.name||'레이어')+' · 영역 선택됨 · Ctrl+Alt+T로 변형');outline();}
 async function capture(c,l){const [w,h]=nativeSize(c);return paintLayerCanvas(c,l,w,h,new Set(),await prepareLayerImages(c,l.id));}
 function maskCanvas(c,points){const [w,h]=nativeSize(c),scale=Math.min(1,Math.sqrt(4000000/(w*h))),cv=makeSurface(w*scale,h*scale),ctx=cv.getContext('2d');ctx.fillStyle='white';const blur=Math.max(0,Math.min(40,+$('lassoFeather').value||0))*scale;if(blur)ctx.filter=`blur(${blur}px)`;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0]*cv.width,p[1]*cv.height):ctx.moveTo(p[0]*cv.width,p[1]*cv.height));ctx.closePath();ctx.fill();if(!$('lassoAntialias').checked&&!blur){const im=ctx.getImageData(0,0,cv.width,cv.height);for(let i=3;i<im.data.length;i+=4)im.data[i]=im.data[i]>=128?255:0;ctx.putImageData(im,0,0);}return cv;}
 function hasPixels(c,l,mask){const display=pageDisplayLayers(paper).find(el=>el.dataset.cut===c.id&&el.dataset.layer===l.id);if(!display)return !!l.bitmap||c.strokes.some(s=>(s.layerId||'rough')===l.id&&!s.erase);const cv=makeSurface(mask.width,mask.height),ctx=cv.getContext('2d');ctx.drawImage(display,0,0,cv.width,cv.height);ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);const has=!!alphaBounds(cv,1);cv.width=1;return has;}
 function chooseLayer(c,mask){const current=c.paintLayers.find(l=>l.id===c.activeLayer);if(valid(c,current)&&hasPixels(c,current,mask))return current;if($('lassoTarget').value==='auto'){const ids=pageDisplayLayers(paper).filter(el=>el.dataset.cut===c.id).reverse().map(el=>el.dataset.layer);for(const id of ids){const l=c.paintLayers.find(l=>l.id===id);if(valid(c,l)&&hasPixels(c,l,mask))return l;}}return valid(c,current)?current:null;}
 function autoTarget(s){if($('lassoTarget').value!=='auto'||s.layer&&hasPixels(s.c,s.layer,s.mask))return;for(const display of pageDisplayLayers(paper).reverse()){const c=api.getProject().cuts.find(c=>c.id===display.dataset.cut),l=c?.paintLayers.find(l=>l.id===display.dataset.layer);if(!c||c===s.c||!valid(c,l)||display.layerDescriptor?.hidden)continue;const [w,h]=nativeSize(c),[sw,sh]=nativeSize(s.c),scale=Math.min(1,Math.sqrt(4000000/(w*h))),mask=makeSurface(w*scale,h*scale);mask.getContext('2d').drawImage(s.mask,((s.c.x||0)-(c.x||0))*mask.width/w,((s.c.y||0)-(c.y||0))*mask.height/h,sw*mask.width/w,sh*mask.height/h);if(hasPixels(c,l,mask)){s.mask.width=1;Object.assign(s,{c,cv:paper.querySelector(`.panel-wrap[data-id="${c.id}"]>canvas`),mask,layer:l,paths:[]});delete s.maskURL;return;}mask.width=1;}}
 async function finishPath(){if(!path||path.points.length<3){path=null;outline();return;}const p=path;path=null;const mask=p.mask||maskCanvas(p.c,p.points);if(p.kind==='shrink'){const l=api.selectedCut?.()?.paintLayers?.find(l=>l.id===p.c.activeLayer)||p.c.paintLayers.find(l=>l.id===p.c.activeLayer);if(l){const content=await capture(p.c,l),ctx=mask.getContext('2d');ctx.globalCompositeOperation='destination-in';ctx.drawImage(content,0,0,mask.width,mask.height);ctx.globalCompositeOperation='source-over';content.width=1;}}if($('lassoMode').value!=='select'){outline();await stamp.finish(p,mask,$('lassoMode').value);return;}const same=selection?.c===p.c&&p.mode!=='replace';if(session)cancel();if(same){combineMask(selection.mask,mask,p.mode);mask.width=1;selection.paths.push(p.points);delete selection.maskURL;}else{selection?.mask&&(selection.mask.width=1);selection={c:p.c,cv:p.cv,mask,paths:[p.points]};}selection.layer=chooseLayer(p.c,selection.mask);autoTarget(selection);const l=selection.layer,c=selection.c;selection.box=alphaBounds(selection.mask);selection.edgePath=maskOutline(selection.mask,...nativeSize(c));if(!selection.box){clear();api.toast('선택 영역이 비었습니다.');return;}if(l){c.activeLayer=l.id;api.select(c.id);api.changed(c);}status(l?`${l.name} · 영역 선택됨 · Ctrl+Alt+T로 이동 / 회전 / 크기`:'선택 영역 · 잠금 해제된 그리기 레이어를 선택하세요.');outline();}
 async function begin(){if(session)return;if(!selection){api.toast('먼저 올가미로 영역을 선택하거나 선택 도구로 그림을 클릭하세요.');return;}const s=selection,l=s.layer;if(!valid(s.c,l))return api.toast('잠금 해제된 그리기 레이어를 선택하세요.');const ticket=++epoch;status('선택 영역을 준비하는 중…');let raw;try{raw=await capture(s.c,l);}catch(error){api.toast(error.message);status('선택 영역을 읽지 못했습니다. 다시 선택하세요.');return;}if(ticket!==epoch){raw.width=1;return;}const split=liftPixels(raw,s.mask,makeSurface),ink=split?.box;if(!ink){raw.width=1;status(`${l.name} · 선택 영역 안에 그림이 없습니다`);return;}api.clearFrame?.();
 const mx=raw.width/s.mask.width,my=raw.height/s.mask.height;
 const box={x:s.box.x*mx,y:s.box.y*my,w:s.box.w*mx,h:s.box.h*my};
 const scale=Math.min(1,Math.sqrt(4000000/(raw.width*raw.height))),preview=makeSurface(raw.width*scale,raw.height*scale);session={...s,l,raw,...split,ink,box,preview,quad:[[box.x,box.y],[box.x+box.w,box.y],[box.x+box.w,box.y+box.h],[box.x,box.y+box.h]],t:{dx:0,dy:0,sx:1,sy:1,angle:0},dirty:false};previewKey='selection-preview:'+crypto.randomUUID();rememberTransientBitmap(previewKey,preview);$('artBeginTransform').hidden=true;transformUI(true);bar.title='확정하면 선택 레이어의 선화를 래스터로 변환합니다. 합성 모드와 불투명도는 유지되며 Ctrl+Z로 원본을 복원할 수 있습니다.';status(`${l.name} · 변형 중 · 안쪽 이동 / 바깥 회전`);syncFields();outline();}
 function flattened(s,bitmap){const l={...s.l,bitmap,type:'raster'};for(const k of ['transform','mask','clipTo','outline','outlineWidth','expression','colorEffect','lineExtract','displayColor','file','generated','adjustment','alphaMask'])delete l[k];return l;}
 async function commitRaster(c,l,cv,result){
  const bitmap=result.toDataURL('image/png'),flat=flattened({l},bitmap);
  api.checkpoint();for(const key of Object.keys(l))if(!(key in flat))delete l[key];Object.assign(l,flat);
  c.strokes=c.strokes.filter(st=>(st.layerId||'rough')!==l.id);rememberBitmap(bitmap,result);
  await api.drawCut(c,cv);api.save();api.changed(c);
 }
 function compose(s,cv){const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);ctx.save();ctx.scale(cv.width/s.raw.width,cv.height/s.raw.height);ctx.drawImage(s.rest,0,0);ctx.save();transformContext(ctx,s.box,s.t);if(s.warped){const {ink,box}=s;
 const quad=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>quadPoint(s.quad,(ink.x+u*ink.w-box.x)/box.w,(ink.y+v*ink.h-box.y)/box.h));
 const warped=warpSelection(s.selected,quad,makeSurface);ctx.drawImage(warped.canvas,warped.x,warped.y,warped.w,warped.h);warped.canvas.width=1;}else ctx.drawImage(s.selected,s.ink.x,s.ink.y);ctx.restore();ctx.restore();}
 function preview(){if(!session)return;session.dirty=true;syncFields();outline();if(painting)return;painting=requestAnimationFrame(()=>{painting=0;const s=session;if(!s)return;compose(s,s.preview);const cut={...s.c,paintLayers:s.c.paintLayers.map(l=>l.id===s.l.id?flattened(s,previewKey):l),strokes:s.c.strokes.filter(st=>(st.layerId||'rough')!==s.l.id)};api.drawCut(cut,s.cv);});}
 async function apply(remove=false){if(!session){await begin();if(!session)return;}const s=session;if(remove){s.selected.getContext('2d').clearRect(0,0,s.selected.width,s.selected.height);s.dirty=true;}if(!s.dirty){clear();return;}const result=makeSurface(s.raw.width,s.raw.height);compose(s,result);const bitmap=result.toDataURL('image/png');api.checkpoint();Object.assign(s.l,flattened(s,bitmap));for(const k of ['transform','mask','clipTo','outline','outlineWidth','expression','colorEffect','lineExtract','displayColor','file','generated','adjustment','alphaMask'])delete s.l[k];s.c.strokes=s.c.strokes.filter(st=>(st.layerId||'rough')!==s.l.id);rememberBitmap(bitmap,result);clear();await api.drawCut(s.c,s.cv);api.save();api.changed(s.c);api.toast(remove?'선택 영역 삭제 · Ctrl+Z로 복원':'변형 적용 · Ctrl+Z로 복원');}
 function syncFields(){if(!session)return;for(const [id,key,f]of [['artDX','dx',1],['artDY','dy',1],['artSX','sx',100],['artSY','sy',100],['artAngle','angle',1]])$(id).value=String(Math.round(session.t[key]*f*100)/100);}
 for(const [id,key,f]of [['artDX','dx',1],['artDY','dy',1],['artSX','sx',100],['artSY','sy',100],['artAngle','angle',1]])$(id).oninput=()=>{if(!session)return;const v=+$(id).value/f;if(!Number.isFinite(v))return;session.t[key]=v;if((key==='sx'||key==='sy')&&$('artAspect').checked)session.t[key==='sx'?'sy':'sx']=v;preview();};
 function refreshMask(){if(!selection)return;delete selection.maskURL;selection.box=alphaBounds(selection.mask);selection.edgePath=maskOutline(selection.mask,...nativeSize(selection.c));if(!selection.box){clear();return;}outline();}
 $('artInvert').onclick=()=>{if(!selection||session)return;invertSelectionMask(selection.mask);refreshMask();};
 $('artExpand').onclick=()=>{expansion.hidden=!expansion.hidden;positionBar();};
 $('artExpandApply').onclick=()=>{if(!selection||session)return;const [w,h]=nativeSize(selection.c),n=Math.max(1,Math.min(100,+$('artExpandPixels').value||5));expandSelectionMask(selection.mask,Math.max(1,n*selection.mask.width/w),Math.max(1,n*selection.mask.height/h));expansion.hidden=true;refreshMask();};
 let actionBusy=false;
 async function selectionPixels(kind){
  if(actionBusy||!selection||session)return;const s=selection,l=s.layer;if(!valid(s.c,l))return api.toast('잠금 해제된 그리기 레이어를 선택하세요.');
  if(kind==='cut'&&s.c.paintLayers.length>=30)return api.toast('레이어가 가득 찼습니다.');
  actionBusy=true;const ticket=epoch;let source,part;
  try{source=await capture(s.c,l);if(ticket!==epoch||selection!==s||session)return;
   part=makeSurface(source.width,source.height);const ctx=part.getContext('2d');
   if(kind==='fill'){ctx.fillStyle=api.getColor?.()||$('penColor')?.value||'#000000';ctx.fillRect(0,0,part.width,part.height);}else ctx.drawImage(source,0,0);
   ctx.globalCompositeOperation='destination-in';ctx.drawImage(s.mask,0,0,part.width,part.height);ctx.globalCompositeOperation='source-over';
   if(kind==='fill'){source.getContext('2d').drawImage(part,0,0);await commitRaster(s.c,l,s.cv,source);source=null;}
   else{if(!alphaBounds(part))return api.toast('선택 영역 안에 그림이 없습니다.');const rc=source.getContext('2d');rc.globalCompositeOperation='destination-out';rc.drawImage(s.mask,0,0,source.width,source.height);rc.globalCompositeOperation='source-over';
    const oldBitmap=source.toDataURL('image/png'),newBitmap=part.toDataURL('image/png'),copy=flattened({l},newBitmap);copy.id=crypto.randomUUID();copy.name=l.name+' · 선택';copy.locked=false;
    api.checkpoint();const flat=flattened({l},oldBitmap);for(const key of Object.keys(l))if(!(key in flat))delete l[key];Object.assign(l,flat);s.c.strokes=s.c.strokes.filter(st=>(st.layerId||'rough')!==l.id);s.c.paintLayers.splice(s.c.paintLayers.indexOf(l)+1,0,copy);s.c.activeLayer=copy.id;s.layer=copy;rememberBitmap(oldBitmap,source);rememberBitmap(newBitmap,part);source=part=null;await api.drawCut(s.c,s.cv);api.save();api.changed(s.c);await begin();
   }
  }catch(error){api.toast(error.message);}finally{if(source)source.width=1;if(part)part.width=1;actionBusy=false;}
 }
 $('artFill').onclick=()=>selectionPixels('fill');$('artCutPaste').onclick=()=>selectionPixels('cut');
 $('artBeginTransform').onclick=begin;$('artApply').onclick=()=>apply();$('artCancel').onclick=cancel;$('artClear').onclick=clear;$('artDelete').onclick=()=>apply(true);$('artFlipX').onclick=()=>{session.t.sx*=-1;preview();};$('artFlipY').onclick=()=>{session.t.sy*=-1;preview();};$('eraseSelection').onclick=()=>apply(true);$('clearSelection').onclick=clear;
 const surface=$('pasteboard');
 function transformPoint(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [p.x,p.y];
 }
 // Build the eight orientations once. A light core stays visible over dark ink.
 function arrowCursor(arrow,angle){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18">
   <g transform="rotate(${angle} 9 9)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${arrow}" stroke="#222" stroke-width="2.6"/>
    <path d="${arrow}" stroke="white" stroke-width="1.3"/>
   </g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 9 9, crosshair`;
 }
 const rotationCursors=Array.from({length:8},(_,i)=>arrowCursor('M10 3a6 6 0 0 1 0 12m3-4-3 4 5 1',i*45));
 const resizeCursors=Array.from({length:4},(_,i)=>arrowCursor('M2 9h14M6 5l-4 4 4 4m6-8 4 4-4 4',i*45));
 function directionCursor(e){
  const [x,y]=transformPoint(e),{box:b,t}=session;
  const angle=Math.atan2(y-b.y-b.h/2-t.dy,x-b.x-b.w/2-t.dx);
  return rotationCursors[(Math.round(angle*4/Math.PI)+8)%8];
 }
 function transformHandle(e){
  const explicit=e.target.dataset?.handle;if(explicit)return explicit;
  const p=transformPoint(e),q=session.quad.map(v=>affinePoint(v,session.box,session.t));
  let inside=false;for(let i=0,j=q.length-1;i<q.length;j=i++){if((q[i][1]>p[1])!==(q[j][1]>p[1])&&p[0]<(q[j][0]-q[i][0])*(p[1]-q[i][1])/(q[j][1]-q[i][1])+q[i][0])inside=!inside;}
  return inside?'move':'rotate';
 }
 surface.addEventListener('pointerdown',e=>{
  if(!session||e.button!==0||e.target.closest('button,input,select,textarea'))return;
  e.preventDefault();e.stopImmediatePropagation();
  const p=transformPoint(e);
  const handle=transformHandle(e);drag={handle,freeCorner:e.altKey&&['nw','ne','se','sw'].includes(handle),p,t:{...session.t},quad:session.quad.map(p=>[...p]),pointer:e.pointerId};surface.setPointerCapture(e.pointerId);
 },true);
 surface.addEventListener('pointermove',e=>{if(!session){surface.style.cursor='';return;}if(!e.target.closest('button,input,select')){const handle=transformHandle(e);surface.style.cursor=handle==='rotate'?directionCursor(e):'move';}},true);
 surface.addEventListener('pointermove',e=>{if(!drag||!session)return;const s=session,p=transformPoint(e),d=drag,b=s.box,t={...d.t},cx=b.x+b.w/2+t.dx,cy=b.y+b.h/2+t.dy,dx=p[0]-d.p[0],dy=p[1]-d.p[1],a=t.angle*Math.PI/180;if(d.handle==='move'){t.dx+=dx;t.dy+=dy;}else if(d.handle==='rotate'){t.angle+=(Math.atan2(p[1]-cy,p[0]-cx)-Math.atan2(d.p[1]-cy,d.p[0]-cx))*180/Math.PI;if(e.shiftKey)t.angle=Math.round(t.angle/15)*15;}else if(d.freeCorner||$('artTransformMode').value==='free'){const lx=(dx*Math.cos(a)+dy*Math.sin(a))/t.sx,ly=(-dx*Math.sin(a)+dy*Math.cos(a))/t.sy,indices={nw:[0],n:[0,1],ne:[1],e:[1,2],se:[2],s:[2,3],sw:[3],w:[3,0]}[d.handle];const q=d.quad.map(p=>[...p]);for(const i of indices){q[i][0]+=lx;q[i][1]+=ly;}const cross=q.map((v,i)=>{const n=q[(i+1)%4],o=q[(i+2)%4];return (n[0]-v[0])*(o[1]-n[1])-(n[1]-v[1])*(o[0]-n[0]);});if(cross.every(v=>v>1)){s.quad=q;s.warped=true;}}else{const lx=dx*Math.cos(a)+dy*Math.sin(a),ly=-dx*Math.sin(a)+dy*Math.cos(a),hx=d.handle.includes('e')?1:d.handle.includes('w')?-1:0,hy=d.handle.includes('s')?1:d.handle.includes('n')?-1:0,f=e.altKey?2:1;let sx=t.sx+(hx?f*lx/b.w*hx:0),sy=t.sy+(hy?f*ly/b.h*hy:0);if(($('artAspect').checked||e.shiftKey)&&hx&&hy){const ratio=Math.abs(sx/t.sx)>Math.abs(sy/t.sy)?sx/t.sx:sy/t.sy;sx=t.sx*ratio;sy=t.sy*ratio;}sx=Math.abs(sx)<.01?.01:sx;sy=Math.abs(sy)<.01?.01:sy;if(!e.altKey){const ox=hx*b.w*(sx-t.sx)/2,oy=hy*b.h*(sy-t.sy)/2;t.dx+=ox*Math.cos(a)-oy*Math.sin(a);t.dy+=ox*Math.sin(a)+oy*Math.cos(a);}t.sx=sx;t.sy=sy;}s.t=t;preview();});
 surface.addEventListener('dblclick',e=>{if(session&&!e.target.closest('button,input,select')){e.preventDefault();e.stopImmediatePropagation();apply();}},true);
 surface.addEventListener('pointerup',()=>drag=null);surface.addEventListener('pointercancel',()=>{if(drag&&session){session.t=drag.t;session.quad=drag.quad;preview();}drag=null;});
 function magnetic(cv,p){
  const c=bindings.get(cv),radius=+$('lassoMagnet').value||10;
  const display=pageDisplayLayers(paper).filter(el=>el.dataset.cut===c.id&&!el.layerDescriptor?.hidden&&c.paintLayers.some(l=>l.id===el.dataset.layer&&layerVisible(c,l))&&($('lassoTarget').value==='auto'||el.dataset.layer===c.activeLayer)).reverse();
  for(const src of display){
   const x=Math.round(p[0]*src.width),y=Math.round(p[1]*src.height),r=Math.max(1,Math.round(radius*src.width/cv.clientWidth));
   const x0=Math.max(0,x-r-1),y0=Math.max(0,y-r-1),w=Math.min(src.width-x0,2*r+3),h=Math.min(src.height-y0,2*r+3);
   if(w<3||h<3)continue;
   const data=src.getContext('2d').getImageData(x0,y0,w,h).data,found=nearestLassoEdge(data,w,h,x-x0,y-y0,r);
   if(found)return [(x0+found[0])/src.width,(y0+found[1])/src.height];
  }
  return p;
 }
 async function selectLayer(c,l){const cv=paper.querySelector(`.panel-wrap[data-id="${c.id}"]>canvas`);if(!cv||!valid(c,l))return;const hit={c,l,cv};clear();api.clearFrame?.();hit.c.activeLayer=hit.l.id;api.select(hit.c.id);api.changed(hit.c);const [w,h]=nativeSize(hit.c),scale=Math.min(1,Math.sqrt(4000000/(w*h))),mask=makeSurface(w*scale,h*scale);mask.getContext('2d').fillStyle='white';mask.getContext('2d').fillRect(0,0,mask.width,mask.height);selection={...hit,layer:hit.l,mask,paths:[]};status(`${hit.l.name} · 그림 선택됨`);return begin();}
 function hitLayer(e){for(const cv of pageDisplayLayers(paper).reverse()){if(cv.layerDescriptor?.hidden||!cv.layerDescriptor?.opacity)continue;const c=api.getProject().cuts.find(c=>c.id===cv.dataset.cut),l=c?.paintLayers.find(l=>l.id===cv.dataset.layer);if(!c||!valid(c,l))continue;const p=point(cv,e),x=p[0]*cv.width,y=p[1]*cv.height;if(x<0||y<0||x>=cv.width||y>=cv.height)continue;const data=cv.getContext('2d').getImageData(Math.max(0,x-2),Math.max(0,y-2),5,5).data;if(data.some((v,i)=>i%4===3&&v>5))return {c,l,cv:paper.querySelector(`.panel-wrap[data-id="${c.id}"]>canvas`)};}return null;}
 function appendPoint(p){if(['circle','ellipse'].includes(path.kind)){const [x,y]=path.origin;let dx=p[0]-x,dy=p[1]-y;if(path.kind==='circle'){const size=Math.max(Math.abs(dx)*path.cv.clientWidth,Math.abs(dy)*path.cv.clientHeight);dx=Math.sign(dx||1)*size/path.cv.clientWidth;dy=Math.sign(dy||1)*size/path.cv.clientHeight;}path.points=Array.from({length:65},(_,i)=>{const a=i*Math.PI/32;return [x+dx/2+Math.cos(a)*dx/2,y+dy/2+Math.sin(a)*dy/2];});return;}if(path.kind==='rectangle'){const [x,y]=path.points[0];path.points=[[x,y],[p[0],y],p,[x,p[1]],[x,y]];return;}const last=path.points.at(-1);if(!last||Math.hypot((p[0]-last[0])*path.cv.clientWidth,(p[1]-last[1])*path.cv.clientHeight)>=1)path.points.push(p);}
 paper.addEventListener('pointerdown',e=>{
  if(e.button!==0||$('viewport').matches('.space-pan,.canvas-panning')||paper.classList.contains('frame-drawing')||e.target.closest('.balloon-plane,.balloon-controller,#artSelectionOverlay'))return;
  const tool=api.getTool();if(tool==='select'){const hit=hitLayer(e);if(!hit)return;e.preventDefault();e.stopImmediatePropagation();selectLayer(hit.c,hit.l);return;}
  if(!['lasso','lassofill'].includes(tool))return;const cv=e.target.closest('.panel-wrap>canvas'),c=bindings.get(cv);if(!c)return;
  e.preventDefault();e.stopImmediatePropagation();if(options.contains(document.activeElement))document.activeElement.blur();if(session)cancel();api.clearFrame?.();api.select(c.id);if($('lassoMode').value==='stamp'&&stamp.ready()){stamp.placeAt(c,cv,point(cv,e));return;}
  const kind=$('lassoPath').value,p=point(cv,e);
  if(kind==='polygon'&&path?.kind==='polygon'&&path.cv===cv){
   const first=path.points[0];if(path.points.length>=3&&Math.hypot((p[0]-first[0])*cv.clientWidth,(p[1]-first[1])*cv.clientHeight)<7){finishPath();return;}
   appendPoint(p);path.hover=null;outline();return;
  }
  const mode=e.shiftKey&&e.altKey?'intersect':e.shiftKey?'add':e.altKey?'subtract':$('lassoCombine').value;
  path={c,cv,kind,mode,pointer:e.pointerId,origin:p,points:[kind==='magnetic'?magnetic(cv,p):p]};
  if(kind==='wand'){const pending=path;const l=c.paintLayers.find(l=>l.id===c.activeLayer);if(!l){path=null;return;}capture(c,l).then(source=>{if(path!==pending){source.width=1;return;}pending.mask=connectedMask(source,p);source.width=1;pending.points=[p,p,p];finishPath();});return;}if(kind!=='polygon')cv.setPointerCapture(e.pointerId);outline();
 },true);
 paper.addEventListener('pointermove',e=>{
  if(!path){if(['lasso','lassofill'].includes(api.getTool())&&$('lassoMode').value==='stamp')stamp.hover(e);return;}
  if(path.kind==='wand')return;if(path.kind==='polygon'){path.hover=point(path.cv,e);outline();return;}
  if(e.pointerId!==path.pointer)return;
  const samples=e.getCoalescedEvents?.()||[];
  for(const sample of samples.length?samples:[e]){const p=point(path.cv,sample);appendPoint(path.kind==='magnetic'?magnetic(path.cv,p):p);}
  outline();
 },true);
 paper.addEventListener('pointerup',e=>{if(path&&!['polygon','wand'].includes(path.kind)&&path.pointer===e.pointerId){const p=point(path.cv,e);appendPoint(path.kind==='magnetic'?magnetic(path.cv,p):p);finishPath();}},true);
 paper.addEventListener('dblclick',e=>{if(path?.kind==='polygon'){e.preventDefault();e.stopImmediatePropagation();finishPath();}},true);
 paper.addEventListener('pointercancel',e=>{if(path?.pointer===e.pointerId){path=null;outline();}},true);
 document.addEventListener('keydown',e=>{if(e.target.closest('#sceneDialog')||document.querySelector('dialog[open]'))return;const input=e.target.closest('input,textarea,select,[contenteditable=true]');if(input&&!bar.contains(input)&&!properties.contains(input))return;const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k==='d'&&(selection||path)){e.preventDefault();e.stopImmediatePropagation();clear();return;}if(k==='backspace'&&path?.kind==='polygon'){e.preventDefault();e.stopImmediatePropagation();path.points.pop();if(!path.points.length)path=null;outline();return;}if((e.ctrlKey||e.metaKey)&&e.altKey&&k==='t'&&selection){e.preventDefault();e.stopImmediatePropagation();begin();return;}if(k==='escape'&&(session||path||selection)){e.preventDefault();e.stopImmediatePropagation();if(session)cancel();else if(path){path=null;outline();}else clear();return;}if(k==='enter'&&(session||path)){e.preventDefault();e.stopImmediatePropagation();session?apply():finishPath();return;}if(session&&(e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.stopImmediatePropagation();cancel();return;}if(session&&!input){const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();e.stopImmediatePropagation();session.t.dx+=d[0]*(e.shiftKey?10:1);session.t.dy+=d[1]*(e.shiftKey?10:1);preview();}}},true);
 setupFocusLinesTool(api,bindings,c=>selection?.c===c?selection.mask:null);
 return {bind:(c,cv)=>{bindings.set(cv,c);cv.dataset.nativeWidth=nativeSize(c)[0];},clear,selectLayer,hasSelection:()=>!!selection,remove:()=>apply(true),paintMaskFor:c=>$('lassoClipPaint').checked&&selection?.c===c&&!session?(selection.maskURL??=selection.mask.toDataURL('image/png')):null,maskFor:c=>selection?.c===c&&!session?(selection.maskURL??=selection.mask.toDataURL('image/png')):null,begin};
}

// The mask is encoded as horizontal and vertical runs. Join adjacent runs
// so SVG dash lengths do not restart at every pixel of a diagonal.
function selectionContours(selection){
 if(selection.contourSource===selection.edgePath)return selection.contours;
 const edges=new Map(),loops=[];
 const add=(a,b)=>{if(!edges.has(a))edges.set(a,new Set());edges.get(a).add(b);};
 for(const [,x,y,axis,v] of selection.edgePath.matchAll(/M([\d.]+) ([\d.]+)(H|V)([\d.]+)/g)){
  const a=x+','+y,b=axis==='H'?v+','+y:x+','+v;
  add(a,b);add(b,a);
 }
 for(const start of edges.keys()){
  let a=start;const loop=[a.split(',').map(Number)];
  while(edges.has(a)){
   const b=edges.get(a).values().next().value;
   edges.get(a).delete(b);edges.get(b).delete(a);
   if(!edges.get(a).size)edges.delete(a);
   if(!edges.get(b).size)edges.delete(b);
   loop.push(b.split(',').map(Number));a=b;
  }
  loops.push(loop);
 }
 selection.contourSource=selection.edgePath;return selection.contours=loops;
}
