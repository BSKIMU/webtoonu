// A cut may be reopened without a new render (selection alone isn't an edit).
const recent=new WeakMap();
export function rememberPerson(cut,index){
 if(cut)recent.set(cut,index);
}
export function restorePerson(cut,scene){
 const selected=recent.get(cut)??scene.selectedPerson;
 if(Number.isInteger(selected)&&scene.people[selected])return selected;
 // Older scenes have no selection. Prefer the posed actor over a seed mannequin.
 const posed=scene.people.findLastIndex(p=>p.motionPose?.kind==='pose-lab');
 return Math.max(0,posed);
}
export function snapshotScene(scene,index){
 return structuredClone({...scene,selectedPerson:index});
}
