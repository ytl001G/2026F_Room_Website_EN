# React 컴포넌트 명세서 — `site/` (2026-11-04, 2026-11-10 갱신)

> **2026-11-10 변경(최종 대본·디자인·디버그 반영).** 문구 기준은 `docs/lines.md` > `docs/final_scenario.md` > 디자인 PDF > 녹음 > 코드 > 이 문서다. 서버 계약 변경의 상세 원본은 `docs/server-contract-changes.md`, 디버그 모드·레버·`window.pe`·건너뛰기는 `docs/debug-and-recovery.md`.
> - **§11 서버 계약 전면 갱신**: 메인 stage `p2-security-ready`·`p2-security`, 에바 `p2-device`·`p2-button`·`p2-code`(비공개 폴더·`p2-private` 폐지), 릴리의 컴퓨터 `p2-security` 삭제, `main.lever.attached`, 메시지 `debug.set`·`audio.viz.section`, 새 트리거(`client:sync`, `<room>:wrong`·`<room>:input-closed`·`<room>:not-turn`, `alex:comm-opened` 등 처음 열기 트리거, `main:enter`·`main:security-ok`, 음성 문서 재생), fx `attention`·`heartbeat`·`love-letters:morph-out|morph-back`, 서버 변수, 건너뛰기 7개.
> - **흐름(final_scenario)**: 릴리 2부(보안 파일 ‘진짜진짜 기밀정보’·고백·이름 치환)는 메인 컴퓨터로 옮겼다. 에바 2부는 ‘뇌파 장치’ 파일(`BrainDeviceFile`) 하나. 노아의 숨겨진 기록·마지막 기록은 음성 문서. 알렉스 2부는 플레이어가 통신 기록을 직접 연다. 2부 공통: 방치 하이라이트(`fx attention`), 입력칸 창을 닫으면 비아 한마디 뒤 다시 열기, 차례가 아닌 방 터치 시 비아 음성. 전환부 다른 이름·ALONE 오답·미등록 이름도 음성.
> - **디버그 모드(§8)**: `?debug=1` 또는 서버 플래그일 때만 **정답 처리** 버튼·레버 버튼·개발용 토스트·`DEBUG` 배지(오답 처리 버튼 삭제).
> - **디자인**: 해상도 고정 없음(`StageFrame`, 공통 규칙 3), 폰트 토큰(공통 규칙 5), 1부 승인 코드는 로그인 화면의 글자 칸, 메인 2부 홈은 메인 데이터베이스 화면. §9.9 화면 문구를 lines.md에 맞췄고 §10에 실제 파일 대응표를 채웠다.
> - 아래 본문 중 따로 고치지 않은 연출 묘사는 구현의 세부와 다를 수 있다. 계약(state·트리거·fx 이름)은 §11과 `server-contract-changes.md`가 우선한다.

이 문서는 기기 시나리오(`docs/device_scenario.md`)를 실제 구현을 위한 React 컴포넌트 단위로 분해하여 정의한 명세서입니다.

각 컴포넌트에 대해 다음 항목을 정의합니다.

- **사용 위치 및 테마**: 어느 방/기기에서 쓰이며 누구의 컬러 테마를 따르는지
- **Props**: 상위 컴포넌트로부터 전달받는 데이터와 콜백
- **주요 동작**: 컴포넌트가 수행하는 핵심 로직
- **연출**: 정답, 오답, 특수 상황 등에서 화면에 무엇이 일어나는지 (구체적인 디자인과 타이밍은 디자인 파트에서 결정)
- **콜백 및 서버 트리거**: 상위(`GameApp`)로 알리는 콜백과 그에 따라 서버로 전송되는 트리거

문서 본문 텍스트, 강조 방식, 색상 지정은 **§9**에 정리되어 있습니다(문구의 기준은 `docs/lines.md`·`docs/final_scenario.md`이고, 실제 본문은 `site/src/game/docText.ts`·`reportContent.ts`·`noahRecordContent.ts`·`content.ts`에 있습니다). 힌트폰(`phone/`)은 이 문서의 범위에서 제외합니다. 명세상의 컴포넌트 트리는 **§1**에, 실제 파일과의 대응 관계는 **§10**에 기술합니다.

---

## 공통 규칙

1. **서버와의 통신 및 책임 분리**
   - 서버 계약(상태, 트리거, 메시지, FX)의 원본은 **§11**입니다. (`device_scenario.md`는 플레이어 시점의 화면 진행과 분기만 다룹니다.)
   - 하위 컴포넌트는 서버 트리거를 직접 호출하지 않고 콜백을 통해 `GameApp`에 알립니다. 오직 `GameApp`만 `rk.trigger`를 호출합니다.
2. **클라이언트 검증 원칙**
   - 암호 정답 검증, 문서 읽음 판정, 열람 순서 강제는 모두 클라이언트(`game/`)가 처리합니다.
   - 서버는 클라이언트가 보내는 정답 및 완료 트리거를 그대로 신뢰합니다.
3. **디바이스 및 입력 환경**
   - 태블릿의 실제 해상도가 정해지지 않았으므로 **고정 해상도를 쓰지 않습니다.** 가로 모드만 지원합니다(세로 대응 없음).
   - 모든 방 화면은 `components/ui/StageFrame.tsx`가 감쌉니다. 틀은 뷰포트(100vw×100vh)를 꽉 채우고, 안의 논리 캔버스는 **높이 720 고정, 폭 960–1560**(뷰포트 비율 `720 × vw/vh`를 이 범위로 자른 값)으로 잡아 `scale = min(vh/720, vw/폭)`만큼 키워 가운데에 놓습니다. 틀은 `--np-screen-w`·`--np-screen-h`를 써 두므로 화면 CSS는 폭 1280을 가정하지 않고 이 변수·%·flex로 배치합니다(세로 위치는 720 기준 px). 포인터 좌표를 쓰는 조작은 배율로 환산합니다.
   - 오펠리아 보고서·에바 ‘뇌파 장치’ 파일의 페이지 나누기는 고정 상수가 아니라 그려진 장의 실제 크기를 재서 계산합니다(`reportPagination.ts`).
   - 자체 소프트웨어 키보드를 사용하므로 OS 기본 IME는 필요하지 않습니다.
   - 드래그 조작이 필요한 곳에는 반드시 터치 폴백(탭 후 탭)을 함께 구현합니다.
4. **디버그 모드** (§8, `docs/debug-and-recovery.md`)
   - URL `?debug=1` 또는 서버 플래그(운영자 수동 이벤트 `debug.on` → 메시지 `debug.set`)일 때만 테스트 버튼(**정답 처리**, 레버 연결/연결 해제/아래로/위로)·개발용 토스트·`DEBUG` 배지를 노출합니다. `오답 처리` 버튼은 없습니다. 디버그가 꺼진 실제 플레이 화면에는 테스트 버튼이 하나도 없습니다.
5. **디자인 소스와 폰트**
   - 디자인 원본은 `tablet.pdf`(태블릿·릴리의 컴퓨터: 로그인·바탕화면·문서 창·보고서)와 `main computer.pdf`(메인 컴퓨터: 전원 로고·부팅·이름 입력·본인 확인·안전 모드 링·메인 데이터베이스)입니다. 똑같을 필요는 없고, PDF에 없는 화면(레버, ALONE/LOVE, 송출 엔딩, 뇌파 전송, 큐브, 시스템 메시지)은 기존 모습에 폰트 토큰과 문구만 반영합니다. 로고는 `site/src/assets/logo/planet-escape.svg`(`components/ui/Logo.tsx`, currentColor).
   - 화면에서는 `design/tokens.css`의 토큰만 씁니다: `--font-mono` **D2Coding**(시스템·로그·코드 칸), `--font-ui` **SUITE**(UI 본문), `--font-hand-ophelia` **그리운 한글 고운**(오펠리아 손글씨), `--font-hand-noah` **교보손글씨 2022**(노아 손글씨 — 48행성일·노아 메모·노아 기록), `--font-hand-eva` **강원교육모두** Light/Bold(에바 손글씨), `--font-display` **Bodoni Moda**(바탕화면의 큰 영문 이름, OFL). 기존 이름 `--np-font`·`--np-font-mono`는 새 토큰을 가리킵니다.
   - 웹폰트는 `design/fonts.css`의 `@font-face`가 서브셋 woff2(`site/src/assets/fonts/`, `site/scripts/build-fonts.sh`로 생성, `font-display: block`)를 읽습니다. 본문에 새 글자가 생기면 스크립트를 다시 돌립니다.

---

## 1. 컴포넌트 트리 및 모듈 구조

```text
App
└─ StageFrame                         // 뷰포트를 채우는 화면 틀(논리 높이 720, 폭 960–1560) (공통 규칙 3)
   └─ GameApp(room)                   // 전체 상태 기계, RoomKit 연결, window.pe 설치 (§2)
      ├─ PowerScreen                  // 전원 꺼짐 / 로고 대기 / 암전 (§3.1)
      ├─ BootScreen                   // 부팅 연출 (§3.2)
      ├─ LoginScreen                  // 방 태블릿·릴리 컴퓨터 로그인 + 1부 승인 코드 칸 (§3.3)
      ├─ SafeModeRingScreen           // 메인 컴퓨터 1부 로그인 (안전 모드 링) (§3.4)
      ├─ MainDatabaseScreen           // 메인 컴퓨터 홈 = 메인 데이터베이스 (db-ready·2부) (§3.6)
      ├─ HomeScreen                   // 방 태블릿·릴리 컴퓨터 바탕화면 (§3.5)
      │   ├─ VeaBadge                 // 2부 비아(VEA) 좌상단 상징 (§7.1)
      │   └─ (Overlays)               // DocumentDialog, PasswordDialog, SystemMessageDialog,
      │                               // TransmitScreen, ApprovalTransmitOverlay, VeaFileCursor
      ├─ NameEntryScreen              // 프롤로그 이름 입력 및 전환부 실행자 신원 확인 (§4.1)
      ├─ VerifyScreen                 // 프롤로그 본인 확인 (10초 제한) (§4.2)
      ├─ IdentityCheckScreen          // 전환부 타인 이름 입력 시 확인 연출 (§4.3)
      ├─ AloneScreen                  // ALONE 입력 및 LOVE 변환 연출 (§4.4)
      ├─ LeverScreen                  // 레버 조작 안내 및 대기 (§4.5)
      ├─ SignalScreen                 // 행성 엔딩 구조 신호 송출 (§4.6)
      └─ FxLayer · RenameMontage · ShutdownOverlay   // 전체 화면 연출(FX) (§7)
```

- 이 트리의 이름은 명세상의 역할 이름이고, 실제 파일은 §10의 대응표를 따릅니다(문서 뷰어는 `DocumentDialog`가 문서 종류에 따라 `ReportBookViewer`·`NoahMemoDialog`·`NoahRecordDialog`·`CubeProgramDialog`로 나눠 그리고, 에바 ‘뇌파 장치’는 `BrainDeviceFile`).
- **다이얼로그 (`dialogs`)**: `PasswordDialog`(§5.1), `DocumentDialog`(§6), `SystemMessageDialog`(§5.3), `TransmitScreen`(§5.4), `FakeInput`(§5.5), `BrainDeviceFile`(§6.6)
- **문서 뷰어 (§6의 역할 이름)**: `CommLogViewer`(§6.2), `ReportViewer`(§6.3), `LetterViewer`(§6.4), `UsageViewer`(§6.5)
- **공통 UI 및 연출 (`ui`·`fx`)**: `StageFrame`, `Logo`, `CodeBoxes`, `UsagePanel`, `DeskArt`, `Icon`, `ApprovalTransmitOverlay`, `VeaFileCursor`(명세상 VeaCursor), `VeaTurnNotice`, `LoginTransition`, `GlitchOverlay`, `RenameMontage`, `ShutdownOverlay`, `HeartbeatPulse`
- **게임 로직 (`game`)**: `GameApp`, `content.ts`, `triggers.ts`, `types.ts`, `rename.ts`, `devtools.ts`(`window.pe`), 그리고 `site/src/debug.ts`(디버그 스토어)

---

## 2. `GameApp` — 중앙 상태 기계 및 게임 로직

`App` 컴포넌트가 URL 쿼리(`?room=`)를 읽어 해당하는 방 하나만 렌더링합니다.

- **대상 방 (`room`)**: `main` | `lily` | `alex` | `ophelia` | `noah` | `eva`
- **Props**: `room`

### 2.1 서버로부터 수신하는 데이터

- **지속 상태 (`rk.state`)**: `idle`, `home`, 또는 메인 컴퓨터 전용 상태(`main.*`) 중 하나를 받습니다.
- **일회성 메시지**: `sys.message`(시스템 알림), `ui.lock`(조작 잠금), `ui.reset`(로그인 해제·로컬 UI 초기화), `audio.viz`(음성 재생 상태), `fx`(연출 실행), `debug.set`(디버그 모드 켜기/끄기 — §8)
- **연결 직후**: Helper가 처음 연결되면 `client:sync`를 한 번 보내 서버의 디버그 플래그를 다시 받습니다.

### 2.2 로컬 상태 (Local States)

- `power` (`'off' | 'booting' | 'on'`):
  - 서버 상태가 `idle{off}`이면 `'off'`가 됩니다.
  - 직전 상태가 `'off'`이거나 최초 접속일 때 `home`(또는 `main.*` 전용 화면)을 받으면 `'booting'`(`BootScreen` 재생)을 거쳐 완료 후 `'on'`이 됩니다.
  - 단, 프롤로그의 메인 컴퓨터(`main.name`)는 플레이어의 화면 터치/입력이 있어야 켜집니다(`onWake` 콜백 → `main:wake` 트리거 전송).
- `loggedIn` (`boolean`): 현재 컴퓨터의 로그인 여부입니다.
  - 서버 상태가 `home`이 아닌 상태에서 `home`으로 바뀔 때(재부팅), `ui.reset` 메시지를 받을 때 `false`로 초기화됩니다. 2부에서 조사 차례(`focus`)가 바뀔 때는 **아직 차례가 오지 않은 방만** 로그인 화면으로 돌아가고, 지금 차례인 방과 조사가 끝난 방(done 계열 stage — `P2_DONE_STAGES`)은 로그인된 채 남습니다(2026-11-10 플레이테스트).
- `enteredFocus`: 2부에서 `<room>:enter` 트리거를 이미 보낸 `focus` 값을 기억하여, 한 차례당 한 번만 트리거를 보내도록 제어합니다.
- **기타 UI 및 진행 상태**:
  - `doc` (현재 열린 문서), `password` (현재 열린 암호창 정보)
  - `messages[]` (시스템 메시지 큐), `fx` (현재 재생 중인 FX), `read[]` (읽음 처리된 문서/구역 목록)
  - `busy` (`ui.lock`에 의한 입력 차단 여부), `playingDoc` (현재 음성 재생 중인 문서), `highlight` (`{doc, paragraph}` 현재 낭독 강조 위치)
  - `loveStep` (클라이맥스 LOVE 연출 단계), `renamed` (`fx rename-applied` 수신 여부 — 이름 치환 활성화)
  - `transmitStep` (뇌파 전송 단계), `checkpointSent`·`openSent`·`screenSent` (체크포인트·문서·메인 화면별 1회성 트리거 중복 전송 방지 기록), `playedDocs` (음성 재생을 이미 한 번 보낸 문서 id — `ui.reset`까지 유지)
  - `attention` (`fx attention`이 짚은 대상 — 그 대상을 열거나 쓰면 풀린다)
  - 레버 연결 상태·위치는 로컬에 두지 않습니다 — 서버 state `main.lever.attached`·`pos`만 씁니다(§4.5). 디버그 모드는 `useDebug()`(`site/src/debug.ts`)로 구독하며 `ui.reset`으로 지워지지 않습니다.

### 2.3 화면 렌더링 우선순위

`GameApp`은 다음 순서로 현재 보여줄 화면을 결정합니다.

1. 서버 상태가 `idle`인 경우 → **`PowerScreen`**
2. 로컬 `power === 'booting'`인 경우 → **`BootScreen`**
3. 서버 상태가 메인 전용(`main.name`, `main.verify`, `main.project-id`, `main.alone`, `main.lever`, `main.signal`, `main.result`)인 경우 → **해당 메인 전용 화면**
4. 서버 상태가 `home`이고 바탕화면이 보이지 않는 경우(로그인 전, 또는 추가 잠금·2부 차례 아님으로 로그인 화면에 돌아온 경우) → 일반 방/릴리는 **`LoginScreen`**, 메인은 1부에 **`SafeModeRingScreen`**
5. 서버 상태가 `home`이고 바탕화면이 보이는 경우 → 일반 방/릴리는 **`HomeScreen`**, 메인은 **`MainDatabaseScreen`**(1부 `db-ready`에서 링 중앙을 눌러 들어간 뒤, 2부 `p2*` stage에서는 로그인 없이 바로)

### 2.4 주요 핸들러 동작

- **로그인 처리 (`onLogin`)**: (§11.6 로그인 규칙 참조)
  - **1부**: 현재 방이 승인 차례(`current === room`)이고 잠금 단계이면 로그인 화면에 그 인물 테마의 **승인 코드 글자 칸**(`CodeBoxes`, 칸 수 = 정답 글자 수)이 바로 뜹니다(따로 여는 암호창 없음). 정답 시 `<room>:approved`(노아 분기는 `noah:approved-early`)를 보내고, 서버 stage가 열림 상태로 바뀌면 잠금 해제 연출(`LoginTransition`) 뒤 `loggedIn = true`가 되고 지정된 문서를 자동으로 엽니다(`autoOpen`). 오답이면 칸이 흔들리고 비워지며 `<room>:wrong`(서버 오답음)을 보냅니다.
  - 차례가 아닌 방의 잠긴 칸을 누르면 `"아직 승인 순서가 아닙니다. 승인은 팀원 등록 순서대로 진행됩니다. 현재는 ○○ 님의 승인 코드를 입력할 차례입니다."` 안내를 띄우고 `approval:turn:<room>:<current>`를 보냅니다(서버가 같은 문장을 음성으로 — lines.md 1-22~27). 추가 잠금 상태(`extra-locked`, 알렉스·에바·릴리)면 `"노아 님이 추가 잠금을 설정했습니다. 잠금을 해제해 주십시오."`를 띄웁니다. 이미 승인된 방은 로그인 버튼으로 바로 들어갑니다.
  - **2부**: `focus === room`인 방과 조사가 끝난 방(알렉스·노아·에바·릴리의 컴퓨터 `p2-done`, 오펠리아 `p2-joint-done`)은 로그인 버튼이 켜집니다(암호 없음, 전환 연출 없이 바로 바탕화면). 차례인 방은 바탕화면 진입 즉시 `<room>:enter`를 보냅니다(focus당 한 번). 끝난 방은 **읽기 전용**으로 문서를 다시 둘러볼 뿐 트리거(입장·창 닫힘·음성 재생·오답)를 보내지 않습니다. 차례가 아닌 방의 로그인 화면을 터치하면 비아 로고(`VeaTurnNotice`)와 함께 `<room>:not-turn`을 보냅니다(대사는 서버가 2부 전체에서 세어 세 번째까지만 — lines.md 공통-1~3. 로고가 떠 있는 동안의 터치는 보내지 않습니다).
  - **메인 2부**: 메인은 로그인 없이 메인 데이터베이스를 띄웁니다. 릴리의 방 차례(`focus === 'main'`)에 처음 포인터·키 입력이 들어오면 `main:enter`를 한 번 보냅니다.
- **문서 열기 (`openDoc`)**:
  - **실행 파일 (`exec`)**: 활성 상태면 `execTrigger`를 체크포인트당 1회 전송하고, 비활성 상태면 안내 문구(`"아직 아니야."` 등)를 띄웁니다. 잠금이 있는 실행 파일(메인 보안 파일)은 암호창을 엽니다.
  - **잠긴 문서 (`lock`)**: `PasswordDialog`를 엽니다. 단, 2부에서는 `focus === room`일 때만 암호창이 열리며, 차례가 아닐 때는 비아 말투의 거부 메시지(`"지금은 아니야. 차례를 지키자."`)를 띄웁니다.
  - **조건부 비활성 문서 (`disabledUntil`)**: 1부 시점에서의 2부 파일 클릭 시 안내 문구(`disabledText`)를 띄웁니다. 1부 에바 ‘뇌파 장치’는 `eva:device-locked`를 보내 서버가 "안전 모드를 해제해야 열 수 있습니다."(6-18)를 읽습니다.
  - **일반 열람 가능 문서**: 문서 뷰어를 열고 음성 문서면 `playTrigger`를(문서당 한 번만 — `playedDocs`에 기록, 두 번째부터는 재생 없이 글만 보입니다), `openTrigger`가 있으면 그것을 1회 전송합니다(2부 처음 열기 트리거: `alex:comm-opened`·`ophelia:report-opened`·`noah:cube-opened`·`eva:design-opened`·`eva:device-opened`). 오펠리아 보고서의 `noah-hidden` 구역은 구역을 처음 펼칠 때 `ophelia:play-hidden`을 보냅니다.
  - 열면 그 대상의 `attention` 하이라이트가 풀립니다.
