import {Matrix4} from 'three';
import {sceneCatalog} from './background-presets.js';
import {changes} from './scene-layout-export.js';

// ZIP CRC-32, continued from the precomputed checksum of static definitions.
const lut=Uint32Array.from({length:256},(_,x)=>{
 for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0);
 return x;
});
function crc32(data,seed){
 let c=~seed;
 for(let i=0;i<data.length;i++)c=(c>>>8)^lut[(c^data[i])&255];
 return (~c)>>>0;
}
function word(value){
 const out=new DataView(new ArrayBuffer(4));
 out.setUint32(0,value,true);
 return out.buffer;
}
function move(view,offset,delta){
 const read=i=>view.getFloat64(offset+i*8,true);
 if(offset<6||view.getUint16(offset-6,true)!==0x1966||view.getUint32(offset-4,true)!==104||read(12)!==1)
  throw Error('SKP 배치표와 파일 버전이 다릅니다.');
 const m=new Matrix4().set(
  read(0),read(1),read(2),read(9)*.0254,
  read(3),read(4),read(5),read(10)*.0254,
  read(6),read(7),read(8),read(11)*.0254,
  0,0,0,1
 ).premultiply(delta);
 if(!m.elements.every(Number.isFinite))throw Error('물체 변형 값을 확인하세요.');
 for(let i=0;i<12;i++){
  const v=i<9?m.elements[(i%3)*4+Math.floor(i/3)]:m.elements[i+3]/.0254;
  view.setFloat64(offset+i*8,v,true);
 }
}

// Only the final, uncompressed DEFLATE blocks contain placement records.
// Blob slices keep the rest of the SKP out of the JavaScript heap.
export async function patchSKP(blob,t,edits){
 if(blob.size!==t.bytes||t.tail>=t.end||t.end-t.tail>16*1024*1024||t.end>=t.bytes)
  throw Error('SKP 파일 크기가 올바르지 않습니다.');
 if(!edits.size)return blob;
 const bytes=new Uint8Array(await blob.slice(t.tail,t.end).arrayBuffer());
 const blocks=[],data=new DataView(bytes.buffer);
 let n=0;
 for(let i=0;i<bytes.length;){
  const len=data.getUint16(i+1,true),next=i+5+len;
  if(next>bytes.length||bytes[i]!==Number(next===bytes.length)||len+data.getUint16(i+3,true)!==65535)
   throw Error('잘못된 SKP 배치 블록입니다.');
  blocks.push(bytes.subarray(i+5,next));
  n+=len;i=next;
 }
 const plain=new Uint8Array(n),view=new DataView(plain.buffer);
 let pos=0;
 for(const block of blocks){plain.set(block,pos);pos+=block.length;}
 if(crc32(plain,t.crc)!==((t.words[t.slot]+t.subtract)>>>0))throw Error('SKP 원본 버전이 다릅니다.');
 for(const [key,delta] of edits){
  if(!t.parts[key])throw Error('SKP 물체를 찾을 수 없습니다. '+key);
  for(const offset of t.parts[key])move(view,offset,delta);
 }
 pos=0;
 for(const block of blocks){block.set(plain.subarray(pos,pos+block.length));pos+=block.length;}
 const crc=crc32(plain,t.crc);
 const words=new DataView(new ArrayBuffer(t.words.length*4));
 t.words.forEach((v,i)=>words.setUint32(i*4,i===t.slot?crc-t.subtract:v,true));
 const header=crc32(new Uint8Array(words.buffer),t.seed);
 return new Blob([blob.slice(0,t.word),word(header),blob.slice(t.word+4,t.local),word(crc),
  blob.slice(t.local+4,t.tail),bytes,blob.slice(t.end,t.central),word(crc),blob.slice(t.central+4)],
  {type:'application/octet-stream'});
}

// Immutable assets live outside the Pages artifact. Keep at most two fetches in flight.
const base='https://raw.githubusercontent.com/BSKIMU/webtoonu/aeef4464a83bb697df9c30562778eed29842247e/';
async function fetchBlock(chunk,signal){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const res=await fetch(base+chunk.name,{signal,credentials:'omit',cache:attempt?'reload':'default'});
   if(!res.ok)throw Error('HTTP '+res.status);
   const block=await res.blob();
   if(block.size!==chunk.bytes)throw Error('크기 불일치');
   const digest=await crypto.subtle.digest('SHA-256',await block.arrayBuffer());
   if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')!==chunk.hash)
    throw Error('파일 검증 실패');
   return block;
  }catch(error){
   if(signal.aborted||attempt===2)throw Error('SKP 다운로드 실패 · '+chunk.name+' · '+error.message);
   await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)));
  }
 }
}
async function download(t,status){
 const controller=new AbortController(),blocks=[];
 let next=0,done=0;
 const run=async()=>{
  while(next<t.chunks.length){
   const i=next++;
   blocks[i]=await fetchBlock(t.chunks[i],controller.signal);
   done+=blocks[i].size;
   status.textContent='SKP 준비 중 · '+Math.round(done/t.bytes*100)+'%';
  }
 };
 try{
  await Promise.all([run(),run()]);
  return new Blob(blocks,{type:'application/octet-stream'});
 }finally{controller.abort();}
}

export async function skpBackground(editor,scope,status){
 const id=editor.state.asset,asset=editor.assets()[id];
 if(!Object.hasOwn(sceneCatalog,id)||scope==='selection'||asset.presetVersion!==sceneCatalog[id].version)return null;
 if(scope==='visible'&&(editor.advanced.settings().hidden.length||
  [editor.props,editor.stairs,editor.doors].some(g=>g?.items?.length)))return null;
 const edits=scope==='original'?new Map():changes(editor);
 const path='./skp-tables/'+id.slice(6);
 const res=await fetch(path+'.json',{cache:'no-cache'});
 if(!res.ok)throw Error('SKP 배치표를 읽을 수 없습니다.');
 const t=await res.json();
 if(t.sourceBytes!==asset.byteLength)return null;
 status.textContent='SKP 불러오는 중 · '+Math.ceil(t.bytes/1048576)+' MiB';
 return patchSKP(await download(t,status),t,edits);
}
