import {BufferAttribute,Matrix4,Vector3} from 'three';

// Figure-local surface data. Keep the original draw order and skinning intact.
const surfaces=new WeakMap();
function surface(mesh,detail=false){
 let s=surfaces.get(mesh);
 if(s)return s;
 const geo=mesh.geometry,idx=geo.index.array,bind=geo.attributes.position.array;
 const pos=mesh.isSkinnedMesh?new Float64Array(bind.length):bind;
 const order=Uint32Array.from({length:idx.length/3},(_,i)=>3*i);
 const centers=new Float32Array(idx.length);
 for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++)
  centers[i+k]=bind[idx[i]*3+k]+bind[idx[i+1]*3+k]+bind[idx[i+2]*3+k];
 function split(first,end){
  const n={active:true,first,end,left:null,right:null,x:0,y:0,z:0,X:0,Y:0,Z:0};
  if(end-first<7)return n;
  let axis=0,span=-1,pivot=0;
  for(let k=0;k<3;k++){
   let lo=Infinity,hi=-Infinity;
   for(let j=first;j<end;j++){const v=centers[order[j]+k];lo=Math.min(lo,v);hi=Math.max(hi,v);}
   if(hi-lo>span){span=hi-lo;axis=k;pivot=(hi+lo)*.5;}
  }
  // A spatial partition needs no full sort at each level of the tree.
  let mid=first;
  for(let j=first;j<end;j++)if(centers[order[j]+axis]<pivot){
   const t=order[mid];order[mid++]=order[j];order[j]=t;
  }
  if(Math.min(mid-first,end-mid)<(end-first)/16)mid=(first+end)>>>1;
  n.left=split(first,mid);n.right=split(mid,end);return n;
 }
 s={mesh,idx,pos,order,boxes:new Float32Array(idx.length*2),root:split(0,order.length)};
 // Coverage has already removed the body under the garment. The immutable
 // visible index set is restored before every pose, including backward seeks.
 if(mesh.isSkinnedMesh)s.used=Uint32Array.from(new Set(idx));
 if(!mesh.isSkinnedMesh&&!detail){
  const ring=Array.from({length:bind.length/3},()=>[]);
  for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
   const j=idx[i+k];ring[j].push(idx[i+(k+1)%3],idx[i+(k+2)%3]);
  }
  Object.assign(s,{dirty:new Uint8Array(ring.length),cuts:new Map(),ring,delta:new Float32Array(pos.length),depth:new Float32Array(ring.length),touched:[],scratch:new Float32Array(pos.length)});
 }
 surfaces.set(mesh,s);return s;
}
function skin(s,inverse){
 const {mesh:o,pos}=s,{bones,boneInverses}=o.skeleton;
 const {skinIndex,skinWeight,position}=o.geometry.attributes;
 const transforms=s.transforms??=bones.map(()=>new Matrix4());
 for(let i=0;i<bones.length;i++)transforms[i].multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]).multiply(o.bindMatrix);
 for(let h=0;h<s.used.length;h++){
  const i=s.used[h],j=i*3;
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  let X=0,Y=0,Z=0;
  for(let k=0;k<4;k++){
   const w=skinWeight.getComponent(i,k);if(!w)continue;
   const m=transforms[skinIndex.getComponent(i,k)].elements;
   X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);
   Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);
   Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
  }
  pos[j]=X;pos[j+1]=Y;pos[j+2]=Z;
 }
}
function refit(s,n=s.root){
 const a=n.left,b=n.right;
 if(a){
  refit(s,a);refit(s,b);
  n.active=a.active||b.active;if(!n.active)return;
  n.x=Math.min(a.x,b.x);n.X=Math.max(a.X,b.X);
  n.y=Math.min(a.y,b.y);n.Y=Math.max(a.Y,b.Y);
  n.z=Math.min(a.z,b.z);n.Z=Math.max(a.Z,b.Z);
 }else{
  let x=Infinity,y=x,z=x,X=-x,Y=-x,Z=-x;
  const {pos:p,idx,order}=s;
  if(s.local){
   n.active=false;
   for(let j=n.first;j<n.end;j++){
    const t=order[j];
    if(s.dirty[idx[t]]||s.dirty[idx[t+1]]||s.dirty[idx[t+2]]){n.active=true;break;}
   }
   if(!n.active)return;
  }else n.active=true;
  for(let j=n.first;j<n.end;j++){
   const t=order[j];
   const i=3*idx[t],l=3*idx[t+1],k=3*idx[t+2],r=s.boxes,o=t*2;
   x=Math.min(x,r[o]=Math.min(p[i],p[k],p[l]));X=Math.max(X,r[o+3]=Math.max(p[i],p[k],p[l]));
   y=Math.min(y,r[o+1]=Math.min(p[i+1],p[k+1],p[l+1]));Y=Math.max(Y,r[o+4]=Math.max(p[i+1],p[k+1],p[l+1]));
   z=Math.min(z,r[o+2]=Math.min(p[i+2],p[k+2],p[l+2]));Z=Math.max(Z,r[o+5]=Math.max(p[i+2],p[k+2],p[l+2]));
  }
  n.x=x;n.y=y;n.z=z;n.X=X;n.Y=Y;n.Z=Z;
 }
}
const v=()=>new Vector3();
const A=v(),B=v(),C=v(),D=v(),E=v(),F=v(),ab=v(),ac=v(),de=v(),df=v(),normal=v(),other=v(),tmp=v(),cross=v(),u=v(),w=v();
function edge(a,b,o,e,f){
 tmp.subVectors(b,a);cross.crossVectors(tmp,f);
 const det=e.dot(cross);
 if(Math.abs(det)<1e-16)return false;
 u.subVectors(a,o);
 const i=u.dot(cross)/det;if(i<0||i>1)return false;
 w.crossVectors(u,e);
 const j=tmp.dot(w)/det;if(j<0||i+j>1)return false;
 const t=f.dot(w)/det;return t>=0&&t<=1;
}
// Project the moving face along the outward normal of the obstacle.
// Shared vertices receive one correction per iteration, independent of valence.
function test(s,t,h,k){
 const p=s.pos,q=h.pos,i=s.idx,j=h.idx;
 A.fromArray(p,3*i[t]);B.fromArray(p,3*i[t+1]);C.fromArray(p,3*i[t+2]);
 D.fromArray(q,3*j[k]);E.fromArray(q,3*j[k+1]);F.fromArray(q,3*j[k+2]);
 normal.crossVectors(de.subVectors(E,D),df.subVectors(F,D));
 const base=D.dot(normal),a=A.dot(normal)-base,b=B.dot(normal)-base,c=C.dot(normal)-base;
 if(a>0&&b>0&&c>0||a<0&&b<0&&c<0)return;
 other.crossVectors(ab.subVectors(B,A),ac.subVectors(C,A));
 const l=A.dot(other),d=D.dot(other)-l,e=E.dot(other)-l,f=F.dot(other)-l;
 if(d>0&&e>0&&f>0||d<0&&e<0&&f<0)return;
 if(!(edge(A,B,D,de,df)||edge(B,C,D,de,df)||edge(C,A,D,de,df)||
      edge(D,E,A,ab,ac)||edge(E,F,A,ab,ac)||edge(F,D,A,ab,ac)))return;
 const length=normal.length();if(length<1e-12)return;
 normal.multiplyScalar(1/length);
 if(s.finishing){
  // Match PoseFold's guard: preserve the sewn surface and mask only
  // intersecting underlying body triangles for this pose.
  if(h.guard){
   h.guard.push(k,j[k+1],j[k+2]);j[k+2]=j[k+1]=j[k];return;
  }
  if(!s.cuts.has(t))s.cuts.set(t,[]);
  s.cuts.get(t).push({order:h.sequence*10000000+k,n:normal.clone(),limit:normal.dot(D)+.00018});
  return;
 }
 for(let r=0;r<3;r++){
  const vertex=i[t+r],depth=.0025-(r===0?a:r===1?b:c)/length;
  if(depth<=s.depth[vertex])continue;
  if(!s.depth[vertex])s.touched.push(vertex);
  s.depth[vertex]=depth;
  normal.toArray(s.delta,3*vertex);
 }
}
function collide(s,h,a=s.root,b=h.root){
 if(!a.active||a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z)return;
 if(a.left&&(!b.left||a.end-a.first>b.end-b.first)){
  collide(s,h,a.left,b);collide(s,h,a.right,b);
 }else if(b.left){
  collide(s,h,a,b.left);collide(s,h,a,b.right);
 }else{
  const x=s.boxes,y=h.boxes;
  for(let i=a.first;i<a.end;i++){
   const t=s.order[i]*2;
   if(x[t]>b.X||x[t+1]>b.Y||x[t+2]>b.Z||x[t+3]<b.x||x[t+4]<b.y||x[t+5]<b.z)continue;
   for(let j=b.first;j<b.end;j++){
    const k=h.order[j]*2;
    if(x[t]>y[k+3]||x[t+1]>y[k+4]||x[t+2]>y[k+5]||x[t+3]<y[k]||x[t+4]<y[k+1]||x[t+5]<y[k+2])continue;
    test(s,t/2,h,k/2);
   }
  }
 }
}
function project(s){
 const {depth,delta,ring,pos,touched,scratch}=s;
 s.dirty.fill(0);s.local=true;
 for(const i of touched){
  s.dirty[i]=1;const d=Math.min(depth[i],.008);
  for(let k=3*i;k<3*i+3;k++)delta[k]*=d;
 }
 // Spread contact into adjacent material to avoid sharp spikes.
 for(const i of touched)for(const j of ring[i]){
  s.dirty[j]=1;const f=.7/ring[j].length;
  for(let k=0;k<3;k++)scratch[3*j+k]+=f*delta[3*i+k];
 }
 for(const i of touched)for(const j of ring[i]){
  for(let k=3*j;k<3*j+3;k++){pos[k]+=scratch[k]*(depth[j]?.28:1);scratch[k]=0;}
 }
 for(const i of touched){
  for(let k=3*i;k<3*i+3;k++)pos[k]+=delta[k];
  depth[i]=0;
 }
 touched.length=0;
}

