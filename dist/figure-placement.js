import {MathUtils,PerspectiveCamera,Vector3,Raycaster} from 'three';
import {applyRenderProjection} from './scene-projection.js?v=20261027-studio4';
import {environmentHeight,presetGroundHeight} from './environment-ground.js?v=20261030-physics60';
import {initCollision,SceneCollision} from './scene-collision.js?v=20261030-physics60';

// Use the rendered cut, including crop and shot lens, not the wider editor view.
function cutCamera(cut,state){
 const camera=new PerspectiveCamera(state.fov);
 camera.position.fromArray(state.camera);
 camera.lookAt(...state.target);
 camera.rotateZ(MathUtils.degToRad(state.look?.roll||0));
 applyRenderProjection(camera,cut,cut.pageWidth,state);
 camera.updateMatrixWorld();
 return camera;
}

function placeInView(cut,state,person){
 const camera=cutCamera(cut,state),eye=camera.position;
 const ray=new Vector3(0,0,.5).unproject(camera).sub(eye);
 const height=person.height/100;
 // Aim through the middle of the cut, keeping the feet on the floor.
 const forward=ray.clone().setY(0).normalize();
 const right=new Vector3(-forward.z,0,forward.x);
 const floor=environmentHeight(state)-presetGroundHeight(state.asset);
 const depth=height*Math.max(camera.projectionMatrix.elements[5]/1.48,camera.projectionMatrix.elements[0]*.38);
 const center=eye.clone().addScaledVector(forward,depth);
 center.y=floor;
 // At steep angles aim at the torso. At eye level keep a small bottom margin.
 if(ray.y<0&&eye.y>floor+height/2){
  const torso=eye.clone().addScaledVector(ray,(floor+height/2-eye.y)/ray.y);
  if(torso.distanceTo(eye)<depth*1.25||forward.lengthSq()===0)center.copy(torso).setY(floor);
 }
 if(center.clone().project(camera).y<-.91){
  const footRay=new Vector3(0,-.91,.5).unproject(camera).sub(eye);
  if(eye.y>floor&&footRay.y<0)center.copy(eye).addScaledVector(footRay,(floor-eye.y)/footRay.y);
 }
 const point=center.clone();
 const gap=Math.max(.68,height*.42);
 for(let i=1;i<=state.people.length*2&&state.people.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<gap*.95);i++){
  point.copy(center).addScaledVector(right,gap*Math.ceil(i/2)*(i%2?1:-1));
 }
 Object.assign(person,{x:point.x,y:floor,z:point.z,rotation:MathUtils.radToDeg(Math.atan2(eye.x-point.x,eye.z-point.z))});
}

