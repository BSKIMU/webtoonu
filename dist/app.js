import {setupCanvasLibrary} from './canvas-library.js';
import {restorePerson} from './scene-person-selection.js';
import {placeFigure} from './figure-placement.js';
import {setupWorkflow} from './workflow.js';
import {setupInlineScene} from './inline-scene.js';
import {setupEditorAccessibility} from './editor-accessibility.js';
import {chooseStartBackground,showBackgroundLibrary,backgroundDigest,matchingBackground} from './background-library.js';
import {SceneHistories,captureScene,restoreSceneFields,keepCurrentScenes} from './scene-history.js';
import {releaseObjects} from './scene-resources.js?v=20261025-release1';
import {setupSceneWorkspace} from './scene-workspace.js?v=20261026-navigation3';
import {numberNewLayers} from './layer-names.js?v=20261025-release1';
import {paintTools,pageCanvasTools} from './tool-policy.js?v=20261025-release1';
import {validateLayerData} from './layer-validation.js?v=20261025-release1';
import {vectorControls} from './vector-edit.js?v=20261025-release1';
import {layerDecorations} from './layer-decorations.js?v=20261028-guide3';
import {CanvasDocuments,restoreCanvasDocuments,persistCanvasDocuments,readStored,documentKey} from './canvas-documents.js?v=20261025-release1';
import {setupCanvasDocumentTabs} from './canvas-documents-ui.js?v=20261025-release1';
import {EditorHistory,editorShortcut,typingTarget} from './editor-history.js?v=20261025-release1';
import {drawGuideComposite,drawGuidePass} from './guide-composite.js?v=20261028-guide3';
import {comicConfig,drawFolio,MAX_PAGES,MAX_CUTS} from './comic-format.js?v=20261025-release1';
import {normalizePageBalloons,nativeBalloon} from './balloon-model.js?v=20261025-release1';
import {loadProjectFonts} from './balloon-fonts.js?v=20261025-release1';
import {drawLayerThumbnail} from './layer-thumbnail-render.js?v=20261025-release1';
import {paintLayerCanvas} from './paint-layer-render.js?v=20261028-guide3';
import {prepareLayerImages} from './layer-effects.js?v=20261025-release1';
import {compositeLayer,compositeStack} from './layer-compositor.js?v=20261025-release1';
import {drawBlended,psdBlend,customBlend} from './blend-modes.js?v=20261025-release1';
import {queuePageComposite,guidePreviewScale} from './page-layer-view.js?v=20261028-guide3';
import {setupLayerCommands} from './layer-commands.js?v=20261028-guide3';
import {setupEyedropper} from './eyedropper.js?v=20261028-guide3';
import {canvasBlend} from './coloring.js?v=20261028-guide3';
import {layerKey,pageStack,pageLayerRank,pageLayerSettings} from './page-layer-stack.js?v=20261028-guide3';
import {presentPageLayers} from './page-layer-view.js?v=20261028-guide3';
import {projectFileBlob} from './project-file.js?v=20261025-release1';
import {setupRetakeUI} from './studio-retake.js?v=20261025-release1';
import {pngResolution} from './png-resolution.js?v=20261025-release1';
import {InkSession} from './ink-session.js?v=20261029-library1';
import {setupNavigator} from './navigator.js?v=20261028-guide3';
import {setupToolContext} from './tool-context.js?v=20261025-release1';
import {elementPoint,elementScreen,canvasDisplay} from './canvas-coordinates.js?v=20261025-release1';
import {setupPanelRecognition} from './panel-recognition.js?v=20261028-guide3';
import {localBackgroundPresets} from './background-presets.js?v=20261025-release1';
import {drawGuideImage,resizeCutBounds,cutRect,validateFrameGeometry,repairInheritedGuide} from './frame-geometry.js?v=20261025-release1';
import {setupCanvasWorkspace} from './canvas-workspace.js?v=20261025-release1';
import {setupStudioShell} from './studio-shell.js?v=20261025-release1';
import {setupCanvasPan} from './canvas-pan.js?v=20261025-release1';
import {balloonLayers,drawOutsideBalloons,layerCrop} from './balloon-render.js?v=20261025-release1';
import {setupFrameTransform} from './frame-transform.js?v=20261025-release1';
import {canChooseOutfit,casual} from './wardrobe-sets.js';
import {seedFigure,defaultPerson} from './mannequin.js?v=20261031-joint-handles';
import {setupSidebarCollapse} from './sidebar-collapse.js?v=20261025-release1';
import {setupSidebarWidth} from './sidebar-width.js?v=20261025-release1';
import {setupPanels} from './panels.js?v=20261028-guide3';
import {makePaper} from './paper-setup.js';
import {setupPages,paintFrame,maskFrame,frameOrder} from './pages.js?v=20261030-ssscolor1';
import {setupBookManager} from './book-manager.js?v=20261025-release1';
import {balloonDraw,setupBalloons} from './balloons.js?v=20261025-release1';
import {preparePencilLayer,ensureLayers,activePaint,layerStrokes,layerVisible,setupLayers} from './layers.js?v=20261028-guide3';
import {setupDrawing,paintStrokes} from './drawing.js?v=20261102-startup';
import './scroll-nav.js?v=20261025-release1';
import {SceneEditor,defaultScene,objToGLB} from './scene.js?v=20261031-stable';
import {writePsd,zipSync,strToU8} from './vendor/formats.js';
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID(),clone=x=>structuredClone(x),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const emptyScene=()=>({...defaultScene(),asset:'empty',people:[]});
const blankCut=(scene)=>({id:uid(),name:'새로운 장면',height:780,gap:240,width:90,strokes:[],bubbles:[],note:'',background:null,guide:null,scene:clone(scene||emptyScene()),visible:{background:true,sketch:true,text:true}});
let project={version:1,title:'무제',width:1000,pageHeight:20000,bleed:0,dpi:72,cuts:[],assets:{},defaultScene:defaultScene()},selected=null,zoom=.5,tool='select',editor,loading=false;
const backgrounds=localBackgroundPresets(()=>project,()=>save(),dataURL);
let inlineScene,pagesUI,frameTransform,scenePicking=false,sceneWorkspace;
let imageCache=new Map(),decodedImages=new Map(),saveTimer,toastTimer,db;
const selectedCut=()=>project.cuts.find(c=>c.id===selected);
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4500);}
let history=new EditorHistory(),canvasDocuments=new CanvasDocuments(),canvasTabs;
function checkpoint(label){
 history.checkpoint(project,selected);
 history.past.at(-1).label=typeof label==='string'?label:'원고 편집';
}
function restore(snapshot){if(!snapshot)return;frameTransform?.cancel();balloonUI.clear();editor?.close();project=snapshot.project;selected=project.cuts.some(c=>c.id===snapshot.selected)?snapshot.selected:project.cuts[0]?.id;lastSceneUndoCut=null;lastSceneUndo=0;loadProjectFonts(project);render();save();}
const sceneHistories=new SceneHistories();let undoDomain='canvas',restoringScene=false;
function undo(){balloonUI.finish();editor?.flush();const snapshot=history.undo(project,selected,keepCurrentScenes);restore(snapshot);if(snapshot)toast('되돌림 · '+(snapshot.label||'원고 편집'));}
function redo(){balloonUI.finish();editor?.flush();restore(history.redo(project,selected,keepCurrentScenes));}
async function sceneTravel(direction){
 if(!editor?.isOpen||editor.loading||restoringScene)return;
 editor.flush();const cut=project.cuts.find(c=>c.id===editor.cut?.id);if(!cut)return;
 const snapshot=sceneHistories.forCut(history,cut.id)[direction](captureScene(cut),cut.id);if(!snapshot)return;
 restoringScene=true;
 try{restoreSceneFields(cut,snapshot.project);project.defaultScene=clone(cut.scene);lastSceneUndoCut=null;lastSceneUndo=0;
  const cv=document.querySelector(`.panel-wrap[data-id="${cut.id}"] canvas`);if(cv)drawCut(cut,cv);
  await editor.open({...cut,pageWidth:project.width+project.bleed});save();
 }catch(error){toast('3D 되돌리기: '+error.message);}finally{restoringScene=false;}
}
function historyAction(direction){return undoDomain==='scene'&&editor?.isOpen?sceneTravel(direction):(direction==='undo'?undo():redo());}
for(const type of ['pointerdown','focusin'])document.addEventListener(type,event=>{
 if(event.target.closest?.('#undo,#redo'))return;
 undoDomain=event.target.closest?.('#sceneDialog')?'scene':'canvas';
},true);
async function initDB(){return new Promise((res,rej)=>{const request=indexedDB.open('scroll-studio-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('projects');request.onsuccess=()=>res(request.result);request.onerror=()=>rej(request.error);});}
function currentDocumentView(){const v=$('viewport').getBoundingClientRect();return {...canvasDocuments.active?.view,selected,zoom,tool,pageTabs:pagesUI?.getViewState(),center:elementPoint($('paper'),{clientX:v.left+v.width/2,clientY:v.top+v.height/2}),angle:canvasDisplay.angle,flip:canvasDisplay.flip};}
function captureDocument(create=false){if(create&&!canvasDocuments.active&&project.cuts.length)canvasDocuments.add(project);return canvasDocuments.capture(project,currentDocumentView(),history);}
async function persistDocument(doc=captureDocument()){
 if(!doc)return;
 const revision=doc.revision;
 if(doc===canvasDocuments.active){
  doc.view.lastUsed=Date.now();
  const cv=document.querySelector('.page-thumbnail.active canvas')||document.querySelector('.panel-wrap.selected>canvas');
  if(cv&&cv.width>1){const ratio=Math.min(1,200/Math.max(cv.width,cv.height)),thumb=canvas(Math.max(1,Math.round(cv.width*ratio)),Math.max(1,Math.round(cv.height*ratio)));thumb.getContext('2d').drawImage(cv,0,0,thumb.width,thumb.height);doc.view.thumbnail=thumb.toDataURL('image/png');}
 }
 try{await persistCanvasDocuments(db,canvasDocuments,[doc]);doc.savedRevision=revision;if(canvasDocuments.active===doc&&doc.revision===revision)$('saveState').textContent='✓ 이 원고 저장됨';}
 catch(e){if(canvasDocuments.active===doc)$('saveState').textContent='자동 저장 실패 · 파일로 저장하세요';throw e;}
}
function save(){pagesUI?.scheduleThumbs();clearTimeout(saveTimer);const doc=captureDocument(true);if(!doc)return;doc.revision++;canvasTabs?.render();$('saveState').textContent='저장 중…';saveTimer=setTimeout(()=>{if(document.querySelector('canvas[data-drawing]')){save();return;}persistDocument(doc).catch(e=>toast(e.message));},500);}
function prepareDocumentChange(){balloonUI.finish();frameTransform?.cancel();editor?.flush();hideDock();drawing.clearSelection();if(!$('recognitionToolbar')?.hidden)$('recognitionCancel')?.click();const doc=captureDocument();clearTimeout(saveTimer);if(doc)persistDocument(doc).catch(e=>toast(e.message));return doc;}
function applyDocumentView(doc){
 project=doc.project;history=doc.history;const view=doc.view||{};selected=project.cuts.some(c=>c.id===view.selected)?view.selected:project.cuts[0]?.id;zoom=clamp(Number(view.zoom)||.35,.05,3);canvasDisplay.angle=Number(view.angle)||0;canvasDisplay.flip=!!view.flip;$('paper').style.transform=`rotate(${canvasDisplay.angle}deg) scaleX(${canvasDisplay.flip?-1:1})`;pagesUI.restoreViewState(view.pageTabs);lastSceneUndoCut=null;lastSceneUndo=0;previewOverlay=null;
}
function restoreDocumentPosition(doc){canvasView.layout();if(doc.view?.center?.every(Number.isFinite)){const p=elementScreen($('paper'),doc.view.center),r=$('viewport').getBoundingClientRect();$('viewport').scrollLeft+=p[0]-r.left-r.width/2;$('viewport').scrollTop+=p[1]-r.top-r.height/2;}else canvasView.home();}
async function activateDocument(id){
 if(loading)throw Error('현재 불러오기·내보내기를 마친 뒤 원고를 전환하세요.');if(id===canvasDocuments.activeId)return;
 prepareDocumentChange();const doc=canvasDocuments.activate(id);loading=true;
 try{applyDocumentView(doc);await loadProjectFonts(project);render();setTool(doc.view.tool||'draw');restoreDocumentPosition(doc);$('welcome').close();await persistDocument(doc);}finally{loading=false;canvasTabs?.render();}
}
async function closeDocument(id){
 if(loading)throw Error('현재 작업이 끝난 뒤 원고를 닫아 주세요.');const doc=canvasDocuments.documents.find(d=>d.id===id);if(!doc)return;
 loading=true;try{const wasActive=doc===canvasDocuments.active;if(wasActive)prepareDocumentChange();await persistDocument(doc);
 const next=canvasDocuments.close(id);
 if(wasActive){if(next){applyDocumentView(next);await loadProjectFonts(project);render();setTool(next.view.tool||'draw');restoreDocumentPosition(next);}else{project={version:1,title:'무제',width:1000,pageHeight:20000,bleed:0,dpi:72,cuts:[],assets:{},defaultScene:emptyScene()};selected=null;history=new EditorHistory();pagesUI.restoreViewState(null);render();$('resumeProject').hidden=true;$('welcome').showModal();}}
 await persistCanvasDocuments(db,canvasDocuments);canvasTabs?.render();}finally{loading=false;}
}
async function reopenDocument(id){
 if(loading)throw Error('현재 작업이 끝난 뒤 원고를 열어 주세요.');
 loading=true;try{const record=await readStored(db,documentKey(id));if(!record?.project)throw Error('이 브라우저에서 원고 자료를 찾지 못했습니다.');
 const p=validateProject(record.project);prepareDocumentChange();const doc=canvasDocuments.add(p,record.view||{},id);applyDocumentView(doc);await loadProjectFonts(project);render();setTool(doc.view.tool||'draw');restoreDocumentPosition(doc);$('welcome').close();await persistDocument(doc);canvasTabs?.render();}finally{loading=false;}
}
function downloadDocument(id=canvasDocuments.activeId){
 if(id===canvasDocuments.activeId){balloonUI.finish();editor?.flush();captureDocument();}
 const doc=canvasDocuments.documents.find(d=>d.id===id);if(!doc)return;
 download(projectFileBlob(doc.project),(doc.project.title||'원고').replace(/[\\/:*?"<>|]/g,'_')+'.scroll.json');persistDocument(doc).catch(e=>toast(e.message));
}

async function getImage(src){
 if(!src)return null;
 if(imageCache.has(src)){const hit=imageCache.get(src);imageCache.delete(src);imageCache.set(src,hit);return hit;}
 const promise=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{
  decodedImages.set(src,image);let bytes=[...decodedImages.values()].reduce((n,i)=>n+i.width*i.height*4,0);
  for(const key of imageCache.keys()){if(bytes<=48*1024*1024&&imageCache.size<=24)break;if(key===src||!decodedImages.has(key))continue;const old=decodedImages.get(key);bytes-=old.width*old.height*4;imageCache.delete(key);decodedImages.delete(key);}
  resolve(image);
 };image.onerror=()=>{imageCache.delete(src);decodedImages.delete(src);reject(Error('이미지를 읽지 못했습니다.'));};image.src=src;});
 imageCache.set(src,promise);return promise;
}
function canvas(w,h){let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;}
const strokeDraw=paintStrokes;
const bubbleDraw=balloonDraw;
function cutLayerIds(c){return ['paper',...(c.background||c.guide?['guideScene']:[]),...c.paintLayers.filter(l=>layerStrokes(c,l.id).length||l.bitmap||l.generated||l.adjustment||c.activeLayer===l.id).map(l=>l.id),...(!c.pageBase?['frame']:[]),'text'];}
async function cutLayers(c,scale=1,includeOutside=true,images={},only=null){
 ensureLayers(c);const stack=pageStack(project,c.pageId),wanted=id=>!only||only===id;
 const nativeWidth=(project.width+project.bleed)*c.width/100,w=Math.max(1,Math.round(nativeWidth*scale)),h=Math.max(1,Math.round(c.height*scale)),layers=[];
 if(wanted('paper')){const paper=canvas(w,h);paper.getContext('2d').fillStyle='#fafbf8';if((!c.pageId||c.pageBase||c.frame?.fill)&&!(c.pageBase&&c.onTop))paper.getContext('2d').fillRect(0,0,w,h);layers.push({id:'paper',name:'종이',canvas:paper});}
 if(wanted('guideScene')&&(c.background||c.guide||images.background||images.guide)){
  const cv=canvas(w,h),sources={};for(const key of ['background','guide'])sources[key]=images[key]||await getImage(c[key]);
  drawGuideComposite(cv.getContext('2d'),sources,c,w,h,project.width+project.bleed);
  layers.push({id:'guideScene',name:'3D 가이드 · 배경 + 인물',canvas:cv,opacity:c.guideOpacity/100,hidden:!c.visible.background||!guideShown(c)});
 }else if(['background','guide'].includes(only)&&(c[only]||images[only])){
  const cv=canvas(w,h);drawGuideImage(cv.getContext('2d'),images[only]||await getImage(c[only]),c,w,h,project.width+project.bleed);
  layers.push({id:only,name:only==='guide'?'3D 인물 가이드':'BG · 배경',canvas:cv,opacity:c.layerSettings[only].opacity/100*c.guideOpacity/100,hidden:!c.layerSettings[only].visible||!c.visible.background||!guideShown(c)});
 }
 for(const l of c.paintLayers){if(!wanted(l.id))continue;const strokes=layerStrokes(c,l.id);if(!strokes.length&&!l.bitmap&&!l.generated&&!l.adjustment&&c.activeLayer!==l.id)continue;const images=await prepareLayerImages(c,l.id);const cv=paintLayerCanvas(c,l,w,h,new Set(),images);layers.push({id:l.id,draft:!!l.draft,adjustment:l.adjustment,blendMode:l.blendMode||'normal',name:(l.group?l.group+' / ':'')+l.name,canvas:cv,opacity:l.opacity/100,hidden:!layerVisible(c,l)||!c.visible.sketch});}
 for(const l of layers)maskFrame(l.canvas.getContext('2d'),c,w,h);
 if(!c.pageBase&&wanted('frame')){const frame=canvas(w,h);paintFrame(frame.getContext('2d'),{...c,widthPixels:nativeWidth},w,h);layers.push({id:'frame',name:'컷 테두리',canvas:frame});}
 if(wanted('text'))layers.push(...balloonLayers(c,w,h,canvas,maskFrame,includeOutside).map(l=>({...l,id:'text'})));
 return stack?layers.map(l=>pageLayerSettings(stack,c,l)):layers;
}

let previousScale=1;
document.addEventListener('tool-change',()=>{
 const scale=guidePreviewScale();
 if(previousScale===scale)return;
 previousScale=scale;
 for(const c of project.cuts){
  if(c.pageId||!(c.background||c.guide))continue;
  const cv=document.querySelector('.panel-wrap[data-id="'+CSS.escape(c.id)+'"] canvas');
  if(cv)drawCut(c,cv);
 }
});
async function drawCut(c,target){if(target.dataset.inking){target.dataset.inkRedraw='1';return;}previewOverlay=null;const version=(target.dataset.drawVersion=String((+target.dataset.drawVersion||0)+1));target.dataset.drawPending=version;let layers=await cutLayers(balloonUI.previewCut(c),target.width/((project.width+project.bleed)*c.width/100),false);if(target.dataset.drawPending===version)delete target.dataset.drawPending;if(target.dataset.drawVersion!==version){for(const l of layers)l.canvas.width=1;return;}if(!c.pageId)for(const l of layers)if(l.id==='guideScene')l.opacity*=guidePreviewScale();let ctx=target.getContext('2d');ctx.clearRect(0,0,target.width,target.height);for(const l of layers)compositeLayer(ctx,l,0,0,target.width,target.height);if(!presentPageLayers(project,c,target,layers))for(const l of layers)l.canvas.width=1;if(target.isConnected){balloonUI.paint(c,target);layerDecorations(c,target);vectorControls(c,target,{checkpoint,changed:()=>{drawCut(c,target);save();}});document.dispatchEvent(new Event('canvas-painted'));}}
async function drawFramePreview(c,target){
 const native=(project.width+project.bleed)*c.width/100,scale=Math.min(1,zoom*Math.min(devicePixelRatio,1.5),1200/Math.max(native,c.height)),w=Math.max(1,Math.round(native*scale)),h=Math.max(1,Math.round(c.height*scale));
 const version=target.dataset.drawVersion=String((+target.dataset.drawVersion||0)+1),images=editor?.captureFrame({...c,pageWidth:project.width+project.bleed},w,h)||{},cut=images.background?{...c,guideLayout:{x:0,y:0,w:native,h:c.height}}:c;
 let layers;try{layers=await cutLayers(cut,w/native,false,images);if(target.dataset.drawVersion!==version)return;target.width=w;target.height=h;const ctx=target.getContext('2d');for(const l of layers)compositeLayer(ctx,l,0,0,w,h);target.dataset.framePreview=images.background?'3d':'image';if(presentPageLayers(project,c,target,layers))layers=[];balloonUI.paint(c,target);layerDecorations(c,target);vectorControls(c,target,{checkpoint,changed:()=>{drawCut(c,target);save();}});document.dispatchEvent(new Event('canvas-painted'));}
 finally{for(const l of layers||[])l.canvas.width=1;for(const im of Object.values(images))im.width=1;}
}
function beginStroke(c,cv,stroke,options){
 const layer=activePaint(c);if(!layer||layer.bitmap||layer.generated||layer.adjustment||layer.mask||layer.alphaLock||layer.expression||layer.colorEffect||layer.lineExtract||layer.transform||stroke.selectionMask||!c.pageId&&(layer.clipTo||layer.blendMode&&layer.blendMode!=='normal')||layer.outline||['background','guide'].some(key=>c[key]&&!decodedImages.has(c[key])))return null;
 if(cv.dataset.drawPending)cv.dataset.inkRedraw='1';previewOverlay=null;cv.dataset.drawVersion=String((+cv.dataset.drawVersion||0)+1);cv.dataset.inking='1';
 const display=c.pageId?[...document.querySelectorAll('.page-render-layer')].find(el=>el.dataset.cut===c.id&&el.dataset.layer===layer.id):null;
 const inkCut=display?{...c,onTop:true,paintLayers:[{...layer,opacity:100}],bubbles:[],background:null,guide:null,visible:{sketch:true},frame:{...c.frame,fill:false,visible:false}}:c;
 const baseLayer=c.paintLayers.find(l=>l.id===layer.clipTo),clipMask=layer.clipTo?(baseLayer&&layerVisible(c,baseLayer)&&baseLayer.opacity?paintLayerCanvas(c,baseLayer,cv.width,cv.height):canvas(cv.width,cv.height)):null;
 const session=new InkSession(display?inkCut:{...inkCut,guideOpacity:inkCut.guideOpacity*guidePreviewScale()},display||cv,stroke,{...options,clipMask,pageWidth:project.width+project.bleed,images:Object.fromEntries(['background','guide'].map(key=>[key,decodedImages.get(c[key])])),guides:guideShown(c)});
 return {update:()=>{session.update();queuePageComposite();},finish(){session.update(true);cv.dataset.inkStats=JSON.stringify(session.stats);session.dispose();delete cv.dataset.inking;if(display||cv.dataset.inkRedraw){delete cv.dataset.inkRedraw;drawCut(c,cv);}else{balloonUI.paint(c,cv);document.dispatchEvent(new Event('canvas-painted'));}}};
}
function select(id){const changed=id!==selected;if(changed){if(inlineScene?.active)inlineScene.exit();editor?.flush();balloonUI.clear();}selected=id;pagesUI?.selected();frameTransform?.sync({showHandles:true});document.querySelectorAll('.panel-wrap').forEach(el=>el.classList.toggle('selected',el.dataset.id===id));document.querySelectorAll('.cut-thumb').forEach(el=>el.classList.toggle('selected',el.dataset.id===id));properties();layerPanel.render();if((changed||scenePicking)&&!selectedCut()?.pageBase&&(editor?.isOpen||(project.pages&&!$('sceneDialog').hidden)))openScene();}
function render(options={}){if(canvasDocuments.active)canvasDocuments.active.project=project;canvasTabs?.render();balloonUI.clear();normalizePageBalloons(project);for(const c of project.cuts)for(const b of c.bubbles)nativeBalloon(b,(project.width+project.bleed)*c.width/100);drawing.clearSelection();if(pagesUI?.render()){properties();layerPanel.render();pagesUI.selected();frameTransform?.sync();if(!selectedCut()?.pageBase&&(editor?.isOpen||!$('sceneDialog').hidden)){if(options.preserveScene&&editor?.isOpen){editor.resize();editor.previewDirty=true;editor.invalidate();}else openScene();}return;}const totalWidth=project.width+project.bleed;$('title').value=project.title;$('paper').style.width=totalWidth*zoom+'px';$('paper').replaceChildren();$('cutList').replaceChildren();$('count').textContent=project.cuts.length+' CUTS';$('zoomLabel').textContent=Math.round(zoom*100)+'%';$('dimensions').textContent=`${totalWidth} × ${contentHeight().toLocaleString()} px · ${project.dpi} dpi`;$('canvasLabel').textContent=`WEBTOON / ${project.cuts.length.toString().padStart(2,'0')} CUTS`;
 let top=document.createElement('div');top.style.height=80*zoom+'px';$('paper').append(top);
 project.cuts.forEach((c,i)=>{let wrap=document.createElement('div');wrap.className='panel-wrap'+(c.id===selected?' selected':'');wrap.dataset.id=c.id;wrap.style.width=c.width+'%';wrap.style.height=c.height*zoom+'px';let cv=canvas(totalWidth*c.width/100,c.height);cv.setAttribute('aria-label',`컷 ${i+1} ${c.name}`);cv.setAttribute('role','img');wrap.append(cv);$('paper').append(wrap);let gap=document.createElement('div');gap.className='gap';gap.style.height=c.gap*zoom+'px';gap.innerHTML=`<span>${c.gap} px · 여백</span>`;$('paper').append(gap);drawCut(c,cv);bindCanvas(c,cv);let bt=document.createElement('button');bt.className='cut-thumb'+(c.id===selected?' selected':'');bt.dataset.id=c.id;let im=document.createElement('img');im.className='thumb-image';im.alt='';if(c.background)im.src=c.background;else im.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="57"><rect width="48" height="57" fill="#e9ece4"/><rect x="5" y="10" width="38" height="37" fill="none" stroke="#939f90"/></svg>');let info=document.createElement('div'),b=document.createElement('b'),sm=document.createElement('small');b.textContent=`${String(i+1).padStart(2,'0')}  ${c.name}`;sm.textContent=`${c.height} px · ${c.reference?'CLIP 가이드':assetName(c.scene?.asset)}`;info.append(b,sm);bt.append(im,info);bt.onclick=()=>{select(c.id);wrap.scrollIntoView({behavior:'smooth',block:'center'});};$('cutList').append(bt);});properties();layerPanel.render();if(editor?.isOpen)openScene();}
function properties(){const c=selectedCut();if(!c)return;ensureLayers(c);$('selectedLabel').textContent=String(project.cuts.indexOf(c)+1).padStart(2,'0');$('cutName').value=c.name;$('cutHeight').value=c.height;$('cutGap').value=c.gap;$('cutWidth').value=c.width;$('note').value=c.note;for(const [id,key]of [['showBg','background'],['showSketch','sketch'],['showText','text']])$(id).checked=c.visible[key];$('bubbleList').replaceChildren();c.bubbles.forEach((b,i)=>{let el=document.createElement('button');el.textContent=`✕ 대사 ${i+1}: ${b.text.slice(0,18)}`;el.title='이 대사 삭제';el.onclick=()=>{if(c.layerSettings.text.locked){toast('대사 레이어의 잠금을 해제하세요.');return;}checkpoint();c.bubbles.splice(i,1);render();save();};$('bubbleList').append(el);});$('status').textContent=`${assetName(c.scene?.asset)} · ${c.scene?.people.length||0}명 · 다음 컷에도 이 공간이 이어집니다`;}
function assetName(id){return {room:'스튜디오',castle:'성문','interaction-room':'상호작용 연습실','stair-room':'계단 연습실',empty:'빈 공간'}[id]||backgrounds.assets()[id]?.name||'배경 없음';}
function addCut(){if(project.pages)return pagesUI.addDefault();editor?.flush();checkpoint();const previous=selectedCut()||project.cuts.at(-1);const c=blankCut(previous?.scene||project.defaultScene);if(previous){c.background=previous.background;c.guide=previous.guide;c.width=previous.width;c.height=previous.height;c.guideOpacity=previous.guideOpacity;c.layerSettings=clone(previous.layerSettings);c.paintLayers=clone(previous.paintLayers);c.layerGroups=clone(previous.layerGroups);c.activeLayer=previous.activeLayer;}c.guideVisible=project.cutGuidesDefault!==false;numberNewLayers(project,c);if(c.guideVisible)seedFigure(c);c.name=`장면 ${project.cuts.length+1}`;const idx=previous?project.cuts.indexOf(previous)+1:0;project.cuts.splice(idx,0,c);selected=c.id;render();save();document.querySelector(`.panel-wrap[data-id="${c.id}"]`)?.scrollIntoView({behavior:'smooth',block:'center'});}
function bindCanvas(c,cv){balloonUI.bind(c,cv);drawing.bind(c,cv);}
function addBubble(c,position=[.1,.08]){if($('dialogue').value.trim())$('balloonText').value=$('dialogue').value;balloonUI.show();balloonUI.add(c,position);}
function contentHeight(){if(project.pages)return project.pages.length*project.pageHeight;return Math.max(300,80+project.cuts.reduce((n,c)=>n+c.height+c.gap,0));}
function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function safeName(){return project.title.replace(/[\\/:*?"<>|]/g,'_')||'웹툰';}
async function dataURL(blob){return new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob);});}
async function busy(label,task){if(loading)return;loading=true;let el=document.createElement('div');el.className='busy-overlay';el.textContent=label;(document.querySelector('dialog:modal')||document.body).append(el);try{return await task();}catch(e){console.error(e);toast('처리하지 못했습니다: '+e.message);}finally{loading=false;el.remove();}}
function validateProject(p){if(!p||p.version!==1||!Array.isArray(p.cuts)||p.cuts.length>MAX_CUTS)throw Error('올바른 webtoonu 프로젝트가 아닙니다.');if(!Number.isFinite(p.width)||p.width<320||p.width>8192)throw Error('캔버스 폭이 올바르지 않습니다.');p.bleed=[0,50,100].includes(p.bleed)?p.bleed:0;p.pageHeight=Number.isInteger(p.pageHeight)&&p.pageHeight>=320&&p.pageHeight<=20000?p.pageHeight:20000;p.dpi=[72,150,300,600].includes(p.dpi)?p.dpi:72;if(p.format==='comic'){const checked=comicConfig({dpi:p.dpi,comic:p.comic});p.comic=checked.comic;if(Math.abs(checked.width-p.width)>1||Math.abs(checked.pageHeight-p.pageHeight)>1)throw Error('출판만화 용지 크기와 픽셀 크기가 일치하지 않습니다.');}p.assets=p.assets||{};if(Object.keys(p.assets).length>100)throw Error('배경은 100개까지 지원합니다.');for(let a of Object.values(p.assets))if(typeof a.data!=='string'||!a.data.startsWith('data:'))throw Error('외부 배경 링크는 지원하지 않습니다.');if(p.pages){if(!Array.isArray(p.pages)||!p.pages.length||p.pages.length>MAX_PAGES||new Set(p.pages.map(x=>x.id)).size!==p.pages.length)throw Error('페이지 정보가 올바르지 않습니다.');for(const pg of p.pages)if(p.cuts.filter(c=>c.pageId===pg.id&&c.pageBase).length!==1)throw Error('페이지 러프가 없습니다.');for(const c of p.cuts)if(!p.pages.some(pg=>pg.id===c.pageId)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||c.x<0||c.y<0||c.y+c.height>p.pageHeight+1e-6||c.x+p.width*c.width/100>p.width+1)throw Error('컷의 페이지 위치가 올바르지 않습니다.');}for(let c of p.cuts){validateFrameGeometry(c);repairInheritedGuide(c);if(!Number.isFinite(c.height)||c.height<160||c.height>(c.pageBase?20000:5000)+1e-6||!Number.isFinite(c.gap)||c.gap<0||c.gap>3000)throw Error('컷 크기가 올바르지 않습니다.');c.width=clamp(Number(c.width)||90,p.pages?Math.min(4,8000/p.width):40,100);c.visible=c.visible||{background:true,sketch:true,text:true};if(c.frame?.path&&(!Array.isArray(c.frame.path)||c.frame.path.length<3||c.frame.path.length>2000||c.frame.path.some(pt=>!Array.isArray(pt)||pt.length!==2||pt.some(v=>!Number.isFinite(v)||v<0||v>1))))throw Error('컷 테두리 경로가 올바르지 않습니다.');c.strokes=c.strokes||[];c.bubbles=c.bubbles||[];c.scene=c.scene||defaultScene();if(c.scene.people.length>30)throw Error('컷당 인물은 30명까지 지원합니다.');for(const s of [c.background,c.guide])if(s&&!s.startsWith('data:image/'))throw Error('지원하지 않는 이미지입니다.');}return validateLayerData(p);}
function library(){showBackgroundLibrary({project,assets:backgrounds.assets(),importFile:()=>chooseModelFile('library'),select:async id=>{try{await openScene();if(editor?.isOpen)await editor.selectAsset(id);else toast('배경을 넣을 컷을 먼저 선택하세요.');}catch(error){toast('배경 로드 실패: '+error.message);}}});}
let lastSceneUndo=0,lastSceneUndoCut=null;
const originalRight=document.querySelector('aside.right');
const scenePrompt=document.createElement('p');scenePrompt.id='scenePickPrompt';scenePrompt.textContent='수정할 컷을 선택해 주세요';$('sceneDialog').append(scenePrompt);
function chooseSceneCut(){editor?.close();setTool('select');showDock();scenePicking=true;$('sceneDialog').classList.add('scene-picking');$('dockCutTitle').textContent='컷 선택';$('liveStatus').textContent='캔버스에서 컷을 클릭하세요';}

function focusSelectedCut(){
 const cut=selectedCut();if(!cut||cut.pageBase||document.body.classList.contains('scene-maximized'))return;
 const viewport=$('viewport'),find=()=>[...$('paper').querySelectorAll('.panel-wrap')].find(el=>el.dataset.id===cut.id);
 canvasView.layout();const box=find()?.getBoundingClientRect();if(!box?.width||!box.height)return;
 const scale=Math.min((viewport.clientWidth-48)/box.width,(viewport.clientHeight-48)/box.height);
 if(scale>0)changeZoom(zoom*scale);
 requestAnimationFrame(()=>{if(selected!==cut.id)return;canvasView.layout();const r=find()?.getBoundingClientRect(),v=viewport.getBoundingClientRect();if(r)viewport.scrollBy({left:r.left+r.width/2-v.left-viewport.clientWidth/2,top:r.top+r.height/2-v.top-viewport.clientHeight/2,behavior:'instant'});});
}
function showDock(){const newlyOpened=$('sceneDialog').hidden;document.body.classList.remove('focus-mode');document.querySelector('.workspace').classList.add('dock-open');$('sceneDialog').hidden=false;$('sceneDivider').hidden=false;$('dockProperties').append(originalRight);if(newlyOpened){$('sceneDialog').classList.remove('show-properties');$('dockProperties').hidden=true;$('dockPropsToggle').setAttribute('aria-pressed','false');requestAnimationFrame(()=>{canvasView.layout();focusSelectedCut();});}}
function hideDock(){sceneWorkspace?.restore();scenePicking=false;$('sceneDialog').classList.remove('scene-picking');editor?.close();inlineScene?.reset();$('sceneDialog').hidden=true;$('sceneDivider').hidden=true;document.querySelector('.workspace').classList.remove('dock-open');document.querySelector('.workspace').append(originalRight);}
$('closeScene').onclick=hideDock;
$('dockPropsToggle').onclick=()=>{const show=$('dockProperties').hidden;$('dockProperties').hidden=!show;$('sceneDialog').classList.toggle('show-properties',show);$('dockPropsToggle').setAttribute('aria-pressed',String(show));};
let previewOverlay=null;
function guideShown(c){return c.guideVisible!==false&&project.cuts.find(x=>x.pageBase&&x.pageId===c.pageId)?.pageGuidesVisible!==false;}
let previewGuide=null;
function previewScene(source,id,filter,pass='all'){
 const c=project.cuts.find(c=>c.id===id),cv=document.querySelector(`.panel-wrap[data-id="${id}"] canvas`);
 if(!c||!cv)return;if(cv.dataset.inking){cv.dataset.inkRedraw='1';return;}
 if(c.pageId&&!c.background&&c.scene.asset==='empty'&&!c.scene.people.length)return;
 ensureLayers(c);
 const display=c.pageId?[...document.querySelectorAll('.page-render-layer')].find(el=>el.dataset.cut===id&&el.dataset.layer==='guideScene'):null;
 if(c.pageId&&!display)return;
 const w=display?.width||cv.width,h=display?.height||cv.height;
 if(!previewGuide||previewGuide.id!==id||previewGuide.canvas.width!==w||previewGuide.canvas.height!==h){if(previewGuide)previewGuide.canvas.width=1;previewGuide={id,canvas:canvas(w,h)};}
 const gc=previewGuide.canvas.getContext('2d');if(pass!=='guide')gc.clearRect(0,0,w,h);
 if(pass==='background'&&c.scene.transparentStage&&c.scene.asset==='empty')return;
 gc.save();gc.filter=filter;drawGuidePass(gc,source,{...c,guideLayout:null},pass==='guide'?'guide':'background',w,h,project.width+project.bleed);gc.restore();
 if(pass==='background')return;
 if(display){const ctx=display.getContext('2d');ctx.clearRect(0,0,w,h);ctx.drawImage(previewGuide.canvas,0,0);maskFrame(ctx,c,w,h);queuePageComposite();return;}
 cv.dataset.drawVersion=String((+cv.dataset.drawVersion||0)+1);const cx=cv.getContext('2d');cx.clearRect(0,0,w,h);cx.fillStyle='#fafbf8';cx.fillRect(0,0,w,h);
 if(c.visible.background&&guideShown(c)){cx.save();cx.globalAlpha=c.guideOpacity/100*guidePreviewScale();cx.drawImage(previewGuide.canvas,0,0);cx.restore();}
 if(!previewOverlay||previewOverlay.id!==id||previewOverlay.width!==cv.width||previewOverlay.height!==cv.height){const overlay=canvas(cv.width,cv.height),oc=overlay.getContext('2d');if(c.visible.sketch)for(const l of c.paintLayers){if(!layerVisible(c,l))continue;const rough=paintLayerCanvas(c,l,cv.width,cv.height);oc.save();oc.globalAlpha=l.opacity/100;oc.globalCompositeOperation=canvasBlend(l.blendMode);oc.drawImage(rough,0,0);oc.restore();rough.width=1;}if(c.visible.text&&c.layerSettings.text.visible){oc.save();oc.globalAlpha=c.layerSettings.text.opacity/100;balloonUI.previewCut(c).bubbles.filter(b=>b.clipToFrame).forEach(b=>bubbleDraw(oc,b,cv.width,cv.height));oc.restore();}previewOverlay={id,width:cv.width,height:cv.height,canvas:overlay};}cx.drawImage(previewOverlay.canvas,0,0);const fc=canvas(cv.width,cv.height);paintFrame(fc.getContext('2d'),{...c,widthPixels:(project.width+project.bleed)*c.width/100},cv.width,cv.height);cx.drawImage(fc,0,0);maskFrame(cx,c,cv.width,cv.height);}
async function openScene({captureOnly=false,previewOnly=false,inline=false,newFigure=false,backgroundId=null}={}){document.getElementById('sceneRetry')?.remove();if(!inline&&inlineScene?.active)inlineScene.exit();if(selectedCut()?.pageBase){chooseSceneCut();return;}scenePicking=false;$('sceneDialog').classList.remove('scene-picking');if(!selectedCut())addCut();try{if(!captureOnly&&!inline)showDock();if(!editor)editor=new SceneEditor(()=>backgrounds.assets(),(patch,cutId,{live,movement,transform,initial}={})=>{const target=project.cuts.find(c=>c.id===cutId);if(!target)return;const now=Date.now();if(!initial&&!restoringScene&&JSON.stringify(target.scene)!==JSON.stringify(patch.scene)&&(movement||transform||!live||lastSceneUndoCut!==cutId||now-lastSceneUndo>900)){sceneHistories.forCut(history,cutId).checkpoint(captureScene(target),cutId);lastSceneUndo=now;lastSceneUndoCut=cutId;}const addedGuide=(!target.background&&patch.background)||(!target.guide&&patch.guide);if(addedGuide&&!target.guide&&!target.background&&!target.scene?.people?.length&&target.scene?.asset==='empty')target.guideVisible=true;
 const inkChanged=target.scene?.inkOnly!==patch.scene?.inkOnly||target.scene?.backgroundInk!==patch.scene?.backgroundInk;Object.assign(target,patch);if(!initial)target.sceneUsedAt=now;if((addedGuide||inkChanged)&&selected===cutId)layerPanel.render();if(selected===cutId)project.defaultScene=clone(patch.scene);const cv=document.querySelector(`.panel-wrap[data-id="${cutId}"] canvas`);if(cv)drawCut(target,cv);const thumbnail=document.querySelector(`.cut-thumb[data-id="${cutId}"] img`);if(thumbnail&&patch.background)thumbnail.src=patch.background;const info=document.querySelector(`.cut-thumb[data-id="${cutId}"] small`);if(info)info.textContent=`${target.height} px · ${assetName(target.scene.asset)}`;save();if(!live)toast('현재 구도를 저장했습니다.');},()=>{chooseModelFile('scene');},previewScene,id=>backgrounds.resolve(id));const c=selectedCut();$('dockCutTitle').textContent=project.pages?c.name:`${String(project.cuts.indexOf(c)+1).padStart(2,'0')} · ${c.name}`;$('liveStatus').textContent='컷과 연결됨';await editor.open({...c,pageWidth:project.width+project.bleed},{transient:previewOnly,newFigure});if(backgroundId&&editor.cut?.id===c.id){await editor.selectAsset(backgroundId);await editor.advanced.skies.ready;}if(captureOnly&&editor.cut.id===c.id){if(!previewOnly)editor.apply({live:true});editor.close();}return editor;}catch(e){const retry=document.createElement('button');retry.id='sceneRetry';
 retry.textContent='3D 열기 실패 · '+e.message+' · 다시 시도';
 retry.onclick=()=>openScene();$('workStrip').after(retry);toast(retry.textContent);}}
const divider=$('sceneDivider');function dockWidth(value){const workspace=document.querySelector('.workspace'),max=Math.max(340,workspace.clientWidth-300),size=clamp(value,340,Math.min(800,max));workspace.style.setProperty('--dock-width',size+'px');divider.setAttribute('aria-valuenow',Math.round(size));}
divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);divider.dataset.drag='1';document.body.classList.add('resizing-dock');};divider.onpointermove=e=>{if(divider.dataset.drag==='1')dockWidth(document.querySelector('.workspace').getBoundingClientRect().right-e.clientX);};const endResize=()=>{delete divider.dataset.drag;document.body.classList.remove('resizing-dock');};divider.onpointerup=endResize;divider.onpointercancel=endResize;divider.onlostpointercapture=endResize;divider.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();dockWidth(Number(divider.getAttribute('aria-valuenow'))+(e.key==='ArrowLeft'?20:-20));}};

function chooseModelFile(mode){if(loading)return toast('현재 불러오기가 끝난 뒤 다시 선택하세요.');const input=$('modelFile');(document.querySelector('dialog:modal')||document.body).append(input);input.dataset.mode=mode;input.click();}
async function fbxBackground(file){
 const [{FBXLoader},{GLTFExporter},{LoadingManager}]=await Promise.all([import('three/addons/loaders/FBXLoader.js'),import('three/addons/exporters/GLTFExporter.js'),import('three')]);
 const manager=new LoadingManager(),urls=new Set();
 // Never request paths referenced by an imported file.
 manager.setURLModifier(url=>{
  if(url.startsWith('blob:')){urls.add(url);return url;}
  return url.startsWith('data:image/')?url:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
 });
 const ready=new Promise(resolve=>manager.onLoad=resolve);
 manager.itemStart('fbx');
 let root;
 try{
  root=new FBXLoader(manager).parse(await file.arrayBuffer(),'');
  manager.itemEnd('fbx');await ready;
  let meshes=0;root.traverse(o=>{if(o.isMesh)meshes++;});
  if(!meshes)throw Error('배경용 메시가 없는 FBX입니다.');
  return await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false,maxTextureSize:4096});
 }finally{if(root)releaseObjects(root,{source:true});for(const url of urls)URL.revokeObjectURL(url);}
}
async function importModel(file,mode){if(!file)return;const status=$('startImportStatus');if(mode==='start'){status.hidden=false;status.textContent=file.name+' · 불러오는 중…';}if(file.size>150*1024*1024){status.textContent='150MB 이하의 모델을 사용해 주세요.';toast(status.textContent);return;}await busy(`${file.name} · 3D 형상을 읽고 있습니다…`,async()=>{try{const ext=file.name.split('.').pop().toLowerCase();let bytes;if(ext==='skp'){bytes=await new Promise((resolve,reject)=>{const worker=new Worker('./skp-worker.js?v=20261025-release1',{type:'module'});const timer=setTimeout(()=>{worker.terminate();reject(Error('SKP 변환이 120초를 초과했습니다.'));},120000);worker.onmessage=e=>{clearTimeout(timer);worker.terminate();e.data.error?reject(Error(e.data.error)):resolve(e.data.bytes);};worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message));};file.arrayBuffer().then(b=>worker.postMessage(b,[b])).catch(reject);});}else if(ext==='blend'){if(!['127.0.0.1','localhost'].includes(location.hostname)){throw Error('Blender 원본은 로컬 실행판에서 열어주세요. 또는 Blender에서 GLB로 내보내어 이 라이브러리에 추가하세요.');}let r=await fetch('/api/blend',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});if(!r.ok)throw Error(await r.text());bytes=await r.arrayBuffer();}else if(ext==='fbx')bytes=await fbxBackground(file);else if(ext==='obj')bytes=await objToGLB(await file.text());else if(ext==='glb')bytes=await file.arrayBuffer();else throw Error('SKP, BLEND, FBX, GLB, OBJ 파일을 선택하세요.');const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const buffer=bytes instanceof ArrayBuffer?bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);const {DRACOLoader}=await import('three/addons/loaders/DRACOLoader.js');const decoder=new DRACOLoader().setDecoderPath(new URL('./vendor/draco/',import.meta.url).href).setWorkerLimit(2);let model;try{model=await new GLTFLoader().setDRACOLoader(decoder).parseAsync(buffer,'');}finally{decoder.dispose();}let meshes=0;model.scene.traverse(o=>{if(o.isMesh)meshes++;});releaseObjects(model.scene,{source:true});if(!meshes)throw Error('표시할 메시가 없습니다.');const data=await dataURL(new Blob([bytes],{type:'model/gltf-binary'})),digest=await backgroundDigest(buffer),existing=mode==='start'?null:matchingBackground(project.assets,digest,data),id=existing?.id||uid();if(mode==='start'){startNew(false,undefined,{importing:true});seedFigure(selectedCut());project.title=file.name.replace(/\.[^.]+$/,'')||'3D 프로젝트';selectedCut().name=project.title;selectedCut().scene.asset=id;project.defaultScene=clone(selectedCut().scene);}else checkpoint();if(!existing)project.assets[id]={id,name:file.name,data,digest,byteLength:buffer.byteLength,sourceType:ext,meshes,groundMode:'auto'};if(mode==='start')render();save();if(mode==='library'){library();toast(`${file.name} · 배경 라이브러리에 추가했습니다.`);}else{if(mode!=='start'&&$('welcome').open)$('welcome').close();const scene=await openScene();if(!scene)throw Error('3D 창을 열지 못했습니다. 컷을 선택한 뒤 다시 열어주세요.');if(mode==='start'){editor.fit();editor.flush();document.querySelector('.scene-tabs button[aria-label=배경]')?.click();$('welcome').close();}else await editor.selectAsset(id);toast(`${meshes}개 메시를 불러왔습니다. 배경 바닥을 Z=0에 맞췄습니다.`);}status.hidden=true;}catch(error){if(mode==='start'){status.hidden=false;status.textContent='불러오지 못했습니다: '+error.message;}throw error;}});}
function layoutPlacements(){let y=80;if(project.pages)return project.pages.flatMap((pg,i)=>project.cuts.filter(c=>c.pageId===pg.id).sort(frameOrder).map(c=>({cut:c,x:Math.round(c.x||0),y:i*project.pageHeight+(c.y||0)})));return project.cuts.map(c=>{const p={cut:c,y,x:Math.round((project.width+project.bleed)*(1-c.width/100)/2)};y+=c.height+c.gap;return p;});}
async function composePage(target,placements,offset=0,scale=1,keepLayers=false,options={}){
 const ctx=target.getContext('2d'),children=[],jobs=[],items=[];let complex=false;const flush=()=>{compositeStack(ctx,items);for(const item of items)item.canvas.width=1;items.length=0;};
 for(const p of placements){
  if((p.y-offset)*scale>=target.height||(p.y+p.cut.height-offset)*scale<=0)continue;
  const c=p.cut;ensureLayers(c);const stack=pageStack(project,c.pageId);
  for(const [index,id]of cutLayerIds(c).entries()){if(options.keys&&!options.keys.includes(layerKey(c,{id})))continue;if(options.exporting&&!includeLayer(c,id,options.exclude))continue;jobs.push({p,id,rank:stack?pageLayerRank(stack,c,{id}):id==='text'?100000:placements.indexOf(p)*1000+index});}
 }
 jobs.sort((a,b)=>a.rank-b.rank);
 for(const {p,id}of jobs)for(const l of await cutLayers(p.cut,scale,true,{},id)){
  const c=p.cut,r=layerCrop(l,p.x*scale,(p.y-offset)*scale,target.width,target.height);
  try{if(r){if(items.length&&items[0].folders?.[0]?.id!==l.folders?.[0]?.id)flush();complex ||= !!(l.adjustment||l.folders?.length||['glow-dodge','add-glow'].includes(l.blendMode));items.push({...l,args:[r.sx,r.sy,r.w,r.h,r.left,r.top,r.w,r.h]});
   if(keepLayers){
    if(l.id==='guideScene'){
     const sources=[];for(const key of ['background','guide'])for(const raw of await cutLayers(c,scale,true,{},key)){const crop=canvas(r.w,r.h);crop.getContext('2d').drawImage(raw.canvas,r.sx,r.sy,r.w,r.h,0,0,r.w,r.h);sources.push({name:raw.name,canvas:crop,opacity:c.layerSettings[key].opacity/100,hidden:!c.layerSettings[key].visible,left:r.left,top:r.top});raw.canvas.width=1;}
     children.push({name:`${c.name} / 3D 가이드`,children:sources,opacity:l.opacity??1,blendMode:'normal',hidden:!!l.hidden});
    }else{const crop=canvas(r.w,r.h);crop.getContext('2d').drawImage(l.canvas,r.sx,r.sy,r.w,r.h,0,0,r.w,r.h);children.push({name:`${c.name} / ${l.name}`,canvas:crop,opacity:l.opacity??1,blendMode:psdBlend(l.blendMode),hidden:!!l.hidden,left:r.left,top:r.top});}
   }
  }if(!l.folders?.length)flush();}finally{if(!r)l.canvas.width=1;}
 }
 flush();
 if(keepLayers&&complex){for(const child of children)child.hidden=true;const baked=canvas(target.width,target.height);baked.getContext('2d').drawImage(target,0,0);children.push({name:'합성 결과 · 보정/폴더/발광 적용 (원본 레이어는 아래 숨김)',canvas:baked,left:0,top:0});}
 for(const item of items)item.canvas.width=1;
 return children;
}
function exclusions(){
 return new Set([...$('exportLayers').querySelectorAll('input:not(:checked)')].map(el=>el.value));
}
function includeLayer(c,id,exclude){
 return !exclude?.has(layerKey(c,{id}))&&!c.paintLayers.find(l=>l.id===id)?.draft;
}
async function renderCutOutput(c,exclude){
 const layers=await cutLayers(c),stack=pageStack(project,c.pageId);
 if(stack)layers.sort((a,b)=>pageLayerRank(stack,c,a)-pageLayerRank(stack,c,b));
 const visible=layers.filter(l=>!l.hidden&&includeLayer(c,l.id,exclude));
 const left=Math.floor(Math.min(0,...visible.map(l=>l.left||0))),top=Math.floor(Math.min(0,...visible.map(l=>l.top||0)));
 const w=Math.max(...visible.map(l=>(l.left||0)+l.canvas.width),Math.round((project.width+project.bleed)*c.width/100));
 const h=Math.max(...visible.map(l=>(l.top||0)+l.canvas.height),c.height);
 const cv=canvas(Math.ceil(w)-left,Math.ceil(h)-top);
 for(const l of visible)compositeLayer(cv.getContext('2d'),l,(l.left||0)-left,(l.top||0)-top);
 for(const l of layers)l.canvas.width=1;
 return cv;
}
let previewRevision=0;
function resetOutput(){
 previewRevision++;
 $('outputSample').replaceChildren();
 const selected=$('exportFormat').value==='selected';
 $('exportRange').disabled=selected||$('exportFormat').value==='cuts';
 $('doExport').disabled=selected&&(!selectedCut()||selectedCut().pageBase);
 $('exportStatus').textContent=$('doExport').disabled?'먼저 내보낼 컷을 선택하세요.':$('exportRange').disabled?'컷별 출력에서 페이지 공통 레이어는 제외됩니다.':'전체 페이지 · 참고 이미지는 제외됩니다.';
}
$('exportDialog').addEventListener('change',resetOutput);
$('exportDialog').addEventListener('close',resetOutput);
$('previewOutput').onclick=async()=>{
 const rev=++previewRevision,exclude=exclusions(),sample=$('outputSample');
 sample.textContent='미리보기 준비 중…';
 try{
  await document.fonts.ready;
  const placements=layoutPlacements();
  let cv,label;
  if($('exportRange').disabled){
   const cut=$('exportFormat').value==='selected'?selectedCut():placements.find(p=>!p.cut.pageBase)?.cut;
   if(!cut||cut.pageBase)throw Error('출력할 컷을 선택하세요.');
   cv=await renderCutOutput(cut,exclude);label=cut.name;
  }else{
   const width=project.width+project.bleed,h=$('exportRange').value==='full'?project.pageHeight:Math.min(project.pageHeight,contentHeight());
   const scale=Math.min(1,1150/Math.max(width,h));
   cv=canvas(width*scale,h*scale);
   const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
   await composePage(cv,placements.filter(p=>!project.pages||p.cut.pageId===project.pages[0].id),0,scale,false,{exporting:true,exclude});
   if(project.format==='comic'){ctx.scale(scale,scale);drawFolio(ctx,project,project.pages[0]);}
   label='1페이지';
  }
  if(rev===previewRevision)sample.replaceChildren(label,cv);
 }catch(error){if(rev===previewRevision)sample.textContent=error.message;}
};
async function exportFiles(){editor?.flush();const exclude=exclusions(),format=$('exportFormat').value,full=$('exportRange').value==='full';$('doExport').disabled=true;
 try{await document.fonts.load('800 24px "Scroll Nanum Myeongjo"');await document.fonts.ready;const width=project.width+project.bleed,pageHeight=project.pageHeight,total=full?Math.ceil(contentHeight()/pageHeight)*pageHeight:contentHeight(),files={},placements=layoutPlacements();
  const png=async cv=>pngResolution(new Uint8Array(await(await new Promise(r=>cv.toBlob(r,'image/png'))).arrayBuffer()),project.dpi);
  if(format==='selected'){const cv=await renderCutOutput(selectedCut(),exclude);download(new Blob([await png(cv)],{type:'image/png'}),safeName()+'-cut.png');cv.width=1;}else if(format==='cuts'){
   for(const [i,p]of placements.entries()){
    if(p.cut.pageBase)continue;const cv=await renderCutOutput(p.cut,exclude);
    files[`cut-${String(i+1).padStart(3,'0')}.png`]=await png(cv);cv.width=1;
   }download(new Blob([zipSync(files,{level:0})]),safeName()+'-컷별.zip');
  }else{
   const pages=Math.ceil(total/pageHeight);
   for(let page=0;page<pages;page++){
    const offset=page*pageHeight,h=Math.min(pageHeight,total-offset);$('exportStatus').textContent=`${page+1} / ${pages} 페이지 만드는 중…`;await new Promise(r=>requestAnimationFrame(r));
    const composite=canvas(width,h),ctx=composite.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,h);
    const children=[];if(format==='psd'){const paper=canvas(width,h);paper.getContext('2d').fillStyle='#fff';paper.getContext('2d').fillRect(0,0,width,h);children.push({name:'종이',canvas:paper,left:0,top:0});}
    const pagePlacements=project.pages?placements.filter(p=>p.cut.pageId===project.pages[page].id):placements;
    children.push(...await composePage(composite,pagePlacements,offset,1,format==='psd',{exporting:true,exclude}));if(project.format==='comic'){drawFolio(ctx,project,project.pages[page]);if(format==='psd'&&project.comic.folio){const fc=canvas(width,h);drawFolio(fc.getContext('2d'),project,project.pages[page]);children.push({name:'쪽 번호',canvas:fc,left:0,top:0});}}
    const suffix=`-${String(page+1).padStart(2,'0')}`;
    if(format==='psd'){const psd=writePsd({width,height:h,canvas:composite,children,imageResources:{resolutionInfo:{horizontalResolution:project.dpi,horizontalResolutionUnit:'PPI',widthUnit:'Inches',verticalResolution:project.dpi,verticalResolutionUnit:'PPI',heightUnit:'Inches'}}},{generateThumbnail:false});files[safeName()+suffix+'.psd']=new Uint8Array(psd);}else files[safeName()+suffix+'.png']=await png(composite);
    const release=items=>{for(const child of items){if(child.canvas)child.canvas.width=1;if(child.children)release(child.children);}};release(children);composite.width=1;
   }
   if(format==='psd')files['PSD 안내.txt']=strToU8('일반 레이어의 합성 모드·불투명도는 PSD로 저장됩니다. 보정·폴더·발광 효과가 있는 페이지는 모양 보존용 합성 결과를 맨 위에 두고 원본을 아래 숨김 레이어로 보관합니다. 마스크와 벡터·말풍선은 픽셀로 출력됩니다. 모든 설정을 다시 편집하려면 .scroll.json 원고를 함께 보관하세요.');
   if(format==='psd'&&!exclude.has('text'))files['대사.txt']=strToU8(project.cuts.map((c,i)=>`[${i+1}] ${c.name}\n${c.bubbles.map(b=>b.text).join('\n')}\n메모: ${c.note}`).join('\n\n'));
   if(Object.keys(files).length===1){const [name,bytes]=Object.entries(files)[0];download(new Blob([bytes]),name);}else download(new Blob([zipSync(files,{level:0})]),safeName()+'-'+format+'.zip');
  }
  $('exportStatus').textContent='완료 · 다운로드한 파일을 확인하세요.';toast('출력 파일을 만들었습니다.');
 }catch(e){console.error(e);$('exportStatus').textContent='출력 실패: '+e.message;}finally{$('doExport').disabled=false;}
}

