import assert from 'node:assert/strict';
import {planTemplate,commitTemplate,projectSummary} from '../dist/layer-template.js';
const cuts=[{id:'a',paintLayers:[],strokes:[]},{id:'b',paintLayers:[],strokes:[]}];
assert.equal(commitTemplate(planTemplate(cuts)),2);
assert.equal(cuts[0].paintLayers.length,18);
assert.equal(commitTemplate(planTemplate(cuts)),0);
const before=JSON.stringify(cuts);
assert.throws(()=>planTemplate([...cuts,{name:'full',paintLayers:Array.from({length:30},(_,i)=>({name:String(i)}))}]));
assert.equal(JSON.stringify(cuts),before);
assert.throws(()=>planTemplate(cuts,[{name:'bad',opacity:101}]));
assert.equal(projectSummary({cuts}).paintLayers,36);
assert.notEqual(cuts[0].paintLayers[0].id,cuts[1].paintLayers[0].id);

const rough={pageBase:true,paintLayers:[{id:'rough'}],strokes:[{}, {layerId:'ink'}]};
const cut={activeLayer:'ink',paintLayers:[{id:'ink',name:'선'}],strokes:[{layerId:'ink'},{}],scene:{people:[{}]}};
assert.deepEqual(projectSummary({cuts:[rough,cut,{}],pages:[{}],assets:{bg:{}},width:800,pageHeight:1200,dpi:300}),
 {pages:1,cuts:2,paintLayers:2,assets:1,people:1,orphanStrokes:2,width:800,pageHeight:1200,dpi:300});

const custom=[{group:'펜터치',name:'선',opacity:100},{group:'스케치',name:'밑그림',opacity:45}];
const layers=cut.paintLayers;
assert.equal(commitTemplate(planTemplate([cut],custom)),1);
assert.equal(cut.paintLayers,layers);
assert.deepEqual(layers.map(l=>l.name),['밑그림','선','선']);
assert.equal(cut.activeLayer,'ink');
assert.equal(commitTemplate(planTemplate([cut],custom)),0);
console.log('PASS: batch, idempotency, atomic validation, unique IDs, layer order, selection and per-cut summary');
