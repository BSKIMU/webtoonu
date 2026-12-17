export function installColorHistory(swatches){
 const tabs=document.createElement('div'),recent=document.createElement('div'),input=document.getElementById('penColor');
 tabs.className='color-views';recent.className='color-recent';swatches.before(tabs);swatches.after(recent);
 const originals=[...swatches.querySelectorAll('button')].map(b=>b.title.slice(0,7));
 const sets={'내 세트':originals};
 const picker=document.createElement('select');picker.id='colorSetChoice';picker.setAttribute('aria-label','컬러 세트 선택');
 tabs.after(picker);
 const ctx=document.createElement('canvas').getContext('2d');
 const tones={'표준':[85,50],BrightTone:[88,68],DarkGrayish:[18,28],DarkTone:[60,26],DeepTone:[94,34],DullTone:[38,48],Grayish:[16,55],LightGrayish:[24,82],LightTone:[70,76],PaleTone:[75,89],SoftTone:[48,69],StrongTone:[74,46],VividTone:[100,50],'회색':[0,50]};
 for(const [name,[sat,light]] of Object.entries(tones)){
  sets[name]=Array.from({length:72},(_,i)=>{
   const row=Math.floor(i/12),hue=i%12*30;
   const l=sat===0?100-i*100/71:Math.min(98,Math.max(3,light+(2.5-row)*Math.min(15,light*.32,(100-light)*.32)));
   ctx.fillStyle='hsl('+hue+' '+sat+'% '+l+'%)';return ctx.fillStyle;
  });
 }
 for(const name of Object.keys(sets))picker.add(new Option(name,name));
 try{picker.value=localStorage.getItem('webtoonu.palette')||'내 세트';}catch{}
 if(!picker.value)picker.selectedIndex=0;
 function palette(){
  const name=picker.value,slotKey='webtoonu.colorSet'+(name==='내 세트'?'':'.'+name);
  let saved=[];
  try{const data=JSON.parse(localStorage.getItem(slotKey));if(Array.isArray(data))saved=data;localStorage.setItem('webtoonu.palette',name);}catch{}
  swatches.replaceChildren();swatches.classList.toggle('tone-grid',name!=='내 세트');
  sets[name].forEach((original,i)=>{
   const b=document.createElement('button');swatches.append(b);
   function update(){
    const value=/^#[0-9a-f]{6}$/i.test(saved[i])?saved[i]:original;
    b.style.background=value;b.title=value+' · Shift+클릭 저장 · Alt+클릭 복원';b.setAttribute('aria-label',value+' 색상');
   }
   update();
   b.onclick=e=>{
    if(e.shiftKey||e.altKey){
     saved[i]=e.altKey?null:input.value;update();
     try{localStorage.setItem(slotKey,JSON.stringify(saved));}catch{}
    }else{input.value=b.title.slice(0,7);input.dispatchEvent(new Event('input',{bubbles:true}));}
   };
  });
 }
 picker.onchange=palette;palette();
 let colors=[];const key='scroll-used-colors';
 try{colors=JSON.parse(localStorage.getItem(key)||'[]').filter(c=>/^#[0-9a-f]{6}$/i.test(c)).slice(0,64);}catch{}
 function render(){
  recent.replaceChildren();
  if(!colors.length){const msg=document.createElement('small');msg.textContent='그림에 사용한 색이 여기에 표시됩니다.';recent.append(msg);}
  for(const color of colors){const b=document.createElement('button');b.style.background=color;b.title=color;b.setAttribute('aria-label',color);b.onclick=()=>{input.value=color;input.dispatchEvent(new Event('input',{bubbles:true}));};recent.append(b);}
 }
 function show(index){picker.hidden=!!index;swatches.hidden=!!index;recent.hidden=!index;[...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));}
 ['컬러 세트','히스토리'].forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>{show(i);if(!i){picker.focus();try{picker.showPicker?.();}catch{}}};tabs.append(b);});
 document.addEventListener('used-paint-color',e=>{const color=e.detail?.toLowerCase();if(!/^#[0-9a-f]{6}$/.test(color)||colors[0]===color)return;colors=[color,...colors.filter(c=>c!==color)].slice(0,64);try{localStorage.setItem(key,JSON.stringify(colors));}catch{}render();});
 const panel=swatches.closest('#colorPalettePanel');new ResizeObserver(([entry])=>{
  const {width,height}=entry.contentRect;if(!width||!height)return;
  const resized=panel.dataset.dockHeight||panel.style.height;
  panel.style.setProperty('--swatch-h',Math.round(Math.max(9,Math.min(26,width*.13,resized?(height-68)/3:26)))+'px');
  const compact=width<125;[...tabs.children].forEach((b,i)=>{const label=i?'히스토리':'컬러 세트';b.title=label;b.setAttribute('aria-label',label);const text=i?(compact?'기록':'히스토리'):'세트';if(b.textContent!==text)b.textContent=text;});
 }).observe(panel);
 render();show(0);
}
