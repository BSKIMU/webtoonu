// Stored as procedural layer data, so settings stay editable and exports share the renderer.
export function paintFocusLines(ctx,g,w,h,nativeWidth=w){
 // Downsample small preview tiles to retain coverage along subpixel tapered tips.
 // A single temporary tile also bounds memory on long webtoon pages.
 const shape=new Path2D();traceRays(shape,g,w,h,nativeWidth);
 if(typeof document!=='undefined'){
  const tile=document.createElement('canvas'),side=384,scale=w<nativeWidth?3:1;
  tile.width=tile.height=side*scale;const tc=tile.getContext('2d',{willReadFrequently:true});
  const reduced=document.createElement('canvas');reduced.width=reduced.height=side;
  const rc=reduced.getContext('2d',{willReadFrequently:true});rc.imageSmoothingQuality='high';
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  for(let y=0;y<h;y+=side)for(let x=0;x<w;x+=side){
   const tw=Math.min(side,w-x),th=Math.min(side,h-y);
   tc.setTransform(scale,0,0,scale,-x*scale,-y*scale);tc.clearRect(x,y,tw,th);
   tc.fillStyle=g.color||'#000000';tc.fill(shape);
   if(scale===1){ctx.drawImage(tile,0,0,tw,th,x,y,tw,th);continue;}
   rc.clearRect(0,0,tw,th);rc.drawImage(tile,0,0,tw*scale,th*scale,0,0,tw,th);ctx.drawImage(reduced,0,0,tw,th,x,y,tw,th);
  }
  ctx.restore();reduced.width=tile.width=tile.height=1;return;
 }
 ctx.save();ctx.fillStyle=g.color||'#000000';ctx.fill(shape);ctx.restore();
}
// Rotate all rays by the same angle at a given radius so their order never flips.
// Log radius limits the pitch even on very tall pages.
export function focusAngle(curve,r,base){
 return curve*.016*Math.log(r/base);
}

function spiral(ctx,cx,cy,a,base,curve,inner,outer,shoulder,thick){
 // In log radius the angle is linear. Use cubic Hermite spans on both edges.
 const k=curve*.016;
 function span(from,to,side,taper){
  const logStep=Math.log(to/from);
  const n=Math.max(1,Math.ceil(Math.abs(logStep)*Math.hypot(1,k)/.24));
  const dt=logStep/n;
  let px,py,tx,ty;
  for(let j=0;j<=n;j++){
   const r=j===n?to:from*Math.exp(j*dt);
   const angle=a+focusAngle(curve,r,base),c=Math.cos(angle),s=Math.sin(angle);
   const half=side*thick*.5*Math.hypot(1,k);
   const offset=taper?half*(r-inner)/(shoulder-inner):half;
   const x=cx+r*c-offset*s,y=cy+r*s+offset*c;
   const dr=r-k*offset,da=k*r+(taper?half*r/(shoulder-inner):0);
   const dx=(dr*c-da*s)*dt/3,dy=(dr*s+da*c)*dt/3;
   if(j)ctx.bezierCurveTo(px+tx,py+ty,x-dx,y-dy,x,y);
   else if(from===inner)ctx.moveTo(x,y);
   else ctx.lineTo(x,y);
   px=x;py=y;tx=dx;ty=dy;
  }
 }
 span(inner,shoulder,1,true);
 if(outer>shoulder){
  span(shoulder,outer,1,false);
  span(outer,shoulder,-1,false);
 }
 span(shoulder,inner,-1,true);
 ctx.closePath();
}

function traceRays(ctx,g,w,h,nativeWidth){
 let seed=(g.seed||1)>>>0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const count=Math.max(8,Math.min(600,Math.round(g.count||100))),cx=g.cx*w,cy=g.cy*h,rx=Math.max(1,g.rx*w),ry=Math.max(1,g.ry*h),reach=Math.hypot(w,h),width=(g.width||3)*w/nativeWidth;
 const curve=Math.max(-100,Math.min(100,g.curve||0));
 const limit=Math.hypot(Math.max(cx,w-cx),Math.max(cy,h-cy))+2;
 for(let i=0;i<count;i++){
  const a=(i+(random()-.5)*(g.scatter??.6))*Math.PI*2/count,dx=Math.cos(a),dy=Math.sin(a),inner=1/Math.sqrt((dx/rx)**2+(dy/ry)**2)*(1+(g.edgeTaper?1:-1)*random()*(g.jitter??.25)),boundary=Math.min(dx>0?(w-cx)/dx:dx<0?-cx/dx:Infinity,dy>0?(h-cy)/dy:dy<0?-cy/dy:Infinity),outer=g.burst?inner+reach*(g.length??.12)*(1+random()*.35):curve?limit:boundary+2;
  if(outer<=inner)continue;
  const thick=width*(.45+random()*.85),ix=cx+dx*inner,iy=cy+dy*inner,ox=cx+dx*outer,oy=cy+dy*outer;
  const shoulder=Math.min(outer,inner+Math.min(w,h)*.35);
  if(curve){
   spiral(ctx,cx,cy,a,Math.sqrt(rx*ry),curve,inner,outer,shoulder,thick);
   continue;
  }
  const sx=cx+dx*shoulder,sy=cy+dy*shoulder;
  ctx.moveTo(ix,iy);ctx.lineTo(sx-dy*thick/2,sy+dx*thick/2);
  ctx.lineTo(ox-dy*thick/2,oy+dx*thick/2);ctx.lineTo(ox+dy*thick/2,oy-dx*thick/2);
  ctx.lineTo(sx+dy*thick/2,sy-dx*thick/2);ctx.closePath();
 }
}
