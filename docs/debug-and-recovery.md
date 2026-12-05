# 디버그 모드·레버·기기 복구 — 운영자·에이전트용 (2026-11-10, 레버 2026-11-11)

방탈출 진행 중 기기 화면이 꼬였을 때 들여다보고 고치는 방법을 모은다. 서버 정의는 `tools/roomkit/author.mjs`(머리말의 "디버그 모드"·"레버"·"서버 변수"), 클라이언트는 `site/src/debug.ts`(디버그 스토어), `site/src/game/devtools.ts`(`window.pe`), `site/src/game/GameApp.tsx`(핸들러)에 있다. 이번 개정의 서버 계약 전체는 `docs/server-contract-changes.md`.

**원칙 — 진행은 서버가 쥔다.** 기기 state·`vars`(체크포인트, 레버 연결, 디버그 플래그 …)의 원본은 서버다. 진행을 옮기거나 되돌릴 때는 건너뛰기(§4)와 `rk session trigger`를 먼저 쓴다. `window.pe`는 **이 기기의 로컬 UI**(로그인·열린 창·읽음 표시·대기 중인 연출)가 서버 상태와 어긋났을 때 맞추는 도구다. 라이브 세션에서는 플레이어가 방 안에 있으므로 읽기 전용 확인부터 하고, 바꿀 때는 하나씩, 사용자에게 무엇을 바꿀지 알린 뒤 한다(`.agents/skills/roomkit/references/website-eval.md` "Production sessions").

---

## 1. 디버그 모드

디버그 모드에서만 테스트 버튼·개발용 토스트·`DEBUG` 배지가 보인다. 실제 플레이 화면(디버그 꺼짐)에는 테스트 버튼이 하나도 없다.

### 1.1 켜고 끄기

| 방법 | 범위 | 새로고침 뒤 |
| --- | --- | --- |
| 운영자 수동 이벤트 **"디버그 모드 켜기"**(`debug.on`) / **"디버그 모드 끄기"**(`debug.off`) — Player 디버그 창·Studio의 수동 버튼, 또는 `rk session trigger <sessionId> debug.on --json` | 모든 방 기기 6대(main·lily·alex·ophelia·noah·eva). 힌트폰은 받지 않는다 | 유지(서버 `vars.debug`) |
| URL `?debug=1` | 그 페이지만(개발 서버에서만 — 배포 빌드에서는 게임 디버그를 켜지 않는다) | URL에 있는 동안 유지 |
| `window.pe.setDebug(true\|false)` | 그 기기만(서버·URL 값을 덮어쓴다). `setDebug(null)`이면 덮어쓰기를 풀고 URL·서버 값을 따른다 | 사라진다 |

쇼케이스(`?room=` 없는 페이지)는 `?debug=1`일 때만 열린다(서버 플래그와 무관). 그 밖에는 "기기 연결을 기다리고 있습니다."만 보인다.

### 1.2 서버 계약

- `vars.debug`: 세션 시작(`ev.sys.start`) 때 `false`. 건너뛰기·`reset.all`은 건드리지 않는다.
- `debug.on`(트리거 `debug:on`): `vars.debug = true` → 모든 방 기기에 메시지 `debug.set {on: true, text: '디버그 모드 켜짐'}` → 운영자 알림(NOTIFY). `debug.off`는 대칭(`{on: false, text: '디버그 모드 꺼짐'}`).
- 재동기화: 게임 페이지가 Helper에 처음 연결되면 트리거 `client:sync`를 한 번 보낸다 → `ev.sys.client-sync`(재진입 허용)가 모든 방 기기에 `debug.set {on: '{{vars.debug}}', text: ''}`를 다시 보낸다(멱등, 토스트 없음). 새로고침해도 디버그 모드가 유지되는 이유다. sessionStorage는 쓰지 않는다.
- 주의: `client:sync`는 페이지를 열 때 한 번뿐이다(서버와 잠깐 끊겼다 다시 붙을 때는 보내지 않고, RoomKit은 오프라인 기기에 놓친 메시지를 다시 보내지 않는다). 디버그를 켜고 끌 때 오프라인이던 기기는 `debug.on`/`debug.off`를 한 번 더 누르거나 그 기기를 새로고침(`rk device reload`)한다.
- 레버 버튼(디버그 모드와 별개): 운영자 수동 이벤트 **"레버 수동활성 ON"**(`lever.buttons.on`, 트리거 `lever:buttons-on`) / **"레버 수동활성 OFF"**(`lever.buttons.off`) — 실물 레버가 고장 났을 때 쓴다 → `vars.leverButtons` → 메인에 `lever.buttons {on}`. 켜면 메인 레버 화면 오른쪽에 **끌어 움직이는 레버**가 생기고 "연결됨"으로 보인다(손잡이를 위·중립·아래로 끌어 놓으면 `lever:up`/`lever:mid`/`lever:down`, 손잡이는 서버 위치 `pos`를 따른다). 세션 시작 때 꺼짐, 건너뛰기·리셋은 그대로 두고 `client:sync` 때 다시 보낸다. 디버그 모드와는 상관없다.
- 메시지 `debug.set {on, text?}`: `on`은 boolean이거나 보간된 문자열(`'true'`/`'false'`). 클라이언트는 `true`·`'true'`를 참으로 받고, `text`가 있으면 토스트(2.4초). `ui.reset`으로는 지워지지 않는다.
- 클라이언트 판정(`debug.ts`): `debug = 로컬 덮어쓰기 ?? (서버 플래그 || (개발 빌드 && ?debug=1))`.

