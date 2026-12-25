import * as T from 'three';
import {applyProjection} from './scene-projection.js?v=20261027-studio4';
export function extractLineArt(e,{width=1600,people=false,strength=50,thickness=1,gap=1,tones=false,toneLevels=3,toneBias=0}={}){
 width=Math.max(256,Math.min(3000,Number(width)||1600));e.flush();const aspect=e.cut.height/(e.cut.pageWidth*e.cut.width/100),scale=Math.min(1,Math.sqrt(6000000/(width*width*aspect)),4096/(width*aspect));width=Math.max(128,Math.round(width*scale));const height=Math.max(1,Math.round(width*aspect));let toneLayers=[];const r=e.renderer,s=e.scene,normal=new T.MeshNormalMaterial(),saved={dome:e.skyDome?.visible,ratio:r.getPixelRatio(),size:r.getSize(new T.Vector2()),background:s.background,override:s.overrideMaterial,fig:e.figures.visible,env:e.environment.visible,grid:e.grid.visible,gizmo:e.gizmo.helper.visible,shadow:r.shadowMap.enabled},hidden=[],materials=[],outlines=[],white=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}),black=new T.LineBasicMaterial({color:0x000000});
 try{if(e.skyDome)e.skyDome.visible=false;e.figures.traverse(o=>{if(o.userData.poseMarker){hidden.push([o,o.visible]);o.visible=false;}});e.figures.visible=people;e.environment.visible=true;e.grid.visible=e.gizmo.helper.visible=false;r.shadowMap.enabled=false;e.environment.traverse(o=>{if(o.isLine||o.isMesh&&[].concat(o.material).every(m=>m.transparent&&m.opacity<.5)){hidden.push([o,o.visible]);o.visible=false;}});s.background=new T.Color('#000');s.overrideMaterial=normal;r.setPixelRatio(1);r.setSize(width,height);applyProjection(e.camera,e.cut,e.cut.pageWidth);r.render(s,e.camera);
  const cv=document.createElement('canvas');cv.width=width;cv.height=height;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(r.domElement,0,0);const image=cx.getImageData(0,0,width,height),mask=normalEdges(image.data,width,height,strength,1),rgba=image.data,runs=[];
  if(tones){
   const clay=new T.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,side:T.DoubleSide}),original=[],flags=[];
   const oldSun=e.sun.castShadow,oldAmbient=e.ambient.intensity,oldGround=e.ambient.groundColor.clone();
   try{s.overrideMaterial=null;s.background=null;r.shadowMap.enabled=true;e.sun.castShadow=true;r.shadowMap.needsUpdate=true;e.ambient.intensity=.45;e.ambient.groundColor.set('#ffffff');
    s.traverseVisible(o=>{if(o.isMesh){original.push([o,o.material]);flags.push([o,o.castShadow,o.receiveShadow]);o.material=clay;o.castShadow=o.receiveShadow=true;}});
    r.render(s,e.camera);cx.clearRect(0,0,width,height);cx.drawImage(r.domElement,0,0);toneLayers=quantizeTones(cx.getImageData(0,0,width,height).data,width,height,toneLevels,toneBias);
   }finally{for(const [o,m]of original)o.material=m;for(const [o,c,r]of flags){o.castShadow=c;o.receiveShadow=r;}clay.dispose();e.sun.castShadow=oldSun;e.ambient.intensity=oldAmbient;e.ambient.groundColor.copy(oldGround);r.shadowMap.enabled=false;}
  }
  // Geometry edges retain coplanar borders; the normal pass supplies silhouettes and curved surfaces.
  s.overrideMaterial=null;s.background=new T.Color('#fff');s.traverseVisible(o=>{if(!o.isMesh)return;materials.push([o,o.material]);o.material=white;if(!o.isSkinnedMesh&&!o.isInstancedMesh&&o.geometry){const edge=new T.LineSegments(new T.EdgesGeometry(o.geometry,55-strength*.5),black);outlines.push([o,edge]);}});for(const [parent,edge]of outlines)parent.add(edge);r.render(s,e.camera);cx.drawImage(r.domElement,0,0);const geometry=cx.getImageData(0,0,width,height).data;for(let i=0;i<mask.length;i++)if(geometry[i*4]<160)mask[i]=1;bridgeGaps(mask,width,height,gap);mask.set(thickenEdges(mask,width,height,thickness));

  for(let y=0;y<height;y++){let start=-1;for(let x=0;x<=width;x++){const on=x<width&&mask[y*width+x];if(on&&start<0)start=x;if(!on&&start>=0){runs.push([y/height,start/width,x/width]);start=-1;}if(x<width){const i=(y*width+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=0;rgba[i+3]=on?255:0;}}}cx.putImageData(image,0,0);if(toneLayers.length){cx.globalCompositeOperation='destination-over';for(const layer of toneLayers){cx.fillStyle=layer.color;for(const [y,a,b]of layer.runs)cx.fillRect(Math.round(a*width),Math.round(y*height),Math.round((b-a)*width),1);}cx.globalCompositeOperation='source-over';}return {canvas:cv,runs,width,height,toneLayers};
 }finally{for(const [parent,edge]of outlines){parent.remove(edge);edge.geometry.dispose();}for(const [o,m]of materials)o.material=m;white.dispose();black.dispose();normal.dispose();for(const [o,v]of hidden)o.visible=v;if(e.skyDome)e.skyDome.visible=saved.dome;s.background=saved.background;s.overrideMaterial=saved.override;e.figures.visible=saved.fig;e.environment.visible=saved.env;e.grid.visible=saved.grid;e.gizmo.helper.visible=saved.gizmo;r.shadowMap.enabled=saved.shadow;r.setPixelRatio(saved.ratio);e.resize();e.invalidate();}
}
export function normalEdges(data,w,h,strength=50,thickness=1){const mask=new Uint8Array(w*h),threshold=15+(100-strength)*1.45;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;let edge=0;for(let c=0;c<3;c++)edge=Math.max(edge,Math.abs(data[i+4+c]-data[i-4+c]),Math.abs(data[i+w*4+c]-data[i-w*4+c]));if(edge>threshold)mask[y*w+x]=1;}return thickenEdges(mask,w,h,thickness);}
function thickenEdges(mask,w,h,thickness){const radius=Math.max(0,Math.min(3,Math.round(thickness)-1));if(!radius)return mask;const out=mask.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(mask[y*w+x])for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)out[(y+dy)*w+x+dx]=1;return out;}

