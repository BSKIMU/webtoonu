function scene(key,name,version,meshes,byteLength,preview='local-'+key,attribution){
 const id='local-'+key;
 return [id,{id,name,version,meshes,byteLength,scale:1,attribution,
  url:'./assets/scenes/'+key+'.glb',preview:'./assets/background-previews/'+preview+'.webp'}];
}
export const sceneCatalog=Object.fromEntries([
 scene('miyaso-office-r13','회사',13,80,7554648),
 scene('miyaso-school','고등학교 교실',3,779,29683632,'classroom-view',{title:'Classroom',author:'Pino_156 (titi_156)',url:'https://sketchfab.com/3d-models/classroom-d4553cc2008242849214e4cbf8ad8551',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'교실 가구를 수정하고 고등학교 교실·복도·중앙 계단으로 재구성'}),
 scene('miyaso-coffee-v4','카페',4,1260,30467580,undefined,{title:'Tree Small 02',author:'Rico Cilliers',url:'https://polyhaven.com/a/tree_small_02',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',changes:'가로수 가지 간소화 및 로우폴리 잎 재구성'}),
 scene('hotel608-r7','호텔방',8,117,24375680)
]);
export function localBackgroundPresets(getProject,onAdded,toDataURL){
 const presets=sceneCatalog,pending=new WeakMap();
 return {
  catalog(){return presets;},
  assets(){return {...presets,...getProject().assets};},
  async resolve(id){
   const project=getProject(),preset=presets[id];
   if(project.assets[id]||!preset)return;
   let requests=pending.get(project);if(!requests){requests=new Map();pending.set(project,requests);}
   if(!requests.has(id))requests.set(id,(async()=>{
    const response=await fetch(preset.url+"?v="+preset.version);
    if(!response.ok)throw Error('배경 파일을 찾지 못했습니다.');
    const bytes=await response.arrayBuffer(),header=new DataView(bytes);
    if(bytes.byteLength<12||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength)throw Error('올바른 GLB 배경이 아닙니다.');
    const data=await toDataURL(new Blob([bytes],{type:'model/gltf-binary'}));
    if(project!==getProject())throw Error('프로젝트가 바뀌어 배경 불러오기를 중단했습니다.');
    project.assets[id]={id,name:preset.name,data,sourceType:'glb',byteLength:bytes.byteLength,presetVersion:preset.version||1,meshes:preset.meshes,scale:preset.scale||undefined,attribution:preset.attribution||null};
    onAdded();
   })().finally(()=>requests.delete(id)));
   return requests.get(id);
  }
 };
}
