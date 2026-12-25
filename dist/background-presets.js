// Gzip keeps large scenes lossless within Git and Pages size limits.
const packed=new Set(['seodam-villa','haeonnuri-r4','su-store-r4','seodam-station-r15']);
function scene(key,name,version,meshes,byteLength,preview='local-'+key,attribution){
 const id='local-'+key;
 return [id,{id,name,version,meshes,byteLength,scale:1,attribution,
  url:'./assets/scenes/'+key+(packed.has(key)?'.glb.gz':'.glb'),preview:'./assets/background-previews/'+preview+'.webp'}];
}
export const sceneCatalog=Object.fromEntries([
 scene('miyaso-office-r13','회사',13,80,7554648),
 scene('miyaso-school','고등학교 교실',3,779,29683632,'classroom-view-cycles',{title:'Classroom',author:'Pino_156 (titi_156)',url:'https://sketchfab.com/3d-models/classroom-d4553cc2008242849214e4cbf8ad8551',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'교실 가구를 수정하고 고등학교 교실·복도·중앙 계단으로 재구성'}),
 scene('miyaso-coffee-v4','카페',4,1260,30467580,'miyaso-coffee-v4-cycles',{title:'Tree Small 02',author:'Rico Cilliers',url:'https://polyhaven.com/a/tree_small_02',license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',changes:'가로수 가지 간소화 및 로우폴리 잎 재구성'}),
 scene('hotel608-r7','호텔방',8,117,24375680),
 scene('seodam-villa','서담빌라 · 201호와 공동현관',2,304,38899328),
 scene('seoul-line02','서울 2호선 · 시청역 객실',2,513,18016388),
 scene('haeonnuri-r4','해온누리 종합병원',4,312,95093204),
 scene('su-store-r4','SU 편의점',6,928,128122808),
 scene('seodam-station-r15','서담역 R15 · 사거리와 상점가',15,49,123035096)
]);
export async function sceneBytes(response,preset){
 if(!preset.url.endsWith('.gz'))return response.arrayBuffer();
 // Some static hosts set Content-Encoding and fetch decodes the body itself.
 const encoded=response.headers.get('Content-Encoding')?.toLowerCase();
 let data;
 if(encoded==='gzip')data=await response.arrayBuffer();
 else if(typeof DecompressionStream==='function'&&response.body){
  const decoded=response.body.pipeThrough(new DecompressionStream('gzip'));
  data=await new Response(decoded).arrayBuffer();
 }else{
  const {gunzipSync}=await import('./vendor/addons/libs/fflate.module.js');
  data=gunzipSync(new Uint8Array(await response.arrayBuffer())).buffer;
 }
 if(data.byteLength!==preset.byteLength)throw Error('압축 배경 파일의 크기가 맞지 않습니다.');
 return data;
}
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
    const bytes=await sceneBytes(response,preset),header=new DataView(bytes);
    if(bytes.byteLength<12||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength)throw Error('올바른 GLB 배경이 아닙니다.');
    const blob=new Blob([bytes],{type:'model/gltf-binary'}),data=await toDataURL(blob);
    if(project!==getProject())throw Error('프로젝트가 바뀌어 배경 불러오기를 중단했습니다.');
    const asset=project.assets[id]={id,name:preset.name,data,sourceType:'glb',byteLength:bytes.byteLength,presetVersion:preset.version||1,meshes:preset.meshes,scale:preset.scale||undefined,attribution:preset.attribution||null};
    onAdded(asset,blob);
    return {asset,bytes};
   })().finally(()=>requests.delete(id)));
   return requests.get(id);
  }
 };
}