### 1.3 디버그 모드에서 보이는 것

- 화면 오른쪽 위 빨간 **`DEBUG`** 배지(`data-testid="debug-badge"`), 게임 루트의 `data-debug` 속성.
- 개발용 토스트: 화면 연출이 없는 awaited 연출의 이름(`연출: <fx 이름>` — 2.5초 뒤 ack), `vea-open (비아가 파일을 연다)` 등. 디버그가 꺼져 있으면 같은 연출이 토스트 없이 시간만 지나 ack된다.
- 테스트 버튼(점선 빨간 테두리 `.mn-debug`, `aria-label="테스트 버튼"`). 버튼은 실제 입력과 같은 코드 경로로 정답을 넣는다(트리거 이름·읽음 표시·한 번만 보내기 규칙이 같다). **`오답 처리` 버튼은 없다.**

| 화면 | 버튼 | 하는 일 |
| --- | --- | --- |
| 로그인 화면의 1부 승인 코드 칸(알렉스·오펠리아·노아·에바·릴리) | 정답 처리 | 그 방 승인 코드 정답(`<room>:approved` 등) |
| 암호 입력창(문서 잠금·알렉스 잠금 줄·메인 보안 파일) | 정답 처리 | 그 잠금의 해제 트리거 |
| 오펠리아 보고서 입력칸 | 지금 stage에서 통하는 정답마다 한 개(끝없는탐구·최적해·HEAL) | 그 정답을 넣은 것과 같다 |
| 노아 큐브 프로그램 | 정답 처리 | `noah:record2-opened`(2부 차례일 때만 눌린다) |
| 에바 ‘뇌파 장치’ 파일(`p2-device`·`p2-button`) | 강제 실행 | 낭독 중이라 버튼이 꺼져 있어도 ‘뇌파 장치 실행’을 누른 것과 같다(`eva:device-button`) |
| 에바 뇌파 코드 입력 | 정답 처리 | `eva:device-ok` |
| 이름 입력(프롤로그·전환부) | 정답 처리: 릴리 / 정답 처리: 에바 | `main:name:lily` / `main:name2-ok` |
| 본인 확인(프롤로그) | 넘기기 | 10초를 기다리지 않고 바로 실패 처리(이 화면은 설계상 항상 실패) |
| 실행자 확인(전환부 다른 이름) | 넘기기 | 이름 입력으로 돌아간다 |
| ALONE(전환부) | ALONE 정답 처리 | `main:alone-ok` |
| LOVE(클라이맥스, `v-available`에서만) | LOVE 완성 | `main:love-complete` |
| LOVE(클라이맥스, `love-ready`에서만) | LOVE 입력(엔터) | `main:love-submit` |
| 레버 화면 | 레버 연결 · 레버 연결 해제 · 레버 아래로 · 레버 위로 · 레버 중립(아래·위·중립은 `armed`일 때만) | `lever:attached` · `lever:detached` · `lever:down` · `lever:up` · `lever:mid`(§2) |

---

## 2. 레버

실물 레버는 RoomKit 기기 `lever`(코드 `lever`)다. `lever/reader.mjs`가 ESP32(`lever/switch.py`)의 시리얼 줄을 읽어 `@roomkit/client`로 서버에 직접 붙는다(Player·웹사이트 없음, §2.4). 디버그 버튼(§1.3)과 `window.pe.lever()`도 **같은 트리거**를 보낸다. 연결·위치 표시는 클라이언트가 정하지 않는다 — 서버 state가 바꾼다. "지금 레버 차례인가"도 서버가 본다(레버 기기는 본 것을 그대로 보낸다).

### 2.1 state와 변수

- state `main.lever {armed: boolean, stage: 'transition'|'disabled'|'final', attached: boolean, pos: 'up'|'mid'|'down'}`. `attached`·`pos`는 서버가 `'{{vars.leverAttached}}'`·`'{{vars.leverPos}}'`로 채운다. 재접속하면 state가 다시 오므로 표시도 그대로 돌아온다(별도 메시지 없음).
- `vars.leverAttached`: 연결 여부. 건너뛰기·리셋·세션 시작은 그대로 둔다(세션 시작과 동시에 온 연결 보고를 덮어쓰지 않는다 — 값이 없으면 `false`).
- `vars.leverPos`: 레버 위치. 세션 시작·건너뛰기·리셋·분리 때 `'mid'`.
- `vars.leverView`(메인이 레버 화면일 때 그 stage, 아니면 `''`)·`vars.leverArmed`: 레버 이벤트가 레버 화면을 다시 그릴 때 쓴다.
- `vars.transitionLeverReady`: 전환부 레버 안내 구간. `vars.leverStage`(0~6)·`leverDone`·`leverWait`: 엔딩 레버 앞 대기.

### 2.2 이벤트

