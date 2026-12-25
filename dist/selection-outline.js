import * as T from 'three';
import {targetMeshes} from './scene-selection.js?v=20261027-studio4';

// Selection and cel ink share the visibility pass. Only cel ink reaches captures.
export class SelectionOutline{
 constructor(editor){
  this.e=editor;this.white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});this.black=new T.MeshBasicMaterial({color:0x000000,toneMapped:false,fog:false});
  this.screen=new T.Scene();this.camera=new T.Camera();
  this.material=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{mask:{value:null},texel:{value:new T.Vector2()},color:{value:new T.Color('#ffc34d')}},vertexShader:'varying vec2 uvMask; void main(){uvMask=uv;gl_Position=vec4(position,1.0);}',fragmentShader:`
   uniform sampler2D mask;uniform vec2 texel;uniform vec3 color;varying vec2 uvMask;
   void main(){float center=texture2D(mask,uvMask).r;float edge=0.0;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)edge=max(edge,texture2D(mask,uvMask+vec2(float(x),float(y))*texel).r);
    float alpha=max(0.0,edge-center);if(alpha<.01)discard;gl_FragColor=vec4(color,alpha*.95);
    #include <colorspace_fragment>
   }`});
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.material);this.quad.frustumCulled=false;this.screen.add(this.quad);
 }
 paint(){
  const e=this.e;if(!e.isOpen||e.movement?.engaged||e.fly?.active||!e.gizmo.helper.visible)return;
  const selected=e.gizmo.objectTarget?targetMeshes(e.gizmo.objectTarget):[];
  const figure=e.figures.children[e.index];if(!e.gizmo.objectTarget&&figure)figure.traverse(o=>{if(o.isMesh&&!o.userData.poseMarker)selected.push(o);});
  if(!selected.length)return;
  this.draw(new Set(selected),this.material,e.gizmo.objectTarget?'#ffc34d':'#65caff');
 }
 paintInk(width,color){
  // Red is coverage. Two extra channels separate overlapping people without
  // outlining every garment panel, seam or triangle.
  this.ids??=[];
  this.ink??=inkMaterial();
  const chosen=new Map();
  this.e.figures.children.forEach((figure,i)=>{
   const id=this.ids[i]??=new T.MeshBasicMaterial({toneMapped:false,fog:false,side:T.DoubleSide,
    color:new T.Color(1,(i*.618034)%1,(i*.381966+i*.21)%1)});
   figure.traverseVisible(o=>{if(o.isMesh&&!o.userData.poseMarker&&!o.userData.surfaceInk)chosen.set(o,id);});
  });
  if(!chosen.size)return;
  this.ink.uniforms.radius.value=width;
  this.draw(chosen,this.ink,color,true);
 }
 paintBackground(interactive=false,only=false,maskOnly=false){
  const e=this.e;
  if(!e.state?.asset||e.state.asset==='empty'||e.state.backgroundInk===false||(!only&&e.state.look?.lines))return;
  this.normal??=new T.MeshNormalMaterial({side:T.DoubleSide});
  this.edges??=new T.ShaderMaterial({
   depthWrite:false,depthTest:false,toneMapped:false,
   uniforms:{...T.UniformsUtils.clone(this.material.uniforms),threshold:{value:.33}},vertexShader:this.material.vertexShader,
   fragmentShader:`
    uniform sampler2D mask;uniform vec2 texel;uniform vec3 color;varying vec2 uvMask;
    uniform float threshold;
    float edgeAt(vec2 p){
     vec3 n=texture2D(mask,p).rgb;
     vec3 dx=texture2D(mask,p+vec2(texel.x,0.)).rgb;
     vec3 dy=texture2D(mask,p-vec2(0.,texel.y)).rgb;
     vec3 delta=max(abs(n-dx),abs(n-dy));
     return smoothstep(max(.015,threshold-.15),threshold+.15,max(delta.r,max(delta.g,delta.b)));
    }
    void main(){
     vec2 d=.25*fwidth(uvMask);
     float coverage=edgeAt(uvMask-d)+edgeAt(uvMask+d)+edgeAt(uvMask+vec2(d.x,-d.y))+edgeAt(uvMask+vec2(-d.x,d.y));
     gl_FragColor=vec4(.25*coverage,0.,0.,1.);
    }`
  });
  const chosen=new Map();
  e.environment.traverseVisible(o=>{
   if(o.isMesh&&[].concat(o.material).some(m=>!m.transparent||m.opacity>=.5))chosen.set(o,this.normal);
  });
  const {lineartStrength=60,lineartThickness=1,lineartGap=1}=e.state.look||{};
  const strength=T.MathUtils.clamp(lineartStrength/100,0,1);
  this.edges.uniforms.threshold.value=.6-.45*strength;
  this.finish??=backgroundInk(this.material.vertexShader);
  const u=this.finish.uniforms;
  u.opacity.value=(only?1:.46)*(.25+1.25*strength);
  u.radius.value=T.MathUtils.clamp(lineartThickness-1,0,3);
  u.gap.value=T.MathUtils.clamp(lineartGap,0,2);
  if(chosen.size)return this.draw(chosen,this.edges,'#17191e',false,interactive?1:2,maskOnly);
 }
 draw(chosen,shader,color,ink=false,density=1,maskOnly=false){
  const e=this.e;
  const r=e.renderer,size=r.getDrawingBufferSize(new T.Vector2());
  const scale=Math.min(density,4096/Math.max(size.x,size.y),Math.max(1,Math.sqrt(5000000/(size.x*size.y))));
  const w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale));
  const filter=ink||shader===this.edges?T.LinearFilter:T.NearestFilter;
  const slot=shader===this.edges?'backgroundTarget':'target';
  const samples=ink&&w*h<=1600000?Math.min(r.capabilities.maxSamples,4):0;
  if(this[slot]&&(this[slot].samples!==samples||maskOnly&&!this[slot].depthTexture)){
   this[slot].dispose();this[slot]=null;
  }
  const buffer=this[slot]??=new T.WebGLRenderTarget(w,h,{minFilter:filter,magFilter:filter,depthTexture:maskOnly?new T.DepthTexture(w,h):null,samples});
  buffer.setSize(w,h);
  this.quad.material=shader;
  shader.uniforms.mask.value=buffer.texture;
  shader.uniforms.texel.value.set(1/w,1/h);
  shader.uniforms.color.value.set(color);
  if(ink){
   shader.uniforms.radius.value*=scale;
   shader.uniforms.pixel.value.set(1/size.x,1/size.y);
  }
  const materials=[],hidden=[],target=r.getRenderTarget(),auto=r.autoClear,shadow=r.shadowMap.autoUpdate,background=e.scene.background,environment=e.scene.environment,clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
  const visibility=o=>{hidden.push([o,o.visible]);o.visible=false;};
  try{
   for(const child of e.scene.children)if(child!==e.environment&&child!==e.figures)visibility(child);
   for(const root of [e.environment,e.figures])root.traverseVisible(o=>{
    if(o.userData.poseMarker||o.userData.surfaceInk||o.userData.contiEdge||o.isLine||o.isSprite){visibility(o);return;}
    if(!o.isMesh||o.userData.contiEdge)return;const source=o.material;materials.push([o,source]);
    if(!chosen.has(o)&&[].concat(source).every(m=>m.transparent&&m.opacity<.5)){visibility(o);return;}
    o.material=chosen instanceof Map?(chosen.get(o)||this.black):chosen.has(o)?this.white:this.black;
   });
   e.scene.background=null;e.scene.environment=null;r.shadowMap.autoUpdate=false;r.autoClear=true;r.setClearColor(0,1);r.setRenderTarget(buffer);r.render(e.scene,e.camera);
   if(ink){
    // Rasterize on the original samples. A fullscreen alpha overlay would
    // blend the skin colour into the outline again at partially covered pixels.
    r.setRenderTarget(target);r.autoClear=false;
    for(const o of chosen.keys())o.material=shader;
    r.render(e.figures,e.camera);
    return;
   }
  }finally{
   for(const [o,m]of materials)o.material=m;for(const [o,v]of hidden)o.visible=v;
   e.scene.background=background;e.scene.environment=environment;r.shadowMap.autoUpdate=shadow;r.setRenderTarget(target);r.setClearColor(clear,alpha);r.autoClear=auto;
  }
  if(maskOnly)return buffer;
  this.composite(buffer,shader);
 }
 composite(buffer,shader=this.edges){
  const r=this.e.renderer,target=r.getRenderTarget(),auto=r.autoClear;
  this.quad.material=shader;
  shader.uniforms.mask.value=buffer.texture;
  try{
   r.autoClear=false;
   if(shader===this.edges){
    const size=r.getDrawingBufferSize(new T.Vector2());
    const mask=this.edgeMask??=new T.WebGLRenderTarget(size.x,size.y,{format:T.RedFormat,depthBuffer:false});
    mask.setSize(size.x,size.y);
    r.setRenderTarget(mask);
    r.render(this.screen,this.camera);
    r.setRenderTarget(target);
    this.quad.material=this.finish;
    this.finish.uniforms.mask.value=mask.texture;
    this.finish.uniforms.pixel.value.set(1/size.x,1/size.y);
   }
   r.render(this.screen,this.camera);
  }finally{r.setRenderTarget(target);r.autoClear=auto;}
 }
 release(){this.edgeMask?.dispose();this.edgeMask=null;this.backgroundTarget?.dispose();this.backgroundTarget=null;this.target?.dispose();this.target=null;}
}