- **창 닫기 (2부 `<room>:input-closed`)**: 2부 조사 차례인 방에서 풀지 않은 입력칸이 있는 창(암호창·알렉스 잠금 줄 문서·오펠리아 보고서·노아 큐브·에바 코드 입력·메인 보안 파일 암호창)을 닫으면 닫을 때마다(1초에 한 번까지) 보냅니다. 서버가 비아 한마디(방마다 두 번까지) 뒤 `fx vea-open`으로 다시 엽니다.
- **읽음 판정 (`markRead`)**:
  - 일반 텍스트 문서는 **뷰어를 닫을 때**, 음성 문서는 서버로부터 **`audio.viz{playing: false, doc}`를 받을 때**(`section`이 있으면 그 구역만 — 노아의 숨겨진 기록), 오펠리아 기록집의 공개·비공개 구역은 **끝까지 넘겨 본 뒤 닫을 때** 읽음으로 처리합니다.
  - 폴더 내 필수 문서(`required`)를 모두 읽으면, 1부에서는 `ApprovalTransmitOverlay` 연출(약 2.2초)을 재생한 뒤 `doneTrigger`를 보내고, 그 외의 경우에는 즉시 `doneTrigger`(체크포인트당 1회)를 보냅니다.
- **오답 (`<room>:wrong`)**: 암호·코드 입력칸이 오답을 받을 때마다(로그인 승인 코드, 문서 잠금, 보고서 입력칸, 잠금 줄, 큐브, 뇌파 코드, 보안 파일) 보냅니다 — 서버가 `sfx.wrong`을 그 방에서 재생합니다. 이름·ALONE·전환부 X는 전용 트리거(`main:name-unknown`·`main:alone-wrong-tr`·`main:project-wrong:<p>`)가 맡습니다.
- **FX 처리**:
  - 서버에서 받은 `fx` 메시지를 §7의 각 오버레이 컴포넌트로 분배합니다.
  - 서버가 완료를 기다리는(awaited) FX는 각 오버레이의 `onDone` 콜백에서 ack를 보냅니다(`waitForReveal` 계열은 `REVEAL_TIMEOUT_MS` 3초 타임아웃을 유지). 화면 연출이 없는 이름은 2.5초 뒤 ack하며, 디버그 모드에서만 이름을 토스트(`연출: …`)로 보입니다.
- **복구 API**: 렌더마다 `window.pe` 핸들러를 갈아 끼우고 마운트할 때 한 번 설치합니다(`devtools.ts`, `docs/debug-and-recovery.md` §3).

### 2.5 `game/content.ts` — Stage별 홈 항목 및 문서 정의

`roomContent(room, stage)` 함수는 각 방과 stage(§11.1 참조)에 맞는 `FolderContent[]`(문서 묶음: 문서 목록, 필수 열람 목록 `required`, 완료 트리거 `doneTrigger`)를 반환합니다. 폴더는 타일이나 창으로 그리지 않으며, 묶음의 문서가 모두 바탕화면에 파일 타일로 뜹니다.

- **주요 변경 및 구성 사항**:
  - **`lily` 방(릴리의 컴퓨터)**: 릴리 폴더 — 1부 오래된 기억·마지막 기록(마지막 기록은 1부 `open`에서 음성 문서, `playTrigger: 'lily:play-last-record'`, 문단 `lr-1`…`lr-5`), 2부 `p2-locked`·`p2-done`은 같은 두 문서만(보안 파일 없음, 필수 없음).
  - **`main` 방**: 메인 데이터베이스 폴더만 존재합니다. 1부 `db-ready`에서는 『행성·탈출』 프로젝트 실행이 가능합니다. 2부 `p2`에서는 『행성·탈출』과 보안 파일 **‘진짜진짜 기밀정보’**(id `security`, kind exec)가 모두 `"아직 아니야."`, `p2-security-ready`(릴리의 방 차례)에서는 보안 파일만 잠금(4610, `layout: 'security-image'`, 숫자 4자리, 테마 `lily`, 정답 `main:security-ok`)이 걸린 채 열리고, `p2-security`(고백 중)에는 실행 중(입력 없음)입니다. 『행성·탈출』은 2부 내내 `"아직 아니야."`.
  - **`alex` 방**: 통신 기록(`comm`)을 단일 문서로 구성하되, 1부 구역(`c1-1`~`c1-19`)과 2부 구역(`c2-1`~`c2-18`) 및 잠금 줄(`restoreLock.paragraph: 'c1-19'`)을 함께 담습니다. 2부 `p2-locked`의 통신 기록은 `openTrigger: 'alex:comm-opened'`.
  - **`ophelia` 방**: 공동 연구 기록(`joint`) 구역을 모든 stage에 노출합니다(단, 2부 이전에는 `HEAL`을 입력해도 오답 처리). `noah-hidden` 구역은 음성 구역(`ophelia:play-hidden`, 문단 `nh-1`…`nh-9`)이고 `hidden` stage의 완료 기준이 이 구역의 음성 끝(읽음)입니다. 2부 `p2-joint-locked`의 보고서는 `openTrigger: 'ophelia:report-opened'`.
  - **`noah` 방**: 메모는 음성 문서(`nm-1`, 분기 메모는 `nm-1`~`nm-3`). `extra-wait` 단계에서는 홈 화면에 가짜 입력창을 표시합니다. 2부는 큐브 프로그램(`cube`, kind `program`, `p2-locked`에서 `openTrigger: 'noah:cube-opened'`)과 큐브를 맞추면 나타나는 노아의 기록(`record2`, `n2-1`…).
  - **`eva` 방**: 비공개 폴더는 없습니다. 1부 파일(메모·『탈출』 설계·흥미로운 생각) + ‘뇌파 장치’(`transmit`, kind `transmit`). 1부에는 비활성(`eva:device-locked`), 2부 `p2`에서는 보이지만 아직 열 수 없고, 설계를 다시 열면(`eva:design-opened`) `p2-device`에서 열 수 있게 됩니다(`openTrigger: 'eva:device-opened'`). ‘뇌파 장치’ 파일은 `BrainDeviceFile`로 그리고 문단 `er-1`…`er-3`(복구 실험 결과)·`pm-1`…`pm-3`(비공개 메모)을 가집니다. `p2-button` 버튼 활성 → `p2-code` 코드 입력(정답 `ANSWERS.headband` = `REVIVE`, `eva:device-ok`) → `p2-transmit` 착용 안내·전송 → `p2-done`.
  - **2부 파일의 1부 노출**: 2부 전용 파일들도 1부에서 `disabledUntil: 'part2'` 상태로 목록에 노출합니다.
- **데이터 타입 확장**:
  - `DocItem`: `disabledUntil?: 'part2' | docId` (열람 불가 조건 및 안내 문구 `disabledText`), `badge?: 'new'`, `kind: 'transmit' | 'program'`, `playTrigger`(음성 문서 재생), `openTrigger`(처음 열 때 한 번) 추가.
  - `DocSection`: `revealOnSelect?: boolean` (마우스/터치 드래그 시에만 숨겨진 강조 글자가 드러나는 구역 여부) 및 문단 내 강조 글자 표기 규칙(§9) 추가.

### 2.6 `game/rename.ts` — 인물 이름 치환 로직

- `renameText(text, enabled)`:
  - `enabled === true`이면 본문 내의 모든 인물 이름(알렉스, 알렉산더, 오펠리아, 펠, 노아, 릴리 및 영문 ALEX, OPHELIA, NOAH, LILY)을 **`에바`**로 치환합니다.
  - 이때 치환된 각 글자 조각을 `<span class="name name-<person>">에바</span>` 형태로 감싸서, 글자는 '에바'로 바뀌더라도 **원래 인물의 고유 색상**은 그대로 유지합니다.
  - 문서 끝의 서명(`"— 릴리"`)도 `"— 에바"`(보라색 유지)로 치환하며, 원래 '에바'였던 텍스트는 그대로 둡니다.
- 모든 문서 뷰어는 본문을 렌더링할 때 `renamed` 상태를 참조하여 이 함수를 거칩니다. `RenameMontage`(§7.6) 연출 또한 글자 단위 글리치 효과를 통해 동일한 최종 결과에 도달합니다.

---

## 3. 기기 공통 화면

### 3.1 `PowerScreen` (전원 및 대기 화면)

- **사용 위치**: 모든 기기 (서버 상태가 `idle{variant}`일 때)
- **Props**:
  - `variant`: `'off' | 'logo' | 'blackout' | 'planet'`
  - `onWake?()`: 프롤로그 메인 컴퓨터에서만 사용하는 깨우기 콜백
- **주요 동작 및 연출**:
  - `'off'`: 완전한 검은 화면입니다. 프롤로그 메인 컴퓨터에서는 화면을 터치하거나 입력을 받으면 `onWake`를 호출합니다.
  - `'logo'`: 1부 끝에서 『행성·탈출』 프로젝트를 실행한 후 다른 컴퓨터들에 표시되는 대기 화면입니다. 남색 바탕에 흰 로고와 `T E A M  A L P H A`(main computer.pdf p1), 로고가 천천히 호흡하듯 깜박입니다.
  - **대기·꺼짐 전환(`ScreenGhost`·`PowerTransition`, 2026-11-10)**: 켜진 화면(또는 로고 대기)이 `idle{logo}`·`idle{off}`로 바뀌면 바뀌기 직전 화면의 사본을 겹쳐 사라지게 합니다. logo: 열린 창이 작아지며 닫히고 화면이 어둠으로 가라앉은 뒤 로고 대기가 드러남(`FX_MS.idleLogo`). off(레버 중단·비아 등장): CRT처럼 세로로 접혀 한 줄 → 점 → 검정(`FX_MS.idleOff`). 꺼진·암전 화면에서 바뀔 때는 하지 않고, 켜질 때는 `BootScreen`이 맡습니다. `window.pe.clearFx()`가 걷습니다.
  - `'blackout'`: 탈출 엔딩의 암전 상태입니다. 기기 전원이 꺼진 것이 아니라 완전한 검정 화면 위에 자막 영역만 살아 있는 상태입니다.
  - `'planet'`: 엔딩 레버 대기·행성 엔딩의 알렉스·오펠리아·노아·릴리 화면(2026-11-16, 서버 방 stage `planet`). `LoginUserCard`(LoginScreen.tsx) — 잠금 화면 왼쪽 USER 틀 안의 것(액자·원형 계기판·`OrbitLogo globe`·계정 이름)만 화면 가운데에, 그 방 로그인 색(`PowerScreen room`). 에바는 대신 home stage `end-design` — `『행성·탈출』 프로젝트 설계도`를 연 채(뇌파 전송 뒤 `p2-done`부터 같은 설계도 — `ark`: 「프로젝트 『탈출』」의 『탈출』이 가끔 초록 「노아의 방주」로 지직, 레버 앞 노아 줄 구간에는 서버 `fx ark-noah {on}`(에바, `LEVER_ECHO.arkTo`)로 내내 「노아의 방주」, 그림 아래 오른쪽에 파란 「프로젝트 『행성』」, 레버 그림의 지구 112). 레버가 다시 켜질 때(`ev.main.love-submit`) `APPLY('end-lever')`로 모든 방에 적용한다. 행성 엔딩에서 크레딧(`end-card credits`)이 시작되면 서버가 다섯 방을 2부를 마친 home stage(알렉스·노아·에바·릴리 `p2-done`, 오펠리아 `p2-joint-done`, 자동 열기 없음 — `END_CREDITS_ROOMS`)로 바꿔 바탕화면을 풀어 준다(2026-11-16).

### 3.2 `BootScreen` (부팅 화면)

- **사용 위치**: 모든 컴퓨터 (`power === 'booting'`일 때)
- **Props**: `room`, `onDone()`, `durationMs?` (기본값 1500ms), `reboot?`
- **주요 동작 및 연출** (main computer.pdf p2, 모든 기기 공통):
  - 남색 바탕에 흰 로고, 자간을 넓힌 `b o o t i n g . . .`(점이 차례로 켜짐), 그 아래 둥근 진행 막대가 `durationMs` 동안 차오른 뒤 `onDone`을 호출합니다.
  - 2부 시작 시의 재부팅(`reboot`)에서는 문구가 `r e s t a r t i n g . . .`입니다.

### 3.3 `LoginScreen` (개인 컴퓨터 로그인 화면)

- **사용 위치**: `alex`, `ophelia`, `noah`, `eva`, `lily` 컴퓨터가 `home` 상태이고 `loggedIn === false`일 때
- **테마** (tablet.pdf p1·p3·p5·p7·p9 → 2026-11-12 레트로퓨처 계기판으로 다시 그림): 짙은 인물색 바탕에 밝은 파스텔 선·글자, 화면 전체 주사선. 위 띠(`AUTHORIZATION TERMINAL`·`ONLINE`), 왼쪽 틀(USER)에 로고와 그 아래 계정 이름(`ALEX`), 오른쪽 틀(ACCESS)에 반전 띠 `"승인 코드 입력"`과 각진 글자 칸을 모서리 깎은 액자로 두른다. 칸을 눌러 화면 키보드가 올라오면 나머지는 흐려지고 안내·칸만 키보드 위 가운데로 온다(키보드도 같은 색). 장식에는 단서로 오해할 숫자·코드 같은 글자를 두지 않는다. 릴리 컴퓨터의 **글자판**(`fx/art.tsx`의 `LilyBoard`)은 로그인 화면에서 일단 뺐다(2026-11-12, 컴포넌트는 남아 있음).
- **Props**:
  - `room`, `part` (`1 | 2`), `vea?` (`boolean`, 2부 좌상단 비아 상징 표시 여부), `veaSpeaking?`
  - `mode`: `'password' | 'direct' | 'not-turn' | 'extra-locked' | 'disabled'`
  - `code?`: 1부 승인 코드 칸(`{answer, layout, maxLength, numeric, onResult, debug, disabled}`), `pending?`(정답을 보내고 서버가 열어 주기를 기다리는 중), `codeKey?`(바뀌면 칸을 비운다)
  - `onLogin()`, `onDisabledTouch()`
- **주요 동작 및 연출**:
  - `password`: 글자 칸에 바로 입력합니다(칸 수 = 정답 글자 수, 노아는 6칸·점·6칸, 릴리는 앞에 삼각형 표식). 정답이면 잠금 해제 → `code.onResult('correct')`, 오답이면 흔들림·빨간 칸·비움. 정답을 보낸 뒤에는 칸이 정답으로 채워진 채 잠깁니다(`pending`).
  - `not-turn`·`extra-locked`: 칸이 흐리게 잠겨 있고(자물쇠), 누르면 `onLogin` → `GameApp`이 순서·추가 잠금 안내를 띄웁니다.
  - `direct`: 이름과 **로그인** 버튼. 누르면 바탕화면으로 들어갑니다.
  - `disabled`(2부에서 아직 조사 차례가 오지 않은 방 — 끝난 방은 `direct`): 로그인 버튼이 꺼지고, 화면을 터치하면 `onDisabledTouch` → 비아 로고(`VeaTurnNotice`)와 `<room>:not-turn`.
  - 1부 승인 코드 성공 후 진입할 때는 잠금 해제 연출(`LoginTransition unlock`)과 함께 바탕화면으로 전환되며, 2부 로그인 시에는 연출 없이 바로 바탕화면으로 들어갑니다(`welcome` 변형은 쇼케이스용으로만 남음).
  - 디버그 모드에서는 승인 코드 칸 아래에 **정답 처리** 버튼이 붙습니다.

### 3.4 `SafeModeRingScreen` (메인 컴퓨터 로그인 — 안전 모드 링)

- **사용 위치**: `main` 컴퓨터가 1부 `home` 상태이고 메인 데이터베이스에 들어가기 전일 때 (`stage`: `'safemode' | 'db-ready'`). 2부(`p2*`)에는 링을 쓰지 않고 메인 데이터베이스(§3.6)를 바로 띄웁니다.
- **테마** (main computer.pdf p5·p6): 흰 바탕에 인물색 테두리 원 다섯 개, 사슬, 중앙 DB 원통, `NOW`/순서 번호/`기록 확인 중` 배지. 승인되면 원이 인물색으로 채워집니다.
- **Props**:
  - `stage`, `panel`: `{ approved, current, extra, pending }`
  - `quest?` (하단 한 줄 안내 문구 — **게임에서는 넘기지 않는다**: 2026-11-10부터 메인 1부에 "현재 목표" 문구를 띄우지 않는다. 쇼케이스용), `notice?` (`ReactNode`, 노아 메모 표시용), `vea?` (`boolean`)
  - `intro?`·`introDelayMs?`: 안전 모드 진입 연출(원과 사슬이 하나씩 감긴다)과 그 시작 지연 — 경고 → 안전 모드 전환(`SafeModeTransition`)이 화면을 연 뒤(`FX_MS.safeModeOpenAt`)에 감긴다.
  - `onEnter()`
  - `fx?`: `'approval-received' | 'chain-break' | null`, `fxPerson?`, `onFxDone()`
- **주요 동작**:
  - 중앙에 메인 계정 아이콘이 있고, 그 주위를 다섯 팀원(알렉스, 오펠리아, 노아, 에바, 릴리)의 아이콘이 원형으로 둘러싸며 사슬로 묶여 있습니다. 각 아이콘에는 승인 순서 번호가 표시됩니다.
  - `panel.current`에 해당하는 인물 아이콘에 `"입력 차례"` 표시가 뜹니다.
  - `panel.approved[p]`가 완료된 인물의 아이콘은 고유 인물색으로 채워지고 연결된 사슬 마디가 끊어집니다. `panel.pending` 상태인 아이콘은 반투명하게 깜박입니다.
  - **노아 추가 잠금 상태 (`panel.current === 'noah' && panel.extra === 'ophelia'`)**: 링 위를 `notice`(초록색 노아 메모 본문, 단 `'다른 곳'`은 노란색·강조 글꼴) 오버레이가 덮고, 덮여 있는 동안 링의 모든 상호작용(중앙 메인 계정 버튼 포함)이 막힙니다. 노아 아이콘과 오펠리아 아이콘 사이를 점선 링크로 연결합니다. 추가 잠금이 풀려 `panel.extra`가 비면 오버레이가 걷힙니다.
  - **중앙 메인 계정 버튼**:
    - `safemode`: 클릭 시 `"안전 모드 — 다섯 팀원의 승인이 필요합니다."` 안내를 띄우고 `main:approvals-needed`를 보냅니다(서버가 "다섯 팀원의 승인이 필요합니다."를 음성으로 — lines.md 1-28). 노아 추가 잠금 중에는 눌리지 않습니다.
    - `db-ready`: 중앙 아이콘이 발광하며, 클릭 시 `onEnter()`를 호출해 메인 데이터베이스로 진입합니다.
- **연출**:
  - `fx: 'approval-received'` (`{person}`): 해당 인물의 아이콘에서 중앙 메인 계정으로 데이터 패킷이 날아간 뒤, 아이콘에 색이 채워지고 사슬 한 마디가 끊어지며 `onFxDone`을 호출합니다.
  - `fx: 'chain-break'` (awaited): 남아 있던 사슬이 일제히 끊어지고 중앙 메인 계정이 밝게 빛난 뒤 `onFxDone`을 호출합니다.

### 3.5 `HomeScreen` (바탕화면)

- **사용 위치**: 방 태블릿(알렉스·오펠리아·노아·에바)과 릴리 컴퓨터의 로그인 후 홈 화면 (메인은 §3.6)
- **테마** (tablet.pdf): 인물색 파스텔 바탕 + 인물별 SVG 장식(`DeskArt`) + 왼쪽 아래 큰 영문 이름(`--font-display`, Bodoni Moda). 파일은 반투명 둥근 카드 **타일**(선 아이콘 + SUITE 라벨)로 인물마다 정해진 자리에 놓입니다. 에바 아이콘은 원문대로 4개.
- **Props**:
  - `person`, `items` (`FileItem[]` — 파일 타일 목록, `locked`, `badge`, `unread`, `dimmed` 포함), `selectedId?`
  - `onOpen(item)`, `onSeen(item)` (알렉스 소모량 패널을 보거나 눌렀을 때)
  - `vea?` (`boolean`), `veaSpeaking?` (`boolean`), `attentionId?` (`fx attention` 대상), `children` (오버레이 요소들)
- **주요 동작 및 연출**:
  - 로그인하면 그 기기의 모든 파일을 타일로 배치하고(폴더 창 없음) 클릭 시 `onOpen`을 호출합니다. 필수 열람(`required`)인데 안 읽은 파일은 `"확인 필요"` 표시, `disabledUntil` 조건이 안 찬 파일은 흐리게 표시하고 눌러도 안내 문구만 띄웁니다. 잠긴 타일도 클릭이 가능하며, 클릭 시 `GameApp`이 상황에 맞는 안내문이나 암호창을 띄웁니다.
  - **알렉스**의 `'현재 소모량'`은 파일 타일이 아니라 우상단 **소모량 패널**(`UsagePanel` — 산소·식량·물 3행 × 1인 아이콘 + 기준 눈금)입니다. 패널을 누르거나 3초 동안 보이면 읽음(`onSeen`).
  - 2부에서 새로 추가되거나 갱신된 항목에는 애니메이션 `NEW` 배지를 표시합니다.
  - `attentionId`의 타일(또는 패널)에 맥동하는 하이라이트를 그립니다(2부 방치 하이라이트). 그 대상을 열면 풀립니다.
  - `veaSpeaking === true`인 동안에는 좌상단 `VeaBadge`의 곡선 파장이 출렁입니다.

### 3.6 `MainDatabaseScreen` (메인 컴퓨터 홈 — 메인 데이터베이스)