| 트리거 | 서버 동작 |
| --- | --- |
| `lever:attached` | 이미 연결이면 아무것도 하지 않는다(멱등). 아니면 `leverAttached = true` → 메인이 레버 화면이면 `main.lever`를 다시 보낸다(`ev.lever.sync`) → 전환부 안내 중이면 "레버 연결이 확인되었습니다."(8-08) → "최종 제어 레버를 아래로 내려 주십시오."(8-09) → 운영자 알림 |
| `lever:detached` | 이미 분리면 아무것도 하지 않는다(멱등). 아니면 `leverAttached = false`·`leverPos = 'mid'` → 레버 화면 다시 보내기 → 알림. 엔딩 레버 대기 중(레버 화면 `final`, 아직 움직이지 않음)이면 "레버를 연결해 주십시오."를 한 번. 전환부 안내 중이면 10초 반복 안내(8-07)가 다시 나온다 |
| `lever:down` | 위치 표시 `down`(+ 연결된 것으로 적는다). 전환부: 안내 구간(`transitionLeverReady`)이면 중단 연출(화면 멈춤 → 비아 등장 → 2부). 엔딩: 레버 화면이 `final`이면 탈출 엔딩(한 번만). 그 밖(차례가 아닐 때)에는 진행하지 않는다 |
| `lever:up` | 위치 표시 `up`(+ 연결된 것으로 적는다). 전환부: 안내 구간이면 8-09를 다시(진행하지 않는다). 엔딩: 레버 화면이 `final`이면 행성 엔딩(한 번만). 그 밖에는 진행하지 않는다 |
| `lever:mid` | 위치 표시 `mid`만(레버가 스프링으로 돌아왔다) |

전환부 안내는 ALONE 정답(또는 `skip.tr-lever`) 때 시작한다: 이미 연결돼 있으면 8-08 → 8-09, 아니면 10초마다 "레버를 연결해 주십시오."(8-07). 엔딩 대기는 LOVE 완성 뒤 최종 대사가 끝나면(또는 `skip.end-lever`) 시작하고 20초 간격으로 6단계가 흐른다(`ev.lever.auto`). 레버 화면이 `final`로 바뀐 뒤에는 최종 대사 도중에 당겨도 엔딩이 시작된다(대기 단계는 시작하지 않는다).

경우별 정리:

| 상황 | 결과 |
| --- | --- |
| 차례가 아닐 때 꽂는다 | `leverAttached`만 바뀐다(대사 없음). 전환부 안내가 시작되면 바로 8-08 → 8-09 |
| 차례가 아닐 때 뽑는다 | `leverAttached`만 바뀐다(대사 없음) |
| 연결 보고 없이 당김 트리거가 온다(디버그·수동) | 실물로는 있을 수 없다 — 연결된 것으로 보고 그대로 진행한다 |
| 차례가 아닐 때 당긴다 | 무시(위치 표시만). 엔딩 페이즈의 고백·LOVE 장면도 차례가 아니다 |
| 엔딩이 시작된 뒤 다시 당긴다 | 무시(`leverDone`) |
| 당긴 채로 차례가 된다 | 진행하지 않는다 — 놓았다가 다시 당겨야 한다(트리거는 당기는 순간 한 번만 온다) |

### 2.3 화면

- `LeverScreen`: 상태 문구, 레버 위치 표시(위·중립·아래), 연결 칩(**연결됨** / **연결 안 됨**)과 안내 한 줄(**레버 연결이 확인되었습니다.** / **레버를 연결해 주십시오.**).
- 연결 칩은 `payload.attached`가 `true` 또는 `'true'`일 때만 연결로, 위치 표시는 `payload.pos`가 `'up'`·`'down'`일 때만 그쪽으로 그린다(없으면 중립). 로컬 상태는 없다 — 디버그 버튼·`pe.lever()`를 눌러도 서버가 state를 다시 보내야 바뀐다.

### 2.4 실물 레버 기기 — `lever/reader.mjs`

`rk dev`와 함께 뜨지 않는다. 레버가 USB로 꽂히는 컴퓨터에서 직접 실행한다. 운영 메인 PC에서는 `lever/setup-main-pc.bat`(한 번)이 예약 작업 `LeverReader`로 `lever/run-forever.bat`(죽으면 3초 뒤 다시 켜는 루프)을 로그인 때 띄우고, 레버 창을 닫았으면 바탕화면 「레버 켜기」(`lever/start-lever.bat`)로 다시 켠다(`docs/operator-guide.md` 2.1).

```sh
cd lever && pnpm install
node reader.mjs                 # 운영: 기기 코드 lever(세션이 없으면 생길 때까지 기다린다)
node reader.mjs rk-xxxx         # 테스트 세션: 그 세션이 lever 기기에 발급한 코드
node reader.mjs --no-serial     # 하드웨어 없이 수동 입력만
# 옵션: --port <시리얼 포트>  --server <url>(기본 roomkit.json의 server)  --verbose
```

