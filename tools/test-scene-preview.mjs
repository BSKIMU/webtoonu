import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return s==='three'?{url:new URL('../dist/vendor/three.module.js',import.meta.url).href,shortCircuit:true}:next(s,c);}});
const {ScenePreview}=await import('../dist/scene-preview.js');
const {captureSceneLayers}=await import('../dist/scene-capture.js');
const {Color,Group}=await import('three');
for(const [ink,only,want] of [[true,false,'color+ink'],[false,false,'color'],[true,true,'+ink']]){
 let pixels='';
 const renderer={domElement:{},getClearColor:()=>new Color(),getClearAlpha:()=>1,setClearColor(){},
  render(){pixels='color';},clear(color,depth){assert.equal(depth,false);pixels='';}};
 const scene={renderer,state:{asset:'school',backgroundInk:ink,inkOnly:only},scene:{},environment:new Group(),figures:new Group(),grid:{},gizmo:{helper:{}},
  previewLoop:{outline:{paintBackground(){pixels+='+ink';}}}};
 captureSceneLayers(scene,kind=>{if(kind==='background')assert.equal(pixels,want);});
}

let maximized=true,fullscreen=false,captures=0,paints=0,ticks=0,lastPaintInteractive,lastCaptureInteractive;
globalThis.document={hidden:false,body:{classList:{contains:()=>maximized}},get fullscreenElement(){return fullscreen?{contains:()=>true}:null;}};
const info={autoReset:true,reset(){},render:{calls:155,triangles:961028},memory:{geometries:70,textures:44}};
const editor={isOpen:true,renderer:{info,domElement:{}},controls:{update:()=>false},advanced:{skies:{pending:false},cameraRoll(){}},state:{look:{skyPreset:'hdri-sunset'}},movement:{active:true,tick(){ticks++;editor.previewDirty=true;}},previewDirty:true,preview(){assert.equal(lastCaptureInteractive,false);captures++;editor.previewDirty=false;}};
const loop=Object.assign(Object.create(ScenePreview.prototype),{editor,light:true,frames:0,timings:[],status:{dataset:{}},shading:{mode:'sky'},setRenderQuality(interactive=false){lastCaptureInteractive=interactive;},paint(interactive){lastPaintInteractive=interactive;paints++;}});
let countWrites=0;
loop.status.dataset=new Proxy({},{set(target,key,value){if(key==='renderCount')countWrites++;target[key]=value;return true;}});
for(let i=0;i<120;i++)assert(loop.draw(i*1000/60));
assert(countWrites<=10,'Diagnostics must not mutate DOM at display cadence');
assert.equal(ticks,120,'WASD animation is updated at display cadence, not throttled to 30 Hz');
assert.equal(lastPaintInteractive,true);assert.equal(paints,120);assert.equal(captures,0,'Covered manuscript consumes no render passes');
assert(editor.previewDirty,'Deferred preview remains dirty for restore/flush');
let metrics=JSON.parse(loop.status.dataset.metrics);assert(Math.abs(metrics.fps-60)<.01);assert.equal(metrics.captureMs,0);
editor.movement.active=false;assert.equal(loop.draw(2000),false,'Hidden dirty cut must not keep an idle render loop alive');
assert.equal(lastPaintInteractive,false,'Idle preview restores full shadow quality');maximized=false;assert.equal(loop.draw(2200),false);assert.equal(lastCaptureInteractive,false);assert.equal(captures,1,'Returning to dock paints pending manuscript');
editor.movement.active=true;
for(let i=0;i<120;i++)loop.draw(2400+i*1000/60);
const movingCaptures=captures;assert(movingCaptures>1&&movingCaptures<20,'Visible manuscript tracks motion at a bounded rate');
assert(editor.previewDirty,'Deferred capture stays dirty');
editor.movement.active=false;loop.draw(4450);assert.equal(captures,movingCaptures+1,'Stopping refreshes the manuscript');
editor.movement.active=true;loop.light=false;loop.draw(4590);assert.equal(captures,movingCaptures+2,'Full-quality preference retains live manuscript capture');assert.equal(lastCaptureInteractive,false);loop.light=true;const before=captures;fullscreen=true;
for(let i=0;i<120;i++)loop.draw(4500+i*1000/60);
assert.equal(captures,before,'Fullscreen also covers the manuscript');
fullscreen=false;editor.advanced.skies.pending=true;loop.draw(6600);assert.equal(captures,before,'Do not capture a half-loaded sky');
editor.advanced.skies.pending=false;editor.movement.active=false;loop.draw(6800);assert.equal(captures,before+1);
editor.movement.active=true;
editor.movement.figure={userData:{foldPhase:[{name:'jump',k:1}]}};
for(let i=0;i<30;i++)loop.draw(7000+i*1000/60);
assert.equal(captures,before+1,'Jump keeps the WebGL drawing buffer stable');
assert(editor.previewDirty);
editor.movement.figure.userData.foldPhase=[{name:'idle',k:1}];
loop.draw(7600);
assert.equal(captures,before+2,'Landing restores live cut capture');
editor.isOpen=false;assert.equal(loop.draw(7000),false);assert.equal(info.autoReset,true);
console.log('PASS: display-cadence motion, hidden/fullscreen capture suppression, dock refresh, idle sleep and pending sky');

const T=await import('three');globalThis.devicePixelRatio=2;
let ratio=1,resizes=0;const shadowFrames=[],qualities=[];
const renderEditor={scene:new T.Scene(),camera:new T.PerspectiveCamera(),figures:new T.Group(),sun:new T.DirectionalLight(),renderer:{getPixelRatio:()=>ratio,setPixelRatio(v){ratio=v;resizes++;},shadowMap:{autoUpdate:true}}};
renderEditor.sun.shadow.map={width:512,height:512,dispose(){}};
let inkFrames=0;
const budget=Object.assign(Object.create(ScenePreview.prototype),{editor:renderEditor,light:true,shading:{paint(options){shadowFrames.push(renderEditor.renderer.shadowMap.autoUpdate);qualities.push(options.interactive);}},outline:{paintBackground(){inkFrames++;},paint(){}}});
for(let i=0;i<12;i++)budget.paint(true,i*1000/60);
assert.equal(inkFrames,12,'Background ink stays visible during navigation');
assert.equal(shadowFrames.filter(Boolean).length,2,'Shadows refresh at 10 Hz while animation renders at 60 Hz');
assert.equal(ratio,.75);assert.equal(resizes,1,'No per-frame drawing buffer reallocation');
assert(qualities.every(Boolean));assert.equal(renderEditor.renderer.shadowMap.autoUpdate,true,'Global renderer state is restored');
budget.paint(false,210);assert.equal(ratio,1);assert.equal(qualities.at(-1),false);assert.equal(shadowFrames.at(-1),true);assert.equal(renderEditor.sun.shadow.mapSize.x,2048);
budget.light=false;budget.paint(true,220);assert.equal(ratio,1.5);assert.equal(qualities.at(-1),false);
budget.light=true;renderEditor.sun.shadow.map={width:512,height:512,dispose(){}};budget.shading.paint=()=>{throw Error('render failed');};
assert.throws(()=>budget.paint(true,230));assert.equal(renderEditor.renderer.shadowMap.autoUpdate,true);
console.log('PASS: shadow scheduling, stable dynamic resolution, full-quality restoration and exception cleanup');