- **사용 위치**: `main` 컴퓨터, 1부 `db-ready`에서 링 중앙을 눌러 들어간 뒤와 2부 `p2`·`p2-security-ready`·`p2-security` 내내(로그인 없음)
- **테마** (main computer.pdf p7): 남색 바탕 + 말풍선 모양 패널 안에 `planet·escape` 항목들(실행 파일 그림, 잠긴 항목은 자물쇠). 2부에는 좌상단 비아 상징.
- **Props**: `items` (홈화면과 같은 `FileItem` 목록), `selectedId?`, `onOpen(item)`, `vea?`, `veaSpeaking?`, `attentionId?`, `children`
- **항목** (§2.5 `main`): 『행성·탈출』 프로젝트(1부 `db-ready`에서만 실행 → `main:run-project`), 보안 파일 ‘진짜진짜 기밀정보’(2부 `p2`에선 "아직 아니야.", `p2-security-ready`에선 4610 암호창 — 자료 B 그림·숫자 4자리, 정답 `main:security-ok`, 오답 `main:wrong`, 풀지 않고 닫으면 `main:input-closed`). 고백 중(`p2-security`)의 이름 치환 몽타주(§7.6)도 이 화면 위에 뜹니다.

---

## 4. 메인 컴퓨터 전용 화면

### 4.1 `NameEntryScreen` (이름 입력 화면)

- **사용 위치**: 프롤로그(`main.name`) 및 전환부 실행자 신원 확인(`main.project-id`)
- **Props**: `mode` (`'prologue' | 'project-id'`), `onSubmit(name)`, `error?` (`string`), `busy` (`boolean`), `debug?`
- **주요 동작** (main computer.pdf p3): 남색 바탕, 위쪽 회색 로고, `"사용자 이름 입력"`, 넓은 둥근 입력칸(자리 표시 `(TYPE)`), 엔터 또는 칸 끝 화살표로 제출.
  - `prologue` 모드: 안내 음성 `"안녕하세요? 이름을 입력해 주세요."`(1-01)는 서버 대사가 맡습니다. 부팅 뒤 서버는 잠깐 쉬었다(`ev.main.wake`의 `WAIT` 3초) 이 대사를 읽고, 그동안 화면에는 **로고만** 보입니다(`prompt={false}`). 대사의 잠금이 풀리면(`ui.lock false`) 또는 `fx name-ready`를 받으면 `"사용자 이름 입력"`과 입력칸이 페이드인합니다. 잠금을 한 번도 받지 못하면 `FX_MS.namePromptFallback`(9초), 늦어도 `namePromptMax`(20초) 뒤, `ui.reset`이면 바로 보입니다.
  - `project-id` 모드: 상단에 `"『탈출』 프로젝트 실행을 위해 신원을 확인합니다."`(8-01) 한 줄을 추가로 표시합니다.
  - 디버그 모드: **정답 처리: 릴리**(prologue) / **정답 처리: 에바**(project-id) 버튼.
- **`GameApp`의 판정 및 분기**:
  - 입력값을 `nameToPerson(name)`으로 판별합니다(릴리, 알렉스(알렉산더), 오펠리아, 노아, 에바 및 영문 표기 허용).
  - **프롤로그**: 다섯 인물 중 하나면 `main:name:<p>` 트리거를 전송합니다.
  - **전환부**: `'eva'`이면 `main:name2-ok` 트리거를 전송하고, 다른 네 인물이면 `IdentityCheckScreen`(§4.3)으로 전환하며 `main:project-intro:<p>`를 보냅니다(서버가 인사 + 그 인물의 질문 음성).
  - **미등록 이름**: 다섯 인물에 해당하지 않으면 입력창을 빨갛게 흔들고 `error="등록되지 않은 이름입니다."`를 표시하며 `main:name-unknown`을 보냅니다(서버가 `sfx.wrong` + 1-21 음성).

### 4.2 `VerifyScreen` (프롤로그 본인 확인)

- **사용 위치**: 프롤로그 `main.verify{person}`
- **테마**: 기본 시스템 테마. 단, `person === 'eva'`일 때만 다섯 글자 입력칸이 각각 **알렉스(빨강) · 릴리(보라) · 오펠리아(노랑) · 노아(초록) · 에바(파랑)** 순서의 색상을 띱니다.
- **Props**:
  - `person`, `question` (인물별 질문 문구)
  - `boxes` (`number | 'alone'` — 정답 글자 수: 릴리 5, 알렉스 3, 오펠리아 3, 노아 4, 에바는 `'alone'` 5칸)
  - `seconds` (제한 시간 10초), `onFail()`
- **주요 동작 및 연출** (main computer.pdf p4):
  - `"본인 확인 질문"`과 인물별 질문(머리 `"질문: "`은 떼고), 넓은 둥근 입력칸(에바는 다섯 색 칸), 그 아래 `"제한 시간 | 10"` 카운트다운을 표시합니다. 정답 글자 수는 화면에 쓰지 않습니다.
  - 플레이어가 엔터를 눌러 제출하거나 10초가 지나 0초가 되면 즉시 입력을 잠그고 `onFail()`을 호출합니다(`main:verify-failed:<person>` 전송). 프롤로그에서는 무엇을 입력하든 무조건 오답 처리됩니다.
  - 제출 직후 입력칸이 붉은 테두리로 흔들리며 화면에는 **X 표시**만 띄웁니다(`"틀렸습니다"`라는 문구는 서버 대사/자막이 담당). 대사가 지나가면 경고(`AccessDeniedAlert` — `ACCESS DENIED / 본인 확인에 실패했습니다. / 보안 절차에 따라 안전 모드를 가동합니다.`)가 뜹니다: 화면이 어둡게 가라앉고 가장자리 붉은 비네트가 천천히 숨쉬며, 가로 주사선·붉은 띠가 흐르고 테두리 경고판이 처음 한 번 흔들립니다(깜박임·동심원 무늬 없음). 서버 대사가 끝나 링 화면(`home safemode`)이 오면 **`SafeModeTransition`**: 경고판이 CRT처럼 접혀 사라지고 → 암전 → `"SAFE MODE"`가 한 글자씩 찍힌 뒤 → 검은 화면이 가운데에서 위아래로 갈라지며 흰 링 화면이 드러나고 원과 사슬이 차례로 감깁니다(`FX_MS.safeModeTransition` 3초).
  - 디버그 모드: **넘기기** 버튼(10초를 기다리지 않고 바로 실패 처리).

### 4.3 `IdentityCheckScreen` (전환부 — 다른 인물 이름 입력 시 연출)

- **사용 위치**: 전환부(`main.project-id`)에서 에바가 아닌 다른 네 명의 이름을 입력했을 때 (화면 분기는 클라이언트 로컬, 음성은 서버)
- **Props**: `person`, `branch` (`'auto-wrong' | 'no-input'`), `paused` (서버 대사 중), `onBack()`, `onAutoWrong()`, `debug?`
- **주요 동작 및 연출**:
  - 이름을 넣는 순간 `GameApp`이 `main:project-intro:<person>`을 보내고, 서버가 `"○○ 님, 반갑습니다. 본인 확인 질문이 있겠습니다."`(8-12~15)와 그 인물의 질문 음성(1-03·1-11·1-14·1-17과 같은 녹음)을 읽습니다. 화면은 `"본인 확인 질문"`과 질문, 빈 입력칸을 표시합니다(정답은 알려주지 않음).
  - **`auto-wrong` 분기 (알렉스, 노아)**: 질문 음성이 끝난 뒤(대사 잠금이 풀린 뒤) 플레이어의 키 입력 없이 칸마다 `'X'`가 자동으로 채워져 제출됩니다. 그 순간 `onAutoWrong` → `main:project-wrong:<person>`(서버가 "틀렸습니다." — 15-05와 같은 녹음). 입력칸이 빨갛게 흔들리고 잠시 뒤 `onBack()`으로 이름 입력 화면에 돌아갑니다.
  - **`no-input` 분기 (오펠리아, 릴리)**: 키보드를 눌러도 아무 글자도 입력되지 않습니다. 화면이 서서히 흐려지며 빈 입력칸의 커서만 깜박이다가, 5초 뒤 화면이 다시 선명해지면서 `onBack()`을 호출합니다(BGM은 변화 없음).
  - 디버그 모드: **넘기기** 버튼(바로 이름 입력으로).

### 4.4 `AloneScreen` (ALONE 입력 및 클라이맥스 LOVE 변환)

- **사용 위치**: 전환부 `main.alone{mode: 'alone'}` 및 클라이맥스 `main.alone{mode: 'love', stage}`
- **대사 치는 인물의 글자**(2026-11-14): LOVE 모드의 다섯 칸 중 지금 말하는 인물의 글자(A 알렉스·L 릴리·O 오펠리아·N 노아·E 에바)가 대사 동안 인물색으로 살짝 물들고 지직거리며 떨린다(밑줄은 제자리, 사라진 A는 제외). 화자는 `GameApp`이 Player 자막 줄 HTML의 `sp-<인물>`에서 읽어 `speaker`로 넘긴다(서버 변경 없음 — 비아·시스템 줄이면 없음).
- **테마**: 시스템 테마 + 다섯 색깔 입력칸(알렉스 빨강 · 릴리 보라 · 오펠리아 노랑 · 노아 초록 · 에바 파랑 순서)
- **Props**:
  - `mode` (`'alone' | 'love'`), `stage` (`'start' | 'v-available' | 'love-ready'`), `onLoveSubmit()`
  - `letters` (현재 칸에 들어 있는 글자들)
  - `loveStep` (`null | 'v-appear' | 'morph-out' | 'morph-back' | 'vanish-a' | 'n-gray' | 'v-ready'`)
  - `inputLocked` (`boolean`), `onSubmit(value)`, `onLoveComplete()`, `onFxDone()`, `debug?`
- **주요 동작 및 연출**:
  1. **전환부 (`mode: 'alone'`)**:
     - `"질문: 에바 님이 가장 좋아하는 단어는 무엇인가요?"`와 다섯 개의 빈칸을 제한 시간 없이 표시합니다. 칸 옆의 **입력** 버튼(메인 컴퓨터 제출 화살표 + "입력")은 엔터와 같습니다(2026-11-10).
     - 제출 시 `GameApp`이 값을 확인하여 `'ALONE'`이면 `main:alone-ok`를 전송하고, 아니면 `"틀렸습니다."`를 표시한 뒤 칸을 비우며 `main:alone-wrong-tr`을 보냅니다(서버가 "틀렸습니다." 음성).
     - 디버그 모드: **ALONE 정답 처리** 버튼.
  2. **클라이맥스 시작 (`mode: 'love'`, `stage: 'start'`)**:
     - 처음부터 다섯 칸에 **`ALONE`이 미리 채워져 있으며**, 플레이어는 엔터(제출)만 누를 수 있습니다.
     - 엔터를 누르면 `onSubmit('ALONE')`을 통해 `main:alone-wrong`을 1회 전송합니다. 직후 서버에서 오는 `fx: 'lock-input'`에 의해 입력이 차단되고 칸이 붉게 변하며 `"틀렸습니다"` 연출이 나옵니다.
  3. **클라이맥스 글자 변환 연출 (`loveStep`, 모든 단계는 awaited이며 완료 시 `onFxDone` 호출 — 서버가 대사 줄 사이에 이 순서로 보냅니다)**:
     - `'v-appear'`(15-10 뒤): 입력칸 바깥에 주황색 `V`가 나타납니다.
     - `'morph-out'`(15-16 뒤): 바깥의 글자가 `V` → `VEA` → `EVA`로 변형됩니다.
     - `'morph-back'`(15-19 뒤): `EVA` → `VEA` → `V`로 돌아갑니다.
     - `'vanish-a'`(15-24 뒤): 첫 글자 `A`가 소멸하여 `L O N E`만 남습니다.
     - `'n-gray'`(15-32 뒤): `L O N E` 중 `N`이 회색으로 바래고, `N` 자리의 밑줄이 주황색으로 바뀝니다(N은 사라지지 않습니다).
     - `'v-ready'`(대사 끝): 주황색 `V`를 드래그할 수 있는 상태가 됩니다.
     - 화면이 모르는 단계는 바로 `onFxDone`을 부르고, 응답이 없어도 6초 뒤 `GameApp`이 ack합니다(서버 시퀀스가 멈추지 않도록). 옛 `love-letters:morph`(한 번에 V→VEA→EVA→VEA→V)는 서버가 더 보내지 않습니다.
  4. **클라이맥스 조작 (`stage: 'v-available'`, durable state)**:
     - 플레이어가 주황색 `V`를 드래그하여 회색 `N` 자리에 드롭하면(터치 폴백: `V` 탭 후 `N` 탭) **`L O V E`**가 완성됩니다(다른 글자 위에 놓으면 원래 자리로 되돌아감).
     - 완성되는 순간 글자들이 밝게 빛나며 `onLoveComplete()`를 호출해 `main:love-complete`를 전송합니다. 서버가 비아의 대사를 재생한 뒤 stage를 `love-ready`로 바꿉니다.
  5. **LOVE 입력 (`stage: 'love-ready'`, durable state)**: LOVE가 켜진 채로 있고(새로고침해도 유지) 입력 버튼·엔터가 다시 살아납니다. 이 화면에서 V를 넣었으면(`placed`) `love-ready`가 오는 즉시 저절로 제출하고(2026-11-15), 아니면(새로고침·건너뛰기) 누르면 `onLoveSubmit()` → `main:love-submit`(한 번만)을 보내고, 서버 fx `love-letters:correct`가 오면 1.4초 멈춘 뒤 ack합니다(awaited — 2026-11-14부터 "정답입니다." 글자는 띄우지 않습니다). 이어서 서버가 시스템 음성(최종 제어 레버가 다시 활성화되었습니다)과 레버 화면(`main.lever`)으로 넘깁니다.
     - 디버그 모드: **LOVE 완성** 버튼(`v-available`에서만), **LOVE 입력(엔터)** 버튼(`love-ready`에서만 눌린다).

### 4.5 `LeverScreen` (레버 조작 및 대기 화면)

- **사용 위치**: `main.lever{armed, stage, attached, pos, choice}`
- **Props**:
  - `armed` (`boolean`), `stage` (`'transition' | 'disabled' | 'final'`)
  - `attached` (`boolean`, **서버 state `main.lever.attached`** — `true`/`'true'`만 연결), `position` (`'up' | 'mid' | 'down'`, 레버 위치 표시 — **서버 state `main.lever.pos`**, 없으면 `mid`), `heartbeat?` (`boolean`, 심장박동 화면 펄스 여부 — 클라이언트 타이머 구동)
  - `debug?`: `{ onDown, onUp, onMid, onAttach, onDetach }` (디버그 모드에서만 넘긴다)
  - `noahSpeaking?` (`boolean`): 노아 환청(`fx glitch {on:true, who:'noah'}`)이 이어지는 동안 — 엔딩 제목의 「탈출」이 「노아의 방주」로 머문다
- **제목**: 전환부·비활성은 「최종 제어 레버」(`FINAL CONTROL LEVER`). 엔딩(`'final'`)은 「행성·탈출」(`PLANET · ESCAPE`, 2026-11-16) — 「탈출」이 1.2초마다 짧게 「노아의 방주」(노아 초록)로 버벅이고(CSS만, 번짐 없음, 너비는 「탈출」이 잡고 「노아의 방주」는 겹쳐 오른쪽으로 넘친다), 노아가 말하는 동안은 「노아의 방주」로 고정된다.
- **주요 동작**:
  - 레버 위치 인디케이터(위 / 중립 / 아래)와 단계별 상태 문구를 표시합니다.
    - 제목 `"『행성·탈출』 레버"`, 위에 영문 `PLANET · ESCAPE LEVER`(2026-11-15 — 전에는 "최종 제어 레버"·`FINAL CONTROL LEVER`. 음성 대사는 lines.md 그대로 "최종 제어 레버").
    - `'transition'`: `"『탈출』 준비 완료 — 『행성·탈출』 레버를 아래로 내려 주십시오."`
    - `'disabled'`: `"『행성·탈출』 레버가 비활성화되었습니다."`
    - `'final'`: `'transition'`과 같은 안내를 흰색으로(2026-11-16). 제목·안내의 「탈출」(세 자리)이 「노아의 방주」(노아 초록)로 바뀌는 자리다(`.lever-ark`): 노아가 말하는 동안(`noahSpeaking` — fx `glitch` who `noah`)은 내내 「노아의 방주」, 그 밖에는 4.5~9초에 한 번꼴로(`ARK_GAP_MS`, 2026-11-16 1.5배 자주) 0.4~1.3초(`ARK_FLICKER_MS` 420·210·660, 2026-11-16 처음의 세 배) 지직였다 「탈출」로 돌아온다(`useArkFlicker`, 클라이언트 타이머). 「노아의 방주」가 비치는 동안 레버 화면 전체에 노아 초록 `GlitchOverlay`(`lever-ark-glitch`, 환청 지직거림과 같은 것). 위 영문 줄 `PLANET · ESCAPE LEVER`의 ESCAPE도 같은 순간에 초록 `NOAH'S ARK`(`ArkWord en`, `lever-ark-en`). 안내 줄은 평소 흰색이고, 「노아의 방주」가 비치는 동안·노아가 말하는 동안만 줄째로 `NOAH_TEXT`(『노아의 방주』 준비 완료 — 레버 내려, 당장., 초록 — `lever-state[data-noah]`). 노아 지직임 `ARK_EVA_EVERY`(3)번마다 그다음 한 번은 에바(`useArkFlickerKind` → 'eva'): 영문 `PLANET LEVER`, 제목 `『행성』 레버`, 안내 `EVA_TEXT`(다른 방법은 언제나 있어.), 모두 에바 파랑·흔들림, 파란 `GlitchOverlay`(`lever-eva-glitch`). 노아가 말하고 나면 다시 센다. 노아가 말하는 동안(`noahSpeaking`)은 「노아의 방주」·노아 말투가 머문 채 계속 떨리고(CSS `lever-ark-jitter`), 화면 지직거림은 GameApp의 환청 `GlitchLoop`(fx glitch who noah)가 맡는다 — LeverScreen이 따로 겹치지 않는다. 읽기 이름(aria-label)은 원래 문구 그대로.
  - 좌상단 작은 연결 표시: 점 + **연결됨**(초록) / **연결 끊김**(빨강). 긴 안내 문장(8-08·8-07)은 화면에 쓰지 않는다(음성만, 2026-11-15). 표시는 서버 state만 따르며 로컬 연결 상태는 없습니다. 재접속하면 state가 다시 와서 그대로 돌아옵니다.
  - 실물 레버(기기 `lever`, `lever/reader.mjs`)가 `lever:attached`·`lever:detached`·`lever:down`·`lever:up`·`lever:mid`를 보냅니다. 디버그 버튼 5개(**레버 연결 / 레버 연결 해제 / 레버 아래로 / 레버 위로 / 레버 중립** — 아래·위·중립은 `armed`일 때만)와 `window.pe.lever()`도 같은 트리거만 보내고, 연결·위치 표시는 서버 state가 바꿉니다(`docs/debug-and-recovery.md` §2).
- **연출 (FX 수신 시)**:
  - `fx: 'freeze'`: 화면이 일시 정지되고 프레임이 끊기는 연출.
  - `fx: 'orange-v'` (awaited): 주황 가로 띠들이 좌우로 어긋난 채(색 번짐) 들어와 V로 모인다 — V가 다 나타나면 ack, V는 은은한 빛으로 **남아** 이어지는 비아 소개 대사 내내 보인다(`fx: 'orange-v-clear'` 또는 2부 state로 바뀌면 사라진다).
  - `fx: 'memo-flash'` (`{text}`): 글리치 효과와 함께 파란색 메모 한 줄이 1~2초간 스쳐 지나감.
  - `fx: 'lever-ring'`: 글리치 효과와 함께 눈금 링이 끼워진 레버 전체 도면이 1~2초간 표시됨.
  - `fx: 'shutdown'` (awaited): 시스템 로그가 한 줄씩 꺼지며 화면이 완전히 암전된 뒤 `onDone` 호출.
  - `fx: 'heartbeat'{on}`: 레버 대기 6단계 뒤(심장 소리 BGM과 함께) 켜지고, 레버를 움직인 순간 꺼집니다. 탈출 엔딩에서는 17-30(“…이제 눈만 감으면 돼.”)이 시작될 때 다시 켜지고(심장 소리 `bgm.heartbeat-fade`와 함께) 끝에 꺼집니다.
  - `fx: 'heartbeat-slow'`: 화면의 심장박동 펄스 주기가 느려짐.

### 4.6 `SignalScreen` (행성 엔딩 — 구조 신호 송출)

- **사용 위치**: 행성 엔딩 `main.signal`
- **Props**: `burst?` (`boolean`), `step?` (`'intro' | 'transmit' | number`, 숫자 = 에바 메모 줄 번호 0~5)
- **주요 동작 및 연출**:
  - `step`이 있으면(서버 `fx: 'signal-step'`) 화면 단계를 서버가 정하고 내부 타이머는 멈춥니다. 없으면(새로고침·건너뛰기) 기존 타이머(`FX_MS.signalIntro`·`signalMemoLine`)로 스스로 진행합니다.
  - 화면에 `"공개 구조 신호 송출 중 / 좌표 전송 중 / 생체 반응 전송 중 / 여기는 알파. 여기는 알파…"` 로그가 한 번만 차례로 올라가고(반복하지 않음) 생체 심장 파형이 흐릅니다.
  - 서버에서 `fx: 'signal-burst'`를 받으면 파형과 신호가 강하게 한 번 증폭되는 연출을 보여줍니다.

---

### 4.7 `ResultScreen` (행성 엔딩 — 기록 화면)