function backgroundInk(vertexShader){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,toneMapped:false,vertexShader,
  uniforms:{mask:{value:null},pixel:{value:new T.Vector2()},opacity:{value:1},radius:{value:0},gap:{value:1}},
  fragmentShader:`
   varying vec2 uvMask;
   uniform sampler2D mask;
   uniform vec2 pixel;
   uniform float opacity,radius,gap;
   float sampleInk(vec2 offset){return texture2D(mask,uvMask+offset*pixel).r;}
   void main(){
    float ink=sampleInk(vec2(0.));
    for(int i=0;i<4;i++){
     vec2 dir=i==0?vec2(1,0):i==1?vec2(0,1):i==2?vec2(1,1):vec2(1,-1);
     if(gap>0.){
      float a=sampleInk(dir),b=sampleInk(-dir);
      float forward=sampleInk(2.*dir),back=sampleInk(-2.*dir);
      // Require support beyond an endpoint so parallel bars don't fuse.
      float bridge=min(min(a,b),max(forward,back));
      if(gap>1.){
       bridge=max(bridge,min(min(a,back),max(forward,sampleInk(-3.*dir))));
       bridge=max(bridge,min(min(b,forward),max(back,sampleInk(3.*dir))));
      }
      ink=max(ink,bridge);
     }
     for(int j=1;j<=3;j++){
      if(float(j)>radius)break;
      vec2 d=normalize(dir)*float(j);
      ink=max(ink,max(sampleInk(d),sampleInk(-d)));
     }
    }
    gl_FragColor=vec4(.008,.009,.013,min(1.,ink*opacity));
   }`
 });
}