- **꽂힘 = USB 시리얼 포트가 잡힘**(`lever:attached`), **뽑힘 = 포트가 사라짐**(`lever:detached`).
- **D32 = 아래쪽 스위치**(ON이면 `lever:down`), **D33 = 위쪽 스위치**(ON이면 `lever:up`), 둘 다 OFF로 돌아오면 `lever:mid`. 위치가 바뀌는 순간 한 번만 보낸다. 40ms 디바운스, 둘 다 ON·깨진 줄은 무시.
- 꽂힌 뒤 3초 안의 첫 보고는 기준 위치로만 삼는다(당긴 채 꽂아도 당김이 아니다).
- 서버에 (재)접속하거나 세션이 진행 중이 되면 현재 연결 상태(+ 중립이면 `lever:mid`)를 한 번 다시 보낸다. 당김은 다시 보내지 않고, 서버와 끊긴 동안의 당김은 버린다(콘솔에 `offline, dropped`).
- 실행 중 콘솔 입력(디버깅 — 실물과 같은 경로): `attach`(a·연결) · `detach`(d·해제) · `down`(dn·내림) · `up`(u·올림) · `mid`(m·중립) · `status` · `sync` · `help` · `quit`. `down`·`up`은 1초 뒤 스스로 중립으로 돌아온다.
- Windows에서는 포트가 열려 있는 동안 20ms 무동작 타이머로 이벤트 루프를 깨워 둔다. 없으면 serialport의 읽기 깨우기가 잠든 루프를 깨우지 못해 당김이 8~30초 늦게 한꺼번에 들어온다(소켓 ping 때 풀림).
- 상태 기계는 `lever/logic.mjs`(검증 `cd lever && pnpm test`). 펌웨어는 `lever/switch.py`(`mpremote … cp switch.py :main.py`).
- 테스트 세션에서 lever 코드 얻기: `rk session create --json`(모든 기기에 코드 발급) 뒤 `rk session get <id> --json | jq '.testDeviceCodes'`. `rk dev`는 `roomkit.json`의 `test.devices`에만 코드를 발급하므로 lever가 필요하면 `rk dev --devices main,…,lever`.

---

## 3. `window.pe` 복구 API

게임 페이지(`?room=…`)는 운영 빌드에서도 `window.pe`를 설치한다(`devtools.ts`의 `installPe`; GameApp이 렌더마다 핸들러를 갈아 끼우고 마운트할 때 한 번 설치). `rk device eval`로 부른다. 쇼케이스·대기 화면에는 없다.

### 3.1 반환 형식

- 모든 반환값은 JSON이다.
- `snapshot()`은 `PeSnapshot`(아래)을, 게임 화면이 아직 없으면 `{ok: false, error}`를 돌려준다.
- 바꾸는 메서드는 `flushSync`로 바로 다시 그린 뒤의 snapshot에 `ok`를 붙여 돌려준다: `PeSnapshot & {ok: boolean}`. `ok: false`는 "지금 상태에서는 할 수 없었다"(아무것도 바뀌지 않았거나 일부만). 예외가 나면 `{ok: false, error: '<메시지>'}`.

`PeSnapshot` 필드:

| 필드 | 뜻 |
| --- | --- |
| `room` | 이 기기(`main`·`lily`·`alex`·`ophelia`·`noah`·`eva`) |
| `state` | `{name, payload}` — 서버 state 그대로 |
| `stage` · `focus` · `focused` · `part2` | `home.stage`(홈이 아니면 `''`) · `home.focus` · 이 방이 2부 조사 차례인가 · stage가 `p2…`인가 |
| `power` | `'off'`·`'booting'`·`'on'` |
| `loggedIn` · `loginMode` · `showHome` | 로그인 여부 · `password`/`direct`/`not-turn`/`extra-locked`/`disabled` · 바탕화면이 보이는가 |
| `busy` | 대사 잠금(`ui.lock`) 중 — "대사 재생 중" 덮개가 화면을 막는다 |
| `doc` · `password` · `transmitOpen` · `deviceFile` | 열린 문서 id · 열린 암호창(`code:<id>`) · 에바 ‘뇌파 장치’(파일·뇌파 전송 화면)가 열렸는가 · ‘뇌파 장치’ 파일(`BrainDeviceFile`)이 그려져 있는가 |
| `messages` | 쌓인 시스템 메시지(맨 앞이 지금 떠 있는 것) |
| `read` | 읽은 문서·끝낸 입력(`code:<id>`) |
| `debug` | 디버그 모드 |
| `lever` | `{attached, armed, pos}` — 모두 서버 state `main.lever`(pos가 없으면 `mid`) |
| `renamed` · `heartbeat` · `transmitStep` · `loveStep` · `inputLocked` · `attention` · `toast` | 이름 치환 적용 · 심장박동 펄스(`off`/`beat`/`slow`) · 뇌파 전송 화면 단계(`code`/`ready`/`running`/`done`, 그 화면이 없는 stage면 `null`) · LOVE 글자 단계 · LOVE 입력 차단 · 하이라이트 대상(`fx attention`) · 떠 있는 토스트 |
| `pending` | 서버가 ack를 기다리는 연출: `reading`(낭독 강조 배치) · `vea`(비아 커서) · `reveal`(doc-reveal) · `ring`(링 연출) · `love`(LOVE 글자) · `shutdown` · `montage`(이름 치환) + 클라이언트 연출 `approval`(1부 승인 코드 전송 오버레이 — 끝나면 `<room>:p1-done`을 보낸다) |
| `pendingTimed` | 시간으로 끝나는 awaited 연출(자리 표시·`comm-restore`·`flatline`) 개수 |
| `veaHold` · `namePrompt` · `safeModeFx` | `fx orange-v` 뒤 남아 있는 주황 V(`orange-v-clear`·2부 state까지) · 프롤로그 이름 칸(`wait` 이름 안내 대사를 기다림 / `speaking` 대사 중 / `ready` 칸이 보임) · 경고 → 안전 모드 전환 겹침(메인) |
| `readOnly` | 2부 조사가 끝난 방(`p2-done`·`p2-joint-done`)을 차례가 아닐 때 읽기 전용으로 둘러보는 중 — 트리거를 보내지 않는다 |
| `voice` | 음성 문서(구역은 `<문서>#<구역>`)의 재생 상태: `sent`(트리거만 보냄 — 재생이 시작되지 않았으면 3초 뒤 다시 열 때 다시 보낸다) · `playing` · `done`(읽음) |

