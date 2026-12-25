# 웹툰 툴 UI 반복 검사

저장소 루트에서 PowerShell로 실행합니다. Node 24, Edge, playwright 및 @napi-rs/canvas가 필요합니다. 현재 PC의 Codex 런타임 경로를 자동으로 찾습니다.

    ./tools/ui-loop/run.ps1 -Repeat 3

1242×1069와 932×949에서 각각 지정한 횟수만큼 새 브라우저 세션으로 시작합니다. 시작 버튼 순서, 3D 배경 아홉 개의 이름과 이미지 로딩, 카드 클릭 가능 여부와 잘림, 닫기, 새 캔버스 창 열기와 Esc 복귀를 검사합니다. 실제 모델 로딩이나 원고 편집은 하지 않습니다.

local/ui-loop 아래 실행별 폴더에 results.json과 배경 선택창 PNG가 남습니다. 기본 비교 대상은 각 크기에서 이번 실행의 첫 캡처입니다. 기존 버전과 비교하려면 화면을 직접 확인한 정상 실행 폴더를 지정합니다.

    ./tools/ui-loop/run.ps1 -Repeat 2 -Baseline "local/ui-loop/2026-12-22T15-54-51.144Z"

같은 PC와 브라우저 버전을 권장합니다. 색 차이 임계값 0.1을 넘긴 픽셀이 하나라도 있으면 차이 PNG를 저장합니다. 조작 실패, 스크립트 오류, 요청 실패 또는 화면 차이가 한 번이라도 있으면 종료 코드 1입니다. 수정 후 같은 기준으로 다시 실행하세요. 기준 화면과 앱 코드는 자동으로 수정하지 않습니다.

dist 파일만 브라우저 요청에 직접 응답합니다. 외부 Google Fonts CSS는 비워 시스템 글꼴을 사용합니다. 실제 서버, 배포 사이트, 외부 글꼴 및 API는 검사하지 않습니다.

- [Playwright](https://github.com/microsoft/playwright) 로컬 설치본으로 조작
- [pixelmatch v7.2.0](https://github.com/mapbox/pixelmatch/tree/v7.2.0) index.js를 vendor/pixelmatch.mjs로 보관. ISC 원문은 vendor/LICENSE 참조


## 로컬 서버에서 편집기까지 검사

    ./tools/ui-loop/run.ps1 -LocalEditor -Repeat 6

127.0.0.1 포트 8765에서 실행 중인 앱에 GET 요청만 허용합니다. 각각 새 임시 세션에서 캔버스 생성과 3D 배경 로딩을 순서대로 검사합니다. 넓은 화면은 교실, 회사, 지하철, 병원, 편의점 순이며 좁은 화면은 호텔방, 카페, 지하철, 병원, 편의점 순입니다. 6회 이상 지정하면 일곱 배경을 모두 엽니다. 배경 선택창만 픽셀 비교하며 편집기 화면은 별도 PNG로 저장합니다.