- **사용 위치**: 행성 엔딩의 맨 끝 `main.result`(2026-11-17) — 크레딧(45초)과 끝 카드 문구(8초)가 지난 뒤 서버가 state를 바꿉니다. 기념 사진용으로 계속 떠 있습니다(새로고침·재접속에도 state가 다시 와서 그대로).
- **Props**: `clearMs?`·`hints?`(state 값 그대로 — 숫자, 글자로 온 숫자도 받는다)
- **화면**: `.mm-screen` 검은 바탕 가운데에 흰 `Logo`와 `『행성·탈출』`, 그 아래 `클리어 시간`(`formatClearTime` — `H:MM:SS`, 값이 없으면 `-:--:--`) | `힌트 사용`(`N회`, 값이 없으면 `-`). 투명도로만 서서히 나타납니다.
- **값의 뜻(서버)**: `clearMs` = `vars.startAt`(세션 시작, `ev.game.start`가 다시 적는다)부터 레버를 올린 순간까지의 실제 시간(ms). `hints` = 힌트를 펼친 문제 수(`vars.hintsUsed` — `phone:hint-used:<코드>`마다 `ev.phone.hint-used.<코드>`가 문제 번호를 더한다. 별칭 코드도 같은 문제, 스토리카드만 본 코드는 세지 않는다).
- **GameApp**: `main.result`가 오면 끝 카드(`endCard`)를 걷습니다.

## 5. 다이얼로그 컴포넌트 (`dialogs`)

### 5.1 `PasswordDialog` (통합 암호 입력창)

여러 방의 승인 코드와 2부 파일 암호를 처리하는 범용 입력 폼(`PasswordForm`)과 그 창(`PasswordDialog`)입니다. 1부 승인 코드는 창 없이 로그인 화면의 글자 칸으로 같은 폼을 씁니다(§3.3). (오펠리아 연구 보고서 내부의 암호칸은 인라인 `ReportInput`, 노아 2부는 큐브 프로그램, 에바 뇌파 코드는 `TransmitScreen`이 같은 폼을 품습니다.)

- **사용처별 테마 및 레이아웃 구성**:

| 사용 위치                         | 시점 |   `theme`   |       `layout`       |      정답 (`answer`)       | 화면 구성 및 특징                                                                               |
| :-------------------------------- | :--: | :---------: | :------------------: | :------------------------: | :---------------------------------------------------------------------------------------------- |
| **알렉스 승인 코드**              | 1부  |  `'alex'`   |  `'boxes'`(로그인 칸) |           `STAR`           | 로그인 화면의 글자 칸(4칸)                                                                       |
| **오펠리아 승인 코드**            | 1부  | `'ophelia'` |  `'boxes'`(로그인 칸) |          `REPORT`          | 로그인 화면의 글자 칸(6칸)                                                                       |
| **노아 승인 코드**                | 1부  |  `'noah'`   |    `'noah-dual'`     |    `PLANET` / `ESCAPE`     | 상단 6칸 + 가운뎃점 + 하단 6칸. **두 칸 모두 맞아야 정답 처리** (`noah:approved`, 분기 `-early`) |
| **에바 승인 코드**                | 1부  |   `'eva'`   |  `'boxes'`(로그인 칸) |           `JOIN`           | 로그인 화면의 글자 칸(4칸)                                                                       |
| **릴리 승인 코드**                | 1부  |  `'lily'`   |    `'lily-badge'`    |       `NONE` (4글자)       | 앞에 삼각형 표식이 붙은 글자 칸(사원증 네모 구멍). LILY 글자 칸을 누르면 글자 원판(`LetterWheelOverlay`) |
| **알렉스 통신 기록 잠금 줄**      | 2부  |  `'alex'`   |       `'text'`       |        `자포자기`          | 통신 기록의 말소 줄(`c1-19`)을 눌렀을 때 열림 (`part: 2`, 정답 `alex:comm2-opened`)            |
| **메인 보안 파일**                | 2부  |  `'lily'`   |  `'security-image'`  |    `4610` (숫자 4자리)     | 메인 데이터베이스 `p2-security-ready`. **자료 B 이미지**가 항상 함께 표시됨(정답 `main:security-ok`) |
| **에바 뇌파 코드**                | 2부  | `'system'`  |       `'text'`       | `REVIVE`(머리띠 뒤에 적힌 코드) | ‘뇌파 장치’ 버튼 뒤 `TransmitScreen` 코드 단계 (정답 `eva:device-ok`)                    |

- **Props** (`PasswordForm`):
  - `theme` (`Person | 'system'`), `part` (`1 | 2`)
  - `layout`: `'text' | 'boxes' | 'noah-dual' | 'lily-badge' | 'security-image'`
  - `prompt?`, `image?` (`{ src, alt }`), `maxLength?`, `numeric?`
  - `answer`, `alt?` (`{ answer }`), `alreadyOpened?` (`string[]` — 이미 푼 암호 목록)
  - `onResult('correct' | 'alt' | 'wrong')`, `debug?`, `successMs?`, `disabled?`
  - `PasswordDialog`는 여기에 `open`, `title`, `onClose()`를 더한 창입니다.
- **주요 동작 및 연출**:
  - 입력값 검증은 컴포넌트 내부(`matches` 함수 — 공백 제거·대소문자 무시)에서 수행합니다.
  - **정답 시**: 자물쇠가 열리는 연출(서버의 `sfx.unlock`과 함께 재생됨)을 보여준 뒤 `onResult('correct')`(보조 정답이면 `'alt'`)를 호출합니다. 이후 `GameApp`이 해당 잠금의 `unlockTrigger`를 서버로 전송합니다.
  - **오답 시**: 창 흔들림, 빨간 테두리, `"틀렸습니다"` 문구를 보이고 `onResult('wrong')`을 호출합니다. `GameApp`은 `<room>:wrong`을 보내 서버가 오답음(`sfx.wrong`)을 냅니다.
  - **이미 푼 암호 입력 시**: `"이미 해제됨"` 안내를 표시합니다.
  - 디버그 모드: **정답 처리** 버튼(풀린 뒤에는 숨김). 오답 처리 버튼은 없습니다.
  - 2부에 풀지 않은 채 창을 닫으면 `<room>:input-closed`(§2.4).

### 5.2 (삭제됨) `FolderDialog`

폴더 창은 없습니다. 파일은 모두 바탕화면(`HomeScreen`, §3.5)에 타일로 뜨며, 읽지 않음·비활성·NEW 표시도 타일이 맡습니다. 1부에서 `required` 문서를 모두 읽는 순간 바탕화면 위에 `ApprovalTransmitOverlay`(§7.2)가 뜹니다(릴리도 같은 방식 — 뒤로가기 조건 없음).

### 5.3 `SystemMessageDialog` (시스템 알림창)

- **사용 위치**: 서버가 보낸 `sys.message` 수신 시, 또는 클라이언트 로컬 안내(승인 순서 아님, 노아 추가 잠금 안내, 2부 차례 아님, "아직 아니야." 등) 발생 시
- **Props**:
  - `variant` (`'info' | 'error'`), `title`, `text`
  - `room?` (다음에 이동해야 할 방 표시용), `hideButtons` (`ui.lock` 중에 확인 버튼 숨김 여부), `onAck()`
- **연출**:
  - `room` 값이 주어지면 본문 아래에 `"다음 장소: ○○의 방"` 한 줄을 표시합니다(우주선 지도 `ShipMap`은 아직 없습니다).
  - 오답음은 다이얼로그가 내지 않습니다 — 소리가 필요한 오답은 서버 `sfx.wrong`(`<room>:wrong`·`main:name-unknown`)이 맡습니다.

### 5.4 `TransmitScreen` (에바 — 뇌파 전송 화면)

- **사용 위치**: 2부 에바 ‘뇌파 장치’ 파일(§6.6)의 **‘뇌파 장치 실행’** 버튼을 누른 뒤(`stage`가 `'p2-code'` 이후). 비공개 폴더는 없습니다.
- **테마**: 시스템 회색 테마
- **Props**:
  - `step` (`'code' | 'ready' | 'running' | 'done'`)
  - `brainwave` (`'start' | 'flatline' | 'end' | null`)
  - `lock?` (코드 잠금), `onCode(result)`, `onClose()`, `debug?`, `successMs?`
- **단계별 동작 및 연출**:
  1. `'code'` (`stage: 'p2-code'`): `"복구 절차를 진행하려면 기기 뒤의 코드를 입력하십시오."`(13-09) 문구와 함께 시스템 테마의 코드 입력칸을 표시합니다. 정답 입력 시 `onCode`를 호출해 `eva:device-ok`를 전송합니다(오답이면 `eva:wrong`, 풀지 않고 닫으면 `eva:input-closed`). 디버그 모드에서는 **정답 처리** 버튼.
  2. `'ready'` (`stage: 'p2-transmit'`): `"장치 연결을 확인했습니다."` → (비아 대사) → `"머리띠를 착용해 주십시오."`. **전송 버튼은 없습니다** — 착용 안내 대사 뒤 서버가 바로 전송 연출을 시작합니다(옛 `eva:transmit` 트리거 삭제).
  3. `'running'`: 서버에서 오는 `fx: 'brainwave'`의 `phase`에 따라 연출이 변화합니다(재생 중 조작은 서버 `ui.lock`으로 잠김). 화면이 닫혀 있어도 `start`·`flatline`이 오면 띄웁니다.
     - `start`: 뇌파 파형이 요동치고 진행 막대가 차오릅니다(서버가 같은 순간 `sfx.brainwave-rise` — 파일 없음, 자리 표시 — 를 재생).
     - `flatline` (awaited): 전자음이 끊기고(`stopSfx`) 파형이 갑자기 일직선이 되며 정적이 흐릅니다. 연출 후 ack.
     - `end`: 전송 시퀀스가 마무리되며 `'done'` 단계로 넘어갑니다.
  4. `'done'`: `"전송 완료"` 상태로 화면에 남으며, 서버 대사가 모두 끝난 뒤 창을 닫을 수 있습니다.

### 5.5 `FakeInput` (노아 — 추가 잠금 중 가짜 입력창)

- _(2026-11-10 현재 `GameApp`은 이 컴포넌트를 쓰지 않습니다. 추가 잠금 중 노아 태블릿은 메모 창이 닫히지 않은 채(`"추가 잠금"`) 남습니다. `FakeInput`은 보고서 입력칸(`ReportPasswordPanel fake`)을 재사용하는 갤러리용으로 남아 있습니다.)_
- **사용 위치**: 1부 노아 홈 화면 (`stage: 'extra-wait'`일 때)
- **Props**: `onKey()`
- **주요 동작**:
  - 오펠리아 연구 보고서 안에 있는 암호 입력칸(`ReportInput`)과 **완전히 동일한 외형**의 입력창을 노아 바탕화면에 띄워 둡니다.
  - 플레이어가 이곳에 글자를 입력하려고 키를 누르면 글자는 찍히지 않고 로컬 안내 메시지(`"여기서는 입력할 수 없습니다."`)만 띄웁니다(오펠리아 방의 실제 보고서에 가서 입력하도록 유도하는 장치).

---

## 6. 문서 뷰어 컴포넌트 (`viewers`)

### 6.1 `DocumentViewer` (공통 래퍼)

폴더에서 문서를 열었을 때 상단 제목, 메타 정보, 닫기 버튼 등의 외곽 틀을 제공하고, 문서의 `docType`에 따라 §6.2~§6.5의 실제 뷰어를 렌더링합니다.

- **Props**:
  - `doc` (`DocItem`), `account` (`Person`), `renamed` (`boolean`)
  - `highlight` (`{ doc, paragraph } | null`), `playing` (`boolean`), `playedLines`, `focused` (2부 조사 차례 여부)
  - `onClose()`, `onSectionUnlock(section, result)`, `onScrolledToEnd(sectionId)`
- **주요 동작 및 연출**:
  - **음성 문서 재생**: 현재 재생 중인 줄을 해당 계정 색상으로 강조하며 자동 스크롤합니다. 재생이 끝나면 `"재생 완료"`를 표시합니다. 음성 재생은 문서를 처음 열 때 한 번뿐이며(재생 중 `ui.lock`으로 조작 잠금), 다시 열면 1부든 2부든 재생 없이 글만 보입니다.
  - **비아 낭독 강조**: 2부에서 서버 큐(`read-highlight`)에 의해 `highlight`가 들어올 때는 해당 문단을 **주황색**으로 강조합니다(별도 칩·라벨은 없습니다).
  - **낭독 문서 한 줄씩(2026-11-16)**: 음성이 곧 문서 글인 낭독(PLAY — 통신 기록 c1·c2, 에바 메모 em, 노아 메모 nm, 노아의 숨겨진 기록 nh, 마지막 기록 lr / 노아 기록 n2 READ)은 서버가 음성 줄마다 `read-highlight {doc, paragraph, upto}`를 보낸다(같은 문단이어도). `upto`는 그 줄의 글(HTML 뺀 것).
    클라이언트(`game/voiceReveal`)는 같은 묶음(문단 id 머리, 꼬리 번호 순)에서 지금 문단 앞은 다, 지금 문단은 `upto`가 끝나는 자리까지, 뒤는 숨긴다(`.voice-rest`·`data-voice='hidden'` — `visibility:hidden`이라 쪽 나눔·스크롤이 그대로). `**굵게**` 표기는 나눈 양쪽에서 다시 감싼다. `upto`를 못 찾으면 그 문단은 다 보인다.
    `audio.viz` off(그 문서)·강조 해제(paragraph null)·`ui.reset`이면 전부 보인다 — 새로고침·건너뛰기·낭독이 끝난 뒤 다시 열면 늘 다 보인다. 비아가 자기 말로 짚는 READ(공동 연구 j·뇌파 장치 er·pm)에는 `upto`가 없어 강조만 한다.
  - **자동 스크롤 (`fx: 'doc-reveal'`)**: `{doc, section}` 신호를 받으면 지정된 구역(보고서는 그 구역이 있는 장)까지 넘긴 뒤 ack를 보냅니다. `{doc:'report', section:'input'}`은 구역이 아니라 **암호 입력칸이 있는 장**이고, `{doc:'comm', paragraph:'c1-19'}`는 그 줄까지 스크롤한 뒤 ack입니다. 대상이 3초 안에 그려지지 않으면 그냥 ack합니다.
  - **처음 열기 트리거**: 2부 첫 열기에 `openTrigger`(§2.4)가 나갑니다. 열린 창의 입력칸에 `fx attention {target:'input'}`이 오면 그 입력칸이 맥동합니다.

### 6.2 `CommLogViewer` — 알렉스 통신 기록 (`docType: 'comm-log'`, id: `comm`)

- **레이아웃 및 색상**: 메신저 채팅형 UI입니다. 발신(α)은 왼쪽, 수신(Ω)은 오른쪽에 배치합니다.
  - **제 17행성일 (1부)**: α는 알렉스(빨강), Ω 및 시스템 문구는 회색.
  - **제 26행성일 (2부)**: α는 에바(파랑), Ω 및 시스템 문구는 회색.
- **추가 Props**: `restoreLock?` (`Lock`, 2부 잠금 줄 정보), `restored` (`boolean`), `onRestoreUnlock(result)`, `restoreFx` (`boolean`), `onRestoreDone()`, `onMore()`
- **단계별 동작 및 연출**:
  - **1부 (`open`, `done`)**: 화면 19줄(`c1-1`~`c1-19`). 음성 24줄 + 정적 2줄이 줄 묶음 표(`docs/server-contract-changes.md` §5)대로 한 줄씩 강조되며 타자 효과 및 자동 스크롤로 출력됩니다. `c1-6`은 Ω의 `(정적)`, 마지막 `c1-19`는 회색 시스템 줄 `"[이후 응답 말소됨]"`입니다.
  - **2부 잠금 (`p2-locked`)**: 입장 대사(10-01~05) 뒤 서버가 `fx attention {target:'comm'}`으로 통신 기록 타일을 짚을 뿐, **비아가 열지 않습니다** — 플레이어가 직접 열면 `alex:comm-opened`(처음 한 번)가 나가고, 서버 `fx doc-reveal {doc:'comm', paragraph:'c1-19'}`로 말소 줄까지 스크롤한 뒤 대사(10-06~09) → 10초 방치 시 입력칸 하이라이트 + 10-10. 마지막 `c1-19` 줄이 클릭 가능한 **잠금 줄**(자물쇠 + 입력 유도)로 바뀌고, 클릭 시 알렉스 2부 테마의 `PasswordDialog`(정답: `자포자기`)가 열립니다. 정답이면 `alex:comm2-opened`, 오답이면 `alex:wrong`, 풀지 않고 창을 닫으면 `alex:input-closed`(비아가 다시 연다).
  - **2부 복구 연출 (`fx: 'comm-restore'`, awaited)**: `c1-19` 줄이 깜박거리다가 `"[말소된 기록을 복구합니다]"`로 텍스트가 바뀌고(서버 음성 10-53), 화면 글리치와 함께 그 아래로 `"제 26행성일"` 제목이 나타납니다. 연출이 끝나면 ack합니다.
  - **2부 재생**: 이어서 서버가 음성을 재생하며 `c2-1`~`c2-18`을 `read-highlight`로 한 줄씩 켭니다(각 줄은 하이라이트 신호가 올 때 화면에 순차적으로 나타남). Ω 줄은 `c2-3·5·6·8·10·12·14`.
  - `c2-1` 줄 끝의 **`[더보기]`**는 실제 버튼이며, 누르면 `"…(이하 손상)"`이라는 숨겨진 한 줄이 아래에 펼쳐집니다.
  - **2부 완료 (`p2-done`)**: 음성 재생 없이 전체 텍스트가 모두 열려 있는 상태로 표시됩니다.

### 6.3 `ReportViewer` — 오펠리아 제온 연구 보고서 (`docType: 'journal'`, id: `report`)

6개의 구역이 순서대로 배치되어 있는 복합 뷰어입니다. 실제 화면은 세로 스크롤이 아니라 **카키 바인더를 2면으로 펼친 책**(`ReportBookViewer`, tablet.pdf 11–14쪽)입니다: 표지 라벨, 날짜 제목 밑줄, 겨자·초록 숨은 글자, 48일 노아 글씨체, 자물쇠가 걸린 잠금 장, ← → 장 넘김. 장 크기는 화면 비례이고 페이지 나누기는 그려진 장을 재서 계산합니다(`reportPagination.ts`). 아래 "스크롤"은 그 구역이 있는 장으로 넘기는 것을 뜻합니다.

#### 문서 구역 구성 (위에서 아래 순서)

1. **표지**: 제목 `"제온 연구 보고서"`, 작성자 `"오펠리아 그린"`, 열람 등급 `"공개"`(비공개 구역이 열린 뒤에는 `"공개·비공개"`로 변경).
2. **공개 연구 기록 (`public`)**: 제12, 17, 25, 27, 30행성일 총 5개 항목(본문은 §9.2 참조).
   - **드래그 강조 (`revealOnSelect`)**: 본문 속 숨겨진 힌트 글자(**`끝` · `없` · `는` · `탐` · `구`**)는 평소에는 일반 본문과 글꼴·색상이 완전히 같아서 구별할 수 없습니다. 플레이어가 마우스나 터치로 **텍스트를 드래그(선택)했을 때만** 노란색 선택 배경 및 강조 글꼴로 드러납니다.
   - _구현 방식_: 강조 글자를 `<span class="hid hid-ophelia">`로 감싸고, 일반 `::selection`과 `.hid::selection`에 서로 다른 스타일을 지정하며, `selectionchange` 이벤트를 감지해 선택 영역 안에 들어온 `.hid` 요소에 클래스를 토글하여 글꼴까지 변경합니다.
3. **암호 입력칸 (`ReportInput`)**: 공개 구역 바로 아래에 위치한 오펠리아 테마의 인라인 자물쇠 입력칸입니다. **이 보고서 전체에서 유일한 입력칸**이며, 진행 단계에 따라 세 가지 암호를 모두 이곳에서 입력받습니다.
   - **Props**: `value`, `onSubmit(value)`, `locked` (2부 차례 아님 또는 `ui.lock`), `theme: 'ophelia'`, `linked?: 'noah'` (노아 추가 잠금 중일 때 `"연결된 잠금"` 띠 표시).
   - **입력값 판정 (`GameApp`)**:
     - `끝없는탐구` 입력 시 → `ophelia:private-opened`(또는 `-early`) 전송 후 아래 4번 비공개 구역 펼침.
     - `최적해` 입력 시 → 현재 stage에 맞는 `ophelia:hidden-*` 트리거 전송 후 아래 5번 노아 비공개 기록 구역 펼침.
     - `HEAL` 입력 시 → 2부 `p2-joint-locked` 단계에서만 정답으로 인정하여 `ophelia:joint-opened` 전송 후 6번 공동 연구 구역 펼침 (1부에서 입력하면 오답 처리).
     - 오답 시 입력칸 흔들림 + `"틀렸습니다"` 표시 + `ophelia:wrong`(서버 오답음). 이미 푼 암호를 다시 넣으면 `"이미 해제됨"` 표시.
     - 2부: 보고서를 처음 열면(`p2-joint-locked`) `ophelia:report-opened` → 서버 `fx doc-reveal {doc:'report', section:'input'}`으로 **암호 칸이 있는 장으로 저절로 넘긴** 뒤 대사(11-02·03) → 방치 시 입력칸 하이라이트. 풀지 않고 닫으면 `ophelia:input-closed`.
     - 디버그 모드: 지금 stage에서 통하는 정답마다 버튼.
