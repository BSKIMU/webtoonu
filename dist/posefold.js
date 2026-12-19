import {tailor} from './tailoring.js';
import {updateFoldField} from './cloth-cel.js';
import * as T from 'three';
import {clothPositions,resolveContacts,finishDenim,previewSurfaces} from './posefold-contact.js';

import {attachDenim,loadDetails,panelNormals} from './posefold-detail.js';
export const styles={top:{suit:'투버튼 수트 · 셔츠 포함',shirt:'와이셔츠',regular:'정핏 반팔 · PoseFold',g14:'크루넥 반팔',g13:'패딩 재킷',g11:'후디'},bottom:{slacks:'정장 슬랙스',denim:'테이퍼드 데님 · PoseFold',g10:'카고 쇼츠',g16:'스트레이트 진',g12:'저지 팬츠'}};
const tailoringPatterns=new Map();
const cutFor=set=>(set?.top==='shirt'?'shirt':'suit')+(['tailored','open'].includes(set?.quality)?'-hq':'');
Object.assign(styles.top,{ziphood:'후드집업 · 내림',zipraised:'후드집업 · 착용'});
styles.bottom.widejersey='조거 스웨트팬츠';
const clothTrim=new Map();
const cache=new Map(),pending=new Map();
const clips=['idle','walk','run','jump','leap'];
const valid=(slot,id)=>Object.hasOwn(styles[slot],id);
export async function loadOutfit(set){
 if((['ziphood','zipraised'].includes(set?.top)||set?.bottom==='widejersey')&&!clothTrim.size){
  const {trims}=await import('./fleece.js');
  for(const id of ['ziphood','zipraised','widejersey'])clothTrim.set(id,trims);
 }
 const cut=cutFor(set);
 if((['suit','shirt'].includes(set?.top)||set?.bottom==='slacks')&&!tailoringPatterns.has(cut)){
  const r=await fetch(new URL(`./assets/posefold/${cut}.bin?v=6`,import.meta.url));
  if(!r.ok)throw Error('수트 데이터 없음');
  tailoringPatterns.set(cut,await r.arrayBuffer());
 }
 if(set?.bottom==='denim'&&typeof document!=='undefined')await loadDetails();
 return Promise.all(Object.keys(styles).map(slot=>{
  const id=set?.[slot];
  if(id==='shirt'||id==='suit'||id==='slacks'||!valid(slot,id)||cache.has(id))return;
  if(!pending.has(id))pending.set(id,fetch(new URL('./assets/posefold/'+id+'.bin',import.meta.url)).then(async response=>{
   if(!response.ok)throw Error('의상 데이터 없음');
   const data=await response.arrayBuffer(),[n,size,...counts]=new Uint32Array(data,0,7);
   const native=clothTrim.has(id)||id==='regular'||id==='denim';
   if(!n||size%3||data.byteLength!==28+32*n+2*size+(native?3:2)*n*counts.reduce((a,b)=>a+b))throw Error('의상 데이터 오류');
   const rest=new Float32Array(data,28,n*3),ids=new Uint8Array(data,28+12*n,n*4),weights=new Float32Array(data,28+16*n,n*4);
   const index=new Uint16Array(data,28+32*n,size),fields={};
   let at=28+32*n+2*size;
   clips.forEach((name,i)=>{
    const length=n*counts[i];
    if(native){
     const vector=new Int8Array(data,at,3*length);
     fields[name]=[vector,vector];at+=length*3;return;
    }
    fields[name]=[new Int8Array(data,at,length),new Int8Array(data,at+length,length)];
    at+=length*2;
   });
   const pattern=id==='g14'?rest.slice():rest;
   if(!native)grade(id,rest,ids,weights);
   cache.set(id,{native,pattern,fair:clothTrim.has(id)?null:fairing(rest,index,id),n,rest,ids,weights,index,fields});
  }).finally(()=>pending.delete(id)));
  return pending.get(id);
 }));
}


// Centre the MD patterns on the reduced rig before posing. The crew sleeve's
// cross section is offset from the humerus and the cargo hem slopes forward.
function grade(id,rest,ids,weights){
 const smooth=T.MathUtils.smoothstep;
 for(let i=0,k=0;i<rest.length;i+=3,k+=4){
  const s=Math.sign(rest[i]),x=Math.abs(rest[i]),y=rest[i+1],z=rest[i+2];
  const arm=s>0?10:4,thigh=arm+3;
  const t=.646*(x-.175)-.763*(y-1.469);
  if(id==='g14'){
   const collar=(1-smooth(x,.06,.16))*smooth(y,1.38,1.56);
   rest[i+1]-=.061*collar;
   rest[i+2]+=(z+.026)*.24*collar;
   const sleeve=smooth(x,.15,.218)*smooth(t,-.045,.09);
   const h=.763*(x-.175)+.646*(y-1.469);
   const r=(.033+.08*(h+.046))*sleeve;
   rest[i]+=s*(.763*r+.646*.01*sleeve);
   rest[i+1]+=.646*r-.763*.01*sleeve;
   rest[i+2]+=(.17*(z+.03)-.028)*sleeve;
   const follow=smooth(t,-.04,.12)*smooth(x,.145,.202);
   let slot=0;
   for(let j=0;j<4;j++)if(ids[k+j]===arm)slot=j;
   if(ids[k+slot]===arm){
    for(let j=0;j<4;j++)weights[k+j]*=1-follow*.98;
    weights[k+slot]+=follow*.98;
   }
  }else if(id==='g10'){
   const f=smooth(1-y,.05,.28);
   rest[i+2]-=(.025+.032*f)*f;
   rest[i]+=s*(x-.096)*.07*f;
   rest[i+1]+=.066*f;
   if(y<.78){ids[k]=thigh;weights[k]=1;weights.fill(0,k+1,k+4);}
  }else if(id==='g16'){
   rest[i+2]+=.024*smooth(1-y,.05,.56);
   rest[i+2]-=(.006+.033*smooth(z,-.06,.075))*smooth(y,.74,.95);
  }else if(id==='g13'||id==='g11'){
   const f=smooth(x,.195,.30);
   rest[i+2]-=.005*f;
   rest[i+2]+=.20*(z+.034)*f;
   rest[i]-=s*.012*f;
   rest[i+1]-=.012*f;
   const cuff=smooth(t,.31,.51)*.032*f;
   rest[i]-=s*.70*cuff;rest[i+1]+=.71*cuff;
  }
 }
}


