import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
 if(s==='three')return {url:new URL('../dist/vendor/three.module.js',import.meta.url).href,shortCircuit:true};
 if(s.startsWith('three/addons/'))return {url:new URL('../dist/vendor/addons/'+s.slice(13),import.meta.url).href,shortCircuit:true};
 return next(s,c);
}});
const {Group,Mesh,PlaneGeometry,BoxGeometry,Vector3}=await import('three');
const {SceneCollision,initCollision}=await import('../dist/scene-collision.js');
const {worldTriangles}=await import('../dist/collision-region.js');
const {geometryBlocks}=await import('../dist/geometry-blocks.js');

await initCollision();
const env=new Group(),wrapper=new Group(),set=new Group();
wrapper.userData.scrollPresetFloor=set.userData.scrollSourceRoot=true;
env.add(wrapper);wrapper.add(set);
// A long indexed surface spanning many regions and a second storey.
const floor=new Mesh(new PlaneGeometry(80,8,400,10).rotateX(-Math.PI/2));
floor.scale.x=-1;
const upper=floor.clone();upper.position.y=3;
set.add(floor,upper);
const wall=new Mesh(new BoxGeometry(.15,2.8,6));wall.position.set(21,1.4,0);set.add(wall);
const chair=new Mesh(new BoxGeometry(.6,.48,.6));chair.position.set(-20,.24,0);set.add(chair);
const trim=new Mesh(new BoxGeometry(.1,.1,.1));trim.userData.noCollision=true;
for(let i=0;i<1500;i++)set.add(trim.clone());
const index=floor.geometry.index.array.slice(),p=new SceneCollision(env,{height:172,x:0,y:.015,z:0});
try{
 const live=mesh=>p.region.parts.filter(o=>o.mesh===mesh&&o.collider);
 assert.ok(p.region&&live(wall).length===0&&live(chair).length===0);
 const count=live(floor).length;
 assert.ok(count>0&&count<geometryBlocks(floor.geometry).length);
 assert.ok(p.walkingStart());
 function walk(dx,n){
  for(let i=0;i<n;i++){
   const pos=p.move({x:dx,z:0},1/60);
   assert.ok(Math.abs(pos.y)<.04,'Lost support on a region boundary');
  }
 }
 walk(.06,385);
 assert.equal(live(wall).length,1);
 assert.ok(p.feet.x>20.5&&p.feet.x<20.8,'Walked through the wall');
 const sweep=p.controller.computeColliderMovement.bind(p.controller);
 let calls=0;
 p.controller.computeColliderMovement=(...args)=>{calls++;return sweep(...args);};
 walk(.06,30);
 assert.ok(calls>=5&&calls<=10,'Repeated blocked movement should reuse grounded contact');
 const before=calls;
 p.syncDoors();walk(.06,1);
 assert.equal(calls,before+1);
 const atWall=p.feet.x;
 walk(-.06,1);
 assert.ok(p.feet.x<atWall-.05,'Steering away should take effect on the next step');
 walk(-.06,678);
 assert.equal(live(wall).length,0);
 assert.equal(live(chair).length,1);
 assert.ok(p.nearestSeat({object:chair})?.mesh===chair,'Expected seat at '+p.feet.toArray());
 p.setFeet(new Vector3(29,3.015,0));
 assert.equal(live(chair).length,0);
 assert.ok(Math.abs(p.walkingStart().y-3.015)<.01);
 p.setFeet(new Vector3(0,.015,0));
 assert.ok(p.matches(env));
 assert.equal(live(wall).length,0);
 assert.deepEqual(floor.geometry.index.array,index);
 const g=floor.geometry,runs=geometryBlocks(g);
 let total=0;
 for(const run of runs){
  const {verts,indices}=worldTriangles(floor,true,run);
  assert.ok(indices.every(i=>i<verts.length/3));
  total+=indices.length;
 }
 assert.equal(total,index.length);
 g.attributes.position.needsUpdate=true;
 assert.notEqual(geometryBlocks(g),runs);
 assert.equal(p.matches(env),false);
}finally{p.dispose();}
console.log('PASS streamed collision, mirrored floor, return path, wall, seat and upper storey');