$('startFigure').onclick=()=>{
 if(loading)return;
 chooseStartBackground(backgrounds.catalog(),async id=>{
  if(loading)return;
  if(id==='import'){chooseModelFile('start');return;}
  startNew(false,undefined,{figure:id==='figure'});
  const doc=project;
  try{
   await sceneWorkspace.maximize();
   if(doc===project&&editor?.isOpen&&id!=='figure'&&id!=='empty')await editor.selectAsset(id);
  }catch(error){toast('배경 로드 실패: '+error.message);}
 });
};
function startNew(sample=false,config,{importing=false,figure=false}={}){if(loading&&!importing)return toast('불러오기·내보내기가 끝난 뒤 새 원고를 만드세요.');prepareDocumentChange();project={version:1,title:sample?'01화 · 문 너머의 이야기':'무제',width:1000,pageHeight:20000,bleed:0,dpi:72,cuts:[],assets:{},defaultScene:sample?defaultScene():emptyScene()};for(let i=0;i<(sample?3:1);i++){let c=blankCut(project.defaultScene);c.name=sample?['낯선 곳에 도착하다','잠깐의 망설임','문 너머의 이야기'][i]:'첫 번째 장면';if(sample){c.scene.asset='castle';c.height=[850,520,1050][i];c.gap=[300,420,240][i];if(i===1)c.bubbles.push({text:'드디어, 도착했어.',x:.2,y:.1,w:.52,h:.3});}if(figure){
  c.scene.people=[{...defaultPerson('maleA'),pose:'fitting',outfit:{...casual}}];
  c.scene.camera=[.22,1.15,3.05];c.scene.target=[0,.95,0];
  project.defaultScene=clone(c.scene);
 }
 project.cuts.push(c);}if(config)Object.assign(project,{title:config.title},makePaper(config,pagesUI.makePage));selected=project.cuts[0].id;history=canvasDocuments.add(project).history;canvasDisplay.angle=0;canvasDisplay.flip=false;$('paper').style.transform='';pagesUI.restoreViewState(null);render();save();if(!importing)$('welcome').close();if(config){pagesUI.idle();pencil();for(const id of ['roughPanel'])$(id).classList.add('palette-collapsed');}$('viewport').scrollTop=0;if(sample)openScene();else requestAnimationFrame(()=>{canvasView.layout();if(config?.format==='comic')$('fitWidth').click();else canvasView.home();save();});}