// Relax the shoulder transition after posing, without smoothing the whole shirt
// or erasing the baked folds. Lower weights at open boundaries preserve hems.
function fairing(rest,index,id){
 const sum=new Float32Array(rest.length),amount=new Float32Array(rest.length/3),degree=new Uint16Array(amount.length);
 for(const i of index)degree[i]+=2;
 for(let i=0;i<degree.length;i++){
  const x=Math.abs(rest[i*3]),y=rest[i*3+1];
  const sleeve=(id==='g14'||id==='regular')?T.MathUtils.smoothstep(x,.083,.165)*T.MathUtils.smoothstep(y,1.18,1.36):0;
  amount[i]=(degree[i]<8?.15:.52)*(.18+.82*sleeve)/Math.max(1,degree[i]);
 }
 return pos=>{
  for(let pass=0;pass<(id==='g14'||id==='regular'?4:1);pass++){
   sum.fill(0);
   for(let j=0;j<index.length;j+=3){
    const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3;
    for(let k=0;k<3;k++){
     sum[a+k]+=pos[b+k]+pos[c+k];sum[b+k]+=pos[a+k]+pos[c+k];sum[c+k]+=pos[a+k]+pos[b+k];
    }
   }
   for(let i=0;i<degree.length;i++)for(let k=i*3;k<i*3+3;k++)pos[k]+=amount[i]*(sum[k]-degree[i]*pos[k]);
  }
 };
}
const V=T.Vector3;
const source=[new V(0,.986,-.038),new V(0,1.16,-.03),new V(0,1.36,-.045),new V(0,1.65,-.055)];
for(const s of [-1,1])source.push(new V(s*.175,1.469,-.066),new V(s*.357,1.254,-.057),new V(s*.491,1.12,-.036),new V(s*.096,.986,-.038),new V(s*.094,.555,-.045),new V(s*.102,.091,-.07));
const direction=(a,b)=>b.clone().sub(a).normalize();
function basis(left,right,up){
 const z=direction(right,left).cross(up).normalize(),x=up.clone().cross(z).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,up,z));
}
// PoseFold's reduced rig uses an A pose. Rebuild each segment in figure-local metres,
// preserving the avatar's own joint lengths even after WASD or a frozen pose.
function matrices(g){
 const {bones}=g.userData.motionRig,inv=g.matrixWorld.clone().invert();
 const point=name=>new V().setFromMatrixPosition(bones[name].matrixWorld).applyMatrix4(inv);
 const p=[];
 for(const side of ['Right','Left'])for(const key of ['Arm','ForeArm','Hand','UpLeg','Leg','Foot'])p.push(point(side+key));
 const hip=p[3].clone().lerp(p[9],.5),shoulder=p[0].clone().lerp(p[6],.5),up=direction(hip,shoulder);
 const chest=basis(p[6],p[0],up),pelvis=basis(p[9],p[3],direction(hip,point('Spine1')));
 const model=g.userData.baseModel;
 const wide=model==='bodychan'?1:model==='mixamo'?1.035:1.12;
 const sy=hip.distanceTo(shoulder)/.483;
 const center=t=>hip.clone().lerp(shoulder,t);
 const back=new V(0,0,1).applyQuaternion(chest);
 p.unshift(hip,center(.36),center(.775),point('Head').addScaledVector(up,.045));
 const out=[];
 for(let i=0;i<16;i++){
  const parent=i<4?i:(i-4)%6;
  const q=(i===0?pelvis:i===1?pelvis.clone().slerp(chest,.55):chest).clone();
  const scale=new V(wide,sy,wide);
  if(i>=4){
   const upper=parent<3;
   if(!upper)q.copy(pelvis);
   const j=parent%3===2?i-1:i;
   const a=direction(source[j],source[j+1]),b=direction(p[j],p[j+1]);
   q.premultiply(new T.Quaternion().setFromUnitVectors(a.clone().applyQuaternion(q),b));
   const width=upper?wide:wide*1.015;
   const len=p[j].distanceTo(p[j+1])/source[j].distanceTo(source[j+1]);
   const m=new T.Matrix4().makeRotationFromQuaternion(q);
   const axis=a.toArray();
   const stretch=new T.Matrix4();
   for(let r=0;r<3;r++)for(let c=0;c<3;c++)stretch.elements[4*c+r]=(r===c?width:0)+axis[r]*axis[c]*(len-width);
   out.push(m.multiply(stretch).setPosition(p[i]).multiply(new T.Matrix4().makeTranslation(...source[i].clone().negate().toArray())).elements);
  }else{
   // A shoulder centre lies behind the rib cage.
   p[i].addScaledVector(back,[0,.006,.016,0][i]);
   out.push(new T.Matrix4().compose(p[i],q,scale).multiply(new T.Matrix4().makeTranslation(...source[i].clone().negate().toArray())).elements);
  }
 }
 const knee=[7,13].map(i=>1-direction(p[i],p[i+1]).dot(direction(p[i+1],p[i+2])));
 const bend=[3,9].map(i=>Math.max(0,1+direction(p[i+4],p[i+5]).dot(up)));
 const segments=[4,5,7,8,10,11,13,14].map(index=>{
  const a=p[index],d=p[index+1].clone().sub(a);
  return {a,d,lengthSq:d.lengthSq()};
 });
 const contacts=[];
 for(const [i,side] of [[5,'Right'],[11,'Left']]){
  const a=p[i+1],tip=bones[side+'HandMiddle2']?point(side+'HandMiddle2'):a.clone().lerp(p[i],-.38);
  const d=tip.sub(a);
  contacts.push({...segments[i===5?1:5],radius:.048*wide},{a,d,lengthSq:Math.max(1e-6,d.lengthSq()),radius:.056*wide});
 }
 return {model,out,bend,knee,segments,wide,hip,up,contacts,neck:point('Neck'),right:new V(1,0,0).applyQuaternion(chest),front:back,head:point('Head').addScaledVector(up,.075)};
}
function samples(fields,parts,n,solver){
 const list=[];
 for(const part of Array.isArray(parts)?parts.slice(0,6):[]){
  const {name,time,k}=part||{};
  if(!(k>0&&k<=1)||!Number.isFinite(time))continue;
  const field=fields[name==='leapMirror'?'leap':clips.includes(name)?name:'idle'][solver]||fields.idle[solver];
  const looping=name==='walk'||name==='run';
  const phase=looping?time-Math.floor(time):field===fields.idle[solver]?1:time;
  const t=T.MathUtils.clamp(phase,0,1)*(field.length/n-1),i=Math.floor(t);
  list.push([field,i*n,Math.ceil(t)*n,t-i,k]);
 }
 if(!list.length)list.push([fields.idle[solver],fields.idle[solver].length-n,0,0,1]);
 return list;
}
function deform(mesh,{model,out:m,bend,segments,wide,head,contacts,neck},parts){
 const {id,solver}=mesh.userData,{rest,n,ids,weights,fields}=cache.get(id);
 const samplesNow=samples(fields,parts,n,solver);
 const attr=mesh.geometry.attributes.position,dst=clothPositions(mesh),normal=mesh.geometry.attributes.restNormal.array;
 for(let i=0,j=0;i<n;i++,j+=3){
  let offset=0;
  for(const [field,a,b,t,k] of samplesNow)offset+=(field[a+i]*(1-t)+field[b+i]*t)*k*.0001;
  const x=rest[j]+normal[j]*offset;let z=rest[j+2]+normal[j+2]*offset;
  let y=rest[j+1]+normal[j+1]*offset;
  if(id==='g14'||id==='g13'||id==='g11'){
   const waist=(1-T.MathUtils.smoothstep(y,1.04,1.34))*(1-T.MathUtils.smoothstep(Math.abs(x),.17,.25));
   z-=(.002+.028*T.MathUtils.smoothstep(z,-.08,.08))*waist;
   if(id==='g14'){
    const collar=T.MathUtils.smoothstep(y,1.33,1.47)*(1-T.MathUtils.smoothstep(Math.abs(x),.06,.15));
    z+=.013*collar;
    y+=.028*collar;
    const cap=T.MathUtils.smoothstep(y,1.27,1.505)*(1-T.MathUtils.smoothstep(Math.abs(x),.185,.30));
    y+=cap*(model==='bodykun'?.058:.032);
    z+=cap*((z+.03)*.13-.012);
    if(model==='bodychan')z+=.025*T.MathUtils.smoothstep(z,0,.09)*T.MathUtils.smoothstep(y,1.14,1.31)*(1-T.MathUtils.smoothstep(y,1.34,1.49));
   }
   const side=T.MathUtils.smoothstep(x,-.085,.085);
   const flex=T.MathUtils.lerp(bend[0],bend[1],side);
   const lift=(id==='g14'&&model==='bodychan'?.068:.099)*Math.min(1,flex)+(id==='g13'?.112:.065)*T.MathUtils.smoothstep(flex,.62,1.35);
   const front=id==='g13'?T.MathUtils.smoothstep(z,-.16,.02):T.MathUtils.smoothstep(z,-.11,.055);
   y+=lift*front*(1-T.MathUtils.smoothstep(y,1,1.34))*(1-T.MathUtils.smoothstep(Math.abs(x),.20,.31));
  }
  if(id==='g10'||id==='g12')z-=(.009+.04*T.MathUtils.smoothstep(z,-.07,.09))*T.MathUtils.smoothstep(y,.78,1.0);
  let X=0,Y=0,Z=0;
  for(let l=i*4;l<i*4+4&&weights[l];l++){
   const r=m[ids[l]],w=weights[l];
   X+=w*(r[0]*x+r[4]*y+r[8]*z+r[12]);
   Y+=w*(r[1]*x+r[5]*y+r[9]*z+r[13]);
   Z+=w*(r[2]*x+r[6]*y+r[10]*z+r[14]);
  }
  // Project fabric out of the moving limb capsules, including vertices
  // influenced by more than one joint at elbows and knees.
  const upper=id==='g14'||id==='g13'||id==='g11';
  const region=(x>0?4:0)+(upper?0:2);
  if(upper?Math.abs(x)>.132&&!(id==='g14'&&model==='bodychan'):y<.96){
   for(let part=0;part<2;part++){
    if(part&&id==='g14')continue;
    const {a,d,lengthSq}=segments[region+part];
    const u=T.MathUtils.clamp(((X-a.x)*d.x+(Y-a.y)*d.y+(Z-a.z)*d.z)/Math.max(1e-6,lengthSq),0,1);
    const dx=X-a.x-u*d.x,dy=Y-a.y-u*d.y,dz=Z-a.z-u*d.z;
    const radius=wide*(upper?(part?.046-.015*u:.051-.006*u):(part?.059-.021*u:.09-.033*u));
    const len=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if(len<radius&&len>.0001){
     const factor=radius/len-1;
     X+=dx*factor;Y+=dy*factor;Z+=dz*factor;
    }
   }
  }
  if(id==='g11'&&y>1.52){
   const dx=X-head.x,dy=Y-head.y,dz=Z-head.z;
   const distance=Math.hypot(dx/.112,dy/.151,dz/.14);
   if(distance<1&&distance>.01){
    const correction=(1/distance-1)*T.MathUtils.smoothstep(y,1.52,1.59);
    X+=dx*correction;Y+=dy*correction;Z+=dz*correction;
   }
  }
  // Head, collar and distal limbs may also contact a different garment.
  if(upper&&y>1.36&&Math.abs(x)<.22&&!(id==='g14'&&model==='bodychan')){
   const dx=X-head.x,dy=Y-head.y,dz=Z-head.z;
   const distance=Math.hypot(dx/.113,dy/.147,dz/.127);
   if(distance<1&&distance>.01){
    const correction=1/distance-1;
    X+=dx*correction;Y+=dy*correction;Z+=dz*correction;
   }
   const u=X-neck.x,v=Y-neck.y,w=Z-neck.z;
   const len=Math.hypot(u,v,w);
   const clearance=id==='g14'?0:.077;
   if(len<clearance&&len>.001){
    const d=clearance/len-1;
    X+=u*d;Y+=v*d;Z+=w*d;
   }
  }
  if(y>.6&&!(id==='g14'&&model==='bodychan'&&Math.abs(x)>.125)){
   for(const {a,d,lengthSq,radius} of contacts){
    if(Math.abs(X-a.x)>.41||Math.abs(Y-a.y)>.41||Math.abs(Z-a.z)>.41)continue;
    const u=T.MathUtils.clamp(((X-a.x)*d.x+(Y-a.y)*d.y+(Z-a.z)*d.z)/lengthSq,0,1);
    const dx=X-a.x-u*d.x,dy=Y-a.y-u*d.y,dz=Z-a.z-u*d.z;
    const len=dx*dx+dy*dy+dz*dz;
    if(len<radius*radius&&len>1e-8){
     const factor=radius/Math.sqrt(len)-1;
     const limit=Math.min(factor,.035/Math.sqrt(len));
     X+=dx*limit;Y+=dy*limit;Z+=dz*limit;
    }
   }
  }
  dst[j]=X;dst[j+1]=Y;dst[j+2]=Z;
 }
 attr.needsUpdate=true;mesh.geometry.boundingSphere=null;
}

