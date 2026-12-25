// R15 uses world metres. Night spill is sampled in the original street coordinate frame.
import * as T from 'three';
import {radiance} from './seodam-radiance.js';
const pane=/^(officeGlass|screenGlass|blueSlate|tintedBlue|bronzeFilm|shadowGlass|officeDim|nightGlass|oliveFilm|haze grey.*)$/;
function preparePane(o){
 const g=o.geometry
 if(g.hasAttribute('sdEmission'))return
 const p=g.getAttribute('position'),idx=g.index,attr=new T.BufferAttribute(new Uint8Array(p.count*3),3,true)
 // Join triangles by vertex before deciding which office lights stay on.
 const parent=new Uint32Array(p.count)
 for(let i=0;i<p.count;i++)parent[i]=i
 function find(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 if(idx)for(let i=0;i<idx.count;i+=3){
   const a=find(idx.getX(i));parent[find(idx.getX(i+1))]=a;parent[find(idx.getX(i+2))]=a
 }
 const v=new T.Vector3(),colors=[[.49,.32,.174],[.19,.29,.372],[.33,.246,.169]]
 for(let i=0;i<p.count;i++){
   if(parent[i]!==i)continue
   v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
   const seed=Math.floor(v.x*.42)*41+Math.floor(v.z*.51)*61+Math.floor(v.y*.31)*137
   const k=((seed%23)+23)%23
   if(k<(Math.abs(v.z)>38?2:6))attr.setXYZ(i,...colors[k%3])
 }
 for(let i=0;i<p.count;i++)if(parent[i]!==i)attr.copyAt(i,attr,find(i))
 g.setAttribute('sdEmission',attr)
}

export async function streetRig(root,renderer){
 const spill=await new T.TextureLoader().loadAsync(new URL('./assets/scenes/seodam-r15-spill.png',import.meta.url).href);
 spill.flipY=false;spill.colorSpace=T.NoColorSpace;
 const materials=new Set(),views=new Map(),worldToStreet=new T.Matrix4();
 root.updateWorldMatrix(true,true);
 root.traverse(o=>{
  if(o.isMesh){
   materials.add(o.material);
   if(pane.test(o.material.name))preparePane(o);
  }
  if(o.isPerspectiveCamera)views.set(o.name.split('_')[0],o);
 });
 const night={value:0},sources=[],street=/^(R9 Zebra|R9 White|R9 Centre|asphalt|pave|granite|curb|edgeCourseV?|graniteApron|yellow|marking|stripe|studOchre|tactileOchre|utilityCover|ironPatina|land|newCastIron|slate|concrete|yellowTile|stonePale|floorTile|tarmac|asphaltSeam|steel|mastGrey|girderPaint|towerPaint|bridgepaint|silverTrim|gunmetal|autoSteel|autoRubber|autoTyre|rail|walnut|darkSteel|suBlade|suLime)$/
 for(const m of materials){
   const name=m.name
   if(name==='glassShop'){m.opacity=.093;m.clearcoat=.19;m.envMapIntensity=.36}
   if(m.transparent){m.depthWrite=false;m.forceSinglePass=true}
   if(m.normalMap)m.normalMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
   if(/^(opticBlack|lampOff|redCore|greenCore|leftOff)$/.test(name)){
     // Keep the sky reflection diffuse enough to show each LED under the visor.
     m.clearcoat=.13;m.clearcoatRoughness=.52;m.roughness=.49
     if(name==='opticBlack'){m.clearcoat=.03;m.roughness=.66;m.metalness=.08}
   }
   const mode=pane.test(name)?2:street.test(name)?1:0
   if(mode){
     const prev=m.onBeforeCompile,base=m.customProgramCacheKey()
     m.customProgramCacheKey=()=>base+'-sd-'+mode
     m.onBeforeCompile=function(sh,renderer){
       prev.call(this,sh,renderer)
       sh.uniforms.sdLevel=night;sh.uniforms.sdInverse={value:worldToStreet}
       sh.uniforms.sdAtlas={value:spill}
       sh.vertexShader='uniform mat4 sdInverse; varying vec3 sdWorld;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nsdWorld = (sdInverse * modelMatrix * vec4(transformed,1.0)).xyz;')
       const light=mode===1?`
       if(sdLevel>0.001 && sdWorld.y>-.06 && sdWorld.y<4.5 && abs(sdWorld.z)<46.0){
         vec2 uvLight=vec2(sdWorld.x/600.0,-sdWorld.z*(4096.0/384000.0))+.5;
         vec3 e=texture2D(sdAtlas,uvLight).rgb;
         float up=dot(normal,viewMatrix[1].xyz);
         outgoingLight+=sdLevel*diffuseColor.rgb*(e*e*2.0)*(.28+.72*max(0.,up))*(1.-smoothstep(1.,4.5,sdWorld.y));
       }`:`
       if(sdLevel>.001 && sdWorld.y>4.25){
          vec3 wn=normalize(vec3(dot(normal,viewMatrix[0].xyz),dot(normal,viewMatrix[1].xyz),dot(normal,viewMatrix[2].xyz)));
          // One choice per original window pane, never a noisy speckle pattern.
          if(abs(wn.y)<.28)outgoingLight+=sdLevel*sdPane;
       }`
       if(mode===2){
         sh.vertexShader='attribute vec3 sdEmission; varying vec3 sdPane;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsdPane=sdEmission;')
       }
       sh.fragmentShader='varying vec3 sdWorld; uniform float sdLevel; uniform sampler2D sdAtlas;\n'+(mode===2?'varying vec3 sdPane;\n':'')+sh.fragmentShader.replace('#include <opaque_fragment>',light+'\n#include <opaque_fragment>')
     }
   }
   const v=radiance[name]
   if(!m.emissive)continue
   const day=m.emissive.clone().multiplyScalar(m.emissiveIntensity)
   const dark=v?new T.Color(v[1],v[2],v[3]).multiplyScalar(v[0]):day.clone()
   if(name==='Glow10')dark.setRGB(3.6,2.95,2.21)
   if(name==='Ivory11')dark.setRGB(1.09,.96,.7)
   if(/^(Print15|Merch14|Print13|R11 Print|R10 Print)/.test(name))dark.setRGB(.52,.5,.47)
   if(name==='midnight')dark.setRGB(.005,.012,.03)
   if(name==='stripe'||name==='R9 Zebra')dark.setRGB(.024,.026,.031)
   if(name==='signType')dark.setRGB(.46,.48,.5)
   if(name==='greenFoil'||name==='blueFoil')dark.multiplyScalar(2.5)
   if(/^(redLight|go|walkGreen|edgeGo|edgeLed)$/.test(name)){
     day.multiplyScalar(.73);dark.multiplyScalar(.88)
   }
   if(/^(Merch14|Print15|Print13|R11 Print|R10 Print|SU Print)/.test(name)&&m.map&&!m.emissiveMap)m.emissiveMap=m.map
   if(v||!day.equals(dark)){m.emissiveIntensity=1;sources.push([m,day,dark])}
 }
 const fog=new T.Fog(0xbacbd7,224,458);
 return {
  dispose(){spill.dispose();},
  frame(editor,id){
   const source=views.get(id);if(!source)return;
   source.getWorldPosition(editor.camera.position);
   const dir=source.getWorldDirection(new T.Vector3());
   editor.controls.target.copy(editor.camera.position).addScaledVector(dir,id==='57'?74:id==='125'?25:9);
   delete editor.state.focalLength;
   editor.camera.fov=editor.state.fov=T.MathUtils.clamp(source.fov*1.18,24,68);
   editor.camera.updateProjectionMatrix();editor.controls.update();editor.storeCamera();editor.invalidate();
  },
  apply(e,s){
   root.updateWorldMatrix(true,false);worldToStreet.copy(root.matrixWorld).invert();
   const a=T.MathUtils.clamp((s.night||0)/100,0,1),sunset=Math.sin(Math.PI*a);
   const darkness=T.MathUtils.smoothstep(a,.22,1);
   night.value=T.MathUtils.smoothstep(a,.38,.98);
   for(const [m,base,dim] of sources)m.emissive.copy(base).lerp(dim,night.value);
   e.scene.fog=fog;
   fog.color.set(0xbacbd7).lerp(new T.Color(0xffc8a9),sunset*.68).lerp(new T.Color(0x213355),darkness);
   // Retain manual controls, and match the viewer's blue hour when using the default rig.
   if(s.skyPreset==='hdri-day'){
    e.sun.intensity*=1-T.MathUtils.smoothstep(a,.015,.861);
    e.sun.color.lerp(new T.Color(0xff9955),sunset);
    e.ambient.color.set(s.ambientColor).lerp(new T.Color(0x7fafff),darkness);
    e.ambient.groundColor.set(s.ground).lerp(new T.Color(0xac8a82),darkness);
    e.ambient.intensity=s.ambient*(1-.46*a)*(1-.68*darkness);
    e.scene.environmentIntensity=s.hdriLight*(1-.88*a);
   }
  }
 };
}
