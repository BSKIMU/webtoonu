import {Scene,Mesh,OrthographicCamera,MeshBasicMaterial,WebGLRenderTarget,DepthTexture,DoubleSide,Matrix4,Vector3,NearestFilter} from 'three';

// A small light-space map per equipped figure keeps thin rims visible even in wide shots.
// The map follows the head. Camera moves and pure translation reuse the same depth.
const bindings=new WeakMap(),installed=new WeakSet();
function create(figure,head){
 const size=512,scene=new Scene(),cam=new OrthographicCamera(-.35,.35,.35,-.35,.01,1.5);
 const target=new WebGLRenderTarget(size,size,{depthTexture:new DepthTexture(size,size),minFilter:NearestFilter,magFilter:NearestFilter});
 const mat=new MeshBasicMaterial({side:DoubleSide,colorWrite:false});
 const key=new Vector3(),local=new Vector3(),inverse=new Matrix4(),vp=new Matrix4();
 const uniforms={gearDepth:{value:target.depthTexture},gearVP:{value:new Matrix4()}};
 let hat,pair,lastScale,valid=false;
 function update(renderer,sun){
  const a=head.getObjectByName('Headwear'),b=head.getObjectByName('Eyewear');
  if(a!==hat||b!==pair){
   hat=a;pair=b;valid=false;scene.clear();
   for(const root of [hat,pair])root?.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent||o.userData.surfaceInk)return;
    const proxy=new Mesh(o.geometry,mat);
    proxy.matrixAutoUpdate=false;proxy.matrix.multiplyMatrices(inverse.copy(head.matrixWorld).invert(),o.matrixWorld);
    scene.add(proxy);
   });
  }
  inverse.copy(head.matrixWorld).invert();
  // Work in physical metres even for rigs authored in cm.
  const scale=head.matrixWorld.getMaxScaleOnAxis();
  local.copy(sun).transformDirection(inverse);
  if(!valid||scale!==lastScale||local.distanceToSquared(key)>1e-10){
   const prev=renderer.getRenderTarget(),auto=renderer.autoClear;
   try{
    cam.position.copy(local).multiplyScalar(.7/scale);
    cam.near=.01/scale;cam.far=1.5/scale;cam.zoom=scale;
    cam.lookAt(0,0,0);cam.updateProjectionMatrix();
    renderer.setRenderTarget(target);renderer.autoClear=true;renderer.render(scene,cam);
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    key.copy(local);lastScale=scale;valid=true;
   }finally{renderer.setRenderTarget(prev);renderer.autoClear=auto;}
  }
  uniforms.gearVP.value.multiplyMatrices(vp,inverse);
 }
 function dispose(){
  figure.removeEventListener('removed',dispose);
  target.dispose();mat.dispose();scene.clear();bindings.delete(figure);
 }
 figure.addEventListener('removed',dispose);
 return {update,dispose,uniforms};
}
export function gearShadow(editor,figure,on){
 const head=figure.userData.motionRig?.bones.Head;
 let binding=bindings.get(figure);
 if(!on||!editor.scene?.isScene||!head||!(head.getObjectByName('Headwear')||head.getObjectByName('Eyewear'))){
  binding?.dispose();return null;
 }
 if(!binding){
  binding=create(figure,head);bindings.set(figure,binding);
 }
 if(!installed.has(editor.scene)){
  const previous=editor.scene.onBeforeRender;
  editor.scene.onBeforeRender=function(renderer,...args){
   previous.call(this,renderer,...args);
   if(!renderer.isWebGLRenderer||!editor.figures.visible)return;
   for(const f of editor.figures.children)if(f.visible)bindings.get(f)?.update(renderer,editor.clothKey);
  };
  installed.add(editor.scene);
 }
 return binding.uniforms;
}
