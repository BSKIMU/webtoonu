import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {twoTone} from './cloth-cel.js';
const $=s=>document.querySelector(s),root='./assets/mia/',stage=$('#stage'),seek=$('#seek'),info=$('#info');
const looks=[
 ['g06_g04','라글란 · 플레어','#fbfaf5','#344466'],['g06_g02','라글란 · 스커트 01','#f5efe5','#805563'],
 ['g06_g03','라글란 · 스커트 02','#e9e4db','#455650'],['g06_g16','흰 티 · 블루 팬츠','#fafafa','#57799d'],
 ['g05_none','프렌치 소매 미니','#69789a'],['g11_g12','후디 · 저지 팬츠','#535f50','#404d42'],
 ['g01_none','셔링 원피스','#9b5c61'],['g00_none','홀터넥 원피스','#354860']];
const labels=['홀터넥 원피스','셔링 원피스','스커트 01','스커트 02','180° 플레어 스커트','프렌치 소매 미니','라글란 반팔','Hana 01','Hana 02','Hana 03','카고 쇼츠','후디','저지 팬츠','패딩 재킷','크루넥 반팔','라글란 반팔 MV2','팬츠','티셔츠'];
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setClearColor(0xdfe5e2);
stage.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30),controls=new OrbitControls(camera,renderer.domElement);
controls.enablePan=false;controls.minZoom=.55;controls.maxZoom=7;
const light=new T.DirectionalLight(0xfff8ee,2.45),rim=new T.DirectionalLight(0xddeaff,1.35);
light.position.set(-.5,.9,.78);rim.position.set(.6,.65,-1);
scene.add(light,rim,new T.HemisphereLight(0xf7faff,0xd0c9c1,1.48));
const direction=light.position.clone().normalize();
let tri=true,cel=false,solo=false,hair=false,playing=false,token=0,all=[],guards=[],id='',frames=1,cy=.9,span=2,anim=0,avatar=null;
const set=(s,b)=>$(s).setAttribute('aria-pressed',String(b));
function draw(){
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 const count=tri?3:1;
 renderer.setScissorTest(true);
 for(let i=0;i<count;i++){
  const x=Math.floor(w*i/count),width=Math.floor(w*(i+1)/count)-x;
  if(tri)camera.position.set([0,4,0][i],cy,[4,0,-4][i]);
  camera.lookAt(controls.target);
  const dy=span*.5*Math.max(1,.522*h/width),dx=dy*width/h;
  Object.assign(camera,{left:-dx,right:dx,bottom:-dy,top:dy});camera.updateProjectionMatrix();
  renderer.setViewport(x,0,width,h);renderer.setScissor(x,0,width,h);renderer.render(scene,camera);
 }
}
controls.addEventListener('change',()=>{if(!tri)draw()});
new ResizeObserver(()=>{renderer.setSize(stage.clientWidth,stage.clientHeight);draw()}).observe(stage);
function view(split){
 tri=split;set('#tri',tri);set('#spin',!tri);controls.enabled=!tri;
 controls.target.set(0,cy,0);camera.position.set(0,cy,4);camera.zoom=1;controls.update();draw();
}
$('#tri').onclick=()=>view(true);$('#spin').onclick=()=>view(false);
async function file(name,signal){
 const dir=/^(Stand|Walk|Run|g\d\d_)/.test(name)?'./assets/'+$('#model').value+'/':root;
 const res=await fetch(dir+name,{signal});if(!res.ok)throw Error(name+' 로드 실패');
 return name.endsWith('.json')?res.json():res.arrayBuffer();
}
function read(buf){
 const parts=[];let off=0;
 while(off<buf.byteLength){
  const [t,n,k]=new Uint32Array(buf,off,3);off+=12;
  const index=new Uint32Array(buf,off,k);off+=4*k;
  const p=new Int16Array(buf,off,t*n*3);off+=p.byteLength+2*(p.length%2);
  parts.push({index,p,t,n});
 }
 return parts;
}
function attach({index,p,t,n},color,body=-1){
 const geo=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*n),3);
 geo.setAttribute('position',v);geo.setIndex(new T.BufferAttribute(index.slice(),1));
 const mat=new T.MeshStandardMaterial({color,roughness:.83,side:T.DoubleSide});
 const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;scene.add(obj);
 if(cel&&body<0)twoTone(mat,direction);
 all.push({obj,index,p,v,t,body});
}
function frame(){
 const i=+seek.value;
 $('output').textContent=(i+1)+' / '+frames;
 for(const [j,{obj,index,p,v,t,body}] of all.entries()){
  obj.visible=body<0||(!solo&&(body!==4||hair));if(!obj.visible)continue;
  const offset=Math.min(i,t-1)*v.array.length;
  for(let k=0;k<v.array.length;k++)v.array[k]=p[offset+k]*.0001;
  v.needsUpdate=true;
  if(guards.length&&(body===0||j===1&&body<0)){
   const idx=obj.geometry.index;idx.array.set(index);
   const row=guards[i];
   for(const list of body===0?row.slice(0,2):row.slice(2))for(const f of list)idx.array[3*f+1]=idx.array[3*f];
   idx.needsUpdate=true;
  }
  obj.geometry.computeVertexNormals();
 }
 draw();
}
function pause(){playing=false;cancelAnimationFrame(anim);$('#play').textContent='재생'}
$('#play').onclick=()=>{
 if(playing)return pause();
 playing=true;$('#play').textContent='정지';let last=performance.now(),f=+seek.value;
 function tick(now){
  f=(f+(now-last)*.03*parseFloat($('#speed').value))%(frames-1);last=now;
  if(Math.floor(f)!==+seek.value){seek.value=Math.floor(f);frame()}
  anim=requestAnimationFrame(tick);
 }
 anim=requestAnimationFrame(tick);
};
seek.oninput=()=>{pause();frame()};
$('#next').onclick=()=>{pause();seek.value=(+seek.value+1)%frames;frame()};
$('#body').onclick=()=>{solo=!solo;set('#body',solo);frame()};
$('#hair').onclick=()=>{hair=!hair;set('#hair',hair);frame()};
$('#cel').onclick=()=>{cel=!cel;set('#cel',cel);for(const {obj,body} of all)if(body<0)twoTone(obj.material,cel?direction:null);draw()};
let pending;
async function open(key){
 pause();pending?.abort();pending=new AbortController();const signal=pending.signal,seq=++token;
 const look=looks.find(l=>l[0]===key),move=$('#motion').value,xp=$('#solver').value;
 id=key;const name=look?key+'_'+move:key;
 const pieces=key.split('_').filter(k=>k!=='none');
 $('#title').textContent=look?look[1]:labels[+key.slice(1)];
 for(const b of document.querySelectorAll('aside button'))b.setAttribute('aria-pressed',String(b.dataset.id===key));
 $('#tools').hidden=$('#transport').hidden=!look;
 $('#patterns').replaceChildren();info.textContent='메시 준비 중…';$('#note').textContent='';
 for(const {obj} of all){scene.remove(obj);obj.geometry.dispose();obj.material.dispose()}
 all=[];guards=[];draw();
 try{
  const [mesh,av,guard]=await Promise.all([file(name+(look?xp:'')+'.mesh',signal),look&&avatar?.move!==move?file(move+'.mesh',signal):null,look&&!xp?file(name+'.guard',signal):null]);
  if(seq!==token)return;
  const cloth=read(mesh);frames=cloth[0].t;
  cloth.forEach((p,i)=>attach(p,look?look[i+2]:'#748896'));
  if(look){
   if(av)avatar={move,parts:read(av)};
   avatar.parts.forEach((p,i)=>attach(p,['#c3beb9','#c3beb9','#656766','#393741','#3b3636'][i],i));
   if(guard){
    const a=new Uint32Array(guard);let k=0;
    guards=Array.from({length:frames},()=>Array.from({length:cloth.length===1?1:3},()=>{const n=a[k++];return a.subarray(k,k+=n)}));
    if(k!==a.length)throw Error('접촉 데이터 불일치');
   }
   cy=.91;span=2.07;
  }else{
   const box=new T.Box3().setFromBufferAttribute(new T.BufferAttribute(cloth[0].p,3)),size=box.getSize(new T.Vector3());
   cy=box.getCenter(new T.Vector3()).y*.0001;span=Math.max(size.y,1.18*size.x,size.z)*.00012;
  }
  seek.max=frames-1;seek.value=move==='Stand'?frames-1:0;
  info.textContent=look?$('#model').selectedOptions[0].textContent+'   /   '+(xp?'XPBD':'NeDO')+'   ·   30 FPS':items.find(a=>a.id===id).name;
  $('#note').textContent=!look?'설치 의상에서 추출한 기본 메시입니다. 개별 피팅 전 형태입니다.':xp?'Blender Cloth Dynamics 비교 메시입니다. 접촉 보정 전이므로 피부가 비칠 수 있습니다.':'NeDO 보정본 · 좌우로 돌리려면 회전 3D를 선택하세요.'+(key.startsWith('g06_g0')?' 치마는 원본 단면으로 재구성한 시뮬레이션 메시입니다.':'');
  view(tri);frame();
  for(const piece of pieces){
   const paths=await file(piece+'.json',signal);
   if(seq!==token)return;
   for(const lines of paths){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 100 100');path.setAttribute('stroke','#305955');path.setAttribute('fill','none');
    path.setAttribute('d',lines.map(([a,b])=>'M'+a+'L'+b).join(''));svg.append(path);$('#patterns').append(svg);
   }
  }
 }catch(e){if(!signal.aborted){info.textContent='확인 필요 · '+e.message;console.error(e)}}
}
function entry(parent,key,title,pic){
 const b=document.createElement('button'),img=new Image();img.src=root+pic+'.png';img.alt='';b.dataset.id=key;
 b.append(img,title);b.onclick=()=>{if(location.hash==='#'+key)open(key);else location.hash=key};$(parent).append(b);
}
const items=await file('items.json');
$('#model').onchange=()=>{avatar=null;open(id)};
for(const [key,title] of looks)entry('#sets',key,title,key.endsWith('none')?key.slice(0,3):key.slice(-3));
for(const it of items)entry('#stock',it.id,labels[+it.id.slice(1)]+' · '+it.count,it.id);
$('#search').oninput=e=>items.forEach((it,i)=>$('#stock').children[i].hidden=!(labels[i]+it.name+(i>=2&&i<=4?'치마':'')).toLowerCase().includes(e.target.value.trim().toLowerCase()));
$('#motion').onchange=$('#solver').onchange=()=>open(id);
window.onhashchange=()=>{const key=location.hash.slice(1);open(looks.some(l=>l[0]===key)||items.some(it=>it.id===key)?key:looks[0][0])};
window.onhashchange();