let recentMode='docs';
function refreshRecent(){
 const list=$('recentCards'),models=recentMode==='models';list.replaceChildren();
 $('recentDocs').setAttribute('aria-pressed',String(!models));$('recentModels').setAttribute('aria-pressed',String(models));
 const docs=[...canvasDocuments.documents].sort((a,b)=>Number(b===canvasDocuments.active)-Number(a===canvasDocuments.active)||(b.view.lastUsed||0)-(a.view.lastUsed||0));
 const seen=new Set();
 function card(name,preview,description,open){
  const b=document.createElement('button'),caption=document.createElement('strong'),meta=document.createElement('small'),frame=document.createElement('span');
  frame.className='recent-thumb';caption.textContent=name;meta.textContent=description;
  if(typeof preview==='string'&&/^(data:image|blob:|\.\/)/.test(preview)){const img=new Image();img.alt='';img.loading='lazy';img.src=preview;frame.append(img);}else{frame.classList.add('blank-sheet');}
  b.append(frame,caption,meta);b.onclick=()=>Promise.resolve(open()).catch(e=>toast(e.message));list.append(b);
 }
 const entries=models?docs.flatMap(doc=>doc.project.cuts.map(c=>({doc,cuts:[c]}))).sort((a,b)=>(b.cuts[0].sceneUsedAt||0)-(a.cuts[0].sceneUsedAt||0)):docs.map(doc=>({doc,cuts:doc.project.cuts}));
 for(const {doc,cuts} of entries){
  const p=doc.project;
  if(!models){const c=cuts.find(c=>c.background||c.guide);card(p.title,doc.view.thumbnail||c?.background||c?.guide,(p.pages?.length||1)+'페이지',async()=>{await activateDocument(doc.id);$('welcome').close();});continue;}
  for(const c of cuts){
   if(c.pageBase||!c.scene)continue;
   const asset=c.scene.asset,people=c.scene.people||[],names=[...(asset&&asset!=='empty'?[p.assets?.[asset]?.name||asset]:[]),...people.map(person=>person.name||person.model||'인물')];
   for(const name of names){if(seen.has(name))continue;seen.add(name);
    card(name,c.guide||c.background,p.title+' · '+c.name,async()=>{await activateDocument(doc.id);$('welcome').close();if(c.pageId&&project.activePage!==c.pageId)pagesUI.jump(c.pageId);select(c.id);await openScene();});
   }
  }
 }
 if(!models)for(const d of canvasDocuments.closed)card(d.title,d.thumbnail,'닫은 원고',()=>reopenDocument(d.id));
 if(!list.children.length){const empty=document.createElement('p');empty.textContent=models?'3D 모델을 사용하면 여기에 표시됩니다.':'저장한 원고가 여기에 표시됩니다.';list.append(empty);}
}
$('recentDocs').onclick=()=>{recentMode='docs';refreshRecent();};$('recentModels').onclick=()=>{recentMode='models';refreshRecent();};
new MutationObserver(()=>{if($('welcome').open)refreshRecent();}).observe($('welcome'),{attributes:true,attributeFilter:['open']});
$('newProject').onclick=()=>pagesUI.openNew();$('sampleProject').onclick=()=>startNew(true);$('startImport').onclick=()=>chooseModelFile('start');$('openProject').onclick=()=> $('projectFile').click();$('homeBtn').onclick=()=>{$('resumeProject').hidden=!project.cuts.length;$('welcome').showModal();};$('resumeProject').onclick=()=>{$('welcome').close();if(project.pages){hideDock();pencil();return;}const s=selectedCut()?.scene;if(s&&(s.asset!=='empty'||s.people?.length))openScene();else hideDock();};
$('modelFile').onchange=e=>{importModel(e.target.files[0],e.target.dataset.mode);e.target.value='';};$('projectFile').onchange=async e=>{if(loading)return;loading=true;try{const f=e.target.files[0];if(!f)return;if(f.size>250*1024*1024)throw Error('프로젝트 파일이 너무 큽니다.');const p=validateProject(JSON.parse(await f.text()));prepareDocumentChange();project=p;history=canvasDocuments.add(project).history;selected=p.cuts[0]?.id;canvasDisplay.angle=0;canvasDisplay.flip=false;$('paper').style.transform='';pagesUI.restoreViewState(null);await loadProjectFonts(project);if(!p.cuts.length)addCut();render();canvasView.layout();if(p.format==='comic')$('fitWidth').click();else canvasView.home();save();$('welcome').close();if(!p.pages)openScene();toast('프로젝트를 불러왔습니다.');}catch(err){toast(err.message);}finally{loading=false;e.target.value='';}};$('projectSave').onclick=()=>downloadDocument();$('title').onchange=e=>{checkpoint();project.title=e.target.value.slice(0,80)||'무제';save();};
$('addCut').onclick=$('bottomAdd').onclick=addCut;
$('undo').onpointerenter=$('undo').onfocus=()=>{
 const scene=undoDomain==='scene'&&editor?.isOpen;
 $('undo').title='되돌리기 · '+(scene?selectedCut().name+' 3D 변경':history.past.at(-1)?.label||'기록 없음');
};
$('undo').onclick=()=>historyAction('undo');$('redo').onclick=()=>historyAction('redo');$('sceneBtn').onclick=openScene;$('addDialogue').onclick=()=>selectedCut()&&addBubble(selectedCut());
for(const [id,prop,min,max]of [['cutHeight','height',160,5000],['cutGap','gap',0,3000],['cutWidth','width',40,100]])$(id).onchange=e=>{let c=selectedCut();if(!c)return;if(project.pages){if(c.pageBase||prop==='gap'){toast('컷 위치는 컷 영역 설정에서 바꿔주세요.');return;}checkpoint();const r=cutRect(c,project.width);if(prop==='height')r.h=clamp(Number(e.target.value)||160,160,Math.min(5000,project.pageHeight-c.y));else r.w=clamp(Number(e.target.value)||10,8000/project.width,100-c.x/project.width*100)*project.width/100;Object.assign(c,resizeCutBounds(c,project.width,r));render();save();return;}checkpoint();c[prop]=clamp(Number(e.target.value)||min,min,max);render();save();};
for(const [id,key]of [['cutName','name'],['note','note']])$(id).onchange=e=>{let c=selectedCut();if(!c)return;checkpoint();c[key]=e.target.value.slice(0,1000);render();save();};
for(const [id,key]of [['showBg','background'],['showSketch','sketch'],['showText','text']])$(id).onchange=e=>{let c=selectedCut();if(!c)return;checkpoint();c.visible[key]=e.target.checked;render();save();};
$('duplicate').onclick=()=>{const c=selectedCut();if(!c)return;if(project.pages){pagesUI.addDefault();return;}checkpoint();let cp=clone(c);cp.id=uid();cp.name+=' 복사';project.cuts.splice(project.cuts.indexOf(c)+1,0,cp);selected=cp.id;render();save();};$('deleteCut').onclick=deleteSelectedCut;for(let [id,d]of [['moveUp',-1],['moveDown',1]])$(id).onclick=()=>{if(project.pages){toast('컷 순서는 페이지에서 지정한 위치를 따릅니다.');return;}let i=project.cuts.findIndex(c=>c.id===selected),j=i+d;if(j<0||j>=project.cuts.length)return;checkpoint();[project.cuts[i],project.cuts[j]]=[project.cuts[j],project.cuts[i]];render();save();};
function splitScroll(height){if(project.pages){$('frameSplit').click();return;}return busy('컷을 나누고 있습니다…',async()=>{const c=selectedCut();if(c.pageBase){toast('페이지 위에서 컷을 먼저 그려주세요.');return;}if(c.height<320){toast('분할하려면 높이가 320px 이상이어야 합니다.');return;}checkpoint();const original=clone(c),h1=height??Math.floor(c.height/2),h2=c.height-h1;let cp=clone(c);cp.id=uid();cp.name+=' · 아래';c.name+=' · 위';c.height=h1;cp.height=h2;c.gap=project.pages?0:120;if(project.pages){cp.y=c.y+h1;cp.gap=0;c.frame={...c.frame,erased:[]};cp.frame={...cp.frame,erased:[]};}c.strokes=[];cp.strokes=[];c.bubbles=[];cp.bubbles=[];const w=Math.round((project.width+project.bleed)*c.width/100);for(let key of ['background','guide'])if(original[key]){let im=await getImage(original[key]);for(let [part,start,h]of [[c,0,h1],[cp,h1,h2]]){let cv=canvas(w,h);cv.getContext('2d').drawImage(im,0,start*im.height/original.height,im.width,h*im.height/original.height,0,0,w,h);part[key]=cv.toDataURL();}}for(const [part,start]of [[c,0],[cp,h1]])part.strokes=clone(original.strokes).map(s=>({...s,points:s.points.map(p=>[p[0],(p[1]*original.height-start)/part.height,...p.slice(2)])}));for(let b of original.bubbles){const part=b.y*original.height<h1?c:cp,offset=part===c?0:h1;part.bubbles.push({...b,y:(b.y*original.height-offset)/part.height,h:b.h*original.height/part.height,tailPoint:b.tailPoint?[b.tailPoint[0],(b.tailPoint[1]*original.height-offset)/part.height]:[b.x+b.w*.42,((b.y+b.h*1.24)*original.height-offset)/part.height]});}project.cuts.splice(project.cuts.indexOf(c)+1,0,cp);render();save();toast('컷을 위·아래로 분할했습니다. 선화 레이어와 불투명도도 유지됩니다.');});};
$('rhythmBtn').onclick=()=>{if(project.pages){toast('페이지 모드에서는 컷 그리기로 높이와 간격을 직접 지정하세요.');return;}checkpoint();let changed=0;for(let c of project.cuts)if(!c.background&&!c.strokes.length&&!c.bubbles.length){c.height=[500,780,1100][Math.floor(Math.random()*3)];c.gap=[180,300,450][Math.floor(Math.random()*3)];changed++;}render();save();toast(changed?`${changed}개의 빈 컷에 스크롤 리듬을 만들었습니다.`:'그림이 있는 컷은 유지합니다. 빈 컷을 추가해 주세요.');};
function pencil(){const c=selectedCut();if(c){checkpoint();try{preparePencilLayer(c);}catch(error){toast(error.message);return;}layerPanel.render();save();}$('brushPreset').value='0';$('brushPreset').dispatchEvent(new Event('change'));$('drawingTools').hidden=false;$('drawingTools').classList.remove('palette-collapsed');}
function setTool(next){document.body.classList.toggle('balloon-edit',['select','text','balloon'].includes(next));frameTransform?.cancel();pagesUI?.clearMode();tool=next;document.body.dataset.tool=tool;if(paintTools.includes(tool)){const c=selectedCut();if(c){ensureLayers(c);if(!c.pageId&&!c.paintLayers.some(l=>l.id===c.activeLayer))c.activeLayer=c.paintLayers.find(l=>l.visible&&!l.locked)?.id||c.activeLayer;layerPanel?.render();}}document.body.classList.toggle('page-rough',!!selectedCut()?.pageBase&&pageCanvasTools.includes(tool));document.querySelectorAll('[data-tool]').forEach(el=>el.classList.toggle('active',el.dataset.tool===tool));$('status').textContent={select:'선택 · 말풍선 이동',draw:'러프 · 자유롭게 그리세요',airbrush:'에어브러시 · 부드럽게 색을 쌓습니다',eyedropper:'스포이드 · 원고의 색을 클릭하세요',erase:'지우개 · 러프 선만 지웁니다',text:'텍스트 · 클릭하거나 드래그하세요',balloon:'말풍선 · 드래그해서 만드세요',lasso:'올가미 · 선을 둘러싸고 드래그해서 이동',lassofill:'올가미 채색 · 영역을 둘러싸면 현재 색으로 채웁니다',fill:'채우기 · 닫힌 선 안쪽을 클릭하세요',pan:'이동 · 원고를 잡고 상하좌우 자유롭게 이동',line:'도형 · 직선',curve:'도형 · 곡선',rect:'도형 · 직사각형',ellipse:'타원'}[tool];if(['text','balloon'].includes(tool))balloonUI.show();else if(tool!=='select'){balloonUI.clear();$('balloonTools').hidden=true;drawing.show();}frameTransform?.sync({showHandles:true});document.dispatchEvent(new Event('tool-change'));}document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));function changeZoom(value,anchor){
 const viewport=$('viewport'),paper=$('paper'),before=paper.getBoundingClientRect(),vr=viewport.getBoundingClientRect();const px=anchor?.[0]??(vr.left+vr.width/2),py=anchor?.[1]??(vr.top+vr.height/2),anchorPoint=elementPoint(paper,{clientX:px,clientY:py});
 zoom=clamp(value,.1,2);if(project.pages){render({preserveScene:true});canvasView.layout();const after=paper.getBoundingClientRect();const screen=elementScreen(paper,anchorPoint);viewport.scrollLeft+=screen[0]-px;viewport.scrollTop+=screen[1]-py;return;}paper.style.width=(project.width+project.bleed)*zoom+'px';paper.firstElementChild.style.height=80*zoom+'px';
 document.querySelectorAll('#paper > .panel-wrap').forEach((wrap,i)=>{wrap.style.height=project.cuts[i].height*zoom+'px';wrap.nextElementSibling.style.height=project.cuts[i].gap*zoom+'px';});$('zoomLabel').textContent=Math.round(zoom*100)+'%';balloonUI.sync();canvasView.layout();const after=paper.getBoundingClientRect();const screen=elementScreen(paper,anchorPoint);viewport.scrollLeft+=screen[0]-px;viewport.scrollTop+=screen[1]-py;
}
$('zoomIn').onclick=()=>changeZoom(zoom+.1);$('zoomOut').onclick=()=>changeZoom(zoom-.1);
$('viewport').addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1);changeZoom(zoom*Math.exp(-delta*.002),[e.clientX,e.clientY]);},{passive:false});

