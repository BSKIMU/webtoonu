const steps = [
  ['원고', '첫 원고 만들기', '새 캔버스에서 세로로 읽는 웹툰이나 한 장씩 넘기는 출판만화를 고르세요. 연습하려면 아래의 샘플 콘티를 열어 보세요.',
   '<path fill="#fff" d="M34 6h44l14 14v64H34z"/><path d="M78 6v15h14M46 34h33M46 44h23M62 54v20M52 64h20"/>'],
  ['컷', '러프에서 컷과 말풍선 찾기', '페이지 러프에 컷 테두리와 말풍선을 닫힌 선으로 그리세요. 컷 인식에서 말풍선도 인식을 켜고, 찾은 영역을 확인한 뒤 적용하세요. 말풍선을 더블클릭하면 바로 대사를 쓸 수 있어요.',
   '<path fill="#fff" d="M12 9h96v72H12z"/><path fill="#bad0dd" d="M19 16h82v18L19 56z"/><path d="M19 64l82-22v32H19z"/><path fill="white" d="M42 13c-23 0-25 24-3 24l9 7-1-7c20-3 19-24-5-24z"/>'],
  ['3D', '인물의 자세와 명암 잡기', '컷을 선택하고 3D 창에서 인물을 추가하세요. 카메라 고정을 누르면 구도를 유지한 채 WASD로 인물만 움직일 수 있어요. Esc로 자세를 고정하세요. 의상 탭에서 옷을 고르고 해 옆의 셀 셰이딩을 켜면 명암이 두 톤으로 나뉩니다.',
   '<circle cx="67" cy="17" r="10" fill="white"/><path fill="#7394aa" d="M49 30l21 2-6 26-21-5z"/><path stroke-width="7" d="M49 34L31 42 23 57M69 35l17 10 13-18M47 55L32 76 14 69M59 58l20 5 12 18"/>'],
  ['작화', '러프 위에 선을 따고 대사 넣기', '펜을 고르면 3D 가이드가 흐려집니다. 레이어 패널에서 이 기능을 끄거나 새 레이어를 추가할 수 있어요. 펜으로 선을 그린 뒤 말풍선을 선택해 대사와 꼬리 방향을 다듬으세요.',
   '<path fill="#82a1b6" d="M11 58l48-21 51 21-51 22z"/><path fill="white" d="M11 43l48-21 51 21-51 22z"/><path fill="#e9bf71" d="M51 47l5-12 37-30 8 9-37 30z"/>'],
  ['저장', '수정할 원고와 공유할 파일 나누기', '파일 메뉴에서 프로젝트 저장으로 원고를 백업하세요. 그림을 공유할 때는 PNG로, 다른 도구에서 레이어를 이어 그릴 때는 PSD로 내보내세요.',
   '<path fill="#fff" d="M22 10h49l13 13v52H22z"/><path fill="#9bb8ca" d="M39 37h64v44H39z"/><path fill="white" d="M39 73l21-22 15 16 10-10 18 16v8H39z"/><circle fill="#ffdc87" cx="89" cy="48" r="5"/>']
];
const key = 'webtoonu.quick-start.v1';
function mount(anchor, welcome) {
  const guide = document.createElement('section');
  guide.className = 'quick-start';
  guide.setAttribute('aria-label','처음 사용 안내');
  guide.innerHTML = `<button class="qs-open" aria-expanded="false">▸ 처음 사용 안내</button>
    <div class="qs-body" hidden>
      <svg viewBox="0 0 120 90" aria-hidden="true" fill="none" stroke="#274158" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></svg>
      <div><div class="qs-steps">${steps.map(([label],i)=>`<button>${i+1} ${label}</button>`).join('')}</div>
      <div aria-live="polite"><h3></h3><p></p></div></div>
      <div class="qs-actions"><button>접기</button><button>다음 →</button></div>
    </div>`;
  anchor.before(guide);
  const open = guide.querySelector('.qs-open'), body = guide.querySelector('.qs-body');
  const [hide,next] = guide.querySelectorAll('.qs-actions button');
  const buttons = guide.querySelectorAll('.qs-steps button');
  let index = 0;
  function show(i) {
    index = i;
    const [,title,text,art] = steps[i];
    guide.querySelector('svg').innerHTML = art;
    guide.querySelector('h3').textContent = title;
    guide.querySelector('p').textContent = text;
    buttons.forEach((button,n)=>button.setAttribute('aria-pressed',String(n===i)));
    next.textContent = i===steps.length-1 ? '완료' : '다음 →';
  }
  function expand(value) {
    open.hidden = value;
    body.hidden = !value;
    open.setAttribute('aria-expanded',String(value));
    if(value) show(0);
  }
  open.onclick = ()=>{ expand(true); buttons[0].focus(); };
  hide.onclick = ()=>{
    expand(false);
    open.focus();
    if(welcome) try { localStorage.setItem(key,'done'); } catch {}
  };
  next.onclick = ()=>index===steps.length-1 ? hide.click() : show(index+1);
  buttons.forEach((button,i)=>button.onclick=()=>show(i));
  let first = welcome;
  try { first = welcome && !localStorage.getItem(key); } catch {}
  expand(first);
}
mount(document.querySelector('#welcome .welcome-grid'),true);
mount(document.querySelector('#help .help-intro'),false);
