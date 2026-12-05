# 행성·탈출 — 게임 화면 사이트 + UI 쇼케이스

React(Vite + Tailwind) 사이트 하나가 두 역할을 한다.

- **게임 화면**: URL에 `?room=main|lily|alex|ophelia|noah|eva`가 있으면 그 방 기기의 화면(`src/game/GameApp.tsx`). RoomKit **state**로 화면을 그리고, 사용자 조작은 **트리거**로만 서버에 보고한다. 기기 애셋의 `startWebsite`가 이 쿼리를 붙인다. 모든 방 화면은 `StageFrame`이 감싼다(아래 "화면 크기").
- **쇼케이스**: `?room=` 없이 `?debug=1`일 때만 화면·다이얼로그·컴포넌트를 RoomKit 없이 모아 보는 갤러리(`#/screens`, `#/dialogs`, `#/components`, 연출 테스트). `?debug=1`이 없으면 "기기 연결을 기다리고 있습니다."만 보인다.

힌트폰은 별도 프로젝트 `../phone/`(website `phone`, device `hintphone`)다.

문구 기준은 `docs/lines.md` > `docs/final_scenario.md` > 디자인 PDF > 코드다. 서버 계약은 `docs/component-spec.md` §11과 `docs/server-contract-changes.md`, 디버그·복구는 `docs/debug-and-recovery.md`.

## 구조

- `src/App.tsx` — `?room=`이면 `RoomKitProvider` + `StageFrame` + `GameApp`, 아니면(`?debug=1`) 쇼케이스.
- `src/game/types.ts` — `home` 상태 페이로드(`room`, `stage`, `current`, `focus`, `quest`, `panel`, `autoOpen`)와 인물 상수.
- `src/game/content.ts` — stage → 바탕화면 파일·구역·잠금(정답+해제 트리거)·필수 작업·완료 트리거·처음 열기/재생 트리거. stage 이름은 서버 `CK` 표와 일치해야 한다(`content.test.ts`가 서버 소스와 대조한다).
- `src/game/docText.ts`·`reportContent.ts`·`noahRecordContent.ts` — 문서 본문(문단 id는 서버의 낭독·음성 줄 표와 같다).
- `src/game/triggers.ts` — 정답표 `ANSWERS`, 정규화 비교, 메인 화면 트리거 상수.
- `src/game/GameApp.tsx` — `rk.state.name` → 화면, 메시지(`sys.message`·`ui.lock`·`ui.reset`·`audio.viz`·`fx`·`debug.set`) 처리, 연결 시 `client:sync`, `window.pe` 핸들러.
- `src/game/devtools.ts` — `window.pe` 복구 API(`rk device eval`용, 운영 빌드 포함).
- `src/debug.ts` — 디버그 모드 스토어(`useDebug`): `?debug=1` 또는 서버 `debug.set`.
- `src/components/screens|dialogs|ui|fx/` — 컴포넌트. 실제 파일과 명세 이름의 대응은 `docs/component-spec.md` §10.
  - 새로 생긴 것: `screens/MainDatabaseScreen.tsx`(메인 홈), `screens/mainParts.tsx`, `dialogs/BrainDeviceFile.tsx`(에바 ‘뇌파 장치’), `dialogs/ReportBinder.tsx`, `ui/StageFrame.tsx`, `ui/CodeBoxes.tsx`(글자 칸), `ui/Logo.tsx`, `ui/DeskArt.tsx`, `ui/UsagePanel.tsx`, `fx/ApprovalTransmitOverlay.tsx`.
- `src/design/` — CSS. `tokens.css`(색·폰트 토큰), `fonts.css`(@font-face), `main.css`(메인 컴퓨터 — main computer.pdf), `desk.css`(태블릿 로그인·바탕화면·문서 창 — tablet.pdf), `report.css`(보고서·‘뇌파 장치’ 바인더), `tablet.css`, `cube.css`, `vea-file.css`, `fx.css`(연출), `minimal.css`(PDF 밖 화면·디버그 버튼), `nasapunk.css`. `src/style.css`가 모두 불러온다.
- `src/assets/fonts/` — 서브셋 woff2(커밋한다), `src/assets/logo/planet-escape.svg`.
- `scripts/build-fonts.sh` (+ `font_extract.py`·`font_glyphs.py`·`font_otf2ttf.py`) — 폰트 서브셋 빌드.
- `src/showcase/` — 갤러리. `registry.ts`가 목록, `demos/`가 샘플 데이터 데모.

### state ↔ 화면

| state | 화면 | 페이로드 |
|---|---|---|
| `home` | 방 태블릿·릴리의 컴퓨터: 로그인 화면 → 바탕화면. 메인: 1부 안전 모드 링 → 메인 데이터베이스, 2부 메인 데이터베이스 | `room`, `stage`, `current`, `focus`, `quest`, `autoOpen`, 메인은 `panel` |
| `idle` | 꺼짐 / 로고 대기 / 암전 | `variant: off|logo|blackout` |
| `main.name` `main.verify` `main.project-id` | 메인 이름 입력·본인 확인·실행자 확인 | `main.verify`는 `person` |
| `main.alone` | ALONE 입력 / LOVE 장면 | `mode`, `stage` |
| `main.lever` | 레버 안내 | `armed`, `stage`, `attached`·`pos`(서버가 `vars.leverAttached`·`vars.leverPos`로 채운다) |
| `main.signal` | 행성 엔딩 송출 | — |