// Fill only short runs bracketed by ink. Never grow a bridge from a new pixel.
export function bridgeGaps(mask,w,h,gap){
 if(!gap)return;
 const source=mask.slice(),steps=[1,w,w-1,w+1];
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;
  if(source[i])continue;
  for(const step of steps){
   const a=source[i-step],b=source[i+step];
   if(!a&&!b)continue;
   const dx=step===w-1?-1:step===w?0:1;
   const at=k=>x+k*dx>=0&&x+k*dx<w&&source[i+k*step];
   const back=at(-2),forward=at(2);
   if((a&&b&&(back||forward))||(gap>1&&
     ((a&&forward&&(back||at(3)))||(b&&back&&(forward||at(-3)))))){
    mask[i]=1;break;
   }
  }
 }
}

// Quantized lighting produces editable scanline fills; transparent pixels stay empty.
export function quantizeTones(data,w,h,levels=3,bias=0){
 levels=Math.max(2,Math.min(5,Math.round(levels)));const layers=Array.from({length:levels},(_,i)=>{const v=Math.round(255-(i+1)*210/levels).toString(16).padStart(2,'0');return {color:'#'+v.repeat(3),runs:[]};});
 for(let y=0;y<h;y++){let last=0,start=0;for(let x=0;x<=w;x++){const i=(y*w+x)*4,l=x<w&&data[i+3]>128?Math.max(0,Math.min(levels,Math.round((1-(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/255+bias/100)*levels))):0;if(l!==last){if(last)layers[last-1].runs.push([y/h,start/w,x/w]);start=x;last=l;}}}return layers.filter(l=>l.runs.length);
}
