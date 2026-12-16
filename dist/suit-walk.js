import * as T from 'three';
import {defaultPerson,loadMannequin,mannequin} from './mannequin.js?v=20261031-joint-handles';
import {loadOutfit,updateOutfit} from './posefold.js';
import {loadFleece,fleece,raisedFleece,fit} from './fleece.js';
import {applyHandPose} from './hand-pose.js?v=20261029-hands2';
import {loadPoseLab,PoseLabMotion} from './pose-lab-motion.js?v=20261030-physics60';

const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10),models=[];
const canvas=document.querySelector('#walk canvas'),play=document.querySelector('#play');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
renderer.setClearColor(0xc5cbc9);
const key=new T.DirectionalLight(0xfff8f1,2.15),rim=new T.DirectionalLight(0xeaf5ff,2.3);
key.position.set(-3,4,3);rim.position.set(2,2,-3);
scene.add(key,rim,new T.HemisphereLight(0xf6fbff,0xc3c5ce,1.37));
let current,raf,previous,phase=0,angle=.38,playing=true,span=1.04;
const compare=document.querySelector('#compare'),turn=document.querySelector('#turn');
let singleAngle=angle,tilt=0;
const pitch=document.querySelector('#pitch'),cloth=document.querySelector('#cloth');
pitch.oninput=()=>{tilt=T.MathUtils.degToRad(Number(pitch.value));render()};
function showBody(){
 if(!current)return;
 const visible=cloth.getAttribute('aria-pressed')!=='true';
 for(const part of current.avatar)part.visible=visible;
}
cloth.onclick=()=>{
 cloth.setAttribute('aria-pressed',String(cloth.getAttribute('aria-pressed')!=='true'));
 showBody();render();
};
function setAngle(a){
 angle=a;
 turn.value=Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI;
}
compare.onclick=()=>{
 const enabled=compare.getAttribute('aria-pressed')!=='true';
 if(enabled)singleAngle=angle;
 compare.setAttribute('aria-pressed',String(enabled));
 setAngle(enabled?0:singleAngle);
 render();
};
function render(){
 if(!current||!canvas.clientWidth)return;
 const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(2,devicePixelRatio);
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale))renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
 const triple=compare.getAttribute('aria-pressed')==='true';
 const views=triple?(current.lift?[0,-Math.PI/2,Math.PI]:[Math.PI/4,0,-Math.PI/2]):[0];
 const W=canvas.width,H=canvas.height,aspect=W/H/views.length;
 const reach=current.lift?.42+.66*T.MathUtils.smoothstep(+liftControl.value,8,80):current.casual ? (current.clip==='run' ? .87 : .72) : .44;
 const half=Math.max(span>1.5?1.12:span/2,(span>1.5?(triple?reach:1.08):.38)/aspect),target=span>1.5?.90:span===.55?.24:span===.66?1.57:1.43;
 camera.left=-(camera.right=half*aspect);camera.bottom=-(camera.top=half);camera.updateProjectionMatrix();
 renderer.setScissorTest(triple);
 for(let i=0;i<views.length;i++){
  const x=Math.round(W*i/views.length),width=Math.round(W*(i+1)/views.length)-x,a=angle+views[i];
  renderer.setViewport(x,0,width,H);renderer.setScissor(x,0,width,H);
  const radius=4*Math.cos(tilt);
  camera.position.set(radius*Math.sin(a),target+4*Math.sin(tilt),radius*Math.cos(a));camera.lookAt(0,target,0);
  renderer.render(scene,camera);
 }
 renderer.setScissorTest(false);
}
const liftControl=document.querySelector('#lift');
function poseArms(){
 if(!current?.lift)return;
 const {f}=current,deg=Number(liftControl.value);
 document.querySelector('#degrees').textContent=deg+'°';
 f.position.set(0,0,0);f.quaternion.identity();
 f.userData.foldPhase=[];
 f.userData.tieMotion?.restore([0,.044,0,.063]);
 f.getObjectByName('body001').skeleton.pose();
 f.updateMatrixWorld(true);
 // Match the editor's relaxed stance at the low stop. Fade its elbow
 // bend, clavicle and chest offsets before reaching the pattern pose.
 const {bones,base}=f.userData.motionRig,rest=1-T.MathUtils.smoothstep(deg,8,39);
 for(const s of [-1,1]){
  const key=s>0?'LeftArm':'RightArm',bone=bones[key];
  const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
  const axis=new T.Vector3(0,0,1).applyQuaternion(parent.invert());
  const turn=new T.Quaternion().setFromAxisAngle(axis,s*(T.MathUtils.degToRad(8)-.687));
  bone.quaternion.premultiply(turn).slerp(base[key],rest);
  bone.quaternion.premultiply(turn.setFromAxisAngle(axis,s*T.MathUtils.degToRad(deg-8)));
 }
 for(const key of ['Spine1','Spine2','Neck','LeftShoulder','RightShoulder','LeftForeArm','RightForeArm'])
  bones[key].quaternion.slerp(base[key],rest);
 applyHandPose(f,current.person);
 f.updateMatrixWorld(true);
 if(current.casual)updateOutfit(f,[]);else f.userData.fitHem();
 render();
}
liftControl.oninput=()=>{
 cancelAnimationFrame(raf);
 raf=requestAnimationFrame(poseArms);
};
const rate=document.querySelector("#rate");
function tick(ms,step=false){
 if(!current)return;
 const dt=previous===undefined?0:Math.min(.08,(ms-previous)*.001);
  previous=ms;phase+=step?1/30:dt*Number(rate.value);
 const {motion}=current,c=motion.controller;
 const name=current.clip;
 c.layer={name,time:phase%c.clips[name].duration};
 c.renderPose();motion.copy(phase);render();
 if(playing)raf=requestAnimationFrame(tick);
}
document.querySelector('#advance').onclick=()=>{
 if(!current||current.lift)return;
 cancelAnimationFrame(raf);playing=false;play.textContent='재생';
 tick(performance.now(),true);
};
play.onclick=()=>{
 playing=!playing;
 play.textContent=playing?'일시정지':'재생';
 cancelAnimationFrame(raf);previous=undefined;
 if(playing)raf=requestAnimationFrame(tick);
};
document.querySelector('#distance').onchange=e=>{span=Number(e.target.value);render()};
document.querySelector('#turn').oninput=e=>{angle=Number(e.target.value)*Math.PI/180;render()};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
 if(!canvas.hasPointerCapture(e.pointerId))return;
 angle-=e.movementX*.009;
 tilt=T.MathUtils.clamp(tilt+e.movementY*.006,-1.55,1.55);
 pitch.value=T.MathUtils.radToDeg(tilt);
 document.querySelector('#turn').value=Math.atan2(Math.sin(angle),Math.cos(angle))*180/Math.PI;
 if(!playing||current?.lift)render();
};
new ResizeObserver(render).observe(canvas);
export function stop(){
 cancelAnimationFrame(raf);previous=undefined;
 if(current)scene.remove(current.f);
 current=null;
}
export async function show(look,valid,lift=false,clip='walk',raised=false){
 const casual=look===3;
 if(casual&&raised)look=4;
 const outfit=casual?(raised?raisedFleece:fleece):{top:'suit',bottom:'slacks',shoes:'oxford',tie:'on',shirtColor:'#faf9f7',shoeColor:'#292427',
  ...look?{quality:'open',topColor:'#34353b',bottomColor:'#323338',tieColor:'#24242b'}:{quality:'tailored',topColor:'#78777d',bottomColor:'#706f75',tieColor:'#dbb865'}};
 await Promise.all([loadMannequin([]),casual?loadFleece(raised):loadOutfit(outfit)]);
 const controller=lift?null:await loadPoseLab();
 if(!valid())return;
 if(!models[look]){
  const person={...defaultPerson('maleA'),pose:'stand',outfit};
  const f=mannequin(person,0);
  f.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!(casual&&(o.name.startsWith('PoseFold')||o.parent.name.startsWith('PoseFold'))))o.visible=false});
  const avatar=[];
  f.traverse(o=>{if(o.isSkinnedMesh&&o.visible&&!o.name.startsWith('Tailor '))avatar.push(o)});
  models[look]={f,person,avatar,casual};
 }
 current=models[look];current.lift=lift;
 current.clip=clip;
 if(casual&&!models.some(item=>item?.casual&&item.visited)){span=2.1;document.querySelector('#distance').value='2.1';}
 current.visited=true;
 showBody();
 scene.add(current.f);
 document.querySelector('#loading').hidden=true;
 if(lift)return poseArms();
 if(!current.motion){
  current.motion=new PoseLabMotion(controller,current.f,current.person);
  current.motion.idleWeight=0;
 }
 controller.rig=current.motion.rig;
 if(!models.some(model=>model?.ready)){
  span=2.1;document.querySelector('#distance').value='2.1';
 }
 current.ready=true;
 tick(performance.now());
 if(!playing)previous=undefined;
}
const adjustments=document.querySelectorAll('[data-fit]');
function refit(){
 for(const el of adjustments){
  fit[el.dataset.fit]=Number(el.value);
  el.nextElementSibling.textContent=el.value+' mm';
 }
 if(!current?.casual)return;
 if(current.lift)poseArms();
 else if(!playing){current.motion.copy(phase);render();}
}
for(const el of adjustments)el.oninput=refit;
document.querySelector('#resetFit').onclick=()=>{for(const el of adjustments)el.value=0;refit()};
document.querySelector('#saveFit').onclick=()=>{
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(fit)],{type:'application/json'}));
 link.download='fleece-fit.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
const input=document.querySelector('#readFit'),statusFit=document.querySelector('#fitStatus');
document.querySelector('#loadFit').onclick=()=>input.click();
input.onchange=async()=>{
 const file=input.files[0];
 if(!file)return;
 input.value='';
 try{
  if(file.size>2048)throw Error();
  const values=JSON.parse(await file.text());
  if(Object.keys(values).length!==adjustments.length)throw Error();
  for(const el of adjustments){
   const value=values[el.dataset.fit];
   if(!Number.isInteger(value)||value<+el.min||value>+el.max)throw Error();
  }
  for(const el of adjustments)el.value=values[el.dataset.fit];
  refit();statusFit.textContent='피팅을 불러왔습니다.';
 }catch{statusFit.textContent='올리브 집업 수정값 파일을 확인하세요.'}
};