// Search the visible floor before falling back to the editor ground. Narrow the
// ray tests to nearby bounds so adding a figure doesn't build a city-wide BVH.
function visibleFloor(editor,camera,person){
 const eye=camera.position,h=person.height/100,down=new Vector3(0,-1,0);
 const forward=new Vector3(0,0,.5).unproject(camera).sub(eye).setY(0).normalize();
 if(!forward.lengthSq())return null;
 const side=new Vector3(-forward.z,0,forward.x),ray=new Raycaster(),parts=[];
 editor.environment.updateWorldMatrix(true,true);
 editor.environment.traverseVisible(o=>{
  if(!o.isMesh||o.userData.contiEdge||o.userData.noCollision)return;
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
  const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld);
  if(box.distanceToPoint(eye)<14)parts.push({o,box});
 });
 const scratch=new Vector3();
 function hit(origin,dir,range){
  ray.set(origin,dir);ray.far=range;ray.near=.001;
  let result;
  for(const {o,box} of parts){
   if(!box.containsPoint(origin)&&(!ray.ray.intersectBox(box,scratch)||scratch.distanceTo(origin)>ray.far))continue;
   const first=ray.intersectObject(o,false)[0];
   if(first){result=first;ray.far=first.distance;}
  }
  return result;
 }
 const floorAt=(p,depth)=>hit(p,down,depth)?.point.y;
 // The local low surface around the eye rejects desks, chair seats and beds.
 const samples=[[0,0],[.5,0],[.8,.45],[.8,-.45],[1.5,0]].map(([d,x])=>
  floorAt(eye.clone().addScaledVector(forward,d).addScaledVector(side,x),12)).filter(Number.isFinite);
 if(!samples.length)return null;
 const floor=Math.min(...samples),candidates=[];
 for(let d=.8;d<=Math.min(12,Math.max(5,eye.y-floor+4));d+=.22){
  for(const x of [0,.28,-.28,.55,-.55,.85,-.85,1.2,-1.2]){
   const p=eye.clone().addScaledVector(forward,d).addScaledVector(side,x).setY(floor);
   const screen=y=>p.clone().setY(floor+y).project(camera);
   const mid=screen(h*.55),head=screen(h),foot=screen(0);
   if(Math.abs(mid.x)>.83||Math.abs(mid.y)>.85||Math.abs(mid.z)>=1)continue;
   const score=Math.abs(mid.x)+Math.abs(mid.y)*.55+Math.abs(head.y-foot.y-1.55)*.45+
    Math.max(0,head.y-.96)*3+Math.max(0,-.96-foot.y)*1.6;
   candidates.push({p,score});
  }
 }
 outer:for(const {p} of candidates.sort((a,b)=>a.score-b.score)){
  if(editor.state.people.some(q=>q!==person&&Math.abs((q.y||0)-p.y)<h&&Math.hypot(q.x-p.x,q.z-p.z)<.65))continue;
  for(const [x,z] of [[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]]){
   const y=floorAt(p.clone().add(new Vector3(x,h+.02,z)),h+.22);
   if(y==null||Math.abs(y-p.y)>((x||z) ? .09 : .17))continue outer;
   if(!x&&!z)p.y=y;
  }
  for(const y of [.48,.89]){
   const delta=p.clone().setY(p.y+h*y).sub(eye),dist=delta.length();
   if(hit(eye,delta.normalize(),dist-.03))continue outer;
  }
  p.y+=.003;return p;
 }
 return null;
}

export async function settleFigure(editor){
 const {state,index,environment}=editor,person=state.people[index];
 if(!person||state.asset==='empty'||!environment.children.length)return;
 const camera=cutCamera(editor.cut,state),visible=visibleFloor(editor,camera,person);
 if(visible){
  Object.assign(person,{x:visible.x,y:visible.y,z:visible.z,rotation:MathUtils.radToDeg(Math.atan2(camera.position.x-visible.x,camera.position.z-visible.z))});
  return;
 }
 await initCollision();
 if(editor.state!==state||!editor.isOpen||state.people[index]!==person)return;
 const physics=new SceneCollision(environment,person);
 try{
  const feet=new Vector3(person.x,person.y,person.z);
  const spot=physics.walkingStart(feet);
  if(!spot||spot.distanceTo(feet)>1.5)return;
  const camera=cutCamera(editor.cut,state);
  const screen=spot.clone().setY(spot.y+person.height/200).project(camera);
  if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>=1)return;
  const eye=camera.position;
  Object.assign(person,{x:spot.x,y:spot.y,z:spot.z,rotation:MathUtils.radToDeg(Math.atan2(eye.x-spot.x,eye.z-spot.z))});
 }finally{physics.dispose();}
}

export function placeFigure(cut,state,person,{frameEmpty=false}={}){
 const {people,camera,libraryCamera}=state;
 const autoFrame=!people.length||libraryCamera&&camera.every((v,i)=>Math.abs(v-libraryCamera[i])<.001);
 if(frameEmpty&&state.asset==='empty'&&autoFrame&&!state.shotCamera&&!cut.sceneProjection){
  const aspect=cut.pageWidth*cut.width/100/cut.height;
  const y=Math.max(person.height,...people.map(p=>p.height))/200;
  const xs=people.map(p=>p.x);
  person.x=people.length?Math.max(...xs)+.98:0;
  const mid=(Math.min(person.x,...xs)+person.x)/2;
  state.camera=[mid,y,Math.max(y*2.95,(person.x-mid+.65)*2.55/aspect)];
  state.libraryCamera=state.camera.slice();
  state.target=[mid,y,0];state.fov=45;
 }else placeInView(cut,state,person);
 (state.movement??={}).follow=false;
 state.selectedPerson=people.length;
 people.push(person);
}