4. **비공개 연구 기록 (`private`, 초기 잠금)**:
   - 잠겨 있을 때는 `"잠긴 구역"` 자리표(자물쇠와 제목)만 보입니다.
   - 해제되면 아래로 펼쳐지며 자동 스크롤되고, 제31, 42, 48행성일 기록이 나타납니다.
   - 제31, 42행성일의 **`최` · `적`** 글자는 공개 구역과 동일한 드래그 규칙(`revealOnSelect`)에 의해 드래그 시 **초록색(노아 테마)**으로 드러납니다.
   - 제48행성일 기록은 작성자 표시가 없으며, 다른 글꼴과 기울임꼴, 다른 말투로 적혀 있습니다(단, 기본 글자색은 유지하며 **`해`** 글자가 강조됨).
5. **노아 하손 비공개 기록 (`noah-hidden`, 초기 잠금)**:
   - `최적해`로 해제되면 초록색 글리치 연출이 한 번 일어난 뒤 펼쳐집니다.
   - 본문 전체가 노아의 초록색 및 제48행성일과 동일한 글꼴(`--font-hand-noah`)로 표시되며, 마지막 줄 `"내가 먼저 선수를 쳐야겠다."`는 굵게 표시됩니다. 9문단(`nh-1`~`nh-9`).
   - **음성 구역**: 이 구역을 처음 펼칠 때 `ophelia:play-hidden`을 한 번 보내면 서버가 `doc-reveal {doc:'report', section:'noah-hidden'}` 뒤 노아의 목소리로 읽으며(5-01~19) `read-highlight`로 `nh-n`을 켭니다. 끝나면 `audio.viz {playing:false, doc:'report', section:'noah-hidden'}` → 이 구역만 읽음이 되고, 1부 `hidden` stage에서는 그것으로 `ophelia:hidden-done`이 나갑니다(이어서 5-20 "추가 잠금이 해제되었습니다…").
   - 서버에서 `autoOpen{section: 'noah-hidden'}`이 내려온 경우 문서를 열자마자 이 구역이 있는 장으로 넘깁니다.
6. **제온 공동 연구 기록 (`joint`, 초기 잠금)**:
   - 1부부터 문서 맨 아래에 `"잠긴 구역"` 자리표로 노출되어 있습니다.
   - 2부에서 `HEAL`로 해제되면 펼쳐지며, 서버의 `fx: 'doc-reveal'{doc: 'report', section: 'joint'}`에 맞춰 이 구역으로 스크롤한 뒤 ack를 보냅니다.
   - 제33, 34, 41, 45행성일 기록과 마지막 `"## 복구 실험 — [옮겨짐]"`(파란색 `'옮겨짐'` 칩, 문단 ID `j-moved`)이 표시됩니다.
   - 이후 서버 큐에 따라 `j33-2` → `j41-2` → `j45-2` → `j-moved` → `null` 순서로 비아의 주황색 낭독 강조가 진행됩니다(11-08~13, 장을 넘기는 문서라 강조는 장 배치 뒤 ack).

- **읽음 판정 규칙**: `public`, `private` 구역은 해당 구역의 끝까지 넘겨 본 뒤 뷰어를 닫았을 때 읽은 것으로 판정합니다(1부 필수: `['public', 'private']`). `noah-hidden`은 음성이 끝날 때 읽음입니다(숨겨진 기록 단계 필수).

### 6.4 `LetterViewer` — 메모 및 편지류 (`docType: 'letter'`)

- **사용 대상 문서**:
  - 문서 창은 tablet.pdf의 형식(밝은 회색 패널, X 닫기 — 왼쪽 세로선은 스크롤바처럼 보여 2026-11-16에 뺐다, 저자색 손글씨, 서명)을 따르고 본문은 `RichText` 마크업으로 그립니다. 노아 메모·노아의 기록은 `NoahMemoDialog`·`NoahRecordDialog`가 노아 글씨체로 따로 그립니다.
  - **노아의 메모**: 초록색, 노아 글씨체(48일과 같음), `'다른 곳'`만 노란색·강조 글꼴 (음성 1줄, `nm-1`; 분기 메모는 `nm-1`~`nm-3`).
  - **에바의 메모**: 총 9문단(`em-1`~`em-9`) 음성 재생 및 강조. 2부에 다시 열면 재생하지 않습니다.
  - **『탈출』 프로젝트 설계**: 본문 + 레버 그림(`LeverRig`, 디자이너 레버 도면). 뇌파 전송 뒤(`p2-done`, 아이콘이 3D 지구)에는 로고 모양 링이 기둥 키에 끼워진 모습으로 바뀌고, 본문 끝에 한 줄 띄고 파란 "그리고..."가 붙는다. 2부 `p2`에서 다시 열면 `eva:design-opened`.
  - **흥미로운 생각 (에바의 메모 2, `memo2`)**: 본문 + `'흥미로운'` 글자 아래에 빨강·보라·노랑·초록·파랑 5색 밑줄 + 그림.
  - **노아의 기록 (2부)**: 초록색 본문, 비아 낭독 강조(서버 줄 묶음 `n2-1`=12-13~16, `n2-2`=12-17, `n2-3`=12-18~20, `n2-4`=12-21·22, `n2-5`=12-23, 12-24부터 해제) 및 일부 문장 굵게(§9.4).
  - **오래된 기억 (릴리)**: 본문 및 보라색 `"— 릴리"` 서명.
  - **마지막 기록 (릴리 컴퓨터)**: 본문 내 오펠리아·릴리·노아 이름이 각 인물의 고유 색상으로 칠해져 있으며, 서명은 `"— 에바"`. **음성 문서**: 1부 `open`에서 처음 열 때 `lily:play-last-record` → 에바의 목소리(7-03~24, 7-18만 노아)로 읽으며 `lr-1`~`lr-5`를 강조, 끝나면 읽음. 서명 줄은 강조하지 않습니다.
  - (에바 비공개 메모·복구 실험 결과는 별도 문서가 아니라 ‘뇌파 장치’ 파일 안에 있습니다 — §6.6.)
- **Props**: `doc`, `playing`, `highlight`, `renamed`, `image?`
- **주요 동작**: 문단을 렌더링하며, 음성 문서일 경우 현재 재생 줄 강조·자동 스크롤·타자 효과를 적용하고 완료 시 `"재생 완료"`를 띄웁니다. `renamed === true`이면 §2.6의 이름 치환 규칙을 적용합니다.

### 6.5 `UsageViewer` — 현재 소모량 (`docType: 'usage'`)

- **사용 위치**: 알렉스 바탕화면의 `'현재 소모량'` — 파일 창이 아니라 우상단 **카드형 패널**(`UsagePanel`)입니다.
- **주요 동작**: 별도의 설명 문구 없이 **산소 · 식량 · 물** 세 줄의 항목과 각각 **사람 아이콘 1개(1인분)** + 기준 눈금을 보여줍니다. 패널을 누르거나 3초 동안 화면에 보이면 읽음 처리됩니다(1부 필수 `usage`). 서버가 이 문서를 열게 하면 같은 패널을 창으로 보여 줍니다.

### 6.6 `BrainDeviceFile` — 에바 ‘뇌파 장치’ 파일 (id: `transmit`, 2부)

- **형식**: 오펠리아 보고서와 같은 바인더 2면(에바 파랑). **왼쪽 장** = 복구 실험 결과(머리말 + 제46행성일, 문단 `er-1`~`er-3`) 아래 에바의 비공개 메모 "나는 누구지?"(파랑, `pm-1`~`pm-3`), **오른쪽 장** = **‘뇌파 장치 실행’** 버튼 하나. 왼쪽 글이 한 장을 넘으면 왼쪽 장만 넘깁니다.
- **Props**: `buttonDisabled`, `buttonAttention`, `highlightId`, `onReadingReady`, `renamed`, `onButton()`, `onClose()`, `closeDisabled`, `debug`
- **진행** (§2.5 `eva`, 서버 §11):
  - `p2`: 바탕화면에 보이지만 열 수 없습니다. 설계를 다시 열면(`eva:design-opened`, 13-02·03) `p2-device`.
  - `p2-device`: 처음 열면 `eva:device-opened` → 서버 `doc-reveal {doc:'transmit'}` 뒤 비아가 짚으며 읽습니다(13-05 뒤 `er-1` → 1.5초 → `er-2`, 13-07·08 `pm-3` "혹시 우리가 정말 한 사람인 걸까?", 끝나면 해제). `read-highlight {doc:'transmit'}`는 장 배치 뒤 ack(awaited). 끝나면 `p2-button`.
  - `p2-button`: 버튼이 켜집니다(방치 시 `fx attention {target:'button'}` → `buttonAttention`). 누르면 `eva:device-button` → `p2-code`, 코드 입력 화면(`TransmitScreen`, §5.4)과 13-09·10.
  - `p2-code` 이후 창을 풀지 않고 닫으면 `eva:input-closed` → 비아 한마디 뒤 `vea-open {doc:'transmit'}`로 코드 입력창과 함께 다시 엽니다.
- **디버그 모드**: **강제 실행** 버튼(버튼이 꺼져 있어도 실행).

---

## 7. 연출 오버레이 (`FxLayer`)

서버로부터 `fx{name, params}` 메시지를 수신했을 때 화면 위에 띄우는 연출 컴포넌트들입니다. 서버가 완료를 대기하는(awaited) 연출은 재생이 끝날 때 반드시 `onDone` 콜백을 호출하여 ack를 보내야 합니다.

### 7.1 `VeaBadge` · `VeaCursor`

- 하단 비아 안내 띠(`VeaTicker`, `[VEA] …`)는 2026-11-15에 컴포넌트째 없앴습니다. `home.quest` 문구는 어느 화면에도 띄우지 않습니다(안내는 힌트폰이 맡는다).
- **`VeaBadge`**: 2부의 홈 화면, 로그인 화면, 메인 데이터베이스, 안전 모드 링 **좌상단**에 상시 표시되는 비아 상징입니다(시리처럼). 주황 테두리 원(안은 거의 비어 있음) 안에 주황 V(ALONE→LOVE 장면의 V와 같은 글씨)가 있고, 원 바깥을 곡선 파장 세 겹이 감쌉니다 — 가운데일수록 진한 주황, 바깥으로 갈수록 옅어집니다. 2부 및 엔딩 구간에서 비아가 대사 중일 때(`ui.lock` 활성 중) 파장이 말소리처럼 세기를 바꾸며 출렁이고, 쉴 때는 원에 붙어 잔잔합니다(실제 음량이 아니라 연출 — 음성 파일 크기 곡선 연동은 추후). 로그인 화면에서는 맨 위 띠를 피해 USER 틀 좌상단에 놓입니다. 릴리의 방 태블릿(`lily`)은 보안 파일이 열린 뒤(`stage: 'p2-done'` — 고백 영상·이름 치환·ALONE/LOVE·레버·엔딩)에는 띄우지 않습니다(메인 연출만 보이게, 메인의 비아는 그대로).
- **`VeaCursor` (`VeaFileCursor`, `fx: 'vea-open'{doc}`, awaited)**: 2부에서 비아가 파일을 직접 엽니다. 대상 문서가 그려진 것을 확인한 뒤 ack를 보냅니다(5초 안전 시간). 노아의 기록(`record2`)은 주황 V 커서가 타일로 이동해 누르는 연출을 거칩니다. 창 닫힘 뒤 다시 열기(§2.4)에서는 **잠금·입력칸이 있는 문서도 엽니다**: 알렉스 `comm`(잠금 줄 창), 오펠리아 `report`(이어서 `doc-reveal section input`), 노아 `cube`, 에바 `transmit`(코드 입력창), 메인 `security`(암호 입력창). 알렉스 통신 기록은 더 이상 입장 대사 도중 비아가 열지 않습니다.
- **`attention` (`fx: 'attention'{target}`, 기다리지 않음)**: 서버가 2부 방치 하이라이트로 지금 눌러야 할 곳을 짚습니다. `target`은 바탕화면 문서 id(`comm`·`report`·`cube`·`design`·`transmit`·`security`), 열린 창의 입력칸 `'input'`, ‘뇌파 장치’ 버튼 `'button'`, 해제는 `null`. 대상을 열거나(입력칸·버튼은 쓰거나 누르면) 클라이언트가 스스로 해제합니다. 서버 대기 시간과 대상은 `server-contract-changes.md` §3.3(기본 20초, 알렉스 입력칸 10초, 알렉스 통신 기록은 즉시).
- **`VeaTurnNotice`**: 2부 차례가 아닌 방의 로그인 화면을 터치하면 주황 V 로고가 잠깐 뜹니다. 대사(공통-1~3)는 `<room>:not-turn`을 받은 서버가 그 방 스피커·자막으로 냅니다. 횟수는 방마다 따로 세고, 3번째 "너랑 말 안 해."는 그 뒤로도 누를 때마다 반복합니다.

### 7.2 `ApprovalTransmitOverlay` (승인 코드 전송 연출)

- **사용 위치**: 1부 각 방(알렉스, 오펠리아, 노아, 에바, 릴리)에서 폴더 내 필수 문서(`required`)를 모두 읽은 직후
- **Props**: `person`, `onDone()`
- **동작 및 연출**: 바탕화면 위에 오버레이로 `"승인 코드 전송 중..."` → `"전송 완료"` 연출을 약 2초간 보여준 뒤 `onDone()`을 호출합니다. 이에 따라 `GameApp`이 `<room>:p1-done` 트리거를 전송하면, 메인 컴퓨터의 안전 모드 링에서 `fx: 'approval-received'` 연출이 이어집니다.

### 7.3 `GlitchOverlay` (글리치 및 플래시 연출)

- **`fx: 'glitch'`**: 2부에서 환청 대사가 나오기 직전에 서버 `lineCue`로 호출되는 짧은 화면 지지직거림 연출입니다. 가로 띠·색 번짐·잔 노이즈(SVG)·주사선만 쓴다 — 실제 모니터에서 어색했던 방사형·동심원 무늬(`repeating-radial-gradient`)는 2026-11-10에 모두 걷었다(경고·비아 등장·몽타주·방치 하이라이트·안 읽은 점·NOW 배지 포함).
- **`fx: 'freeze'` (awaited)**: 화면이 순간적으로 멈추고 프레임이 끊기는 연출 후 ack를 보냅니다.
- **`fx: 'orange-v'` (awaited)**: 화면이 어두워지며 주황 가로 띠들이 V로 모인 뒤(`VeaMark`) ack를 보냅니다. V는 남아 있다가(`FxLayer`의 `veaHold`) **`fx: 'orange-v-clear'`**(서버가 비아 소개 대사 뒤에 보낸다)나 화면 state가 바뀌면 사라집니다. `VeaTurnNotice`도 같은 V 등장을 짧게 씁니다.
- **`fx: 'memo-flash'{text}` / `fx: 'lever-ring'`**: 클라이맥스 레버 대기 화면에서 글리치 효과와 함께 파란색 메모 한 줄 또는 링이 끼워진 지금 레버 그림(`LeverRig ring`, 번짐 없음)을 1~2초간 플래시처럼 띄웁니다. `hold: true`면 `HeldFlash`로 `{off: true}`가 올 때까지 남깁니다(레버 대기 2·5단계 — 그 단계 대사 동안, 2026-11-16). `fx: 'lever-cue'{on}`: 레버 대기 단계 연출의 시작·끝 — 그동안 `LeverScreen quiet`(지직임 쉼). `fx: 'lever-escape'{step: 'start' | 'ark'}`: 탈출 엔딩(레버 내림) — start는 `LeverScreen escape='start'`(에바 차례 없음), 17-07 뒤 ark는 「노아의 방주」·`ESCAPE_ARK_TEXT`(「『노아의 방주』 프로젝트를 실행합니다.」) 고정(2026-11-16).

### 7.4 `ChainBreak` (안전 모드 링 사슬 해제)

- **`fx: 'chain-break'` (awaited)**: `SafeModeRingScreen`(§3.4) 내부에서 남은 사슬들이 전부 끊어지고 중앙 아이콘이 밝게 빛나는 연출입니다.

### 7.5 `LoveLetters` (클라이맥스 글자 변환)

- **`fx: 'love-letters:*'` (awaited) 및 `fx: 'lock-input'`**: `AloneScreen`(§4.4) 내부에서 `ALONE`이 `LOVE`로 바뀌어 가는 6단계 연출(`v-appear` → `morph-out` → `morph-back` → `vanish-a` → `n-gray` → `v-ready`)과 입력 잠금 연출을 처리합니다.

### 7.6 `RenameMontage` (메인 컴퓨터 — 이름 치환 몽타주)

- 2026-11-10부터 릴리의 고백과 이름 치환은 **메인 컴퓨터**에서 일어납니다(보안 파일이 메인 데이터베이스에 있다). 서버는 고백 14-12 "이제 더 숨길 이유는 없네." 뒤에 아래 두 연출을 메인에 보냅니다. 영상은 쓰지 않습니다.
- **`fx: 'rename-last-record'` (awaited, 메인)**: `'마지막 기록'` 문서가 전체 화면 뷰어로 다시 열리고, 본문 속 인물 이름들(오펠리아, 릴리, 노아 등)이 글자 단위 글리치 효과를 일으키며 하나씩 **'에바'**로 바뀝니다(원래 인물의 글자색은 그대로 유지). 완료 후 ack를 보냅니다.
- **`fx: 'rename-all-records'` (awaited, 메인)**: 오래된 기억, 통신 기록, 보고서 비공개 기록, 노아의 기록, 에바의 메모 발췌본이 화면에 차례로 스쳐 지나가며 그 안의 모든 인물 이름이 전부 **'에바'**로 바뀌는 몽타주 연출을 보여준 뒤 ack를 보냅니다.
- 몽타주 바탕은 차분한 어둠에 아주 느리게 흐르는 잔 노이즈·주사선이다(깜박이는 글리치 없음 — 이름 글자의 글리치가 연출을 맡는다).
- **`fx: 'rename-applied'` (모든 기기 공통)**: 로컬 상태 `renamed = true`로 설정합니다. 이 시점 이후 모든 기기에서 문서를 열면 §2.6의 규칙에 따라 모든 이름이 '에바'로 치환되어 표시됩니다.

### 7.7 `ShutdownOverlay` · `HeartbeatPulse`

- **`fx: 'shutdown'` (awaited)**: 시스템 종료 로그가 한 줄씩 출력되며 화면 요소들이 차례로 꺼지고 완전히 암전된 뒤 ack를 보냅니다(배경 음악이 늘어지며 끊기는 효과는 음원 파일 자체에 포함되어 있음).
- **심장박동 펄스 (`HeartbeatPulse`)**: 서버 `fx: 'heartbeat'{on: true}`(레버 대기 6단계 뒤, 탈출 엔딩 17-30 시작)로 켜지고 `{on: false}`(레버를 움직인 순간, 탈출 엔딩 끝)로 꺼집니다. 클라이언트 자체 타이머로 화면 가장자리에 심장박동 같은 펄스 효과를 줍니다(BGM과 엄밀하게 동기화하지는 않음). `fx: 'heartbeat-slow'`(17-30 뒤)를 받으면 펄스 주기가 점점 느려지다 15초(`FX_MS.heartbeatSlowTotal`) 뒤 멈춥니다 — 심장 소리 음원의 마지막 박동 무렵.

### 7.8 `BrainwaveFx`

- **`fx: 'brainwave'{phase}`**: `TransmitScreen`(§5.4) 내부에서 뇌파 파형 상승(`start`), 파형 정지(`flatline`, awaited), 종료(`end`) 연출을 담당합니다.

### 7.9 `ShipMap` (우주선 지도)

- **구현됨(2026-11-13)**: `components/ui/ShipMap.tsx`의 `ShipMap`(SVG, 힌트폰 `D.map`과 같은 모양 — 윗줄 알렉스·릴리·에바, 아랫줄 오펠리아·노아, `lit`에 든 방은 인물 색)과 `ShipMapScreen`(전체 화면, 다섯 방이 0.45초 간격으로 차례로 켜진다). 메인은 `fx ship-map{ on }`으로 안전 모드 안내 끝에 쓴다. `SystemMessageDialog`는 아직 `"다음 장소: ○○의 방"` 한 줄만 보입니다(§5.3).
- 아래 "사용 위치·Props·동작"은 예전 계획 메모입니다.
- **사용 위치(계획)**: `SystemMessageDialog`에 이동할 `room`이 지정되었을 때, 또는 안전 모드 링의 보조 UI
- **Props**: `highlight` (`Room | 'lily' | null`), `size`
- **동작**: 중앙의 릴리 방을 중심으로 네 명의 개인 방이 둘러싸고 있는 우주선 구조도를 그리고, `highlight`로 지정된 방을 깜박여 위치를 알려줍니다.

---

## 8. 디버그 모드 (`?debug=1` 또는 서버 플래그)

상세(버튼 전체 표, 서버 이벤트, `window.pe`)는 `docs/debug-and-recovery.md`.

