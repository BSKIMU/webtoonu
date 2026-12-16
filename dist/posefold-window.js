const origin='http://127.0.0.1:8792';
export function openPoseFold(model){
 const avatar=({bodychan:'Chan',bodykun:'Long',mixamo:'Mix',maleA:'Male'})[model]||'Male';
 const dialog=document.createElement('dialog');
 dialog.style.cssText='width:96vw;height:95vh;padding:0;border:1px solid #666;background:#ddd;max-width:100vw;max-height:100vh';
 dialog.innerHTML='<header style="display:flex;align-items:center;gap:8px;height:38px;padding:0 10px"><b>PoseFold</b><span style="flex:1"></span><button disabled>현재 화면을 투명 PNG 레이어로 추가</button><button>닫기</button></header><iframe title="PoseFold 원본 편집기" style="display:block;border:0;width:100%;height:calc(100% - 38px)"></iframe>';
 const frame=dialog.querySelector('iframe'),status=dialog.querySelector('span'),[capture,close]=dialog.querySelectorAll('button');
 let busy=false;
 const timeout=setTimeout(()=>status.textContent='로컬 PoseFold 서버 연결을 확인하세요 (8792).',20000);
 function receive(event){
  if(event.origin!==origin||event.source!==frame.contentWindow)return;
  if(event.data==='posefold-ready'){clearTimeout(timeout);status.textContent='';capture.disabled=false;return;}
  if(!busy||event.data?.type!=='posefold-result')return;
  busy=false;
  const blob=event.data.blob;
  const done=error=>{status.textContent=error?.message||'원고에 레이어를 추가했습니다.';capture.disabled=false;};
  if(blob?.type!=='image/png')return done(Error('화면 캡처 실패'));
  const file=new File([blob],'PoseFold.png',{type:blob.type});
  document.dispatchEvent(new CustomEvent('posefold-image',{detail:{file,done}}));
 }
 capture.onclick=()=>{
  busy=true;capture.disabled=true;status.textContent='레이어 준비 중…';
  frame.contentWindow.postMessage('posefold-capture',origin);
 };
 close.onclick=()=>dialog.close();
 dialog.onclose=()=>{clearTimeout(timeout);window.removeEventListener('message',receive);dialog.remove();};
 window.addEventListener('message',receive);
 frame.src=origin+'/Sew/studio-window.html?model='+avatar;
 document.body.append(dialog);dialog.showModal();
}
