// Keep the desktop palettes and their event handlers. Only the two live
// brush sliders travel to the tablet bar; their slots restore desktop order.
export function setupTablet(dialog){
 const {body}=document;
 const prefersPad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const key='webtoonu.layout';
 let mode='auto';
 try{mode=localStorage.getItem(key)||'auto';}catch{}
 const field=document.createElement('label');
 field.innerHTML='화면 구성<select id="deviceLayout"><option value="auto">기기 자동 감지</option><option value="pc">PC</option><option value="left">iPad · 왼쪽 도구</option><option value="right">iPad · 오른쪽 도구</option></select>';
 dialog.querySelector('h2').after(field);
 const select=field.querySelector('select');
 select.value=mode;
 const bar=document.createElement('nav');
 bar.hidden=true;bar.id='tabletBar';bar.setAttribute('aria-label','iPad 간편 도구');
 bar.innerHTML='<button data-pane="tools">도구 설정</button><button data-pane="color">색상</button><div></div><button data-pane="layers">레이어</button><button id="tabletSettings">화면 설정</button>';
 body.append(bar);
 const sliders=['penSize','brushOpacity'].map(id=>{
  const label=document.getElementById(id).closest('label'),slot=document.createComment(id);
  label.before(slot);
  return {label,slot};
 });
 function open(pane){
  body.dataset.drawer=pane;
  for(const b of bar.querySelectorAll('[data-pane]'))b.setAttribute('aria-expanded',String(b.dataset.pane===pane));
 }
 function update(){
  const side=mode==='auto'?(prefersPad?'left':'pc'):mode;
  const active=side!=='pc'&&document.getElementById('sceneDialog').hidden;
  body.toggleAttribute('data-pad-scene',side!=='pc'&&!active);
  if(!active&&!body.dataset.tablet)return;
  if(active)body.dataset.tablet=side;
  else delete body.dataset.tablet;
  bar.hidden=!active;
  for(const {label,slot} of sliders){
   if(active)bar.querySelector('div').append(label);
   else if(label.parentNode!==slot.parentNode)slot.after(label);
  }
  open('');
  window.dispatchEvent(new Event('resize'));
 }
 bar.onclick=e=>{
  const pane=e.target.dataset.pane;
  if(pane)open(body.dataset.drawer===pane?'':pane);
  if(e.target.id==='tabletSettings')dialog.showModal();
 };
 document.addEventListener('pointerdown',e=>{
  if(body.dataset.drawer&&!e.target.closest('#tabletBar,#leftSidebar,#rightPaletteDock,dialog,.studio-menu'))open('');
 },true);
 document.addEventListener('workflow-change',()=>open(''));
 document.getElementById('toolPalette').addEventListener('dblclick',e=>{
  if(body.dataset.tablet&&e.target.closest('[data-tool-order]'))open('tools');
 });
 dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='save'&&select.value!==mode){
   mode=select.value;
   try{localStorage.setItem(key,mode);}catch{}
   update();
  }else select.value=mode;
 });
 new MutationObserver(update).observe(document.getElementById('sceneDialog'),{attributes:true,attributeFilter:['hidden']});
 update();
}
