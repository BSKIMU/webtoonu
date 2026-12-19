import {MathUtils,PerspectiveCamera,Vector3} from 'three';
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

// Use the same clearance test as WASD so the first step doesn't jump out of a desk.
export async function settleFigure(editor){
 const {state,index,environment}=editor,person=state.people[index];
 if(!person||state.asset==='empty'||!environment.children.length)return;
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
