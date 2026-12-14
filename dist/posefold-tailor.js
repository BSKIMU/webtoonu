import * as T from 'three'
export function tailor(scene,denim,bind,rise){
 const chan=false
 const grid=new Float32Array(bind.length/5*3)
 const belt=new T.Group();scene.add(belt)
 const mats=[0x385573,0x1e3248,0xd3a362,0x16263b,0xb9afa1,0x516983,0xb27448].map((color,i)=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:i===4?.32:.81,metalness:i===4||i===6?.72:0}))
 const pi=Math.PI, groups=mats.map(()=>({idx:[],coords:[],uv:[]}))
 // Each strip samples the deformed waistband. Stitch gaps are cut into the index buffer.
 function patch(n,k,fn,mat,stitch=false){
  const {idx,coords,uv}=groups[mat]
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   const [a,y,r]=fn(i/n,j/k)
   const u=120+120*a/pi,v=(y-.875)/.0035
   const x=Math.max(0,Math.min(239,Math.floor(u))),h=Math.max(0,Math.min(55,Math.floor(v)))
   const b=coords.length
   coords.push([3*(x+h*241),u-x,v-h,r])
   uv.push(a*.96,y*6.2)
   if(i*j&&(!stitch||i%4))idx.push(b-k-2,b-1,b,b-k-2,b,b-k-1)
  }
 }
 function seam(n,fn,mat=2){patch(n*4,1,fn,mat,mat===2)}
 function stud(a,y,r,size=.004,m=6){
  patch(32,8,(t,j)=>[a+size*6.4*Math.sin(2*pi*t)*j,y+size*Math.cos(2*pi*t)*j,r+.0018*Math.sin(pi*j)+.001*j],m)
 }
 function tack(a,y,w,r){
  patch(8,1,(t,j)=>[a+w*(t-.5),y+.003*j,r],1)
  patch(32,1,(t,j)=>[a+w*(t-.5)+.006*j,y+.0033*j,r+.00065],2,true)
 }
 // Folded waistband, overlap, buttonhole, shank and stamped metal rim.
 patch(240,12,(t,j)=>[(2*t-1)*pi,1.029+.042*j,.002+.0028*Math.sin(pi*j)**.35],0)
 for(const y of [1.031,1.036,1.065,1.069])seam(216,(t,j)=>[(2*t-1)*pi,y+.0011*j,.0053])
 patch(12,8,(t,j)=>[-.206+.262*t,1.03+.04*j,.0056],0)
 patch(14,2,(t,j)=>[-.127+.166*t,1.048+.004*j,.006],3)
 stud(0,1.05,.0065,.0105,4);stud(0,1.05,.0086,.007,1);stud(0,1.05,.009,.0056,4)
 for(const a of [-pi+.048,-2.38,-1.39,-.51,.51,1.39,2.38]){
  patch(9,20,(t,j)=>[a+(t-.5)*.094,1.015+.055*j,.0065+.004*Math.sin(j*pi)-.0012*Math.cos(2*t*pi)],5)
  for(const sign of [-1,1])seam(13,(t,j)=>[a+sign*.032+j*.007,1.016+.053*t,.0086+.004*Math.sin(t*pi)])
  for(const y of [1.016,1.065])tack(a,y,.081,.0095)
 }
 // J-shaped fly, front rise, pocket bags and right-hand coin pocket.
 const fly=t=>.222*Math.sqrt(1-(1-t)**9)
 patch(12,52,(t,j)=>[-fly(j)*t,.905+.124*j,.003+.002*(1-t)],0)
 patch(3,48,(t,j)=>[-.011+.027*t,(chan?.922:.902)+(chan?.108:.128)*j,chan?.0038:.0054],3)
 for(const d of [.9,1])seam(36,(t,j)=>[-fly(t)*d+.008*j,.905+.124*t,.0057])
 seam(33,(t,j)=>[.027+.008*j,.902+.127*t,.005])
 tack(-.16,.923,.077,.006)
 for(const sign of [-1,1]){
  const curve=t=>1.028-.082*(1-(1-t)**1.9)
  patch(48,4,(t,j)=>[sign*(.61+.73*t),curve(t)-.009*j,.003+.001*Math.sin(j*pi)],0)
  patch(48,1,(t,j)=>[sign*(.61+.73*t),curve(t)+.0024*j,.004],3)
  for(const y of [0,.005])seam(32,(t,j)=>[sign*(.61+.73*t),curve(t)-.002-y+.0011*j,.0048])
  for(const t of [.04,.96]){const a=sign*(.61+.73*t);stud(a,curve(t)-.003,.005);tack(a,curve(t)-.011,.057,.005)}
  // Reinforce the rear patch pocket openings.
  if(chan){
   const edge=t=>.983+.010*t
   const bottom=t=>.887+.024*Math.abs(2*t-1)
   patch(28,24,(t,j)=>[sign*(2.06+.85*t),bottom(t)*(1-j)+edge(t)*j,.003+.0015*j],5)
   for(const d of [.003,.007]){
    seam(31,(t,j)=>[sign*(2.06+.85*t),edge(t)-d+.0012*j,.0056])
    seam(31,(t,j)=>[sign*(2.06+.85*t),bottom(t)+d+.0012*j,.0049])
    for(const a of [0,1])seam(21,(t,j)=>[sign*(2.06+.85*a+(1-2*a)*d*6+.008*j),bottom(a)+t*(edge(a)-bottom(a)),.0055])
   }
   for(const t of [0,1])tack(sign*(2.09+.79*t),edge(t)-.009,.065,.006)
  }else for(const a of [2.19,2.81])tack(sign*a,.954,.06,.004)
  // Two lines of topstitch follow the sloping back yoke.
  const yoke=t=>.97+.047*t**1.22
  patch(64,4,(t,j)=>[sign*(pi-1.64*t),yoke(t)+.011*j,.002+.002*Math.sin(j*pi)],0)
  patch(64,1,(t,j)=>[sign*(pi-1.64*t),yoke(t)-.002*j,.003],1)
  for(const y of [.002,.007])seam(56,(t,j)=>[sign*(pi-1.64*t),yoke(t)+y+.0012*j,.0046])
 }
 patch(20,16,(t,j)=>[-1.225+.367*t,.951+.059*j+.005*t,.003+.0025*j],0)
 for(const y of [.999,1.006])seam(14,(t,j)=>[-1.225+.367*t,y+.005*t+.0012*j,.006])
 for(const a of [-1.21,-.875]){
  seam(11,(t,j)=>[a+.008*j,.961+.048*t,.006]);stud(a,1.005,.006)
 }
 patch(32,6,(t,j)=>[pi-.085+.085*j,.909+.121*t,.0037],0)
 for(const a of [.012,.055])seam(30,(t,j)=>[pi-a-.008*j,.909+.121*t,.0052])
 // A short ribbon follows the mesh path between the two rises.
 if(!chan)for(const [m,shift,half] of [[0,0,.005],[2,-.0028,.00055],[2,.0028,.00055]]){
  const {idx,coords,uv}=groups[m]
  for(let i=0;i<rise.length;i++){
   const b=coords.length
   for(const s of [-1,1]){coords.push([-1,i,shift+s*half,m===0?.002:.003]);uv.push(s*.07,i*.18)}
   if(i)idx.push(b-2,b-1,b,b,b-1,b+1)
  }
 }
 // Use the denim's own twill grain, leaving out the printed panel seams.
 const tile=document.createElement('canvas');tile.width=tile.height=256
 const ctx=tile.getContext('2d'),image=denim.map?.image
 if(image)ctx.drawImage(image,image.width*.072,image.height*.29,image.width*.10,image.height*.11,0,0,256,256)
 const tex=ctx.getImageData(0,0,256,256).data
 let avg=0
 for(let i=0;i<tex.length;i+=4)avg+=tex[i+1]/65536
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const w=213+2.2*(tex[4*(x+y*256)+1]-avg)+24*Math.cos((x+y)*pi/2)+32*Math.sin(137*x+281*y+x*y)
  tex.set([w,w,w,255],4*(x+y*256))
 }
 const weave=new T.DataTexture(new Uint8Array(tex.buffer),256,256)
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.anisotropy=6;weave.generateMipmaps=true;weave.minFilter=T.LinearMipmapLinearFilter;weave.magFilter=T.LinearFilter;weave.needsUpdate=true
 for(const i of [0,5])mats[i].map=weave
 groups.forEach(({idx,coords,uv},i)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(coords.length*3),3));geo.setIndex(idx)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mesh=new T.Mesh(geo,mats[i]);mesh.frustumCulled=false;belt.add(mesh);groups[i].geo=geo
 })
 const uAxis=new T.Vector3(),vAxis=new T.Vector3(),normal=new T.Vector3(),point=new T.Vector3(),tmp=new T.Vector3()
 const outer=null
 const strips=[]
 if(outer)for(let side=0;side<2;side++)for(const [a,b,m,r] of [[0,9,0,.0018],[2,3,2,.0029],[6,7,2,.0029]]){
  const g=new T.BufferGeometry(),idx=[],uv=[]
  for(let i=0;i<99;i++){
   const k=2*i
   if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
   uv.push(0,i*.057,.063,i*.057)
  }
  g.setIndex(idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(594),3))
  const mesh=new T.Mesh(g,mats[m]);mesh.frustumCulled=false;belt.add(mesh)
  strips.push({side,a,b,r,g})
 }
 function legSeam(p){
  for(const {side,a,b,r,g} of strips){
   const pos=g.attributes.position
   for(let i=0;i<99;i++)for(let j=0;j<2;j++){
    const k=5*(side*990+(j?b:a)*99+i),u=outer[k+3],v=outer[k+4]
    for(let d=0;d<3;d++)pos.array[6*i+3*j+d]=p[3*outer[k]+d]*u+p[3*outer[k+1]+d]*v+p[3*outer[k+2]+d]*(1-u-v)+(d?0:(2*side-1)*r)
   }
   pos.needsUpdate=true;g.computeVertexNormals()
  }
 }
 // Follow the knitted hem over the raised loop faces in the moving waistband plane.
 function clearance(p,start=0){
  const at=(x,y)=>new T.Vector3().fromArray(grid,3*(y*241+x))
  const origin=at(60,50).lerp(at(180,50),.5)
  const right=at(180,50).sub(at(60,50)).normalize()
  const front=at(120,50).sub(at(0,50)).normalize()
  const up=new T.Vector3().crossVectors(front,right).normalize()
  front.crossVectors(right,up).normalize()
  const radii=new Float32Array(96)
  const v=new T.Vector3()
  for(let i=0;i<240;i++)for(const j of [41,46,51,55]){
   v.fromArray(grid,3*(j*241+i)).sub(origin)
   const x=v.dot(right),z=v.dot(front),k=Math.round(48*Math.atan2(x,z)/pi+48)%96
   radii[k]=Math.max(radii[k],Math.hypot(x,z))
  }
  for(let i=start;i<p.length;i+=3){
   v.fromArray(p,i).sub(origin)
   const h=Math.abs(v.dot(up))
   if(h>.09)continue
   const x=v.dot(right),z=v.dot(front),r=Math.hypot(x,z)
   if(r<.065||r>.245)continue
   const k=48*Math.atan2(x,z)/pi+48,b=Math.floor(k),f=k-b
   const R=(radii[(b+95)%96]*(1-f)+radii[b%96]*(2-f)+radii[(b+1)%96]*(1+f)+radii[(b+2)%96]*f)*.25
   const push=Math.max(0,Math.min(chan?.009:.035,R+(chan?.008:.014)-r))*(1-T.MathUtils.smoothstep(h,.032,.088))
   if(push>0)v.addScaledVector(right,push*x/r).addScaledVector(front,push*z/r).add(origin).toArray(p,i)
  }
 }

 function update(p){
  if(!belt.visible)return
  if(outer)legSeam(p)
  for(let i=0,k=0;i<bind.length;i+=5){
   const a=3*bind[i],b=3*bind[i+1],c=3*bind[i+2],u=bind[i+3],v=bind[i+4]
   for(let j=0;j<3;j++)grid[k++]=u*p[a+j]+v*p[b+j]+(1-u-v)*p[c+j]
  }
  const across=tmp.fromArray(grid,3*(241*12+124)).sub(point.fromArray(grid,3*(241*12+116))).normalize()
  for(const {geo,coords} of groups){
   const pos=geo.attributes.position
   let index=0
   for(const [b,u,v,r] of coords){
    if(b<0){
     vAxis.fromArray(p,3*rise[Math.min(u+1,rise.length-1)]).sub(point.fromArray(p,3*rise[Math.max(0,u-1)]))
     normal.crossVectors(across,vAxis).normalize()
     point.fromArray(p,3*rise[u]).addScaledVector(across,v).addScaledVector(normal,r).toArray(pos.array,index);index+=3;continue
    }
    for(let k=0;k<3;k++){
     const j=b+k,x=grid[j],dx=grid[j+3]-x,dy=grid[j+723]-x,dxy=grid[j+726]-x-dx-dy
     pos.array[index++]=x+u*dx+v*dy+u*v*dxy
     uAxis.setComponent(k,dx+v*dxy);vAxis.setComponent(k,dy+u*dxy)
    }
    normal.crossVectors(uAxis,vAxis).normalize()
    pos.array[index-3]+=r*normal.x;pos.array[index-2]+=r*normal.y;pos.array[index-1]+=r*normal.z
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
  }
 }
 return {belt,update,weave,clearance,tint(c){for(const i of [0,1,3,5])mats[i].color.copy(c).multiplyScalar([.78,.28,0,.16,0,.96][i])}}
}