// Keep the exterior of a face where two shells still meet (e.g. inside a
// folded cuff). Clip at the contact planes instead of dropping entire faces.
// The cut belongs to this rendered pose only. Reuse the full sewn surface
// on the next solve, including when the user seeks backwards.
function trim(s){
 const {mesh,pos,idx,cuts}=s,geo=mesh.geometry;
 if(!cuts.size&&!s.draw)return;
 let capacity=0;
 for(const planes of cuts.values())capacity+=3+planes.length;
 if(!s.draw||geo.attributes.position.array.length<pos.length+3*capacity){
  const extra=Math.max(2048,Math.ceil(idx.length/6),2*capacity);
  const positions=new Float32Array(pos.length+3*extra);
  const draw=new Uint32Array(idx.length+3*extra);
  geo.dispose();
  geo.setAttribute('position',new BufferAttribute(positions,3));
  geo.setAttribute('normal',new BufferAttribute(new Float32Array(positions.length),3));
  geo.setIndex(new BufferAttribute(draw,1));
  s.draw=draw;
 }
 const draw=s.draw,points=geo.attributes.position.array;
 const varyings=[];
 for(const name of ['uv','color']){
  let attr=geo.attributes[name];
  if(!attr)continue;
  if(attr.count<points.length/3){
   const values=new Float32Array(points.length/3*attr.itemSize);
   values.set(attr.array);
   geo.setAttribute(name,attr=new BufferAttribute(values,attr.itemSize));
  }
  varyings.push(attr);
 }
 points.set(pos);
 let next=pos.length/3,count=0;
 let cursor=0;
 for(const i of [...cuts.keys()].sort((a,b)=>a-b)){
  draw.set(idx.subarray(cursor,i),count);
  count+=i-cursor;cursor=i+3;
  const planes=cuts.get(i);
  let poly=[idx[i],idx[i+1],idx[i+2]].map((index,k)=>({index,p:v().fromArray(pos,3*index),weights:v().setComponent(k,1)}));
  for(const plane of planes.sort((a,b)=>a.order-b.order)){
   const result=[];
   for(let k=0;k<poly.length;k++){
    const a=poly[k],b=poly[(k+1)%poly.length];
    const d=plane.n.dot(a.p)-plane.limit,e=plane.n.dot(b.p)-plane.limit;
    if(d>=0)result.push(a);
    if((d<0)!==(e<0)){
     const t=d/(d-e);
     result.push({p:a.p.clone().lerp(b.p,t),weights:a.weights.clone().lerp(b.weights,t)});
    }
   }
   poly=result;
   if(poly.length<3)break;
  }
  if(poly.length<3)continue;
  if(next+poly.length>points.length/3||count+3*(poly.length-2)>draw.length-(idx.length-i-3))throw Error('PoseFold contact buffer overflow');
  for(const corner of poly)if(corner.index===undefined){
   corner.index=next++;corner.p.toArray(points,corner.index*3);
   for(const {array,itemSize:n} of varyings)for(let k=0;k<n;k++){
    const {x,y,z}=corner.weights;
    array[corner.index*n+k]=x*array[idx[i]*n+k]+y*array[idx[i+1]*n+k]+z*array[idx[i+2]*n+k];
   }
  }
  for(let j=2;j<poly.length;j++){
   draw[count++]=poly[0].index;draw[count++]=poly[j-1].index;draw[count++]=poly[j].index;
  }
 }
 draw.set(idx.subarray(cursor),count);
 count+=idx.length-cursor;
 draw.fill(0,count);
 for(let k=3*next;k<points.length;k++)points[k]=pos[k%3];
 geo.index.count=count;geo.attributes.position.count=geo.attributes.normal.count=next;
 geo.setDrawRange(0,count);geo.index.needsUpdate=true;
 geo.attributes.position.needsUpdate=true;
 if(cuts.size)for(const attr of varyings)attr.needsUpdate=true;
 cuts.clear();
}
export function clothPositions(mesh){
 return surfaces.get(mesh)?.pos||mesh.geometry.attributes.position.array;
}