### 3.2 메서드

| 메서드 | 반환 | 하는 일 | 서버에 가는 것 |
| --- | --- | --- | --- |
| `help()` | `Record<string, string>` | 메서드 설명 목록 | 없음 |
| `snapshot()` | `PeSnapshot` \| `{ok:false, error}` | 화면 상태 | 없음 |
| `setDebug(on = true)` | `PeResult` | 이 기기만 디버그 켜기/끄기. `null`이면 덮어쓰기 해제 | 없음(전 기기는 `debug.on`/`debug.off`) |
| `resetUi()` | `PeResult` | 서버 `ui.reset`과 같다: 로그아웃, 열린 창·메시지·토스트·하이라이트 닫기, 읽음·"한 번만 보낸" 기록 비우기, 대기 중 연출 모두 풀기(ack), 자동 열기 다시 돌리기. 디버그 모드는 그대로 | 대기 중이던 awaited 연출의 ack |
| `unlockUi()` | `PeResult` | 대사 잠금을 푼다(`ui.lock {locked:false}`와 같다) + 낭독 강조 대기 해제 | 기다리던 `read-highlight` ack |
| `closeDialogs()` | `PeResult` | 문서·암호창·시스템 메시지·‘뇌파 장치’ 화면·차례 아님 비아 표시를 닫는다(읽음 처리·트리거 없음 — 2부 `input-closed`도 보내지 않는다). 비아 커서(`vea-open`) 대기는 끝낸다 | 기다리던 `vea-open` ack |
| `ackFx()` | `PeResult` | 서버가 기다리는 연출을 전부 끝낸 것으로 응답하고(`reading`·`vea`·`reveal`·`ring`·`love`·`shutdown`·`montage`·시간 연출) 연출 레이어·토스트를 지운다. `approval`은 건드리지 않는다 | 대기 중이던 ack 전부 |
| `clearFx()` | `PeResult` | 화면에 남은 연출(글리치·멈춤·플래시·남아 있는 주황 V·로그인 전환·대기/꺼짐 전환·안전 모드 전환·차례 아님 표시·링 연출·송출 강조·심장박동·하이라이트·토스트·통신 기록 줄 드러내기)을 지운다. 연출 레이어의 `freeze`·`orange-v` 대기만 풀리고 나머지 대기는 그대로(→ `ackFx`) | 그 두 연출의 ack |
| `openDoc(id)` | `PeResult` | 바탕화면 문서를 연다. `transmit`이면 에바 ‘뇌파 장치’. 잠긴 문서·실행 파일·아직 열 수 없는 파일·이 stage에 없는 id는 `ok:false`. 바탕화면이 보여야(`showHome`) 화면에 나타난다 | 처음 여는 음성 문서면 `playTrigger`(**대사 재생·잠금이 시작된다**), `openTrigger`가 있으면 그것(한 번) |
| `markRead(id)` | `PeResult` | 읽음으로 표시(문서 id 또는 `code:<id>`) | 필수 항목이 다 차면 그 체크포인트의 완료 트리거(1부는 승인 전송 오버레이 뒤) |
| `setLogin(on = true)` | `PeResult` | 로그인 상태를 바꾼다(바탕화면 ↔ 로그인 화면) | 2부 조사 차례 방이면 처음 바탕화면에 들어갈 때 `<room>:enter`(입장 대사) |
| `setPower('on'\|'off')` | `PeResult` | 전원 화면을 부팅 연출 없이 바꾼다. 다른 값은 `ok:false` | 없음 |
| `lever(action)` | `PeResult` | `'attached'`·`'detached'`·`'down'`·`'up'`·`'mid'` — 실물 레버·디버그 버튼과 같은 트리거. 연결·위치 표시는 서버가 state를 다시 보내야 바뀐다(반환된 snapshot에는 아직 없다). 다른 값은 `ok:false` | `lever:<action>` |
| `trigger(name, payload?)` | `PeResult` | 서버에 트리거를 그대로 보낸다(이 기기가 보낸 것으로) | `name` |
| `solve(target?)` | `PeResult` | 지금 걸린 입력을 정답 처리한다(디버그 버튼과 같은 경로). 아래 표 | 그 입력의 정답 트리거 |