- **켜는 법**: URL `?debug=1`(그 페이지만), 또는 운영자 수동 이벤트 **"디버그 모드 켜기"**(`debug.on`) → 서버 `vars.debug = true` → 모든 방 기기에 `debug.set {on:true, text:'디버그 모드 켜짐'}`. 끄기는 `debug.off`. 기기는 연결될 때 `client:sync`를 보내 현재 값을 다시 받으므로 새로고침해도 유지됩니다. `ui.reset`·건너뛰기는 디버그 모드를 바꾸지 않습니다. `window.pe.setDebug(on)`은 그 기기만 덮어씁니다.
- **클라이언트**: `site/src/debug.ts`의 `useDebug()`(`useSyncExternalStore`) — `debug = 로컬 덮어쓰기 ?? (서버 플래그 || ?debug=1)`. `debug.set`의 `text`가 있으면 토스트.
- **보이는 것**: 화면 오른쪽 위 빨간 `DEBUG` 배지, 개발용 토스트(`연출: <fx 이름>` 등), 모든 암호·코드 입력(로그인 승인 코드 칸, `PasswordDialog`, `ReportInput`, 큐브, 뇌파 코드, 이름 입력, 본인 확인, 실행자 확인, ALONE, LOVE)의 **정답 처리**(본인 확인·실행자 확인은 **넘기기**, ‘뇌파 장치’는 **강제 실행**) 버튼, `LeverScreen`의 **레버 연결 / 레버 연결 해제 / 레버 아래로 / 레버 위로 / 레버 중립** 버튼.
- **없는 것**: `오답 처리` 버튼(삭제), 상태 배지(`state`·`stage`·`focus` 표시 — 대신 `window.pe.snapshot()`).
- **쇼케이스**: `?room=` 없는 페이지는 `?debug=1`일 때만 쇼케이스를 엽니다.

---

## 9. 문서 본문 · 강조 · 색상 상세 명세 (시나리오 기준)

실제 구현 시 텍스트는 이 절의 명세를 기준으로 삼습니다.

- **인물 및 시스템 고유 색상 변수**:
  - 알렉스(`--c-alex`): **빨강**
  - 비아: **주황**
  - 오펠리아: **노랑**
  - 노아: **초록**
  - 에바: **파랑**
  - 릴리: **보라**
  - 시스템 및 정부(Ω): **회색**

### 9.1 알렉스 — 통신 기록 (`comm`) 및 소모량

- **제 17행성일 (`c1-1` ~ `c1-19`)**:
  - 본문은 `docs/lines.md` 2-02~2-25(`docs/final_scenario.md` "알렉스의 통신 기록")를 따릅니다. 음성 줄 → 화면 줄 대응은 `docs/server-contract-changes.md` §5.
  - 발신(α) 줄은 **알렉스 빨강**, 수신(Ω) 줄은 **회색**입니다.
  - `"(정적)"`(`c1-6`, Ω), `"(치지직)"` 지문은 기울임꼴 회색으로 표시합니다.
  - `c1-18`은 띄어쓰기 없이 이어지는 반복 호출 문구이며(2-25의 "메모: …" 연출 메모는 자막·화면에서 뺍니다), `c1-19`는 시스템 회색으로 `"[이후 응답 말소됨]"`을 표시합니다(2부에서는 클릭 가능한 잠금 줄로 변경).
- **제 26행성일 (`c2-1` ~ `c2-18`, 2부 복구 구역)**:
  - 본문은 lines.md 10-14~10-43을 따르며, 발신(α) 줄은 **에바 파랑**, Ω 줄(`c2-3·5·6·8·10·12·14`)은 회색입니다.
  - `c2-1` 끝에 있는 **`[더보기]`** 버튼을 누르면 숨겨진 한 줄이 펼쳐집니다.
- **현재 소모량 (`UsagePanel`)**:
  - 설명 문구 없이 아래 세 줄만 표시합니다.
    - `[산소 아이콘] 산소 — [사람 아이콘] 1인분`
    - `[식량 아이콘] 식량 — [사람 아이콘] 1인분`
    - `[물 아이콘] 물 — [사람 아이콘] 1인분`

### 9.2 오펠리아 — 제온 연구 보고서 (`report`)

- **공개 연구 기록 (`public`)** — _평소에는 일반 텍스트와 같고 드래그 선택 시에만 **노란색 + 강조 글꼴**로 드러남_:
  - **제12행성일**: `"…관찰이 "` **`끝`** `"날 때까지 출구를 찾지 못했다."` / `"일정 농도의 제온은 기억을 소실시키는 것으로 보인다."`
  - **제17행성일**: `"…길을 헤매는 모습은 "` **`없`** `"었다."` / `"적절한 농도의 제온은 … 관련 연구 결과를 알렉스에게 전달했다."`
  - **제25행성일**: `"…이제"` **`는`** `" 학습 속도뿐 아니라 지능의 뚜렷한 상승도 관찰된다."` / `"흥미롭군. …"`
  - **제27행성일**: `"…사육함 주변을 "` **`탐`** `"색했으나 찾지 못했다."` / `"음… 다른 애들에게는 비밀로 해야겠다."`
  - **제30행성일**: `"누군가 내 연"` **`구`** `" 기록을 열어봤다. …"` / `"앞으로의 기록은 비공개로 전환해야겠다. …"`
- **비공개 연구 기록 (`private`)** — _드래그 선택 시에만 **초록색 + 강조 글꼴**로 드러남_:
  - **제31행성일**: `"…"` **`최`** `"종적으로 측정 가능한 뇌 활동이 사라졌다. …"`
  - **제42행성일**: `"…직접"` **`적`** `"인 영향을 주고 있다."` / `"많은 양이라면 사람의 뇌도 멈출 수 있다는 뜻이다."`
  - **제48행성일** _(작성자 표시 없음, 다른 글꼴·기울임꼴 적용, 기본 글자색은 유지)_: `"연구 결과를 왜 이렇게 답답하게 써 놨어? 직접 "` **`해`** `" 보면 되는 걸 말야."` / `"제온 양을 조금씩 늘리니까 진짜로 반응이 점점 느려지더니 뇌가 멈추네."` / `"역시 너는 대단한 연구원이야. 결과는 내가 잘 쓰도록 할게."`
- **노아 하손 비공개 기록 (`noah-hidden`)**:
  - 전체가 **노아 초록색** 및 **제48행성일과 동일한 글꼴**로 작성됩니다.
  - 시나리오의 "노아 하손 비공개 기록" 전문을 수록하며, 마지막 문장 **`"내가 먼저 선수를 쳐야겠다."`**는 굵게(Bold) 처리합니다.
- **제온 공동 연구 기록 (`joint`, 2부)**:
  - **헤더**: `# 제온 공동 연구 기록` / `공동 연구 | 오펠리아 그린, 에바 펠로노르` / `열람 등급 | 비공개`
  - **제33행성일 — 이상 반응**: `j33-1` 문단 및 굵게 처리된 `j33-2` 문단(`"서로 다른 학습 이력을 가진 기억 패턴 두 개가 … '인격'이라 부르기로 했다."`)
  - **제34행성일 — 다음 실험**: `j34-1` 문단
  - **제41행성일 — 인격별 반응**: `j41-1` 문단 및 굵게 처리된 `j41-2` 문단(**`"제온은 자신이 투여받았다고 인지한 인격에만 작용한다."`**)
  - **제45행성일 — 복구 가능성**: `j45-1` 문단 및 굵게 처리된 `j45-2` 문단(**`"남아 있는 구조를 다시 깨울 수 있다면, 멈춘 반응도 되찾을 수 있지 않을까?"`**)
  - **하단 항목 (`j-moved`)**: `## 복구 실험 — [옮겨짐]` (`'옮겨짐'`은 파란색 칩으로 렌더링)

### 9.3 노아 — 메모 (`memo`, 음성 1줄)

- **기본 흐름 (흐름 A, `open` 단계)**:
  - 본문: `"내가 가진 정보는 "` **`다른 곳`** `"에 옮겨 놨다. 찾을 생각 말도록."`
  - 전체 글자색은 **초록색**이고 글꼴은 보고서 제48행성일과 같은 글꼴을 쓰되, **`'다른 곳'`** 세 글자만 **오펠리아 노란색 + 보고서 강조 글꼴**로 표시합니다.
- **조기 해제 흐름 (흐름 B, 오펠리아 방에서 '최적해'를 먼저 풀고 온 `open-early` 단계)**:
  - 본문(초록색): `"내가 가진 정보는 ‘최적해’ 안에 넣어 뒀다. 그걸 못 찾으면 여기서 끝이야."` / `"…뭐야. 벌써 열어 봤잖아?"` / `"재미없게."`
  - 이어서 시스템 안내: `"이미 추가 잠금이 해제되어 있습니다. 에바 님의 승인 단계로 진행합니다."`(lines.md 4-06)

### 9.4 노아 — 노아의 기록 (`record2`, 2부, 초록색)

비아의 낭독 하이라이트 대상 문단(`n2-1` ~)으로 구성되며, 아래 지정된 부분들을 굵게(Bold) 표시합니다. 문구는 lines.md 12-13~12-23이 기준이고(아래 인용은 옛 시나리오 기준 요약), 서버가 강조하는 문단은 `n2-1`~`n2-5`입니다(§6.4).

- `n2-1`: `"옛날에는, 저 하늘을 올려다보며 … 다시 보고 싶었거든."`
- `n2-2`: `"그렇지만 이젠 다 끝났다. … "` **`"우리는 여기서 비참하게 죽는다는 뜻이다."`**
- `n2-3`: `"그 극심한 공포 속에서, 한 가지 가능성을 발견했어."`
- `n2-4`: `"오펠리아와 릴리에게 준 것은 "` **`"축복"`** `"이다. "` **`"끝없는 고통에서 탈출하는 축복"`** `". 미래의 고통으로부터의 "` **`"탈출"`** `". "` **`"불확실한 미래에 … 택하는 편이 낫다."`** _(본문 중 '오펠리아'는 노란색, '릴리'는 보라색으로 표시)_
- `n2-5`: `"그래서 에바의 멍청한 장치에 있던 연료부터 "` **`"전부 버렸다."`** `" …"`
- `n2-6`: `"이제 장치를 작동시키면, 재미있는 일이 벌어질 거야."`

### 9.5 에바 — 1부 개인 폴더 문서들

- **에바의 메모 (`memo`, 음성 `em-1` ~ `em-9`)**: lines.md 6-02~6-17의 9개 문단(줄 묶음은 `server-contract-changes.md` §5). **`"『탈출』 프로젝트는 메인 컴퓨터에 넣어 놓을 생각이야."`**(6-15) 문장은 굵게 표시합니다.
- **『탈출』 프로젝트 설계 (`design`)**:
  - 본문: `"『탈출』 프로젝트 — 1인용 소형 탈출기"` / `"남은 귀환용 연료를 탈출기에 옮겨 담는다. (1인분)"` / `"레버를 메인 컴퓨터 옆 거치대에 꽂고 아래로 내리면, 탈출기가 점화와 함께 우주선에서 분리된다."`
  - 첨부 이미지: 손잡이 둘레에 눈금 링이 그려진 레버 도면(별도의 텍스트 설명 없음).
- **흥미로운 생각 (`memo2`, 에바의 메모 2)**:
  - 본문: `"팀원들의 이름을 잘 조합하면 흥미로운 단어가 된다는 걸 깨달았어. 오묘하네."` / `"음, 근데 이걸 어디에 써먹지?"`
  - 강조: **`'흥미로운'`** 글자 아래에 순서대로 **빨강 · 보라 · 노랑 · 초록 · 파랑** 밑줄을 긋고 관련 그림을 첨부합니다.
- **‘뇌파 장치’ (`transmit`)**: 1부에서 누르면 `"안전 모드를 해제해야 열 수 있습니다."`(서버 음성 6-18, `eva:device-locked`).

### 9.6 에바 — 2부 ‘뇌파 장치’ 파일 (비공개 폴더 폐지)

비공개 폴더·`private-memo`·`results` 문서는 없습니다. 두 글은 ‘뇌파 장치’ 파일(§6.6) 한 장에 들어갑니다(본문은 `final_scenario.md` "에바의 방 2차", `site/src/game/docText.ts`).

- **복구 실험 결과** (왼쪽 장 위): 머리말 `제목: 제온 유발 뇌사 신경망의 복구 실험 — 결과` / `작성: 오펠리아 그린, 에바 펠로노르`, 소제목 `제46행성일`과 세 줄(`er-1`~`er-3`). 비아는 `er-1`·`er-2`를 짚어 읽습니다.
- **나는 누구지?** (왼쪽 장 아래, **파란색**): 세 문단(`pm-1`~`pm-3`). `pm-3` "혹시 우리가 정말 한 사람인 걸까? …"를 비아가 짚습니다.
- **‘뇌파 장치 실행’ 버튼** (오른쪽 장): 낭독이 끝난 뒤(`p2-button`) 켜지고, 누르면 코드 입력(§5.4).
- **나비야 일시정지/재생 단추** (실행 버튼 바로 오른쪽, 에바 파랑 테두리 원·아이콘만): 서버 `fx nabiya`가 띄운다. 누르면 `eva:nabiya-pause` / `eva:nabiya-play`. 3·4장이 보일 때(열 때·넘겨 올 때)마다 클라이언트가 `eva:nabiya-show`를, 1·2장으로 넘기거나 닫을 때 `bgm:eva-nabiya-off`를 보내고(나비야는 3·4장에서만 — 2026-11-16, 서버는 나비야가 나오던 때만 에바 2부 곡으로 돌린다), 서버가 비아 첫 낭독 뒤·REVIVE 전이면 나비야를 틀거나 일시정지해 둔 상태(`nabiyaPaused`)면 멈춘 단추만 다시 띄운다.

### 9.7 릴리의 컴퓨터 문서들

- **오래된 기억 (`memory`)**:
  - 본문: `"에바가 요즘 어릴 적 이야기를 자주 꺼낸다."` / `"잘 기억나지 않는다면서, 며칠 뒤에 같은 걸 또 묻곤 한다."` / `"나는 기억하는데."` / `"요즘은 어디까지 말해도 괜찮을지 모르겠다."`
  - 서명: **`"— 릴리"`** (릴리 보라색)
- **마지막 기록 (`last-record`)**:
  - lines.md 7-03~7-24(final_scenario "마지막 기록") 전문 5문단(`lr-1`~`lr-5`)을 수록하며, 서명은 `"— 에바"`(`lr-sign`, 강조하지 않음)입니다. 1부에 처음 열면 음성 문서로 재생됩니다(§6.4).
  - 본문에 등장하는 **오펠리아(노랑), 릴리(보라), 노아(초록)**의 이름은 각각 해당 인물의 고유 색상으로 표시합니다(클라이맥스에서 '에바'로 글자가 치환된 뒤에도 이 색상은 그대로 유지됨).
- 2부에 릴리의 컴퓨터에는 보안 파일이 없습니다(메인 데이터베이스로 옮김 — §9.8).

### 9.8 메인 데이터베이스

- **『행성·탈출』 프로젝트 (`project`, 실행 파일)**:
  - 1부 `db-ready` 단계에서 클릭하면 실행되어 전환부 신원 확인(`main.project-id`)으로 넘어갑니다.
  - 2부에는 내내 `"아직 아니야."`만 띄웁니다.
- **보안 파일 ‘진짜진짜 기밀정보’ (`security`, 실행 파일)**: 내용이 담긴 문서가 아니라 기록 속 이름을 모두 ‘에바’로 바꾸는 실행 파일입니다. 2부 `p2`에서는 `"아직 아니야."`, 릴리의 방 차례(`p2-security-ready`)에는 클릭 시 바로 암호창(자료 B 그림 + 숫자 4자리 `4610`)을 엽니다. 정답 입력 후의 `"보안 파일의 잠금을 해제합니다."`(14-10)는 서버 대사이고, 이어서 고백과 이름 치환이 메인에서 진행됩니다(§7.6). final_scenario는 1부 `db-ready`에도 이 파일이 "아직 아니야."로 보인다고 적고 있습니다.

### 9.9 시스템 및 화면 고정 문구 모음

대사(음성·자막)의 기준은 `docs/lines.md`이고 서버(`author.mjs`)가 냅니다. 화면에 직접 그리는 문구만 아래에 모읍니다(괄호는 lines.md 번호).

- **전원·부팅 (`PowerScreen`·`BootScreen`)**: 로고 대기 `T E A M  A L P H A` / 부팅 `b o o t i n g . . .` / 2부 재부팅 `r e s t a r t i n g . . .`
- **이름 입력 (`NameEntryScreen`)**:
  - 화면: `"사용자 이름 입력"`, 입력칸 자리 표시 `(TYPE)`. 안내 음성 `"안녕하세요? 이름을 입력해 주세요."`(1-01·8-02)는 서버.
  - 전환부 상단 추가 줄: `"『탈출』 프로젝트 실행을 위해 신원을 확인합니다."`(8-01)
  - 미등록 이름 오답: `"등록되지 않은 이름입니다."`(1-21 — 화면 빨간 글자 + 서버 오답음·음성)
- **본인 확인 질문 (`VerifyScreen`)**:
  - 머리 `"본인 확인 질문"` + 질문 `"○○ 님이 가장 좋아하는 단어는 무엇인가요?"`(1-03·1-11·1-14·1-17·1-19, 화면에서는 `"질문: "`을 뗀다)
  - 타이머: `"제한 시간 | 10"` 카운트다운(음성 1-04 `"제한 시간 10…9…"`)
  - 오답 공개(서버 음성, 에바 제외): `"틀렸습니다. ○○ 님이 가장 좋아하는 단어는 ‘○○’입니다."`(1-05·1-12·1-15·1-18 — 플라나리아·미자르·핵분열·초입방체), 에바는 `"틀렸습니다."`(1-20)
  - 실패 경고: `ACCESS DENIED` / `"본인 확인에 실패했습니다."` / `"보안 절차에 따라 안전 모드를 가동합니다."`(1-06·1-07)
- **전환부 타인 이름 확인 (`IdentityCheckScreen`)**: 화면 `"본인 확인 질문"` + 그 인물의 질문. 음성 `"○○ 님, 반갑습니다. 본인 확인 질문이 있겠습니다."`(8-12~15) → 질문 → (알렉스·노아) `"틀렸습니다."`(15-05와 같은 녹음)
- **ALONE 화면 (`AloneScreen`)**: `"질문: 에바 님이 가장 좋아하는 단어는 무엇인가요?"`(8-04·15-01) / `"틀렸습니다."`(15-05)
- **레버 화면 (`LeverScreen`)**:
  - 제목: `"『행성·탈출』 레버"` (영문 `PLANET · ESCAPE LEVER`)
  - 전환부: `"『탈출』 준비 완료 — 『행성·탈출』 레버를 아래로 내려 주십시오."`
  - 비활성: `"『행성·탈출』 레버가 비활성화되었습니다."`
  - 엔딩부(final): 같은 안내(초록). 「탈출」이 가끔 「노아의 방주」로 지직이고, 노아가 말하는 동안은 내내 「노아의 방주」.
  - 좌상단 연결 표시 `연결됨`(초록 점) / `연결 끊김`(빨강 점). 8-08·8-07 안내는 음성만
- **로그인 화면 (`LoginScreen`)**: `"승인 코드 입력: ALEX"`(인물 영문 이름), 2부 `로그인` 버튼
- **각종 로그인 및 상태 안내**:
  - 1부 순서 아님: `"아직 승인 순서가 아닙니다. 승인은 팀원 등록 순서대로 진행됩니다."`(1-22) + `"현재는 ○○ 님의 승인 코드를 입력할 차례입니다."`(1-23~27) — 화면 안내 + 서버 음성
  - 노아 추가 잠금 중(알렉스·에바·릴리): `"노아 님이 추가 잠금을 설정했습니다. 잠금을 해제해 주십시오."`
  - 2부 순서 아님(로그인 화면 터치): 비아 로고 + 음성 `"거기 말고. 지금은 다른 데부터 보자."` / `"내가 힌트폰으로 안내해주잖아!"` / `"너랑 말 안 해."`(공통-1~3, 네 번째부터 로고만)
  - 2부 차례가 아닌 방의 잠금을 눌렀을 때: `"지금은 아니야. 차례를 지키자."`
  - 안전 모드 링 중앙 클릭 시: `"안전 모드 — 다섯 팀원의 승인이 필요합니다."` + 음성 `"다섯 팀원의 승인이 필요합니다."`(1-28)
  - 메인 데이터베이스 2부 파일: `"아직 아니야."`
  - 1부 에바 ‘뇌파 장치’: `"안전 모드를 해제해야 열 수 있습니다."`(6-18)
- **승인 전송 (`ApprovalTransmitOverlay`)**: `"승인 코드 전송 중…"` → `"전송 완료"`. 다음 방(`next`)이 있으면 전송 완료 아래 `APPROVAL_READ_NOTICE`("파일을 충분히 읽고 넘어가시기 바랍니다.", `FX_MS.approvalMap` 동안 — 다음 방 지도는 뺐다, 2026-11-16). 그 뒤 "승인 완료" 서버 메시지는 없다(2026-11-10 — 다음 장소는 힌트폰)
- **뇌파 전송 (`TransmitScreen`)**: `"복구 절차를 진행하려면 기기 뒤의 코드를 입력하십시오."`(13-09) / `"장치 연결을 확인했습니다."`(13-15) / `"머리띠를 착용해 주십시오."`(13-19) / `"뇌파 전송을 시작합니다."` · `"정지된 신경 구조 2개를 발견했습니다."` · `"재활성화를 시도합니다."` · `"전송이 완료되었습니다."`(13-21~24)
- **‘뇌파 장치’ 파일 버튼 (`BrainDeviceFile`)**: `뇌파 장치 실행`

---

## 10. 기존 컴포넌트와의 대응

명세상의 이름(§1)과 실제 파일(`site/src/`)의 대응입니다(2026-11-10).

