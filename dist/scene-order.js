// Reorder the existing controls so open panels, handlers and focus survive.
export function setupSceneOrder(){
 const bar=document.querySelector('.scene-tabs'),key='webtoonu.scene-order.1';
 const items=()=>Array.from(bar.children),label=b=>b.getAttribute('aria-label');
 const find=name=>items().find(b=>label(b)===name);
 const pin=()=>find('인물').after(find('움직임'));
 pin();find('움직임').after(find('의상'));
 const defaults=items().map(label);
 function arrange(names){
  if(!Array.isArray(names))return;
  for(const name of new Set([...names,...defaults])){
   const b=find(name);if(b)bar.append(b);
  }
 }
 try{arrange(JSON.parse(localStorage.getItem(key)));}catch{}
 pin();
 function save(){pin();try{localStorage.setItem(key,JSON.stringify(items().map(label)));}catch{}}
 let drag=null,suppress=null;
 for(const b of items()){
  b.style.touchAction='none';
  b.title+=' · 드래그 또는 Alt + ← → 순서 변경';
  b.onkeydown=e=>{
   if(!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   if(e.key==='ArrowLeft')b.previousElementSibling?.before(b);
   else b.nextElementSibling?.after(b);
   b.focus();save();
  };
 }
 bar.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button');if(!b||!e.isPrimary||e.button!==0)return;
  suppress=null;drag={b,id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 bar.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId||!(e.buttons&1))return;
  if(!drag.started){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
   drag.started=true;drag.b.setPointerCapture(e.pointerId);
  }
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.scene-tabs button');
  drag.target?.style.removeProperty('outline');
  drag.target=target===drag.b?null:target;
  if(drag.target)drag.target.style.outline='2px solid #327ead';
 });
 function finish(e){
  if(!drag||e.pointerId!==drag.id)return;
  const {b,target,started}=drag;drag=null;
  target?.style.removeProperty('outline');
  if(!started||e.type!=='pointerup')return;
  suppress=b;
  if(target){
   if(items().indexOf(target)>items().indexOf(b))target.after(b);else target.before(b);
   save();
  }
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(event,finish);
 bar.addEventListener('click',e=>{
  if(suppress&&e.detail&&e.target.closest('button')===suppress){e.stopImmediatePropagation();e.preventDefault();}
  suppress=null;
 },true);
}