`solve()` 인자 없이 부르면 화면에서 대상을 고른다: 열린 암호창 → (홈에서) 로그인 화면이면 로그인 → 메인 `p2-security-ready`면 보안 파일 → 뇌파 코드 단계 → 에바 `p2-button`이면 ‘뇌파 장치’ 버튼 → 열린 문서의 잠금 줄 → 열린 보고서 입력칸 → 열린 큐브 → (메인 전용 화면) 이름·본인 확인·ALONE/LOVE. 고를 것이 없으면 `ok:false`.

| `target` | 조건 | 보내는 트리거 |
| --- | --- | --- |
| `'password'` | 암호창이 열려 있다(2부는 조사 차례일 때만) | 그 잠금의 해제 트리거 |
| `'restore'` | 잠금 줄이 있는 문서(알렉스 통신 기록)가 열려 있다 | `alex:comm2-opened` |
| `'login'` | 홈 state, 로그인 화면, 대사 중 아님 | `direct`면 로그인만(2부면 이어서 `<room>:enter`), `password`면 그 방 1부 승인 코드 해제 트리거 |
| `'report'` | 오펠리아, 지금 stage에서 통하는 정답이 있다 | 첫 정답의 트리거(`ophelia:private-opened`·`hidden-*`·`joint-opened` …) |
| `'cube'` | 노아 `p2-locked`, 조사 차례 | `noah:record2-opened` |
| `'security'` | 메인, 보안 파일 잠금이 있는 stage(`p2-security-ready`), 조사 차례(`focus:'main'`) | `main:security-ok` |
| `'device'` | 에바 `p2-button`(낭독 중이면 `p2-device`도), 조사 차례 | `eva:device-button` |
| `'transmit'` | 뇌파 코드 단계, 대사 중 아님 | `eva:device-ok` |
| `'name'` | `main.name` / `main.project-id`, 대사 중 아님 | `main:name:lily` / `main:name2-ok` |
| `'verify'` | `main.verify` | `main:verify-failed:<person>` |
| `'alone'` | `main.alone {mode:'alone'}` | `main:alone-ok` |
| `'love'` | `main.alone {mode:'love', stage:'v-available'}` | `main:love-complete` |

### 3.3 에이전트용 레시피

**0. 세션·기기 찾기**

```sh
rk session list --active --json                                  # 지금 세션 id
rk device status --session <id> --wait-ready --json              # online·windows(1이어야 한다)·helperVersion·ready
```

**1. 들여다보기(읽기 전용)**

```sh
rk device eval alex --session <id> --script 'return window.pe ? window.pe.snapshot() : { error: "no window.pe" }' --focus --screenshot /tmp/alex-1.jpg --json
```

결과의 `screenshot.path`를 이미지 읽기 도구로 연다(파일 이름만으로는 확인한 것이 아니다). 서버 쪽과 대조한다:

```sh
rk session get <id> --json | jq '{state, phaseId, vars: .vars | {debug, leverAttached, leverView, leverStage, leverDone}}'
rk session runs <id> --json          # 실행 중인 런 — awaited 메시지·대사에 멈춰 있는가
rk device logs alex --session <id> --tail 100 --level warn
```

필드만 보고 싶으면 `--script 'const s = window.pe.snapshot(); return { stage: s.stage, busy: s.busy, pending: s.pending, doc: s.doc, loggedIn: s.loggedIn }'`.

**2. 흔한 증상과 처리**

| 증상 | 확인 | 처리 |
| --- | --- | --- |
| 화면이 "대사 재생 중" 덮개로 계속 막혀 있다 | `busy: true`인데 `rk session runs`에 그 방 대사가 없다 | `window.pe.unlockUi()`. 그대로 두어도 서버 메시지가 5분 동안 없으면 스스로 풀린다(재생 중이던 음성 문서는 읽음으로 — `BUSY_WATCHDOG_MS`) |
| 1부 파일을 다 봤는데 승인 전송이 안 된다 | `read`에 빠진 필독 id, `voice` | 음성 문서가 `sent`면 재생이 시작되지 않은 것 — 문서를 닫았다가 다시 열면 재생을 다시 요청한다. `playing`인 채 멈췄으면 `window.pe.unlockUi()` 뒤 문서를 닫으면 읽음. 그래도 안 되면 `window.pe.markRead('<id>')` |
| 다음 대사·화면이 오지 않는다(시퀀스가 연출을 기다림) | `rk session runs`가 그 기기의 `fx`(waitUntilEnd)에 멈춰 있고 snapshot `pending`이 비어 있지 않다 | `window.pe.ackFx()`. 서버 쪽으로는 `rk session skip <id> <runId>`(그 항목만 건너뛴다) |
| 연출 잔상(글리치·플래시·심장박동·하이라이트)이 남아 있다 | `pending`은 비어 있다 | `window.pe.clearFx()` |
| 로그인·열린 창·읽음 표시가 서버 stage와 맞지 않는다 | `stage`·`loginMode`·`doc`·`read` | 가볍게는 `window.pe.closeDialogs()` 또는 `setLogin(true\|false)`, 전부 비우려면 `window.pe.resetUi()` |
| 비아가 열어야 할 문서가 안 열렸다 | `showHome`·`doc` | `window.pe.setLogin(true)` 뒤 `window.pe.openDoc('comm')` 등. 음성 문서는 처음 열면 재생이 시작된다는 점에 주의 |
| 소품·입력이 고장 나 암호를 넣을 수 없다 | `password`·`doc`·`stage` | `window.pe.solve()`(또는 `solve('report')` 등). 로컬 읽음 표시까지 맞으므로 `rk session trigger --name`보다 낫다 |
| 레버가 고장 났거나 연결 표시가 틀렸다 | `lever`, 서버 `vars.leverAttached`·`leverPos`, 레버 기기(`rk device status`의 `lever`)와 `lever/reader.mjs` 콘솔 | reader 콘솔에 `sync`(연결 상태 재전송) 또는 `down`/`up`. reader 없이: `rk session trigger <id> --name lever:down`(연결 보고 없이도 진행한다) 또는 `window.pe.lever('down'\|'up')` |
| 이 기기에서만 테스트 버튼이 필요하다 | `debug` | `window.pe.setDebug(true)`(새로고침하면 사라진다) |
| 페이지가 굳었다·eval이 timeout | `rk device logs`, `rk device screenshot` | `rk device reload <device> --session <id> --wait-ready` — 서버가 state를 다시 보내고(메시지는 다시 보내지 않는다) 페이지가 `client:sync`로 디버그 플래그를 다시 받는다. 로컬 UI(로그인·읽음)는 처음부터 |