| 명세 이름 | 실제 파일 | 비고 |
| --- | --- | --- |
| 화면 틀 | `components/ui/StageFrame.tsx` | `App.tsx`가 게임 화면 전체를 감싼다. 쇼케이스 `showcase/ScaledFrame.tsx`의 일반화 |
| `GameApp` | `game/GameApp.tsx` | `window.pe` 핸들러, 디버그 구독(`debug.ts`) 포함 |
| 복구 API | `game/devtools.ts` | `installPe(ref)`, `PeSnapshot`, `PeApi` |
| 디버그 스토어 | `debug.ts` | `useDebug`, `setServerDebug`, `setLocalDebug`, `urlDebug` |
| `PowerScreen`·`BootScreen` | `components/screens/PowerScreen.tsx`·`BootScreen.tsx` | |
| `LoginScreen` | `components/screens/LoginScreen.tsx` + `components/ui/CodeBoxes.tsx` | 1부 승인 코드 칸 |
| `SafeModeRingScreen` | `components/screens/SafeModeRingScreen.tsx` + `mainParts.tsx` | `RingFx`(approval-received·chain-break) |
| `MainDatabaseScreen` | `components/screens/MainDatabaseScreen.tsx` | |
| `HomeScreen` | `components/screens/HomeScreen.tsx` + `components/ui/DeskArt.tsx`·`UsagePanel.tsx` | |
| `NameEntryScreen`·`VerifyScreen`·`IdentityCheckScreen` | `components/screens/` 같은 이름 | 메인 공통 부품은 `mainParts.tsx` |
| `AloneScreen`·`LeverScreen`·`SignalScreen` | `components/screens/` 같은 이름 | PDF 밖 화면 — 폰트·문구만 갱신 |
| `PasswordDialog` | `components/dialogs/PasswordDialog.tsx` (`PasswordForm`) | |
| `DocumentViewer` | `components/dialogs/DocumentDialog.tsx` (+ `MinimalDialog.tsx`, `ui/RichText.tsx`) | 문서 종류별로 아래 뷰어에 넘긴다 |
| `CommLogViewer`·`LetterViewer` | `DocumentDialog.tsx` 내부 렌더링 | 문서 본문은 `game/docText.ts`·`content.ts` |
| `ReportViewer`·`ReportInput` | `components/dialogs/ReportBookViewer.tsx`, `ReportBinder.tsx`, `ReportParagraph.tsx`, `ReportPasswordPanel.tsx`, `reportPagination.ts` | 본문 `game/reportContent.ts` |
| 노아 메모·노아의 기록 | `components/dialogs/NoahMemoDialog.tsx`·`NoahRecordDialog.tsx` | 본문 `game/noahRecordContent.ts` |
| 노아 큐브 | `components/dialogs/CubeProgramDialog.tsx` | |
| ‘뇌파 장치’ 파일 | `components/dialogs/BrainDeviceFile.tsx` | |
| `TransmitScreen` | `components/dialogs/TransmitScreen.tsx` | |
| `SystemMessageDialog` | `components/dialogs/SystemMessageDialog.tsx` | |
| `FakeInput` | `components/dialogs/FakeInput.tsx` | 게임에서는 쓰지 않음(§5.5) |
| `UsageViewer` | `components/ui/UsagePanel.tsx` | |
| `VeaBadge`·`VeaCursor` | `components/ui/VeaBadge.tsx`·`VeaFileCursor.tsx` | |
| `ApprovalTransmitOverlay` | `components/fx/ApprovalTransmitOverlay.tsx` | |
| `GlitchOverlay`·freeze·orange-V·flash | `components/fx/Glitch.tsx`, `FxLayer.tsx`(`useFxController`) | |
| `LoveLetters` | `AloneScreen.tsx` 내부(`fxStep`) | |
| `RenameMontage`·`ShutdownOverlay`·`HeartbeatPulse` | `components/fx/` 같은 이름 | |
| `BrainwaveFx` | `TransmitScreen.tsx` + `components/fx/Waveform.tsx` | |
| 차례 아님 비아 | `components/fx/VeaTurnNotice.tsx` | |
| 로그인 전환 | `components/fx/LoginTransition.tsx` | 잠금 해제 / WELCOME BACK |
| 로고 | `components/ui/Logo.tsx`, `assets/logo/planet-escape.svg` | |
| `ShipMap` | 없음 | §7.9 |
| CSS | `design/tokens.css`(토큰), `fonts.css`(@font-face), `main.css`(메인 컴퓨터), `desk.css`(태블릿 로그인·바탕화면·문서 창), `report.css`(보고서·‘뇌파 장치’ 바인더), `tablet.css`, `cube.css`, `vea-file.css`, `fx.css`, `minimal.css`(PDF 밖 화면·디버그 버튼), `nasapunk.css` | `style.css`가 모두 불러온다 |

---

## 11. 서버 계약 요약 (2026-11-10)

서버 정의의 원본은 `tools/roomkit/author.mjs`(`node tools/roomkit/author.mjs --export`로 JSON), 이번 개정의 변경점과 클라이언트가 맞출 일은 `docs/server-contract-changes.md`입니다. 서버는 트리거를 검증하지 않습니다 — 클라이언트는 자기 stage·focus에서 보낼 수 있는 것만 보냅니다.

### 11.1 기기 지속 상태 (Durable States & Stages)

#### 기기 State 종류

- `idle{ variant: 'logo' | 'off' | 'blackout' | 'planet' }` — 모든 기기 공통
- `home{ room, stage, current, focus, quest, panel?, autoOpen? }` — `main`, `lily` 및 4개 방 태블릿 공통
  - `panel{ approved, current, extra, pending }`은 `main`에서만 전달됩니다.
  - `focus`: 2부 조사 차례인 방. 릴리의 방 차례(`p2-return`·`p2-security`)에는 **메인 home만 `focus: 'main'`**, 릴리의 컴퓨터·다른 태블릿·힌트폰은 `'lily'`를 받습니다(보안 파일·고백이 메인에 있다).
  - `quest`: 메인, 그리고 조사 차례인 방 기기에만. 화면에는 띄우지 않는다(비아 안내 띠는 2026-11-15에 컴포넌트째 없앴다).
  - `autoOpen{ folder, doc, section, nonce }`: 잠금 해제 직후 자동으로 열 파일(기록집이면 구역). `nonce`는 체크포인트 번호라 건너뛰기에서도 다시 열립니다. 대상 stage: `open`·`open-early`·`public`·`public-hidden`·`private`·`private-hidden`·`hidden-available`·`hidden`·`p2-open`·`p2-joint`·`p2-code`·`p2-transmit`. 단, 오펠리아 `hidden-available`(노아 추가 잠금 재방문)에서는 클라이언트가 `autoOpen`을 쓰지 않습니다 — 보고서를 저절로 열지 않고, 플레이어가 열면 `section`(입력칸 장) 대신 표지부터 보입니다(2026-11-21).
- **메인 컴퓨터 전용 State**:
  - `main.name{}`
  - `main.verify{ person }`
  - `main.project-id{}`
  - `main.alone{ mode: 'alone' | 'love', stage: 'start' | 'v-available' | 'love-ready' }`
  - `main.lever{ armed, stage: 'transition' | 'disabled' | 'final', attached, pos: 'up' | 'mid' | 'down' }` — `pos`는 서버가 `'{{vars.leverPos}}'`로, `attached`는 서버가 `'{{vars.leverAttached}}'`로 채웁니다(재접속하면 state가 다시 와서 연결 표시도 돌아온다). 클라이언트는 `true`/`'true'`만 참으로 보며(`armed`도 같다) 로컬 연결 상태를 두지 않습니다. 선택 필드 `choice`(`vars.veaChoice`, `true`/`'true'`만 참)는 비아 소개 9-05 직후 예·아니오(`VeaChoice`, `components/screens/VeaChoice.tsx`)를 메인 위에 띄웁니다 — 버튼은 `main:vea-yes`·`main:vea-no`만 보내고 한 번 누르면 둘 다 잠기며, 서버가 다음으로 넘어가며 `choice`를 거두면 사라집니다(재접속해도 state가 다시 와 그대로 보임).
  - `main.signal{}`
  - `main.result{ clearMs: number, hints: number }` — 행성 엔딩의 크레딧·끝 카드 뒤 기록 화면(기념 사진용, 2026-11-17). `ResultScreen`(§4.7). 서버가 `'{{vars.clearMs}}'`·`'{{vars.hintCount}}'`로 채웁니다. 체크포인트 표에는 없습니다(`ev.lever.up.ending`의 맨 끝에서만 보낸다).
- **힌트폰 전용 State**: `phone.quest{ mode, step, room, title, body, progress? }` (`docs/hintphone.md`)

#### 방별 Stage 목록 (`content.ts`와 1:1 일치)

_(참고: 모든 방의 `off`, `idle`, `blackout` 상태는 `home`의 stage가 아니라 최상위 `idle` state로 내려갑니다.)_

| 방 (`room`)   | 가능한 `stage` 값 목록 |
| :------------ | :--------------------- |
| **`main`**    | `safemode` (링·사슬 묶임) · `db-ready` (사슬 해제·중앙 활성 → 메인 데이터베이스) · `p2` (메인 데이터베이스, 파일은 "아직 아니야.") · `p2-security-ready` (릴리의 방 차례 — 보안 파일만 4610을 받는다) · `p2-security` (보안 파일 실행 중 — 고백·이름 치환) |
| **`lily`**    | `locked` · `extra-locked` · `open` · `done` · `p2-locked` · `p2-done` |
| **`alex`**    | `locked` · `open` · `done` · `extra-locked` · `p2-locked` · `p2-open` · `p2-done` |
| **`ophelia`** | `locked` · `public` · `private` · `private-done` · `private-done-noah-open` · `hidden-available` · `hidden` · `hidden-done` · `public-hidden` · `private-hidden` · `p2-joint-locked` · `p2-joint` · `p2-joint-done` |
| **`noah`**    | `locked` · `open` · `extra-wait` · `extra-cleared` · `locked-early` · `open-early` · `early-done` · `p2-locked` · `p2-open` · `p2-done` |
| **`eva`**     | `locked` · `extra-locked` · `open` · `done` · `p2` · `p2-device` · `p2-button` · `p2-code` · `p2-transmit` · `p2-done` |

삭제된 stage: 릴리의 컴퓨터 `p2-security`(메인으로 옮김), 에바 `p2-private`(비공개 폴더 폐지).

### 11.2 클라이언트 → 서버 트리거 목록

| 출처          | 전송 트리거 (`rk.trigger`) |
| :------------ | :------------------------- |
| **모든 방 기기** | `client:sync`(Helper 연결 시 한 번 — 디버그 플래그 재전송) · `<room>:wrong`(암호·코드 오답마다, 서버 오답음) |
| **1부 공통**  | `approval:turn:<room>:<current>`(차례가 아닌 방의 잠긴 승인 코드 칸을 눌렀을 때 — "아직 승인 순서가 아닙니다…" 음성. room·current는 alex·ophelia·noah·eva·lily) |
| **2부 공통**  | `<room>:enter`(alex·ophelia·noah·eva·lily — 조사 차례 방 바탕화면 진입, focus당 한 번) · `<room>:input-closed`(alex·ophelia·noah·eva·main — 풀지 않은 입력칸 창을 닫을 때마다, 1초에 한 번까지) · `<room>:not-turn`(alex·ophelia·noah·eva·lily — 차례가 아닌 방의 로그인 화면 터치) |
| **`main`**    | `main:wake` · `main:name:<lily\|alex\|ophelia\|noah\|eva>` · `main:name-unknown` · `main:verify-failed:<person>` · `main:approvals-needed` · `main:run-project` · `main:project-intro:<alex\|ophelia\|noah\|lily>` · `main:project-wrong:<alex\|noah>` · `main:name2-ok` · `main:alone-wrong-tr` · `main:alone-ok` · `main:enter` · `main:security-ok` · `main:alone-wrong` · `main:love-complete` · `main:love-submit` · `main:retry` · `main:retry-no` · `main:vea-yes` · `main:vea-no` |
| **레버**      | `lever:down` · `lever:up` · `lever:mid` · `lever:attached` · `lever:detached` (실물 레버 기기 `lever`가 보낸다 — 디버그 버튼·`window.pe.lever()`도 같은 트리거) |
| **`lily`**    | `lily:approved` · `lily:play-last-record` · `lily:p1-done` · `lily:enter` (`lily:security-ok`는 서버에 별칭으로만 남았다 — 클라이언트는 보내지 않는다) |
| **`alex`**    | `alex:approved` · `alex:play-comm1` · `alex:p1-done` · `alex:enter` · `alex:comm-opened` · `alex:comm2-opened` |
| **`ophelia`** | `ophelia:approved` · `ophelia:private-opened` · `ophelia:private-opened-early` · `ophelia:hidden-early` · `ophelia:hidden-early-2` · `ophelia:hidden-late` · `ophelia:hidden-late-2` · `ophelia:hidden-opened` · `ophelia:play-hidden` · `ophelia:p1-done` · `ophelia:p1-done-early` · `ophelia:hidden-done` · `ophelia:enter` · `ophelia:report-opened` · `ophelia:joint-opened` |
| **`noah`**    | `noah:approved` · `noah:approved-early` · `noah:play-memo` · `noah:play-memo-early` · `noah:p1-done` · `noah:p1-done-early` · `noah:enter` · `noah:cube-opened` · `noah:record2-opened` |
| **`eva`**     | `eva:approved` · `eva:play-memo` · `eva:p1-done` · `eva:device-locked` · `eva:enter` · `eva:design-opened` · `eva:device-opened` · `eva:device-button` · `eva:device-ok` · `eva:nabiya-pause` · `eva:nabiya-play`(‘뇌파 장치’ 실행 버튼 옆 나비야 일시정지/재생 단추) · `eva:nabiya-show`(3·4장이 보임) |
| **`phone`**   | `phone:bonus-submit` · `phone:chat` · `phone:hint-used:<코드>`(힌트를 처음 펼칠 때 — 서버 `ev.phone.hint-used.<코드>`가 `vars.hintsUsed`에 문제 번호를 더한다, 2026-11-17. `hint-step`·`hint-answer`·`hint-wrong`은 이벤트 없이 기록만) |

- **서버 전용**(클라이언트가 보내지 않는다): `idle:<room>:<target>`(방치 하이라이트 타이머), `lever:stage-N`·`lever:auto`·`lever:transition-connected`·`lever:transition-reminder`, `internal:*`, 시스템 `session:start`·`timer:expired`(운영자 알림만, 진행은 멈추지 않는다).
- **운영자 수동**: `debug.on`·`debug.off`(디버그 모드), `lever.buttons.on`·`lever.buttons.off`(총괄 화면 이름 "레버 수동활성 ON/OFF" — 레버 화면 오른쪽의 끌어 움직이는 레버(LeverSlider), 기본 OFF), 건너뛰기 7개·`reset.all`·`ev.end.finish`(§11.7), `ev.game.start`(트리거 `game:start`, 이름 "방탈출 시작 (시간 흐르기 시작)" — 시작 때 멈춰 둔 카운트다운을 흐르게 한다, `vars.clockWaiting`).
- **폐기(삭제)된 트리거**: `eva:memo2-read`, `eva:results-read`, `eva:transmit-opened`, `eva:transmit`(전송은 착용 안내 뒤 자동), 옛 skip 이벤트 30개, 그리고 예전부터의 `main:name-ok`, `main:verify-failed`(인물 미지정), `main:approved`, `main:lily-done`, `main:activity`, `<room>:activity`, `alex:play-comm2`, `alex:p2-done`, `main:past-opened`, `main:p2-done`. `ophelia:report-opened`는 2부 "보고서를 처음 열 때"의 새 의미로 다시 쓴다.
- 의미가 바뀐 트리거(`alex:enter`는 통신 기록을 열지 않고 하이라이트만, `noah:record2-opened`는 바로 기록 음성, `eva:design-opened`는 `p2-device`로, …)는 `server-contract-changes.md` §1.2. 레버 트리거의 지금 계약은 `server-contract-changes.md` §14.

### 11.3 서버 → 기기 메시지 및 FX 목록

- **일반 제어 메시지**:
  - `sys.message{ variant, title, text, ack, room }` — 2026-11-10부터 "승인 완료"·"추가 잠금 해제"·"연결된 잠금 감지" 메시지는 보내지 않는다(음성만). 남은 것은 오펠리아 보고서 "잠금 해제"(끝없는탐구)뿐
  - `ui.lock{ locked, ms? }` — 대사 앞뒤. `ms`는 잠글 때만: 그 잠금 구간의 최대 길이(대사·WAIT·기다리는 연출 합의 두 배 + 10초)
  - `ui.reset{}` — 건너뛰기·리셋 직전, 모든 방 기기와 힌트폰. 로컬 UI 전부 비움(디버그 모드는 그대로)
  - `audio.viz{ playing, doc, section? }` — 음성 문서 재생 시작·끝. `playing:false`면 그 문서(`section`이 있으면 그 구역만 — `{doc:'report', section:'noah-hidden'}`)를 읽음으로
  - `debug.set{ on, text? }` — `debug.on`/`debug.off`(토스트 문구 포함)와 `client:sync`(문구 없음)가 모든 방 기기에. `on`은 boolean 또는 `'true'`/`'false'`
  - `lever.buttons{ on }` — `lever.buttons.on`/`off`(운영자 수동, 트리거 `lever:buttons-on`/`-off`)와 `client:sync`가 메인에. `vars.leverButtons`(세션 시작 때 `false`, 건너뛰기·리셋은 건드리지 않는다). 켜지면 `LeverScreen`에 올리기·내리기 버튼이 보이고 누르면 `lever:up`/`lever:down`을 보낸다. `on`은 boolean 또는 `'true'`/`'false'`, `ui.reset`으로 지워지지 않는다.
  - `hint.seen{ codes }` — 힌트폰에 넣어 본 코드(별칭 포함, 쉼표로 · `vars.codesSeen`). 세션 시작(빈 값)·`client:sync`·`phone:code-seen` 때 모든 방에. 사이트는 `HintSeenProvider`로 받아, 목록에 없는 코드의 STORY 배지(`HintCodeBadge`)에 `data-unseen`을 붙여 네온으로 빛난다(선·글자 흰빛 + 인물색 drop-shadow 번짐 맥동·형광등 깜빡임·빛줄기 — `hint-code.css`, 배지에만, 2026-11-16). 받기 전(null)에는 반짝이지 않는다. `ui.reset`으로 지워지지 않는다.
