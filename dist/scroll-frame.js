import {elementPoint} from './canvas-coordinates.js?v=20261025-release1';

// A scroll cut occupies a centred row. Only its width and height are editable.
export function scrollFrame(api,paper,viewport){
 let edit=null,drag=null;
 function update(){
  const {wrap,width,height,bar}=edit;
  wrap.style.width=width+'%';wrap.style.height=height*api.getZoom()+'px';
  bar.querySelector('output').textContent=Math.round(edit.paperWidth*width/100)+' × '+height+' px';
 }
 function finish(commit=false){
  if(!edit)return;
  const {cut,width,height,wrap,bar,outline}=edit;
  edit=drag=null;
  bar.remove();outline.remove();
  wrap.style.width=cut.width+'%';wrap.style.height=cut.height*api.getZoom()+'px';
  if(!commit||!wrap.isConnected||api.getSelected()!==cut||width===cut.width&&height===cut.height)return;
  api.checkpoint('컷 크기 변경');
  Object.assign(cut,{width,height});api.render();api.save();
  if(cut.scene?.asset!=='empty'||cut.scene?.people?.length)api.refreshScene?.();
 }
 function start(cut,wrap){
  api.clearArtwork?.();api.pauseScene();api.select(cut.id);
  const bar=document.createElement('div'),outline=document.createElement('div');
  outline.className='scroll-frame-outline';
  bar.className='cut-size-bar';
  bar.innerHTML='<output></output><button>컷 나누기</button><button class="primary">적용</button><button>취소</button>';
  const [split,apply,cancel]=bar.querySelectorAll('button');
  split.onclick=()=>{
   finish(true);
   document.querySelector('#workflow [data-step="cuts"]')?.click();
   document.getElementById('splitCut').click();
  };
  apply.onclick=()=>finish(true);cancel.onclick=()=>finish();
  const p=api.getProject();
  edit={cut,width:cut.width,height:cut.height,paperWidth:p.width+(p.bleed||0),wrap,bar,outline};
  const side={n:'위',s:'아래',e:'오른쪽',w:'왼쪽',ne:'오른쪽 위',nw:'왼쪽 위',se:'오른쪽 아래',sw:'왼쪽 아래'};
  for(const dir of Object.keys(side)){
   const b=document.createElement('button');
   b.className='frame-resize-handle';b.dataset.handle=dir;
   b.setAttribute('aria-label',side[dir]+' 컷 크기 조절');
   b.style.left=(dir.includes('w')?0:dir.includes('e')?100:50)+'%';
   b.style.top=(dir.includes('n')?0:dir.includes('s')?100:50)+'%';
   b.style.cursor=dir+'-resize';
   b.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();e.stopPropagation();
    const [x,y]=elementPoint(paper,e);
    drag={dir,id:e.pointerId,x,y,width:edit.width,height:edit.height,paperHeight:paper.clientHeight};
    b.setPointerCapture(e.pointerId);
   };
   b.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const [x,y]=elementPoint(paper,e);
    const dx=(x-drag.x)*200*(dir.includes('w')?-1:1);
    const dy=(y*paper.clientHeight-drag.y*drag.paperHeight)/api.getZoom()*(dir.includes('n')?-1:1);
    if(/[we]/.test(dir))edit.width=Math.min(100,Math.max(40,Math.round((drag.width+dx)*10)/10));
    if(/[ns]/.test(dir))edit.height=Math.min(5000,Math.max(160,Math.round(drag.height+dy)));
    update();
   };
   b.onlostpointercapture=()=>{drag=null;};
   outline.append(b);
  }
  wrap.append(outline);document.body.append(bar);update();
  const v=viewport.getBoundingClientRect();
  bar.style.left=Math.max(0,v.left+(v.width-bar.offsetWidth)/2)+'px';
  bar.style.top=v.top+6+'px';
 }
 function doubleClick(e){
  if(edit){finish(true);return true;}
  if(e.target.closest('.scroll-split-guide')||!Number.isFinite(e.clientX))return false;
  for(const wrap of paper.querySelectorAll('.panel-wrap')){
   const [u,v]=elementPoint(wrap,e);
   const x=Math.min(u,1-u)*wrap.clientWidth,y=Math.min(v,1-v)*wrap.clientHeight;
   if(x < -10||y < -10||Math.min(x,y)>16)continue;
   const cut=api.getProject().cuts.find(c=>c.id===wrap.dataset.id);
   if(cut){start(cut,wrap);return true;}
  }
  return false;
 }
 document.addEventListener('pointerdown',e=>{
  if(edit&&!edit.bar.contains(e.target)&&!edit.outline.contains(e.target)&&!edit.wrap.contains(e.target))finish();
 },true);
 document.addEventListener('keydown',e=>{
  if(!edit||!['Enter','Escape'].includes(e.key)||e.target.closest('input,textarea,select'))return;
  e.preventDefault();e.stopImmediatePropagation();finish(e.key==='Enter');
 },true);
 if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{
  if(edit&&!edit.wrap.isConnected)finish();
 }).observe(paper,{childList:true});
 return {doubleClick,cancel:()=>finish()};
}
