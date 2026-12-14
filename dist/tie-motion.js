import * as T from 'three';

// Two coupled bending modes along the silk blade. The knot and neck loop
// are outside the 79 rings. The shirt's fitted rail is the contact limit.
export function tieMotion(geo,bone,inverse,tucked=false){
 const pos=geo.attributes.position,base=pos.array.slice(0,79*48*3);
 const origin=new T.Vector3(),last=new T.Vector3(),velocity=new T.Vector3(),next=new T.Vector3();
 const frame=new T.Matrix4(),basis=new T.Matrix4(),rotation=new T.Quaternion(),acc=new T.Vector3(),down=new T.Vector3();
 const q=[0,0,0,0],speed=[0,0,0,0],clamp=T.MathUtils.clamp;
 let clock;
 function draw(){
  let x=0,y=0,z=0;
  for(let r=77;r>=0;r--){
   const t=(78-r)/78,blend=T.MathUtils.smoothstep(t,0,.37);
   const a=blend*((1-t)*q[0]+t*q[2]),b=blend*((1-t)*q[1]+t*q[3]);
   const dy=base[(r+1)*144+1]-base[r*144+1];
   const sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
   x+=dy*sa;y+=dy*(1-ca*cb);z+=dy*ca*sb;
   // The closed coat holds the lower silk behind the fastening.
   // Fade the transverse displacement before the lapel narrows.
   const free=tucked?1-T.MathUtils.smoothstep(t,.24,.41):1;
   const twist=.44*(q[2]-q[0])*t*blend;
   const offset=tucked?.018*Math.tanh(x/.018):x;
   for(let j=r*144;j<(r+1)*144;j+=3){
    const u=base[j];
    pos.array[j]=u+free*(offset+u*(ca-1));
    pos.array[j+1]=base[j+1]+free*(y+u*sa);
    // Clear the inner edge of the lapel when the blade crosses it.
    pos.array[j+2]=base[j+2]+free*((tucked?Math.min(z,.009):Math.max(z,.016*T.MathUtils.smoothstep(Math.abs(x)+Math.abs(u),.036,.046)*blend))+u*twist);
   }
  }
  pos.needsUpdate=true;geo.computeVertexNormals();
 }
 function sample(now=performance.now()*.001){
  frame.multiplyMatrices(bone.matrixWorld,inverse);
  rotation.setFromRotationMatrix(basis.extractRotation(frame)).invert();
  origin.set(0,1.57,.07).applyMatrix4(frame);
  down.set(0,-1,0).applyQuaternion(rotation);
  const dt=now-clock;
  if(dt>=0&&dt<.003)return;
  clock=now;
  if(!(dt>0&&dt<.18)||origin.distanceToSquared(last)>.16){
   velocity.setScalar(0);last.copy(origin);speed.fill(0);
   q[0]=q[2]=clamp(down.x*.54,-.17,.17);
   q[1]=q[3]=clamp(.045+down.z*.65,.036,.61);
   draw();return;
  }
  next.subVectors(origin,last).multiplyScalar(1/dt);
  last.copy(origin);
  acc.subVectors(next,velocity).multiplyScalar((1-Math.exp(-14*dt))/dt).applyQuaternion(rotation);
  velocity.lerp(next,1-Math.exp(-14*dt));
  const lateral=clamp(down.x*.92-.135*acc.x,-.32,.32);
  const forward=clamp(.064+down.z*.82-.081*acc.z,.012,.67);
  const steps=Math.ceil(dt*120),h=dt/steps;
  for(let n=0;n<steps;n++)for(let i=0;i<4;i++){
   const tip=i>1,forwardAxis=i%2,goal=forwardAxis?forward:lateral;
   const target=tip?.78*q[i-2]+.22*goal:goal;
   speed[i]+=h*((tip?58:105)*(target-q[i])-(tip?5.3:8.9)*speed[i]);
   const raw=q[i]+h*speed[i];
   q[i]=forwardAxis?clamp(raw,.012,.71):clamp(raw,-.34,.34);
   if(raw!==q[i])speed[i]*=-.23;
  }
  draw();
 }
 function restore(values){
  if(!Array.isArray(values)||values.length!==4||!values.every(Number.isFinite))return;
  values.forEach((v,i)=>q[i]=i%2?clamp(v,.012,.71):clamp(v,-.34,.34));
  clock=undefined;draw();
 }
 restore([0,.044,0,.063]);
 return {sample,restore,state:()=>q.slice()};
}
