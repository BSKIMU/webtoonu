import {Group,Mesh,InstancedMesh} from 'three';

// Snapshot the visible hierarchy without editor helpers, callbacks or circular userData.
export async function backgroundGLB(editor,scope){
 const asset=editor.assets()[editor.state.asset];
 if(scope==='original'){
  if(!asset?.data)throw Error('원본 파일이 없는 배경입니다. 현재 보이는 배경을 선택하세요.');
  const response=await fetch(asset.data);
  if(!response.ok)throw Error('원본을 읽을 수 없습니다.');
  return response.blob();
 }
 const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
 let count=0;
 function snapshot(node){
  if(!node.visible)return;
  let copy;
  if(node.isMesh&&node.material?.visible!==false){
   count++;
   if(node.isInstancedMesh){
    copy=new InstancedMesh(node.geometry,node.material,node.count);
    copy.instanceMatrix=node.instanceMatrix;
    copy.instanceColor=node.instanceColor;
   }else copy=new Mesh(node.geometry,node.material);
   if(node.morphTargetInfluences)copy.morphTargetInfluences=node.morphTargetInfluences.slice();
  }else copy=new Group();
  copy.name=node.name;
  if(node.matrixAutoUpdate)node.updateMatrix();
  copy.matrix.copy(node.matrix);copy.matrixAutoUpdate=false;
  for(const child of node.children){
   const item=snapshot(child);
   if(item)copy.add(item);
  }
  if(copy.isMesh||copy.children.length)return copy;
 }
 let source=editor.environment;
 if(scope==='selection'){
  source=editor.gizmo.objectTarget?.object;
  let parent=source;
  while(parent&&parent!==editor.environment&&parent.visible)parent=parent.parent;
  if(parent!==editor.environment)throw Error('장면에서 보이는 배경 물체나 그룹을 먼저 선택하세요.');
 }
 const root=snapshot(source);
 if(!count)throw Error('내보낼 배경 모델이 없습니다.');
 source.updateWorldMatrix(true,false);
 root.matrix.copy(source.matrixWorld);
 const bytes=await new GLTFExporter().parseAsync(root,{binary:true});
 return new Blob([bytes],{type:'model/gltf-binary'});
}

export async function saveBackground(editor,scope,format,status){
 const name=editor.assets()[editor.state.asset]?.name||'배경';
 let ext=format.toLowerCase();
 if(ext==='blend')throw Error('BLEND 내보내기는 현재 중지되어 있습니다.');
 const skp=ext==='skp'&&await (await import('./skp-export.js')).skpBackground(editor,scope,status);
 if(!skp&&ext!=='glb'&&!['localhost','127.0.0.1'].includes(location.hostname))throw Error('이 형식 또는 범위는 로컬 실행판에서 지원합니다.');
 let blob=skp||await backgroundGLB(editor,scope);
 if(!skp&&ext!=='glb'){
  status.textContent=format+' 변환 중…';
  const res=await fetch('/api/model-export/'+ext,{method:'POST',body:blob,headers:{'Content-Type':'model/gltf-binary'}});
  if(!res.ok)throw Error(res.status===404?'로컬 웹툰 서버를 다시 시작하세요.':await res.text());
  if(res.headers.get('Content-Type')==='application/zip')ext='zip';
  blob=await res.blob();
 }
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);
 link.download=name.replace(/[\\/:*?"<>|]/g,'_')+'.'+ext;
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 status.textContent=(skp?'SKP 다운로드 요청 · ':'다운로드 요청 완료 · ')+link.download;
}
