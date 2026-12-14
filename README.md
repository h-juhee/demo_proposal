# Proposal Studio · 디자인 요청 기획안

치과 디자인 제작에 필요한 문구와 참고 이미지, 규격, 출력 조건을 한 문서로 정리하는 React 애플리케이션입니다. 접속하면 **디자이너용 요청서**가 바로 열립니다. 로그인과 AI 생성 단계는 없습니다.

## 해결하려는 문제

여러 시안의 문구와 참고 이미지가 한 메시지에 섞이면 어떤 자료를 어느 시안에 적용할지 모호해집니다. 각 기획에 메인 문구, 서브 문구, 참고 이미지와 요청사항을 묶고 담당자와 출력 조건은 문서 전체에 한 번만 입력하도록 구성했습니다.

## 빠른 실행

Node.js 22.12 이상과 npm이 필요합니다. API 키나 데이터베이스 설정은 필요하지 않습니다.

```sh
npm ci
npm run dev
```

기본 주소는 [localhost 5180](http://localhost:5180)입니다. 빌드는 `npm run build`, 빌드 결과의 로컬 확인은 `npm run preview`로 실행합니다.

## 체험 순서

1. 업무명에 ‘카드뉴스’를 입력하고 병원명에 ‘데모’를 입력해 가상 병원을 선택합니다.
2. 마케팅 담당자에 ‘데모 기획자’, 메인에 ‘치아교정 상담 안내’, 서브 1에 ‘평일 상담 일정’을 입력합니다.
3. 필요하면 **기획 추가**로 두 번째 시안을 작성하고 각 시안에 참고 이미지와 컬러 가이드를 추가합니다.
4. 출력 여부를 선택합니다. **HTML로 저장**은 파일을 내려받고, **데모 저장**은 필수 항목을 확인한 후 파일 다운로드와 브라우저 기록 저장을 함께 진행합니다.
5. **내 작성 기록**에서 요청서를 다시 불러옵니다. 같은 병원과 업무명으로 저장하면 최신 내용으로 갱신됩니다.

가상 자료만 사용하세요. 최근 기록은 최대 20건까지 이 브라우저에 남습니다. 공용 기기에서는 사이트 데이터와 내려받은 파일을 정리하세요.

## 구조와 기술 선택

| 위치 | 구현과 선택 이유 |
| --- | --- |
| [src/App.jsx](src/App.jsx) | React 19로 병원 검색, 선택 상태, 작성 기록 복원을 관리합니다. 복원 시 폼을 새로 마운트해 이전 입력이 섞이지 않도록 합니다. |
| [src/components/DesignerRequestGuideScreen.jsx](src/components/DesignerRequestGuideScreen.jsx) | 시안별 문구와 첨부 자료를 분리하고 공통 제작 조건은 공유합니다. |
| [src/api](src/api) | 병원 조회와 파일 다운로드를 화면에서 분리해 서버 없이 시연합니다. |
| [src/utils/designerSizes.js](src/utils/designerSizes.js) | 여러 규격과 직접 입력한 값을 중복 없이 표시합니다. |
| [src/utils/designerRequestHtml.js](src/utils/designerRequestHtml.js) | 사용자 입력을 이스케이프하고 이미지를 문서에 포함해 별도 앱 없이 열 수 있는 HTML을 만듭니다. |
| [src/utils/proposalHistoryStore.js](src/utils/proposalHistoryStore.js) | IndexedDB 트랜잭션에서 기록을 읽고 갱신합니다. 사용할 수 없는 경우 localStorage를 활용합니다. |
| src/data · src/styles · src/assets | 제작물 규격, CSS, 로컬 아이콘과 글꼴을 관리합니다. Vite 8로 정적 파일을 빌드합니다. |

## 운영 버전과 데모의 차이

운영 버전의 Notion 병원 조회와 업무 페이지 첨부는 가상 병원 3곳의 로컬 조회와 HTML 다운로드로 대체했습니다. 원장 검토 및 AI 초안 생성 모듈은 소스에 남아 있지만 데모 진입점과 빌드에서 제외했습니다. 입력 자료를 외부 서버로 전송하지 않으며 다른 기기와 동기화하지 않습니다.

## 검증

```sh
npx playwright install chromium
npm test
```

테스트는 빌드 후 4187 포트에서 미리보기 서버를 실행합니다. Edge가 설치된 Windows에서는 Chromium 설치 대신 PowerShell에서 `$env:BROWSER_CHANNEL='msedge'`를 설정한 뒤 `npm test`를 실행할 수 있습니다.

[브라우저 테스트](tests/demo.spec.js)는 요청서 직접 진입, 가상 병원 선택, 작성, 다운로드, 이력 복원과 저장 문서 열기를 확인합니다. [단위 테스트](tests/logic.spec.js)는 병원 검색, 규격 중복 제거, HTML 이스케이프을 검증합니다.

Pretendard 글꼴은 [SIL Open Font License 1.1](src/assets/fonts/PRETENDARD-LICENSE.txt)을 따릅니다.
