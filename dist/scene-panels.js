import {pixelIcon} from './pixel-icons.js';
import {setupSceneSplitter} from './scene-splitter.js?v=20261026-walk2';
const tabIcons={'인물':'person','소품':'inline-scene','배경':'landscape','움직임':'run','카메라':'camera','스타일':'draw','톤·광원':'sun','의상':'shirt','레이어':'layers'};
export function sceneTab(name,panel,onOpen){
 const tabs=document.querySelector('.scene-tabs'),button=document.createElement('button');
 button.title=name;button.setAttribute('aria-label',name);button.innerHTML=pixelIcon(tabIcons[name]);if(name==='소품')button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6l8-4 8 4-8 4zM2 6v10l8 5v-11M18 6v3M10 21l2-1"/><path fill="currentColor" stroke-width="1" d="M23 12a4 4 0 0 1-5 5l-4 5-2-2 5-5a4 4 0 0 1 5-5l-3 3 1 2z"/></svg>';
 if(name==='톤·광원')button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="9" r="4" fill="#ffda70"/><path d="M12 1v2m-8 6h2m12 0h2M6 3l2 2m8 0 2-2M2 20l6-6 4 4 4-3 6 5M2 22h20"/></svg>';
 button.append(name);
 button.onclick=()=>{
  for(const item of (tabs.detailPane||tabs.parentElement).querySelectorAll('.scene-property-group'))item.hidden=item!==panel;
  for(const tab of tabs.children)tab.classList.toggle('active',tab===button);
  document.getElementById('sceneDialog').classList.toggle('scene-navigation',name!=='인물');
  (tabs.detailPane||tabs.parentElement).scrollTop=0;
  onOpen?.();
 };
 tabs.append(button);return button;
}
export function scenePanels(editor){
 const gizmo=editor.gizmo.toolbar,more=document.createElement('details');more.className='gizmo-options';more.innerHTML='<summary>변형 · 축 · 스냅</summary>';for(const el of [...gizmo.children])if(el.id!=='transformReadout')more.append(el);gizmo.append(more);
 const $=id=>document.getElementById(id),controls=document.querySelector('.scene-controls'),tabs=document.createElement('nav');tabs.className='scene-tabs';tabs.setAttribute('aria-label','3D 속성');
 const groups=[['배경',[$('openBackgroundLibrary'),$('modelImport'),$('importState'),$('scenePreset').parentElement,$('backgroundInk')?.parentElement.parentElement,$('wireToggle').parentElement]],['인물',[$('addPerson').parentElement,$('personSelect').parentElement,$('pose').parentElement,...['personX','personZ','personY','personRotation','personScale'].map(id=>$(id).parentElement)]],['카메라',[$('fov').parentElement,$('fitModel').parentElement,$('gridToggle').parentElement,$('captureScene')]]];
 const importHelp=document.createElement('details');importHelp.className='scene-import-help';
 const helpSummary=document.createElement('summary');helpSummary.textContent='지원 파일 · 가져오기 안내';
 const importState=$('importState');importState.before(importHelp);importHelp.append(helpSummary,importState);
 groups[0][1]=groups[0][1].map(el=>el===importState?importHelp:el);
 controls.prepend(tabs);groups.forEach(([name,els],i)=>{const p=document.createElement('div');p.className='scene-property-group';p.dataset.group=String(i);p.hidden=i!==1;els.filter(Boolean).forEach(el=>p.append(el));controls.append(p);sceneTab(name,p).classList.toggle('active',i===1);});
 const views=document.createElement('div');views.className='scene-views';
 for(const [name,dir]of [['정면',[0,0,1]],['측면',[1,0,0]],['뒤',[0,0,-1]],['위',[0,1,.001]]]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{editor.gizmo.frame();const distance=editor.camera.position.distanceTo(editor.controls.target);editor.camera.position.copy(editor.controls.target).addScaledVector({x:dir[0],y:dir[1],z:dir[2]},distance);editor.controls.update();editor.storeCamera();};views.append(b);}
 const isolate=document.createElement('button');isolate.textContent='배경 잠시 숨김';isolate.title='포즈 편집용 · 컷에는 배경이 그대로 출력됩니다';isolate.onclick=()=>{editor.environment.visible=!editor.environment.visible;isolate.classList.toggle('active',!editor.environment.visible);editor.invalidate();};views.append(isolate);const scope=document.createElement('select');scope.id='backgroundSelection';scope.setAttribute('aria-label','배경 선택 범위');scope.title='배경을 클릭하면 선택 범위에 맞춰 조절 축을 표시합니다';scope.add(new Option('물체·그룹 선택','object'));scope.add(new Option('배경 전체 선택','background'));scope.add(new Option('메시 직접 선택','mesh'));scope.onchange=()=>{const t=editor.gizmo.objectTarget;if(t)editor.gizmo.selectObject(t.members?.[0]||t.object);};const presets=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='시점';presets.className='view-presets';presets.append(summary,views);
 views.addEventListener('click',event=>{if(event.target.closest('button'))presets.open=false;});
 const row=document.createElement('div');row.className='viewport-actions';row.append(presets,scope);$('sceneView').append(row);
 $('closeScene').textContent='−';$('closeScene').title='3D 창 최소화';$('closeScene').setAttribute('aria-label','3D 창 최소화');
 editor.splitter=setupSceneSplitter(controls);
}
