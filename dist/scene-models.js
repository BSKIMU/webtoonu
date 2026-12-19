import {figureModels,hasFigureModel,setFigureModel,loadFigureModel} from './mannequin.js?v=20261031-joint-handles';

import {bodyKey} from './body-fit.js';

export function setupFigureModels(editor){
 const label=document.createElement('label'),select=document.createElement('select');
 label.textContent='모델';select.id='personModel';select.setAttribute('aria-label','인물 모델');
 for(const [key,name]of Object.entries(figureModels))if(bodyKey(key)===key)select.add(new Option(name,key));
 const legacy=new Option('기존 소체','legacy');select.add(legacy);
 select.title='모델을 바꾸면 키와 자세가 초기화됩니다.';
 label.append(select);document.getElementById('personSelect').parentElement.after(label);
 let pending;
 select.onchange=async()=>{
  editor.movement.stop();const person=editor.state?.people[editor.index];
  if(!person)return;const key=select.value;select.disabled=true;
  const request=pending={person,key};
  try{request.ready=loadFigureModel(key);await request.ready;if(request!==pending||!editor.isOpen||!editor.state.people.includes(person)||!setFigureModel(person,key))return;editor.updatePeople();if(!request.waiting)editor.flush();}
  catch(error){select.value=person.model;document.getElementById('liveStatus').textContent=error.message;}
  finally{if(request===pending){pending=null;select.disabled=false;}}
 };
 return {readyFor(person){if(!pending||pending.person!==person)return null;pending.waiting=true;return pending.ready;},sync(){for(const [key,name]of Object.entries(figureModels))if(bodyKey(key)===key&&![...select.options].some(o=>o.value===key))select.add(new Option(name,key));const p=editor.state?.people[editor.index];select.disabled=!p||pending?.person===p;legacy.hidden=!p||hasFigureModel(p);legacy.disabled=true;select.value=p&&pending?.person===p?pending.key:hasFigureModel(p)?bodyKey(p.model):'legacy';}};
}
