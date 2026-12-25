import * as T from 'three';

// Offsets in metres from the exported Blender hinge or curtain edge.
const parts={
 door:[.86,2.09,1.56,.04],
 bathDoor:[-.74,2.04,-1.47,0],
 lobbyLeaf:[-.81,2.14,1.54,0],
 curtain0:[.862,2.46,0,0],curtain1:[-.756,2.46,0,0]
};
// The open fabric flares towards its hem. Fit each horizontal band to the
// centre seam, leaving the outer edge fixed and the folds at their original depth.
function curtainMotion(panel){
 const pieces=[];
 panel.traverse(o=>{
  if(!o.isMesh)return;
  const original=o.geometry.attributes.position;
  o.geometry=o.geometry.clone();
  pieces.push({original,geometry:o.geometry,material:o.material.name});
 });
 const cloth=pieces.find(p=>p.material==='Sheer cotton');
 if(!cloth)return ()=>{};
 let top=0,bottom=0;
 const a=cloth.original;
 for(let i=0;i<a.count;i++){
  const x=Math.abs(a.getX(i));
  if(a.getY(i)>-.01)top=Math.max(top,x);
  bottom=Math.max(bottom,x);
 }
 if(!top)return ()=>{};
 for(const piece of pieces){
  const {original}=piece,span=piece.span=new Float32Array(original.count);
  for(let i=0;i<span.length;i++){
   // Continuous taper also keeps the stitched hems and rings aligned.
   const drop=T.MathUtils.clamp(-original.getY(i)/2.444,0,1);
   const width=T.MathUtils.lerp(top,bottom,drop**1.32);
   span[i]=original.getX(i)*1.78/width;
  }
 }
 return t=>{
  for(const {original,geometry,span} of pieces){
   const pos=geometry.attributes.position;
   for(let i=0;i<pos.count;i++)pos.setX(i,T.MathUtils.lerp(span[i],original.getX(i),t));
   pos.needsUpdate=true;geometry.boundingBox=geometry.boundingSphere=null;
  }
 };
}
export function bindVilla(editor,object){
 const nodes=[],state=editor.state.villaOpen??={};
 object.traverse(o=>{if(Object.hasOwn(parts,o.userData.villaPart))nodes.push(o);});
 const animations=new Map();
 const handles=nodes.map(o=>{
  const key=o.userData.villaPart,[width,height,end,z]=parts[key],fabric=key.startsWith('curtain');
  const id=fabric?'curtains':key,root=new T.Group();
  root.name='Seodam_'+key;root.position.copy(o.position);o.position.setScalar(0);
  o.parent.add(root);root.add(o);
  const moveFabric=fabric&&curtainMotion(o);
  const point=()=>root.localToWorld(new T.Vector3(fabric?T.MathUtils.lerp(Math.sign(width)*1.78,width,value)*.5:width*.5,fabric?-1.24:height/2,z));
  if(fabric)root.userData.noCollision=true;
  else root.userData.dynamicDoor={spec:{width:Math.abs(width),height},collisionCenter:point};
  let value;
  function set(t){
   value=t;
   if(fabric)moveFabric(t);
   else root.rotation.y=end*t;
   root.updateWorldMatrix(true,true);
  }
  set(Number(state[id]??fabric));
  return {id,root,point,set,fabric,get value(){return value;}};
 });
 function toggle(selectedId){
  const feet=editor.movement?.active&&editor.movement.physics?.feet;
  const eye=feet?feet.clone().add(new T.Vector3(0,1.25,0)):editor.camera.position;
  const forward=editor.camera.getWorldDirection(new T.Vector3());
  let hit,score=Infinity;
  for(const h of handles){
   if(selectedId){if(h.id===selectedId){hit=h;break;}continue;}
   const delta=h.point().sub(eye),distance=delta.length(),dot=delta.normalize().dot(forward);
   if(distance>(feet?1.95:h.fabric?5:3.3)||(!feet&&dot<.38)||Math.abs(h.point().y-eye.y)>1.55)continue;
   const cost=distance+(1-dot)*(feet ? .45 : 2);
   if(cost>=score)continue;
   const ray=new T.Raycaster(eye,delta,.04,distance-.08);
   if(ray.intersectObject(object).some(({object:o})=>{
    for(;o;o=o.parent){if(o===h.root)return false;
     if(/wall|partition|interior|slab|bathTile|front[234]|tower/i.test(o.userData.assembly||''))return true;}
    return false;
   }))continue;
   score=cost;hit=h;
  }
  if(!hit)return false;
  const open=state[hit.id]=!(state[hit.id]??hit.fabric);
  const selected=handles.filter(h=>h.id===hit.id),start=performance.now();
  const from=hit.value;
  cancelAnimationFrame(animations.get(hit.id));
  function frame(now){
   if(editor.villa?.object!==object||state[hit.id]!==open)return;
   const t=T.MathUtils.smoothstep(now-start,0,(hit.fabric?650:420)/1.5);
   for(const h of selected)h.set(T.MathUtils.lerp(from,+open,t));
   editor.movement?.physics?.syncDoors();editor.invalidate();
   if(t<1)animations.set(hit.id,requestAnimationFrame(frame));else editor.queueLive();
  }
  animations.set(hit.id,requestAnimationFrame(frame));return true;
 }
 return {object,toggle,handles};
}
export function installVillaControls(e){
 const panel=document.createElement('fieldset');
 panel.id='villaViews';panel.innerHTML='<legend>서담빌라 · 시점</legend><div class="lighting-presets"></div><p>문이나 커튼을 가까이서 바라보고 E · 열기 / 닫기</p>';
 document.getElementById('scenePreset').closest('.scene-property-group').append(panel);
 e.advanced.inputs.push(()=>panel.hidden=!e.villa);
 for(const [label,from,to] of [
  ['201호',[2.182,4.413,-3.964],[3.026,4.047,-1.029]],
  ['커튼',[2.39,4.36,-2.7],[2.33,4.16,-.15]],
  ['욕실 문',[1.48,4.38,-2.35],[1.33,4.1,-3.64]],
  ['현관문',[2.69,4.4,-4.33],[2.71,4.09,-5.75]],
  ['공동현관',[-1.66,1.43,2.26],[-1.63,1.07,.12]]
 ]){
  const button=document.createElement('button');button.textContent=label;
  button.onclick=()=>{
   const pos=a=>e.villa.object.localToWorld(new T.Vector3(...a));
   e.camera.position.copy(pos(from));e.controls.target.copy(pos(to));e.controls.update();
   e.storeCamera();e.renderer.domElement.focus({preventScroll:true});
  };
  panel.querySelector('div').append(button);
 }
 document.addEventListener('keydown',event=>{
  if(event.code!=='KeyE'||!e.isOpen||!e.villa||e.loading||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||
   event.target.closest('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]:not(#sceneDialog)'))return;
  if(event.repeat||e.villa.toggle()){event.preventDefault();event.stopImmediatePropagation();}
 },true);
}
