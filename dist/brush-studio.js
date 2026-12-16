import {paintBrushStroke} from './brush-engine.js?v=20261025-release1';
import {loadBitmap} from './layer-effects.js?v=20261025-release1';

const $=id=>document.getElementById(id);
const n=256;
const sliders=[
 ['spacing','간격',1,300,15,'%'],['angle','회전',-180,180,0,'°'],
 ['angleJitter','회전 지터',0,180,0,'°'],['sizeJitter','크기 지터',0,100,0,'%'],
 ['opacityJitter','농도 지터',0,100,0,'%'],['size','크기',1,500,36,' px']
];
function pointerPad(canvas,start,move,end){
 let id=null;
 function point(e){
  const r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
 }
 canvas.onpointerdown=e=>{
  if(e.button||id!==null)return;
  e.preventDefault();id=e.pointerId;canvas.setPointerCapture(id);start(point(e));
 };
 canvas.onpointermove=e=>{if(e.pointerId===id)move(point(e));};
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
  if(e.pointerId!==id)return;id=null;end(point(e),e.type!=='pointerup');
 };
}
export function setupBrushStudio({presets,builtins,details,getTool,picker}){
 const select=$('brushPreset'),list=$('brushPicker');
 const bar=document.createElement('div');
 bar.className='tip-tools';
 bar.innerHTML='<button title="브러시 만들기">＋ 제작</button><button title="팁 편집 또는 복사">편집</button>';
 list.before(bar);
 const toggle=document.createElement('button');
 toggle.title=toggle.ariaLabel='브러시 격자 보기';
 toggle.innerHTML='<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M0 0h5v5H0zM7 0h5v5H7zM0 7h5v5H0zM7 7h5v5H7z"/></svg>';
 bar.append(toggle);
 function layout(grid){
  list.classList.toggle('tip-matrix',grid);
  toggle.setAttribute('aria-pressed',String(grid));
 }
 layout(localStorage.getItem('scroll-tip-layout-v2')==='grid');
 toggle.onclick=()=>{layout(!list.classList.contains('tip-matrix'));localStorage.setItem('scroll-tip-layout-v2',list.classList.contains('tip-matrix')?'grid':'rows');};
 const caption=document.createElement('div');caption.className='tip-choice';
 function current(){caption.textContent=select.selectedOptions[0]?.textContent||'';}
 list.after(caption);current();select.addEventListener('change',current);document.addEventListener('tool-change',current);

 const popup=document.createElement('div');
 popup.id='tipQuick';popup.popover='auto';
 popup.innerHTML='<div class="tip-tools"><strong>브러시</strong><button>＋ 제작</button><button>편집</button></div><label>크기<input type="range" min="1" max="45"><output></output></label><label>농도<input type="range" min="1" max="100"><output></output></label><div class="tips-grid"></div>';
 document.body.append(popup);
 const fields=[$('penSize'),$('brushOpacity')];
 const controls=[...popup.querySelectorAll('input')];
 function sync(){
  controls.forEach((el,i)=>{
   el.value=i?fields[i].value:Math.sqrt(+fields[i].value);
   el.nextElementSibling.value=fields[i].value+(i?'%':' px');
  });
  for(const b of popup.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===select.value));
 }
 controls.forEach((el,i)=>el.oninput=()=>{
  fields[i].value=i?el.value:Math.min(2000,el.value**2);
  fields[i].dispatchEvent(new Event('input',{bubbles:true}));sync();
 });
 function populate(){
  const grid=popup.querySelector('.tips-grid');grid.replaceChildren();
  presets.forEach((p,i)=>{
   const b=document.createElement('button');b.dataset.preset=i;b.title=p.name;b.ariaLabel=p.name;
   const cv=document.createElement('canvas');cv.width=cv.height=64;
   const src=p.brushSettings?.tipImage;
   if(src)loadBitmap(src).then(img=>cv.getContext('2d').drawImage(img,4,4,56,56)).catch(()=>{});
   else cv.getContext('2d').drawImage(list.children[i].querySelector('canvas'),1,20,62,24);
   b.append(cv);grid.append(b);
   b.onclick=()=>{choose(i);sync();};
  });
  sync();
 }
 function choose(i){
  select.value=String(i);select.dispatchEvent(new Event('change'));
  list.children[i]?.scrollIntoView({block:'nearest'});
 }
 const onPaper=e=>e.target.closest('#paper canvas')&&['draw','brush','airbrush','erase'].includes(getTool());
 document.addEventListener('pointerdown',e=>{if(e.button===2&&onPaper(e))e.stopPropagation();},true);
 document.addEventListener('contextmenu',e=>{
  if(!onPaper(e))return;
  e.preventDefault();e.stopPropagation();populate();popup.showPopover();
  popup.style.left=Math.max(0,Math.min(innerWidth-popup.offsetWidth-4,e.clientX))+'px';
  popup.style.top=Math.max(0,Math.min(innerHeight-popup.offsetHeight-4,e.clientY))+'px';
  popup.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
 },true);
 const dlg=document.createElement('dialog');dlg.id='tipStudio';dlg.ariaLabel='브러시 편집기';
 dlg.innerHTML=`<div class="tip-title">브러시 편집기<button aria-label="닫기">×</button></div>
 <div class="tip-columns"><section>
 <label>이름<input id="tipName" maxlength="48"></label>
 <div class="tip-caption">브러시 팁 · 검정은 불투명, 흰색은 투명</div>
 <canvas id="tipPad" aria-label="팁 그리기" width="256" height="256"></canvas>
 <div class="tip-tools" id="tipModes"><button>그리기</button><button>지우개</button><button>올가미 R</button><button>올가미 지우개 E</button></div>
 <div class="tip-tools"><button id="tipUndo">실행 취소</button><button id="tipRedo">다시 실행</button><button id="tipClear">비우기</button><button id="tipImport">PNG</button><input hidden type="file" accept="image/png" id="tipFile"></div>
 <label>팁 연필<input type="range" id="tipPen" min="1" max="120" value="24"><output>24 px</output></label>
 <label><input type="checkbox" id="tipAA" checked>팁 안티앨리어싱</label></section>
 <section><label>방식<select id="tipMethod"><option>연속 획</option><option>한 번 찍기</option><option>방향 따라 그리기</option></select></label>
 ${sliders.map(([id,label,min,max])=>'<label>'+label+'<input id="tip-'+id+'" type="range" min="'+min+'" max="'+max+'"><output></output></label>').join('')}
 <label>경계<select id="tipEdge"><option value="none">픽셀</option><option value="middle">부드럽게</option><option value="strong">흐리게</option></select></label>
 <div class="tip-caption">획 테스트</div>
 <canvas id="tipTest" width="640" height="280" aria-label="획 테스트"></canvas>
 <button id="testClear">테스트 지우기</button></section></div>
 <footer><span role="status"></span><button id="tipSave">적용</button><button id="tipCancel">취소</button></footer>`;
 document.body.append(dlg);
 const pad=$('tipPad'),ctx=pad.getContext('2d',{willReadFrequently:true}),test=$('tipTest'),tc=test.getContext('2d');
 const status=dlg.querySelector('[role=status]'),modes=[...$('tipModes').children];
 let mode=0,undo=[],redo=[],paths=[],editing=-1,base={},tipPath,original;
 const snapshot=()=>ctx.getImageData(0,0,n,n);
 function restore(im){ctx.putImageData(im,0,0);}
 function remember(im){undo.push(im);if(undo.length>32)undo.shift();redo=[];}
 function setMode(i){mode=i;modes.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));}
 modes.forEach((b,i)=>b.onclick=()=>setMode(i));
 dlg.addEventListener('keydown',e=>{
  e.stopPropagation();if(e.target===$('tipName'))return;
  if(e.ctrlKey||e.metaKey){if(e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'tipRedo':'tipUndo').click();}return;}
  if(e.code==='KeyR'||e.code==='KeyE'){e.preventDefault();setMode(e.code==='KeyR'?2:3);}
 });
 $('tipUndo').onclick=()=>{if(undo.length){redo.push(snapshot());restore(undo.pop());refresh();}};
 $('tipRedo').onclick=()=>{if(redo.length){undo.push(snapshot());restore(redo.pop());refresh();}};
 $('tipClear').onclick=()=>{remember(snapshot());ctx.clearRect(0,0,n,n);refresh();};
 $('testClear').onclick=()=>{paths=[];refresh();};
 $('tipPen').oninput=e=>e.target.nextElementSibling.value=e.target.value+' px';
 function drawTip(final){
  restore(original);ctx.save();ctx.beginPath();ctx.moveTo(...tipPath[0]);
  for(const p of tipPath)ctx.lineTo(...p);
  ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=+$('tipPen').value;
  if(mode===1||mode===3)ctx.globalCompositeOperation='destination-out';
  if(mode<2)ctx.stroke();
  else{
   ctx.closePath();ctx.fill('evenodd');
   if(!final){ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#888';ctx.lineWidth=1;ctx.setLineDash([4,3]);ctx.stroke();}
  }
  ctx.restore();
  if(!$('tipAA').checked){
   const im=snapshot();for(let i=3;i<im.data.length;i+=4)im.data[i]=im.data[i]>127?255:0;restore(im);
  }
 }
 pointerPad(pad,p=>{original=snapshot();tipPath=[p];drawTip(false);},p=>{tipPath.push(p);drawTip(false);},(p,cancel)=>{
  if(cancel)restore(original);else{tipPath.push(p);drawTip(true);remember(original);}refresh();
 });
 let mask;
 function preset(){
  const b={...base,tip:'image',stampOnce:$('tipMethod').selectedIndex===1,followDirection:$('tipMethod').selectedIndex===2};
  for(const [id] of sliders)if(id!=='size')b[id]=+$('tip-'+id).value;
  return {name:$('tipName').value.trim(),size:+$('tip-size').value,pressure:true,opacity:100,hardness:100,smoothing:5,antialias:$('tipEdge').value,brushSettings:b};
 }
 function refresh(){
  mask=document.createElement('canvas');mask.width=mask.height=n;mask.getContext('2d').drawImage(pad,0,0);
  render();
 }
 function render(){
  const p=preset();tc.clearRect(0,0,test.width,test.height);
  for(const [id,,,,,unit]of sliders){const f=$('tip-'+id);f.nextElementSibling.value=f.value+unit;}
  paths.forEach((points,i)=>paintBrushStroke(tc,{...p,size:p.size*1000/(test.clientWidth||320),brushTipImage:mask,brushSeed:i+1,color:'#202020',points},test.width,test.height));
 }
 dlg.oninput=render;
 const norm=([x,y])=>[x/test.width,y/test.height,1];
 pointerPad(test,p=>{if(paths.length>=40)paths.shift();paths.push([norm(p)]);render();},p=>{paths.at(-1).push(norm(p));render();},(p,cancel)=>{if(cancel)paths.pop();render();});
 $('tipImport').onclick=()=>$('tipFile').click();
 $('tipFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>8388608||file.type!=='image/png')throw Error();
   const img=await createImageBitmap(file),k=n/Math.max(img.width,img.height);
   remember(snapshot());ctx.clearRect(0,0,n,n);
   ctx.drawImage(img,(n-img.width*k)/2,(n-img.height*k)/2,img.width*k,img.height*k);img.close();
   const im=snapshot(),a=im.data;
   for(let i=0;i<a.length;i+=4){a[i+3]*=1-(a[i]*.299+a[i+1]*.587+a[i+2]*.114)/255;a[i]=a[i+1]=a[i+2]=0;}
   restore(im);refresh();
  }catch{status.textContent='8MB 이하 PNG를 선택하세요.';}
 };
 async function open(edit){
  popup.hidePopover();
  const i=+select.value,p=presets[i],b=edit?details.read()||{}:{};
  editing=edit&&i>=builtins&&p.tipStudio?i:-1;
  base=edit?{...b}:{};
  undo=[];redo=[];status.textContent='';setMode(0);
  $('tipName').value=editing>=0?p.name:edit?p.name+' 복사':'새 브러시';
  $('tipEdge').value=edit?p.antialias||'middle':'middle';
  $('tipMethod').selectedIndex=b.stampOnce?1:b.followDirection?2:0;
  for(const [id,,,,def]of sliders)$('tip-'+id).value=edit?(id==='size'?p.size:b[id]??def):def;
  ctx.clearRect(0,0,n,n);
  if(edit&&b.tipImage)ctx.drawImage(await loadBitmap(b.tipImage),0,0,n,n);
  else if(edit){ctx.beginPath();if(b.tip==='square')ctx.rect(16,16,224,224);else ctx.arc(128,128,112,0,Math.PI*2);ctx.fill();}
  paths=[Array.from({length:60},(_,j)=>[.12+.76*j/59,.5+.18*Math.sin(j/59*2*Math.PI),1])];
  dlg.showModal();refresh();$('tipName').select();
 }
 for(const parent of [bar,popup.querySelector('.tip-tools')]){
  [...parent.querySelectorAll('button')].slice(0,2).forEach((button,i)=>button.onclick=()=>open(i===1).catch(()=>alert('팁 이미지를 열 수 없습니다.')));
 }
 dlg.querySelector('.tip-title button').onclick=$('tipCancel').onclick=()=>dlg.close();
 $('tipSave').onclick=async()=>{
  const p=preset();
  if(!p.name||Object.hasOwn(Object.prototype,p.name)||presets.some((q,i)=>i!==editing&&q.name===p.name)){status.textContent='다른 이름을 입력하세요.';return;}
  if(!snapshot().data.some((v,i)=>i%4===3&&v)){status.textContent='팁을 그리거나 PNG를 불러오세요.';return;}
  p.tipStudio=true;p.brushSettings.tipImage=pad.toDataURL();
  $('tipSave').disabled=true;
  try{
   await loadBitmap(p.brushSettings.tipImage);
   if(!dlg.open)return;
   const index=editing>=0?editing:presets.length,next=presets.slice();next[index]=p;
   localStorage.setItem('scroll-brushes',JSON.stringify(next.slice(builtins)));
   if(editing>=0)details.forget(presets[index].name);
   presets[index]=p;
   if(editing>=0)select.options[index].textContent=p.name;else select.add(new Option(p.name,String(index)));
   dlg.close();picker.refresh();choose(index);
  }catch{status.textContent='저장 실패 · 브라우저 저장 공간을 확인하세요.';}
  finally{$('tipSave').disabled=false;}
 };
}

