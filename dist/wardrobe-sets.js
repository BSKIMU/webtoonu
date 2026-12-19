import {fleece,raisedFleece} from './fleece.js';
// Keep saved outfits intact while their fitting controls are unavailable.
export const canChooseOutfit=model=>!['femaleA','d12Body','bodychan','bodychanFit'].includes(model);
export const casual={shoes:'canvas',shoeColor:'#dad4c6',top:'regular',bottom:'denim',topColor:'#212327',bottomColor:'#557698',solver:'nedo'};
const grey={quality:'tailored',top:'suit',bottom:'slacks',shoes:'oxford',tie:'on',shirtColor:'#faf9f7',shoeColor:'#292427',topColor:'#78777d',bottomColor:'#706f75',tieColor:'#dbb865',solver:'nedo'};
const charcoal={...grey,topColor:'#414148',bottomColor:'#38383e',tieColor:'#42424a'};
const open={...grey,quality:'open',topColor:'#34353b',bottomColor:'#323338',tieColor:'#24242b'};
export const looks=[
 {id:'casual',title:'반팔과 데님',styles:[{outfit:casual}]},
 {id:'hood',title:'후드집업',styles:[{label:'후드 내림',outfit:fleece},{label:'후드 착용',outfit:raisedFleece}]},
 {id:'suit',title:'수트',styles:[{label:'그레이',outfit:grey},{label:'차콜',outfit:charcoal}]},
 {id:'open',title:'수트 오픈',styles:[{outfit:open}]}
];
export function matchLook(set){
 if(!set)return -1;
 return looks.findIndex(l=>l.styles.some(({outfit:o})=>o.top===set.top&&o.bottom===set.bottom&&(o.quality==='open')===(set.quality==='open')));
}

