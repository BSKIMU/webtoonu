import {EditorHistory} from './editor-history.js?v=20261025-release1';

// Only the active manuscript owns DOM canvases / a 3D editor. Other tabs retain data and history.
export class CanvasDocuments{
 constructor(){this.documents=[];this.activeId=null;this.closed=[];}
 get active(){return this.documents.find(d=>d.id===this.activeId)||null;}
 add(project,view={},id=crypto.randomUUID()){
  const existing=this.documents.find(d=>d.id===id);if(existing){this.activeId=id;return existing;}
  const doc={id,project,view,history:new EditorHistory(),revision:0,savedRevision:-1};
  this.documents.push(doc);this.activeId=id;this.closed=this.closed.filter(d=>d.id!==id);return doc;
 }
 capture(project,view,history){const doc=this.active;if(doc){doc.project=project;doc.view=view;doc.history=history;}return doc;}
 activate(id){if(!this.documents.some(d=>d.id===id))throw Error('열린 원고를 찾을 수 없습니다.');this.activeId=id;return this.active;}
 close(id){
  const index=this.documents.findIndex(d=>d.id===id);if(index<0)return this.active;
  const [doc]=this.documents.splice(index,1);this.closed=this.closed.filter(d=>d.id!==id);
  this.closed.unshift({id,title:doc.project.title,format:doc.project.format,thumbnail:doc.view.thumbnail,closedAt:Date.now()});
  if(id===this.activeId)this.activeId=this.documents[Math.min(index,this.documents.length-1)]?.id||null;
  return this.active;
 }
 move(id,beforeId){const doc=this.documents.find(d=>d.id===id);if(!doc||id===beforeId)return;this.documents=this.documents.filter(d=>d!==doc);const index=this.documents.findIndex(d=>d.id===beforeId);this.documents.splice(index<0?this.documents.length:index,0,doc);}
 manifest(){return {version:1,activeId:this.activeId,tabs:this.documents.map(d=>d.id),closed:this.closed};}
}

export const documentKey=id=>'canvas:'+id;
export function dataURL(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}

// Large data URLs can exceed the browser's single-record limit. Keep the
// portable project untouched and put each model in its own atomic IDB slot.
const models=new WeakMap();
const modelKey=(key,id)=>'model:'+JSON.stringify([key,id]);
export function rememberModel(asset,blob,version=crypto.randomUUID()){
 const entry={data:asset.data,version,blob};
 models.set(asset,entry);return entry;
}
function storeDocument(store,doc,written){
 const key=documentKey(doc.id),{project,view}=doc,assets={...project.assets},large=new Map();
 for(const [id,asset] of Object.entries(assets)){
  if(typeof asset.data!=='string'||asset.data.length<1048576)continue;
  const cached=models.get(asset);
  large.set(id,cached?.data===asset.data?cached:rememberModel(asset));
  assets[id]={...asset,data:null};
 }
 store.put({project:large.size?{...project,assets}:project,view},key);
 // Compare inside this write transaction. A second tab, undo, or a failed
 // preceding save may have changed which version is actually on disk.
 const index='models:'+key,request=store.get(index);
 request.onsuccess=()=>{
  const previous=new Map(request.result),versions=[];
  let changed=false;
  for(const [id,entry] of large){
   versions.push([id,entry.version]);
   if(previous.get(id)===entry.version)continue;
   // Fresh presets already have a GLB Blob. Preserve imported URLs verbatim.
   store.put(entry.blob||new Blob([entry.data]),modelKey(key,id));
   written.push(entry);changed=true;
  }
  for(const id of previous.keys())if(!large.has(id)){store.delete(modelKey(key,id));changed=true;}
  if(changed)store.put(versions,index);
 };
}
function get(store,key){
 return new Promise((resolve,reject)=>{
  const request=store.get(key);
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
export async function readStored(db,key){
 const store=db.transaction('projects').objectStore('projects'),record=await get(store,key);
 const missing=Object.entries(record?.project?.assets||{}).filter(([,a])=>a.data===null);
 if(!missing.length)return record;
 // Queue all reads before decoding any Blob so they share one snapshot.
 const [index,...blobs]=await Promise.all([get(store,'models:'+key),...missing.map(([id])=>get(store,modelKey(key,id)))]);
 const versions=new Map(index);
 for(const [i,[id,asset]] of missing.entries()){
  const blob=blobs[i];
  if(!versions.has(id)||!(blob instanceof Blob))throw Error('저장된 배경 자료를 찾을 수 없습니다.');
  asset.data=blob.type==='model/gltf-binary'?await dataURL(blob):await blob.text();
  rememberModel(asset,null,versions.get(id));
 }
 return record;
}
export async function restoreCanvasDocuments(db,validate){
 const workspace=new CanvasDocuments(),manifest=await readStored(db,'canvas-workspace'),errors=[];
 if(manifest?.version===1&&Array.isArray(manifest.tabs)){
  for(const id of [...new Set(manifest.tabs)]){try{const record=await readStored(db,documentKey(id));if(!record?.project)throw Error('저장 자료 없음');const doc=workspace.add(validate(record.project),record.view||{},id);doc.savedRevision=0;}catch(e){errors.push(id);}}
  workspace.closed=Array.isArray(manifest.closed)?manifest.closed:[];
  // A damaged record remains recoverable; never silently replace it with a blank manuscript.
  for(const id of errors)workspace.closed.push({id,title:'불러오지 못한 원고',format:'',closedAt:Date.now()});
  if(workspace.documents.some(d=>d.id===manifest.activeId))workspace.activeId=manifest.activeId;
 }else{
  const legacy=await readStored(db,'latest');if(legacy)workspace.add(validate(legacy));
 }
 return {workspace,errors};
}
export function persistCanvasDocuments(db,workspace,records=[]){
 if(!db)return Promise.reject(Error('이 기기에 자동 저장할 수 없습니다. 원고 파일을 저장해 주세요.'));
 // IndexedDB clones at put(), so a subsequent switch cannot retarget this write.
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects'),written=[];
  tx.oncomplete=()=>{for(const entry of written)entry.blob=null;resolve();};
  tx.onabort=()=>reject(tx.error||Error('자동 저장을 완료하지 못했습니다.'));
  try{
  for(const doc of records)storeDocument(store,doc,written);
  store.put(workspace.manifest(),'canvas-workspace');
  }catch(e){tx.abort();reject(e);}
 });
}
