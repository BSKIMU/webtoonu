import {fitProportions} from './avatar-shape.js';
import * as T from 'three';
import {DoorPassageMotion} from './door-passage.js?v=20261026-navigation2';
import {StairMotion} from './stair-motion.js?v=20261025-release1';
import {FurnitureMotion} from './furniture-motion.js?v=20261025-release1';
import {DoorMotion} from './door-motion.js?v=20261025-release1';
import {SlidingDoorMotion} from './sliding-door-motion.js?v=20261025-release1';
import {StandMotion,ActionSequence} from './action-sequence.js?v=20261025-release1';
import {SeatedPose} from './seated-pose.js?v=20261025-release1';
import {applyHandPose,automaticHands,motionGrip,clearIdleHands} from './hand-pose.js?v=20261029-hands2';
import {WalkController} from './pose-lab/locomotion.js?v=20261213-arm-axis';
import {PoseRig} from './pose-lab/rig.js?v=20261025-release1';
import {settleOutfit} from './posefold.js';
import {movementModel,updateFigureLandmarks} from './mannequin.js?v=20261031-joint-handles';
import {InteractiveMovement} from './interactive-movement.js?v=20261030-physics60';
import {useCalibratedGunPose} from './curated-guns.js?v=20261029-curated2';
let pending;
export function loadPoseLab(){pending??=WalkController.create().catch(error=>{pending=null;throw error;});return pending;}