// Compare both layers in the moving pelvis frame. Each bin spans 2 cm
// vertically and 7.5 degrees around the waist. Limit corrections near pockets.
function separate(top,bottom,{hip,up,right,front}){
 const shell=new Float32Array(48*20);
 const a=clothPositions(bottom),b=clothPositions(top);
 const lower=cache.get(bottom.userData.id).rest,upper=cache.get(top.userData.id).rest;
 for(const writing of [true,false]){
  const arr=writing?a:b,rest=writing?lower:upper;
  for(let i=0;i<arr.length;i+=3){
   if(writing?rest[i+1]<.84:rest[i+1]>1.33||Math.abs(rest[i])>.244)continue;
   const x=arr[i]-hip.x,y=arr[i+1]-hip.y,z=arr[i+2]-hip.z;
   const h=x*up.x+y*up.y+z*up.z,t=(h+.08)*50;
   if(t<1||t>=19)continue;
   const u=x*right.x+y*right.y+z*right.z,v=x*front.x+y*front.y+z*front.z;
   const r=Math.hypot(u,v),theta=24+Math.atan2(u,v)*24/Math.PI;
   if(r<.04||r>.32)continue;
   if(writing){
    for(let k=Math.floor(t)-1;k<=Math.floor(t)+1;k++)for(let l=Math.floor(theta)-1;l<=Math.floor(theta)+1;l++){
     const bin=k*48+(l+48)%48;
     shell[bin]=Math.max(shell[bin],r-.008*(Math.abs(t-k)+Math.abs(theta-l)));
    }
   }else{
    const k=Math.floor(t),l=Math.floor(theta);
    const radius=row=>T.MathUtils.lerp(shell[row*48+l%48],shell[row*48+(l+1)%48],theta-l);
    const delta=T.MathUtils.clamp(T.MathUtils.lerp(radius(k),radius(k+1),t-k)+.009-r,0,.03)/r;
    arr[i]+=(x-h*up.x)*delta;arr[i+1]+=(y-h*up.y)*delta;arr[i+2]+=(z-h*up.z)*delta;
   }
  }
 }
}

