import {BoxGeometry,Mesh,MeshStandardMaterial,Group} from 'three';
// The carriage mesh uses metres, with the rail direction along X.
// Intersect the reflected view ray with the two ceiling diffusers in model space.
export function installSubwayFloor(root){
 const seen=new Set(),level={value:1};
 function bindLevel(shader){
  shader.uniforms.cabinLighting=level;
  shader.fragmentShader='uniform float cabinLighting;\n'+shader.fragmentShader;
 }
 root.traverse(o=>{
  for(const m of o.material?[].concat(o.material):[]){
   if(seen.has(m))continue;
   seen.add(m);
   if(m.transparent)m.depthWrite=false;
   if(m.name==='Ivory'||m.name==='PIS satin'||m.name==='Stainless'){
    m.customProgramCacheKey=()=> 'line02-bounce';
    m.onBeforeCompile=shader=>{
     bindLevel(shader);
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float ceilingMask=smoothstep(.66,.99,-inverseTransformDirection(normal,viewMatrix).y);
      outgoingLight+=vec3(.97,1.,.995)*ceilingMask*.224*cabinLighting;
      #include <opaque_fragment>`);
    };
   }
   if(!['Q9 centre','Q9 edge'].includes(m.name))continue;
   m.customProgramCacheKey=()=> 'line02-v1';
   m.onBeforeCompile=shader=>{
    bindLevel(shader);
    const header='varying vec3 cabinPoint; varying vec3 cabinEye;\n';
    shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cabinPoint=position;
     cabinEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;`);
    shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(cabinEye.y>0.02 && cabinPoint.y>-.001){
      vec3 ray=normalize(cabinPoint-cabinEye);
      vec2 hit=cabinPoint.xz+ray.xz*(2.252/max(.03,-ray.y));
      float wave=sin(34.*cabinPoint.x+sin(cabinPoint.z*41.))*.018+sin(69.*cabinPoint.z+9.*cabinPoint.x)*.012;
      float dist=abs(hit.y+wave)-1.021;
      float width=.142+.028*abs(hit.x-cabinPoint.x);
      float shine=exp(-dist*dist/(width*width))*(1.-smoothstep(5.8,15.,abs(hit.x)));
      float seams=.78+.22*smoothstep(.01,.09,abs(fract(hit.x/1.18)-.5));
      float occlusion=1.-.65*smoothstep(.68,1.19,abs(cabinPoint.z));
      vec3 cabinDiffuse=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
      float grain=fract(sin(dot(floor(cabinPoint.xz*330.),vec2(12.9898,78.233)))*43758.5453);
      float tint=.945+.06*grain+.018*sin(cabinPoint.x*3.3);
      outgoingLight=(cabinDiffuse*occlusion+vec3(.42,.47,.48)*shine*cabinLighting*seams*(.58+.42*pow(1.+ray.y,3.)))*tint;
     }
     #include <opaque_fragment>`);
   };
  }
 });
 // Shallow scenery beyond the open gangways stops the canvas showing through.
 const scenery=new Group();scenery.name='시청역 터널과 연결 통로';
 const cube=new BoxGeometry(1,1,1);
 function panel(x,y,z,w,h,d,color,emissive=0){
  const o=new Mesh(cube,new MeshStandardMaterial({color,emissive,roughness:.58}));
  if(emissive){o.name='연결 통로 등기구';o.material.name='Subway lamp';}
  o.position.set(x,y,z);o.scale.set(w,h,d);scenery.add(o);
 }
 panel(0,1.35,-2.8,21,3,.12,0x141d20);
 for(const side of [-1,1]){
  const x=side*11.25;
  panel(x,-.04,0,2.6,.08,1.38,0x777d80);
  panel(x,2.2,0,2.6,.1,1.38,0x9da3a6);
  panel(x,2.13,0,2.42,.035,.14,0xe3edee,0xc5cecf);
  panel(side*12.53,1.08,0,.06,2.2,1.42,0x154332);
  panel(side*12.48,1.25,0,.05,.89,.86,0x122729);
  for(const j of [-1,1]){
   panel(x,1.07,.665*j,2.6,2.17,.045,0x606f72);
   panel(x,.96,.62*j,2.58,.043,.052,0xaab2b6);
   for(let i=0;i<8;i++)panel(side*(10.04+i*.115),1.07,.62*j,.055,2.15,.065,0x253235);
  }
 }
 root.add(scenery);
 return level;
}
