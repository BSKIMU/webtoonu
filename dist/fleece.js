// Shared garment IDs for the atlas and saved Male A cuts.
import * as T from 'three';
export const fleece={top:'ziphood',bottom:'widejersey',shoes:'canvas',topColor:'#464c3e',bottomColor:'#464c3e',shoeColor:'#efefec',solver:'nedo'};
export const fit={height:0,depth:0,width:0};
export const raisedFleece={...fleece,top:'zipraised'};
export async function loadFleece(raised=false){
 const {loadOutfit}=await import('./posefold.js');
 await loadOutfit(raised?raisedFleece:fleece);
}
// Lock the grain to bind space so it cannot slide as the sleeve bends.
let cotton;
function knit(){
 if(cotton)return cotton;
 const bytes=new Uint8Array(256*256*4);
 let seed=1777;
 for(let i=0;i<65536;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const x=(i%256)*Math.PI/4,y=(i>>8)*Math.PI/3.2;
  const c=Math.round(232+10*Math.cos(x+.76*Math.sin(y))+4*Math.sin(2*y)+18*(seed/4294967296-.5));
  bytes.set([c,c,c,255],4*i);
 }
 cotton=new T.DataTexture(bytes,256,256);
 cotton.wrapS=cotton.wrapT=T.RepeatWrapping;
 cotton.magFilter=T.LinearFilter;cotton.minFilter=T.LinearMipmapLinearFilter;
 cotton.generateMipmaps=true;cotton.needsUpdate=true;
 return cotton;
}
// Bind trim to triangles on the actual sewn panels, not to separate bones.
export function trims(mesh,rest,tri){
 const up=mesh.userData.id==='zipraised',upper=up||mesh.userData.id==='ziphood',count=rest.length/3;
 const hoodStart=19040;
 const source=rest,scaled=source.slice(),ramp=T.MathUtils.smoothstep;
 let previous='';
 mesh.userData.fitBase=()=>{
  const stamp=[fit.height,fit.depth,fit.width].join(',');
  if(stamp===previous)return scaled;
  previous=stamp;
  for(let j=0;j<rest.length;j+=3){
   const x=source[j],y=source[j+1],z=source[j+2];
   if(upper){
    const hood=j/3>=hoodStart?ramp(y,1.45,1.57)*ramp(-z,.153,.27):0;
    scaled[j+1]=y+.001*fit.height*(up?.4*ramp(y,1.8,1.94):hood*ramp(y,1.5,1.73));
    scaled[j+2]=z-.001*fit.depth*(up&&j/3>=hoodStart?.45*ramp(-z,.10,.19):hood);
   }else scaled[j]=x+.0005*fit.width*(1-ramp(y,.13,.5))*Math.sign(x)*(Math.abs(x)-.107)/.096;
  }
  return scaled;
 };
 if(upper){
  const colors=new T.BufferAttribute(new Float32Array(rest.length),3);
  const start=hoodStart;
  for(let i=0;i<count;i++){
   const x=Math.abs(rest[3*i]),y=rest[3*i+1];
   const cuff=x>.34&&((x-.202)*.634+(1.535-y)*.773)>.496;
   let light=(x<.25&&y<1.045)||cuff?.74:1;
   if(i>=start){
    const row=Math.floor((i-start)/121),col=(i-start)%121;
    light=row<8?.56:row===17?.76:row===16?1.07:1;
    if(col===60)light*=.85;
    if(up)light=i>=start+(count-start)/2?.58:1-.09*(1-ramp(x,0,.008));
   }
   colors.setXYZ(i,light,light,light);
  }
  if(up){
   // The face opening is the join between outer and inner triangles.
   const inside=start+(count-start)/2;
   const lip=new Set(),band=new Set();
   for(let j=0;j<tri.length;j+=3){
    const [a,b,c]=tri.subarray(j,j+3);
    if(Math.min(a,b,c)<inside&&Math.max(a,b,c)>=inside)
     for(const k of [a,b,c])if(k<inside)lip.add(k);
   }
   for(let j=0;j<tri.length;j+=3){
    const [a,b,c]=tri.subarray(j,j+3);
    if(lip.has(a)||lip.has(b)||lip.has(c))for(const k of [a,b,c])if(k<inside&&!lip.has(k))band.add(k);
   }
   for(const k of lip)colors.setXYZ(k,1.08,1.08,1.08);
   for(const k of band)colors.setXYZ(k,.83,.83,.83);
  }
  mesh.geometry.setAttribute('color',colors);
  mesh.material.vertexColors=true;
 }
 const uv=new T.BufferAttribute(new Float32Array(2*count),2);
 for(let i=0;i<count;i++){
  const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2];
  const rib=upper&&((Math.abs(x)<.25&&y<1.045)||(Math.abs(x)>.34&&y<1.17));
  uv.setXY(i,(x+.61*z)/(rib?.098:.049),(y-.27*z)/.052);
 }
 mesh.geometry.setAttribute('uv',uv);
 mesh.material.map=knit();mesh.material.bumpMap=cotton;mesh.material.bumpScale=.00012;
 // Relax compressed triangles at the elbow and overlap without spreading
 // the wrist or the anchored neck. Keep the outside of the bent elbow full.
 // Blend out the procedural ease as the reviewed gait samples take over.
 const extra=parts=>Array.isArray(parts)?Math.max(0,1-parts.reduce((w,p)=>w+(['walk','run'].includes(p.name)?p.k:0),0)):1;
 if(upper){
  const links=Array.from({length:hoodStart},()=>new Set());
  for(let j=0;j<tri.length&&tri[j]<hoodStart;j+=3){
   for(let k=0;k<3;k++){
    const a=tri[j+k],b=tri[j+(k+1)%3];
    links[a].add(3*b);links[b].add(3*a);
   }
  }
  const area=[];
  for(let i=0;i<hoodStart;i++){
   const j=3*i,x=Math.abs(rest[j]),y=rest[j+1],t=(x-.202)*.634+(1.535-y)*.773;
   const elbow=ramp(x,.245,.30)*ramp(t,.115,.255)*(1-ramp(t,.36,.465));
   const waist=(1-ramp(x,.196,.286))*ramp(y,1.012,1.052)*(1-ramp(y,1.17,1.34));
   if((elbow||waist)&&links[i].size)area.push([j,[...links[i]],elbow,waist]);
  }
  const tmp=new Float32Array(hoodStart*3);
  mesh.userData.relaxFolds=(v,m,parts)=>{
   const manual=extra(parts);
   const lift=m.bend.map(b=>manual*(.072*ramp(b,.21,1.1)+.047*ramp(b,1.1,1.66)));
   if(lift[0]||lift[1])for(let j=0;j<tmp.length;j+=3){
    const x=rest[j],y=rest[j+1];
    if(y>1.36||Math.abs(x)>.29)continue;
    const t=ramp(x,-.09,.09);
    const h=(lift[0]*(1-t)+lift[1]*t)*ramp(rest[j+2],-.094,.065)*(1-ramp(y,1.05,1.36))*(1-ramp(Math.abs(x),.19,.29));
    for(let c=0;c<3;c++)v[j+c]+=h*(m.up.getComponent(c)+.16*m.front.getComponent(c));
   }
   // Ease the sleeve crown down along the torso. Release the ease as the
   // upper arm approaches horizontal, keeping the underarm bridge full.
   for(const k of [0,4]){
    const s=k?1:-1,{a,d,lengthSq}=m.segments[k];
    const angle=d.dot(m.up)/Math.sqrt(lengthSq);
    const down=ramp(-angle,.25,.92),raise=manual*ramp(angle,-.36,.8);
    for(let j=0;j<tmp.length;j+=3){
     const x=s*rest[j],y=rest[j+1];
     if(x<.108||y<1.2)continue;
     const dx=v[j]-a.x,dy=v[j+1]-a.y,dz=v[j+2]-a.z;
     const height=dx*m.up.x+dy*m.up.y+dz*m.up.z;
     const lateral=s*(dx*m.right.x+dy*m.right.y+dz*m.right.z);
     const crown=ramp(height,-.213,-.032)*ramp(x,.11,.219);
     const pull=down*(crown*(.007+.019*ramp(lateral,-.012,.088))-.009*ramp(lateral,-.04,.043)*ramp(x,.197,.28)*(1-ramp(height,-.205,-.058)));
     const drop=crown*(.006+.012*down)*ramp(height,-.08,.044)
      -.042*raise*ramp(x,.11,.202)*(1-ramp(x,.238,.37))*ramp(y,1.2,1.35)*(1-ramp(y,1.39,1.55));
     for(let c=0;c<3;c++)v[j+c]-=s*pull*m.right.getComponent(c)+drop*m.up.getComponent(c);
    }
   }
   const flex=[0,4].map(k=>ramp(1-m.segments[k].d.dot(m.segments[k+1].d)/Math.sqrt(m.segments[k].lengthSq*m.segments[k+1].lengthSq),.05,1.15));
   const bend=ramp(Math.max(...m.bend),.05,.7);
   for(let pass=0;pass<2;pass++){
    tmp.set(v.subarray(0,tmp.length));
    for(const [j,near,elbow,waist] of area){
     const strength=elbow*(.09+.45*flex[rest[j]<0?0:1])+waist*(.13+.26*bend);
     for(let c=0;c<3;c++){
      let total=0;
      for(const r of near)total+=tmp[r+c];
      v[j+c]+=strength*(total/near.length-tmp[j+c]);
     }
    }
   }
  };
 }else{
  // Keep the outside of the knee round when two bone weights compress it.
  const knees=[];
  for(let j=0;j<rest.length;j+=3){
   const w=1-ramp(Math.abs(rest[j+1]-.526),.045,.163);
   if(w)knees.push([j,rest[j]>0?1:0,w]);
  }
  mesh.userData.relaxFolds=(v,m,parts)=>{
   const manual=extra(parts);
   if(!manual)return;
   const flex=m.knee.map(k=>manual*ramp(k,.13,1.4));
   if(!flex[0]&&!flex[1])return;
   for(const [j,side,w] of knees){
    const knee=m.segments[side?7:3].a;
    const x=v[j]-knee.x,y=v[j+1]-knee.y,z=v[j+2]-knee.z;
    const radius=Math.sqrt(x*x+y*y+z*z);
    if(radius>=.087||radius<.001)continue;
    const push=w*flex[side]*Math.min(.026,.087-radius)/radius;
    v[j]+=x*push;v[j+1]+=y*push;v[j+2]+=z*push;
   }
  };
 }
 const cells=new Map(),parts=[],hoodFaces=[];
 const faces=[];
 const key=(x,y)=>x+1000*y;
 for(let j=0;j<tri.length;j+=3){
  const a=3*tri[j],b=3*tri[j+1],c=3*tri[j+2];
  const x=rest[a],y=rest[a+1],dx=rest[b]-x,dy=rest[b+1]-y,ex=rest[c]-x,ey=rest[c+1]-y;
  const det=dx*ey-dy*ex;
  if(upper&&a/3>=hoodStart){
   if(Math.abs(x)<.095&&y<1.70&&rest[a+2]>.015&&Math.abs(det)>1e-11&&
      (!up||Math.max(a,b,c)/3<hoodStart+(count-hoodStart)/2))
    hoodFaces.push({a,b,c,x,y,dx,dy,ex,ey,det});
   continue;
  }
  if(Math.abs(det)<1e-10||Math.abs(x)>.245||y<.71||y>1.61)continue;
  const face={a,b,c,x,y,dx,dy,ex,ey,det};
  faces.push(face);
  for(let i=Math.floor(40*(x+Math.min(0,dx,ex)));i<=Math.floor(40*(x+Math.max(0,dx,ex)));i++)
   for(let k=Math.floor(40*(y+Math.min(0,dy,ey)));k<=Math.floor(40*(y+Math.max(0,dy,ey)));k++){
    const id=key(i,k);if(!cells.has(id))cells.set(id,[]);cells.get(id).push(face);
   }
 }
 function anchor(x,y,back,hood=false){
  let best=-Infinity,hit;
  for(const {a,b,c,x:X,y:Y,dx,dy,ex,ey,det} of hood?hoodFaces:cells.get(key(Math.floor(x*40),Math.floor(y*40)))||[]){
   const u=((x-X)*ey-(y-Y)*ex)/det,v=(dx*(y-Y)-dy*(x-X))/det;
   if(u<-.0001||v<-.0001||u+v>1.0001)continue;
   const z=(1-u-v)*rest[a+2]+u*rest[b+2]+v*rest[c+2],score=back?-z:z;
   if(score<0)continue;
   if(score>best){best=score;hit=[a,b,c,1-u-v,u,v];}
  }
  if(hit)return hit;
  let dist=Infinity,k=0;
  for(const {a} of hood?hoodFaces:faces){
   const d=(rest[a]-x)**2+(rest[a+1]-y)**2;
   if(d<dist&&(back?rest[a+2]<0:rest[a+2]>0)){k=a;dist=d;}
  }
  return [k,k,k,1,0,0];
 }
 function panel(name,n,m,tint,form,back=false,metal=false){
  const idx=[],links=[];
  for(let v=0;v<=m;v++)for(let u=0;u<=n;u++){
   const [x,y,d]=form(u/n,v/m),i=links.length;
   links.push([...anchor(x,y,back,name==='eyelet'),d]);
   if(u<n&&v<m)idx.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1);
  }
  attach(name,idx,links,tint,metal);
 }
 function attach(name,idx,links,tint,metal=false){
  const geo=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(links.length*3),3);
  geo.setIndex(idx);geo.setAttribute('position',a);
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,color:metal?0x95978e:mesh.material.color.clone().multiplyScalar(tint),roughness:metal?.37:.93,metalness:metal?.57:0});
  const obj=new T.Mesh(geo,mat);obj.name='PoseFold '+name;obj.frustumCulled=false;mesh.add(obj);
  parts.push({geo,links,a,cord:name==='drawcord',kind:name});
 }
 // Clip a thin topstitch strip to the original triangles. The two edges
 // share the cloth's barycentric deformation even on the back of the arm.
 function seam(name,level,width,tint){
  const idx=[],links=[],levels=Array.from({length:count},(_,i)=>level(Math.abs(rest[3*i]),rest[3*i+1],rest[3*i+2]));
  for(let j=0;j<tri.length;j+=3){
   const ids=[tri[j],tri[j+1],tri[j+2]];
   if(upper&&ids[0]>=hoodStart)continue;
   if(name==='shoulder seam'&&ids.every(i=>rest[3*i+1]<1.361))continue;
   let poly=ids.map((id,k)=>[levels[id],+(k===0),+(k===1),+(k===2)]);
   for(const sign of [1,-1]){
    const clip=[];
    for(let k=0;k<poly.length;k++){
     const a=poly[k],b=poly[(k+1)%poly.length],d=sign*a[0]-width,h=sign*b[0]-width;
     if(d<=0)clip.push(a);
     if((d<=0)!==(h<=0))clip.push(a.map((x,i)=>x+(b[i]-x)*d/(d-h)));
    }
    poly=clip;
    if(poly.length<3)break;
   }
   if(poly.length<3)continue;
   const start=links.length;
   for(const [,a,b,c] of poly)links.push([3*ids[0],3*ids[1],3*ids[2],a,b,c,.00095]);
   for(let i=2;i<poly.length;i++)idx.push(start,start+i-1,start+i);
  }
  attach(name,idx,links,tint);
 }
 if(upper){
  seam('shoulder seam',(x,y,z)=>y-1.62+1.19*(x-.098)-.31*(z+.04),.0012,.68);
  seam('waist rib',(x,y)=>x<.247?y-1.044:.09,.0016,.58);
  seam('waist stitch',(x,y)=>x<.247?y-1.051:.09,.00085,.73);
  seam('cuff seam',(x,y)=>x<.35?-.08:(x-.202)*.634+(1.535-y)*.773-.496,.001,.63);
  seam('waist coverstitch',(x,y)=>x<.247?y-1.055:.09,.00062,.84);
  seam('waist return',(x,y)=>x<.247?y-1.004:.09,.00085,.60);
  for(const at of [.486,.49,.544])seam('cuff stitch',(x,y)=>x<.35?-.08:(x-.202)*.634+(1.535-y)*.773-at,.00072,.74);
  for(const s of [-1,1]){
   const pocket=(u,v)=>[s*(.009+u*(.154-.056*T.MathUtils.smoothstep(v,.27,1))),1.054+v*.231,.0035+.007*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)];
   panel('pocket',24,24,.91,(u,v)=>s>0?pocket(u,v):pocket(1-u,v));
   panel('pocket top',25,3,.79,(u,v)=>{const [x,y]=pocket(u,1-.018*v);return [x,y,.005+.0008*Math.sin(v*Math.PI)]});
   panel('pocket seam',3,18,.77,(u,v)=>{const [x,y]=pocket(1-u*.018,v*.29);return [x,y,.005]});
   panel('welt',3,16,.71,(u,v)=>{const [x,y]=pocket(1-u*.046,.26+.74*v);return [x,y,.005+.0015*Math.sin(u*Math.PI)]});
  }
  panel('zip tape',6,106,.46,(u,v)=>[(u-.5)*.017,1.009+.589*v,.005]);
  for(const s of [-1,1]){
   panel('zip stitch',2,104,.82,(u,v)=>[s*(.0065+.0009*u),1.010+.585*v,.0057]);
   panel('zip teeth',4,504,1,(u,v)=>{
    const h=(1+Math.cos(252*Math.PI*v+s*1.57))*.5;
    return [s*(.0028-u*(.002+.0014*h)),1.011+.582*v,.0055+.0018*h];
   },false,true);
   const y0=up?1.649:1.638,x0=(up?.049:.043)*s,length=s>0?.249:.215;
   const root=anchor(x0,y0,false,true);
   if(root[0]<3*hoodStart||root[0]===root[1])throw Error('후드 끈 봉제점 오류');
   panel('eyelet',48,12,1,()=>[x0,y0,0],false,true);
   parts.at(-1).root=root;
   panel('reinforcement',48,12,.60,()=>[x0,y0,0]);
   parts.at(-1).root=root;
   const lace=(u,v,r)=>[x0+s*(.011*Math.sin(4*v)+.009*v)+r*Math.sin(2*Math.PI*u),y0-length*v,
     .011+.007*Math.sin(Math.PI*v)+r*Math.cos(2*Math.PI*u)];
   panel('hood cord',12,48,.48,(u,v)=>lace(u,v,.0031));
   parts.at(-1).root=root;
   panel('metal tip',12,10,1,(u,v)=>lace(u,.927+.076*v,.00345+.00044*Math.cos(Math.PI*4*v)),false,true);
  }
  for(const y of [1.021,1.579]){
   panel('slider',10,8,1,(u,v)=>[(u-.5)*(.011+.004*v),y+.018*v,.009+.003*Math.sin(u*Math.PI)],false,true);
   panel('pull tab',32,8,1,(u,v)=>{
    const a=u*2*Math.PI,b=v*2*Math.PI;
    return [(.004+.00135*Math.cos(b))*Math.cos(a),y-.001+(.012+.0015*Math.cos(b))*Math.sin(a),.015+.0015*Math.sin(b)-.002*Math.sin(a)];
   },false,true);
  }
 }else{
  for(const h of [.104,.109,.135,.140])seam('hem stitch',(x,y,z)=>y-h-.12*(z+.058),.00085,.70);
  panel('back pocket',15,16,.94,(u,v)=>[-.046-u*.118,.864+.147*v+.014*Math.pow(2*u-1,8)*(1-v),.004+.004*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)],true);
  panel('back lip',16,2,.8,(u,v)=>[-.046-.118*u,1.003+.008*v,.006],true);
  for(const s of [-1,1]){
   const draw=(u,v)=>[s*(.015+.005*Math.sin(v*4))+.003*Math.sin(u*Math.PI*2),1.054-(s>0?.153:.19)*v,.016+.003*Math.cos(u*Math.PI*2)];
   panel('drawcord',8,28,.53,draw);
   panel('aglet',8,4,1,(u,v)=>draw(u,.91+.09*v).map((a,i)=>i===2?a+.001:a),false,true);
  }
 }
 return (partsNow,rig)=>{
  const geo=mesh.geometry,p=geo.attributes.position.array;
  const normal=mesh.geometry.attributes.normal.array;
  const cycle=partsNow?.find?.(p=>p.name==='walk'||p.name==='run');
  const phase=2*Math.PI*(cycle?.time||0),gain=cycle?(cycle.name==='run'?1:.48)*cycle.k:0;
  for(const {geo,links,a,cord,kind,root} of parts){
   let i=0;
   if(kind!=='eyelet'&&kind!=='reinforcement')for(const [r,s,t,l,m,n,d] of links){
    for(let k=0;k<3;k++)a.array[i++]=l*p[r+k]+m*p[s+k]+n*p[t+k]+d*(l*normal[r+k]+m*normal[s+k]+n*normal[t+k]);
    if(kind==='hood cord'||kind==='metal tip'){
     const h=(i/3-1)/13|0,v=kind==='metal tip'?.927+.076*h/10:h/48;
     a.array[i-3]+=.024*gain*v*v*Math.sin(phase-1.8*v);
     a.array[i-1]+=.021*gain*v*(1+Math.sin(2*phase-2*v));
    }
   }
   if(cord){
    const stride=9*3;
    for(let pass=0;pass<4;pass++)for(let j=stride;j<a.array.length-stride;j++)
     a.array[j]=.5*a.array[j]+.25*(a.array[j-stride]+a.array[j+stride]);
   }
   if(root){
    const [r,s,t,l,m,n]=root;
    const origin=new T.Vector3().fromArray(p,r).multiplyScalar(l)
     .addScaledVector(new T.Vector3().fromArray(p,s),m).addScaledVector(new T.Vector3().fromArray(p,t),n);
    const tangent=new T.Vector3().fromArray(p,s).sub(new T.Vector3().fromArray(p,r));
    const axis=tangent.cross(new T.Vector3().fromArray(p,t).sub(new T.Vector3().fromArray(p,r))).normalize();
    if(axis.dot(rig.front)<0)axis.negate();
    axis.lerp(rig.front,.34).normalize();
    const side=new T.Vector3().crossVectors(rig.up,axis).normalize();
    const vertical=new T.Vector3().crossVectors(axis,side);
    origin.addScaledVector(axis,.002);
    if(kind==='eyelet'||kind==='reinforcement'){
     const point=new T.Vector3();
     for(let j=0;j<a.count;j++){
      const u=(j%49)*Math.PI/24,v=Math.floor(j/49)*Math.PI/6;
      const metal=kind==='eyelet';
      const h=metal?.0059+.0018*Math.cos(v):.008+.0036*Math.cos(v);
      point.copy(origin).addScaledVector(side,h*Math.cos(u)).addScaledVector(vertical,h*Math.sin(u))
       .addScaledVector(axis,metal?.00165*Math.sin(v):-.001+.00082*Math.sin(v)).toArray(a.array,3*j);
     }
    }else{
    // Tangent-continuous exit from the eyelet, then rest over the chest.
    const point=new T.Vector3(),exit=new T.Vector3();
    for(let row=0;row<16;row++){
     const u=row/16;
     for(let j=0;j<13;j++){
      const angle=j*Math.PI/6;
      point.copy(origin).addScaledVector(side,.0031*Math.sin(angle)).addScaledVector(axis,.0031*Math.cos(angle));
      point.lerp(exit.fromArray(a.array,(16*13+j)*3),u).addScaledVector(axis,.012*Math.sin(Math.PI*u)*(1-u));
      point.toArray(a.array,(row*13+j)*3);
     }
    }
    }
   }
   a.needsUpdate=true;geo.computeVertexNormals();geo.boundingSphere=null;
  }
 };
}