export class PoseLabMotion{
 constructor(controller,figure,person,physics=null,bank=null){this.bank=bank;this.interactionOptions={variant:'sit',speed:1};
  this.physics=physics;
  this.controller=controller;this.figure=figure;this.person=person;
  this.rig=new PoseRig(movementModel(person),{fit:false});
  this.rig.object.userData.poseFoldArms=person.model==='maleA';
  controller.groundY=physics?physics.feet.y:(person.y||0);controller.attach(this.rig);controller.calibrateGround();
  controller.root.set(physics?.feet.x??person.x??0,0,physics?.feet.z??person.z??0);controller.heading=(person.rotation||0)*Math.PI/180;controller.renderPose();
  this.input=new InteractiveMovement(controller,physics);
  const target=figure.userData.motionRig;
  this.pairs=this.rig.bones.map(bone=>[bone,target.bones[bone.name.replace('mixamorig','')]]).filter(pair=>pair[1]);
  this.model=target.model;
  // The controller owns a rig in world metres; the displayed figure retains its existing outer scale.
  this.model.position.copy(this.rig.object.position).divide(figure.scale);
  this.model.scale.copy(this.rig.object.scale).divide(figure.scale);
  this.model.quaternion.copy(this.rig.object.quaternion);
  this.handGrip=motionGrip(person,'idle');this.idleWeight=1;this.copy();
 }
 requestJump(){this.sequence=null;if(this.seated)this.stand();this.input.requestJump();}
 interact(options={}){if(['door','stand','stairs'].includes(this.seated?.mode)&&!this.seated.done)return true;this.sequence=null;if(this.seated&&['sit','lie'].includes(this.seated.mode)&&!options.mode&&!options.point){this.seated=new StandMotion(this);return true;}const stair=this.stairs?.nearest(this.physics);if(stair&&!options.mode&&!options.object){this.seated=new StairMotion(this,stair,this.interactionOptions);return true;}const door=this.doors?.nearest(this.physics,options);if(door&&options.mode!=='lie'){this.seated=new (door.door.data.kind==='sliding'?SlidingDoorMotion:DoorMotion)(this,door,this.interactionOptions);return true;}return this.sit(options);}
 sit(options={}){const mode=options.mode||'sit',seat=this.physics?.nearestSeat({...options,lying:mode==='lie'});if(!seat)return false;const exit=this.physics.safeStandingPoint?.(this.physics.feet)||this.physics.feet.clone();this.seatExit=exit;if(mode==='lie'&&!this.bank)return false;this.seated=this.bank?new FurnitureMotion(this,seat,this.bank,{...this.interactionOptions,mode}):new SeatedPose(this,seat);this.input.velocity.set(0,0,0);return true;}
 perform(id){if(id==='door-pass'){const door=this.doors?.nearest(this.physics);if(!door)return false;this.seated=new DoorPassageMotion(this,door,this.interactionOptions);return true;}if(id.startsWith('stairs-')){const stair=this.stairs?.nearest(this.physics);if(!stair||stair.down!==(id==='stairs-down'))return false;this.seated=new StairMotion(this,stair,this.interactionOptions);return true;}if(id==='stand'){this.seated=new StandMotion(this);return true;}if(id.startsWith('door-')){const door=this.doors?.nearest(this.physics);if(!door)return false;this.seated=new (door.door.data.kind==='sliding'?SlidingDoorMotion:DoorMotion)(this,door,{...this.interactionOptions,open:id==='door-open'});return true;}if(id==='pose'&&this.seated?.mode==='sit'){const old=this.seated;this.seated=new FurnitureMotion(this,old.seat,this.bank,{...this.interactionOptions,variant:'auto',changing:true});return true;}return this.sit({mode:id==='lie'?'lie':'sit'});}
 playSequence(steps){this.sequence=new ActionSequence(this,steps);return this.sequence.active;}
 stand(){this.seated?.release?.();if(this.person.motionPose)delete this.person.motionPose.preserveHands;if(this.seatExit&&this.physics){const exit=this.physics.safeStandingPoint?.(this.seatExit);if(exit)this.physics.setFeet(exit);this.seatExit=null;}this.seated=null;this.input.change('idle');this.controller.groundY=this.physics?.feet.y||0;}
 update(dt,direction,settings,run){if(this.seated){if(Math.hypot(direction.x,direction.z)>.001){this.sequence=null;this.stand();}else{this.seated.update(dt);this.sequence?.update(dt);if(this.seated?.done&&!this.seated.paused&&!this.sequence?.active){this.seated=null;this.input.change('idle');}return;}}this.input.update(dt,direction,settings,run);const idle=this.controller.layer.name==='idle',blend=1-Math.exp(-Math.min(dt,.1)/.12);
  const {layer,runBlend=0}=this.controller;
  const target=layer.name==='cycle'
   ?motionGrip(this.person,'walk')*(1-runBlend)+motionGrip(this.person,'run')*runBlend
   :motionGrip(this.person,layer.name);
  this.handGrip+=(target-this.handGrip)*blend;
  this.idleWeight+=((idle?1:0)-this.idleWeight)*blend;this.copy();this.sequence?.update(dt);}
 // A cut sampled at an arbitrary phase needs a history for silk inertia.
 // Evaluate only the skeleton and knot on the lead-in, then fit the full outfit once.
 sampleCut(name,t){
  const c=this.controller,period=c.clips[name].duration;
  const lead=name==='walk'&&this.figure.userData.tieMotion?36:0;
  for(let i=0;i<=lead;i++){
   const phase=t+(i-lead)/30;
   c.layer={name,time:period*(phase<0?phase-Math.floor(phase):phase)};
   c.renderPose();
   this.copy(lead?period*i/30:undefined,i<lead);
  }
 }
 copy(tieTime,onlyTie=false){
  const {figure,person,rig}=this;
  figure.userData.adjustedPose=false;
  figure.userData.foldPhase=this.controller.parts().map(({name,time,k})=>({name,time:time/(this.controller.clips[name]?.duration||1),k}));
  for(const [from,to]of this.pairs){to.position.copy(from.position);to.quaternion.copy(from.quaternion);to.scale.copy(from.scale);}
  figure.position.copy(rig.root.position);figure.quaternion.copy(rig.root.quaternion);
  const walk=figure.userData.foldPhase.reduce((k,p)=>k+(p.name==='walk'?p.k:0),0);
  if(walk>0&&!this.seated&&person.model==='maleA'&&['open','tailored'].includes(person.outfit?.quality)&&['suit','shirt'].includes(person.outfit.top)){
   // Work in heading space, after retargeting. Keep the hips and planted feet intact.
   const bones=figure.userData.motionRig.bones,axis=new T.Vector3(),parent=new T.Quaternion();
   const turn=(bone,x,y,z)=>{
    bone.parent.getWorldQuaternion(parent);
    axis.set(x,y,z).applyQuaternion(figure.quaternion).applyQuaternion(parent.invert());
    bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis.clone().normalize(),walk*axis.length()));
   };
   // Drive the shoulder girdle from the retargeted stride, so it also
   // follows playback speed, blends, and poses sampled out of order.
   const heading=figure.quaternion.clone().invert();
   const reach=side=>bones[side+'ForeArm'].getWorldPosition(new T.Vector3())
    .sub(bones[side+'Arm'].getWorldPosition(new T.Vector3())).normalize().applyQuaternion(heading).z;
   const swing=Math.tanh(1.85*(reach('Left')-reach('Right')));
   turn(bones.Spine1,-.042,-.046*swing,-.019*swing);
   turn(bones.Neck,.024,.036*swing,.015*swing);
   for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    turn(bones[side+'Shoulder'],0,s*.037-.074*swing,s*.022-.024*swing);
    const arm=bones[side+'Arm'],elbow=bones[side+'ForeArm'];
    const dir=elbow.getWorldPosition(new T.Vector3()).sub(arm.getWorldPosition(new T.Vector3())).normalize().applyQuaternion(figure.quaternion.clone().invert());
    turn(arm,.045+.052*dir.z,0,s*(.10-s*dir.x)*.55);
    // Leave a soft elbow and a relaxed hand under the cuff. The source
    // clip cocks the wrist up by as much as 44 degrees on the forward beat.
    const pitch=(a,b)=>{
     const v=b.getWorldPosition(new T.Vector3()).sub(a.getWorldPosition(new T.Vector3())).applyQuaternion(heading);
     return Math.atan2(v.z,-v.y);
    };
    const wrist=bones[side+'Hand'],knuckle=bones[side+'HandMiddle1'];
    const flex=pitch(elbow,wrist)-pitch(arm,elbow);
    turn(elbow,.68*(flex-.17)-.02,0,0);
    if(knuckle&&!person.handPose&&automaticHands(person)&&!person.handProp){
     const relax=pitch(wrist,knuckle)-.48*pitch(elbow,wrist);
     turn(wrist,.88*T.MathUtils.clamp(relax,-1.25,1.25),0,0);
    }
   }
  }
  if(onlyTie){
   figure.userData.motionRig.bones.Spine2.updateWorldMatrix(true,false);
   figure.userData.tieMotion.sample(tieTime);
   return;
  }
  if(!this.seated)clearIdleHands(figure,person,this.idleWeight);if(!this.seated?.keepHands||person.handPose)applyHandPose(figure,['door','stairs'].includes(this.seated?.mode)?{...person,handMode:'manual',hands:{...person.hands,right:(this.seated.grip||0)*70}}:this.seated?.keepHands?{...person,motionPose:{...person.motionPose,preserveHands:true}}:person,this.seated?.keepHands?undefined:this.handGrip);fitProportions(figure.userData.motionRig,person);figure.updateMatrixWorld(true);updateFigureLandmarks(figure,!!this.physics);
  figure.userData.tieMotion?.sample(tieTime);
  person.x=figure.position.x;person.y=figure.position.y;person.z=figure.position.z;person.rotation=this.controller.heading*180/Math.PI;person.euler=[0,this.controller.heading,0];
 }
 freeze(){
  settleOutfit(this.figure);
  const model=this.model;this.seated?.release?.();
  if(['door','stairs'].includes(this.seated?.mode))this.person.hands={...this.person.hands,right:(this.seated.grip||0)*70};
  this.person.motionPose={tieAngles:this.figure.userData.tieMotion?.state(),armAxes:this.person.model==='maleA'?1:undefined,foldPhase:this.figure.userData.foldPhase,gunCarry:useCalibratedGunPose(this.person,this)||undefined,preserveHands:this.seated?.keepHands||undefined,handGrip:automaticHands(this.person)?this.handGrip:undefined,seatExit:this.seatExit?this.figure.worldToLocal(this.seatExit.clone()).toArray():undefined,kind:'pose-lab',version:1,feet:this.physics?this.figure.worldToLocal(this.physics.feet.clone()).toArray():undefined,bones:this.pairs.map(([source,b])=>({name:b.name,p:source.position.toArray(),q:b.quaternion.toArray(),s:source.scale.toArray()})),model:{p:model.position.toArray(),q:model.quaternion.toArray(),s:model.scale.toArray()}};
  // Leave the rendered bones untouched. detach() would restore the pre-movement pose.
  this.controller.rig=null;
 }
 get state(){return this.controller.state;}
}