// Re-project the sleeve around the actual upper arm. Keep the panel's
// longitudinal coordinate and its two cross-sectional coordinates separate:
// the arm can swing through the chest plane without collapsing the sleeve.
// Shape the front and back together in the moving torso frame. Keep
// some of the solved displacement, but span the mannequin's joint gaps.

function drapePanel(pos,j,p,m,crew,sleeve){
 const smooth=T.MathUtils.smoothstep,kun=m.model==='bodykun';
 const x=p[j],y=p[j+1],z=p[j+2]+(crew?.022:.05);
 const t=(y-(crew?1.033:.99))/(crew?.54:.67);
 const u=Math.abs(x),theta=Math.atan2(x,z*1.27);
 const sin=Math.sin(theta),cos=Math.cos(theta);
 const hip=1-smooth(t,.02,.39),bust=smooth(t,.37,.69);
 const upper=smooth(t,.66,.99);
 const width=kun?.168+.016*hip+.03*bust:.156+.024*hip+.01*bust;
 const back=kun?.086+.047*hip+.029*bust:.073+.071*hip+.014*bust;
 const front=kun?.151+.004*bust:.168+.028*bust;
 const bias=(front-back)*.5;
 const side=Math.exp(-(((t-.19-.095*sin)/.13)**2))*sin*sin;
 const fold=.008*side*Math.sin(40*t-5*sin+cos);
 const h=(kun?-.016:.031)+(kun?.55:.462)*t;
 const radius=(front+back)*.5;
 let X=sin*(width+fold),Y=h,Z=bias+cos*(radius+fold);
 // Curve the binding around the base of the neck and grade out to the shoulder.
 const r=Math.hypot(x,z*1.12);
 const binding=upper*(1-smooth(r,.078,.152));
 const f=Math.max(0,cos);
 X+=binding*(x*(kun?1.05:.95)-X);
 Y+=binding*((kun?.533:.497)-.03*f*f-.15*(r-.068)-Y);
 Z+=binding*((kun?.017:.01)+z*(kun?1.38:1.29)-Z);
 const w=(1-sleeve)*(.84-.64*upper+.8*binding)*(1-smooth(u,.15,.201));
 const {hip:origin,right,up,front:normal}=m;
 pos[j]+=w*(origin.x+right.x*X+up.x*Y+normal.x*Z-pos[j]);
 pos[j+1]+=w*(origin.y+right.y*X+up.y*Y+normal.y*Z-pos[j+1]);
 pos[j+2]+=w*(origin.z+right.z*X+up.z*Y+normal.z*Z-pos[j+2]);
 const cap=smooth(u,.055,.105)*smooth(t,.77,.947)*(1-smooth(u,.142,.232))*(1-smooth(sleeve,.45,1));
 if(cap){
  const dx=pos[j]-origin.x,dy=pos[j+1]-origin.y,dz=pos[j+2]-origin.z;
  const height=dx*up.x+dy*up.y+dz*up.z;
  const edge=Math.abs(dx*right.x+dy*right.y+dz*right.z);
  const slope=(kun?.554:.516)-.39*edge-.24*Math.max(0,edge-.145)-.28*Math.abs(dx*normal.x+dy*normal.y+dz*normal.z);
  const delta=cap*(slope-height)*.82;
  pos[j]+=delta*up.x;pos[j+1]+=delta*up.y;pos[j+2]+=delta*up.z;
 }
}
function fitTee(mesh,data,m){
 const kun=m.model==='bodykun';
 const pos=clothPositions(mesh),p=data.pattern,crew=mesh.userData.id==='g14';
 const smooth=T.MathUtils.smoothstep;
 for(const side of [-1,1]){
  const {a,d}=m.segments[side===1?4:0],axis=d.clone().normalize();
  const lift=smooth(axis.dot(m.up),-.91,.7);
  const along=crew?.757:.69,down=Math.sqrt(1-along*along);
  const ref=m.right.clone().multiplyScalar(side*along).addScaledVector(m.up,-down);
  const swing=new T.Quaternion().setFromUnitVectors(ref,axis);
  const radial=m.right.clone().multiplyScalar(side*down).addScaledVector(m.up,along).applyQuaternion(swing);
  const depth=m.front.clone().applyQuaternion(swing);
  const length=Math.sqrt(d.lengthSq()),scale=length/(crew?.275:.325);
  for(let j=0;j<p.length;j+=3){
   const x=side*p[j],y=p[j+1];
   if(x<0||x===0&&side<0)continue;
   const dx=x-(crew?.166:.202),dy=y-(crew?1.46:1.546);
   const t=along*dx-down*dy;
   const w=smooth(x,crew?.117:.122,crew?.192:.226)*smooth(y,crew?1.196:1.235,crew?1.252:1.34);
   // The MD sleeve opening is oblique. Its centre lies below the line
   // through the shoulder, so correct the shear before rotating the panel.
   if(w>0){
    const cuff=smooth(t,0,crew?.167:.245);
    const r=(down*dx+along*dy+(crew?.052:.022)*cuff)*(crew?1.06:.87);
    const z=(p[j+2]+(crew?.034-.018*cuff:.065))*(crew?.92:.83);
    const dist=t*scale*(crew?1.08:.94)+.012*(1-cuff);
    const bell=1+.04*smooth(t,.07,.185);
    // Preserve an open cuff even when the pattern's underside folds
    // inward. Ease into the circular cross section before the hem.
    const len=Math.sqrt(r*r+z*z);
    const ease=smooth(t,crew?.05:.085,crew?.15:.222);
    const factor=bell*(kun?1.14:1)*(1-ease)+ease*(kun?.071:crew?.055:.059)/Math.max(.012,len);
    const u=r*factor,v=z*factor;
    pos[j]+=w*(a.x+dist*axis.x+u*radial.x+v*depth.x-pos[j]);
    pos[j+1]+=w*(a.y+dist*axis.y+u*radial.y+v*depth.y-pos[j+1]);
    pos[j+2]+=w*(a.z+dist*axis.z+u*radial.z+v*depth.z-pos[j+2]);
   }
   const collar=(1-smooth(x,.055,.146))*smooth(y,crew?1.404:1.485,crew?1.517:1.59);
   const centre=(1-w)*(1-smooth(x,.116,.183));
   const chest=centre*smooth(y,1.055,1.22)*(1-smooth(y,1.36,1.53));
   const front=smooth(p[j+2],-.088,.055);
   const tuck=(crew?.017:.046)*(1-front)+(crew?-.007:.027)*front;
   const dz=chest*tuck+collar*(crew?.008:.012);
   const drop=collar*(crew?-.006:-.003);
   pos[j]+=dz*m.front.x+drop*m.up.x;
   pos[j+1]+=dz*m.front.y+drop*m.up.y;
   pos[j+2]+=dz*m.front.z+drop*m.up.z;
   drapePanel(pos,j,p,m,crew,w);
   // Ease the sleeve head into the shoulder slope when the arm hangs.
   // Fade this constraint out as the arm lifts.
   if(x>.08&&y>(crew?1.35:1.43)&&lift<.45){
    const h=(pos[j]-a.x)*m.up.x+(pos[j+1]-a.y)*m.up.y+(pos[j+2]-a.z)*m.up.z;
    const span=side*((pos[j]-a.x)*m.right.x+(pos[j+1]-a.y)*m.right.y+(pos[j+2]-a.z)*m.right.z);
    const excess=h-(kun?.061:.049)+.42*span;
    if(excess>-.025){
     const correction=(1-smooth(lift,.04,.45))*smooth(x,.08,.128)*.5*(excess+Math.sqrt(excess*excess+.00012));
     pos[j]-=correction*m.up.x;pos[j+1]-=correction*m.up.y;pos[j+2]-=correction*m.up.z;
    }
   }
   const pull=lift*(1-w)*smooth(x,.012,.16)*smooth(y,.91,1.24)*(1-smooth(y,1.33,1.49));
   if(pull>0){
    const hipFlex=m.bend[side>0?1:0];
   const hem=(1-smooth(y,1.03,1.29))*front*smooth(x,0,.085);
   const rise=.062*pull+(crew?.018:.094)*hem*smooth(hipFlex,.1,1.18);
    pos[j]+=rise*m.up.x;pos[j+1]+=rise*m.up.y;pos[j+2]+=rise*m.up.z;
   }
  }
 }
}
// Bound local strain against the flattened-out rest edges. On the
// compressed side, retain excess length for folds instead of shrinking it.
function strainLimit(data){
 const {index,pattern:p}=data;
 const edges=[],length=[];
 for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){
  const a=index[i+k]*3,b=index[i+(k+1)%3]*3;
  if(a>=b)continue;
  const d=Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2]);
  if(d<1e-5||d>.065)continue;
  edges.push(a,b);length.push(d);
 }
 const e=new Uint32Array(edges),rest=new Float32Array(length);
 return (v,passes,compression=.74)=>{
  for(let step=0;step<passes;step++)for(let j=0;j<rest.length;j++){
   const i=step%2?rest.length-1-j:j,a=e[2*i],b=e[2*i+1];
   const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],q=x*x+y*y+z*z;
   const r=rest[i],max=1.13*r,min=compression*r;
   if(q<1e-12||q>=min*min&&q<=max*max)continue;
   const t=.32*(1-(q>max*max?max:min)/Math.sqrt(q));
   v[a]+=x*t;v[a+1]+=y*t;v[a+2]+=z*t;
   v[b]-=x*t;v[b+1]-=y*t;v[b+2]-=z*t;
  }
 };
}
export function settleOutfit(g){
 g=g.userData.fittedWardrobe||g;
 if(g.userData.fitPreview)updateOutfit(g,g.userData.foldPhase);
}
export function updateOutfit(g,parts,preview=false){
 g.userData.fitHem?.();
 g.userData.poseFold?.(parts,preview);
}

