import {gearShadow} from './gear-shadow.js';
import {Color,Vector3,BufferAttribute} from 'three';

// Estimate signed curvature along cloth edges before rasterisation. Sharing
// samples at each vertex keeps the cut continuous across adjacent triangles.
const activePanels=new WeakSet();
export function updateFoldField(geo){
 if(!activePanels.has(geo))return;
 const {position,normal,clothBend}=geo.attributes;
 const p=position.array,n=normal.array,idx=geo.index.array,out=clothBend.array;
 const sums=geo.userData.bendSums??=new Float32Array(out.length);
 out.fill(0);sums.fill(0);
 for(let k=0;k<idx.length;k++){
  const a=idx[k],b=idx[k%3===2?k-2:k+1],i=3*a,j=3*b;
  const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
  const l2=x*x+y*y+z*z;
  if(l2<1e-8)continue;
  const turn=x*(n[j]-n[i])+y*(n[j+1]-n[i+1])+z*(n[j+2]-n[i+2]);
  const bend=Math.max(-38,Math.min(38,turn/l2));
  out[a]+=bend;out[b]+=bend;sums[a]++;sums[b]++;
 }
 for(let i=0;i<out.length;i++)out[i]=out[i]*2/(sums[i]||1);
 clothBend.needsUpdate=true;
}