function inkMaterial(){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
  uniforms:{mask:{value:null},pixel:{value:new T.Vector2()},texel:{value:new T.Vector2()},color:{value:new T.Color()},radius:{value:1}},
  vertexShader:T.ShaderLib.basic.vertexShader,
  fragmentShader:`
   uniform sampler2D mask;
   uniform vec2 texel;
   uniform vec3 color;
   uniform float radius;
   uniform vec2 pixel;
   void main(){
    vec2 vUv=gl_FragCoord.xy*pixel;
    vec3 center=texture2D(mask,vUv).rgb;
    // Sample toward the background from the inside so a foreground prop
    // always occludes the line too, even on transparent guide layers.
    float edge=0.;
    for(int i=0;i<12;i++){
     float a=float(i)*.5235987756;
     vec2 ray=vec2(cos(a),sin(a))*texel;
     vec3 other=texture2D(mask,vUv+ray*radius).rgb;
     float split=distance(center.gb/max(center.r,.001),other.gb)*step(.999,other.r)*step(.01,center.r);
     edge=max(edge,max(1.-other.r,smoothstep(.04,.28,split)));
    }
    if(edge<.005)discard;
    gl_FragColor=vec4(color,edge*min(1.,radius));
    #include <colorspace_fragment>
   }`
 });
}
