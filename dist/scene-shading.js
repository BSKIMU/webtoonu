import {modelDaylight} from './background-lighting.js';
import {pixelIcon} from './pixel-icons.js';
import {Color,MeshMatcapMaterial,DoubleSide} from 'three';
const gray=new Color('#45494f');
const icons={sky:'landscape',light:'tone',solid:'inline-scene'};
export class SceneShading{
 constructor(editor){
  this.e=editor;this.mode='sky';this.material=new MeshMatcapMaterial({color:'#c4c9ce',side:DoubleSide});
  try{const stored=localStorage.getItem('scroll-viewport-shading');if(icons[stored])this.mode=stored;}catch{}
  const group=document.createElement('div');group.className='scene-shading';group.setAttribute('role','group');group.setAttribute('aria-label','3D 화면 표시 모드');this.buttons=[];
  for(const [mode,name]of [['sky','하늘 + 조명'],['light','조명만'],['solid','모델링만']]){
   const button=document.createElement('button');button.title=name+' · 편집 화면';button.setAttribute('aria-label',name);button.innerHTML=pixelIcon(icons[mode]);button.dataset.shading=mode;
   button.onclick=()=>{editor.fly?.finish(true);this.mode=mode;const look=editor.state?.look;const restoreDay=look?.skyPreset==='hdri-day'&&look.hdriNatural&&modelDaylight(editor.lightProfile).shadows;if(mode==='sky'&&(!look?.skyPreset||restoreDay)){const sky=document.getElementById('skyPreset');sky.value='hdri-day';sky.onchange();}try{localStorage.setItem('scroll-viewport-shading',mode);}catch{}this.sync();editor.invalidate();};group.append(button);this.buttons.push(button);
  }
  document.querySelector('.viewport-actions').append(group);this.sync();
 }
 sync(){for(const b of this.buttons)b.setAttribute('aria-pressed',String(b.dataset.shading===this.mode));}
 paint({interactive=false}={}){
  const e=this.e,r=e.renderer,background=e.scene.background,dome=e.skyDome?.visible,shadow=r.shadowMap.autoUpdate,materials=[],hidden=[];
  r.domElement.style.filter=this.mode==='solid'?'none':e.advanced.filter();
  try{
   if(r.domElement.closest?.('.inline-cut-mode')){
    const grid=e.grid.visible;e.grid.visible=false;if(e.skyDome&&!e.state?.look?.skyPreset)e.skyDome.visible=false;
    try{r.domElement.style.filter=e.advanced.filter();r.render(e.scene,e.camera);e.tone.paint({interactive});}finally{e.grid.visible=grid;}
    return;
   }
   if(this.mode!=='sky'||!e.state?.look?.skyPreset)e.scene.background=gray;
   if(e.skyDome&&this.mode!=='sky')e.skyDome.visible=false;
   if(this.mode==='solid'){
    r.shadowMap.autoUpdate=false;r.domElement.style.filter='none';
    for(const root of [e.environment,e.figures])root.traverse(o=>{if(o.isMesh&&!o.userData.poseMarker){materials.push([o,o.material]);o.material=this.material;}if(o.userData.contiEdge){hidden.push([o,o.visible]);o.visible=false;}});
   }
   r.render(e.scene,e.camera);if(this.mode!=='solid')e.tone.paint({interactive});
  }finally{for(const [o,m]of materials)o.material=m;for(const [o,v]of hidden)o.visible=v;e.scene.background=background;if(e.skyDome)e.skyDome.visible=dome;r.shadowMap.autoUpdate=shadow;}
 }
}