바꾼 뒤에는 반환된 snapshot과 새 스크린샷(`--screenshot /tmp/alex-2.jpg`)으로 확인한다.

**3. 진행을 옮겨야 할 때 — `pe`가 아니라 서버로**

- 다른 체크포인트로: 건너뛰기(§4) `rk session trigger <id> skip.p2-start --json`.
- 기기 트리거가 서버에 닿지 않았을 때: `rk session trigger <id> --name <트리거> [--payload '{…}']`(기기가 보낸 것과 같다). 응답의 `started`·`runId` 또는 `reason`을 읽는다.
- 이미 실행된 이벤트를 다시: `rk session trigger <id> <eventKey> --force`.
- 멈춘 런: `rk session skip <id> <runId>`(그 항목만) / `rk session abort <id> <runId>`(나머지 취소).

### 3.4 eval 주의

- 스크립트는 **async 함수 본문**이다. `return`이 없으면 `null`이 온다(`--script 'window.pe.snapshot()'` ✗ → `'return window.pe.snapshot()'`). 여러 줄이면 `--file`을 쓴다.
- 반환은 JSON 값만(직렬화 한도 32,000자). `pe`는 평범한 객체를 돌려주므로 그대로 `return`하면 된다. 길면 필요한 필드만 고른다.
- 기본 timeout은 10초(100~60,000ms). `pe` 메서드는 동기라 바로 끝난다 — 긴 `await`을 넣지 않는다.
- **바꾸는 호출은 자동으로 다시 보내지 않는다.** `timeout`·`page_gone`·응답 유실이면 이미 실행됐을 수 있다. `snapshot()`·`rk device screenshot`·`rk device logs`로 먼저 확인하고, 페이지가 굳었으면 `rk device reload --wait-ready` 뒤에 다시 본다.
- 기기마다 Player 창이 **하나**여야 한다(`multiple windows` 409 → 중복 창을 닫는다). `rk device status`의 `windows`로 확인.
- 가상 기기(`rk device connect`, `playthrough.sh`·`skips.sh`)는 웹사이트를 그리지 않아 eval할 수 없다. Player 창과 같은 코드로 가상 기기를 연결하지 않는다.
- `--screenshot`은 창이 보여야 한다 — `--focus`를 붙이고, 복잡한 화면은 `.jpg`, 단계마다 새 경로(또는 `--overwrite`).
- 라이브(운영) 세션에서 eval은 실제 게임을 바꾼다. 읽기 전용 확인 → 사용자에게 바꿀 내용 알림 → 한 번 실행 → 스크린샷 확인 순서를 지킨다.
- 바꾸는 메서드는 `flushSync`를 쓰므로 React 렌더 중에는 부르지 않는다(eval·콘솔에서는 문제없다).

---

## 4. 건너뛰기·리셋·종료

서버에는 아래 9개 수동 이벤트(+ 디버그 2개)만 있다. Player 디버그 창·Studio의 "건너뛰기 — …" 버튼, 또는 `rk session trigger <id> <이벤트 키> --json`으로 실행한다.

