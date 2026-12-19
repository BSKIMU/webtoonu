import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
 if(s==='three')return {url:new URL('../dist/vendor/three.module.js',import.meta.url).href,shortCircuit:true};
 return next(s,c);
}});
const {PerspectiveCamera,Vector3}=await import('three');
const {placeFigure}=await import('../dist/figure-placement.js');
const {applyRenderProjection}=await import('../dist/scene-projection.js');
const cut={pageWidth:1000,width:90,height:780};
const classroom={asset:'local-miyaso-school',camera:[-2.64,1.55,9.82],target:[-5.64,1.25,3.5],fov:58};
const shotCamera={position:[7,1.4,0],target:[0,1.2,0],focalLength:50,roll:4};

function check(frame,view){
 const state=structuredClone({...view,people:[],movement:{follow:true,walk:2}});
 const person={height:186};
 placeFigure(frame,state,person);
 for(const key of Object.keys(view))assert.deepEqual(state[key],view[key]);
 assert.deepEqual(state.movement,{follow:false,walk:2});
 const camera=new PerspectiveCamera(state.fov);
 camera.position.fromArray(state.camera);
 camera.lookAt(...state.target);
 applyRenderProjection(camera,frame,frame.pageWidth,state);
 camera.updateMatrixWorld();
 const {x,y,z,rotation}=person;
 const center=new Vector3(x,y+.93,z).project(camera);
 assert(Math.abs(center.x)<.08&&Math.abs(center.y)<.65&&Math.abs(center.z)<1,JSON.stringify(center));
 assert(Math.abs(Math.atan2(camera.position.x-x,camera.position.z-z)-rotation*Math.PI/180)<1e-6);
 placeFigure(frame,state,{height:175});
 assert.equal(state.selectedPerson,1);
 assert(Math.hypot(x-state.people[1].x,z-state.people[1].z)>.6);
}
check(cut,classroom);
check(cut,{...classroom,shotCamera});
check({...cut,sceneProjection:{w:1300,h:780,x:-370,y:0}},{...classroom,focalLength:35});
check(cut,{...classroom,camera:[4,6,3],target:[0,0,0]});
console.log('PASS: classroom, shot, cropped lens, elevated view, facing, spacing and fixed camera');