function poseClothes(g,items,parts,preview){
 // During takeoff and landing the thighs cross the hem even in live playback.
 const jumpWeight=Array.isArray(parts)?Math.min(1,parts.reduce((w,p)=>w+(['jump','leap','leapMirror'].includes(p.name)?Math.max(0,p.k||0):0),0)):0;
 const jumping=jumpWeight>0;
 // Playback uses the baked fields. Settle exact triangle contacts on freeze/capture.
 g.userData.fitPreview=preview;
 const m=matrices(g);
 const raise=Math.max(...m.bend),kick=T.MathUtils.smoothstep(raise,.32,1.22);
 const movement=Math.max(kick,jumpWeight);
 for(const mesh of items){
  const data=cache.get(mesh.userData.id);
  if(data.native)nativePose(g,mesh,data,m,parts);
  else deform(mesh,m,parts);
  const tee=['g14','regular'].includes(mesh.userData.id);
  if(m.model==='maleA'&&tee&&movement){
   // Raise the front hem over each flexed thigh before resolving contact.
   // Spread compression up the torso so the knee cannot punch through the panel.
   const v=clothPositions(mesh),p=data.pattern,smooth=T.MathUtils.smoothstep;
   const lift=m.bend.map(f=>.045*smooth(f,.24,1.16)+.049*smooth(f,1.1,1.77));
   for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2];
    if(y>1.38)continue;
    const front=smooth(z,mesh.userData.id==='regular'?-.16:-.115,.015);
    const flex=T.MathUtils.lerp(lift[0],lift[1],smooth(x,-.094,.094));
    const h=movement*flex*(1-smooth(y,.9,1.38))*front;
    const line=(y-1.091-.47*Math.abs(x))/.024;
    const fold=h*.14*(Math.exp(-line*line)-.58*Math.exp(-((line+1.5)**2)));
    v[j]+=m.up.x*h+m.front.x*fold;
    v[j+1]+=m.up.y*h+m.front.y*fold;
    v[j+2]+=m.up.z*h+m.front.z*fold;
   }
   if(data.native&&!jumping)data.fair(v);
  }
  if((m.model==='bodychan'||m.model==='bodykun')&&tee)fitTee(mesh,data,m);
  if(tee||mesh.userData.id==='denim'){
   data.limit??=strainLimit(data);
   data.limit(clothPositions(mesh),preview?2:6,tee ? .74-.27*movement : .74);
  }
 }
 if(items.length===2){
  separate(items[0],items[1],m);
  g.userData.updateDenim?.(clothPositions(items[1]),clothPositions(items[0]));
 }
 for(const mesh of items){
  mesh.userData.relaxFolds?.(clothPositions(mesh),m,g.userData.adjustedPose?null:parts);
  const {id}=mesh.userData,data=cache.get(id);
  if(!data.native||id==='regular'&&(jumping||['bodychan','bodykun'].includes(m.model)))data.fair(clothPositions(mesh));
 }
 if(preview&&!items.every(o=>clothTrim.has(o.userData.id)))previewSurfaces(g);
 else resolveContacts(g,items,preview?0:5);
 if(g.userData.updateDenim){
  g.userData.updateDenim(clothPositions(items.at(-1)),null,preview&&items.length===2);
  if(!preview)finishDenim(g,items.length===2?items[0]:null);
 }
 for(const mesh of items)if(mesh.visible){
  const geo=mesh.geometry;
  if(geo.index&&geo.attributes.position.count===cache.get(mesh.userData.id).n)panelNormals(geo,['regular','g14'].includes(mesh.userData.id));
  else geo.computeVertexNormals();
  updateFoldField(geo);
  mesh.userData.fitTrim?.(parts,m);
 }
}

