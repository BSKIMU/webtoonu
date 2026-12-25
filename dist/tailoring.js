import {panelNormals} from './posefold-detail.js';
import {tieMotion} from './tie-motion.js';
import * as T from 'three';

// Male A bind dimensions in millimetres. +Z faces the viewer.
const {sin,cos,PI,abs,exp,pow}=Math, tau=2*PI;
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const bell=x=>exp(-x*x);
const signed=(x,p)=>Math.sign(x)*pow(abs(x),p);
function section(rows,h){
 let i=1;while(i<rows.length-1&&rows[i][0]<h)i++;
 const a=rows[i-1],b=rows[i],t=T.MathUtils.clamp((h-a[0])/(b[0]-a[0]),0,1);
 return a.slice(1).map((x,j)=>mix(x,b[j+1],t));
}
// Cubic roll through the shoulder. The gorge is a sharp boundary,
// and the back fold meets its mirror with a horizontal tangent.
function rollSection(rows,h){
 const edge=rows[1][0];
 if(h<=edge)return section(rows,h);
 let i=2;while(i<rows.length-1&&rows[i][0]<h)i++;
 const a=rows[i-1],b=rows[i],c=rows[i-2],d=rows[i+1];
 const span=b[0]-a[0],t=(h-a[0])/span;
 return a.slice(1).map((v,k)=>{
  const j=k+1,w=b[j];
  const s=i===2?w-v:span*(w-c[j])/(b[0]-c[0]);
  const e=d?span*(d[j]-v)/(d[0]-a[0]):(j===1||j===4?w-v:0);
  return mix(v,w,t*t*(3-2*t))+t*(1-t)*(s*(1-t)-e*t);
 });
}
function blend(a,b,t){return {[a]:1-t,[b]:t};}
function torso([x,y]){
 if(y<1050)return blend('Hips',x>0?'LeftUpLeg':'RightUpLeg',.14*(1-ramp(y,875,1040))*ramp(abs(x),0,90));
 if(y<1170)return blend('Hips','Spine',ramp(y,1050,1170));
 if(y<1270)return blend('Spine','Spine1',ramp(y,1170,1270));
 if(y<1420)return blend('Spine1','Spine2',ramp(y,1270,1420));
 return blend('Spine2',x>0?'LeftShoulder':'RightShoulder',ramp(abs(x),95,214)*ramp(y,1430,1570));
}
// Bucket the jacket triangles once. Pocket flaps, buttons and facings use the
// same fitted chest surface instead of floating on a second dress form.
let cachedSurface;
function fittedFront(pattern){
 if(cachedSurface?.source===pattern)return cachedSurface.sample;
 const [count,n]=new Uint32Array(pattern,0,2),p=new Float32Array(pattern,8,count*4);
 const ix=new Uint16Array(pattern,8+16*count,n*3),cells=new Map();
 const point=i=>[1000*p[i*4],1000*p[i*4+1],1000*p[i*4+2]];
 for(let i=0;i<ix.length;i+=3){
  if(p[ix[i]*4+3]!==0||p[ix[i]*4+2]<-.02)continue;
  const [x,y,z]=point(ix[i]),[a,b,c]=point(ix[i+1]),[d,e,h]=point(ix[i+2]);
  const det=(a-x)*(e-y)-(d-x)*(b-y);
  if(abs(det)<.001)continue;
  const triangle=[x,y,z,a-x,b-y,c-z,d-x,e-y,h-z,det,ix[i],ix[i+1],ix[i+2]];
  for(let u=Math.floor(Math.min(x,a,d)/20);u<=Math.max(x,a,d)/20;u++){
   for(let v=Math.floor(Math.min(y,b,e)/20);v<=Math.max(y,b,e)/20;v++){
    const key=u*128+v;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(triangle);
   }
  }
 }
 const sample=(X,Y,bind=false)=>{
  const bucket=cells.get(Math.floor(X/20)*128+Math.floor(Y/20));
  if(!bucket)return;
  for(const [x,y,z,a,b,c,d,e,h,det,i,j,k] of bucket){
   const u=((X-x)*e-(Y-y)*d)/det,v=((Y-y)*a-(X-x)*b)/det;
   if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return bind?[i,j,k,1-u-v,u,v]:z+c*u+h*v;
  }
 };
 cachedSurface={source:pattern,sample};return sample;
}
// One repeat of a two-over-two twill. Mips average the yarns at page zoom.
let wool;
function twill(){
 if(wool)return wool;
 const n=256,data=new Uint8Array(n*n*4);
 let seed=127;
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
 const thread=Array.from({length:n/4},noise);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=x>>2,b=y>>2,warp=((a-b)&3)<2;
  const across=warp?x:y,along=warp?y:x;
  const nap=sin(tau*(x+y*2)/64)+sin(tau*(2*x-y)/32)+sin(tau*(x-3*y)/128);
  const value=Math.round(215+8*cos(tau*(across-1.5)/4)+9*cos(tau*(x-y-2)/16)
   +2*nap+12*thread[across>>2]+8*thread[along>>2]+29*noise());
  const v=Math.min(255,value);
  data.set([v,v,v,255],4*(y*n+x));
 }
 wool=new T.DataTexture(data,n,n);
 wool.wrapS=wool.wrapT=T.RepeatWrapping;
 wool.generateMipmaps=true;wool.anisotropy=4;
 wool.magFilter=T.LinearFilter;wool.minFilter=T.LinearMipmapLinearFilter;wool.needsUpdate=true;
 return wool;
}
export function tailor(g,set,pattern){
 const hq=set.quality==='tailored'||set.quality==='open';
 const jacket=set.top==='suit',shirt=set.top==='shirt',pants=set.bottom==='slacks',shoes=set.shoes==='oxford';
 if(!(jacket||shirt||pants||shoes))return;
 const open=jacket&&set.quality==='open',closed=jacket&&!open;
 const body=g.userData.motionRig.model.getObjectByName('body001');
 const sk=body.skeleton,names=new Map(sk.bones.map((b,i)=>[b.name.replace('mixamorig',''),i]));
 const cloth=new T.Color(set.topColor||'#414148'),white=new T.Color(set.shirtColor||'#faf9f7');
 const colors={cotton:white,collar:white.clone().multiplyScalar(1.09),coat:cloth,lapel:cloth.clone().multiplyScalar(1.24),shirt:white,tie:set.tieColor||'#42424a',slacks:set.bottomColor||'#38383e',shoe:set.shoeColor||'#292427',sole:'#19171a',button:cloth.clone().multiplyScalar(.54),stitch:cloth.clone().multiplyScalar(.72),thread:'#242329',metal:'#918e83'};
 let patternIndices,pitchTable,walkFields;
 const walkMap=[];
 // First two fields keep their original offsets so older assets still work.
 function sleevePitch(angle){
  const a=Math.max(0,angle);
  let i=1;
  while(i<pitchTable.length-1&&pitchTable[i][0]<a)i++;
  const [lo,start]=pitchTable[i-1],[hi,end]=pitchTable[i],t=(a-lo)/(hi-lo);
  return {start,end,w0:start<0?0:1-t,w1:t};
 }
 let collarFall;
 const drape=[],collarColors=[],pocket=[],batches=new Map(),coatColors=[],raised=[],trousers=[];
 // Project the fall and silk onto the shirt, including in unshadowed views.
 function contact(x,y){
  const X=abs(x),end=hq?(shirt?57:55.8):(shirt?59:51),tip=hq?(shirt?1549:1550.5):(shirt?1545:1553);
  const edge=tip+(end-X)*1.17;
  const hem=bell((y-edge+2)/7)*ramp(X,10,27)*(1-ramp(X,end,end+7));
  const silk=set.tie==='off'||open?0:.22*bell((X-section([[1190,35],[1460,24],[1545,16],[1570,14],[1608,24]],y)[0]-2)/8);
  return 1-.36*hem-silk;
 }
 function surface(mat,n,m,fn,weights=torso,wrap=false,tone){
  if(!batches.has(mat))batches.set(mat,{xyz:[],ids:[],w:[],faces:[]});
  const {xyz,ids,w,faces}=batches.get(mat),stride=n+(wrap?0:1);
  if(hq){
   const batch=batches.get(mat);
   (batch.panels??=[]).push({start:xyz.length/3,n,m,wrap});
  }
  for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
   const u=i/n,v=j/m,p=fn(u,v),idx=xyz.length/3;
   xyz.push(...p.map(x=>x*.001));
   if(hq&&(mat==='lapel'||mat==='shirt'||mat==='tie')){
    const batch=batches.get(mat);
    const shade=tone?tone(u,v,p):mat==='shirt'&&p[2]>0&&p[1]<1610?contact(p[0],p[1]):1;
    (batch.tint??=[]).push(shade,shade,shade);
   }
   if(mat==='collar'){
    const light=fn===collarFall?1-(hq?.31:.2)*bell((1-v)/(hq?.036:.057))-(hq?.17:.08)*bell(u/.025):.62;
    collarColors.push(light,light,light);
   }
   // Stay tape along the gorge keeps the notch on the chest during arm swing.
   const stay=hq&&jacket&&(mat==='lapel'||mat==='stitch')&&p[1]>1460;
   const links=Object.entries(stay?torso([p[0]*(1-.28*ramp(p[1],1460,1520)),p[1]]):weights(p,u,v));
   for(let k=0;k<4;k++){const [key,weight]=links[k]||['Hips',0];ids.push(names.get(key));w.push(weight);}
   if(j<m&&i<n){const b=idx+1-(i===n-1&&wrap?n:0);faces.push(idx,b,idx+stride,b,b+stride,idx+stride);}
  }
 }
 function disc(mat,x,y,z,r,weight=torso){
  if(hq&&mat==='button'){
   const rim=[[0,0,-2],[.22,.83,-2],[.38,.99,-1.2],[.55,1,1.5],[.64,.92,2.2],[.72,.78,2],[.81,.68,1.1],[1,0,1]];
   surface(mat,32,22,(u,v)=>{
    const [radius,depth]=section(rim,v);
    return [x+r*radius*cos(tau*u),y+r*radius*sin(tau*u),z+depth];
   },weight,true);
   for(const a of [-2,2])for(const b of [-2,2])
    surface('thread',10,2,(u,v)=>[x+a+v*cos(tau*u),y+b+v*sin(tau*u),z+1.2],weight,true);
   return;
  }
  surface(mat,16,6,(u,v)=>[x+r*cos(tau*u)*sin(PI*v),y+r*sin(tau*u)*sin(PI*v),z-3*cos(PI*v)],weight,true);
 }
 const outline=[[890,212,124,-195],[960,208,122,-192],[1050,196,117,-188],[1140,178,111,-166],[1200,173,108,-152],[1270,180,103,-148],[1350,193,103,-164],[1430,209,100,-186],[1500,224,82,-189],[1550,239,64,-178],[1585,246,48,-167],[1605,234,42,-162],[1616,165,37,-149],[1630,118,32,-137],[1640,82,31,-121]];
 function shell(x,y,front,curve){
  const [,a,b]=section(outline,y);
  const crease=bell((abs(x)-124)/75)*(7*bell((y-1242-.42*abs(x))/18)-5*bell((y-1222-.42*abs(x))/13)+3*bell((y-1190-.15*abs(x))/22));
  return (a+b)/2+curve*((a-b)/2+crease+(front?0:5*bell((y-1160+.18*x)/17)+4*sin((y+.65*abs(x))/9)*bell((y-1435)/105)*bell((abs(x)-165)/46))-(shirt?9:0));
 }
 // Use one waistband cross-section for both patterns and the placket.
 function waistFit(x,y,z,leg){
  if(closed||!pants||y<1090||y>1195)return [x,z];
  const a=Math.atan2(x/171,(z+34)/124);
  const gather=bell((y-1163-7*sin(5*a))/12)*(3+2*cos(8*a))-2*bell((y-1150)/8);
  const ease=leg?0:-4-8*(1-ramp(y,1100,1140))+6*ramp(y,1140,1166)+gather;
  const t=ramp(y,1090,1136)*(1-ramp(y,1142,1195));
  return [mix(x,(171+ease)*sin(a),t),mix(z,-34+(124+ease)*cos(a),t)];
 }
 const fit=jacket||shirt?fittedFront(pattern):null;
 function face(x,y,d=0){
  if(fit&&y<1585){
   const depth=fit(x,y)??fit(Math.sign(x||1)*Math.max(abs(x),6),y);
   if(depth!=null)return [x,y,mix(waistFit(x,y,depth,false)[1],shell(x,y,true,pow(Math.max(.001,1-pow(abs(x)/section(outline,y)[0],2.45)),1/2.45)),ramp(y,1530,1585))+d];
  }
  const width=section(outline,y)[0]-(shirt?9:0);
  return [x,y,shell(x,y,true,pow(Math.max(.001,1-pow(abs(x)/width,2.45)),1/2.45))+d];
 }
 function spreadFront(x,y,z){
  const amount=(44+54*(1-ramp(y,910,1130)))*(1-ramp(y,1238,1540))*(1-ramp(abs(x),0,163))*ramp(z,10,75);
  return [x+Math.sign(x)*amount,y,z+amount*(.12-.00155*abs(x))];
 }
 function patch(mat,s,rows,d,bulge=0){
  for(let i=1;i<rows.length;i++){
   const [l,r,h,k=h]=rows[i-1],[L,R,H,K=H]=rows[i];
   surface(mat,10,Math.max(2,Math.ceil(abs(H-h)/12)),(u,v)=>{
    const p=face(s*mix(mix(l,L,v),mix(r,R,v),u),mix(mix(h,H,v),mix(k,K,v),u),d+bulge*sin(PI*u));
    return open&&p[1]<1200?spreadFront(...p):p;
   });
  }
 }
 function bindPocket(welt,start,panel){
   for(let i=start;i<welt.xyz.length/3;i++){
    const link=fit(welt.xyz[3*i]*1000,welt.xyz[3*i+1]*1000,true);
    if(!link)continue;
    const ids=link.slice(0,3).map(k=>patternIndices[k]),weights=link.slice(3);
    const skin=new Map();
    ids.forEach((id,j)=>{
     for(let k=4*id;k<4*id+4;k++){
      const bone=panel.ids[k];
      if(panel.w[k])skin.set(bone,(skin.get(bone)||0)+weights[j]*panel.w[k]);
     }
    });
    let k=4*i;
    welt.w.fill(0,k,k+4);
    for(const [bone,w] of skin){welt.ids[k]=bone;welt.w[k++]=w;}
    pocket.push({i,ids,weights,depth:welt.xyz[3*i+2]-ids.reduce((z,id,j)=>z+weights[j]*panel.xyz[3*id+2],0)});
   }
 }
 // The sewn pieces share indices at the shoulder, sleeve cap and trouser seams.
 if(jacket||shirt||pants){
  const [count,n]=new Uint32Array(pattern,0,2),p=new Float32Array(pattern,8,count*4),tri=new Uint16Array(pattern,8+16*count,n*3);
  const offset=8+16*count+n*6;
  const sleeveWeight=new Uint8Array(pattern,offset,count),targets=new Int8Array(pattern,offset+count);
  pitchTable=hq&&pattern.byteLength>=offset+count*18?
   [[0,-1],[.294,8*count],[.588,11*count],[.883,0],[1.25,14*count],[1.62,3*count]]:
   [[0,-1],[.883,0],[1.62,3*count]];
  if(hq&&pattern.byteLength===offset+count*63)walkFields=new Int8Array(pattern,offset+18*count);
  const shade=new Uint8Array(pattern,offset+count*7,count);
  const hand=open?new Int8Array(pattern,offset+count*8,count):null;
  const map=new Int32Array(count),materials=[];
  if(jacket||hq&&shirt)patternIndices=map;
  for(let i=0;i<count;i++){
   let [x,y,z,part]=p.subarray(i*4,i*4+4),leg=abs(part)===2;
   if(leg?!pants:!(jacket||shirt))continue;
   // Close the two cut edges on one placket line below the lapel break.
   if(open&&part===0&&z>.01&&y<1.54){
    // Roll each forepart back along its grain. Never infer handedness
    // from displaced X at the front seam.
    const p=spreadFront(hand[i]*Math.max(.01,abs(x)*1000),y*1000,z*1000);
    x=p[0]*.001;z=p[2]*.001;
   }
   if(closed&&part===0&&z>.085&&y>.945&&y<1.268&&abs(x)<.05){
    const edge=(hq?-.015:-.010)*(1-ramp(y,1.19,1.251));
    const taper=ramp(y,.945,.966)*(1-ramp(y,1.251,1.268));
    // Spread the overlap across the placket without collapsing narrow
    // triangles at the button. Keep the seam allowance below the break.
    x+=hq?taper*(1-ramp(abs(x),0,.05))*edge*(1-ramp(y,1.168,1.203))
          :taper*((1-ramp(abs(x),.004,.05))*edge-(abs(x)<.004?x:0));
   }
   if(hq&&jacket&&part===0&&z<-.135&&y<1.1){
    // The two sides of the centre vent release below the waist dart.
    const release=(1-ramp(y,.892,1.073))*bell(x/.044);
    x+=Math.sign(x)*.004*release;
    z-=.004*release*bell((abs(x)-.014)/.013);
   }
   if(jacket&&part===0&&y>1.59){
    // Set the neckline seam below the roll, including the back shoulder.
    if(hq)z-=.004*ramp(-z,.1,.131)*bell((abs(x)-.05)/.037);
    y-=.009*ramp(y,1.59,1.65)*(1-ramp(abs(x),.117,.153))*ramp(-z,.012,.078);
   }
   if(shirt&&part===0&&y>1.60&&z<0){
    y-=.004*bell((abs(x)-.121)/.038)*ramp(y,1.60,1.65);
   }
   if(shirt&&part===0&&y>1.54&&z>0){
    // Roll the shirt front under the neckband, including both placket edges.
    const limit=.057-.51*(y-1.55);
    z-=Math.max(0,z-limit)*ramp(y,1.54,1.589);
   }
   if(leg&&y>.805&&!jacket){
    const back=ramp(-z,.064,.135)*ramp(y,.805,.921);
    const depth=.146+.023*bell((y-.99)/.122);
    z=mix(z,-depth+.046*pow(abs(x)/.16,2.7),back);
   }
   if((shirt||open&&leg)&&pants&&y>1.09&&y<1.195&&abs(part)!==1){
    const [wx,wz]=waistFit(x*1000,y*1000,z*1000,leg);
    x=wx*.001;z=wz*.001;
   }
   const mat=leg?'slacks':shirt?'cotton':'coat',side=x>0?'Left':'Right',h=y*1000;
   materials[i]=mat;
   if(!leg){
    // Bake a narrow contact shadow under the two free edges for the
    // editor preview, which may run with shadow maps disabled.
    let light=shade[i];
    if(jacket&&z>0&&h>1247&&h<(hq?1584:1572)){
     const X=abs(x)*1000;
     const edge=section(hq?[[1220,open?54:10],[1444,open?102:94],[1547,132],[1556,129],[1565,105],[1582,122]]:[[1250,10],[1444,101],[1519,148],[1547,105],[1560,139],[1572,133]],h)[0];
     const shadow=bell((X-edge-1)/9)*ramp(h,1247,1310);
     light=Math.round(light*(1-.29*shadow));
    }
    if(hq&&shirt&&z>0&&part===0)light=Math.round(light*contact(x*1000,h));
    if(hq&&jacket&&part===0&&z<-.14&&h<1100)light=Math.round(light*(1-.29*bell(x/.006)));
    coatColors.push(light,light,light);
   }
   if(!batches.has(mat))batches.set(mat,{xyz:[],ids:[],w:[],faces:[]});
   const {xyz,ids,w}=batches.get(mat);
   map[i]=xyz.length/3;xyz.push(x,y,z);
   let links=torso([x*1000,h]);
   if(leg){
    links=shirt&&h>=1050?torso([x*1000,h]):h>800?blend(side+'UpLeg','Hips',ramp(h,905,1035)):blend(side+'Leg',side+'UpLeg',ramp(h,483,626));
    if(hq&&h<390){
     // Open the side seams from mid-calf. Only the front of the break
     // rests on the vamp. The back continues straight down over the heel.
     const sign=Math.sign(x),dx=abs(x)*1000-97,front=ramp(z,-.088,.009);
     const spread=1-ramp(h,72,330),hem=1-ramp(h,80,170);
     const outside=ramp(dx,-55,48),lateral=Math.tanh(dx/48);
     const bias=h-187+.84*dx+sign*10;
     const dart=bell((dx+16)/49)*(bell(bias/19)-.74*bell((bias+22)/14));
     const drape=bell((dx-30)/35)*bell((h-226-1.47*dx)/78);
     // Keep the flare clear of the passing heel on the inseam.
     const clearance=.007*bell((h-114)/62)*(1-ramp(dx,-69,-38))*bell((z+.074)/.046);
     x+=sign*(clearance+lateral*(spread*(.006+.005*outside)+hem*.003+.004*front*dart));
     y-=spread*(.006+.008*front)+hem*(.003+.004*outside-.009*front);
     z+=front*(.006*spread+.013*hem+.009*dart-.006*drape)-.005*(1-front)*spread;
     const base=xyz.length-3;
     xyz[base]=x;xyz[base+1]=y;xyz[base+2]=z;
     if(h<224)links=blend(side+'Leg',side+'Foot',(.66+.30*front)*(1-ramp(h,94,224)));
    }
    if(h>390&&h<1050){
     const dx=abs(x)-.097,front=ramp(z,-.09,.012);
     const crease=(d,w)=>bell(d/w)-.68*bell((d+w*1.3)/w);
     const knee=bell((h-541)/86)*(1-front)*(.005*crease(h-553+460*dx,21)+.004*crease(h-515-610*dx,18));
     const press=front*bell(dx/.011)*ramp(h,394,515)*(1-ramp(h,860,1000))*(hq?.009:.007);
     const pleats=front*ramp(h,785,966)*(.007*crease(dx*1000+17+(h-966)*.07,10)+.005*crease(dx*1000-16,9));
     z+=press+pleats-knee;
     xyz[xyz.length-1]=z;
     const pull=bell(dx/.083)*(.014*crease(h-870-590*dx,19)+.012*crease(h-813+410*dx,18)+.008*crease(h-734+840*dx,17));
     const sideFold=Math.sign(x)*ramp(dx,.022,.069)*bell((z+.032)/.092)*(
      .009*crease(h-844+760*(z+.03),24)+.006*crease(h-774+470*(z+.03),20)
      +.005*crease(h-684-540*(z+.03),24));
     // Compression fans terminate at the inseam. The patella stays taut.
     const inner=bell((dx+.048)/.059)*ramp(abs(x),.006,.04);
     const fan=inner*(.014*crease(h-845+720*dx,22)+.010*crease(h-786-660*dx,19));
     const back=1-ramp(z,-.091,.02);
     const pinch=back*(.013*crease(h-583+690*dx,20)+.011*crease(h-508-560*dx,19)
      +.006*crease(h-634+410*dx,18));
     const bulge=bell((h-554)/65);
     const lateral=Math.tanh(dx/.047);
     const stack=bell((z+.052)/.086)*(.012*crease(h-602-610*(z+.04),19)
      +.009*crease(h-494+530*(z+.04),18)+.007*crease(h-456-350*(z+.04),21));
     const bias=dx+.035;
    const drag=h-818+390*bias-1800*bias*bias;
    const seat=hq?bell(bias/.063)*ramp(abs(x),.012,.045)*(
     .011*crease(drag,20)+.009*crease(drag+53+630*bias,23)):0;
     // The inside and outside folds travel in opposite directions on
     // mirrored legs. Stop the crease just short of the loaded kneecap.
     const diagonal=hq?front*(.009*crease(h-617+690*dx,17)*bell((dx+.028)/.053)
       +.007*crease(h-489-570*dx,16)*bell((dx-.035)/.045))-.72*press*bulge:0;
     const kneeX=(hq?Math.sign(x):1)*lateral*(.012*bulge+pinch*.8+stack);
     const kneeZ=.015*front*bulge-pinch+.005*front*crease(h-470+470*dx,18)+diagonal;
     // The crease pattern is fixed in the cut. Only hip and knee loads change.
     const facing=ramp(z,-.07,.05),offset=abs(x)-.09,creaseY=y-.881-.36*offset;
     const fold=.012*bell((creaseY+.035)/.023)-.007*bell(creaseY/.015)+.009*bell((creaseY-.039)/.017);
     const hipZ=(1.44*facing-.44)*pull+facing*fold-.012*(1-facing)*bell((y-.9)/.088);
     const hipX=Math.sign(x)*offset*.105*bell((y-.894)/.083);
     const hipY=.029*facing*bell((y-.905)/.084);
     trousers.push({index:map[i],x,y,z,sideFold,kneeX,kneeZ,seat,hipX,hipY,hipZ,
      side:ramp(x,-.045,.045),direction:2*facing-1,fan});
    }
   }else if(sleeveWeight[i]){
    const t=(abs(x)*1000-202)*.634+(1546-h)*.773;
    const arm=sleeveWeight[i]/255,fore=ramp(t,266,382),sh=ramp(abs(x)*1000,95,214)*ramp(h,1430,1570);
    links={Spine2:(1-arm)*(1-sh),[side+'Shoulder']:(1-arm)*sh,[side+'Arm']:arm*(1-fore),[side+'ForeArm']:arm*fore};
   }
   if(hq&&jacket&&part===0&&z>-.03&&h>1140&&h<1520){
    // Draw from the top button to the front notch of the armscye.
    // Keep both lobes clear of the roll line and off the centre seam.
    const X=abs(x)*1000,run=X-(open?52:0);
    const u=ramp(run,0,174),pit=ramp(X,149,215);
    const grain=ramp(z,-.03,.055)*(1-ramp(X,183,232))*ramp(run,10,51);
    const tension=(offset,width)=>Math.exp(.23-Math.hypot(.23,offset/width))-.63*bell((offset+width*1.12)/(.69*width));
    const line=h-1188-run*(open?1.22:.87)-run*run*.00112;
    const main=grain*tension(line,20+5*u);
    const echo=grain*ramp(run,28,77)*tension(line+8+.32*run,12+6*u)*bell((run-100)/62);
    const waist=grain*tension(h-1188-.21*run,13)*bell((run-62)/52);
    if(grain>0)drape.push({j:3*map[i],left:x>0,main,echo,waist,pit});
   }
   if(!leg&&((h>1245&&abs(x)>.095&&abs(x)<.465)||(hq&&jacket&&part===0&&h>1140&&h<1520&&z>-.03))){
    // Support the sleeve head when the arm hangs beside the body.
    const padProfile=shirt
     ?.025*bell((abs(x)-.152)/.041)+.013*bell((abs(x)-.18)/.072)
     :.021*bell((abs(x)-.144)/.065)+.003*bell((abs(x)-.23)/.055);
    const pad=padProfile*ramp(h,1510,1600)*ramp(abs(x),.093,.119)*(shirt?1:.45+.55*ramp(-z,0,.06));
    const X=abs(x),arm=sleeveWeight[i]/255;
    // Inverse of the blended arm rotation, evaluated for each pose below.
    const support=ramp(X,.105,.206)*(1-ramp(X,.235,.353));
    const scye=support*(.032*bell((y-1.429)/.113)+.025*bell((y-1.594)/.081))+.02*ramp(X,.095,.173)*(1-ramp(X,.23,.28))*(1-ramp(y,1.245,1.393));
    const fan=support*Math.tanh((z+.055)/.035)*(
     .009*bell((y-1.393-.67*(X-.18))/.018)-.005*bell((y-1.365-.67*(X-.18))/.017)
     +.006*bell((y-1.43-.84*(X-.18))/.016));
    const t=(X-.202)*.634+(1.546-y)*.773;
    const elbow=hq&&jacket?arm*Math.tanh((z+.056)/.029)*(
     .012*bell((t-.288+.47*(z+.06))/.016)-.009*bell((t-.306+.42*(z+.06))/.013)
     +.008*bell((t-.333-.39*(z+.06))/.018)-.005*bell((t-.35-.24*(z+.06))/.016))
     :arm*.009*bell((t-.305)/.061)*sin(t*139+z*27)*Math.tanh((z+.056)/.019);
    // Bias folds radiate from the underarm. Keep the front welt and
    // lapel clear and let the ridges die away toward the shoulder pad.
    const ridge=(q,w)=>bell(q/w)-.62*bell((q+1.24*w)/w);
    const pit=y-1.403,across=X-.194;
    const grain=Math.tanh((z+.058)/.033);
    const bodyFold=grain*(1-arm)*ramp(X,.125,.181)*bell(across/.073)*(
     .014*ridge(pit+1.13*across-.018,.019)+.009*ridge(pit-.66*across+.046,.015)
     -.006*ridge(across+.32*pit-.018,.014)*bell((pit-.065)/.067));
    const sleeveFold=grain*arm*bell((t-.118)/.088)*(
     .010*ridge(t-.117+.42*(z+.06),.019)+.007*ridge(t-.157-.38*(z+.06),.017));
    const shoulderCanvas=hq?ramp(y,1.535,1.61)*(.008*bell((X-.191)/.033)+.005*bell((X-.155)/.046)):0;
    // A cupped canvas wraps the upper chest and continues through the seam
    // into the sleeve head. Do not inflate the free edge of the lapel.
    const wadding=hq&&jacket?ramp(X,.128,.186)*bell((X-.212)/.065)*
     bell((y-1.548)/.096)*grain*(.009+.004*bell((X-.235)/.028)):0;
    // Converge two oblique sleeve pleats toward the lower armhole.
    const acrossArm=(X-.202)*.773+(y-1.546)*.634;
    const diagonal=hq&&jacket?grain*arm*bell((t-.125)/.115)*(
     .016*ridge(t-.104-.67*acrossArm,.022)+.009*ridge(t-.159-.96*acrossArm,.018)):
     hq?.0035*arm*bell((y-1.412)/.075)*Math.tanh((z+.054)/.038)*sin((X-.32)*92+z*24):0;
    const bias=hq&&!jacket?grain*(1-arm)*ramp(X,.095,.151)*bell((y-1.35)/.149)*(
     .011*ridge(y-1.213-.72*X,.019)+.006*ridge(y-1.163-.55*X,.015)):0;
    const capFold=hq&&jacket?arm*(1-.52*ramp(acrossArm,.03,.08))*bell((t-.116)/.113)*Math.tanh(acrossArm/.042)*(
      .009*ridge(t-.115-.55*acrossArm,.021)+.006*ridge(t-.175-.76*acrossArm,.018)):0;
    raised.push({capFold,shoulderCanvas,wadding,diagonal,bias,bodyFold,sleeveFold,j:map[i]*3,i:i*3,targets,x,y,z,pad,arm,scye,fan,elbow});
   }
   if(walkFields){
    const step=count*3,j=i*3;
    for(let k=j;k<walkFields.length;k+=step){
     if(walkFields[k]||walkFields[k+1]||walkFields[k+2]){
      walkMap.push(leg?-3*map[i]-1:3*map[i],j);
      break;
     }
    }
   }
   const weights=Object.entries(links);
   for(let k=0;k<4;k++){const [key,v]=weights[k]||['Hips',0];ids.push(names.get(key));w.push(v);}
  }
  for(let i=0;i<tri.length;i+=3){
   const mat=materials[tri[i]];
   if(mat==='cotton'&&(!materials[tri[i+1]]||!materials[tri[i+2]]))continue;
   if(mat==='coat'){
    const a=4*tri[i],b=4*tri[i+1],c=4*tri[i+2];
    const h=(p[a+1]+p[b+1]+p[c+1])/3;
    if((open?h>1.213:hq&&h>1.202)&&p[a+2]>0&&h<(hq?1.578:1.54)){
     const front=batches.get('coat').xyz;
     // The facing covers the cut. A centroid test leaves isolated tips
     // of dark triangles sticking out across the white shirt.
     const X=Math.min(abs(front[3*map[tri[i]]]),abs(front[3*map[tri[i+1]]]),abs(front[3*map[tri[i+2]]]));
     // Leave the tucked blade a channel behind the lapels when the
     // wearer leans forward. Keep the cut inside the facing out to the gorge.
     const cut=open?.044+.013*ramp(h,1.22,1.54)+.004*ramp(h,1.23,1.31)
       :Math.min(.066,.003+Math.min(.036,.31*(h-1.20))+.027*ramp(h,1.31,1.54));
     if(X<cut)continue;
    }
    if(p[a+2]>0&&h>1.26&&abs(p[a]+p[b]+p[c])<3*Math.min(.079,(h-1.264)*.284))continue;
   }
   if(mat)batches.get(mat).faces.push(map[tri[i]],map[tri[i+1]],map[tri[i+2]]);
  }
 }
 if(jacket||shirt){
  const fabric=jacket?'coat':'shirt';
  if(shirt){
   patch('shirt',1,[[-15,15,1141],[-15,15,1270],[-15,15,1590]],3,1);
   const pocketStart=batches.get('shirt').xyz.length/3;
   // Pointed patch pocket with a doubled top edge.
   patch('shirt',1,[[103,104,1337],[55,151,1359],[55,151,1460]],2.6,1);
   patch('shirt',1,[[55,151,1440],[55,151,1460]],4.5,1);
   if(hq)bindPocket(batches.get('shirt'),pocketStart,batches.get('cotton'));
   if(set.tie==='off')for(let h=1175;h<1580;h+=89)disc('shirt',0,h,face(0,h)[2]+6,5);
  }
  // Radii of Male A at the sloping neck opening, sampled every 11.25 degrees.
  const neck=[44.6,46.9,49.7,51.9,54,56.3,58.2,58.7,58.5,58.3,59,59.6,59,57,54.3,52.2,50.7];
  function neckRadius(a){
   const k=abs(a)*16/PI,i=Math.min(15,Math.floor(k));
   return mix(neck[i],neck[i+1],k-i)+5+(hq?1.8:0);
  }
  // Transfer the avatar's neck skinning to the fold. Fade out across
  // the fall so the free points stay on the chest when the head turns.
  const skin=body.geometry.attributes,ring=[];
  for(let i=0;i<skin.position.count;i++){
   const y=skin.position.getY(i),x=skin.position.getX(i),z=skin.position.getZ(i);
   if(y<1.58||y>1.71||abs(x)>.08)continue;
   const weights={};
   for(let k=0;k<4;k++){
    const id=skin.skinIndex.getComponent(i,k);
    for(const name of ['Neck','Head'])if(id===names.get(name))weights[name]=skin.skinWeight.getComponent(i,k);
   }
   ring.push({x:x*1000,y:y*1000,z:z*1000,...weights});
  }
  function atNeck(a){
   const radius=neckRadius(a)-5,x=radius*sin(a),z=radius*cos(a)-44,y=1679-63*Math.max(0,cos(a))**3;
   let n=0,h=0,sum=0;
   for(const p of ring){
    const w=1/(64+(p.x-x)**2+(p.y-y)**2+(p.z-z)**2)**2;
    sum+=w;n+=w*(p.Neck||0);h+=w*(p.Head||0);
   }
   return [n/(sum||1),h/(sum||1)];
  }
  const stations=Array.from({length:129},(_,i)=>atNeck((i-64)*PI/64));
  function neckFit(a,t){
   t*=hq?1:.22+.78*ramp(abs(a),.35,1.68);
   const k=64+a*64/PI,i=Math.min(127,Math.floor(k));
   const neck=mix(stations[i][0],stations[i+1][0],k-i),head=mix(stations[i][1],stations[i+1][1],k-i);
   return {Spine2:1-t*(neck+head),Neck:t*neck,Head:t*head};
  }
  let jacketFall;
  // The two sewn edges use the same sixteen intervals, surface depth
  // and skin weights. The roll bends back towards the shoulder at the tip.
  // MV2 Easy Tailored Jacket: the gorge drops 25 mm over 37 mm,
  // and the two notch tips sit on either side of the gorge endpoint.
  const gorgePoint=(s,u,d)=>face(s*mix(68,105,u),mix(1590,1565,u),mix(13,6,u)+2.1*sin(PI*u)-d);
  if(jacket){
   // A continuous collar fall. Both gorge ends meet the lapel notches.
   // Cross sections go from the neck roll to the outside folded edge.
   const collar=hq?[
    [0,68,1590,gorgePoint(1,0,0)[2],105,1565,gorgePoint(1,1,0)[2]],
    [5/56,74,1603,46,122,1582,34],
    [.21,77,1620,35,109,1603,25],
    [.33,81,1641,15,103,1619,12],
    [.44,88,1657,-17,105,1634,-20],
    [.55,92,1668,-53,110,1642,-61],
    [.7,85,1670,-102,100,1636,-116],
    [.85,50,1671,-130,61,1628,-147],
    [1,0,1672,-139,0,1625,-156]
   ]:[
    [0,60,1563,face(60,1563,10)[2],105,1547,face(105,1547,4)[2]],
    [5/56,62,1587,59,135,1554,56],[.21,68,1621,47,116,1598,43],
    [.33,75,1650,17,105,1637,20],[.44,87,1660,-16,110,1640,-18],
    [.55,92,1662,-52,115,1642,-56],[.7,84,1664,-100,118,1641,-123],
    [.85,48,1663,-127,66,1625,-152],[1,0,1662,-136,0,1620,-157]
   ];
   const fall=(u,v,d)=>{
    const t=2*u-1,s=Math.sign(t),[x,y,z,X,Y,Z]=(hq?rollSection:section)(collar,1-abs(t));
    // Sample the same curved seam as the lapel at the gorge.
    const join=1-ramp(1-abs(t),0,.065);
    const seam=join?(hq?gorgePoint(s,v,0):face(s*mix(60,105,v),mix(1563,1547,v),10-6*v+1.6*sin(PI*v)))[2]:0;
    const r=(hq?.65*(1-join):.3)*sin(v*PI)-d;
    const back=hq?(1-ramp(abs(t),.015,.15))*(1-ramp(v,.08,1)):0;
    return [s*(mix(x,X,v)+r*sin(PI*abs(t))),mix(y,Y,v)+r-9.4*back,
     mix(mix(z,Z,v)-r*cos(PI*t),seam-d,join)+6.95*back];
   };
   surface('lapel',112,hq?16:12,(u,v)=>fall(u,v,0),torso,false,
    (u,v)=>1-.17*bell((1-v)/.076)-.15*bell(Math.min(u,1-u)/.009));
   for(const edge of [0,1]){
    surface('lapel',112,2,(u,v)=>fall(u,edge,v*.72));
    if(!hq)surface('lapel',2,12,(u,v)=>fall(edge,v,u*.72));
   }
   jacketFall=fall;
   // Undercollar returns to the neck seam behind the visible edge.
   surface('lapel',112,3,(u,v)=>{
    if(hq){
     const p=fall(u,1,0),t=v*ramp(Math.min(u,1-u),.057,.15);
     // Taper the return up to the higher side neckline. Leave room
     // over the trapezius while covering the centre-back opening.
     const back=1-ramp(abs(u-.5),.087,.17);
     const drop=21-18*ramp(abs(p[0]),56,85);
     return [p[0]*(1-.057*t),p[1]-mix(20,drop,back)*t,
      mix(p[2]-(p[2]+44)*.087*t,mix(p[2],-153,t),back)];
    }
    const p=fall(u,.93,0),drop=v*ramp(Math.min(u,1-u),.08,.24)*ramp(abs(u-.5),.045,.15);
    return [p[0]*(1-.05*drop),p[1]-23*drop,p[2]-(p[2]+44)*.08*drop];
   });
   surface('shirt',hq?60:32,hq?74:42,(u,v)=>{
    if(open){
     const y=1116+489*v,x=(2*u-1)*(107-20*ramp(y,1430,1580));
     const p=face(x,y,-5),waist=-34+121*Math.sqrt(1-(x/171)**2);
     const pleat=bell((abs(x)-73)/48)*(6*bell((y-1176-.37*x)/16)-4*bell((y-1194-.37*x)/12));
     p[2]=mix(waist,p[2],ramp(y,1139,1203))+pleat+3*bell((y-1159)/10);
     return p;
    }
    const y=hq?1194+411*v:1250+355*v,x=(2*u-1)*Math.min(87,12+v*108);
    return face(x,y,-5);
   });
   if(closed)surface('stitch',1,54,(u,v)=>{
    const h=963+(hq?225:288)*v;
    return face((hq?-15*(1-ramp(h,1168,1203)):-10*(1-ramp(h,1190,1251)))+1.35*(u-.5),h,1.1);
   });
   for(const h of hq?[1094,1188]:[1084,1188]){
    if(open){
     const [x,,z]=spreadFront(...face(22,h,4));
     disc('button',-x,h,z,9);
     surface('stitch',24,3,(u,v)=>spreadFront(...face(22+(9+v)*cos(tau*u),h+(1+v)*sin(tau*u),2)),torso,true);
     continue;
    }
    // Bound keyhole with a round eye under the button shank.
    surface('stitch',32,3,(u,v)=>{
     const a=tau*u;
     return face((hq?10:16)+(10+v)*signed(cos(a),.52),h+(1.4+v)*signed(sin(a),.55),1.25+.4*sin(PI*v));
    },torso,true);
    const cx=hq?0:6,base=hq?Math.max(face(-5,h)[2],face(5,h)[2])+1.1:face(cx,h)[2];
    surface('stitch',16,2,(u,v)=>[cx+2.4*cos(tau*u),h+2.4*sin(tau*u),base+2-13*v],torso,true);
    disc('button',cx,h,base+3,9);
   }
  }
  // Closed stand, rolled inward at the top and flared at the base.
  surface('shirt',128,12,(u,v)=>{
   const a=tau*(u-.5),c=cos(a),front=Math.max(0,c),R=neckRadius(a)+.2+v*(1+(hq?3:7)*Math.max(0,-c));
   return [R*sin(a),1679-63*front**3+4*front**6-v*(7+18*front),-44+R*c];
  },(_,u,v)=>neckFit(tau*(u-.5),1-ramp(v,0,1)*(.14+.44*Math.max(0,cos(tau*(u-.5))))),true);
  // Bridge the shirt stand to the placket below the knot.
  surface('shirt',36,12,(u,v)=>{
   const x=2*u-1,a=x*.86;
   const R=neckRadius(a)-(hq?.4:1.6);
   return [mix(79*x,R*sin(a),v),mix(1578,1671-63*cos(a)**3,v),mix(face(79*x,1578,-5)[2],-44+R*cos(a),v)];
  },(_,u,v)=>neckFit((2*u-1)*.86,ramp(v,0,1)));
  if(set.tie!=='off'){
   const blade=[[closed?(hq?1214:1262):1136,1,2],[closed?1350:1181,35,4],[1460,24,4],[1545,16,6],[1570,12,7]];
   // Smooth the centre line across the opening between the two front panels.
   const rail=Array.from({length:79},(_,i)=>{
    const y=mix(blade[0][0],1570,i/78);
    let depth=0;
    for(const dx of [-18,18])for(const dy of [-12,0,12])depth+=face(dx,y+dy)[2]/6;
    return depth;
   });
   surface('tie',48,78,(u,v)=>{
    const y=mix(blade[0][0],1570,v),[r,t]=section(blade,y),x=r*signed(sin(tau*u),.8);
    const tuck=closed?1-ramp(y,1400,1475):0;
    const dimple=(hq?1.9:1)*bell((y-1551)/20)*(2.1*bell(x/5)-.6*bell((abs(x)-8)/4));
    const radius=t*(1-.84*tuck);
    const p=[x,y,rail[Math.round(v*78)]+(shirt?11:6)-5*tuck+radius*(1+signed(cos(tau*u),.76))-dimple];
    if(open&&y<1300)p[2]=mix(107+t*signed(cos(tau*u),.74),p[2],ramp(y,1140,1300));
    if(shirt&&pants&&y<1240)p[2]=mix(108+.1*(y-1136)+t*signed(cos(tau*u),.74),p[2],ramp(y,1170,1240));
    return p;
   },torso,true);
   const pressKnot=(x,y)=>hq&&jacket?y-6*ramp(y,1550,1607)*(.18+.82*ramp(abs(x),0,16)):y;
   // Exposed section of the neck loop, tucked behind the knot.
   surface('tie',32,8,(u,v)=>{
    const s=2*u-1;
    const x=s*(12+4*v)*(1-.98*ramp(v,hq?.74:.59,1));
    return [x,pressKnot(x,1599+v*((hq?18:22)-3*s*s)),(shirt?41:46)-(hq?4:7)*v-4*s*s];
   });
   // Rounded, slightly asymmetric four-in-hand knot. Roll the edges under.
   surface('tie',64,44,(u,v)=>{
    const a=tau*u,b=PI*(v-.5),h=signed(sin(b),.73),rim=pow(Math.max(0,cos(b)),.38);
    if(hq){
     // Pressed half-Windsor with a slightly oblique wrap and tucked corners.
     const w=(21.6+7.6*h-1.1*ramp(h,.63,1))*pow(rim,.49);
     const x=w*signed(sin(a),.73),y=1588+23.5*h+x*(.06-.05*h);
     const z=(shirt?57:62)-.51*(y-1585)+11.8*rim*signed(cos(a),.76)
      -1.9*bell((x+2)/6)*bell((h+.62)/.37)*Math.max(0,cos(a))
      +.95*bell((h-.47-.016*x)/.14)*Math.max(0,cos(a));
     return [x,pressKnot(x,y),z];
    }
    const x=(20+5.5*h-1.8*ramp(h,.62,1))*rim*signed(sin(a),.9);
    const y=1587+24*h+x*.038;
    const z=(shirt?57:62)-.51*(y-1585)+12*rim*signed(cos(a),.86);
    return [x+.35*rim,y,z];
   },torso,true);
  }
  // Turn the edges back under each facing instead of leaving paper-thin borders.
  function facing(mat,s,rows,roll){
   const sample=(u,v,d)=>{
    const [l,r,h,k,dl,dr]=section(rows,v);
    if(hq){
     // Pressed canvas. Smooth the depth along the grain without rounding
     // the notch in the pattern plane. The gorge shares the collar boundary.
     // Belly tapers into the break, then turns back at the gorge.
     if(v===1)return gorgePoint(s,u,d);
     const belly=v<.875?sin(PI*v/.875):0;
     const x=s*(mix(l,r,u)+belly*mix(open?2:6,3,u)),y=mix(h,k,u),crown=sin(PI*u);
     const curl=4.2*bell((u-.12)/.19)*ramp(v,.03,.45)*(1-ramp(v,.875,1));
     const p=face(x,y,mix(dl,dr,u)+mix(roll,2.1,ramp(v,.875,1))*crown+curl+belly*(1.8*crown+1.4*u)-d);
     const blend=.72*ramp(v,0,.18)*(1-ramp(v,.83,1));
     if(blend){
      const depth=(face(x,y-14)[2]+face(x,y+14)[2]+face(x-9,y)[2]+face(x+9,y)[2])/4;
      p[2]+=blend*(depth-face(x,y)[2]+1.9*crown);
     }
     if(open)p[2]=mix(spreadFront(...face(s*mix(0,22,u),y,7-d))[2],p[2],ramp(v,0,.44));
     return p;
    }
    if(open){
     const p=face(s*mix(l,r,u),mix(h,k,u),mix(dl,dr,u)+roll*sin(PI*u)-d);
     const original=face(s*mix(0,22,u),p[1],8-d);
     const folded=spreadFront(...original);
     p[2]=mix(folded[2],p[2],ramp(v,0,.44));
     return p;
    }
    return face(s*mix(l,r,u),mix(h,k,u),mix(dl,dr,u)+roll*sin(PI*u)-d);
   };
   const n=48; // Include the notch station at 7/8 exactly.
   surface(mat,16,n,(u,v)=>sample(u,v,0),torso,false,
    (u,v)=>1-.17*bell((1-u)/.056)-.12*bell((1-v)/.021)-.09*bell(u/.08));
   for(const edge of [0,1]){
    surface(mat,3,n,(u,v)=>{
     const p=sample(edge,v,u*.72);
     if(hq&&!edge){
      const turn=u*ramp(v,0,.12)*(1-ramp(v,.86,1));
      p[0]+=s*3.8*turn;p[2]-=(open?9:1.4)*turn;
     }
     return p;
    });
    if(!hq||!edge)surface(mat,16,3,(u,v)=>sample(u,edge,v*.72));
   }
  }
  for(const s of [-1,1]){
   if(jacket){
    // Continue the bib behind the notch, underneath the rolled collar.
    surface('shirt',18,12,(u,v)=>{
     const x=mix(36,80,u),y=mix(1580,1621-6*u,v);
     return [s*x,y,mix(face(x,1580,-6)[2],14-24*u,v)];
    });
   }
   // Regular collar. Each station pairs the neck fold with its free outer
   // edge. The first cross-section arches over the shoulder of the knot.
   // The free edge runs diagonally back from a pressed point to the yoke.
   const shirtEdge=hq?[[0,57,1549,69],[.19,86,1585,48],[.4,106,1613,-11],[.5,108,1625,-44]]:[[0,58,1544,68],[.18,86,1582,53],[.38,107,1615,-7],[.5,108,1625,-44],[.72,73,1635,-117],[1,0,1640,-146]];
   // Carry the corrected dress-shirt point into the suit, allowing for the tie.
   const suitEdge=hq?[[0,55.79,1556,84.5],[.09,63,1574,73],[.18,70,1592,55],[.29,79,1610,25],[.38,85,1627,-3],[.5,94,1640,-44]]:[[0,53,1552,84],[.18,60,1596,57],[.38,81,1644,-3],[.5,94,1640,-44],[.72,72,1640,-111],[1,0,1640,-141]];
   const rawFold=(u,v,d=0)=>{
    const a=u*PI,c=cos(a),front=Math.max(0,c);
    const h=1679-63*front**3;
    const z=-44+74*c-3*front**4;
    const r=1-ramp(u,0,.48),roll=sin(PI*v);
    const [tipX,tipY,tipZ]=section(shirt?shirtEdge:suitEdge,u);
    const back=ramp(u,.19,.45);
    const X=mix(tipX,94*sin(a)+(shirt?16*bell((u-.45)/.144):-5*bell((u-.39)/.067)),back);
    const Y=mix(tipY,h-39+2*bell((u-.38)/.09)-(shirt?15:0),back);
    const Z=mix(tipZ,-44+(107-10*Math.max(0,-c)**8)*c-26*front**4+(shirt?16*c:0),back);
    const inset=(1-ramp(v,0,.64))*(neckRadius(a)+2.5);
    const ease=ramp(v,0,.64);
    if(hq&&u<.32){
     // From the throat over the knot, then a straight pressed run to the tip.
     // The return edge shares the exact curve, including its skin weights.
     const w=1-ramp(u,0,.32),rise=section([
      [0,0,0,0],[.1,1,3,7],[.23,2,4,16],[.39,3,4,22],
      [.55,3,3,19],[.75,2,1,11],[1,0,0,0]],v);
     const f=rise[0]*w;
     return [s*(mix((inset+70.5*ease)*sin(a),X,v)+(1.7*roll-d)*sin(a)+f),
      mix(h,Y,v)+4*front**6*(1-v)+mix((shirt?17:6)*roll*r*(1-.94*ramp(v,.48,.96)),rise[1],w)+1.8*w*bell((v-.265)/.13),
      mix(-44+inset*c+(z+44+3.3*c)*ease,Z,v)+c*(mix(roll*(1+22*r*(1-v*v)-7*r*ramp(v,.44,.96)),rise[2],w)+3*bell((u-.238)/.048)*ramp(v,.63,1)+(shirt?12:11)*w*v*(1-ramp(v,.5,1))-d)];
    }
    const cushion=hq?bell((u-.70)/.16)*(3*sin(PI*v)+8*v*v):0;
    return [s*(mix((inset+70.5*ease)*sin(a),X,v)+(1.7*roll+cushion-d)*sin(a)),
     mix(h,Y,v)+(shirt?17:14.5)*roll*r*(1-.94*ramp(v,.48,.96))+4*front**6*(1-v),
     mix(-44+inset*c+(z+44+3.3*c)*ease,Z,v)+c*(roll*(1+22*r*(1-v*v)-7*r*ramp(v,.44,.96))+cushion-d)];
   };
   // Match the MV2 shirt point to the Male A bib while retaining the original
   // neck weights. Press the front leaf only, including its turned edge.
   const fold=(u,v,d=0)=>{
    const p=rawFold(u,v,d);
    if(hq&&jacket)p[2]-=28*ramp(1618-p[1],0,68)*ramp(p[2]+d*cos(PI*u),30,82);
    return p;
   };
   if(jacket){
    // Join the inner facing to the shirt roll at the same angular station.
    surface('lapel',64,6,(u,v)=>{
     const p=jacketFall(.5+s*.5*u,0,0);
     const angle=section([[0,1],[.15,.84],[.3,.68],[.45,.54],[.56,.45],[.67,.32],[1,0]],u)[0];
     const q=fold(angle,.46);
     const t=.64*v*(1-ramp(u,.46,.62))*(hq?mix(.10,1,ramp(u,0,.19)):1);
     return [mix(p[0],q[0],t),mix(p[1],q[1],t)-.6*sin(PI*t),mix(p[2],q[2],t)];
    });
   }
   const follow=(u,v)=>neckFit(s*u*PI,1-ramp(v,0,hq?mix(.47,.78,ramp(u,0,.27)):.78));
   collarFall=fold;
   surface('collar',64,28,fold,(_,u,v)=>follow(u,v));
   for(const edge of [0,1]){
    surface('collar',64,2,(u,v)=>fold(u,edge,v*1.35),(_,u)=>follow(u,edge));
    surface('collar',2,28,(u,v)=>fold(edge,v,u*1.35),(_,u,v)=>follow(edge,v));
   }
   if(jacket){
    facing('lapel',s,hq?[
     open?[0,43,54,1202,1215,12,4]:[0,0,5,1193,1196,4,2],
     open?[.52,48,100,1430,1444,10,3]:[.52,37,91,1430,1444,11,3],
     [.75,54,115,1506,1500,12,5],[.875,64,132,1560,1547,12,6],
     [43/48,65,129,1565,1556,12,6],[1,68,105,1590,1565,13,6]
    ]:[open?[0,43,54,1202,1215,12,4]:[0,0,10,1247,1250,7,2],open?[.52,48,109,1430,1444,10,3]:[.52,28,101,1430,1444,11,3],[.875,53,148,1530,1519,11,5],[1,60,105,1563,1547,10,4]],1.6);
    if(hq){
     // Angled hip flap, eased bottom corners and a narrow recessed lip.
     patch('stitch',s,[[111,175,1081,1091],[106,179,1086,1096]],5);
     patch('lapel',s,[[111,175,1085,1095],[106,179,1089,1099],
      [104,180,1095,1105],[101,178,1129,1139]],7,2);
    }else{
     patch('stitch',s,[[98,172,1104,1109],[98,172,1108,1113]],6);
     patch('lapel',s,[[98,171,1108,1113],[96,173,1112,1117],[96,173,1142,1147]],8,2);
    }
    if(s===1){
     // Boutonniere follows the rolled lapel, just below the notch.
     surface('stitch',32,3,(u,v)=>{
      const a=tau*u,dx=(11+v)*signed(cos(a),.5);
      return face((hq?97:99)+dx,(hq?1511:1496)+.4*dx+(1+v)*sin(a),13.5-.10*dx+sin(v*PI));
     },torso,true);
     const welt=batches.get('lapel'),start=welt.xyz.length/3;
     patch('lapel',s,hq?[[87,162,1398,1416],[86,163,1414,1433]]:[[106,169,1434,1448],[106,169,1445,1459]],3,1);
     // Bind the breast welt to the same triangle and skin as the front panel.
     bindPocket(welt,start,batches.get('coat'));
    }
   }
   const side=s>0?'Left':'Right';
   function sleeve(a,t,extra=0){
    const f=ramp(t,265,385),r=section([[-70,3],[-60,49],[-45,66],[0,77],[100,70],[240,60],[325,56],[390,53],[550,47],[570,46]],t)[0]+extra+(shirt?-5:0)
     +bell((t-323)/64)*sin(t*.104+3*cos(a))*3.3;
    const offset=r*cos(a)+ramp(t,120,520)*19;
    return [s*(202+.634*t+.772*offset),1546-.773*t+.636*offset-13*(1-ramp(t,0,120)),-65+f*(t-290)*.23+r*sin(a)];
   }
   const tube=(mat,a,b,r)=>surface(mat,40,Math.ceil((b-a)/9),(u,v)=>sleeve(tau*u,mix(a,b,v),r),(p,u,v)=>armWeights(p,u,mix(a,b,v)),true);
   const armWeights=()=>({[side+'ForeArm']:1});
   tube('shirt',shirt?452:487,516,shirt?1:-4);
   if(shirt){
    surface('shirt',16,6,(u,v)=>sleeve(.22+.12*sin(PI*v)*cos(tau*u),486+5*sin(PI*v)*sin(tau*u),2-3*cos(PI*v)),armWeights,true);
   }
   for(const [t,r,m] of (shirt?[[516,1,'shirt']]:[[497,0,fabric],[516,-4,'shirt']]))surface(m,40,2,(u,v)=>sleeve(tau*u,t,r-v*14),()=>({[side+'ForeArm']:1}),true);
   if(jacket)for(let i=0;i<4;i++){
    const t=479-13*i;
    surface('button',12,6,(u,v)=>sleeve(-1.32+.116*sin(PI*v)*cos(tau*u),t+5.6*sin(PI*v)*sin(tau*u),1-2*cos(PI*v)),()=>({[side+'ForeArm']:1}),true);
   }
  }
 }

 if(pants){
  // Sample the actual upper trouser panels so pocket welts and the fly
  // follow the curved seat instead of hanging off a fixed oval.
  const {xyz}=batches.get('slacks'),bins=new Map();
  if(!closed)for(let i=0;i<xyz.length;i+=3){
   const x=xyz[i]*1000,y=xyz[i+1]*1000,z=xyz[i+2]*1000+37;
   if(y<920)continue;
   const key=Math.floor(y/15);
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push([Math.atan2(x/178,z/134),y,Math.hypot(x/178,z/134)]);
  }
  const waist=(a,y,d=0)=>{
   let sum=0,w=0;
   for(let k=Math.floor(y/15)-2;k<=Math.floor(y/15)+2;k++){
    for(const [b,h,r] of bins.get(k)||[]){
     const scale=bell(Math.atan2(sin(a-b),cos(a-b))*14)*bell((y-h)/16);
     sum+=r*scale;w+=scale;
    }
   }
   const r=w>1e-5?sum/w:1;
   return [(178*r+d)*sin(a),y,-37+(134*r+d)*cos(a)];
  };
  const fly=(x,y,d)=>[x,y,waist(Math.asin(x/178),y,d)[2]];
  if(!closed)surface('slacks',80,5,(u,v)=>waist(tau*u,1090+50*v,2),torso,true);
  if(shirt||open)surface('slacks',80,4,(u,v)=>waist(tau*u,1140-3*v,2-10*v),torso,true);
  if(!closed)surface('shoe',80,4,(u,v)=>waist(tau*u,1097+34*v,5),torso,true);
  if(!closed)for(const a of [-2.4,-1.48,-.43,.43,1.48,2.4,PI])
   surface('slacks',6,10,(u,v)=>waist(a+.083*(u-.5),1086+54*v,5+6*sin(v*PI)));
  if(hq&&!closed){
   // Rolled buckle frame, a separate pin, leather keeper and punched tongue.
   const frame=(u,v)=>{
    const angle=tau*u,b=tau*v,dx=sin(angle),dy=cos(angle);
    const x=28*signed(dx,.32),y=17*signed(dy,.32);
    const normal=Math.atan2(signed(dy,1.68)*28,signed(dx,1.68)*17);
    return fly(x+2.2*cos(normal)*cos(b),1114+y+2.2*sin(normal)*cos(b),14+2.1*sin(b));
   };
   surface('metal',96,12,frame,torso,true);
   surface('metal',16,12,(u,v)=>fly(-2+32*v,1114+1.65*cos(tau*u),14.5+1.65*sin(tau*u)+2*sin(PI*v)),torso,true);
   surface('shoe',28,8,(u,v)=>fly(-33+113*u-6*u**8*(2*v-1)**2,1099+30*v,8+1.2*sin(PI*v)));
   surface('shoe',10,14,(u,v)=>fly(34+11*u,1096+36*v,10+3.4*sin(PI*v)+1.3*sin(PI*u)));
   for(const x of [-24,0,24,54]){
    surface('thread',24,4,(u,v)=>fly(x+2.2*v*cos(tau*u),1114+2.2*v*sin(tau*u),9.7),torso,true);
   }
   for(const sign of [-1,1]){
    surface('thread',96,2,(u,v)=>waist(tau*u,1114+sign*(14+.72*v),5.65),torso,true);
    for(let i=0;i<21;i++)surface('thread',2,1,(u,v)=>fly(-31+5*i+3.1*u,1114+sign*(12+.62*v),9.05));
   }
  }else if(!closed){
   surface('metal',8,3,(u,v)=>fly(52*(u-.5),1097+33*v,11));
   surface('shoe',6,2,(u,v)=>fly(43*(u-.5),1102+23*v,12));
   surface('metal',3,2,(u,v)=>fly(29*u,1112+4*v,13));
  }
  if(!closed)for(const s of [-1,1]){
   surface('thread',4,21,(u,v)=>waist(s*(.91+.55*v+.032*u),1090-126*v,1.5),torso);
   surface('slacks',4,21,(u,v)=>waist(s*(.95+.55*v+.06*u),1090-126*v,3),torso);
   surface('slacks',14,3,(u,v)=>waist(s*(2.24+.68*u),1038+11*v,3));
  }
  if(!closed)surface('thread',2,28,(u,v)=>fly(2*u+24*(1-(1-v)**6),958+135*v,3));
  if(!closed)surface('slacks',8,24,(u,v)=>fly(21*u,963+127*v,2+2*sin(PI*u)));
 }
 if(shoes)for(const s of [-1,1]){
  const foot=()=>({[(s>0?'Left':'Right')+'Foot']:1});
  const last=[[-142,0,31],[-137,24,92],[-123,41,104],[-95,49,109],[-47,48,116],[-10,46,111],[24,50,84],[59,56,62],[92,56,53],[119,49,49],[139,39,46],[151,29,43],[158,19,40],[162,11,36],[164,0,24]];
  const centre=z=>s*(99+.107*(z+70)),base=z=>17+13*(1-ramp(z,-73,52))+7*ramp(z,114,164);
  surface('sole',36,14,(u,v)=>[s*100+43*signed(sin(tau*u),.73),2+21*v,-90+47*signed(cos(tau*u),.68)],foot,true);
  for(const [mat,extra,lo,hi] of [['sole',3,-14,-3],['shoe',4,-4,0],['shoe',0,0,1]]){
   surface(mat,40,52,(u,v)=>{
    const a=u*tau,z=mix(-142,164,v),[r,h]=section(last,z);
    return [centre(z)+r*(1+extra/55)*sin(a),hi===1?mix(base(z),h,pow(Math.max(0,cos(a)),.74)):base(z)+mix(lo,hi,.5+.5*signed(cos(a),.25)),z];
   },foot,true);
  }
  const vamp=(w,z,d)=>{
   const [r,h]=section(last,z);
   return [centre(z)+w*r,mix(base(z),h,pow(Math.max(0,1-w*w),.37))+d,z];
  };
  surface('sole',36,12,(u,v)=>[s*99+(hq?38:42)*sin(tau*u),80+(hq?53:91)*v,-62+(hq?43:49)*cos(tau*u)],foot,true);
  // Raised saddle and penny slot, plus a brogued W cap on the same last.
  const saddle=u=>21+5*cos(tau*u);
  surface('shoe',32,10,(u,v)=>vamp((u-.5)*1.96,saddle(u)+38*v,1+3*sin(PI*v)),foot);
  surface('sole',20,4,(u,v)=>vamp((u-.5)*.79,33+v*(5+6*cos(PI*u)**8)-2*cos(tau*u),5.1),foot);
  for(const side of [-1,1]){
   surface('shoe',4,24,(u,v)=>vamp(side*(.80+.04*u),6+64*v,1.6+sin(PI*u)),foot);
   const wing=w=>92+28*bell((w-.49)/.32)-41*w**5;
   surface('shoe',40,6,(u,v)=>{
    const w=.97*u;
    return vamp(side*w,wing(w)+v*6,1.2+1.5*sin(PI*v));
   },foot);
   for(let i=0;i<18;i++){
    const w=.94*(i+.5)/18;
    surface('sole',8,1,(u,v)=>vamp(side*(w+.022*v*cos(tau*u)),wing(w)+10+1.4*v*sin(tau*u),1.1),foot,true);
   }
  }
  for(const z of [63,75])surface('shoe',32,6,(u,v)=>vamp(1.42*(u-.5),z+10*v+6*cos(tau*u),.6+1.3*sin(PI*v)*sin(PI*u)),foot);
 }
 const gorge=[],hems=[];let coat,slacks,lapel;
 for(const [mat,{xyz,ids,w,faces}] of batches){
  const geo=new T.BufferGeometry();
  if(hq&&jacket&&['coat','lapel','stitch','button'].includes(mat)){
   // Grade the skirt after placing the welt and fly. Keep the vents free,
   // and stop below the lower button so the button spacing stays fixed.
   for(let j=0;j<xyz.length;j+=3){
    const flare=1-ramp(xyz[j+1],.89,1.075);
    if(abs(xyz[j])>.225)continue;
    xyz[j]*=1+.047*flare;
    xyz[j+1]+=.039*flare;
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));
  if(mat==='lapel'||hq&&shirt&&mat==='shirt')lapel=geo;
  if(mat==='coat'||mat==='cotton')coat=geo;if(mat==='slacks')slacks=geo;
  if(hq)geo.userData.panels=batches.get(mat).panels;
  geo.setIndex(faces);geo.computeVertexNormals();
  // Fine diagonal weave mapped in rest space, fixed to the garment during posing.
  const woven=['coat','lapel','slacks','tie'].includes(mat);
  if(woven){
   const uv=[],scale=mat==='tie'?15:8;
   for(let i=0;i<xyz.length;i+=3){
    const u=xyz[i]+.61*xyz[i+2],v=xyz[i+1]-.22*xyz[i+2];
    uv.push((mat==='lapel'?-u:u)*scale,v*scale);
   }
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  }
  const m=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({color:colors[mat],side:T.DoubleSide,roughness:mat==='shoe'?.33:mat==='tie'?.51:.83}));
  const tint=batches.get(mat).tint;
  if(tint){
   geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
   m.material.vertexColors=true;
  }
  if(mat==='coat'||mat==='cotton'){
   while(coatColors.length<xyz.length)coatColors.push(255);
   geo.setAttribute('color',new T.Uint8BufferAttribute(coatColors,3,true));
   m.material.vertexColors=true;
  }
  if(mat==='collar'){
   // Subtle pressed edge so the collar reads against a white shirt in WebGL.
   m.material.userData.pressedCollar=true;
   geo.setAttribute('color',new T.Float32BufferAttribute(collarColors,3));
   m.material.vertexColors=true;
  }
  if(woven){
   const material=m.material;
   material.map=material.bumpMap=material.roughnessMap=twill();
   material.color.multiplyScalar(hq&&mat==='tie'?.89:1.16);
   material.bumpScale=hq?.000018:mat==='tie'?.00006:.000095;
   material.roughness=mat==='tie'?.61:mat==='lapel'?.66:mat==='coat'||mat==='slacks'?.82:.94;
  }
  m.name='Tailor '+mat;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
  m.bind(sk,body.bindMatrix);body.parent.add(m);
  if(hq&&mat==='tie')g.userData.tieMotion=tieMotion(geo,sk.bones[names.get('Spine2')],sk.boneInverses[names.get('Spine2')],closed);
  if(hq&&mat==='metal'){m.material.metalness=.46;m.material.roughness=.29;m.material.color.set('#b6b4ad');}
  if(jacket&&['coat','stitch','lapel','button'].includes(mat)){
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(hq&&(mat==='lapel'||mat==='stitch')&&y>1.425&&abs(x)>.06){
     const support=ramp(abs(x),.06,.132)*ramp(y,1.425,1.579);
     gorge.push({pos,i,x,y,z,support});
    }
    if(y<=1.245&&y>.87&&abs(x)<.23){
     hems.push({geo,pos,i,y,z,ease:ramp(abs(x),.095,.173)*(.026-.004*ramp(y,.88,1.245)),side:ramp(x,-.095,.095),front:ramp(z,-.11,.08),lift:1-ramp(y,.835,1.245)});
    }
   }
  }
 }
 if(jacket||shirt||pants){
  const {bones}=g.userData.motionRig;
  const hipLocal=sk.boneInverses[names.get('Hips')].clone().invert(),inv=new T.Matrix4(),d=new T.Vector3();
  function bend(side){
   d.setFromMatrixPosition(bones[side+'Leg'].matrixWorld).sub(fore.setFromMatrixPosition(bones[side+'UpLeg'].matrixWorld)).transformDirection(inv);
   fore.setFromMatrixPosition(bones[side+'Foot'].matrixWorld).sub(joint.setFromMatrixPosition(bones[side+'Leg'].matrixWorld)).transformDirection(inv);
   return {hip:T.MathUtils.clamp(Math.atan2(d.z,-d.y)/1.48,0,1),knee:ramp(1-d.dot(fore),.025,1.46)};
  }
  const joint=new T.Vector3();
  let lastLK=0,lastRK=0;
  const changed=new Set(hems.map(h=>h.geo));
  if(coat)changed.add(coat);
  if(hq&&shirt)changed.add(lapel);
  const chest=sk.boneInverses[names.get('Spine2')].clone().invert();
  const fore=new T.Vector3();
  function elevation(side){
   d.setFromMatrixPosition(bones[side+'ForeArm'].matrixWorld).sub(joint.setFromMatrixPosition(bones[side+'Arm'].matrixWorld)).transformDirection(inv);
   fore.setFromMatrixPosition(bones[side+'Hand'].matrixWorld).sub(joint.setFromMatrixPosition(bones[side+'ForeArm'].matrixWorld)).transformDirection(inv);
   const angle=T.MathUtils.clamp(Math.acos(T.MathUtils.clamp(-d.y,-1,1))-.687,-.687,1.62);
   return {angle,forward:d.z,bend:ramp(1-d.dot(fore),.02,1.12),rise:ramp(angle,-.25,1.55),sin:sin(angle),cos:cos(angle)};
  }
  // Sample the skinned shoulder crest in chest space. Apply a smooth,
  // bounded height correction in bind space through the skin Jacobian.
  // Roll the outer edge down into a hanging sleeve or up into a raised one.
  const crest=hq&&jacket?raised.filter(p=>p.y>1.525&&abs(p.x)<.315):[];
  const frame=new Map(),profile=new Float32Array(46),delta=new Float32Array(46);
  // Sample both shoulders even though the covered body faces are masked.
  // Use the same chest frame as the jacket so a turn never changes the fit.
  const shoulders=[],skinLine=new Float32Array(profile.length);
  if(crest.length){
   const pos=body.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const x=abs(pos.getX(i)),y=pos.getY(i);
    if(x>.09&&x<.30&&y>1.50&&y<1.67){
     shoulders.push({x:pos.getX(i),y,z:pos.getZ(i),skin:skinLinks(body.geometry,i)});
    }
   }
  }
  function trace(line,x,y){
   const t=(abs(x)-.08)*100,off=x>0?23:0;
   if(t<0||t>22)return;
   for(let k=Math.max(0,Math.floor(t)-1);k<=Math.min(22,Math.ceil(t)+1);k++){
    line[off+k]=Math.max(line[off+k],y-.009*(t-k)**2);
   }
  }
  function skinLinks(geometry,index){
   const links=[],{skinIndex,skinWeight}=geometry.attributes;
   for(let k=index*4;k<index*4+4;k++){
    const id=skinIndex.array[k],w=skinWeight.array[k];
    if(!w)continue;
    if(!frame.has(id))frame.set(id,new T.Matrix4());
    links.push({e:frame.get(id).elements,w});
   }
   return links;
  }
  for(const p of crest)p.skin=skinLinks(coat,p.j/3);
  // The sleeve cap and canvas have different skin weights. Relax the
  // transition after rotation, sharing only edges inside this patch.
  const cap=crest.filter(p=>abs(p.x)>.164);
  if(cap.length){
   const patch=new Map(cap.map(p=>[p.j/3,p])),indices=coat.index.array;
   for(const p of cap)p.near=new Set();
   for(let i=0;i<indices.length;i+=3){
    for(let k=0;k<3;k++){
     const a=patch.get(indices[i+k]),b=patch.get(indices[i+(k+1)%3]);
     if(a&&b){a.near.add(b.j);b.near.add(a.j);}
    }
   }
   for(const p of cap)p.near=Array.from(p.near);
  }
  function pressShoulders(L,R){
   if(!crest.length)return;
   for(const [id,m] of frame)m.multiplyMatrices(inv,sk.bones[id].matrixWorld).multiply(sk.boneInverses[id]);
   profile.fill(0);
   skinLine.fill(0);
   for(const {x,y,z,skin} of shoulders){
    let X=0,Y=0;
    for(const {e,w} of skin){
     X+=w*(x*e[0]+y*e[4]+z*e[8]+e[12]);
     Y+=w*(x*e[1]+y*e[5]+z*e[9]+e[13]);
    }
    trace(skinLine,X,Y);
   }
   const a=coat.attributes.position.array;
   for(const p of crest){
    const j=p.j,x=a[j],y=a[j+1],z=a[j+2];
    let X=0,Y=0,dx=0,dy=0,dz=0;
    for(const {e,w} of p.skin){
     X+=w*(x*e[0]+y*e[4]+z*e[8]+e[12]);
     Y+=w*(x*e[1]+y*e[5]+z*e[9]+e[13]);
     dx+=w*e[1];dy+=w*e[5];dz+=w*e[9];
    }
    p.t=(abs(X)-.08)*100;p.Y=Y;p.dx=dx;p.dy=dy;p.dz=dz;
    trace(profile,X,Y);
   }
   for(let i=0;i<46;i++){
    const k=i%23,side=i>=23?L:R;
    const spread=ramp(side.angle,-.37,.83),overhead=ramp(side.angle,.78,1.62);
    // Let the sleeve head roll off the canvas. Retain the clavicle's
    // changing height instead of pressing both sides to one level.
    const carry=Math.tanh(3*side.forward)*lastWalk;
    // In the raised pose the pad and sleeve are nearly tangent. A fixed
    // downward curl at that junction leaves a notch on top of the arm.
    const run=Math.max(0,k-14.4+2.6*overhead);
    const target=1.664-(.00307-.00121*spread-.00117*overhead)*k
      -(.00242*(1-ramp(side.angle,-.24,.57))+.00055*(1-spread))*run*run
      +.0034*overhead*run+.0026*(1-overhead)*bell((k-14)/2.1)
      -.003*carry*ramp(k,3,13);
    // A resting sleeve hangs from the end of the shoulder. Release the
    // support continuously as the elbow comes back against the rib cage.
    const relaxed=1.658-.00235*k-.0021*Math.max(0,k-15.4)**2
      +.003*bell((k-14.2)/1.8);
    // Fit over the shirt and the jacket canvas. Ease out before the sleeve
    // and release the constraint when the arm goes above shoulder level.
    const base=mix(target,relaxed,side.rest);
    const ease=.015+.011*ramp(k,6,15);
    const follow=ramp(k,3,7)*(1-ramp(k,14,20))*(1-ramp(side.angle,.44,1.06));
    const trim=skinLine[i]?T.MathUtils.clamp(base-skinLine[i]-ease,-.004,.021):0;
    delta[i]=profile[i]?T.MathUtils.clamp(base-trim*follow-profile[i],-.036,.047)*(1-.10*lastWalk):0;
   }
   for(const p of crest){
    const t=p.t;
    if(t<1||t>=21)continue;
    const i=Math.floor(t)+(p.x>0?23:0),f=t%1;
    const h=(delta[i-1]*(1-f)+delta[i]*(2-f)+delta[i+1]*(1+f)+delta[i+2]*f)*.25;
    const side=p.x>0?L:R;
    // Retain a fine setting-in seam, but support the bottom of the
    // small V where both panels rotate towards one another.
    const crown=mix(profile[i],profile[i+1],f);
    const depth=crown-p.Y;
    const fill=T.MathUtils.clamp(depth-.002,0,.006)*(1-ramp(depth,.009,.026))*ramp(side.angle,.32,.95);
    const edge=side.rest*ramp(t,16,19.8)*ramp(p.Y,1.485,1.568);
    const d=(h+fill)*ramp(t,1,3.4)*(1-ramp(t,16.5,21))*ramp(p.Y,1.485,1.577)*ramp(p.y,1.525,1.562)
      -.004*edge*(1-ramp(t,19,21))*ramp(p.y,1.525,1.556);
    a[p.j]+=d*p.dx;a[p.j+1]+=d*p.dy;a[p.j+2]+=d*p.dz;
   }
   if(!L.rest&&!R.rest)return;
   for(const p of cap){
    const rest=(p.x>0?L:R).rest;
    p.ease=rest*ramp(p.t,11,16)*ramp(p.y,1.526,1.563)*(1-ramp(abs(p.x),.285,.314));
   }
   for(let pass=0;pass<8;pass++){
    for(const p of cap){
     if(!p.ease||!p.near.length)continue;
     let x=0,y=0,z=0;
     for(const j of p.near){x+=a[j];y+=a[j+1];z+=a[j+2];}
     const n=p.near.length;
     p.mx=x/n-a[p.j];p.my=y/n-a[p.j+1];p.mz=z/n-a[p.j+2];
    }
    for(const p of cap){
     if(!p.ease||!p.near.length)continue;
     const w=.43*p.ease;
     a[p.j]+=w*p.mx;a[p.j+1]+=w*p.my;a[p.j+2]+=w*p.mz;
    }
   }
  }
  // Store the exact pre-walk coordinates so the residual never accumulates.
  const original=new Float32Array(walkMap.length/2*3);
  let lastWalk=0,lastPhase=0;
  function stride(weight,phase,restore){
   const frame=15*(phase-Math.floor(phase)),i=Math.floor(frame),t=frame-i;
   const span=walkFields.length/15,a=i*span,b=((i+1)%15)*span;
   // Periodic cubic interpolation keeps fabric velocity continuous, including
   // across heel strike at the clip boundary. Compute weights once per pose.
   const prev=(i+14)%15*span,next=(i+2)%15*span,scale=weight/6000;
   const c0=-.5*t*(1-t)*(1-t)*scale,c1=(1+t*t*(1.5*t-2.5))*scale;
   const c2=t*(.5+t*(2-1.5*t))*scale,c3=-.5*t*t*(1-t)*scale;
   const leg=slacks?.attributes.position.array,upper=coat?.attributes.position.array;
   for(let k=0,l=0;k<walkMap.length;k+=2){
    const id=walkMap[k],pos=id<0?leg:upper,j=id<0?-id-1:id;
    for(let d=0;d<3;d++,l++){
     if(restore)pos[j+d]=original[l];
     else{
      const idx=walkMap[k+1]+d;
      original[l]=pos[j+d];
      pos[j+d]+=c0*walkFields[prev+idx]+c1*walkFields[a+idx]+c2*walkFields[b+idx]+c3*walkFields[next+idx];
     }
    }
   }
  }
  let lastL,lastR;
  let lastLean=0,lastTwist=0,lastSide=0,lastSpan=0;
  const spine=new T.Matrix4(),chestInverse=chest.clone().invert();
  let lastLeft=-1,lastRight=-1,lastA=-1,lastB=-1;
  g.userData.fitHem=()=>{
   inv.copy(bones.Hips.matrixWorld).invert().premultiply(hipLocal);
   const {hip:left,knee:lk}=bend('Left'),{hip:right,knee:rk}=bend('Right');
   spine.multiplyMatrices(inv,bones.Spine2.matrixWorld).multiply(chestInverse);
   const lean=T.MathUtils.clamp(spine.elements[6],-.8,.8),twist=spine.elements[8],tilt=spine.elements[4];
   inv.copy(bones.Spine2.matrixWorld).invert().premultiply(chest);
   const L=elevation('Left'),R=elevation('Right'),a=L.angle,b=R.angle;
   const walk=walkFields&&g.userData.foldPhase?.find(p=>p.name==='walk'&&p.k>0);
   const weight=walk?.k||0,phase=walk?.time||0;
   for(const side of [L,R])side.rest=(1-ramp(side.angle,-.49,0))*(1-.85*weight);
   const span=bones.LeftShoulder.position.x-bones.RightShoulder.position.x;
   if(lastL&&span===lastSpan&&lastWalk===weight&&lastPhase===phase&&abs(lk-lastLK)+abs(rk-lastRK)+abs(L.forward-lastL.forward)+abs(R.forward-lastR.forward)+abs(L.bend-lastL.bend)+abs(R.bend-lastR.bend)+abs(lean-lastLean)+abs(twist-lastTwist)+abs(tilt-lastSide)+abs(left-lastLeft)+abs(right-lastRight)+abs(a-lastA)+abs(b-lastB)<.0001)return;
   if(lastWalk)stride(lastWalk,lastPhase,true);
   lastSpan=span;lastWalk=weight;lastPhase=phase;
   lastLK=lk;lastRK=rk;
   lastLean=lean;lastTwist=twist;lastSide=tilt;
   lastLeft=left;lastRight=right;lastA=a;lastB=b;
   lastL=L;lastR=R;
   for(const side of [L,R]){
    const tiltSide=side===L?tilt:-tilt;
    side.pitch=sleevePitch(side.angle);
    side.lift=ramp(-side.angle,0,.57);
    side.compression=T.MathUtils.clamp(.46-.39*side.sin+.46*side.forward+.35*lean+tiltSide,0,1.25);
    side.load=Math.min(1.2,side.rise+.55*abs(lean)+.41*abs(twist)+.5*Math.max(0,tiltSide));
    side.gather=ramp(side.angle,-.65,.43);
    side.drape=ramp(side.angle,-.64,.79)*(1-.32*ramp(side.angle,1,1.62));
   }
   for(const {j,i,targets,x,y,z,pad,arm,scye,fan,elbow,bodyFold,sleeveFold,bias,shoulderCanvas,wadding,diagonal,capFold} of raised){
    const side=x>0?L:R,{compression,load,gather}=side;
    const {start,end,w0,w1}=side.pitch;
    const out=coat.attributes.position.array;
    for(let k=0;k<3;k++)out[j+k]=(k===0?x:k===1?y:z)+.0005*((w0?w0*targets[start+i+k]:0)+w1*targets[end+i+k]);
    const lift=pad*side.lift;
    out[j]-=Math.sign(x)*.24*lift;
    out[j+1]+=(shirt?.4:1)*lift;
    // Round the shoulder canvas into a continuous sloping top line.
    // Compress only the crest and release it before the arm rises.
    if(y>1.59&&abs(x)<.214){
     const X=abs(x),cap=(shirt?1.651:1.656)-.125*(X-.10);
     const excess=out[j+1]-cap;
     const weight=ramp(X,.081,.103)*(1-ramp(X,.171,.214))*ramp(-(x>0?a:b),0,.46);
     out[j+1]-=.5*weight*(excess+Math.sqrt(excess*excess+.000016));
    }
    out[j+2]-=.44*lift;
    const c=1-arm+arm*side.cos,s=arm*side.sin;
    const up=side.rise*scye/Math.max(.42,c*c+s*s);
    out[j]+=Math.sign(x)*s*up*(1-abs(side.forward));
    out[j+1]+=c*up;
    out[j+2]+=(hq&&jacket?.125:1)*(compression*bodyFold+(.27+.65*side.bend+.34*compression)*sleeveFold);
    if(hq){
     out[j+2]+=bias*load+(.42*side.bend+(jacket?.29:0))*elbow+(jacket?.04:.24)*compression*bodyFold;
     out[j+1]+=load*.35*scye*bell((y-1.395)/.119);
     // Continue the shoulder canvas through the seam into a small sleeve roll.
     out[j+1]+=side.rise*shoulderCanvas;
     out[j+2]+=(jacket?gather:side.rise)*diagonal+wadding*(1+.19*side.rise);
     out[j]+=Math.sign(x)*.773*gather*capFold;
     out[j+1]+=.634*gather*capFold;
    }
    out[j+2]+=(hq&&jacket?.08:1)*side.rise*fan+side.bend*elbow+side.forward*arm*up*.65;
   }
   pressShoulders(L,R);
   for(const {i,ids,weights,depth} of pocket){
    const src=coat.attributes.position.array,dst=lapel.attributes.position.array;
    for(let k=0;k<3;k++)dst[3*i+k]=weights[0]*src[3*ids[0]+k]+weights[1]*src[3*ids[1]+k]+weights[2]*src[3*ids[2]+k]+(k===2?depth:0);
   }
   const kneeL=hq?lk*(1.82-.82*lk):lk,kneeR=hq?rk*(1.82-.82*rk):rk;
   const strideLoad=.52*abs(left-right);
   for(const p of trousers){
    const k=p.x>0?kneeL:kneeR,f=mix(right,left,p.side);
    const depth=hq?k*1.18*p.kneeZ+p.seat*(.83*f+.57*k)*p.direction:k*p.kneeZ;
    slacks.attributes.position.setXYZ(p.index,
     p.x+k*p.kneeX+(f+.52*k)*p.sideFold+f*p.hipX,
     p.y+f*p.hipY,
     p.z+depth+(.75*k+strideLoad)*p.fan*p.direction+f*p.hipZ);
   }
   if(slacks)changed.add(slacks);
   for(const {pos,i,y,z,ease,side,front,lift} of hems){
    const f=mix(right,left,side)*front*lift;
    const rise=mix(R.rise,L.rise,side);
    const compress=lean*(2*front-1)+tilt*(2*side-1);
    const fold=bell((y-1.14)/.093)*sin((y+.075*twist*(side-.5))*87);
    pos.setY(i,y+(hq?.117:.198)*f+ease*rise+.019*compress*lift);
    pos.setZ(i,z+(hq?.118:.097)*f+.009*fold*compress);
   }
   // The break and neck roll stay on the chest. Give only the outside
   // of the top collar a little lift as the corresponding shoulder turns.
   for(const {pos,i,x,y,z,support} of gorge){
    const arm=x>0?L:R;
    const lift=support*ramp(arm.angle,-.53,.92);
    const fall=arm.rest*ramp(abs(x),.087,.11)*ramp(y,1.54,1.65);
    pos.setXYZ(i,x+Math.sign(x)*.004*lift,y+.002*lift-.005*fall,z+.003*lift);
   }
   if(drape.length){
    const pos=coat.attributes.position.array;
    for(const {j,left,main,echo,waist,pit} of drape){
     const load=(left?L:R).drape;
     const depth=(open?.41:1)*((.0045+.013*load)*main+(.0005+.005*load)*echo+.0025*(1-load)*waist);
     pos[j+2]+=depth;
     pos[j]+=Math.sign(pos[j])*pit*depth*.32;
    }
   }
   if(weight)stride(weight,phase,false);
   for(const geo of changed){
    geo.attributes.position.needsUpdate=true;
    if(hq)panelNormals(geo,geo===coat);
    else geo.computeVertexNormals();
   }
  };
 }
}
