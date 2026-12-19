import {Color,DoubleSide,MeshNormalMaterial} from 'three';
import {setShadowQuality} from './lighting-rig.js?v=20261030-movement1';

// Keep the complete environment depth from the background pass. Clear only its
// color before drawing figures, so foreground occlusion is independent of order.
export function captureSceneLayers(editor, consume){
 setShadowQuality(editor);
 editor.props?.update();
 const {renderer,scene,camera,environment,figures,grid,gizmo}=editor;
 const saved={background:scene.background,dome:editor.skyDome?.visible,clear:renderer.getClearColor(new Color()).clone(),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,env:environment.visible,fig:figures.visible,grid:grid.visible,gizmo:gizmo.helper.visible};
 const helper=editor.shot?.helper,helperVisible=helper?.visible;if(helper)helper.visible=false;
 const writes=new Map(),markers=[];figures.traverse(o=>{if(o.userData.poseMarker){markers.push([o,o.visible]);o.visible=false;}});
 try{
  grid.visible=false;gizmo.helper.visible=false;environment.visible=true;figures.visible=false;renderer.autoClear=true;
  if(editor.state?.asset&&editor.state.asset!=='empty'&&editor.state.backgroundInk!==false){
   captureInk(editor,consume);
  }else{renderer.render(scene,camera);editor.tone?.paint();consume('background',renderer.domElement);}
  scene.background=null;renderer.setClearColor(0,0);
  if(editor.skyDome)editor.skyDome.visible=false;
  environment.traverse(object=>{for(const material of object.material?[].concat(object.material):[]){if(!writes.has(material))writes.set(material,material.colorWrite);material.colorWrite=false;}});
  renderer.state?.buffers.color.setMask(true);
  renderer.clear(true,false,false);
  figures.visible=true;renderer.autoClear=false;
  renderer.render(scene,camera);editor.tone?.paint();consume('guide',renderer.domElement);
 }finally{
  if(helper)helper.visible=helperVisible;
  for(const [o,v]of markers)o.visible=v;
  for(const [material,colorWrite] of writes)material.colorWrite=colorWrite;
  scene.background=saved.background;renderer.setClearColor(saved.clear,saved.alpha);renderer.autoClear=saved.autoClear;
  if(editor.skyDome)editor.skyDome.visible=saved.dome;
  environment.visible=saved.env;figures.visible=saved.fig;grid.visible=saved.grid;gizmo.helper.visible=saved.gizmo;
 }
}

// Keep the depth buffer for the person pass. Reuse the normal edge detector
// without rebuilding EdgesGeometry for every live camera change.
function captureInk(editor,consume){
 const {renderer,scene,camera,environment}=editor,old=scene.overrideMaterial,hidden=[];
 const normal=editor.inkMaterial??=new MeshNormalMaterial({side:DoubleSide});
 const cv=editor.inkCanvas??=document.createElement('canvas');
 const {width:w,height:h}=renderer.domElement;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
 const ctx=cv.getContext('2d',{willReadFrequently:true});
 try{
  if(editor.skyDome)editor.skyDome.visible=false;
  environment.traverseVisible(o=>{
   if(o.isLine||o.userData.contiEdge||o.isMesh&&[].concat(o.material).every(m=>m.transparent&&m.opacity<.5)){
    hidden.push(o);o.visible=false;
   }
  });
  scene.background=new Color(0);scene.overrideMaterial=normal;
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0);
  const im=ctx.getImageData(0,0,w,h);
  writeBackgroundInk(im.data,w,h);
  ctx.putImageData(im,0,0);consume('background',cv);
 }finally{scene.overrideMaterial=old;for(const o of hidden)o.visible=true;}
}

// Compare only right and bottom neighbours, as in the viewport. Forward
// traversal lets us reuse the normal buffer without a separate edge mask.
export function writeBackgroundInk(data,w,h){
 const stride=w*4;
 for(let i=0;i<data.length;i+=4){
  const right=(i+4)%stride?4:0,down=i+stride<data.length?stride:0;
  let delta=0;
  for(let c=i;c<i+3;c++){
   delta=Math.max(delta,Math.abs(data[c]-data[c+right]),Math.abs(data[c]-data[c+down]));
  }
  data[i]=data[i+1]=data[i+2]=0;
  data[i+3]=(delta-72)*5;
 }
}