$('settingsBtn').onclick=()=>{if(project.format==='comic')return pagesUI.openPublication('settings');$('pageWidth').value=project.width;$('pageHeight').value=project.pageHeight;$('bleed').value=project.bleed;$('dpi').value=project.dpi;$('settings').showModal();};$('applySettings').onclick=()=>{if(project.pages){toast('페이지 크기는 새 프로젝트를 만들 때 설정합니다.');$('settings').close();return;}checkpoint();project.width=clamp(+$('pageWidth').value||1500,690,2000);project.pageHeight=+$('pageHeight').value;project.bleed=+$('bleed').value;project.dpi=+$('dpi').value;render();save();$('settings').close();};$('exportBtn').onclick=()=>{resetOutput();$('exportDialog').showModal();};$('doExport').onclick=exportFiles;$('helpBtn').onclick=()=>$('help').showModal();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('imageBtn').onclick=()=>$('imageFile').click();$('imageFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>25*1024*1024){toast('이미지는 25MB 이하로 선택하세요.');return;}await busy('배경 이미지를 불러옵니다…',async()=>{const url=await dataURL(f);await getImage(url);checkpoint();selectedCut().background=url;selectedCut().guide=null;render();save();});e.target.value='';};
let readerEpoch=0;
async function renderReader(){
 const token=++readerEpoch;if(project.pages){const width=+$('readerWidth').value,scale=width/project.width,content=$('readerContent');content.replaceChildren();$('readerNav').replaceChildren();content.style.width=width+'px';content.style.paddingTop='0';content.style.minHeight='0';for(const [i,pg]of project.pages.entries()){const cv=canvas(width,project.pageHeight*scale),ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);await composePage(cv,layoutPlacements().filter(p=>p.cut.pageId===pg.id),i*project.pageHeight,scale);if(token!==readerEpoch)return;content.append(cv);const b=document.createElement('button');b.textContent=(i+1)+' 페이지';b.onclick=()=>cv.scrollIntoView({block:'start'});$('readerNav').append(b);}$('readerDimensions').textContent=project.pages.length+' 페이지 · '+project.width+' × '+contentHeight()+' px';readerProgress();return;}
 const displayWidth=Number($('readerWidth').value),scale=displayWidth/(project.width+project.bleed),content=$('readerContent');content.replaceChildren();$('readerNav').replaceChildren();content.style.width=displayWidth+'px';content.style.paddingTop=(80*scale)+'px';content.style.minHeight=($('readerFull').checked?Math.ceil(contentHeight()/project.pageHeight)*project.pageHeight*scale:0)+'px';
 for(let [i,c] of project.cuts.entries()){let wrap=document.createElement('div');wrap.id='read-cut-'+c.id;wrap.className='reader-cut';let cv=canvas(displayWidth,displayWidth*c.height/(project.width+project.bleed));let cc=cv.getContext('2d');cc.fillStyle='#fff';cc.fillRect(0,0,cv.width,cv.height);const readerLayers=await cutLayers(c,1,false);if(token!==readerEpoch)return;for(let l of readerLayers)compositeLayer(cc,l,displayWidth*(1-c.width/100)/2,0,displayWidth*c.width/100,cv.height);wrap.append(cv);let gap=document.createElement('div');gap.style.height=c.gap*scale+'px';wrap.append(gap);content.append(wrap);let jump=document.createElement('button');jump.textContent=String(i+1).padStart(2,'0')+'  '+c.name;jump.onclick=()=>wrap.scrollIntoView({behavior:'smooth',block:'start'});$('readerNav').append(jump);}
 content.style.position='relative';
 for(const p of layoutPlacements())for(const l of balloonLayers(p.cut,displayWidth*p.cut.width/100,p.cut.height*scale,canvas,maskFrame)){
  if(!l.aboveFrames||l.hidden){l.canvas.width=1;continue;}Object.assign(l.canvas.style,{position:'absolute',left:p.x*scale+l.left+'px',top:p.y*scale+l.top+'px',width:l.canvas.width+'px',height:l.canvas.height+'px',opacity:String(l.opacity),pointerEvents:'none'});content.append(l.canvas);
 }
 $('readerDimensions').textContent=`${project.width+project.bleed} × ${contentHeight().toLocaleString()} px · ${project.cuts.length}컷`;readerProgress();
}
function readerProgress(){const scroll=$('readerScroll'),p=scroll.scrollHeight>scroll.clientHeight?Math.round(scroll.scrollTop/(scroll.scrollHeight-scroll.clientHeight)*100):100;$('readerPosition').textContent=p+'%';$('readerProgress').style.width=p+'%';}
$('readerScroll').onscroll=readerProgress;$('readerWidth').onchange=renderReader;$('readerFull').onchange=renderReader;
$('readBtn').textContent='▯ 미리보기';$('readBtn').title='웹툰 읽기 / 출판만화 3D 제본 미리보기';$('readBtn').onclick=async()=>{balloonUI.finish();editor?.flush();if(project.format==='comic')return pagesUI.previewBinding();$('reader').showModal();await renderReader();};
const readerPages=document.createElement('button');readerPages.id='readerPages';readerPages.textContent='▦ 페이지 관리';readerPages.onclick=()=>{$('reader').close();pagesUI.openPublication();};document.querySelector('.reader-options').prepend(readerPages);
const focusBtn=document.createElement('button');focusBtn.id='focusBtn';focusBtn.textContent='⛶ 집중';focusBtn.title='패널을 접고 세로 원고를 넓게 보기';focusBtn.onclick=()=>{if(editor?.isOpen)hideDock();document.body.classList.toggle('focus-mode');focusBtn.textContent=document.body.classList.contains('focus-mode')?'⛶ 패널 열기':'⛶ 집중';requestAnimationFrame(()=>canvasView.layout());};$('readBtn').before(focusBtn);
const fitBtn=document.createElement('button');fitBtn.id='fitWidth';fitBtn.textContent='맞춤';fitBtn.title='화면 너비에 원고 맞추기';fitBtn.onclick=()=>{const widthFit=($('viewport').clientWidth-48)/((project.width+project.bleed)*(pagesUI?.spreadView()?2:1)),heightFit=($('viewport').clientHeight-80)/project.pageHeight;zoom=clamp(project.pages&&project.pageHeight/project.width<2?Math.min(widthFit,heightFit):widthFit,.05,1);render({preserveScene:true});canvasView.layout();canvasView.home();};focusBtn.before(fitBtn);

