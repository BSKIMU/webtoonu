import {sceneTab} from './scene-panels.js?v=20261028-guide3';
import {loadOutfit} from './posefold.js';
import {addFigure} from './scene-figure-picker.js';
import {looks,matchLook} from './wardrobe-sets.js';

export function setupWardrobe(editor){
 const panel=document.createElement('div');
 panel.className='scene-property-group advanced-group wardrobe-panel';panel.hidden=true;
 panel.innerHTML=`<div class="closet-heading"><b>의상 라이브러리</b><span></span></div>
 <div class="closet-grid" role="group" aria-label="의상 세트"></div>
 <div class="closet-choices" role="group" aria-label="스타일 선택"></div>
 <div class="closet-colors"></div>
 <small role="status"></small>`;
 const grid=panel.querySelector('.closet-grid'),options=panel.querySelector('.closet-choices'),colors=panel.querySelector('.closet-colors'),status=panel.querySelector('small');
 const current=()=>editor.state?.people[editor.index];
 let busy=false;
 const cards=looks.map((look,index)=>{
  const card=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
  card.type='button';img.src=new URL('./assets/wardrobe/'+look.id+'.png',import.meta.url).href;
  img.alt='';label.textContent=look.title;card.append(img,label);grid.append(card);
  card.onclick=()=>choose(index,0);
  return card;
 });
 function sync(){
  const person=current(),male=['maleA','bodychan'].includes(person?.model),set=person?.outfit;
  const index=male?matchLook(set):-1;
  panel.querySelector('.closet-heading span').textContent=male?'인물 '+(editor.index+1)+(person.model==='bodychan'?' · 여성':' · Male A'):'여성 · Male A';
  status.textContent=male?'':'세트를 선택하면 새 Male A에 입힙니다.';
  cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(i===index)));
  options.replaceChildren();colors.replaceChildren();
  if(index<0)return;
  const look=looks[index];
  if(look.styles.length>1)look.styles.forEach(({label,outfit},i)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;
   const selected=look.id==='hood'?outfit.top===set.top:outfit.topColor===set.topColor;
   b.setAttribute('aria-pressed',String(selected));
   b.onclick=()=>choose(index,i);options.append(b);
  });
  for(const [key,label] of [['topColor','상의'],['bottomColor','하의'],['shoeColor','신발'],['shirtColor','셔츠'],['tieColor','넥타이']]){
   if(!set[key])continue;
   const row=document.createElement('label'),input=document.createElement('input');
   input.type='color';input.value=set[key];input.setAttribute('aria-label',label+' 색상');
   input.onchange=()=>{if(current()===person&&person.outfit===set)apply({...set,[key]:input.value});};
   row.append(input,label);colors.append(row);
  }
 }
 function choose(i,j){
  const set={...looks[i].styles[j].outfit},old=current()?.outfit;
  if(looks[i].id==='hood'&&matchLook(old)===i)for(const key of ['topColor','bottomColor','shoeColor'])if(old[key])set[key]=old[key];
  return apply(set);
 }
 async function apply(set){
  if(!editor.isOpen||editor.loading||busy)return;
  busy=true;
  const person=current(),state=editor.state;
  panel.ariaBusy='true';status.textContent='의상과 주름 데이터 불러오는 중…';
  try{
   await loadOutfit(set);
   if(editor.state!==state||current()!==person||!editor.isOpen||editor.loading)return;
   if(!['bodychan','maleA'].includes(person?.model)){
    await addFigure(editor,'maleA',set);
    if(current()?.outfit===set)editor.gizmo.frame();
   }
   else{
    editor.movement?.stop();person.outfit=set;editor.figuresBuild();
   }
   sync();
  }catch(error){sync();status.textContent='의상을 불러오지 못했습니다. 다시 선택해 주세요.';console.error(error);}
  finally{busy=false;panel.ariaBusy='false';}
 }
 document.querySelector('.scene-controls').append(panel);
 sceneTab('의상',panel,sync);
 return {sync};
}

