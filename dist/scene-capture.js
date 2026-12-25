import {Color} from 'three';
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
  renderer.render(scene,camera);
  editor.tone?.paint();
  const state=editor.state;
  if(state?.asset&&state.asset!=='empty'&&state.backgroundInk!==false){
   // Keep environment depth even for a transparent, ink-only background.
   if(state.inkOnly){
    renderer.state?.buffers.color.setMask(true);renderer.setClearColor(0,0);
    renderer.clear(true,false,false);
   }
   editor.previewLoop?.outline.paintBackground(false,state.inkOnly);
  }
  consume('background',renderer.domElement);
  scene.background=null;renderer.setClearColor(0,0);
  // Keep the transparent layer so removing the last person clears the cut.
  if(!figures.children.length){
   renderer.state?.buffers.color.setMask(true);
   renderer.clear(true,false,false);
   consume('guide',renderer.domElement);
   return;
  }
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