// Trim covered faces only on the per-figure geometry clone, before pose edits.
// Keep the neck, hands and distal limb visible through open cuffs.
function coverage(g,{top,bottom,shoes}){
 const {model,bones}=g.userData.motionRig;
 const point=name=>bones[name].getWorldPosition(new V());
 const hip=point('LeftUpLeg').lerp(point('RightUpLeg'),.5),neck=point('Neck');
 const regions={};
 for(const side of ['Left','Right'])for(const [a,b,limit] of [
  ['Arm','ForeArm',(top==='g14'||top==='regular')?.42:1.3],['ForeArm','Hand',(top==='g14'||top==='regular')?0:.73],
  ['UpLeg','Leg',bottom==='g10'?.68:1.3],['Leg','Foot',bottom==='g10'?0:.76]
 ]){
  if(!(a.includes('Arm')?top:bottom)||!limit)continue;
  const origin=point(side+a),axis=point(side+b).sub(origin);
  regions[side+a]={origin,axis:axis.divideScalar(axis.lengthSq()),limit};
 }
 const v=new V();
 model.traverse(o=>{
  if(!o.isSkinnedMesh||!o.geometry.index)return;
  const geo=o.geometry,{skinIndex,skinWeight,position}=geo.attributes;
  const names=o.skeleton.bones.map(b=>b.name.replace('mixamorig',''));
  const covered=new Uint8Array(position.count);
  for(let i=0;i<position.count;i++){
   let best=0;
   for(let k=1;k<4;k++)if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,best))best=k;
   const name=names[skinIndex.getComponent(i,best)],part=regions[name];
   if((top==='suit'||top==='shirt')&&position.getY(i)>1.575&&Math.abs(position.getX(i))<.061)continue;
   if((top==='suit'||top==='shirt')&&position.getY(i)>1.5&&position.getY(i)<1.657&&Math.abs(position.getX(i))>.061){covered[i]=1;continue;}
   if(shoes==='oxford'&&position.getY(i)<(bottom==='slacks'?.152:.097)){covered[i]=1;continue;}
   if(!part&&!/^(Hips|Spine\d*|LeftShoulder|RightShoulder)$/.test(name))continue;
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
   covered[i]=part?v.sub(part.origin).dot(part.axis)<part.limit:
    (top&&v.y>hip.y+.065&&(v.y<neck.y-.058||Math.abs(v.x-neck.x)>.074))||(bottom&&v.y<hip.y+.105);
  }
  const keep=[],a=geo.index.array;
  for(let j=0;j<a.length;j+=3)if(!(covered[a[j]]&&covered[a[j+1]]&&covered[a[j+2]]))keep.push(a[j],a[j+1],a[j+2]);
  if(keep.length!==a.length&&!geo.groups.length)geo.setIndex(keep);
 });
}
export function dress(g,p){
 const set=p.outfit;if(!set)return;
 const pattern=tailoringPatterns.get(cutFor(set));
 const items=[],active={};
 for(const slot of Object.keys(styles)){
  const id=set[slot];
  if(!valid(slot,id)||!cache.has(id))continue;
  const {rest,index}=cache.get(id),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(rest.slice(),3));
  geo.setIndex(new T.BufferAttribute(index,1));geo.computeVertexNormals();
  geo.setAttribute('restNormal',geo.attributes.normal.clone());
  const color=set[slot+'Color'];
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:/^#[a-f\d]{6}$/i.test(color)?color:slot==='top'?0xeeeae3:0x475970,side:T.DoubleSide,roughness:id==='g13'?.58:.91}));
  mesh.name='PoseFold '+id;mesh.userData={id,solver:set.solver==='xpbd'?0:1};mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  if(clothTrim.has(id))mesh.userData.fitTrim=clothTrim.get(id)(mesh,rest,index);
  items.push(mesh);g.add(mesh);active[slot]=id;
  if(id==='denim')g.userData.updateDenim=attachDenim(g,mesh);
 }
 if(pattern&&['suit','shirt'].includes(set.top))active.top=set.top;
 if(pattern&&set.bottom==='slacks')active.bottom=set.bottom;
 if(active.top||active.bottom||set.shoes==='oxford')coverage(g,{...active,shoes:set.shoes});
 if(pattern||!(['suit','shirt'].includes(set.top)||set.bottom==='slacks'))tailor(g,set,pattern);
 if(items.length){
  g.userData.outfit=items;
  g.userData.foldPhase=p.motionPose?.foldPhase;
  // Use the same pattern and contact caches that created these meshes, even across module versions.
  g.userData.poseFold=(parts,preview)=>poseClothes(g,items,parts,preview);
 }
}


