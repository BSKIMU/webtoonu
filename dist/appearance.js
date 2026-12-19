import {setupTablet} from './tablet.js';
const palettes={
 '기본':['#d8e2e9','#88a6bb','#b3bac2'],
 '다크':['#36393f','#637fa1','#23262a'],
 '소다':['#cef4f6','#fa94c3','#e7f7fa'],
 '레몬':['#fff7b2','#90e2bd','#fffde9'],
 '민트':['#d4edce','#79dcb4','#e9f8ea']
};
export function setupAppearance(){
 const d=document.createElement('dialog');
 d.id='uiTheme';
 d.innerHTML='<form method="dialog"><h2>UI 색상 설정</h2><label>테마<select></select></label><label>패널<input type="color"></label><label>선택 강조<input type="color"></label><label>작업 배경<input type="color"></label><div class="two"><button value="cancel">취소</button><button value="save" class="primary">적용</button></div></form>';
 document.body.append(d);
 const menu=d.querySelector('select'),fields=[...d.querySelectorAll('input')],key='webtoonu.ui-colors';
 for(const name of [...Object.keys(palettes),'사용자 지정'])menu.add(new Option(name,name));
 let saved=palettes['기본'];
 try{
  const colors=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(colors)&&colors.length===3&&colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)))saved=colors;
 }catch{}
 function apply(colors){
  const body=document.body;
  body.classList.toggle('theme-on',String(colors)!==String(palettes['기본']));
  for(const [i,k] of ['panel','accent','desk'].entries()){
   const c=colors[i],rgb=c.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<.04045?v/12.92:((v+.055)/1.055)**2.4);
   const dark=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722<.18;
   body.style.setProperty('--ui-'+k,c);
   body.style.setProperty('--ui-'+k+'-text',dark?'#f6f8fa':'#101a24');
   if(i===0)body.classList.toggle('dark-ui',dark);
  }
 }
 function reset(){
  fields.forEach((el,i)=>el.value=saved[i]);
  menu.value=Object.keys(palettes).find(k=>String(palettes[k])===String(saved))||'사용자 지정';
  apply(saved);
 }
 menu.onchange=()=>{const colors=palettes[menu.value];if(colors){fields.forEach((el,i)=>el.value=colors[i]);apply(colors);}};
 fields.forEach(el=>el.oninput=()=>{menu.value='사용자 지정';apply(fields.map(x=>x.value));});
 setupTablet(d);
 d.onclose=()=>{
  if(d.returnValue==='save'){
   saved=fields.map(el=>el.value);
   try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
  }
  d.returnValue='';reset();
 };
 reset();
}
