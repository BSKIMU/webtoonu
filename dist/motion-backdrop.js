import * as T from 'three';

// For a moving camera, derive creases and silhouettes from the depth that was
// just drawn. On release the full normal and ink passes run at paper quality.
const ink=`precision highp float;
 uniform highp sampler2D surface;
 uniform float weight, radius;
 out vec4 pixel;
 float depth(ivec2 p){
  return 1.-texelFetch(surface,clamp(p,ivec2(0),textureSize(surface,0)-1),0).r;
 }
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  float z=depth(p);
  ivec2 d=ivec2(int(radius),0);
  vec2 change=abs(vec2(depth(p-d)+depth(p+d),depth(p-d.yx)+depth(p+d.yx))-2.*z);
  float contour=smoothstep(.002,.014,max(change.x,change.y)/max(z,.0001));
  pixel=vec4(.09,.10,.12,weight*contour);
 }`;

// One display-sized colour + depth snapshot for the current motion session.
// The regular world pass handles tone mapping, sky, lights and background ink.
// Restore depth with colour so moving figures still disappear behind furniture.
export class MotionBackdrop{
 constructor(){
  this.screen=new T.Scene();
  this.camera=new T.Camera();
  this.material=new T.RawShaderMaterial({
   glslVersion:T.GLSL3,uniforms:{image:{value:null},surface:{value:null}},
   vertexShader:'in vec3 position; void main(){gl_Position=vec4(position,1.);}',
   fragmentShader:`precision highp float;
    uniform highp sampler2D image, surface;
    out vec4 pixel;
    void main(){
     ivec2 point=ivec2(gl_FragCoord.xy);
     pixel=texelFetch(image,point,0);
     gl_FragDepth=texelFetch(surface,point,0).r;
    }`,
   depthFunc:T.AlwaysDepth,blending:T.NoBlending,toneMapped:false
  });
  this.ink=new T.RawShaderMaterial({
   glslVersion:T.GLSL3,vertexShader:this.material.vertexShader,fragmentShader:ink,
   uniforms:{surface:this.material.uniforms.surface,weight:{value:0},radius:{value:1}},
   depthTest:false,depthWrite:false,transparent:true,toneMapped:false
  });
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.material);
  this.quad.frustumCulled=false;this.screen.add(this.quad);
  this.foreground=new T.Scene();
  this.foreground.matrixWorldAutoUpdate=false;
 }
 invalidate(){
  this.ready=false;this.normals=null;
  this.foreground.children.length=0;
  this.foreground.environment=this.foreground.fog=null;
 }
 release(){
  this.invalidate();this.buffer?.dispose();this.buffer=null;
  this.mask?.dispose();this.mask=null;
  this.material.uniforms.image.value=this.material.uniforms.surface.value=null;
  this.material.dispose();this.ink.dispose();this.quad.geometry.dispose();
 }
 copy(r,colour){
  const gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  if(!this.buffer){
   const depth=new T.DepthTexture(w,h,T.UnsignedInt248Type);
   depth.format=T.DepthStencilFormat;
   this.buffer=new T.WebGLRenderTarget(w,h,{stencilBuffer:true,depthTexture:depth});
   this.material.uniforms.image.value=this.buffer.texture;
   this.material.uniforms.surface.value=depth;
  }
  this.buffer.setSize(w,h);
  // A GPU blit resolves the actual antialiased display. No pixel readback or
  // separate approximation of alpha-tested surfaces or display transforms.
  try{
   r.setRenderTarget(this.buffer);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,(colour?gl.COLOR_BUFFER_BIT:0)|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
   if(!this.checked){
    if(gl.getError()!==gl.NO_ERROR){this.unsupported=true;this.release();return false;}
    this.checked=true;
   }
  }finally{r.setRenderTarget(null);}
  return true;
 }
 paintEdges(e){
  const r=e.renderer,auto=r.autoClear;
  if(this.unsupported||r.getRenderTarget()||!this.copy(r,false))return false;
  const {lineartStrength=60,lineartThickness=1}=e.state.look||{};
  this.ink.uniforms.weight.value=.46*(.25+1.25*T.MathUtils.clamp(lineartStrength/100,0,1));
  this.ink.uniforms.radius.value=T.MathUtils.clamp(Math.round(lineartThickness),1,4);
  try{
   r.autoClear=false;this.quad.material=this.ink;
   r.render(this.screen,this.camera);
  }finally{r.autoClear=auto;this.quad.material=this.material;}
  return true;
 }
 capture(e){
  if(!this.copy(e.renderer,true))return false;
  const f=this.foreground;
  f.children.length=0;
  // Borrow the already positioned lights, including fixtures nested in the
  // building. Do not reparent them or traverse the static meshes every frame.
  e.scene.traverseVisible(o=>{if(o.isLight)f.children.push(o);});
  f.children.push(e.figures);
  f.environment=e.scene.environment;f.environmentIntensity=e.scene.environmentIntensity;
  f.environmentRotation.copy(e.scene.environmentRotation);f.fog=e.scene.fog;
  this.ready=true;return true;
 }
 // Composite the animated silhouettes against the cached normal/depth pass.
 // This keeps the original outline shader and all of its stroke parameters.
 paintMask(e,outline){
  const r=e.renderer,{width,height,texture,depthTexture}=this.normals,u=this.material.uniforms;
  const mask=this.mask??=new T.WebGLRenderTarget(width,height);
  mask.setSize(width,height);
  try{
   r.setRenderTarget(mask);
   u.image.value=texture;u.surface.value=depthTexture;
   r.render(this.screen,this.camera);
   this.foreground.overrideMaterial=outline.black;
   r.render(this.foreground,e.camera);
  }finally{
   this.foreground.overrideMaterial=null;r.setRenderTarget(null);
   u.image.value=this.buffer.texture;u.surface.value=this.buffer.depthTexture;
  }
  outline.composite(mask);
 }
 drawFigures(e){
  const r=e.renderer;
  r.autoClear=false;e.figures.updateMatrixWorld();
  r.render(this.foreground,e.camera);
  e.tone.paint({interactive:true});
 }
 // The dock has the exact cut frustum, unlike the expanded 3D view. Feed its
 // two temporary layers from the current buffer without resizing the canvas.
 preview(e,outline){
  const r=e.renderer,auto=r.autoClear,shadows=r.shadowMap.autoUpdate;
  const color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
  const send=kind=>e.onPreview?.(r.domElement,e.cut.id,e.advanced.filter(),kind);
  try{
   r.shadowMap.autoUpdate=false;r.autoClear=true;
   r.render(this.screen,this.camera);
   e.tone.paint({interactive:true});
   if(this.normals)outline.composite(this.normals);
   send('background');
   r.state.buffers.color.setMask(true);r.setClearColor(0,0);r.clear(true,false,false);
   this.drawFigures(e);
   send('guide');
  }finally{
   r.setClearColor(color,alpha);r.autoClear=auto;r.shadowMap.autoUpdate=shadows;
  }
 }
 paint(e,outline,bake){
  if(this.unsupported)return false;
  const r=e.renderer,gl=r.getContext();
  if(!this.ready||this.buffer.width!==gl.drawingBufferWidth||this.buffer.height!==gl.drawingBufferHeight){
   const visible=e.figures.visible;
   try{e.figures.visible=false;r.shadowMap.autoUpdate=true;this.normals=bake();}
   finally{e.figures.visible=visible;}
   if(!this.capture(e))return false;
  }
  const auto=r.autoClear;
  try{
   r.shadowMap.autoUpdate=false;
   r.render(this.screen,this.camera);
   this.drawFigures(e);
   if(this.normals)this.paintMask(e,outline);
  }finally{r.autoClear=auto;}
  return true;
 }
}