- **연출 메시지 (`fx{ name, params }`)** — (awaited)는 서버가 ack를 기다린다:
  - **문서 및 비아 관련**: `doc-reveal{ doc, section? | paragraph? } | { screen }` (awaited — `section:'input'`은 보고서의 암호 칸 장, `paragraph:'c1-19'`는 알렉스 말소 줄) · `read-highlight{ doc, paragraph | null }` (오펠리아·노아·에바 `transmit`은 장 배치 뒤 ack, 나머지는 기다리지 않음 — 오펠리아 공동 연구 `j*`는 장을 저절로 넘기지 않고, 플레이어가 그 문단이 있는 장을 펼 때 ack해 다음 낭독이 이어진다. 그동안 다음/이전 장 화살표가 맥동하고 대사 잠금 막이 걷히며 닫기는 막힌다. 이미 그 장이면 바로 ack) · `vea-open{ doc }` (awaited — `comm`·`report`·`cube`·`record2`·`transmit`·`security`, 잠금·입력칸 문서도 연다) · `comm-restore` (awaited) · `attention{ target }` (기다리지 않음 — 문서 id·`'input'`·`'button'`·`null`) · `nabiya{ state: 'playing'|'paused'|null }` (에바, 기다리지 않음 — 나비야 반복곡을 틀면 `playing`, 일시정지 단추로 멈추면 `paused`, REVIVE·파일 닫기로 끝나면 `null`. 값이 있으면 `BrainDeviceFile` 실행 버튼 옆에 일시정지(❚❚)/재생(▶) 단추. RoomKit에 BGM 일시정지가 없어 서버는 멈춤·처음부터 다시 틀기로 한다. `ui.reset`이 지운다)
  - **안전 모드 링 관련**: `approval-received{ person }` · `chain-break` (awaited)
  - **비아 배지**: `vea-mute {on}` — 비아가 아닌 사람(환청·시스템 음성·기록 주인)이 말하는 줄 구간 동안 비아 배지가 커지거나 움직이지 않는다. 서버가 `DLG`의 화자(`sp-…`) 바뀌는 줄에 자동으로 붙이고, 대사 잠금이 풀리면 클라이언트가 스스로 끈다.
  - **한 파일로 이은 줄(2026-11-18)**: 서로 말을 끊는 줄 묶음(`tools/roomkit/dialogue-joins.json` — 노아 2부 입장·기록, LOVE 장면, 탈출 엔딩 1, 행성 엔딩 2의 9곳)은 앞 줄 파일에 뒤 줄 음성까지 담고 뒤 줄은 음원 없는 1ms 줄이다(Player는 줄 파일을 바꿀 때마다 0.4~0.5초 쉬어, 목소리 가운데서 파일을 나누면 버벅인다). 뒤 줄의 자막과 그 경계의 fx(`vea-mute`·`glitch`)는 cue 대신 대사 `params.joins[앞 줄] = [{ ms, line, html, fx }]`로 내려가고, 모든 방이 자막 자리를 맡아(`renders.subtitle`) `useJoinedSubtitle`이 ms에 맞춰 자막·화자를 바꾸고 fx를 낸다.
  - **글리치 및 전환부 관련**: `freeze` (awaited) · `orange-v` (awaited — V가 다 나타나면 ack, V는 남는다) · `orange-v-clear`(비아 소개 대사 뒤 — 남은 V를 걷는다) · `glitch`(환청 줄 직전)
  - **프롤로그**: `name-ready`(이름 안내 대사 뒤 — 이름 칸을 보인다. 잠금 해제를 놓쳐도) · `verify-notice{ on }`(인사 뒤 "1차 본인 확인 질문이 있겠습니다." 줄에 맞춰 안내 창을 켜고 줄이 끝나면 끈다) · `verify-alert`("본인 확인에 실패했습니다." 줄 시작 — ACCESS DENIED 경고판) · `safemode-fold`("보안 절차에 따라…" 줄 시작 — 경고판이 접히고 SAFE MODE에서 멈춘다. 이어지는 링 state가 오면 갈라진다) · `ship-map{ on }`("각 팀원의 방으로 이동해…" 줄에 우주선 지도를 전체 화면으로 켜고, 대사가 끝나고 5초 뒤 끈다)
  - **클라이맥스 LOVE 관련**: `lock-input` · `love-letters:v-appear` → `love-letters:morph-out` → `love-letters:morph-back` → `love-letters:vanish-a` → `love-letters:n-gray` → `love-letters:v-ready` (모두 awaited, 이 순서. 옛 `love-letters:morph`는 보내지 않는다)
  - **에바 뇌파 전송 관련**: `brainwave{ phase: 'start' | 'flatline'(awaited) | 'end' }`
  - **이름 치환 관련**: `rename-last-record` (awaited, **main**) · `rename-all-records` (awaited, **main**) · `rename-applied` (모든 방 기기)
  - **레버 및 엔딩 관련**: `memo-flash{ text }` · `lever-ring` · `heartbeat{ on }` · `shutdown` (awaited) · `heartbeat-slow` · `signal-step{ step: 'intro' | 'memo' | 'transmit', i }` (메모 줄 `i` = 0~5) · `signal-burst` · `end-card{ retry: boolean, credits?: boolean, rollMs?: number }` (**main**, 두 엔딩의 맨 끝 — `credits`(행성 엔딩)면 문구 앞에 엔딩 크레딧(`components/fx/credits.ts`)이 `rollMs`(서버 `CREDITS_ROLL_MS` 45초, 없으면 `FX_MS.creditsRoll`) 동안 올라간다(2026-11-16). 행성 엔딩은 크레딧 + 끝 카드 문구 8초(`END_TITLE_HOLD_MS`) 뒤 서버가 메인을 `main.result`(기록 화면 — §4.7)로 바꾸고, 그때 카드를 걷는다(2026-11-17). `EndCard`: 어두운 막 위 (아래 줄 "감사합니다." — 2026-11-16) "지금까지 『행성·탈출』이었습니다."; `retry`(탈출 엔딩만)면 잠시 뒤 "다시 시도해 보겠습니까?" 예 → 트리거 `main:retry`, 아니오 → 질문만 거두고 트리거 `main:retry-no`(서버 `ev.end.retry-no`가 `vars.gameOver = 'escape'` — 행성 엔딩은 끝 카드 직전 `gameOver = 'planet'`. 운영 노트북 `ops/tools/auto-report.mjs`가 이것을 보고 운영기록을 쓴다, 2026-11-16). `ui.reset`이 카드를 걷는다. 다시 시도는 세션에 한 번 — 그 뒤 레버를 내리면 서버가 엔딩 대신 `lever-block{ on: true }`만 보내 `LeverScreen evaHold`(에바 차례로 머묾 — 「『행성』 레버」·「다른 방법은 언제나 있어.」·파란 `GlitchLoop`)가 되고, 중간으로 되돌리면(`ev.lever.mid.blocked`) `lever-block{ on: false }`, 올리면 off 뒤 행성 엔딩 — 2026-11-16) · `lever-block{ on }` (**main**)
  - **힌트폰 전용**: `safemode-detected` · `vea-takeover`
- **소리**(서버 재생, 파일은 아직 자리 표시 `fileKey: null`): `sfx.unlock`(정답) · `sfx.wrong`(오답 — `<room>:wrong`·`main:name-unknown`) · `sfx.alarm`(안전 모드 경보) · `sfx.brainwave-rise`(뇌파 상승음, flatline 직전 `stopSfx`) · `bgm.sign-of-the-times` · `bgm.heartbeat`.

### 11.4 체크포인트 표 (`author.mjs`의 `CK`, 42개)

- **프롤로그·1부**: `prologue-start`(메인 `main.name`, 나머지 꺼짐) → `p1-safemode` → `p1-alex-approved` → `p1-alex` → `p1-ophelia-approved` → `p1-ophelia-private` → `p1-ophelia` → `p1-noah-approved` → `p1-noah`(추가 잠금 — 알렉스·에바 태블릿과 릴리의 컴퓨터 `extra-locked`, 메인 `panel.current='noah'`·`extra='ophelia'`) → `p1-hidden-opened` → `p1-noah-hidden` / 분기 `p1e-public-hidden` → `p1e-private-hidden` → `p1e-ophelia` → `p1e-noah-approved` → `p1e-noah` → 합류 `p1-eva-approved` → `p1-eva` → `p1-lily-approved` → `p1-lily`(메인 `db-ready`). 메인은 `p1-safemode`~`p1-lily-approved`까지 `safemode`.
- **전환부**: `tr-project-id`(메인 `main.project-id`, 다른 컴퓨터 로고 대기) → `tr-alone`(`main.alone {alone, start}`) → `tr-lever`(`main.lever {armed:true, transition}`) → `tr-interrupt`(`main.lever {armed:false, disabled}`, 다른 컴퓨터 꺼짐).
- **2부·엔딩** (focus = 조사 차례):

| 체크포인트 | main | alex | ophelia | noah | eva | lily | focus |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `p2-start` | `p2` | `p2-locked` | `p2-joint-locked` | `p2-locked` | `p2` | `p2-locked` | alex |
| `p2-alex-opened` | `p2` | `p2-open`(comm) | `p2-joint-locked` | `p2-locked` | `p2` | `p2-locked` | alex |
| `p2-alex` | `p2` | `p2-done` | `p2-joint-locked` | `p2-locked` | `p2` | `p2-locked` | ophelia |
| `p2-ophelia-opened` | `p2` | `p2-done` | `p2-joint`(report·joint) | `p2-locked` | `p2` | `p2-locked` | ophelia |
| `p2-ophelia` | `p2` | `p2-done` | `p2-joint-done` | `p2-locked` | `p2` | `p2-locked` | noah |
| `p2-noah-opened` | `p2` | `p2-done` | `p2-joint-done` | `p2-open` | `p2` | `p2-locked` | noah |
| `p2-noah` | `p2` | `p2-done` | `p2-joint-done` | `p2-done` | `p2` | `p2-locked` | eva |
| `p2-eva-file` | `p2` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-device` | `p2-locked` | eva |
| `p2-eva-button` | `p2` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-button` | `p2-locked` | eva |
| `p2-eva-code` | `p2` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-code`(transmit) | `p2-locked` | eva |
| `p2-eva-transmit` | `p2` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-transmit`(transmit) | `p2-locked` | eva |
| `p2-return` | `p2-security-ready` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-done` | `p2-locked` | lily(메인은 main) |
| `p2-security` | `p2-security` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-done` | `p2-done` | lily(메인은 main) |
| `p2-confession` | `main.alone {love, start}` | `p2-done` | `p2-joint-done` | `p2-done` | `p2-done` | `p2-done` | — |
| `end-love-v` | `main.alone {love, v-available}` | 〃 | 〃 | 〃 | 〃 | 〃 | — |
| `end-love-ready` | `main.alone {love, love-ready}` | 〃 | 〃 | 〃 | 〃 | 〃 | — |
| `end-lever` | `main.lever {armed:true, final}` | 〃 | 〃 | 〃 | 〃 | 〃 | — |
| `end-planet` | `main.signal` | 〃 | 〃 | 〃 | 〃 | 〃 | — |
| `end-escape` | 암전 | 암전 | 암전 | 암전 | 암전 | 암전 | (힌트폰 off) |

- 삭제된 체크포인트: `p2-eva-private`, 옛 `p2-eva-device`. 힌트폰 `phone.quest.step`은 이 키를 그대로 씁니다(`docs/hintphone.md` §3.1).

### 11.5 서버 변수 (`vars`)

- `debug`: 디버그 모드. 세션 시작 `false`, 건너뛰기·리셋은 그대로 둔다.
- `leverAttached`: 레버 연결(세션 시작·건너뛰기·리셋은 그대로). `leverPos`: 레버 위치(`up`·`mid`·`down` — 세션 시작·건너뛰기·리셋·분리 때 `mid`). `leverView`(메인이 레버 화면일 때 그 stage)·`leverArmed`: 레버 이벤트가 레버 화면을 다시 보낼 때.
- `transitionLeverReady`: 전환부 레버 안내(10초 반복) 구간.
- `leverStage`(`0`~`6`)·`leverDone`·`leverWait`: 엔딩 레버 앞 대기. 세션 시작·건너뛰기에서 초기화(`end-lever` 건너뛰기만 `leverWait = true`).
- `idle`·`idleAt`: 2부 방치 하이라이트의 기기별 대상·기한. `closed`: 기기별 입력창 닫은 횟수. `notTurn`: 차례 아님 터치 횟수(2부 전체). `once`: 한 번만 나가는 대사(릴리의 방 입장 대사). `securityDone`: 보안 파일 시퀀스 시작(main·lily 두 트리거 중복 방지). 모두 세션 시작·건너뛰기·리셋이 비운다.
- `phoneBonusSolved`·`phoneBonusResult`: 힌트폰 보너스 패턴(`reset.all`이 비운다).
- `startAt`: 방탈출 시작 시각(ms) — 세션 시작 때 적고 `ev.game.start`가 다시 적는다. `hintsUsed`: 힌트를 펼친 문제 번호 목록(`"02,05"`). 둘 다 세션 시작만 비우고 건너뛰기·리셋은 그대로 둔다(제한 시간 시계·운영기록과 같다). `clearMs`·`hintCount`: 레버를 올린 순간(`ev.lever.up.ending`)에 정하는 기록 화면 값(`main.result`, 2026-11-17).
- `clockWaiting`: 운영 세션 시작 때 `true` — 음악·첫 화면(프롤로그 이름 입력)은 돌고 카운트다운은 멈춘 채(`ctx.adjustTimer('pause')`) 플레이어를 기다린다. 클라이언트는 쓰지 않는다. 건너뛰기·리셋과의 관계는 `author.mjs`의 `ev.game.start`·`checkpointSeq` 주석 참고.

### 11.6 전원 및 로그인 생명주기 규칙 (클라이언트 로컬)

1. **전원 및 부팅**:
   - `idle{off}`(검은 화면) 상태에서 `home`(또는 `main.*` 전용 상태)을 수신하면 약 1.5초간 부팅 연출(`BootScreen`)을 거친 뒤 로그인 화면으로 진입합니다.
   - 단, 프롤로그 시작 시점의 메인 컴퓨터는 플레이어의 터치/입력이 들어와야 켜집니다(`main:wake`).
   - 안전 모드 시작 시점과 2부 시작 시점에는 모든 컴퓨터가 일제히 부팅 연출을 수행합니다(2부는 `restarting`).
2. **로그인 해제 (`loggedIn = false`) 조건**:
   - 별도의 수동 로그아웃 버튼은 없습니다.
   - 서버 state가 `home`이 아닌 상태에서 `home`으로 전환될 때(재부팅), 서버로부터 `ui.reset`을 받을 때 자동으로 로그인 화면으로 돌아갑니다. 2부에서 조사 차례(`focus`)가 넘어갈 때는 아직 차례가 오지 않은 방만 돌아가고, 지금 차례인 방·조사가 끝난 방은 그대로입니다.
3. **1부 로그인 규칙**:
   - 현재 방이 승인 차례(`home.current === room`)이고 잠금 stage이면 로그인 화면에 승인 코드 글자 칸이 바로 뜹니다. 정답 입력 시 `<room>:approved`를 전송하고, 서버 stage가 열림으로 바뀌면 잠금 해제 연출 뒤 바탕화면으로 진입함과 동시에 지정된 `autoOpen` 문서를 엽니다. 오답은 `<room>:wrong`.
   - 차례가 아닌 방에서 잠긴 칸을 누르면 `"아직 승인 순서가 아닙니다. 승인은 팀원 등록 순서대로 진행됩니다. 현재는 ○○ 님의 승인 코드를 입력할 차례입니다."`(+ `approval:turn:<room>:<current>` 음성)를, `extra-locked` 상태(알렉스·에바·릴리)에서 누르면 `"노아 님이 추가 잠금을 설정했습니다. 잠금을 해제해 주십시오."`를 띄웁니다.
   - 이미 승인을 마친 방은 암호 없이 로그인 버튼으로 바탕화면에 들어갑니다.
4. **메인 컴퓨터 진입 규칙**:
   - 1부: 로그인 화면은 안전 모드 링입니다. 중앙 메인 계정 버튼은 `stage === 'db-ready'`일 때만 활성화되며, 누르면 암호 없이 메인 데이터베이스로 들어갑니다(`safemode`에서 누르면 `main:approvals-needed`).
   - 2부(`p2*`): 링 없이 메인 데이터베이스를 바로 띄웁니다. 릴리의 방 차례(`focus === 'main'`)에는 처음 만질 때 `main:enter`, 보안 파일 암호창을 풀지 않고 닫으면 `main:input-closed`.
5. **2부 로그인 규칙**:
   - `home.focus === room`인 방과 조사가 끝난 방(`p2-done`·`p2-joint-done`)은 로그인 버튼이 활성화되며, 별도의 로그인 암호 없이 바로 바탕화면으로 들어갑니다(전환 연출 없음). 끝난 방은 읽기 전용(트리거 없음 — 보고서 입력칸도 오답음·안내 없이 받지 않는다).
   - 바탕화면에 진입하는 즉시 `<room>:enter` 트리거를 해당 `focus`당 1회 전송합니다(릴리의 방은 `lily:enter`와 `main:enter` 중 먼저 온 쪽에서 입장 대사 한 번).
   - 아직 차례가 오지 않은 방의 로그인 화면을 터치하면 비아 로고 + `<room>:not-turn`(서버가 2부 전체에서 세어 세 번째까지만 말한다).
6. **음성 문서·필독 완료(2026-11-10 — 대사를 빠르게 건너뛰거나 메시지가 유실돼도 완료가 막히지 않게)**:
   - 음성 문서는 처음 열 때 한 번 재생 트리거를 보낸다. 재생이 시작되면(`audio.viz playing:true`) 1회용으로 굳고, 보냈는데 시작하지 않았으면 3초 뒤 다시 열 때 다시 보낸다.
   - 읽음이 되는 때: `audio.viz playing:false` 또는 그 음성의 대사 잠금 해제(`ui.lock false`, off보다 먼저 온다) 또는 재생이 시작된 뒤 재생 중이 아닐 때 문서를 닫을 때.
   - 대사 잠금이 걸린 채 서버 메시지가 잠금의 `ms`(없으면 5분, `BUSY_WATCHDOG_MS`) 동안 하나도 오지 않으면(중단된 시퀀스·유실된 해제) 스스로 풀고 재생 중이던 음성은 읽음으로 본다.
   - 음성 문서(재생 트리거가 있는 문서)는 `autoOpen`으로 자동으로 열지 않는다 — 노아 메모도 플레이어가 직접 연다. 노아 메모는 1부 `open`에서 음성이 시작된 뒤부터(그리고 추가 잠금 동안) 고정된다.

### 11.7 건너뛰기·리셋·디버그 (운영자 수동 이벤트)

건너뛰기는 7개만 있습니다: `skip.p1-safemode`, `skip.p1-lily`, `skip.tr-lever`, `skip.p2-start`, `skip.p2-security`(= 체크포인트 `p2-return`, 보안 파일 4610 입력 직전), `skip.end-love-v`, `skip.end-lever`. 엔딩 보기 2개: `skip.view-escape`(「엔딩 보기 — 탈출」)·`skip.view-planet`(「엔딩 보기 — 행성」) — `end-lever`로 맞춘 뒤 그 엔딩을 바로 돌린다(제한 시간 종료 뒤에도, Studio 간단 모드 빠른 실행). 그 밖에 `reset.all`(프롤로그 시작), `ev.end.finish`(세션 종료), `debug.on`·`debug.off`. 건너뛰기·리셋은 모든 방 기기와 힌트폰에 `ui.reset`을 보낸 뒤 체크포인트 state를 적용하고, `vars.debug`·`vars.leverAttached`는 그대로 둡니다. 도착 상태와 주의점은 `docs/debug-and-recovery.md` §4.

---

## 12. 힌트폰 관련 메모 (본 문서 범위 외)

- 힌트 코드에 같은 문제의 스토리카드가 붙어 있으면(`params.story`) 힌트폰은 카드를 먼저 보이고 「힌트 보기」로 힌트 1을 엽니다. 문제 16(레버)은 힌트 `LVER`(`hint.16-lever`, 단계 5개 — 4단계는 『행성·탈출』 로고 그림 — 와 정답, 2026-11-15)입니다(2026-11-14 `phone:lever-hint` 제거, 2026-11-15 코드만 추가). 메인 레버 화면(`main.lever`, `stage: 'final'`)에서 레버가 내려가기 전까지 `LeverScreen` 오른쪽 아래에 `LVER` 배지(`HintCodeSlot name="lever"`)를 클라이언트가 직접 겁니다. 전환부 레버(`transition`)·중단(`disabled`)에는 없습니다.
- 문제 1 본인 확인(`main.verify`, 누구 이름이든)에는 `VerifyScreen` 오른쪽 아래에 `SELF` 배지(`HintCodeSlot name="verify"`)를 클라이언트가 겁니다(실패 경고판이 뜨면 숨김). `SELF`는 `hint.01-verify`(스토리카드 1 → 「못 푸는 문제입니다. 다음 문제로 넘어가시죠.」, `answer: null`·단계 1개). 클라이맥스 LAST는 ALONE 제출 직후가 아니라 V를 끌 수 있게 된 뒤(`main.alone{mode:'love'}`의 stage가 `start`가 아닐 때 — `v-available`·`love-ready`)에만 뜹니다(2026-11-16). 메인 컴퓨터의 배지(NAME·SELF·WHOU·NONE·LAST·LVER)는 모두 화면 우하단 right 28 · bottom 28 · 너비 270px(2026-11-15).
- 태블릿 바탕화면에는 어느 방도 힌트 배지를 띄우지 않습니다(2026-11-15). 배지는 문제를 푸는 창 안에만 뜹니다: 알렉스 MIND(통신 기록 창·복구 암호창), 오펠리아 OPHE·HIDE·SGMT(보고서 암호 칸), 노아 CUBE(큐브 창), 에바 BELL(뇌파 장치 코드 단계 — 창 밖 화면 우하단, 에바 파랑), 메인 SECU(보안 파일 암호창). 공동 연구(SGMT) 배지와 암호 칸은 오펠리아 노랑이고, 배지의 꺾쇠·눈금과 HINT 글씨, 칸의 손 아이콘과 자물쇠 고리만 에바 파랑입니다(자물쇠 몸통은 노랑). 공동 연구 보고서의 왼쪽 위 제목 「공동 연구」는 노랑·파랑 반반, 첫 장 머리말은 '공동 연구' 글씨 없이 이름만 상징색(오펠리아 그린 노랑 · 에바 펠로노르 파랑)입니다.
- 힌트 코드·스토리카드·단계·정답은 힌트폰이 연결될 때 `phone:hint-data` → `phone.hints`로 한 번에 받아 기기에서 엽니다(2026-11-15 밤, `PHONE_HINTS`). 기기는 `phone:hint-used:<코드>`·`phone:hint-step:<코드>:<n>`·`phone:hint-answer:<코드>`·`phone:hint-wrong:<입력>`만 기다리지 않고 보냅니다(`docs/hintphone.md` §4.1). 코드를 넣어 열면 `phone:code-seen {codes}`(그 힌트의 코드·별칭)도 보내고, 서버 `ev.phone.code-seen`이 방 화면에 `hint.seen`을 보냅니다(2026-11-16 — 안 넣은 STORY 배지 반짝임).
- 진행 속도 경고(2026-11-21): 서버가 `phone.pace {kind, needMs}`를 보낸다 — 「방탈출 시작」에 `p1`(남은 50분 = 55분), 2부 방이 바뀌는 지점(알렉스 입장·MIND·HEAL·큐브·머리띠·4610)에 `room`(엔딩 레버까지 지난 팀 90%가 걸린 시간, `author.mjs` `PACE_NEED_MIN`), 세션 시작·건너뛰기에 끔(1부 이전 체크포인트는 `p1`), 연결 때(`ev.phone.hint-data`) 마지막 기준을 다시. 힌트폰은 남은 시간 ≤ needMs면 늦음 — `p1`은 1부 동안 매초, `room`은 받은 순간 한 번(같은 기준을 다시 받으면 다시 판단하지 않음). 전환부 시작(『행성·탈출』 실행)에 `hold` — 1부 매초 판단만 멈추고 늦음 아이콘은 그대로(1부 기준은 "55분에 아직 1부인 팀"). 늦어진 순간 중앙 창(테마색 모래시계·「진행도가 늦습니다. 이 속도라면 엔딩까지 보지 못할 수 있으니 주의해주세요.」·「확인」, 확인까지 2.5초마다 진동), 그 뒤 상태 줄 오른쪽 위 모래시계(누르면 창을 다시 연다), 이어서 늦으면 진동 없이 아이콘만, 따라잡으면 사라진다(`phone/build/player-adapter.js` PACE_*).
- 그 외의 모든 힌트폰 동작 및 계약은 `docs/hintphone.md` 명세를 그대로 따릅니다.
