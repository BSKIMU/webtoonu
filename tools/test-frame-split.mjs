import assert from 'node:assert/strict';
import {splitFrame} from '../dist/frame-split.js';
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;
for(const angle of [-90,-60,-19,0,30,90]){
 const parts=splitFrame(null,1000,1500,{angle,gap:0});
 assert.ok(Math.abs(parts.reduce((s,p)=>s+area(p),0)-1)<1e-8);
 assert.ok(parts.every(p=>p.every(pt=>pt.every(v=>v>=0&&v<=1))));
 const gap=splitFrame(null,1000,1500,{angle,gap:40});assert.ok(gap.reduce((s,p)=>s+area(p),0)<1);
}
const original=[[0,0],[1,0],[1,.7],[0,1]],copy=structuredClone(original);
const parts=splitFrame(original,1000,1500,{angle:20,gap:0});assert.deepEqual(original,copy);
assert.ok(Math.abs(parts.reduce((s,p)=>s+area(p),0)-area(original))<1e-8);
assert.throws(()=>splitFrame(null,1000,1000,{gap:2000}));
assert.throws(()=>splitFrame(null,1000,1000,{angle:NaN}));
assert.throws(()=>splitFrame([[0,0],[1,0],[.4,.4],[1,1],[0,1]],1000,1000));
console.log('PASS: angled/vertical split, area preservation, gap, repeat split, invalid input');
