import {pixelIcon} from './pixel-icons.js';
const steps = [
  ['3D 시작', '모델 파일 없이 첫 장면 만들기', '아래에서 새 3D 장면을 누르세요. 반팔과 데님을 입은 인물이 열립니다. 화면을 드래그해 돌리고 휠로 거리를 맞춰 보세요.',
   'person'],
  ['움직임', '걷고 달리다가 원하는 순간에 멈추기', '움직임 탭에서 WASD로 이동하고 Shift를 누른 채 달리세요. Esc로 자세를 고정하거나 움직임 라이브러리에서 동작을 골라 보세요.',
   'run'],
  ['의상', '옷을 갈아입히고 체형 맞추기', '의상 탭에서 후드 집업이나 수트를 고르세요. 인물 → 신장 · 체형 조절에서 키와 어깨 너비를 바꾸세요. 소품에서 안경을 쓰고 벗을 수 있어요.',
   'shirt'],
  ['컷 인식', '러프에서 컷과 말풍선 찾기', '새 캔버스로 시작한 원고에서는 페이지 러프에 컷과 말풍선을 닫힌 선으로 그리세요. 컷 인식에서 말풍선도 인식을 켜고 결과를 확인한 뒤 적용하세요.',
   'frame'],
  ['저장', '수정할 원고와 공유할 파일 나누기', '파일 메뉴에서 프로젝트 저장으로 원고를 백업하세요. 그림을 공유할 때는 PNG로, 다른 도구에서 레이어를 이어 그릴 때는 PSD로 내보내세요.',
   'save'],
];
function mount(anchor, welcome) {
  const guide = document.createElement('section');
  guide.className = 'quick-start';
  guide.setAttribute('aria-label','처음 사용 안내');
  guide.innerHTML = `<button class="qs-open" aria-expanded="false">▸ 처음 사용 안내</button>
    <div class="qs-body" hidden>
      <div class="qs-pixel" aria-hidden="true"></div>
      <div><div class="qs-steps">${steps.map(([label],i)=>`<button>${i+1} ${label}</button>`).join('')}</div>
      <div aria-live="polite"><h3></h3><p></p><details><summary>더 알아보기</summary><p></p></details></div></div>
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
    guide.querySelector('.qs-pixel').innerHTML = pixelIcon(art);
    guide.querySelector('h3').textContent = title;
    guide.querySelector('p').textContent = text;
    const extra=guide.querySelector('details');
    extra.open=false;
    extra.querySelector('p').textContent=[
      '상단의 캔버스를 누르면 같은 컷으로 돌아가 선을 그릴 수 있어요. 가지고 있는 배경 파일은 3D 프로젝트 불러오기로 여세요.',
      '카메라 고정을 켜면 구도를 유지하며 인물만 움직입니다. 검색창에 입력 중이면 먼저 3D 화면을 클릭하세요.',
      '의상 세트는 Male A용입니다. 다른 모델에서 고르면 Male A가 옆에 추가됩니다. 후드 집업은 후드를 쓰거나 내릴 수 있어요.',
      '말풍선을 더블클릭해 대사를 입력하세요. 펜을 고르면 3D 가이드가 흐려져 선을 따기 편합니다.',
      '다른 컴퓨터에서도 수정하려면 프로젝트 파일을 옮기고 저장한 프로젝트 열기를 선택하세요.'
    ][i];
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
  };
  next.onclick = ()=>index===steps.length-1 ? hide.click() : show(index+1);
  buttons.forEach((button,i)=>button.onclick=()=>show(i));
  expand(welcome);
}
mount(document.querySelector('#welcome .welcome-grid'),true);
mount(document.querySelector('#help .help-intro'),false);