function restoreGuard(s){
 s.guard??=[];
 if(s.guard.length)s.mesh.geometry.index.needsUpdate=true;
 for(let i=s.guard.length-3;i>=0;i-=3){
  s.idx[s.guard[i]+1]=s.guard[i+1];s.idx[s.guard[i]+2]=s.guard[i+2];
 }
 s.guard.length=0;
}
// Sync previously clipped attribute buffers after every preview deformation.
// Skin only the nape during playback. Reuse the original index buffer so
// any residual guard can be restored by the full solver on freeze.
function nape(s){
 if(s.nape)return s.nape;
 const a=s.mesh.geometry.attributes.position,used=new Set();
 const order=s.order.filter(t=>{
  const i=s.idx[t];
  if(Math.abs(a.getX(i))>.118||a.getY(i)<1.46||a.getY(i)>1.72||a.getZ(i)>.025)return false;
  used.add(i);used.add(s.idx[t+1]);used.add(s.idx[t+2]);return true;
 });
 function split(first,end){
  const mid=(first+end)>>>1;
  return end-first<8?{first,end}:{first,end,left:split(first,mid),right:split(mid,end)};
 }
 return s.nape={...s,order,used:Uint32Array.from(used),root:split(0,order.length)};
}
export function previewSurfaces(g){
 const reset=o=>{
  const s=surfaces.get(o);
  if(s?.guard)restoreGuard(s);
  if(s?.draw)trim(s);
 };
 g.userData.motionRig.model.traverse(reset);
 g.userData.outfit.forEach(reset);
 g.userData.denimMeshes?.forEach(reset);
 if(g.userData.baseModel!=='maleA')return;
 const tee=g.userData.outfit.find(o=>o.userData.id==='regular');
 const body=g.userData.motionRig.model.getObjectByName('body001');
 if(!tee||!body)return;
 const s=surface(tee),h=surface(body);
 restoreGuard(h);
 const neck=nape(h);
 skin(neck,g.matrixWorld.clone().invert());refit(neck);
 // Move the sewn surface first. Merely hiding crossing triangles leaves
 // visible islands of skin inside a tight neckline during takeoff.
 s.local=false;refit(s);
 for(let step=0;step<=5;step++){
  s.finishing=step===5;
  collide(s,neck);
  if(!s.touched.length)break;
  project(s);refit(s);
 }
 if(h.guard.length)body.geometry.index.needsUpdate=true;
}
export function finishDenim(g,top){
 const skin=[];
 g.userData.motionRig.model.traverse(o=>{if(surfaces.has(o))skin.push(surfaces.get(o));});
 const shirt=top&&surface(top);
 if(shirt){shirt.local=false;shirt.finishing=true;refit(shirt);}
 for(const mesh of g.userData.denimMeshes){
  const s=surface(mesh,true);
  restoreGuard(s);s.finishing=true;refit(s);
  if(shirt)collide(shirt,s);
  for(const body of skin)collide(s,body);
  if(s.guard.length)mesh.geometry.index.needsUpdate=true;
 }
 for(const s of skin)if(s.guard.length)s.mesh.geometry.index.needsUpdate=true;
}
export function resolveContacts(g,items,passes=5){
 const inverse=g.matrixWorld.clone().invert(),obstacles=[];
 g.userData.motionRig.model.traverse(o=>{
  if(!o.isSkinnedMesh||!o.geometry.index?.count)return;
  const s=surface(o);
  restoreGuard(s);
  skin(s,inverse);refit(s);obstacles.push(s);
 });
 for(let i=items.length-1;i>=0;i--){
  const s=surface(items[i]);s.local=false;refit(s);
  for(let step=0;step<=passes;step++){
   s.finishing=step===passes;
   for(const [order,h] of obstacles.entries()){h.sequence=order;collide(s,h);}
   if(!s.touched.length)break;
   project(s);refit(s);
  }
  if(g.userData.denimMeshes&&i===0&&items.length===2)s.cuts.clear();else trim(s);
  obstacles.push(s);
 }
 for(const h of obstacles)if(h.guard?.length)h.mesh.geometry.index.needsUpdate=true;
}
