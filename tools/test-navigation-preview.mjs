import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
 if(s==='three')return {url:new URL('../dist/vendor/three.module.js',import.meta.url).href,shortCircuit:true};
 return next(s,c);
}});
const T=await import('three');
const {NavigationBatches}=await import('../dist/navigation-batches.js');
const {NavigationRanges}=await import('../dist/geometry-blocks.js');
const root=new T.Group(),parent=new T.Group(),material=new T.MeshStandardMaterial();
const camera=new T.PerspectiveCamera(60,1,.1,50);
root.add(parent);root.position.set(1,0,0);parent.position.set(0,1,-3);
const g=new T.BoxGeometry();g.clearGroups();
for(let i=0;i<24;i++){
 const o=new T.Mesh(g,material);o.position.x=i*.05;
 o.userData.sharedGeometry=true;parent.add(o);
}
const original=root.children,meshes=parent.children;
const hidden=meshes[0],chair=meshes[1],lamp=new T.PointLight();
hidden.visible=false;root.add(lamp);root.updateMatrixWorld();
const nav=new NavigationBatches(meshes);
const e={environment:root,camera,renderer:{compile(){},shadowMap:{autoUpdate:false}}};
for(const _ of nav.prepare(e)){}
assert.equal(nav.groups.length,1);
const {batch}=nav.groups[0];
const matrix=new T.Matrix4();
const draw=()=>{
 assert.ok(root.children!==original);
 assert.ok(root.children[0].children.includes(lamp));
 assert.equal(batch.getVisibleAt(0),false);
 assert.equal(batch.getVisibleAt(1),true);
 batch.getMatrixAt(1,matrix);
 assert.ok(Math.abs(matrix.elements[12]-chair.matrixWorld.elements[12])<1e-5);
 assert.equal(chair.parent===parent,true);
};
nav.paint(e,draw);
assert.ok(root.children===original);
parent.position.x=2;
nav.invalidate();
assert.throws(()=>nav.paint(e,()=>{draw();throw Error('cancel');}),/cancel/);
assert.equal(chair.matrixWorld.elements[12],3.05);
assert.ok(root.children===original&&hidden.visible===false&&chair.visible);
parent.visible=false;nav.invalidate();
nav.paint(e,()=>assert.equal(batch.getVisibleAt(1),false));
parent.visible=true;chair.material=material.clone();nav.invalidate();
nav.paint(e,()=>{
 assert.equal(batch.getVisibleAt(1),false);
 assert.ok(root.children[0].children.includes(chair));
});
let disposed=0;
batch.geometry.addEventListener('dispose',()=>disposed++);
nav.release();assert.equal(disposed,1);
assert.equal(nav.groups.length,0);assert.equal(nav.instances.size,0);
assert.equal(chair.geometry===g,true);

const plane=new T.PlaneGeometry(8,90,64,128);
const wall=new T.Mesh(plane,material);
wall.position.z=-3;wall.updateMatrixWorld();
const ranges=new NavigationRanges([wall]);
for(const _ of ranges.prepare()){}
const groups=plane.groups;
assert.throws(()=>ranges.paint(camera,()=>{
 assert.ok(Array.isArray(wall.material));
 assert.ok(plane.groups.length&&plane.groups.reduce((s,v)=>s+v.count,0)<plane.index.count);
 throw Error('cancel');
}),/cancel/);
assert.ok(plane.groups===groups&&wall.material===material&&wall.visible);
wall.position.z=4;wall.updateMatrixWorld();
ranges.paint(camera,()=>assert.equal(wall.visible,false));
assert.ok(wall.visible);
plane.attributes.position.needsUpdate=true;
ranges.paint(camera,()=>assert.equal(wall.visible,true));
console.log('PASS navigation geometry, placement, visibility, material changes, cancellation and release');
