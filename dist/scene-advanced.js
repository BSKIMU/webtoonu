import {sceneTab} from './scene-panels.js?v=20261028-guide3';
import {setupLightSphere} from './light-sphere.js';
import {syncCloth} from './cloth-cel.js';
import {toneDefaults} from './scene-tone.js?v=20261030-movement1';
import {backgroundLocked} from './scene-background-lock.js?v=20261030-physics60';
import {setupSkyPicker} from './scene-sky-picker.js?v=20261031-tabs1';
import {LineSegments2} from './vendor/addons/lines/LineSegments2.js';
import {LineSegmentsGeometry} from './vendor/addons/lines/LineSegmentsGeometry.js';
import {LineMaterial} from './vendor/addons/lines/LineMaterial.js';
import {applyObjectGroups} from './scene-object-transform.js?v=20261030-physics60';
import {applyRenderProjection} from './scene-projection.js?v=20261027-studio4';
import * as T from 'three';
import {SkyPresets,skyPresets,hdriLook,hdriAzimuth,legacySkyIds} from './sky-presets.js?v=20261027-natural1';
import {extractLineArt} from './lineart.js?v=20261027-studio4';
import {lightingDefaults,lightingPresets,applyLighting,updateLightFrame,setShadowQuality} from './lighting-rig.js?v=20261030-movement1';
import {hotelLooks} from './hotel-lighting.js';
import {fixtureSettings,lampKey,isLightingControl,daylightProfile,modelDaylight,setBackgroundLighting,profileName} from './background-lighting.js';
const defaults={lampLevel:1,lampOff:[],indoorPower:true,indoorLamps:0,cafeLamps:1,cafeDaylight:1,hotelBake:1,hotelLamps:1,...lightingDefaults,...toneDefaults,skyPreset:null,cloudCoverage:.55,cloudSeed:0,skyHorizon:-32,skyRotation:0,hdriGround:true,hdriGroundOpacity:.2,hdriNatural:true,hdriBrightness:1,hdriLight:1,glassOpacity:.18,white:false,flat:false,lines:false,lineColor:'#303d38',edgeAngle:35,lineWidth:1.5,exposure:1,contrast:100,saturation:100,tint:'#ffffff',sky:'#dfe5db',sun:3,ambient:1.1,lightColor:'#ffffff',ground:'#9299a4',azimuth:35,altitude:55,shadows:true,near:.01,roll:0,zoomSpeed:1,panSpeed:1,hidden:[],objects:{}};
export class SceneAdvanced{
 constructor(editor){
  this.e=editor;this.skies=new SkyPresets(editor.renderer,(error,metrics)=>{if(!editor.isOpen)return;const status=document.getElementById('cloudStatus');if(status){status.textContent=error?'하늘 준비 실패: '+error.message:(editor.state?.look?.skyPreset?.startsWith('hdri-')?'HDRI · 고정 하늘 · 준비 완료':editor.state?.look?.skyPreset==='anime-sky'?'Anime Sky · 360° 고정 하늘':'360° 스카이돔 · 준비 완료');status.dataset.metrics=JSON.stringify(metrics||{});}if(!error){this.applySky(this.settings());editor.queueLive();}});this.meshes=[];this.lines=[];this.bases=new Map();this.selected=-1;this.inputs=[];
  const controls=document.querySelector('.scene-controls');
  const group=name=>{const panel=document.createElement('div');panel.className='scene-property-group advanced-group';panel.hidden=true;controls.append(panel);sceneTab(name,panel);return panel;};
  const field=(panel,title,key,type,min,max,step)=>{
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
   label.append(document.createTextNode(title),out,input);panel.append(label);
   input.type=type;input.id='scene-'+key;input.setAttribute('aria-label',title);
   if(min!==undefined)Object.assign(input,{min,max,step});
   const prop=type==='checkbox'?'checked':'value';
   const sync=()=>{
    const value=this.settings()[key];
    input[prop]=value;
    if(type==='range')out.textContent=String(value);
   };
   input.addEventListener(key==='edgeAngle'?'change':'input',()=>{
    const look=this.settings();
    if(key==='indoorPower'){
     look.lampOff=[];
     const level=lampKey(editor);
     if(input.checked&&!look[level])look[level]=modelDaylight(editor.lightProfile)[level]||1;
    }
    if(key==='environmentPower'&&input.checked&&!look.environmentLevel)look.environmentLevel=1;
    look[key]=type==='range'?Number(input.value):input[prop];
    if(key==='azimuth'||key==='altitude')look.manualSun=true;
    if(key==='hdriNatural')look.manualSun=false;
    if(key==='skyRotation'){
     const day=look.skyPreset==='hdri-day'&&daylightProfile(editor.lightProfile);
     if(look.skyPreset?.startsWith('hdri-')&&day?.shadows!==false)look.azimuth=hdriAzimuth(look.skyPreset,look.skyRotation);
    }
    if(/^(sun|ambient|lightColor|ambientColor|ground|fill|rim)/.test(key)){
     look.hdriNatural=false;
     document.getElementById('scene-hdriNatural').checked=false;
    }
    if(key.endsWith('FollowCamera')||key.endsWith('Power'))this.sync();else sync();
    if(key in toneDefaults||['exposure','contrast','saturation'].includes(key))return this.applyTone();
    if(['night','environmentPower','environmentLevel','indoorPower','indoorLamps','cafeLamps','hotelLamps'].includes(key)&&editor.previewLoop.shading.mode==='solid'){
     editor.previewLoop.shading.mode='sky';editor.previewLoop.shading.sync();
    }
    if(isLightingControl(key))this.applySky(look);else this.apply();
    editor.queueLive();
   });
   this.inputs.push(sync);
   return input;
  };
  const style=group('스타일');field(style,'재질을 흰색으로', 'white','checkbox');field(style,'조명 음영 없이 평면색','flat','checkbox');field(style,'모서리선 표시','lines','checkbox');field(style,'선 색상','lineColor','color');field(style,'선 추출 각도 °','edgeAngle','range',1,180,1);field(style,'선 굵기 · px','lineWidth','range',.5,8,.5);this.note(style,'기하 모서리선을 추출합니다. 각도가 낮을수록 더 많은 선을 표시합니다.');
  const tone=group('톤·광원');
  const ink=document.createElement('fieldset');
  ink.innerHTML='<legend>셀 셰이딩 · 인물 선화</legend>';
  tone.append(ink);
  field(ink,'외곽선 굵기 (px)','celWidth','range',0,4,.25);
  field(ink,'외곽선 색','celInk','color');
  const toggle=document.createElement('button');
  toggle.textContent='셀 셰이딩 켜기 / 끄기';
  toggle.onclick=()=>document.getElementById('clothCelToggle').click();
  ink.append(toggle);
  const soft=document.createElement('fieldset');soft.innerHTML='<legend>SSS · 부드러운 빛</legend>';tone.append(soft);
  field(soft,'SSS 효과 · 빛 번짐','sss','checkbox');field(soft,'번짐 세기','sssStrength','range',0,1.5,.05);field(soft,'번짐 범위','sssRadius','range',.25,3,.05);field(soft,'밝은 부분 기준','sssThreshold','range',.2,.98,.02);
  field(soft,'산란 색상','sssColor','color');field(soft,'산란 색 강도 · 붉은기','sssColorStrength','range',0,1,.05);
  this.note(soft,'밝은 면에서 번지는 빛에 산란색을 더합니다. 기본은 따뜻한 붉은색이며 색 강도 0은 원래 빛 색입니다. 블룸을 이용한 SSS풍 표현으로, 피부 내부 산란의 물리 시뮬레이션은 아닙니다.');
  const softPreset=document.createElement('button');softPreset.textContent='은은한 빛 적용';softPreset.onclick=()=>{Object.assign(this.settings(),{sss:true,sssStrength:.3,sssRadius:1.2,sssThreshold:.7,sssColor:toneDefaults.sssColor,sssColorStrength:toneDefaults.sssColorStrength,gamma:1.06});this.sync();this.applyTone();};soft.append(softPreset);
  const grade=document.createElement('fieldset');grade.innerHTML='<legend>후보정</legend>';tone.append(grade);
  field(grade,'노출','exposure','range',.2,3,.05);field(grade,'채도 %','saturation','range',0,200,1);field(grade,'대비 %','contrast','range',0,200,1);field(grade,'감마','gamma','range',.3,3,.01);
  this.note(grade,'감마 1이 원본입니다. 높이면 중간톤과 어두운 부분이 밝아집니다. 컷과 PNG에도 같은 값이 반영됩니다.');
  const resetTone=document.createElement('button');resetTone.textContent='톤 · 후보정 초기화';resetTone.onclick=()=>{Object.assign(this.settings(),toneDefaults,{exposure:1,contrast:100,saturation:100});this.sync();this.applyTone();};tone.append(resetTone);
  field(tone,'전체 재질 색조','tint','color');field(tone,'배경색','sky','color');
  const light=document.createElement('div');tone.prepend(light);light.id='sceneLightingPanel';const background=document.getElementById('scenePreset').closest('.scene-property-group'),atmosphere=document.createElement('fieldset');atmosphere.id='sceneAtmosphere';atmosphere.innerHTML='<legend>하늘 · 배경 분위기</legend>';light.append(atmosphere);const skyLabel=document.createElement('label');skyLabel.textContent='하늘 · 분위기';const skySelect=document.createElement('select');skySelect.id='skyPreset';skySelect.setAttribute('aria-label','하늘 분위기 프리셋');skySelect.add(new Option('단색 배경',''));for(const p of skyPresets)skySelect.add(new Option(p[1],p[0]));skyLabel.append(skySelect);atmosphere.append(skyLabel);skySelect.onchange=()=>{const p=skyPresets.find(p=>p[0]===skySelect.value),s=this.settings();s.manualSun=false;s.skyPreset=skySelect.value||null;if(p)Object.assign(s,{sky:p[3],lightColor:p[4],sun:p[6],ambient:p[7],altitude:p[8]});if(s.skyPreset?.startsWith('hdri-'))Object.assign(s,{hdriNatural:true},hdriLook(s.skyPreset));if(editor.street)s.night=s.skyPreset==='hdri-night'?100:s.skyPreset==='hdri-sunset'?55:0;if(s.skyPreset==='hdri-day')Object.assign(s,modelDaylight(editor.lightProfile));if(p&&editor.previewLoop){editor.previewLoop.shading.mode='sky';editor.previewLoop.shading.sync();try{localStorage.setItem('scroll-viewport-shading','sky');}catch{}}this.sync();this.apply();editor.queueLive();};this.inputs.push(()=>skySelect.value=this.settings().skyPreset||'');this.skyPicker=setupSkyPicker(editor,skySelect,skyPresets);this.inputs.push(()=>this.skyPicker.sync());
  const cloudOptions=document.createElement('div');cloudOptions.className='cloud-options';
  const cloudStatus=document.createElement('output');cloudStatus.id='cloudStatus';cloudStatus.textContent='360° 고정 스카이돔';
  const coverageLabel=document.createElement('label');coverageLabel.textContent='구름 양';const coverage=document.createElement('input');coverage.type='range';coverage.min='.1';coverage.max='.95';coverage.step='.05';coverage.setAttribute('aria-label','구름 양');coverageLabel.append(coverage);
  coverage.onchange=()=>{this.settings().cloudCoverage=+coverage.value;cloudStatus.textContent='하늘 준비 중…';this.apply();editor.queueLive();};
  const variation=document.createElement('button');variation.textContent='다른 구름 모양';variation.onclick=()=>{this.settings().cloudSeed=(this.settings().cloudSeed||0)+.173;cloudStatus.textContent='하늘 준비 중…';this.apply();editor.queueLive();};
  cloudOptions.append(coverageLabel,variation);skyLabel.after(cloudOptions,cloudStatus);
  this.inputs.push(()=>{const id=this.settings().skyPreset,cloud=id?.startsWith('cloud-');cloudOptions.hidden=!cloud;cloudStatus.hidden=!cloud&&id!=='anime-sky'&&!id?.startsWith('hdri-');cloudStatus.textContent=id?.startsWith('hdri-')?'HDRI · 360° 고정 하늘':id==='anime-sky'?'Anime Sky · Toon Skydome · 고정 하늘':'360° 고정 스카이돔';coverage.value=this.settings().cloudCoverage;});
  const paintedOptions=document.createElement('div');paintedOptions.className='cloud-options';atmosphere.append(paintedOptions);field(paintedOptions,'지평선 높이 °','skyHorizon','range',-60,10,1);field(paintedOptions,'하늘 회전 °','skyRotation','range',-180,180,1);this.note(paintedOptions,'지평선을 낮추면 구름이 배경 아래까지 이어집니다.');this.inputs.push(()=>paintedOptions.hidden=this.settings().skyPreset!=='anime-sky');cloudStatus.after(paintedOptions);
  const hdriOptions=document.createElement('div');hdriOptions.className='cloud-options';atmosphere.append(hdriOptions);
  const rotation=field(hdriOptions,'HDRI 방향 °','skyRotation','range',-180,180,1);rotation.id='scene-hdriRotation';
  field(hdriOptions,'하늘 밝기','hdriBrightness','range',.005,2,.005);field(hdriOptions,'HDRI 반사광','hdriLight','range',0,2,.01);field(hdriOptions,'HDRI 자연광 자동','hdriNatural','checkbox');field(hdriOptions,'바닥을 수평선까지','hdriGround','checkbox');field(hdriOptions,'바닥 불투명도','hdriGroundOpacity','range',0,1,.05);
  this.note(hdriOptions,'자연광 자동은 HDRI의 밝기·색·방향과 벽·창문의 차폐를 반영합니다. 바닥 불투명도를 낮추면 HDRI 아래쪽 색이 비칩니다. 그리드는 멀어질수록 흐려집니다. 공중 장면은 바닥을 끄세요.');this.inputs.push(()=>hdriOptions.hidden=!this.settings().skyPreset?.startsWith('hdri-'));paintedOptions.after(hdriOptions);

  const cloudShortcut=document.createElement('button');cloudShortcut.textContent='☁ 구름 하늘';cloudShortcut.id='cloudSky';cloudShortcut.onclick=()=>{skySelect.value='hdri-day';skySelect.onchange();editor.previewLoop.shading.mode='sky';editor.previewLoop.shading.sync();};document.getElementById('scenePreset').parentElement.after(cloudShortcut);
field(atmosphere,'유리 불투명도','glassOpacity','range',0,1,.01);const presets=document.createElement('div');presets.className='lighting-presets';for(const [name,values]of lightingPresets){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{Object.assign(this.settings(),values);this.sync();this.apply();editor.queueLive();};(name==='창가 자연광'?atmosphere:presets).append(b);}light.append(presets);field(light,'광원 세기','sun','range',0,8,.1);field(light,'주변광 세기','ambient','range',0,5,.1);field(light,'광원 색','lightColor','color');field(light,'반사광 색','ground','color');field(light,'태양 방향 °','azimuth','range',-180,180,1);field(light,'태양 고도 °','altitude','range',-90,90,1);field(light,'투영 그림자','shadows','checkbox');field(light,'주변광 색','ambientColor','color');field(light,'보조광 세기','fill','range',0,3,.05);field(light,'보조광 색','fillColor','color');field(light,'윤곽광 세기','rim','range',0,3,.05);field(light,'윤곽광 색','rimColor','color');field(light,'그림자 부드러움','shadowSoftness','range',.5,5,.5);field(light,'그림자 범위 · m','shadowFocus','range',4,40,1);this.note(light,'주광으로 명암을 잡고, 주변광·보조광으로 암부 색을 조절합니다. 그림자 범위가 작을수록 현재 구도의 접촉 그림자가 선명해집니다.');
  for(const [name,back]of [['순광',false],['역광',true]]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{const d=editor.camera.position.clone().sub(editor.controls.target);this.settings().manualSun=true;this.settings().azimuth=T.MathUtils.radToDeg(Math.atan2(d.x,d.z))+(back?180:0);this.settings().azimuth=((this.settings().azimuth+540)%360)-180;this.sync();this.apply();editor.queueLive();};light.append(b);}

  const lightingSection=(title,ids)=>{const section=document.createElement('fieldset');section.innerHTML='<legend>'+title+'</legend>';for(const id of ids){const input=document.getElementById('scene-'+id);if(input)section.append(input.closest('label'));}light.append(section);return section;};
  lightingSection('주광 · 태양',['sun','lightColor','azimuth','altitude']);
  const fillSection=lightingSection('보조광',['fill','fillColor']);field(fillSection,'카메라 방향을 따라가기','fillFollowCamera','checkbox');field(fillSection,'보조광 방향 °','fillAzimuth','range',-180,180,1);field(fillSection,'보조광 고도 °','fillAltitude','range',-85,85,1);
  const rimSection=lightingSection('윤곽광',['rim','rimColor']);field(rimSection,'카메라 반대편을 따라가기','rimFollowCamera','checkbox');field(rimSection,'윤곽광 방향 °','rimAzimuth','range',-180,180,1);field(rimSection,'윤곽광 고도 °','rimAltitude','range',-85,85,1);
  for(const key of ['fill','rim']){this.inputs.push(()=>{for(const part of ['Azimuth','Altitude'])document.getElementById('scene-'+key+part).disabled=this.settings()[key+'FollowCamera'];});}
  const environmentLight=lightingSection('주변광',['ambient','ambientColor','ground']);
  const night=field(environmentLight,'낮 → 밤 (%)','night','range',0,100,1);
  environmentLight.querySelector('legend').after(night.closest('label'));
  light.prepend(environmentLight);
  lightingSection('그림자',['shadows','shadowSoftness','shadowFocus']);
  const hotel=document.createElement('fieldset');
  hotel.innerHTML='<legend>호텔 608 · Cycles 조명</legend>';
  const options=document.createElement('div');options.className='lighting-presets';hotel.append(options);
  for(const [name,values] of hotelLooks){
   const button=document.createElement('button');button.textContent=name;
   button.onclick=()=>{Object.assign(this.settings(),values,{flat:false});this.sync();this.apply();editor.queueLive();};
   options.append(button);
  }
  field(hotel,'베이크 조명','hotelBake','range',0,2,.05);
  this.note(hotel,'벽과 바닥의 빛은 원래 가구 배치에 맞춰 계산했습니다. 가구를 옮긴 컷에서는 베이크 조명을 낮춰 보세요.');
  light.prepend(hotel);
  const profile=document.createElement('fieldset'),heading=document.createElement('legend'),restore=document.createElement('button');
  restore.textContent='배경 기본 조명 복원';restore.id='restoreBackgroundLighting';
  restore.onclick=()=>{setBackgroundLighting(editor.state,editor.lightProfile,defaults,true);this.sync();this.apply();editor.queueLive();};
  const lamps=document.createElement('div');
  field(lamps,'창가·반사광','cafeDaylight','range',0,2,.05);
  const daylight=document.createElement('div'),indoor=document.createElement('div');
  field(daylight,'환경광 켜기','environmentPower','checkbox');
  field(daylight,'환경광 밝기','environmentLevel','range',0,2,.05);
  field(indoor,'실내 조명 켜기','indoorPower','checkbox');
  const levels=['indoorLamps','hotelLamps','cafeLamps'].map(key=>field(indoor,'실내등 밝기',key,'range',0,2,.05));
  this.inputs.push(()=>{
   indoor.hidden=!editor.updateIndoor&&!editor.updateCafe&&!editor.updateHotel;
   for(const input of levels)input.parentElement.hidden=input.id!=='scene-'+lampKey(editor);
  });
  profile.append(heading,daylight,indoor,lamps,restore);light.prepend(profile);
  this.inputs.push(()=>{heading.textContent=profileName(editor.lightProfile)+' · 기본 조명';lamps.hidden=!editor.updateCafe;});
  const views=document.createElement('fieldset');
  views.innerHTML='<legend>호텔 608 · 시점</legend>';
  const buttons=document.createElement('div');buttons.className='lighting-presets';views.append(buttons);
  for(const [name,from,to] of [
   ['객실',[-2.64,1.47,13.52],[-6.27,1,12.1]],
   ['침대',[-3.30,1.45,13],[-6.72,1,11.73]],
   ['욕실',[-2.18,1.45,11.73],[-2.43,.95,9.48]],
   ['복도',[0,1.55,14.9],[0,1.42,2]]
  ]){
   const button=document.createElement('button');button.textContent=name;
   button.onclick=()=>{
    const root=editor.environment.children.find(o=>o.userData.scrollImportRoot);
    if(!root||!editor.updateHotel)return;
    editor.camera.position.copy(root.localToWorld(new T.Vector3(...from)));
    editor.controls.target.copy(root.localToWorld(new T.Vector3(...to)));
    editor.controls.update();editor.storeCamera();editor.invalidate();
   };
   buttons.append(button);
  }
  background.append(views);
  const street=document.createElement('fieldset');
  street.innerHTML='<legend>서담역 R15</legend><div class="lighting-presets"></div>';
  const phase=street.lastElementChild;
  phase.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';
  function syncStreetTime(){
   for(const b of phase.children){
    const selected=b.value===night.value;
    b.setAttribute('aria-pressed',String(selected));
    b.classList.toggle('active',selected);
    b.style.fontWeight=selected?'bold':'';
   }
  }
  night.addEventListener('input',syncStreetTime);
  for(const [text,value] of [['낮',0],['노을',55],['밤',100]]){
   const button=document.createElement('button');button.textContent=text;button.type='button';
   button.onclick=()=>{
    const look=this.settings();
    if(value===55){
     skySelect.value='hdri-sunset';skySelect.onchange();
    }else if(look.skyPreset!=='hdri-day'||look.flat||look.white){
     Object.assign(look,modelDaylight(editor.lightProfile),{flat:false,white:false});
     this.sync();this.apply();
    }
    editor.previewLoop.shading.mode='sky';editor.previewLoop.shading.sync();
    night.value=value;night.dispatchEvent(new Event('input',{bubbles:true}));
   };
   button.value=value;phase.append(button);
  }
  const viewpoint=document.createElement('select');viewpoint.setAttribute('aria-label','서담역 시점');
  for(const [id,name] of [['','시점 이동…'],['10','역 출입구'],['03','횡단보도'],['08','교차로'],['06','빵집과 서점'],['07','육교 입구'],['05','육교 위'],['93','소점안경'],['97','다경'],['125','방향 표지'],['57','사거리 부감']])viewpoint.add(new Option(name,id));
  viewpoint.onchange=()=>{if(viewpoint.value)editor.street?.frame(editor,viewpoint.value);viewpoint.value='';};
  street.append(viewpoint);document.getElementById('scenePreset').parentElement.after(street);
  this.inputs.push(()=>{street.hidden=!editor.street;street.style.display=editor.street?'':'none';if(editor.street)syncStreetTime();});
  this.inputs.push(()=>{
   hotel.hidden=views.hidden=!editor.updateHotel;
   hotel.style.display=views.style.display=editor.updateHotel?'':'none';
  });
  const resetLight=document.createElement('button');resetLight.textContent='광원 초기화';resetLight.onclick=()=>{Object.assign(this.settings(),lightingDefaults,{sun:3,ambient:1.1,lightColor:'#ffffff',ground:'#9299a4',azimuth:35,altitude:55,shadows:true,hdriNatural:false});this.sync();this.apply();editor.queueLive();};light.append(resetLight);
  // One primary control remains visible for each family.
  function fold(host,children,title='세부 조절'){
   const d=document.createElement('details'),summary=document.createElement('summary');
   d.className='light-details';summary.textContent=title;d.append(summary,...children);host.append(d);return d;
  }
  for(const section of light.querySelectorAll(':scope > fieldset')){
   if(section===atmosphere)continue;
   const controls=[...section.querySelectorAll(':scope > label')];
   if(controls.length>1)fold(section,controls.slice(section===environmentLight?2:1));
  }
  for(const section of [soft,ink,grade]){
   const legend=section.querySelector('legend');
   fold(section,[...section.children].filter(el=>el!==legend));
  }
  fold(atmosphere,[hdriOptions,paintedOptions,cloudOptions,...atmosphere.querySelectorAll(':scope > label:not(:first-of-type)')],'하늘 세부 조절');
  fold(light,[presets,...light.querySelectorAll(':scope > button,:scope > p')],'조명 프리셋 · 초기화');
  light.prepend(atmosphere);
  this.lightSphere=setupLightSphere(editor,this);this.inputs.push(()=>this.lightSphere.sync());

  const camera=document.getElementById('fov').closest('.scene-property-group');field(camera,'카메라 기울기 °','roll','range',-90,90,.5);const level=document.createElement('button');level.textContent='수평으로 복원';level.onclick=()=>{this.settings().roll=0;this.sync();this.apply();editor.queueLive();};camera.append(level);field(camera,'앞 자르기 · 장면 단위','near','range',.01,20,.01);field(camera,'확대·축소 속도','zoomSpeed','range',.1,4,.1);field(camera,'화면 이동 속도','panSpeed','range',.1,4,.1);
  const layers=group('레이어');this.objectList=document.createElement('select');this.objectList.id='sceneObject';this.objectList.setAttribute('aria-label','배경 물체');layers.append(this.objectList);this.objectList.onchange=()=>{this.selected=+this.objectList.value;this.objectFields();editor.gizmo.selectObject(this.meshes[this.selected],null,{individual:true});};const hide=document.createElement('button');hide.textContent='선택 물체 숨김 / 표시';hide.onclick=()=>{if(this.selected<0)return;const a=this.settings().hidden,i=a.indexOf(this.selected);i<0?a.push(this.selected):a.splice(i,1);this.apply();this.list();editor.queueLive();};layers.append(hide);const show=document.createElement('button');show.textContent='모두 표시';show.onclick=()=>{this.settings().hidden=[];this.apply();this.list();editor.queueLive();};layers.append(show);
  this.objectInputs=[];for(const [title,key,initial] of [['위치','position',0],['회전 °','rotation',0],['배율','scale',1]]){const row=document.createElement('div');row.className='object-triple';const text=document.createElement('b');text.textContent=title;row.append(text);for(let axis=0;axis<3;axis++){const input=document.createElement('input');input.type='number';input.step=key==='rotation'?'1':'.05';input.setAttribute('aria-label',title+' '+'XYZ'[axis]);input.value=initial;input.onchange=()=>{if(this.selected<0||backgroundLocked(editor,this.meshes[this.selected]))return;const s=this.settings();s.objects[this.selected]||={position:[0,0,0],rotation:[0,0,0],scale:[1,1,1]};s.objects[this.selected][key][axis]=key==='scale'?Math.max(.01,Math.min(100,+input.value||1)):(+input.value||0);this.apply();editor.queueLive();};row.append(input);this.objectInputs.push({input,key,axis,initial});}layers.append(row);}const reset=document.createElement('button');reset.textContent='선택 물체 변형 초기화';reset.onclick=()=>{if(backgroundLocked(editor,this.meshes[this.selected]))return;delete this.settings().objects[this.selected];this.objectFields();this.apply();editor.queueLive();};layers.append(reset);this.note(layers,'불러온 메시 단위로 표시·편집합니다. 변형 수치는 원본 기준이며 현재 컷에 저장됩니다.');
  const render=document.createElement('fieldset');render.innerHTML='<legend>렌더 · 내보내기</legend>';tone.append(render);const lineBox=document.createElement('fieldset');lineBox.className='lineart-controls';lineBox.innerHTML='<legend>3D → 2D 선화 추출</legend><label class=check><input id=lineartPeople type=checkbox>인물 포함</label><label>선 강도<input id=lineartStrength type=range min=0 max=100 value=60></label><label>선 두께<input id=lineartThickness type=range min=1 max=4 value=1></label><label>끊김 보정<input id=lineartGap type=range min=0 max=2 value=1></label><label class=check><input id=lineartTones type=checkbox>툰 그림자 · 톤 함께 추출</label><label>톤 단계<select id=lineartToneLevels><option value=2>2단계</option><option value=3 selected>3단계</option><option value=4>4단계</option><option value=5>5단계</option></select></label><label>그림자 농도<input id=lineartToneBias type=range min=-30 max=40 value=5></label><button id=lineartLayer>선화 레이어로 추가</button><button id=lineartPng>투명 PNG 저장</button><small>현재 구도 · 배경만 기본 · 원본 3D 보존</small>';background.append(lineBox);
  for(const key of ['lineartStrength','lineartThickness','lineartGap']){
   const input=document.getElementById(key),value=document.createElement('output');
   input.before(value);
   const display=()=>{value.textContent=' '+(key==='lineartGap'?['끔','약하게','강하게'][input.value]:input.value+(key==='lineartStrength'?'%':''));};
   this.inputs.push(()=>{input.value=editor.state?.look?.[key]??input.defaultValue;display();});
   input.oninput=()=>{
    this.settings()[key]=+input.value;display();
    editor.invalidate();editor.queueLive();
   };
  }
  const extract=download=>{const result=extractLineArt(editor,{width:+document.getElementById('sceneRenderWidth').value||1600,people:document.getElementById('lineartPeople').checked,strength:+document.getElementById('lineartStrength').value,thickness:+document.getElementById('lineartThickness').value,gap:+document.getElementById('lineartGap').value,tones:document.getElementById('lineartTones').checked,toneLevels:+document.getElementById('lineartToneLevels').value,toneBias:+document.getElementById('lineartToneBias').value});if(download){const a=document.createElement('a');const bytes=Uint8Array.from(atob(result.canvas.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));a.href=url;a.download='3D-lineart.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}else document.dispatchEvent(new CustomEvent('scene-lineart',{detail:{cutId:editor.cut.id,runs:result.runs,height:result.height,toneLayers:result.toneLayers}}));result.canvas.width=1;};for(const [id,download]of [['lineartLayer',false],['lineartPng',true]])lineBox.querySelector('#'+id).onclick=()=>{try{extract(download);}catch(error){document.getElementById('liveStatus').textContent=error.message;}};const mode=document.createElement('select');mode.id='sceneRenderMode';mode.setAttribute('aria-label','3D 렌더 종류');for(const [v,n]of [['all','통합 렌더'],['background','배경만'],['people','인물만 · 투명'],['lines','선만 · 투명'],['selected','선택 물체만 · 투명'],['excluded','선택 물체 제외']])mode.add(new Option(n,v));render.append(mode);const width=document.createElement('input');width.id='sceneRenderWidth';width.type='number';width.min=256;width.max=3000;width.value=1000;width.setAttribute('aria-label','렌더 가로 픽셀');render.append(width);const button=document.createElement('button');button.textContent='PNG 렌더 저장';button.onclick=()=>{button.disabled=true;try{this.export(mode.value,Math.min(3000,Math.max(256,+width.value||1000)));}catch(err){document.getElementById('liveStatus').textContent=err.message;}finally{button.disabled=false;}};render.append(button);this.note(render,'현재 컷 비율로 출력합니다. 선택 물체는 레이어 탭에서 고릅니다. 선만 출력하려면 스타일에서 모서리선을 켜세요.');fold(render,[...render.children].slice(1));
 }
 note(panel,text){const p=document.createElement('p');p.className='advanced-note';p.textContent=text;panel.append(p);}
 settings(){const s=this.e.state;if(!s)return structuredClone(defaults);s.look={...structuredClone(defaults),...s.look};const migrated=legacySkyIds[s.look.skyPreset];if(migrated){s.look.skyPreset=migrated;Object.assign(s.look,hdriLook(migrated));}return s.look;}
 sync(){this.inputs.forEach(f=>f());this.objectFields();}
 applyTone(){this.e.renderer.toneMappingExposure=this.settings().exposure;if(this.e.state.look.clothCel)syncCloth(this.e);this.e.queueLive();}
 filter(){return 'none';}
 cameraRoll(){if(!this.e.state)return;const roll=this.e.shot?.active?this.e.shot.data?.roll:this.e.state.look?.roll;this.e.camera.lookAt(this.e.controls.target);if(roll)this.e.camera.rotateZ(T.MathUtils.degToRad(roll));}
 reset(){
  if(this.e.street){this.e.street.dispose();this.e.street=null;this.e.scene.fog=null;}
  const materials=new Set();
  for(const [object,{flat,original}] of this.bases){
   object.material=original;
   if(Array.isArray(flat))flat.forEach(m=>materials.add(m));else materials.add(flat);
  }
  for(const material of materials)material.dispose();
  this.bases.clear();this.meshes=[];this.lines=[];this.selected=-1;
  this.objectList.replaceChildren();
 }
 environmentReady(){
  const {state}=this.e;
  if(this.e.updateCafe&&!state.lightAsset&&!state.look&&state.gridBeforeCafe===undefined){
   state.gridBeforeCafe=state.grid;
   state.grid=false;
   this.e.grid.visible=false;
  }
  this.e.renderer.toneMapping=(this.e.updateCafe||this.e.villa||this.e.street)?T.AgXToneMapping:T.ACESFilmicToneMapping;
  setBackgroundLighting(this.e.state,this.e.lightProfile,defaults);
  this.groundColor=null;let floorArea=0;this.e.environment.updateMatrixWorld(true);this.e.environment.traverse(o=>{if(!o.isMesh)return;const b=new T.Box3().setFromObject(o),size=b.getSize(new T.Vector3()),area=size.x*size.z;if(size.y<.3&&Math.abs(b.max.y-this.e.environment.position.y)<.12&&area>floorArea){floorArea=area;this.groundColor=[].concat(o.material)[0].color?.clone();}});
  this.meshes=[];this.e.environment.traverse(o=>{if(o.isMesh&&!o.userData.contiEdge)this.meshes.push(o);});
  // A set may have 15,000 fittings but only a few dozen distinct finishes.
  // Share the flat counterpart just as the original material is shared.
  const styles=new Map(),anisotropy=Math.min(4,this.e.renderer.capabilities.getMaxAnisotropy());
  for(const o of this.meshes){
   const original=o.material;
   if(!styles.has(original)){
    const materials=[].concat(original);
    const base=materials.map(m=>({color:m.color?.clone()||new T.Color('white'),map:m.map}));
    const flat=materials.map(m=>new T.MeshBasicMaterial({name:m.name,map:m.map,color:m.color,side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest}));
    styles.set(original,{original,base,flat:Array.isArray(original)?flat:flat[0]});
    for(const m of materials)if(m.map)m.map.anisotropy=anisotropy;
   }
   this.bases.set(o,{...styles.get(original),position:o.position.clone(),rotation:o.rotation.clone(),scale:o.scale.clone()});
   o.receiveShadow=true;
  }
  this.edgeAngle=null;this.selected=this.meshes.length?0:-1;this.list();this.sync();this.apply();
 }
 list(){
  const hidden=new Set(this.settings().hidden),options=document.createDocumentFragment();
  this.listLocked=this.e.state?.backgroundLocked!==false;
  this.meshes.forEach((o,i)=>{
   const option=new Option(`${hidden.has(i)?'◌':'●'} ${o.name||'물체 '+(i+1)}`,String(i));
   option.disabled=backgroundLocked(this.e,o);options.append(option);
  });
  this.objectList.replaceChildren(options);this.objectList.value=String(this.selected);this.objectFields();
 }
 objectFields(){
  this.syncPartPicker?.();
  const locked=this.e.state?.backgroundLocked!==false;
  if(this.listLocked!==locked){
   this.listLocked=locked;
   // The live options collection is invalidated by a disabled change.
   for(const option of Array.from(this.objectList.options))option.disabled=backgroundLocked(this.e,this.meshes[+option.value]);
  }
  const t=this.e.state?.look?.objects?.[this.selected],disabled=this.selected<0||backgroundLocked(this.e,this.meshes[this.selected]);
  for(const {input,key,axis,initial} of this.objectInputs){
   input.disabled=disabled;input.value=t?.[key]?.[axis]??initial;
  }
 }
 edges(){const s=this.settings();if(!s.lines)return;if(this.edgeAngle===s.edgeAngle)return;this.lines.forEach(l=>{l.removeFromParent();l.geometry.dispose();l.material.dispose();});this.lines=[];for(const o of this.meshes){if(o.isInstancedMesh)continue;const edges=new T.EdgesGeometry(o.geometry,s.edgeAngle),geometry=new LineSegmentsGeometry().setPositions(edges.attributes.position.array);edges.dispose();const line=new LineSegments2(geometry,new LineMaterial({color:s.lineColor,linewidth:s.lineWidth,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));line.userData.noCollision=true;line.userData.contiEdge=true;line.raycast=()=>{};o.add(line);this.lines.push(line);}this.edgeAngle=s.edgeAngle;}
 apply(){
  const e=this.e,s=this.settings();this.edges();const tint=new T.Color(s.tint);
  const styled=new Set(),white=new T.Color('white'),hidden=new Set(s.hidden);
  this.meshes.forEach((o,i)=>{
   const b=this.bases.get(o);o.material=s.flat?b.flat:b.original;
   const materials=[].concat(o.material);
   materials.forEach((m,j)=>{
    if(styled.has(m))return;
    styled.add(m);
    m.color.copy(s.white?white:b.base[j].color).multiply(tint);m.map=s.white?null:b.base[j].map;
    if(/glaz/i.test(m.name)||(e.street&&m.name==='glassShop')){m.transparent=true;m.opacity=s.glassOpacity;m.depthWrite=false;}
    m.shadowSide=T.DoubleSide;m.wireframe=!!e.state.wire;m.needsUpdate=true;
   });
   o.castShadow=materials.some(m=>!(m.transparent&&m.opacity<.5)&&!(m.transmission>.5));
   o.visible=!hidden.has(i);
   const t=s.objects[i];o.position.copy(b.position);o.rotation.copy(b.rotation);o.scale.copy(b.scale);
   if(t){
    o.position.add(new T.Vector3(...t.position));
    o.rotation.set(b.rotation.x+T.MathUtils.degToRad(t.rotation[0]),b.rotation.y+T.MathUtils.degToRad(t.rotation[1]),b.rotation.z+T.MathUtils.degToRad(t.rotation[2]));
    o.scale.multiply(new T.Vector3(...t.scale));
   }
  });
  applyObjectGroups(e);e.gizmo?.sync();this.lines.forEach(l=>{l.visible=s.lines;l.material.color.set(s.lineColor);l.material.linewidth=s.lineWidth;});
  this.applySky(s);
  e.renderer.domElement.style.filter=this.filter();e.camera.near=s.near;e.camera.updateProjectionMatrix();e.controls.zoomSpeed=s.zoomSpeed;e.controls.panSpeed=s.panSpeed;this.cameraRoll();
 }
 applySky(s=this.settings()){
  const e=this.e;e.lampFade=null;
  e.skyDome.setTexture(this.skies.get(s.skyPreset,s));e.skyDome.configure(e.street?{...s,hdriGround:false,night:s.skyPreset==='hdri-night'?0:s.night}:s,e.environment.position.y-(e.lightProfile==='local-seodam-villa'?3:0),this.groundColor);e.scene.environment=this.skies.hdri.target?.texture||null;e.scene.environmentIntensity=s.hdriLight;e.scene.environmentRotation.y=T.MathUtils.degToRad(s.skyRotation);e.scene.background=new T.Color(s.sky);e.renderer.setClearColor(s.sky,1);
  e.hdriLighting=this.skies.hdri.texture?.userData.hdriLighting;applyLighting(e,s);
  const fixtures=fixtureSettings(s);
  e.updateIndoor?.(fixtures);
  e.street?.apply(e,s);
  e.updateHotel?.(fixtures);
  e.updateCafe?.(fixtures);
  syncCloth(e);
 }
 lightFrame(){if(this.e.state)updateLightFrame(this.e,this.settings());}
 png(source){const c=document.createElement('canvas');c.width=source.width;c.height=source.height;const ctx=c.getContext('2d');ctx.filter=this.filter();ctx.drawImage(source,0,0);try{return c.toDataURL('image/png');}finally{c.width=1;}}
 export(mode,width){
  const e=this.e;if(this.skies.pending)throw Error('하늘을 준비하고 있습니다. 완료 후 내보내세요.');if((mode==='selected'||mode==='excluded')&&this.selected<0)throw Error('레이어 탭에서 물체를 선택하세요.');
  if(mode==='lines'&&!this.settings().lines)throw Error('스타일 탭에서 모서리선 표시를 켜세요.');
  e.flush();setShadowQuality(e);const savedCamera=e.camera.clone(),helper=e.shot?.helper,helperVisible=helper?.visible;if(helper)helper.visible=false;const height=Math.min(12000,Math.round(width*e.cut.height/(e.cut.width*e.cut.pageWidth/100))),ratio=e.renderer.getPixelRatio(),background=e.scene.background,dome=e.skyDome.visible,grid=e.grid.visible,gizmo=e.gizmo.helper.visible,env=e.environment.visible,fig=e.figures.visible,vis=this.meshes.map(o=>o.visible),writes=new Map();
  try{e.renderer.setPixelRatio(1);e.renderer.setSize(width,height);applyRenderProjection(e.camera,e.cut,e.cut.pageWidth,e.state);e.grid.visible=false;e.gizmo.helper.visible=false;e.environment.visible=true;e.figures.visible=!['background','selected','excluded','lines'].includes(mode);if(['selected','people','lines'].includes(mode)){e.skyDome.visible=false;e.scene.background=null;e.renderer.setClearColor(0,0);}if(mode==='people')e.environment.visible=false;
   this.meshes.forEach((o,i)=>{if(mode==='selected')o.visible=i===this.selected;if(mode==='excluded'&&i===this.selected)o.visible=false;if(mode==='lines')for(const m of [].concat(o.material)){writes.set(m,m.colorWrite);m.colorWrite=false;}});
   if(!e.state.shotCamera)this.cameraRoll();const markers=[];e.figures.traverse(o=>{if(o.userData.poseMarker){markers.push([o,o.visible]);o.visible=false;}});try{e.renderer.render(e.scene,e.camera);if(mode!=='lines')e.tone.paint();}finally{for(const [o,v]of markers)o.visible=v;}const a=document.createElement('a');const bytes=Uint8Array.from(atob(this.png(e.renderer.domElement).split(',')[1]),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));a.href=url;a.download=`scene-${mode}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }finally{e.camera.copy(savedCamera);if(helper)helper.visible=helperVisible;for(const [m,v]of writes)m.colorWrite=v;this.meshes.forEach((o,i)=>o.visible=vis[i]);e.skyDome.visible=dome;e.scene.background=background;e.renderer.setClearColor(this.settings().sky,1);e.grid.visible=grid;e.gizmo.helper.visible=gizmo;e.environment.visible=env;e.figures.visible=fig;e.renderer.setPixelRatio(ratio);e.resize();}
 }
}
