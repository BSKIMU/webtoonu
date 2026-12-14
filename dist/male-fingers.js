import * as T from 'three';

// Male A has rigid hands in its GLB. Measurements in millimetres along
// the wrist, into the palm and across the fingers in the source A pose.
const chains={
 Index:[[83,-5,39],[119,0,54],[141,3,62],[161,7,65]],
 Middle:[[84,-7,11],[126,-4,17],[154,0,22],[178,5,24]],
 Ring:[[81,-3,-14],[119,0,-15],[144,4,-15],[165,8,-14]],
 Pinky:[[78,6,-37],[106,10,-38],[124,14,-37],[140,18,-36]],
 Thumb:[[10,11,29],[36,24,55],[56,36,70],[82,48,82]]
};
const smooth=T.MathUtils.smoothstep;
const narrow=(t,z)=>z-.13*smooth(t,-10,80)*(z-3);
export function rigMaleHands(model){
 const mesh=model.getObjectByName('body001')||model.children.find(o=>o.isSkinnedMesh&&o.geometry.attributes.position.count===37488);
 if(!mesh)return;
 const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
 const bones=mesh.skeleton.bones.slice(),inverses=mesh.skeleton.boneInverses.slice();
 if(bones.some(b=>b.name.endsWith('HandIndex1')))return;
 for(const side of ['Left','Right']){
  const s=side==='Left'?1:-1,wrist=bones.findIndex(b=>b.name==='mixamorig'+side+'Hand');
  const starts={};
  for(const [finger,points] of Object.entries(chains)){
   let parent=bones[wrist];
   starts[finger]=bones.length;
   for(const [i,[t,h,z]] of points.entries()){
    const b=new T.Bone();
    b.name=bones[wrist].name+finger+(i+1);
    const p=new T.Vector3(s*(565+.65*t-.76*h),1115-.76*t-.65*h,narrow(t,z)).multiplyScalar(.001);
    b.position.copy(parent.worldToLocal(p));parent.add(b);b.updateWorldMatrix(true,false);
    bones.push(b);inverses.push(b.matrixWorld.clone().invert());parent=b;
   }
  }
  for(let i=0;i<position.count;i++){
   if(skinIndex.getX(i)!==wrist)continue;
   const x=s*position.getX(i)*1000-565,y=position.getY(i)*1000-1115,z=position.getZ(i)*1000;
   const t=.65*x-.76*y,h=-.76*x-.65*y;
   position.setZ(i,narrow(t,z)*.001);
   const thumbWeight=smooth(z+h-.42*t,21,55)*smooth(h,-1,20)*smooth(z,21,43)*(1-smooth(t,84,95));
   const thumb=thumbWeight>0&&z>30&&h>0;
   const finger=thumb?'Thumb':z>28+.21*(t-90)?'Index':z>-.8+.038*(t-90)?'Middle':z>-27?'Ring':'Pinky';
   const joints=chains[finger];
   const distance=thumb?.55*t+.42*h+.52*(z-24):t;
   const pivots=thumb?[19,43,69]:joints.map(p=>p[0]);
   const joint=distance>pivots[2]-8?2:distance>pivots[1]-8?1:0;
   const radius=thumb?11:joint?8:13;
   const blend=smooth(distance,pivots[joint]-radius,pivots[joint]+radius);
   if(!blend&&!joint)continue;
   const index=starts[finger]+joint;
   const influence=thumb?thumbWeight:1;
   skinIndex.setXYZW(i,joint?index-1:wrist,index,wrist,0);
   skinWeight.setXYZW(i,(1-blend)*influence,blend*influence,1-influence,0);
  }
 }
 smoothKnuckles(mesh.geometry);
 mesh.bind(new T.Skeleton(bones,inverses),mesh.bindMatrix.clone());
}

// Average across welded UV boundaries so the thumb web bends continuously.
function smoothKnuckles(geometry){
 const {position:p,skinIndex:ids,skinWeight:weights}=geometry.attributes;
 const groups=new Map(),lookup=[];
 for(let i=0;i<p.count;i++){
  if(Math.abs(p.getX(i))<.51)continue;
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join(',');
  if(!groups.has(key)){
   const w=new Map();
   for(let k=0;k<4;k++)if(weights.getComponent(i,k)>0){
    const bone=ids.getComponent(i,k);
    w.set(bone,(w.get(bone)||0)+weights.getComponent(i,k));
   }
   groups.set(key,{w,near:new Set(),vertices:[]});
  }
  lookup[i]=groups.get(key);lookup[i].vertices.push(i);
 }
 const idx=geometry.index.array;
 for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
  const a=lookup[idx[i+j]],b=lookup[idx[i+(j+1)%3]];
  if(a&&b){a.near.add(b);b.near.add(a);}
 }
 for(let pass=0;pass<3;pass++){
  for(const g of groups.values()){
   const next=new Map();
   for(const [id,w] of g.w)next.set(id,w*.45);
   for(const other of g.near)for(const [id,w] of other.w)next.set(id,(next.get(id)||0)+w*.55/g.near.size);
   g.next=next;
  }
  for(const g of groups.values())g.w=g.next;
 }
 for(const g of groups.values()){
  const entries=[...g.w].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const sum=entries.reduce((s,p)=>s+p[1],0);
  for(const i of g.vertices)for(let k=0;k<4;k++){
   ids.setComponent(i,k,entries[k]?.[0]??0);
   weights.setComponent(i,k,(entries[k]?.[1]??0)/sum);
  }
 }
}