// Native cloth keeps three displacement components in PoseFold bind space.
// Male A uses the original inverse binds, including chest and shoulder twist.
function nativePose(g,mesh,data,m,parts){
 const {ids,weights,n,fields}=data;
 const rest=mesh.userData.fitBase?.()||data.rest;
 const dst=clothPositions(mesh),native=m.model==='maleA';
 let transforms=m.out;
 if(native){
  let skeleton;
  g.userData.motionRig.model.traverse(o=>{if(!skeleton&&o.isSkinnedMesh)skeleton=o.skeleton;});
  const inv=g.matrixWorld.clone().invert();
  transforms=skeleton.bones.slice(0,16).map((b,i)=>inv.clone().multiply(b.matrixWorld).multiply(skeleton.boneInverses[i]).elements);
 }
 const samplesNow=parts?.length?samples(fields,parts,n*3,0):[];
 const manualDenim=mesh.userData.id==='denim'&&(!samplesNow.length||g.userData.adjustedPose);
 for(let i=0,j=0;i<n;i++,j+=3){
  let x=rest[j],y=rest[j+1],z=rest[j+2];
  for(let h=0;h<samplesNow.length;h++){
   const row=samplesNow[h],field=row[0],a=row[1],b=row[2],t=row[3],scale=row[4]*.0005;
   x+=(field[a+j]*(1-t)+field[b+j]*t)*scale;
   y+=(field[a+j+1]*(1-t)+field[b+j+1]*t)*scale;
   z+=(field[a+j+2]*(1-t)+field[b+j+2]*t)*scale;
  }
  if(native&&mesh.userData.id==='denim'&&y>.62&&y<1.05){
   // Preserve the continuous rise. Move the upper inseam with the femur
   // and release the extra length into two oblique folds below the fly.
   const smooth=T.MathUtils.smoothstep,side=x>0?1:0,offset=Math.abs(x)-.093;
   const lift=smooth(m.bend[side],.28,1.27)*smooth(Math.abs(x),.004,.065);
   const front=smooth(z,-.08,.04),h=y-.891-.38*offset;
   const ridge=t=>Math.exp(-t*t);
   z+=lift*(front*(.012*ridge((h+.04)/.022)-.006*ridge(h/.012)+.008*ridge((h-.034)/.016))-.009*(1-front)*ridge((h+.035)/.09));
   y+=.018*lift*front*ridge(h/.074);
  }
  if(manualDenim){
   // The compressed back of the knee takes up slack. Keep the tension
   // side smooth and fade each fold before it reaches the side seam.
   const side=x>0?1:0,offset=Math.abs(x)-.095;
   const flex=T.MathUtils.smoothstep(m.knee[side],.025,1.15);
   if(flex&&y>.415&&y<.68){
    const d=(y-.544+.26*offset)/.021;
    const back=1-T.MathUtils.smoothstep(z,-.103,-.032);
    z+=flex*back*(.008*Math.exp(-d*d)-.005*Math.exp(-.75*(d+1.65)**2)-.004*Math.exp(-.7*(d-1.6)**2));
   }
   if(y>.735&&y<.96&&z>-.05){
    const d=(y-.856-.34*offset)/.021;
    const fold=T.MathUtils.smoothstep(m.bend[side],.04,1)*T.MathUtils.smoothstep(z,-.05,.042);
    z+=fold*(.006*Math.exp(-.6*(d+1.55)**2)-.009*Math.exp(-d*d));
   }
  }
  if(!native){
   const t=T.MathUtils.smoothstep(y,.96,1.56);
   const arm=T.MathUtils.smoothstep(Math.abs(x),.165,.27);
   if(m.model==='bodychan'&&mesh.userData.id==='denim'){
    const back=1-T.MathUtils.smoothstep(z,-.154,-.045);
    z+=.017*back*T.MathUtils.smoothstep(y,.91,1.08);
   }
   x*=1-(.11+.05*arm)*t;
   y-=(.046+.038*t)*t;
   if(m.model==='bodykun')y+=.026*t;
   z+=.018*t-.018*T.MathUtils.smoothstep(z,-.05,.09)*(1-t);
  }
  let X=0,Y=0,Z=0;
  for(let l=i*4;l<i*4+4&&weights[l];l++){
   const r=transforms[ids[l]],w=weights[l];
   X+=w*(r[0]*x+r[4]*y+r[8]*z+r[12]);
   Y+=w*(r[1]*x+r[5]*y+r[9]*z+r[13]);
   Z+=w*(r[2]*x+r[6]*y+r[10]*z+r[14]);
  }
  if(native&&mesh.userData.id==='denim'&&y>.60&&y<1.02){
   const smooth=T.MathUtils.smoothstep,side=x>0?1:0;
   const lift=smooth(m.bend[side],.26,1.23)*smooth(Math.abs(x),.006,.059);
   if(lift){
    const {a,d,lengthSq}=m.segments[side?6:2];
    const t=((X-a.x)*d.x+(Y-a.y)*d.y+(Z-a.z)*d.z)/lengthSq;
    const u=X-a.x-t*d.x,v=Y-a.y-t*d.y,w=Z-a.z-t*d.z;
    const radius=Math.hypot(u,v,w);
    const weight=lift*smooth(t,.015,.28)*(1-smooth(t,.54,.87))*(1-smooth(y,.93,1.02));
    const crease=(t-.34+.5*(Math.abs(x)-.09))/.049;
    const relief=.008*Math.exp(-crease*crease)-.006*Math.exp(-((crease-1.4)**2));
    const push=weight*T.MathUtils.clamp(.104-.031*t+relief-radius,-.023,.036)/Math.max(.012,radius);
    X+=push*u;Y+=push*v;Z+=push*w;
   }
  }
  dst[j]=X;dst[j+1]=Y;dst[j+2]=Z;
 }
 mesh.geometry.attributes.position.needsUpdate=true;
 mesh.geometry.boundingSphere=null;
}