// A cut owns its key-light vector. Skinned and baked meshes use the same
// view-space geometry normal, ignoring the weave bump at the light boundary.
const patches=new WeakMap();
export function twoTone(material,direction,folds=false,panel=false,head=false,gear=null,palette=null){
 const old=patches.get(material);
 if(old){
  if(direction&&old.gear===gear&&old.palette===palette){old.light.value=direction;return;}
  material.onBeforeCompile=old.compile;
  material.customProgramCacheKey=old.key;
  patches.delete(material);material.needsUpdate=true;
  if(!direction)return;
 }
 if(!direction||!material.isMeshStandardMaterial&&!material.isMeshPhongMaterial)return;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey,cache=key.call(material);
 const light={value:direction},base={value:material.userData.celBase==null?material.color:new Color(material.userData.celBase)};
 const patch={compile,key,light,gear,palette};
 patches.set(material,patch);
 material.customProgramCacheKey=()=>cache+'-cel-v9-'+!!gear+'-'+folds+'-'+panel+'-'+head+'-'+!!material.userData.pressedCollar;
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  if(gear){
   Object.assign(shader.uniforms,gear);
   shader.vertexShader='uniform mat4 gearVP; varying vec3 gearCoord;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    gearCoord=(gearVP*vec4(cameraPosition+mvPosition.xyz*mat3(viewMatrix),1.)).xyz*.5+.5;
   `);
   shader.fragmentShader='uniform sampler2D gearDepth; varying vec3 gearCoord;\n'+shader.fragmentShader;
  }
  shader.uniforms.clothKey=light;
  shader.uniforms.celBase=base;
  shader.uniforms.celLit={value:patch.palette?.lit??new Color(1,1,1)};
  shader.uniforms.celShade={value:patch.palette?.shade??new Color(1,1,1)};
  shader.fragmentShader='uniform vec3 celLit, celShade;\n'+shader.fragmentShader;
  if(head){
   shader.vertexShader='varying float vEar;\n'+shader.vertexShader;
   shader.fragmentShader='varying float vEar;\n'+shader.fragmentShader;
   // Smooth the facial planes in bind space before Three applies the head bones.
   shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    vec3 face=(position-vec3(0.,1.794,-.039))/vec3(.079,.116,.096);
    float mask=smoothstep(1.674,1.742,position.y)*(1.-smoothstep(.09,.13,abs(position.x)));
    vEar=smoothstep(.071,.08,abs(position.x))*(1.-smoothstep(.019,.031,abs(position.y-1.776)))*(1.-smoothstep(.019,.033,abs(position.z+.058)));
    objectNormal=normalize(mix(objectNormal,normalize(face+vec3(0.,0.,.0001)),mask*.69*(1.-vEar)));
   `);
  }
  if(panel){
   shader.vertexShader='attribute float clothBend; varying float vBend;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBend=clothBend;');
   shader.fragmentShader='varying float vBend;\n'+shader.fragmentShader;
  }
  shader.fragmentShader='uniform vec3 clothKey; uniform vec3 celBase;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
   #ifdef FLAT_SHADED
    vec3 nCloth=normal;
   #else
    vec3 nCloth=normalize(vNormal);
    #ifdef DOUBLE_SIDED
     if(!gl_FrontFacing)nCloth=-nCloth;
    #endif
   #endif
   float ndlCloth=dot(nCloth,normalize(mat3(viewMatrix)*clothKey));
   // Keep large shadow shapes. Creases and the light-facing silhouette
   // change the binary mask, never add a third shade.
   float facing=abs(dot(nCloth,normalize(vViewPosition)));
   float field=ndlCloth-.09+.12*(1.-smoothstep(.01,.14,facing));
   if(${folds?"true":"false"}){
    ${panel?'float bend=vBend;':`
    vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
    vec3 nx=dFdx(nCloth),ny=dFdy(nCloth);
    // Signed curvature of the deformed cloth. Bias the boundary, never
    // the pigment. A trough cuts into light, a ridge opens up a shadow.
    float px2=max(1e-9,min(dot(dx,dx),dot(dy,dy)));
    float bend=dot(nx,dx)/(dot(dx,dx)+.2*px2)+dot(ny,dy)/(dot(dy,dy)+.2*px2);
    `}
    float valley=smoothstep(5.,28.,-bend);
    float crest=smoothstep(15.,42.,bend);

    field+=smoothstep(.06,.32,facing)*(.29*crest-.54*valley);
   }
   #ifdef USE_COLOR
    ${material.userData.pressedCollar?'field-=1.4*(1.-smoothstep(.76,.91,vColor.r));':''}
   #endif
   vec3 inkCloth=min(vec3(.94),celBase*vec3(1.20,1.16,1.10)+vec3(.019,.020,.022));
   vec3 shade=vec3(.32,.365,.43);
   if(${folds?"false":"true"}){
    field=ndlCloth+.25+.16*facing;
    ${head?'field=mix(field,ndlCloth-.13,vEar);':''}
    shade=vec3(.61,.65,.72);
   }
   float aa=clamp(fwidth(field)*.55,.001,.085);
   float lit=smoothstep(-aa,aa,field);
   ${gear?`
    if(all(greaterThan(gearCoord,vec3(0.)))&&all(lessThan(gearCoord,vec3(1.)))){
     float hits=0.;
     for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      float z=texture2D(gearDepth,gearCoord.xy+vec2(float(x),float(y))*.00097).r;
      hits+=step(z+.00038,gearCoord.z);
     }
     lit*=1.-smoothstep(1.,7.,hits);
    }
   `:''}
   float darkFabric=1.-smoothstep(.03,.32,max(inkCloth.r,max(inkCloth.g,inkCloth.b)));
   vec3 illumination=mix(shade*celShade,celLit,lit);
   gl_FragColor.rgb=inkCloth*mix(illumination,mix(shade,vec3(1.),lit),darkFabric*.52);
  `);
 };
 material.needsUpdate=true;
}
// One pair of linear colours per scene keeps the cel boundary crisp as the light changes.
function scenePalette(e){
 const s=e.state.look,p=e.celPalette??={lit:new Color(),shade:new Color()};
 const ambient=e.ambient,key=e.sun;
 const sky=ambient.intensity===0&&s.hdriNatural!==false&&s.skyPreset?.startsWith('hdri-')&&e.hdriLighting;
 const bounce=ambient.color.clone().lerp(ambient.groundColor,.36);
 const daylight=sky?e.fillLight.color:ambient.color;
 const strength=sky?.mean!=null?Math.min(1.3,sky.mean*(s.hdriLight??1))*.26:
  ambient.intensity*.17+Math.min(4,key.intensity)*.047+e.fillLight.intensity*.08;
 const gain=Math.min(.84,Math.max(.23,(.20+strength)*Math.pow(s.exposure??1,.72)));
 const warm=e.updateCafe?Math.min(.5,.32*(s.cafeLamps??1)):0;
 p.lit.setRGB(1,1,1).lerp(daylight,.24).lerp(key.color,.32).lerp(new Color(0xffdfbb),warm).multiplyScalar(gain);
 p.shade.copy(p.lit).lerp(bounce.multiplyScalar(gain),.44).multiplyScalar(.83);
 return p;
}
export function syncCloth(editor){
 const on=!!editor.state?.look?.clothCel;
 const palette=on?scenePalette(editor):null;
 const key=editor.clothKey??=new Vector3();
 key.subVectors(editor.sun.position,editor.sun.target.position).normalize();
 for(const figure of editor.figures.children){
  const gear=gearShadow(editor,figure,on);
  const denim=figure.userData.denimMeshes;
  const rig=figure.userData.motionRig;
  figure.traverse(o=>{
   if(!o.isMesh||o.userData.poseMarker||o.userData.surfaceInk)return;
   const fabric=/^(Tailor |PoseFold |Blender · Crew)/.test(o.name)||!!denim?.includes(o);
   if(!fabric&&!(rig&&o.isSkinnedMesh)&&!o.parent?.name.startsWith('PoseFold sneaker'))return;
   const geo=o.geometry,panel=!!(geo.index&&geo.attributes.restNormal&&o.name.startsWith('PoseFold ')&&o.visible);
   if(panel){
    if(on&&!geo.attributes.clothBend)geo.setAttribute('clothBend',new BufferAttribute(new Float32Array(geo.attributes.position.count),1));
    if(on&&!activePanels.has(geo)){
     activePanels.add(geo);updateFoldField(geo);
    }else if(!on)activePanels.delete(geo);
   }
   if(on&&!fabric&&!geo.boundingBox)geo.computeBoundingBox();
   const box=geo.boundingBox;
   const head=!fabric&&!!box&&box.max.y>1.89&&box.max.y<1.93&&box.min.y<.1;
   for(const mat of [].concat(o.material))twoTone(mat,on?key:null,fabric,panel,head,gear,palette);
  });
 }
}