function deleteSelectedCut(){
 const c=selectedCut();if(!c||c.pageBase){toast('삭제할 컷을 선택하세요. 페이지 자체는 지워지지 않습니다.');return;}
 if(!project.pages&&project.cuts.length<=1){toast('최소 한 개의 컷이 필요합니다.');return;}
 frameTransform?.cancel();balloonUI.clear();editor?.close();checkpoint();const idx=project.cuts.indexOf(c);project.cuts.splice(idx,1);selected=(project.pages?project.cuts.find(x=>x.pageBase&&x.pageId===c.pageId):project.cuts[Math.min(idx,project.cuts.length-1)])?.id;render();save();toast('컷 삭제 · Ctrl+Z로 복원');
}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.isComposing&&!e.defaultPrevented&&canvasDocuments.active){
  const plus=['+','='].includes(e.key)||e.code==='NumpadAdd';
  const minus=e.key==='-'||e.code==='NumpadSubtract';
  if(plus||minus){e.preventDefault();changeZoom(zoom+(plus ? .1 : -.1));return;}
 }
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();downloadDocument();return;}
 const action=editorShortcut(e);
 if(action==='undo'||action==='redo'){e.preventDefault();historyAction(action);return;}
 if(action==='delete'&&!e.target.closest('#sceneDialog')){
  if(layerPanel.deleteSelected(e))return;
  if(balloonUI.hasSelection()){e.preventDefault();balloonUI.removeSelected();return;}
  if(drawing.hasSelection()){e.preventDefault();drawing.removeSelected();return;}
  if(tool==='select'){e.preventDefault();deleteSelectedCut();return;}
 }
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.isComposing||typingTarget(e.target)||e.target.tagName==='SELECT')return;
 const map={v:'select',b:'draw',j:'brush',a:'airbrush',i:'eyedropper',e:'erase',t:'text',l:'lasso',h:'pan',g:'fill',u:'line'};if(map[e.key.toLowerCase()])setTool(map[e.key.toLowerCase()]);
});
const canvasView=setupCanvasWorkspace();
setupCanvasPan(()=>tool);
const drawing=setupDrawing({getSelectedCut:selectedCut,clearFrame:()=>frameTransform?.cancel(),getProject:()=>project,getTool:()=>tool,setTool,checkpoint,save,select:id=>{if(id!==selected)select(id);},drawCut,toast,beginStroke,prepareGuide:()=>{},changed:()=>layerPanel.render()});
function redrawLayer(c){pagesUI?.scheduleThumbs();previewOverlay=null;const cv=document.querySelector(`.panel-wrap[data-id="${c.id}"] canvas`);if(cv)drawCut(c,cv);}
const layerPanel=setupLayers({setTool,select,renderPage:({refreshPanel=true}={})=>{for(const c of project.cuts.filter(c=>c.pageId===project.activePage)){const cv=document.querySelector(`.panel-wrap[data-id="${c.id}"] canvas`);if(cv)drawCut(c,cv);}if(refreshPanel)layerPanel.render();},getProject:()=>project,selectedCut,checkpoint,save,redraw:redrawLayer,clearSelection:()=>drawing.clearSelection(),toast,thumbnail:(parts,cv)=>drawLayerThumbnail(parts,cv,cutLayers,project.width+project.bleed)});
const balloonUI=setupBalloons({getProject:()=>project,getTool:()=>tool,setTool,selectedCut,select,checkpoint,save,redraw:drawCut,toast,layerRender:()=>layerPanel.render(),getLayers:(c,cv)=>balloonLayers(c,cv.width,cv.height,canvas,maskFrame)});
const dockBtn=document.createElement('button');dockBtn.id='dockToggle';dockBtn.textContent='◇ 3D 창';dockBtn.onclick=()=>!$('sceneDialog').hidden?hideDock():chooseSceneCut();$('readBtn').before(dockBtn);
function currentFigure(cut,live=false){
 if(!cut)return;
 const editing=editor?.isOpen&&editor.cut.id===cut.id;
 const scene=editing&&live?editor.state:cut.scene;
 if(!scene?.people?.length)return;
 const index=editing?editor.index:restorePerson(cut,scene);
 return scene.people[index];
}
setupCanvasLibrary(dockBtn,()=>currentFigure(selectedCut(),true)?.model,(person,{point:drop,cutId}={},prepare)=>busy(person.backgroundId?'3D 배경을 불러오는 중…':'3D 인물을 불러오는 중…',async()=>{
 const {backgroundId}=person;
 const documentProject=project;
 const targetId=cutId??selected;
 await prepare?.();
 if(project!==documentProject)return;
 if(inlineScene?.active)inlineScene.exit();
 editor?.flush();
 let cut=project.cuts.find(c=>c.id===targetId);
 if(drop&&project.pages){
  const x=drop[0]*project.width,y=drop[1]*project.pageHeight;
  cut=project.cuts.findLast(c=>{
   if(c.pageBase||c.pageId!==project.activePage)return false;
   const u=(x-c.x)/(project.width*c.width/100),v=(y-c.y)/c.height;
   if(u<0||u>1||v<0||v>1)return false;
   if(!c.frame?.path?.length)return true;
   const shape=new Path2D();
   for(const [a,b] of c.frame.path)shape.lineTo(a,b);
   shape.closePath();
   return canvas(1,1).getContext('2d').isPointInPath(shape,u,v);
  });
 }else if(!project.pages&&!cut&&project.cuts.length===1)cut=project.cuts[0];
 const active=person.outfit&&currentFigure(cut);
 if(person.outfit&&!canChooseOutfit(active?.model))return toast('의상을 적용할 남성 인물을 선택하세요.');
 if(project.pages&&(!cut||cut.pageBase)){
  const {width,pageHeight}=project;
  const viewport=$('viewport').getBoundingClientRect();
  const [px,py]=drop||elementPoint($('paper'),{clientX:viewport.left+viewport.width/2,clientY:viewport.top+viewport.height/2});
  const h=Math.round(Math.min(width*(backgroundId ? .56 : .85),pageHeight,1600));
  const w=Math.round(h*(backgroundId?1.6:.68));
  pagesUI.clearMode();
  cut=pagesUI.addFigureFrame({x:Math.round(clamp(px*width-w/2,0,width-w)),y:Math.round(clamp(py*pageHeight-h/2,0,pageHeight-h)),w,h});
  if(!cut)return;
  if(backgroundId)cut.frame.visible=true;
 }else{
  if(!cut)return toast('소재를 넣을 컷을 선택하세요.');
  checkpoint(backgroundId?'3D 배경 배치':'3D 인물 추가');
  if(selected!==cut.id){editor?.close();selected=cut.id;}
 }
 if(backgroundId){
  const hidden=$('sceneDialog').hidden;
  const scene=await openScene({captureOnly:hidden,backgroundId});
  if(!scene||documentProject!==project||cut.id!==selected||scene.state.asset!==backgroundId)return;
  if(!hidden)scene.apply({live:true});
  cut.guideVisible=cut.visible.background=true;
  ensureLayers(cut);cut.layerSettings.background.visible=true;
  render({preserveScene:true});save();toast('선택한 컷에 배경을 배치했습니다.');
  return;
 }
 if(cut.scene.asset==='empty')cut.scene.transparentStage=true;
 const people=cut.scene.people;
 const wearer=active?.model==='maleA'?active:null;
 if(wearer){wearer.outfit=person.outfit;cut.scene.selectedPerson=people.indexOf(wearer);}
 else placeFigure({...cut,pageWidth:project.width+project.bleed},cut.scene,person,{frameEmpty:true});
 cut.guideVisible=true;cut.visible.guide=true;
 ensureLayers(cut);cut.layerSettings.guide.visible=true;
 const hidden=$('sceneDialog').hidden;
 const scene=await openScene({captureOnly:hidden,newFigure:!wearer});
 if(!scene)return;
 if(!hidden)scene.apply({live:true});
 render();save();toast(wearer?'남성 의상을 적용했습니다.':'3D 인물을 추가했습니다.');
}));
const bgLibraryButton=document.createElement('button');bgLibraryButton.id='openBackgroundLibrary';bgLibraryButton.className='full';bgLibraryButton.textContent='▦ 배경 라이브러리 · 여러 컷에서 공유';bgLibraryButton.onclick=library;$('modelImport').before(bgLibraryButton);
let libBtn=document.createElement('button');libBtn.id='libraryBtn';libBtn.textContent='◇ 이번 화 배경 라이브러리';libBtn.className='full';libBtn.onclick=library;document.querySelector('.outline-actions').after(libBtn);let libRight=libBtn.cloneNode(true);libRight.id='libraryRight';libRight.onclick=library;$('sceneBtn').parentElement.after(libRight);
setupBookManager({toast,pauseScene:()=>{if(editor?.isOpen)hideDock();},importGuide:async({image,item,start,end,name})=>{
 const w=project.width+project.bleed,h=Math.round((end-start)/item.width*w);if(h<160||h>5000)throw Error('콘티 컷 높이는 160–5000px입니다. 가져올 구간을 조절하세요.');if(project.cuts.length>=300)throw Error('프로젝트는 300컷까지 지원합니다.');
 const cv=canvas(w,h);cv.getContext('2d').drawImage(image,0,start/item.height*image.naturalHeight,image.naturalWidth,(end-start)/item.height*image.naturalHeight,0,0,w,h);
 checkpoint();const c=blankCut({...defaultScene(),asset:'empty',people:[]});c.width=100;c.height=h;c.name=name.replace(/\.clip$/i,'')+' · '+Math.round(start)+'–'+Math.round(end);c.background=cv.toDataURL();c.note='CLIP 저장 미리보기 가이드 · '+name+' / '+Math.round(start)+'–'+Math.round(end)+'px. 원본 레이어는 별도 CLIP에 있습니다.';c.reference={file:name,start,end,width:item.width,height:item.height};if(project.pages)Object.assign(c,{pageId:project.activePage,x:0,y:0});project.cuts.push(c);selected=c.id;if($('welcome').open)$('welcome').close();render();save();document.querySelector(`.panel-wrap[data-id="${c.id}"]`)?.scrollIntoView({block:'center'});toast('선택한 구간을 새 콘티 컷으로 가져왔습니다.');
}});
function applyPaper(source,config){
 if(source!==project||loading||editor?.loading)throw Error('원고를 불러온 뒤 다시 시도해 주세요.');
 if(inlineScene?.active)inlineScene.exit();
 balloonUI.finish();
 frameTransform?.cancel();
 editor?.flush();
 const paper=makePaper(config,pagesUI.makePage,source,selected);
 checkpoint('용지 설정');
 Object.assign(project,paper);
 pagesUI.restoreViewState(null);
 render();
 canvasView.layout();
 if(project.format==='comic'||project.width*zoom>$('viewport').clientWidth-48)$('fitWidth').click();
 else canvasView.home();
 save();
 toast('현재 원고에 용지 설정을 적용했습니다.');
}
pagesUI=setupPages({applyPaper,composePage,undo,redo,getProject:()=>project,getTool:()=>tool,getSelected:selectedCut,getZoom:()=>zoom,blankCut,select,setSelected:id=>selected=id,render,save,checkpoint,drawCut,bindCanvas,toast,setTool,flushScene:()=>editor?.flush(),refreshScene:()=>{if($('sceneDialog').hidden)return openScene({captureOnly:true});},closeScene:()=>{editor?.close();},showDock,hideDock,openScene,pencil,create:config=>startNew(false,config)});
frameTransform=setupFrameTransform({select,clearArtwork:()=>drawing.clearSelection(),hasBalloonSelection:()=>balloonUI.hasSelection(),getProject:()=>project,getSelected:selectedCut,getZoom:()=>zoom,getTool:()=>tool,setTool,pauseScene:()=>{editor?.flush();if(inlineScene?.active)inlineScene.exit();else editor?.close();},preparePreview:async c=>{if(c.scene?.asset==='empty'&&!c.scene?.people?.length)return;if(!editor||editor.cut?.id!==c.id||JSON.stringify(editor.state)!==JSON.stringify(c.scene))await openScene({captureOnly:true,previewOnly:true});},drawPreview:drawFramePreview,checkpoint,render,save,toast,drawCut,refreshScene:()=>{if($('sceneDialog').hidden)return openScene({captureOnly:true});}});
setupPanelRecognition({getProject:()=>project,apply:(rects,fade,width)=>pagesUI.addRecognized(rects,fade,width),toast});
setupPanels();const sidebars=setupSidebarCollapse();setupStudioShell({setTool,getTool:()=>tool,sidebars,openPublication:()=>project.pages?pagesUI.openPublication():$('bookOpen').click()});setupSidebarWidth();setupToolContext(()=>tool,setTool);setupEditorAccessibility({setTool});inlineScene=setupInlineScene({current:selectedCut,select,cutArtwork:(cut,width)=>cutLayers(cut,width/((project.width+project.bleed)*cut.width/100),false),open:()=>openScene({inline:true}),editor:()=>editor,close:hideDock,toast});setupEyedropper({getTool:()=>tool,setTool,selectedCut,toast});setupLayerCommands({selectArtwork:(c,l)=>drawing.selectLayer(c,l),getProject:()=>project,selectedCut,select,setTool,checkpoint,save,render:()=>layerPanel.render(),redraw:c=>{pagesUI?.scheduleThumbs();const cv=document.querySelector('.panel-wrap[data-id="'+c.id+'"] canvas');if(cv)drawCut(c,cv);},toast,download,captureLayer:async(c,id)=>{const paint=c.paintLayers.find(l=>l.id===id);if(paint){const images=await prepareLayerImages(c,id);return paintLayerCanvas(c,paint,(project.width+project.bleed)*c.width/100,c.height,new Set(),images);}const layers=await cutLayers(c,1,true,{},id);const cv=canvas((project.width+project.bleed)*c.width/100,c.height);for(const l of layers){drawBlended(cv.getContext('2d'),l.canvas,'normal',1,0,0);l.canvas.width=1;}return cv;},capturePage:async keys=>{const p=project.pages?.findIndex(p=>p.id===project.activePage)??0,cv=canvas(project.width+project.bleed,project.pageHeight);const placements=layoutPlacements().filter(p=>!project.pages||p.cut.pageId===project.activePage);if(!keys){cv.getContext('2d').fillStyle='#ffffff';cv.getContext('2d').fillRect(0,0,cv.width,cv.height);}await composePage(cv,placements,p*project.pageHeight,1,false,{keys});return cv;}});setupNavigator({getZoom:()=>zoom,changeZoom,layout:()=>canvasView.layout()});
canvasTabs=setupCanvasDocumentTabs({workspace:()=>canvasDocuments,toast,create:()=>pagesUI.openNew(),activate:activateDocument,close:closeDocument,reopen:reopenDocument,download:downloadDocument,move:async(id,before)=>{canvasDocuments.move(id,before);await persistCanvasDocuments(db,canvasDocuments);}});
sceneWorkspace=setupSceneWorkspace({ensureOpen:async()=>{if(!editor?.isOpen)await openScene();return !!editor?.isOpen;},flush:()=>editor?.flush(),resize:()=>{if(editor?.isOpen)editor.resize();canvasView.layout();},toast});
setupWorkflow({setTool,startSceneCut:()=>pagesUI.startSceneCut(),getTool:()=>tool,selectedCut,splitScroll,hideDock,sceneWorkspace,openScene,flush:()=>editor?.flush(),layout:()=>canvasView.layout(),toast});
document.addEventListener('scene-lineart',e=>{const c=project.cuts.find(c=>c.id===e.detail.cutId);if(!c)return;ensureLayers(c);const tones=e.detail.toneLayers||[];if(c.paintLayers.length+(tones.length?2:1)>30)return toast('선화·톤 레이어 공간이 부족합니다.');checkpoint();if(tones.length){const tid=uid();c.paintLayers.push({id:tid,name:'3D 툰 그림자 · 톤',opacity:100,visible:true,locked:false});for(const tone of tones)c.strokes.push({layerId:tid,points:[],fillRuns:tone.runs,rowHeight:1/e.detail.height,color:tone.color,opacity:100,size:1});}const id=uid();c.paintLayers.push({id,name:'3D 추출 선화',opacity:100,visible:true,locked:false});c.strokes.push({layerId:id,points:[],fillRuns:e.detail.runs,rowHeight:1/e.detail.height,color:'#000000',opacity:100,size:1});c.activeLayer=id;c.layerSettings.background.visible=false;c.layerSettings.guide.visible=false;render();save();toast(tones.length?'선화와 툰 그림자를 별도 레이어로 추가했습니다.':'3D 선화를 새 레이어로 추가했습니다.');});
setupRetakeUI();
try{db=await initDB();const restored=await restoreCanvasDocuments(db,validateProject);canvasDocuments=restored.workspace;if(canvasDocuments.active){applyDocumentView(canvasDocuments.active);await loadProjectFonts(project);$('resumeProject').hidden=false;}if(restored.errors.length)toast('일부 원고를 불러오지 못했습니다. 닫은 원고 목록에 보존했습니다.');}catch(e){console.warn('Local project unavailable',e);toast('자동 저장 원고를 불러오지 못했습니다. 백업을 확인해 주세요.');}
if(!project.cuts.length){let c=blankCut();c.name='첫 번째 장면';project.cuts=[c];selected=c.id;}
if(!canvasDocuments.active?.view?.zoom)zoom=Math.min(.5,Math.max(.1,($('viewport').clientWidth-48)/(project.width+project.bleed)));
import {setupWorkStrip} from './work-strip.js';
setupWorkStrip({overview:pg=>pagesUI.renderPage(pg,950),getProject:()=>project,selectedCut,select,checkpoint,save,refresh:()=>layerPanel.render(),redraw:redrawLayer});
render();canvasView.layout();if(canvasDocuments.active)restoreDocumentPosition(canvasDocuments.active);else canvasView.home();if($('welcome').open)$('welcome').close();$('welcome').showModal();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&canvasDocuments.active&&!document.querySelector('canvas[data-drawing]')){clearTimeout(saveTimer);persistDocument(captureDocument()).catch(()=>{});}});
