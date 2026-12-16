import {Matrix4,Vector3,Quaternion} from 'three';
import {updateOutfit} from './posefold.js';

// Female bind measurements in normalized metres, sampled at the pelvis,
// waist, rib cage and shoulder. Each row stores anchor and transverse scales.
const trunk={
 Hips:[0,.96,.03,.995,.93,1.0],
 Spine:[0,1.078,.062,.88,.90,.85],
 Spine1:[0,1.167,.081,.76,.95,.75],
 Spine2:[0,1.272,.051,.76,1.016,1.11]
};
const at=b=>new Vector3().setFromMatrixPosition(b.matrixWorld);
function measure(model,offset){
 const rows=[[.99,.164],[1.15,.107],[1.32,.123]],v=new Vector3();
 model.traverse(o=>{
  if(!o.isSkinnedMesh||! /_(Torso|Tummy|Hips)$/.test(o.name))return;
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
   for(const row of rows)if(Math.abs(v.y-offset-row[0])<.027){
    row[2]=Math.max(row[2]||0,Math.abs(v.x));
    row[3]=Math.max(row[3]||0,v.z);
   }
  }
 });
 return rows.map(([y,base,width,front])=>({width:Math.max(.95,Math.min(1.05,(width||base)/base)),front}));
}
function transfer(name,a,b,sections,hood,offset){
 const src=at(a[name]),dst=at(b[name]),q=new Quaternion(),s=new Vector3(1,1,1);
 const row=trunk[name];
 if(row){dst.fromArray(row);dst.y+=offset;s.fromArray(row,3);
  const section=sections[{Hips:0,Spine:0,Spine1:1,Spine2:2}[name]];
  s.x*=section.width;
  if(name==='Spine2'&&section.front)dst.z+=Math.max(-.01,Math.min(.01,section.front-.167));
  if(hood){s.x*=name==='Hips'?.94:.89;s.z*=name==='Hips'?.86:.82;}
 }
 const side=name.startsWith('Left')?'Left':name.startsWith('Right')?'Right':'';
 const part=name.slice(side.length);
 const end={Arm:'ForeArm',ForeArm:'Hand',UpLeg:'Leg',Leg:'Foot'}[part];
 if(end){
  const axis=at(a[side+end]).sub(src),to=at(b[side+end]).sub(dst);
  const length=to.length()/axis.length();
  q.setFromUnitVectors(axis.normalize(),to.normalize());
  const width={Arm:.86,ForeArm:.82,UpLeg:1.02,Leg:.91}[part];
  const stretch=new Matrix4().makeScale(width,width,width);
  const v=axis.toArray();
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)stretch.elements[4*i+j]+=(length-width)*v[i]*v[j];
  return new Matrix4().compose(dst,q,s).multiply(stretch).multiply(new Matrix4().makeTranslation(...src.negate().toArray()));
 }
 if(part==='Shoulder'){const arm=at(b[side+"Arm"]);dst.set(arm.x*.31,arm.y+.022,arm.z+.036);s.set(.79,1.01,1.05);}
 if(part==='Neck')dst.y-=.015;
 if(part==='Head'){dst.y-=.019;dst.z-=.012;s.set(1.04,1.06,1.04);}
 return new Matrix4().compose(dst,q,s).multiply(new Matrix4().makeTranslation(...src.negate().toArray()));
}
export function fitFemale(g,proxy,p){
 const rig=g.userData.motionRig,source=proxy.userData.motionRig;
 const b=rig.bones,a=source.bones,links=[];
 g.updateMatrixWorld(true);proxy.updateMatrixWorld(true);
 const offset=p.pose==="sit"?-.4:0;
 const sections=measure(rig.model,offset),hood=!["regular","suit"].includes(p.outfit.top);
 source.model.traverse(o=>{
  if(o.isSkinnedMesh&&!o.name.startsWith('Tailor '))o.visible=false;
  if(!o.isBone)return;
  const name=o.name.replace('mixamorig','');
  if(!b[name]||!a[name]||/Hand.+|Toe/.test(name))return;
  const bind=b[name].matrixWorld.clone().invert().multiply(transfer(name,a,b,sections,hood,offset)).multiply(o.matrixWorld);
  o.matrixAutoUpdate=false;
  links.push({bone:o,target:b[name],bind});
 });
 proxy.children.filter(o=>o.userData.poseMarker).forEach(o=>o.removeFromParent());
 const tee=p.outfit.top==='regular';
 rig.model.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  if((tee&&o.name.endsWith('_Upperarms')||!tee&&o.name.endsWith('_Forearms'))&&o.geometry.index){
   const ids=o.geometry.index.array,keep=[],v=new Vector3(),ax=new Vector3();
   const covered=Array.from({length:o.geometry.attributes.position.count},(_,i)=>{
    o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
    const side=v.x>0?'Left':'Right',a=at(b[side+(tee?'Arm':'ForeArm')]);
    ax.copy(at(b[side+(tee?'ForeArm':'Hand')])).sub(a);
    return v.sub(a).dot(ax)<(tee?.39:.72)*ax.lengthSq();
   });
   for(let k=0;k<ids.length;k+=3)if(!covered[ids[k]]||!covered[ids[k+1]]||!covered[ids[k+2]])keep.push(ids[k],ids[k+1],ids[k+2]);
   o.geometry.setIndex(keep);
  }
  if(/_(Torso|Tummy|Hips|Thighs|Shins|Feet)$/.test(o.name)||!tee&&o.name.endsWith('_Upperarms'))o.visible=false;
 });
 g.add(proxy);
 g.userData.denimMeshes=proxy.userData.denimMeshes;
 g.userData.tieMotion=proxy.userData.tieMotion;
 g.userData.fittedWardrobe=proxy;
 g.userData.updateFit=preview=>{
  for(const {bone,target,bind} of links){
   bone.matrix.copy(bone.parent.matrixWorld).invert().multiply(target.matrixWorld).multiply(bind);
   bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix);
  }
  proxy.updateMatrixWorld(true);
  proxy.userData.foldPhase=g.userData.foldPhase;
  proxy.userData.adjustedPose=g.userData.adjustedPose;
  updateOutfit(proxy,g.userData.foldPhase,preview);
 };
}