| 이벤트 키 | 표시 이름 | 적용 체크포인트 | 도착하는 상태 |
| --- | --- | --- | --- |
| `skip.p1-safemode` | 1부 안전 모드 시작 | `p1-safemode` | 메인: 안전 모드 링(`home safemode`, 알렉스 차례). 네 태블릿·릴리의 컴퓨터: 로그인 화면(`locked`). 힌트폰: 릴리 안내 "알렉스의 승인 확보" |
| `skip.p1-lily` | 1부 릴리 폴더 확인·메인 DB 열림 | `p1-lily` | 메인: `home db-ready`(사슬이 풀리고 중앙 계정이 빛난다 — 누르면 메인 데이터베이스, 『행성·탈출』 실행 가능). 알렉스 `done`·오펠리아 `hidden-done`·노아 `extra-cleared`·에바 `done`·릴리 `done` |
| `skip.tr-lever` | 전환부 레버 안내 | `tr-lever` | 메인: `main.lever {armed:true, stage:'transition', attached:<vars.leverAttached>}`. 다른 컴퓨터: 로고 대기. 이어서 레버 안내 시작(연결돼 있으면 8-08 → 8-09, 아니면 10초마다 8-07) |
| `skip.p2-start` | 2부 시작 | `p2-start` | 메인: `home p2`(메인 데이터베이스, 파일은 "아직 아니야."). 알렉스 `p2-locked`(조사 차례)·오펠리아 `p2-joint-locked`·노아 `p2-locked`·에바 `p2`·릴리 `p2-locked`. 힌트폰: 비아 |
| `skip.p2-security` | 2부 보안 파일 입력 직전(오펠리아 복귀 직후) | **`p2-return`** | 메인: `home p2-security-ready`(`focus:'main'`) — 메인 데이터베이스의 보안 파일 ‘진짜진짜 기밀정보_릴리’만 열리고 4610을 받는다. 릴리의 컴퓨터 `p2-locked`(`focus:'lily'`), 알렉스·노아·에바 `p2-done`, 오펠리아 `p2-joint-done`. 입장 대사(14-01~06)는 아직 — 메인이나 릴리의 컴퓨터를 처음 만지면 나온다. 4610(`main:security-ok`)을 넣으면 고백 → 이름 치환 → LOVE 화면 |
| `skip.end-love-v` | 클라이맥스 V 등장(LOVE 완성 대기) | `end-love-v` | 메인: `main.alone {mode:'love', stage:'v-available'}` — LONE·회색 N·드래그할 수 있는 주황 V |
| `skip.end-lever` | 엔딩 레버 활성(최종 선택 대기) | `end-lever` | 메인: `main.lever {armed:true, stage:'final', attached}`. 레버 대기 자동 진행(20초 간격 6단계) 시작. 엔딩은 레버가 연결돼 있어야 시작된다 |
| `skip.view-escape` | 엔딩 보기 — 탈출 | `end-lever` → 탈출 엔딩 | `end-lever`로 맞춘 뒤(자동 진행 없음) 레버를 내린 것처럼 `ev.lever.down.ending`을 돌린다. 제한 시간 종료(암전) 뒤에도 쓴다 — timeUp·덮개를 푼다. Studio 간단 모드 빠른 실행에도 있다 |
| `skip.view-planet` | 엔딩 보기 — 행성 | `end-lever` → 행성 엔딩 | 같은 방식으로 `ev.lever.up.ending`(레버 올림) |
| `reset.all` | 전체 리셋(프롤로그 시작) | `prologue-start` | 메인: `main.name`(꺼진 화면 — 건드리면 켜진다). 다른 컴퓨터: 꺼짐. 힌트폰: 잠금 화면. 보너스 패턴 성공 기록도 지운다 |
| `ev.end.finish` | 엔딩 — 세션 종료 | — | BGM을 멈추고 세션 종료(어느 엔딩이든 성공) |

건너뛰기·리셋 공통 순서(`checkpointSeq`): 페이즈 설정 → 모든 방 기기 대사 잠금 해제·대사 중단 → 메인 BGM 중단 → 모든 방 기기와 힌트폰에 `ui.reset` → 진행 변수 초기화(전환부 레버 안내, 레버 위치 표시(중립), 2부 방치·창 닫힘·차례 아님·한 번만 대사·보안 파일 시작 표시, 레버 대기 단계) → 체크포인트의 모든 기기 state 적용 → 그 체크포인트의 추가 동작. **`vars.debug`와 `vars.leverAttached`는 그대로 둔다.**

- 건너뛰기는 실행 중인 다른 런을 멈추지 않는다. 대사·연출 도중에 건너뛰면 앞 런이 대사 중단·`ui.reset`으로 풀려 남은 state를 늦게 보낼 수 있다. 먼저 `rk session runs <id> --json`으로 확인하고 필요하면 `rk session abort <id> <runId>` 뒤에 건너뛴다.
- **시작 — 시계 대기(위 표 밖의 10번째 수동 이벤트):** 운영 세션은 시작하면 음악과 첫 화면(프롤로그 이름 입력)은 돌지만 카운트다운은 멈춰 있다(`vars.clockWaiting`). 플레이어가 음악 속에 들어오게 하려는 것이다. 운영 순서는 **세션 시작 → 플레이어 입장 → 대시보드(Studio)의 수동 이벤트 "방탈출 시작 (시간 흐르기 시작)"(`ev.game.start`, 트리거 `game:start`)** — 이때 카운트다운이 흐르기 시작한다. 시계가 멈춘 동안 건너뛰기·리셋이 시계를 어떻게 만지는지는 추측하지 말고 `author.mjs`의 `ev.game.start`·`checkpointSeq` 주석을 본다. 운영자 채팅 창(`?op=1`, Player 포함)은 소리가 전혀 나지 않는다.
- 건너뛰기 검증: `tools/roomkit/skips.sh [sessionId]`(서버의 skip 이벤트가 정확히 7개인지, `debug.on`·`client:sync`·리셋 뒤 `vars.debug` 유지, LOVE 장면의 레버 당김 무시, 레버 연결·분리 뒤 엔딩까지).
