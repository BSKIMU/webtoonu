import {paintTools} from './tool-policy.js?v=20261025-release1';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function hsvHex(h,s,v){const f=n=>{const k=(n+h/60)%6;return Math.round(255*(v-v*s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0');};return '#'+f(5)+f(3)+f(1);}
export function hexHsv(hex){const [r,g,b]=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255),v=Math.max(r,g,b),d=v-Math.min(r,g,b);return [d?((v===r?(g-b)/d+(g<b?6:0):v===g?(b-r)/d+2:(r-g)/d+4)*60):0,v?d/v:0,v];}
export function setupDrawingAssist(pane,getTool,settings){
 const color=document.getElementById('penColor'),wheel=document.createElement('canvas');wheel.id='colorWheel';wheel.width=wheel.height=200;wheel.setAttribute('aria-label','컬러 휠: 바깥 고리 색상, 안쪽 채도와 밝기');wheel.tabIndex=0;wheel.title='바깥 고리: 색상 · 안쪽: 채도 / 밝기 · 방향키: 색상';pane.querySelector('.swatches').before(wheel);
 const control=document.createElement('div');control.id='colorWheelControl';wheel.before(control);control.append(wheel);const hex=document.createElement('input'),swatch=document.createElement('span'),row=document.createElement('label');row.className='wheel-color-value';hex.id='wheelHex';hex.setAttribute('aria-label','선택 색상 HEX');hex.maxLength=7;hex.spellcheck=false;swatch.setAttribute('aria-hidden','true');row.append(swatch,hex);control.append(row);hex.oninput=()=>{const value=hex.value.trim().toLowerCase();if(/^#?[0-9a-f]{6}$/.test(value)){color.value=value.startsWith('#')?value:'#'+value;color.dispatchEvent(new Event('input'));}};hex.onchange=()=>{hex.oninput();hex.value=color.value.toUpperCase();};let hsv=hexHsv(color.value),region=null;
 function paint(){hex.value=color.value.toUpperCase();swatch.style.background=color.value;const ctx=wheel.getContext('2d');ctx.clearRect(0,0,200,200);for(let i=0;i<360;i++){ctx.beginPath();ctx.strokeStyle=hsvHex(i,1,1);ctx.lineWidth=17;ctx.arc(100,100,88,(i-90)*Math.PI/180,(i-88)*Math.PI/180);ctx.stroke();}ctx.fillStyle=hsvHex(hsv[0],1,1);ctx.fillRect(45,45,110,110);let g=ctx.createLinearGradient(45,0,155,0);g.addColorStop(0,'white');g.addColorStop(1,'#ffffff00');ctx.fillStyle=g;ctx.fillRect(45,45,110,110);g=ctx.createLinearGradient(0,45,0,155);g.addColorStop(0,'#00000000');g.addColorStop(1,'black');ctx.fillStyle=g;ctx.fillRect(45,45,110,110);for(const [x,y]of [[100+Math.sin(hsv[0]*Math.PI/180)*88,100-Math.cos(hsv[0]*Math.PI/180)*88],[45+hsv[1]*110,45+(1-hsv[2])*110]]){ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.lineWidth=3;ctx.strokeStyle='#151515';ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='white';ctx.stroke();}}
 function move(e){const r=wheel.getBoundingClientRect(),x=(e.clientX-r.left)*200/r.width,y=(e.clientY-r.top)*200/r.height;if(region==='hue')hsv[0]=(Math.atan2(x-100,100-y)*180/Math.PI+360)%360;else if(region==='sv'){hsv[1]=clamp((x-45)/110);hsv[2]=1-clamp((y-45)/110);}else return;color.value=hsvHex(...hsv);color.dispatchEvent(new Event('input'));paint();}
 wheel.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const r=wheel.getBoundingClientRect(),x=(e.clientX-r.left)*200/r.width,y=(e.clientY-r.top)*200/r.height;region=Math.hypot(x-100,y-100)>75?'hue':'sv';wheel.setPointerCapture(e.pointerId);move(e);};wheel.onpointermove=e=>{if(region)move(e);};wheel.onpointerup=wheel.onpointercancel=()=>region=null;wheel.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();hsv[0]=(hsv[0]+(e.key==='ArrowLeft'||e.key==='ArrowDown'?-3:3)+360)%360;color.value=hsvHex(...hsv);color.dispatchEvent(new Event('input'));paint();};color.addEventListener('input',()=>{const next=hexHsv(color.value);if(next[1]>0)hsv[0]=next[0];if(next[2]>0)hsv[1]=next[1];hsv[2]=next[2];paint();});paint();
 const picker=document.createElement('dialog');picker.id='swatchPicker';
 picker.setAttribute('aria-labelledby','swatchHeading');
 picker.innerHTML='<form method="dialog"><header><strong id="swatchHeading"></strong><i></i><input aria-label="색상 HEX" maxlength="7" spellcheck="false"></header><div class="big-wheel"></div><footer><button type="button">취소</button><button value="apply">확인</button></footer></form>';
 document.body.append(picker);
 const field=picker.querySelector('input'),foot=picker.querySelector('footer');
 const sliders=['색상','채도','밝기'].map((title,i)=>{
  const label=document.createElement('label'),range=document.createElement('input'),out=document.createElement('output');
  range.type='range';range.max=i?100:359;range.setAttribute('aria-label',title);
  range.oninput=()=>{hsv[i]=+range.value/(i?100:1);color.value=hsvHex(...hsv);color.dispatchEvent(new Event('input',{bubbles:true}));};
  label.append(title,range,out);foot.before(label);return {range,out};
 });
 function previewColor(){
  if(!picker.open)return;
  if(document.activeElement!==field)field.value=color.value.toUpperCase();
  picker.querySelector('i').style.background=color.value;
  const [h,s,v]=hsv;
  sliders[0].range.style.background='linear-gradient(to right,red,yellow,lime,cyan,blue,magenta,red)';
  sliders[1].range.style.background='linear-gradient(to right,'+hsvHex(h,0,v)+','+hsvHex(h,1,v)+')';
  sliders[2].range.style.background='linear-gradient(to right,black,'+hsvHex(h,s,1)+')';
  sliders.forEach(({range,out},i)=>{
   range.value=Math.round(hsv[i]*(i?100:1));out.value=range.value+(i?'%':'°');
  });
 }
 field.oninput=()=>{
  if(!/^#?[0-9a-f]{6}$/i.test(field.value))return;
  color.value='#'+field.value.slice(-6);color.dispatchEvent(new Event('input',{bubbles:true}));
 };
 field.onblur=previewColor;
 color.addEventListener('input',previewColor);
 foot.firstChild.onclick=()=>picker.close('cancel');
 color.addEventListener('pick-swatch',e=>{
  const original=color.value,initial=hsv.slice();
  picker.querySelector('strong').textContent=e.detail.label;
  picker.querySelector('.big-wheel').append(wheel);
  picker.returnValue='';
  picker.onclose=()=>{
   control.prepend(wheel);
   if(picker.returnValue!=='apply'){
    hsv=initial;color.value=original;color.dispatchEvent(new Event('input',{bubbles:true}));e.detail.cancel();
   }else color.dispatchEvent(new Event('change',{bubbles:true}));
  };
  picker.showModal();previewColor();wheel.focus();
 });
 const controls=document.createElement('div');controls.className='drawing-assist-options';controls.innerHTML='<label>브러시 커서<select id="brushCursor"><option value="size">브러시 크기 + 십자</option><option value="cross">십자선</option><option value="normal">기본 포인터</option></select></label><label class="check"><input id="traceGuide" type="checkbox" checked> 그리기 시작 시 3D 가이드 50%</label>';
 pane.querySelector('.pen-antialias').after(controls);const select=controls.querySelector('select'),trace=controls.querySelector('input');try{select.value=localStorage.getItem('scroll-brush-cursor')||'cross';trace.checked=localStorage.getItem('scroll-trace-guide')!=='false';}catch{}
 select.onchange=()=>{localStorage.setItem('scroll-brush-cursor',select.value);hide();};trace.onchange=()=>localStorage.setItem('scroll-trace-guide',String(trace.checked));
 const cursor=document.createElement('div');cursor.id='brushSizeCursor';cursor.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3V10 M12 14V21 M3 12H10 M14 12H21"/></svg>';cursor.hidden=true;document.body.append(cursor);let canvas=null,last=null;
 function hide(){cursor.hidden=true;if(canvas)canvas.style.cursor='';canvas=null;}
 function update(e=last){if(!e)return;last=e;const target=document.elementFromPoint(e.clientX,e.clientY),cv=target?.closest?.('#paper .panel-wrap > canvas');if(!cv||e.pointerType==='touch'||!paintTools.includes(getTool())||select.value==='normal'||document.getElementById('viewport').matches('.space-pan,.canvas-panning'))return hide();if(canvas&&canvas!==cv)canvas.style.cursor='';canvas=cv;cv.style.cursor='none';const r=cv.getBoundingClientRect(),s=settings(),b=s.brushSettings,diameter=s.size*r.width/(+cv.dataset.nativeWidth||1000);
 const tip=diameter>=14&&b?.tip==='image'&&/^data:image[\/]png;base64,/.test(b.tipImage);
 if(tip){
  let im=cursor.querySelector('img');
  if(!im){im=document.createElement('img');im.alt='';cursor.append(im);}
  if(im.getAttribute('src')!==b.tipImage)im.src=b.tipImage;
  im.style.transform='rotate('+b.angle+'deg) scaleY('+(b.roundness/100)+')';
 }
 const circle=tip||getTool()==='airbrush'||getTool()==='erase'||select.value==='size',size=circle?Math.max(1,settings().size*r.width/(+cv.dataset.nativeWidth||1000)):18;Object.assign(cursor.style,{left:e.clientX+'px',top:e.clientY+'px',width:size+'px',height:size+'px'});cursor.dataset.kind=tip?'tip':circle?'size':'cross';cursor.classList.toggle('tiny-brush',size<12);cursor.hidden=false;}
 document.addEventListener('pointermove',update,true);document.addEventListener('tool-change',()=>{hide();requestAnimationFrame(()=>update());});document.getElementById('penSize').addEventListener('input',()=>update());
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget)hide();});window.addEventListener('blur',hide);document.addEventListener('keydown',hide);
 return {trace:()=>trace.checked,hide};
}