서버는 방마다 `stage` 문자열만 내려 준다(체크포인트 표, `tools/roomkit/author.mjs`의 `CK`). 그 stage에서 어떤 문서·구역이 보이고 잠겨 있는지, 정답이 무엇인지(`triggers.ts`의 `ANSWERS`), 무엇을 읽어야 완료인지(`required`)는 `content.ts`가 정한다. 사이트는 암호를 직접 검증해 정답일 때만 `unlockTrigger`를, 오답이면 `<room>:wrong`(서버 오답음)을 보내고, 필수 문서를 다 읽으면 `doneTrigger`를 보낸다. 서버는 이를 검증하지 않고 다음 체크포인트의 기기 상태를 적용한다. 폴더 창은 없고 로그인하면 파일이 모두 바탕화면에 뜬다. 1부 승인 코드는 로그인 화면의 글자 칸에 바로 넣는다. 음성 문서는 처음 열 때 `playTrigger`를 보내 서버가 대사를 재생하며 잠그고, 끝나면(`audio.viz` off) 읽음이 된다.

대사 재생 중 조작 차단은 서버 메시지 `ui.lock{locked}`로 한다. `fx` 메시지는 연출 지시이며 서버가 기다리는(waitUntilEnd) 연출은 핸들러의 Promise가 끝날 때 ack된다. 2부에는 `fx attention`(방치 하이라이트), 입력창을 닫으면 `<room>:input-closed`, 차례가 아닌 방을 누르면 `<room>:not-turn`.

### 디버그 모드

테스트 버튼(**정답 처리**, 레버 연결/연결 해제/아래로/위로)·개발용 토스트(`연출: …`)·`DEBUG` 배지는 디버그 모드에서만 보인다. 켜는 법: URL `?debug=1`(그 페이지만) 또는 운영자 수동 이벤트 `debug.on`(서버 `vars.debug`, 모든 방 기기 — 새로고침하면 `client:sync`로 다시 받는다). `오답 처리` 버튼은 없다. 기기가 꼬였을 때는 `window.pe`(`snapshot()`·`unlockUi()`·`ackFx()`·`resetUi()`·`solve()` …)를 `rk device eval`로 부른다 — `docs/debug-and-recovery.md`.

### 화면 크기

태블릿 해상도가 정해지지 않았으므로 고정 캔버스를 쓰지 않는다(가로 모드 전제). `StageFrame`이 뷰포트를 꽉 채우고 안의 논리 화면을 **높이 720, 폭 960–1560**(뷰포트 비율)으로 잡아 배율을 건다. 화면 CSS는 `--np-screen-w`·%·flex로 배치하고 폭 1280을 가정하지 않는다. 보고서 페이지 나누기는 그려진 장을 재서 계산한다.

### 폰트

`design/tokens.css`의 토큰만 쓴다: `--font-mono` D2Coding, `--font-ui` SUITE, `--font-hand-ophelia` 그리운 한글 고운, `--font-hand-noah` 교보손글씨 2022, `--font-hand-eva` 강원교육모두(Light/Bold), `--font-display` Bodoni Moda(큰 영문 이름, OFL — `OFL-BodoniModa.txt` 동봉). 화면 본문이나 대사(`docs/lines.md`·`final_scenario.md`·`author.mjs`)에 새 글자가 생기면 다시 만든다:

```sh
FONT_ZIP=~/Downloads/261110_fonts.zip scripts/build-fonts.sh   # 처음: zip을 fonts-src/(gitignore)에 풀고 서브셋
scripts/build-fonts.sh                                          # 이후: fonts-src/의 원본으로 다시 서브셋
```

fonttools·brotli가 필요하다(기본 `/Users/pch/miniconda3/bin`, `PY_BIN`으로 바꿀 수 있다). Bodoni Moda는 google/fonts에서 내려받는다.

## 명령

```sh
pnpm dev        # 개발 서버 (localhost:5173). 게임 화면: http://localhost:5173/?room=main, 쇼케이스: http://localhost:5173/?debug=1
pnpm typecheck && pnpm test && pnpm build   # 확인(빌드 결과에 woff2가 들어간다)
rk dev          # 프로젝트 루트에서: 테스트 세션 생성 후 Player에서 방 창 열기
rk deploy showcase  # 빌드·ZIP 업로드 (라이브 사이트를 덮어쓴다 — 사용자 확인 뒤에만)
```

## 새 화면·다이얼로그 추가

1. `src/components/…`에 컴포넌트 작성(props로만 동작, 서버 판단 없음). 테스트 버튼은 `debug` prop이 있을 때만 그린다.
2. `src/showcase/demos/`에 데모를 쓰고 `registry.ts`에 연결한다.
3. 게임에서 쓰려면 `GameApp.tsx`의 state 분기와 서버 state 애셋(`author.mjs`)을 함께 추가한다. 새 트리거·stage는 `content.test.ts`가 서버 소스와 대조한다.
4. `*.test.tsx` 추가.
