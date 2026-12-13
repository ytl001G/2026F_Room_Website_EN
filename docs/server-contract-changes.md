# 서버 계약 변경 — 2026-11-10 최종 대본 반영 (WP-S)

서버 정의는 `tools/roomkit/author.mjs` 하나다. 이 문서는 이번 개정으로 **클라이언트(site/src/game)가 맞춰야 하는 것**을 정리한다.
문구 우선순위는 `docs/lines.md` > `docs/final_scenario.md` > 기존 코드다. 서버 정의를 JSON으로 보려면 `node tools/roomkit/author.mjs --export`.

- 서버 이벤트·대사는 로컬 정의까지만 바뀌었다. 테마 적용(`node tools/roomkit/author.mjs --drop-changed-audio` → 음원 재연결)은 아직 하지 않았다(§11).
- **2026-11-10 플레이테스트 반영(2차)** — §13. 이벤트 시퀀스만 바뀌었다(대사·음원·stage·트리거 그대로). 서버에는 아직 적용하지 않았다.
- **2026-11-11 실물 레버 연결** — §14. §1.2·§2.3·§4의 레버 항목 가운데 "연결돼 있어야"와 "실물 레버는 이번 범위 밖"은 §14가 대신한다.
- "보낸다/받는다"의 주어는 클라이언트다. 서버는 트리거를 검증하지 않는다 — 클라이언트는 자기 stage·focus에서 보낼 수 있는 것만 보낸다.

---

## 1. 트리거

### 1.1 새 트리거

| 트리거 | 보내는 기기 | 언제(클라이언트 조건) | 서버 동작 |
| --- | --- | --- | --- |
| `client:sync` | 모든 방 기기 | Helper 연결(재연결 포함)마다 한 번 | 모든 방 기기에 `debug.set {on: vars.debug, text: ''}` |
| `<room>:wrong` (`main`·`alex`·`ophelia`·`noah`·`eva`·`lily`) | 그 방 기기 | 암호·코드 입력칸이 **오답**을 받을 때마다(로그인 승인 코드, 문서 잠금, 보고서 입력칸, 잠금 줄, 큐브 제외, 뇌파 코드, 보안 파일) | `sfx.wrong` 재생(잠금 없음, 연타 허용). 이름 입력·ALONE·전환부 X는 아래 전용 트리거가 맡으므로 같이 보내지 않는다 |
| `main:project-wrong:alex`, `main:project-wrong:noah` | main | 전환부 실행자 확인에서 알렉스·노아 이름 → 질문 음성이 끝난 뒤(ui.lock 해제 뒤) X가 저절로 입력·제출된 순간 | "틀렸습니다."(15-05와 같은 녹음) |
| `main:alone-wrong-tr` | main | **전환부**(state `main.alone {mode:'alone'}`) ALONE 칸에 ALONE이 아닌 답을 제출 | "틀렸습니다." 뒤 다시 입력받는다(화면은 그대로). 클라이맥스의 `main:alone-wrong`과 구분 |
| `ophelia:play-hidden` | ophelia | 노아의 숨겨진 기록 구역(`noah-hidden`)을 **처음 펼칠 때** 한 번(1부: `hidden`·`public-hidden`·`private-hidden`, 늦은 분기에서 바로 `hidden-done`이 된 경우도 아직 안 들었으면) | 음성 문서 재생(§5, `nh-n`) |
| `lily:play-last-record` | lily | 1부 `open` stage에서 마지막 기록을 처음 열 때 한 번 | 음성 문서 재생(§5, `lr-n`) |
| `alex:comm-opened` | alex | 2부 `p2-locked`에서 통신 기록을 처음 열 때 한 번(문서 `openTrigger`) | 말소 줄(c1-19)까지 doc-reveal → 10-06~09 → 힌트폰 10-13 → 10초 방치 시 입력칸 하이라이트 + 10-10 |
| `ophelia:report-opened` | ophelia | 2부 `p2-joint-locked`에서 보고서를 처음 열 때 한 번 | `doc-reveal {doc:'report', section:'input'}`(암호 칸 장으로 자동 플립) → 11-02·03 → 힌트폰 11-06 → 방치 시 입력칸 하이라이트 |
| `noah:cube-opened` | noah | 2부 `p2-locked`에서 큐브 프로그램을 처음 열 때 한 번 | 12-09 → 힌트폰 12-12 |
| `eva:device-opened` | eva | 2부 `p2-device`에서 ‘뇌파 장치’ 파일(문서 `transmit`)을 처음 열 때 한 번 | 비아가 짚으며 읽기(13-05~08, `er-n`·`pm-n`) → stage `p2-button` |
| `eva:device-button` | eva | `p2-button`에서 ‘뇌파 장치’ 버튼을 누를 때 | stage `p2-code`(코드 입력) → 13-09·10 |
| `main:enter` | main | 2부 **`home.focus === 'main'`**(릴리의 방 차례)일 때 메인 화면을 처음 만질 때(포인터·키) focus당 한 번 | 14-01~06(입장 대사, `lily:enter`와 합쳐 한 번만) → 방치 시 보안 파일 하이라이트 |
| `main:security-ok` | main | `p2-security-ready`에서 보안 파일에 4610 정답 | 잠금 해제 → 고백(메인) → 이름 치환 → 최종 콘솔. `lily:security-ok`도 별칭으로 남아 있다(둘 중 먼저 온 것만) |
| `<room>:input-closed` (`alex`·`ophelia`·`noah`·`eva`·`main`) | 그 방 기기 | 2부, `home.focus === room`, 풀지 않은 입력칸이 있는 창을 닫을 때마다(1초에 한 번까지) | 1번째: 그 방 대사(10-11·11-04·12-10·13-11·14-07), 2번째: "왜 자꾸 끄는 거야?", 3번째부터 말없이 → `vea-open`으로 다시 연다(§3.2) |
| `<room>:not-turn` (`alex`·`ophelia`·`noah`·`eva`·`lily`) | 그 방 기기 | 2부, 차례가 아닌 방의 로그인 화면을 터치(`loginMode === 'disabled'`). 비아 로고가 떠 있는 동안의 터치는 보내지 않는다 | 2부 전체에서 세어 1·2·3번째만 공통-1·2·3 대사(그 방 스피커·자막), 4번째부터 무음 |

`timer:expired`(시스템)는 서버만 쓴다. 2026-11-13부터 모든 화면 암전: 모든 방 기기·힌트폰에 `fx time-up`(기다리지 않음 — 기기가 맨 위 검은 덮개를 2초에 걸쳐 덮고 입력을 막는다, `ui.reset`이 걷는다) + BGM 볼륨 2초 페이드(adjustBgmVolume 0) → 2초 뒤 대사·효과음·BGM 정지 → 방 기기 `idle {variant:off}`, 힌트폰 `phone.quest {mode:off, step:time-up}`. 세션은 끝내지 않는다 — 건너뛰기·`reset.all`이 화면을 되살리고 BGM 볼륨을 100으로 돌린다.

### 1.2 의미가 바뀐 트리거

| 트리거 | 바뀐 점 |
| --- | --- |
| `alex:enter` | 입장 대사(10-01~05) 뒤 비아가 통신 기록을 **열지 않는다**(`vea-open` 삭제). 대신 `fx attention {target:'comm'}` — 플레이어가 직접 연다(`alex:comm-opened`) |
| `ophelia:enter` | 11-01만(옛 금고 문제지 대사 삭제) → 방치 하이라이트 대상 `report` |
| `noah:enter` | 12-01~08 → 방치 하이라이트 `cube`. 큐브를 열면 `noah:cube-opened` |
| `noah:record2-opened` | "오, 진짜 있었네" 대사(옛 noah2-open) 삭제. `vea-open {doc:'record2'}` 뒤 바로 노아의 기록 음성(n2-n) |
| `eva:enter` | 13-01 → 방치 하이라이트 `design` |
| `eva:design-opened` | 13-02·03 → stage **`p2-device`**(‘뇌파 장치’ 파일 열림, 옛 비공개 폴더 없음) → 방치 하이라이트 `transmit` |
| `eva:device-ok` | 코드 입력은 이제 stage `p2-code`에서 받는다(옛 `p2-private`). 뒤는 같다(착용 안내 → 전송 → 오펠리아 복귀) |
| `lily:enter` | 대사가 lines.md 14-01~06으로 바뀌고 메인 데이터베이스를 가리키며 끝난다. `main:enter`와 합쳐 한 번만 |
| `lily:security-ok` | 별칭으로만 남았다. 클라이언트는 이제 보안 파일이 있는 **메인**에서 `main:security-ok`를 보낸다 |
| `main:name-unknown` | 프롤로그·전환부 공통. 이제 `sfx.wrong` + "등록되지 않은 이름입니다."(클라이언트는 `main:wrong`을 따로 보내지 않는다) |
| `main:project-intro:<인물>` | 인사 뒤에 그 인물의 **질문 음성**까지 읽는다(1-03·1-11·1-14·1-17과 같은 녹음) |
| `main:alone-wrong` | 클라이맥스 전용. 글자 연출 순서가 바뀌었다(§3.1 love-letters) |
| `lever:down`·`lever:up`(엔딩) | 레버가 연결돼 있지 않으면 엔딩을 시작하지 않고 "레버를 연결해 주십시오."만 |
| `lever:attached`·`lever:detached` | 메인이 레버 화면이면 `main.lever` state를 `attached` 값과 함께 다시 보낸다(§4) |

### 1.3 삭제된 트리거 (클라이언트가 보내면 안 된다)

`eva:memo2-read`, `eva:results-read`, `eva:transmit-opened`(에바 비공개 폴더 폐지), 그리고 skip 이벤트 30개(§7). 서버는 다음 전체 적용 때 이 이벤트들을 지운다.

---

## 2. State

### 2.1 `home` — stage 목록 변경

| 기기 | 추가 | 삭제 |
| --- | --- | --- |
| main | `p2-security-ready`, `p2-security` | — |
| eva | `p2-device`, `p2-button`, `p2-code` | `p2-private` |
| lily(릴리의 컴퓨터) | — | `p2-security` |

방별 2부 stage가 보여 주는 것·받는 것:

- **main**
  - `p2`(2부 내내, 릴리의 방 차례 전): 메인 데이터베이스가 열려 있다. 『행성·탈출』 실행 파일과 보안 파일 **‘진짜진짜 기밀정보_릴리’** 모두 누르면 "아직 아니야."만.
  - `p2-security-ready`(릴리의 방 차례, `focus: 'main'`): 보안 파일만 잠금이 풀린다 — 열면 암호 입력창(4610, 자료 B 그림·숫자 4자리, 기존 `security-image` 배치) → 정답이면 `main:security-ok`, 오답이면 `main:wrong`, 풀지 않고 닫으면 `main:input-closed`. 『행성·탈출』 실행 파일은 여전히 "아직 아니야.".
  - `p2-security`(고백 중): 보안 파일이 실행 중(입력 없음). 고백 대사·이름 치환 몽타주가 메인에서 나간다.
- **lily(릴리의 컴퓨터)**: `p2-locked` = 오래된 기억·마지막 기록만(보안 파일 없음, required 없음), `p2-done` = 같음. 1부 `open`의 마지막 기록은 음성 문서(`playTrigger: 'lily:play-last-record'`).
- **eva**: `p2` = 1부 파일(메모 재생 없음·설계 `openTrigger: 'eva:design-opened'`·흥미로운 생각) + ‘뇌파 장치’ 파일은 보이지만 아직 열 수 없다 → `p2-device` = ‘뇌파 장치’ 파일을 열 수 있다(`openTrigger: 'eva:device-opened'`), 버튼은 꺼져 있다 → `p2-button` = 버튼 켜짐(누르면 `eva:device-button`) → `p2-code` = 코드 입력창(머리띠 코드 `ANSWERS.headband`, 정답 `eva:device-ok`; 자동 열기 `transmit`) → `p2-transmit` = "머리띠를 착용해 주십시오." + 전송 연출(자동 열기 `transmit`) → `p2-done`.
  ‘뇌파 장치’ 파일(문서 id **`transmit`**, `BrainDeviceFile`)은 보고서 형식: 왼쪽 장 = 복구 실험 결과(`er-1`…`er-3`) + 비공개 메모(`pm-1`…`pm-3`, 파랑), 오른쪽 장 = 버튼. 문단 id가 `paragraphIds`에 잡히도록 문서에 넣는다.
- **alex**: stage 이름은 그대로. `p2-locked`의 통신 기록은 `openTrigger: 'alex:comm-opened'`, 잠금 줄은 **`c1-19`**(옛 c1-20), 처음 열면 c1-19로 스크롤(서버도 `doc-reveal {doc:'comm', paragraph:'c1-19'}`를 보낸다).
- **ophelia**: `p2-joint-locked`의 보고서는 `openTrigger: 'ophelia:report-opened'`.
- **noah**: `p2-locked`의 큐브는 `openTrigger: 'noah:cube-opened'`.

### 2.2 `home.focus` — 메인 규칙

2부 릴리의 방 차례(`p2-return`·`p2-security` 체크포인트)에는 **메인 home만 `focus: 'main'`**, 릴리의 컴퓨터와 다른 태블릿·힌트폰은 `focus: 'lily'`를 받는다(`author.mjs` `mainFocusOf`).
클라이언트 규칙은 그대로 "`home.focus === room`이면 2부 입력·`input-closed`·입장 트리거를 받는다"이다. 그래서 메인은 보안 파일 입력과 `main:enter`·`main:input-closed`를, 릴리의 컴퓨터는 로그인·`lily:enter`를 할 수 있다. 다른 2부 체크포인트에서 메인의 focus는 지금까지처럼 조사 중인 방이다(메인은 focus가 아니다).

### 2.3 `main.lever` — `attached` 추가

`{armed: boolean, stage: 'transition'|'disabled'|'final', attached: boolean}`. 서버가 `'{{vars.leverAttached}}'`를 보간해 채운다(템플릿 하나뿐인 문자열이라 boolean 그대로). 재접속하면 state가 다시 오므로 연결 표시도 그대로 돌아온다.
클라이언트는 로컬 연결 상태를 두지 않고 `payload.attached`만 쓴다(`true` 또는 `'true'`를 참으로). `armed`도 같은 방식.

### 2.4 그대로인 것

`idle`, `main.name`, `main.verify`, `main.project-id`, `main.alone`, `main.signal`, `phone.quest`(필드 그대로; `step` 값에 새 체크포인트 키가 생긴다 — §7).

---

## 3. 메시지

### 3.1 `fx` — 이름·인자·대기

| fx | 기기 | params | 서버 대기 | 비고 |
| --- | --- | --- | --- | --- |
| `attention` **(새로 보냄)** | alex·ophelia·noah·eva·main | `{target}` — 바탕화면 문서 id(`comm`·`report`·`cube`·`design`·`transmit`·`security`), 열린 창의 입력칸 `'input'`, ‘뇌파 장치’ 버튼 `'button'`, 해제 `null` | 아니오 | 대상을 열면(입력칸·버튼은 쓰면) 클라이언트가 스스로 해제 |
| `doc-reveal` | ophelia | `{doc:'report', section:'input'}` **(새 의미)** | 예 | 보고서를 **암호 입력칸이 있는 장**으로 넘긴 뒤 ack. `input`은 구역 id가 아니라 입력칸 위치다 |
| `doc-reveal` | alex | `{doc:'comm', paragraph:'c1-19'}` **(새로 보냄)** | 예 | 통신 기록을 그 줄까지 스크롤한 뒤 ack |
| `doc-reveal` | eva | `{doc:'transmit'}` | 예 | ‘뇌파 장치’ 파일이 그려진 뒤 ack |
| `doc-reveal` | ophelia | `{doc:'report', section:'noah-hidden'}` | 예 | 숨겨진 기록 음성 직전(§5) |
| `vea-open` | alex(`comm`)·ophelia(`report`)·noah(`cube`·`record2`)·eva(`transmit`)·main(`security`) | `{doc}` | 예 | 2부 창 닫힘 뒤 비아가 다시 연다. **잠금·입력칸이 있는 문서도 연다**: `security`는 암호 입력창, `transmit`(p2-code)은 코드 입력창, `comm`은 잠금 줄이 있는 창, `cube`는 큐브 프로그램. 노아 `record2`는 지금처럼 V 커서 연출 |
| `read-highlight` | eva | `{doc:'transmit', paragraph:'er-1'|'er-2'|'pm-3'|null}` | 예(장 배치 ack) | 에바 2부 낭독(§5) |
| `read-highlight` | lily | `{doc:'last-record', paragraph:'lr-n'}` | 아니오 | 마지막 기록 음성 |
| `read-highlight` | ophelia | `{doc:'report', paragraph:'nh-n'}` | 예 | 숨겨진 기록 음성 |
| `love-letters:morph-out` **(새 이름)** | main | `{}` | 예 | V → VEA → EVA (15-16 뒤) |
| `love-letters:morph-back` **(새 이름)** | main | `{}` | 예 | EVA → VEA → V (15-19 뒤) |
| `love-letters:v-appear`·`vanish-a`·`n-gray`·`v-ready` | main | `{}` | 예 | 순서: v-appear(15-10 뒤) → morph-out → morph-back → vanish-a(15-24 뒤) → n-gray(15-32 뒤) → v-ready(대사 끝). **`love-letters:morph`는 더 보내지 않는다** |
| `heartbeat` **(새로 보냄)** | main | `{on: true|false}` | 아니오 | on: 레버 대기 6단계 뒤(심장 소리 BGM과 함께), 탈출 엔딩 17-30 시작(2026-11-15 — 전에는 암전 뒤). off: 엔딩 시작(레버를 움직인 순간)·탈출 엔딩 끝 |
| `heartbeat-slow` | main | `{}` | 아니오 | 탈출 엔딩 17-30 뒤(그대로) |
| `memo-flash` | main | `{text}` | 아니오 | 문구가 lines.md 16-08로 바뀜: "근데 만약 이게 실패하면? 그때를 대비해서 계획을 하나 더 만들긴 해야겠다." |
| `rename-last-record`·`rename-all-records` | **main**(옛 lily) | `{}` | 예 | 고백 14-12 뒤. `rename-applied`는 그대로 모든 방 기기 |
| `brainwave` | eva | `{phase:'start'|'flatline'|'end'}` | flatline만 | 그대로. `start`와 함께 `sfx.brainwave-rise`(자리 표시)가 재생되고 flatline 직전에 `stopSfx` |
| `glitch` | 각 방 | `{}` | 아니오 | 환청 줄 직전(그대로, 메인 고백·LOVE 진입에도) |
| `orange-v` **(의미 변경, §13)** | main | `{}` | 예 | V가 **다 나타나면** ack(사라질 때가 아니다). V는 화면에 남는다 |
| `orange-v-clear` **(새로 보냄, §13)** | main | `{}` | 아니오 | 비아 소개(9-01~09) 뒤 — 남아 있던 V를 걷는다. 클라이언트는 2부 state로 바뀌어도 스스로 걷는다 |
| `name-ready` **(새로 보냄, §13)** | main | `{}` | 아니오 | 프롤로그 이름 안내 대사 뒤 — 이름 칸을 보인다(잠금 해제를 놓쳐도) |

그대로인 fx: `approval-received`, `chain-break`, `freeze`, `orange-v`, `comm-restore`, `lock-input`, `lever-ring`, `shutdown`, `signal-burst`, `safemode-detected`·`vea-takeover`(힌트폰).

### 3.2 2부 창 닫힘 뒤 다시 열기(서버 순서)

| 방 | 1번째 대사 | 다시 열기 |
| --- | --- | --- |
| alex | 10-11 "야, 암호를 입력하라니까. 그걸 왜 꺼?" | `vea-open {doc:'comm'}` → `doc-reveal {doc:'comm', paragraph:'c1-19'}` → `attention {target:'input'}` |
| ophelia | 11-04 "어? 그거 닫으면 어떡해. 암호 칸 아직 써야 한다니까." | `vea-open {doc:'report'}` → `doc-reveal {doc:'report', section:'input'}` → `attention {target:'input'}` |
| noah | 12-10 "야, 왜 꺼. 이 방에서 제일 수상한 게 그 큐브라니까." | `vea-open {doc:'cube'}` |
| eva | 13-11 "아, 왜 닫아. 코드 넣을 데가 거기밖에 없단 말이야." | `vea-open {doc:'transmit'}`(코드 입력창이 뜬 파일) |
| main(릴리의 방) | 14-07 "아, 닫지 마. 이번엔 진짜 열릴 것 같단 말이야." | `vea-open {doc:'security'}`(암호 입력창) |

2번째는 모든 방 "왜 자꾸 끄는 거야?"(10-12·11-05·12-11·13-12·14-08), 3번째부터는 대사 없이 다시 열기만. 횟수는 방마다 2부 전체(건너뛰기·리셋 때 0).

### 3.3 2부 방치 하이라이트(서버 타이머)

| 대기 시작 | 대상(`attention.target`) | 기다림 | 해제 트리거 |
| --- | --- | --- | --- |
| `alex:enter` 대사 끝 | `comm` | **즉시** | (클라이언트: 열면 해제) |
| `alex:comm-opened` 대사 끝 | `input` + 10-10 "암호는 여기 넣으면 될 것 같아!" | 10초 | `alex:comm2-opened` |
| `ophelia:enter` 끝 | `report` | 20초 | `ophelia:report-opened` |
| `ophelia:report-opened` 끝 | `input` | 20초 | `ophelia:joint-opened` |
| `noah:enter` 끝 | `cube` | 20초 | `noah:cube-opened`·`noah:record2-opened` |
| `eva:enter` 끝 | `design` | 20초 | `eva:design-opened` |
| `eva:design-opened` 끝 | `transmit` | 20초 | `eva:device-opened` |
| `eva:device-opened` 끝(버튼 켜짐) | `button` | 20초 | `eva:device-button` |
| `lily:enter`/`main:enter` 끝 | **main**에 `security` | 20초 | `main:security-ok` |

한 번만 보낸다(클라이언트가 대상을 열 때까지 유지). 같은 대상이 다시 기대되면 기한이 늦춰져 앞선 대기는 사라진다.

### 3.4 `debug.set` (새 메시지)

`{on: boolean, text?: string}`. `debug.on` → 모든 방 기기에 `{on:true, text:'디버그 모드 켜짐'}`, `debug.off` → `{on:false, text:'디버그 모드 꺼짐'}`, `client:sync` → `{on: vars.debug, text:''}`(보간 결과는 boolean). 클라이언트는 `true`/`'true'`를 참으로 받고, text가 있으면 토스트. `ui.reset`으로 지우지 않는다.

### 3.5 `audio.viz` — `section` 추가

`{playing, doc, section?}`. `section`이 있으면(지금은 `{doc:'report', section:'noah-hidden'}`만) 그 구역만 음성 문서다 — `playing:false`가 오면 **그 구역을 읽음**으로 처리한다(`readSections`). 1부 `hidden` stage의 완료(`ophelia:hidden-done`) 기준이 이 구역 읽음이다.

---

## 4. 레버

- 연결 상태는 서버 `vars.leverAttached`(세션 시작 false). `lever:attached|detached` → var 갱신 → 메인이 레버 화면이면(`vars.leverView`) `main.lever {armed, stage, attached}` 재전송 → 안내 대사(전환부: 8-08 "레버 연결이 확인되었습니다." → 8-09).
- 전환부: ALONE 정답 뒤 미연결이면 10초마다 8-07 "레버를 연결해 주십시오.", 연결되면 8-08 → 8-09. `lever:down`은 연결돼 있어야 중단 연출로 간다.
- 엔딩: `lever:down|up`은 연결돼 있어야 엔딩이 시작된다. 미연결이면 "레버를 연결해 주십시오."만(엔딩 대기 중 분리돼도 한 번). 옛 "레버" 오류 시스템 메시지(sys.message)는 보내지 않는다 — 화면의 연결 칩이 맡는다.
- 실물 레버는 이번 범위 밖. 디버그 버튼·`window.pe.lever()`가 같은 트리거만 보낸다.

---

## 5. 음성 문서와 문단 id 표

음성 대사 줄 → 화면 문단 id. 같은 id가 이어지면 서버는 다시 보내지 않는다. 재생이 끝나면 `audio.viz {playing:false}` → 읽음(클라이언트가 강조도 끈다).

| 문서 | 트리거 | 기기·문서 | 대응 |
| --- | --- | --- | --- |
| 통신 기록 제17행성일 (19줄) | `alex:play-comm1` | alex `comm` | 2-02→c1-1, 2-03→2, 2-04~06→3, 2-07→4, 2-08·09→5, (정적)→6, 2-10→7, 2-11→8, 2-12~14→9, 2-15→10, 2-16·17→11, 2-18→12, 2-19·20→13, 2-21→14, 2-22→15, 2-23→16, 2-24→17, 2-25→18, (끝 정적 1.8초)→19 `[이후 응답 말소됨]` |
| 통신 기록 제26행성일 (18줄) | `alex:comm2-opened`(복구 뒤 서버가 바로) | alex `comm` | 10-14~17→c2-1, 10-18·19→2, 10-21→3, 10-22·23→4, 10-24→5, 10-25→6, 10-26·27→7, 10-28·29→8, 10-30·31→9, 10-32·33→10, 10-34→11, 10-35·36→12, 10-37→13, 10-38→14, 10-39→15, 10-40→16, 10-41·42→17, 10-43→18 |
| 에바의 메모 (9문단) | `eva:play-memo` | eva `memo` | em-1=6-02·03, em-2=6-05·06, em-3=6-07, em-4=6-08, em-5=6-09, em-6=6-10~12, em-7=6-13·14, em-8=6-15·16, em-9=6-17 |
| 노아의 숨겨진 기록 (9문단) **새 음성 문서** | `ophelia:play-hidden` | ophelia `report` 구역 `noah-hidden` | nh-1=5-01·02, nh-2=5-03~07, nh-3=5-08·09, nh-4=5-10~12, nh-5=5-13·14, nh-6=5-15·16, nh-7=5-17, nh-8=5-18, nh-9=5-19 |
| 마지막 기록 (5문단) **새 음성 문서** | `lily:play-last-record` | lily `last-record` | lr-1=7-03~07, lr-2=7-08~10, lr-3=7-11~14, lr-4=7-15~19, lr-5=7-20~24. 에바의 목소리, **7-18만 노아**(자막 sp-noah). 서명 줄(lr-sign)은 강조하지 않는다 |
| 노아 메모 | `noah:play-memo` / `noah:play-memo-early` | noah `memo` | nm-1 / nm-1~3(그대로) |

비아가 짚으며 읽는 대사(음성 문서 아님 — `audio.viz` 없음):

| 대사 | 기기·문서 | 강조 |
| --- | --- | --- |
| 공동 연구 기록 11-08~14 | ophelia `report` | 11-08 j33-2, 11-09·10 j41-2, 11-11 j45-2, 11-12 j-moved, 11-13부터 해제(그대로) |
| 노아의 기록 12-13~28 | noah `record2` | n2-1=12-13~16, n2-2=12-17, n2-3=12-18~20, n2-4=12-21·22, n2-5=12-23, 12-24부터 해제 |
| ‘뇌파 장치’ 13-05~08 | eva `transmit` | 13-05 뒤 er-1 → (1.5초) → er-2, 13-07·08 pm-3("혹시 우리가 정말 한 사람인 걸까?"), 끝나면 해제 |

---

## 6. 대사가 나오는 기기

1부·전환부·엔딩은 지금과 같다(승인 대사는 그 방, 나머지는 메인). 바뀐·새 것:

| 대사 | 기기 |
| --- | --- |
| 마지막 기록 `dlg.last-record` | lily |
| 노아의 숨겨진 기록 `dlg.noah-hidden` | ophelia |
| 차례 아님 공통-1~3 `dlg.not-turn-*` | 터치한 그 방 기기 |
| 창 닫힘 `dlg.*2-closed`·`dlg.closed-again` | 그 방 기기(릴리의 방은 main) |
| 알렉스 2부 `alex2-enter`·`alex2-comm`·`alex2-input`·`alex2-after` | alex |
| 오펠리아 2부 `ophelia2-enter`·`ophelia2-report`·`ophelia2-open`·`ophelia2-after` | ophelia |
| 노아 2부 `noah2-enter`·`noah2-cube`·`noah2-after` | noah |
| 에바 2부 `eva2-enter`·`eva2-design`·`eva2-file`·`eva2-code-prompt`·`eva2-device`·`eva2-transmit` | eva |
| 릴리 2부 입장 `lily2-enter` | `lily:enter`면 lily, `main:enter`면 main(한 번만) |
| 보안 파일 잠금 해제 `lily2-open`, 고백 `lily2-confession`, LOVE 진입 `love-intro` | **main**(옛 lily) — 영상 없음, 대사 + 화면 연출 |
| "틀렸습니다." `dlg.wrong`(전환부 X·ALONE 오답) | main |

---

## 7. 체크포인트·건너뛰기

- 체크포인트 표 변경: `p2-eva-private`·옛 `p2-eva-device` 삭제 → `p2-eva-file`(eva `p2-device`) · `p2-eva-button`(`p2-button`) · `p2-eva-code`(`p2-code`, 자동 열기 transmit) · `p2-eva-transmit`(`p2-transmit`, 자동 열기 transmit). `p2-return`은 메인 `p2-security-ready`(focus main)·릴리의 컴퓨터 `p2-locked`, `p2-security`는 메인 `p2-security`·릴리의 컴퓨터 `p2-done`. 힌트폰 `phone.quest.step`은 이 키를 그대로 쓴다.
- 건너뛰기는 **7개만**: `skip.p1-safemode`, `skip.p1-lily`, `skip.tr-lever`(레버 안내·10초 미연결 안내 시작), `skip.p2-start`, `skip.p2-security`(= 체크포인트 `p2-return`: 오펠리아 복귀 직후, 보안 파일 4610 입력 직전 — 4610을 넣으면 고백으로 이어진다), `skip.end-love-v`, `skip.end-lever`(레버 대기 자동 진행 시작). `reset.all`(프롤로그)과 `ev.end.finish`는 그대로.
- 건너뛰기·리셋은 모든 방 기기와 힌트폰에 `ui.reset`을 보낸 뒤 체크포인트 state를 적용한다(그대로). 2부 카운터(창 닫힘·차례 아님·방치·입장 대사 한 번)와 레버 대기 변수는 비우고, `vars.debug`·`vars.leverAttached`는 그대로 둔다.

---

## 8. 디버그 모드

서버 `vars.debug`(세션 시작 false). 운영자 빠른 실행 버튼 **"디버그 모드 켜기"(`debug.on`)·"디버그 모드 끄기"(`debug.off`)**. 기기는 연결될 때마다 `client:sync` → 현재 값 재전달. 건너뛰기·리셋은 바꾸지 않는다. 표시 규칙(버튼·배지·토스트)은 계획서 "디버그 모드" 절 그대로.

---

## 9. 클라이언트 TODO

### `site/src/game/content.ts`
- [ ] main: stage `p2-security-ready`·`p2-security` 추가. 메인 데이터베이스에 보안 파일 ‘진짜진짜 기밀정보_릴리’(id `security`, kind exec): `p2`에선 "아직 아니야.", `p2-security-ready`에선 `lock {answer: ANSWERS.lily2, unlockTrigger: 'main:security-ok', layout: 'security-image', numeric, maxLength 4, theme 'lily', part 2}`, `p2-security`에선 잠금 없음(실행 중). 『행성·탈출』 실행 파일은 2부 내내 "아직 아니야.".
- [ ] lily: `p2-locked`·`p2-done`에서 보안 파일 제거, `p2-security` stage 삭제. 1부 `open`의 `last-record`를 음성 문서로(`kind:'audio'`, `playTrigger:'lily:play-last-record'`, 문단 lr-1…lr-5).
- [ ] alex: c1을 19줄로(c1-19 = 시스템 `[이후 응답 말소됨]`, c1-6 = Ω `(정적)`), c2를 18줄로(§5 표; Ω 줄은 c2-3·5·6·8·10·12·14), `restoreLock.paragraph`를 `c1-19`로, `p2-locked` 통신 기록에 `openTrigger:'alex:comm-opened'`.
- [ ] ophelia: `p2-joint-locked` 보고서에 `openTrigger:'ophelia:report-opened'`. `noah-hidden` 구역에 재생 트리거(`ophelia:play-hidden`, 구역을 처음 펼칠 때 한 번 — 구역 단위 playTrigger가 필요하면 `DocSection`에 필드 추가). `hidden` stage 완료는 이 구역 읽음(§3.5).
- [ ] noah: `p2-locked` 큐브에 `openTrigger:'noah:cube-opened'`.
- [ ] eva: 비공개 폴더(`eva-private`)·`private-memo`·`results` 문서와 `eva:memo2-read`·`eva:results-read`·`eva:transmit-opened` 삭제. stage `p2`·`p2-device`·`p2-button`·`p2-code`·`p2-transmit`·`p2-done`(§2.1). `transmit` 문서가 `er-1…3`·`pm-1…3` 문단을 가진다. `p2-device`에서 `openTrigger:'eva:device-opened'`.
- [ ] `loginModeOf`: 그대로(2부 `focus === room`). 메인은 2부에 로그인 없이 바탕화면.

### `site/src/game/GameApp.tsx`
- [ ] `<room>:wrong`: 모든 오답 입력(PasswordDialog·ReportInput·잠금 줄·뇌파 코드·보안 파일·로그인 승인 코드)에서 보낸다(이름·ALONE·전환부 X 제외).
- [ ] 2부 차례 아님: 로그인 화면 터치(`onDisabledTouch`)에서 `<room>:not-turn`. 대사·음성은 서버가 낸다 — 로컬 `VeaTurnNotice`는 로고만(문구는 서버 자막과 겹치지 않게), 떠 있는 동안 터치는 보내지 않는다.
- [ ] `notifyInputClosed`: 메인도 포함(`focus === 'main'`일 때 보안 파일 암호창을 풀지 않고 닫으면 `main:input-closed`). 에바는 `p2-code`의 코드 입력창을 닫을 때.
- [ ] `main:enter`: 2부 메인 바탕화면에서 `focus === 'main'`일 때 첫 포인터·키 입력에 한 번(`enteredFocus`와 같은 규칙).
- [ ] `vea-open`: 잠금·입력칸이 있는 문서도 연다 — `security`(암호 입력창), `transmit`(BrainDeviceFile + p2-code면 코드 입력), `comm`(잠금 줄 창), `cube`, `report`. 열린 뒤 ack.
- [ ] `doc-reveal {section:'input'}`: 보고서를 입력칸이 있는 장으로 넘긴 뒤 ack. `doc-reveal {doc:'comm', paragraph}`: 그 줄로 스크롤한 뒤 ack. `RevealTarget`에 `paragraph` 추가.
- [ ] `attention`: target `'button'` → BrainDeviceFile `buttonAttention`, `'security'` → 메인 데이터베이스의 보안 파일 타일. 대상을 열거나 쓰면 해제(지금 규칙).
- [ ] ‘뇌파 장치’: `transmit` 문서를 `BrainDeviceFile`로 연다(`p2-device` 이후). `transmitStep`: `p2-code` → 'code', `p2-transmit` → 'ready'(옛 `p2-private` 삭제). 버튼 → `eva:device-button`(p2-button에서 한 번). `read-highlight {doc:'transmit'}`는 장 배치 뒤 ack(awaited).
- [ ] 전환부: 알렉스·노아 확인 화면에서 질문 음성이 끝난 뒤(busy 해제 뒤) X 자동 제출 → `main:project-wrong:<p>`. 전환부 ALONE 오답 → `main:alone-wrong-tr`(화면은 "틀렸습니다." 뒤 칸 비우기, 지금처럼).
- [ ] 이름 치환 fx(`rename-last-record`·`rename-all-records`)가 이제 **메인**으로 온다(코드는 기기와 무관하게 재생하므로 확인만).
- [ ] `audio.viz` `section`: `playing:false`면 그 구역 읽음(`readSections.add(section)`) — 문서 전체 읽음 처리와 구분.
- [ ] `heartbeat {on}`이 이제 온다(레버 6단계·탈출 엔딩) — 처리 코드는 이미 있음, 주석의 "현재 서버는 보내지 않는다" 삭제.
- [ ] `love-letters:morph`(옛 한 번에 V→VEA→EVA→VEA→V)는 더 오지 않는다. `morph-out`·`morph-back` 두 단계로.

### `site/src/game/content.test.ts`
- [ ] `CLIENT_STAGES`: main `+ 'p2-security-ready', 'p2-security'`, lily `- 'p2-security'`, eva `- 'p2-private' + 'p2-device', 'p2-button', 'p2-code'`. `stagesOf('eva')` 기대값도 같이.
- [ ] `REMOVED_TRIGGERS`: **`'ophelia:report-opened'` 빼기**(다시 쓴다), `'eva:memo2-read'`, `'eva:results-read'`, `'eva:transmit-opened'` 넣기.
- [ ] "클라이언트 트리거 ⊂ 서버" 마지막 확인 목록의 `'lily:security-ok'` → `'main:security-ok'`(서버엔 둘 다 있다). 새 리터럴: `alex:comm-opened`, `ophelia:report-opened`, `noah:cube-opened`, `eva:device-opened`, `eva:device-button`, `main:enter`, `ophelia:play-hidden`, `lily:play-last-record`, `main:alone-wrong-tr`, `main:project-wrong:alex|noah`, `client:sync`. 방별 템플릿 트리거(`${r}:wrong`·`${r}:input-closed`·`${r}:not-turn`)는 서버 소스에 리터럴이 없다 — 클라이언트 쪽에 넣으려면 SERVER_TRIGGERS에 방 목록을 펼쳐 추가(`wrong`: 6방, `input-closed`: main·alex·ophelia·noah·eva, `not-turn`: alex·ophelia·noah·eva·lily). 옛 `\nenter\('(\w+)'` 파싱은 더 맞는 줄이 없다(입장 트리거는 이제 모두 `'room:enter'` 리터럴).
- [ ] 알렉스 테스트: c1 20 → 19줄, `restoreLock.paragraph` `c1-19`, c2 21 → 18줄, Ω 줄 id `['c2-3','c2-5','c2-6','c2-8','c2-10','c2-12','c2-14']`, `p[18]`이 c1-19, `p[19]`가 c2-1.
- [ ] 릴리·메인 보안 파일 테스트를 메인(`p2-security-ready`, `main:security-ok`)으로 옮기기. 에바 테스트를 새 stage로.
- [ ] "음성 문서의 줄 id는 서버 PLAY(everyLine)와 같다": 이제 `everyLine`은 노아 메모(nm)만 남는다. 새 표는 `voiceMap('dlg.…', '<prefix>', [묶음…])`(c1·c2·em·nh·lr)과 `paraGroups('n2', …)` — 접두어별 문단 수(= 묶음 배열 길이)를 읽어 c1 19·c2 18·em 9·nh 9·lr 5개 id가 그 방 문서에 있는지 확인하도록 바꾼다. 재생 트리거 대조(`{ trigger: '…' }, PLAY('…', '<room>', '<doc>'`)에 `ophelia:play-hidden`→`report`, `lily:play-last-record`→`last-record`가 새로 걸린다(구역 단위 재생이면 report 문서에 playTrigger가 없을 수 있으니 구역도 허용).
- [ ] `HIGHLIGHT('eva', 'transmit', 'er-1')` 리터럴이 새로 걸린다 → eva `transmit` 문서의 paragraphIds에 er-1이 있어야 한다.
- [ ] `VEA_OPEN` 규칙(`!d.lock && d.kind !== 'exec'`)은 바뀐 계약과 맞지 않는다 — `VEA_OPEN('main', 'security')`(exec·잠금)가 새로 있다. 잠금·exec 문서도 허용으로.
- [ ] `REVEAL(…{ doc: 'report', section: 'input' })`이 새로 걸린다 — `input`은 구역이 아니라 입력칸 위치이므로 예외 처리.

### 그 밖
- [ ] `GameApp.test.tsx`: 에바 비공개 폴더, 릴리의 컴퓨터 보안 파일, `alex:enter` 뒤 vea-open, c1-20, `love-letters:morph`에 기대는 테스트.
- [ ] `docs/component-spec.md`·`device_scenario.md`·`hintphone.md`의 트리거·stage 표(WP-D).

---

## 10. 남은 확인 사항(기본값으로 진행)

- 머리띠 코드: `ANSWERS.headband = 'REVIVE'`(머리띠 뒤에 적힌 코드).
- 효과음·BGM·캐릭터 음성 파일 없음(`fileKey: null`). 새 `sfx.brainwave-rise`(12초)도 자리만. 영상 없음, 실물 레버 없음.
- 힌트 02·04·06·07·10·14의 단계 문구는 원문이 없어 그대로(정답만 채움: STAR, PLANET / ESCAPE, JOIN, NONE, QUIT, 4610, 12 BRAIN).
- 대본에 비아(힌트폰) 줄이 없는 체크포인트의 힌트폰 본문은 중립 문구다: `p2-alex-opened` "복구된 통신 기록을 읽어 보자.", `p2-noah-opened` "노아의 기록이 열렸어. 끝까지 들어 보자.", `p2-eva-transmit` "머리띠를 착용해 줘. 곧 전송이 시작돼.", `p2-security` "보안 파일의 잠금이 해제됐어.". 13-13·13-14는 한 본문으로 합쳤다(상자를 연 순간을 서버가 알 수 없다).
- 방치 기다림: 기본 20초(`IDLE_MS`), 알렉스 입력칸(10-10)만 10초. 한 번만 하이라이트.
- 2-25 줄의 "메모: 여기는 그냥 에러음으로 연출해도 되고…"는 연출 메모로 보고 자막에서 뺐다(줄은 유지, 녹음 없음).
- 시간 경과만 있는 지문("(노래가 이어진다)", "(심장 소리가 점점 느려진다)")도 자막 없는 정적 줄로 두었다.
- 서버의 옛 대사 애셋 `dlg.noah2-open`·`dlg.eva2-unlock`·`dlg.eva2-memo`·`dlg.eva2-results`는 전체 적용이 지우지 않는다(이벤트만 지운다). 필요하면 사용자 확인 뒤 `rk asset delete`.
- 노아 분기 메모(`dlg.noah-early`)의 노아 줄은 지금처럼 환청 자막(sp-echo)이다.

## 11. 음원 — 떨어지는 줄과 다시 붙이는 줄

서버에 음원이 붙은 줄 95개(시스템 80 + 오메가 15)를 이번 정의와 대조한 결과(`node tools/roomkit/author.mjs --plan-audio-drop`, 읽기 전용):

- **보존 91줄**: 줄 ID·자막이 같다(구조가 바뀐 대사는 slot으로 ID를 고정 — 통신 기록의 오메가 15줄, 탈출 엔딩·LOVE·verify-intro.eva 등).
- **자막만 바뀌어 떨어지는 4줄**(같은 녹음, `--drop-changed-audio` 뒤 `--link-system-audio`로 다시 붙인다):
  - 1-05 `dlg.verify-fail.lily` (e8460c56-c108-4d1e-a618-b7ae81e098d4) — "…단어는… 플라나리아입니다." → "…단어는 ‘플라나리아’입니다."
  - 1-12 `dlg.verify-fail.alex` (1bac2179-1ff3-43c1-ad87-1e4a48451228)
  - 1-15 `dlg.verify-fail.ophelia` (ba9b04c4-6c6e-427c-a9d3-e4c3d764bfc9)
  - 1-18 `dlg.verify-fail.noah` (5188e0c7-6a85-4151-a08f-7637de22bbdf)
  - 참고: 서버의 `verify-fail.lily` 음원 파일 이름이 `SYS_1-01.wav`로, line-map(SYS_1-05)과 다르다(예전 연결). 이번 drop + relink로 SYS_1-05가 붙는다.
- **새로 붙는 5줄**(line-map.csv에 재사용 행 추가, 기존 WAV 그대로):
  - `dlg.project-intro.alex` 2번 줄 ← SYS_1-11, `.ophelia` ← SYS_1-14, `.noah` ← SYS_1-17, `.lily` ← SYS_1-03 (전환부 다른 이름의 질문 음성)
  - `dlg.wrong` ← SYS_15-05 ("틀렸습니다." — 전환부 X·ALONE 오답)
- 재녹음이 필요한 줄은 없다. `--plan-system-audio` 85/85(80행 + 재사용 5행), `--plan-omega-audio` 15/15.

적용 순서(사용자 확인 뒤): `node tools/roomkit/author.mjs --drop-changed-audio` → `--link-system-audio --mp3 --theme 행성탈출` → `--link-omega-audio --mp3 --theme 행성탈출`(이미 붙은 줄은 건너뛴다) → `--validate`.

## 12. lines.md와 final_scenario.md가 다른 곳 (lines.md를 따름)

- 10-47 "어? 또 환청이야? 흐음…"(final: "…흐음… 수상한데.")
- 13-01 "…볼까?"(final: "…보자."), 13-05 "…복구 실험이네."(final: "…실험이잖아."), 13-07 "밑에 네 메모도 있네…"(final: "어, 밑에…"), 13-11 "아, 왜 닫아."(final: "에이, 왜 닫아.")
- 13-28 "…왜 그래? 뭔가 달라진 거 있어? (필요없어보이면 삭제)" → **유지**.
- 15장(ALONE→LOVE): final의 "대장님. 대장님이 포기했다고 해서…", "나는 이미 지휘관으로서 판단력을 잃었다.", "노아도." 등은 lines.md에 없어 뺐다. 15-22 "다들, 이번에는 에바가 직접 고르게 해 주세요.", 15-28 "끝난 거 맞지. 에바가 혼자서 뭘 할 수 있는데.", 15-34·35 "…끝나는 답 말고, / 그걸 알고도 앞으로 갈 수 있게끔."
- 16-12 "다른 거? 위로 올려 보기라도 하게?"(final은 "관둬. 나도 해 봤는데 안 올라가더라."까지)
- 17-02 "어! 노래?"(final "어. 노래?"), 17-06 "좋다, 이 노래."(final "좋네"), 17-16 "레버를 탈출기 대신…"(final "탈출기 점화 장치 대신"), 17-17 "…헤맸을 거잖아."(final "…헤맸을 테니까.")
- 18-20 "…늦었을 거고."(final "…늦었을 거다."), 18-25 "음.. 네 생각보다는 오래? …"(final "네 생각보다는 오래.")
- 14장: final의 "릴리의 고백 영상"은 사용자 결정대로 영상 없이 대사 + 화면 연출.

## 13. 2026-11-10 플레이테스트 반영(2차)

서버 정의(`author.mjs`)에서 바뀐 것은 **이벤트 시퀀스뿐**이다 — 대사·줄 ID·음원 연결표(`--plan-system-audio` 85/85, `--plan-omega-audio` 15/15)·stage·체크포인트 표·트리거는 그대로. 아직 서버 테마에 적용하지 않았다(전체 적용은 사용자 확인 뒤 `node tools/roomkit/author.mjs`; `--drop-changed-audio`는 필요 없다).

### 13.1 서버 시퀀스

| 이벤트 | 바뀐 점 |
| --- | --- |
| `ev.main.wake` | `WAIT(3000)`(부팅 1.5초 + 쉼) → "안녕하세요? 이름을 입력해 주세요." → **`fx name-ready`**. 클라이언트는 이 대사의 잠금이 풀리거나 `name-ready`를 받으면 이름 칸을 띄운다 |
| `ev.lever.down.transition` | `orange-v`(awaited)는 V가 다 나타나면 ack, V는 남는다 → 비아 소개 → **`fx orange-v-clear`** → `PHASE part2` … |
| `ev.alex.p1-done`·`ev.ophelia.p1-done`·`ev.ophelia.p1-done-early`·`ev.noah.p1-done-early`·`ev.eva.p1-done` | "승인 완료 — 승인 코드 전송 완료. 다음: …" `sys.message` 삭제 |
| `ev.noah.p1-done` | "승인 완료"(노아)·"연결된 잠금 감지"(오펠리아) `sys.message` 삭제. 오펠리아 입력칸의 "연결된 잠금" 띠(클라이언트 `input.linked`)는 그대로 |
| `ev.ophelia.hidden-done` | "추가 잠금 해제" `sys.message` 두 개(오펠리아·노아) 삭제 — 음성 `dlg.extra-cleared`는 그대로 |
| `ev.eva.transmit` | 전송 대사(`dlg.eva2-transmit`) 뒤에 `stopSfx` + `fx brainwave {phase:'end'}`를 한 번 더 — 대사를 건너뛰어 줄 cue(flatline·end)가 빠져도 전송 화면이 "전송 중"에 멈추지 않는다(멱등) |
| `ev.p2.security` | 고백 대사 뒤에 `fx rename-applied`(모든 방 기기)를 한 번 더 — 14-12 cue를 건너뛰어도 이후 기록은 이름이 바뀐 채 열린다(멱등) |

남은 `sys.message`는 오펠리아 보고서 "잠금 해제"(끝없는탐구 — `ev.ophelia.private-opened`·`-early`) 두 곳뿐이다.

### 13.2 클라이언트(site) — 서버 계약은 그대로

- **2부 로그인**(`loginModeOf`): `home.focus === room` **또는 조사가 끝난 stage**(`P2_DONE_STAGES` = `p2-done`·`p2-joint-done`)면 `direct`. 끝난 방은 차례가 지나도 로그인된 채 남고(조사 차례가 바뀔 때 `direct`가 아닌 방만 로그아웃), 읽기 전용이다 — `<room>:enter`·`input-closed`·`not-turn`·`wrong`·음성 재생을 보내지 않는다(보고서 입력칸은 "이미 해제됨" 말고는 조용히 받지 않는다). 아직 차례가 오지 않은 방만 `disabled`(차례 아님). content.test가 "끝난 방은 엔딩까지 끝난 stage로 남는다"를 체크포인트 표로 대조한다.
- **음성 문서·필독 완료**(릴리 1부에서 진행이 멈추던 문제 — §13.3): 음성 문서(구역)는 `audio.viz {playing:false}` **또는** 그 재생 중의 `ui.lock {locked:false}` **또는** 재생이 시작된 뒤 재생 중이 아닐 때 닫으면 읽음. 재생 트리거를 보냈는데 재생이 시작되지 않았으면(`audio.viz playing:true` 없음) 3초 뒤 다시 열 때 다시 보낸다. `audio.viz off`는 대사 덮개도 걷는다. 대사 잠금이 걸린 채 서버 메시지(ui.lock·fx·audio.viz)가 5분 동안 없으면 스스로 풀고 재생 중이던 음성을 읽음으로 본다(`BUSY_WATCHDOG_MS`). 완료 판정은 대사 잠금이 바뀔 때도 다시 본다.
- **노아 메모**: 로그인 뒤 저절로 열지 않는다(옛 클라이언트의 `targetDoc` 대체·로그인 대기 특례 삭제). 서버 `autoOpen`(stage `open`·`open-early`는 원래 `doc: null`)이 문서를 지정해도 **재생 트리거가 있는 문서는 자동으로 열지 않는다**. 메모 고정은 1부 `open`에서 음성이 시작된 뒤(추가 잠금 `extra-wait` 동안은 그대로) — 재생이 시작되지 않았으면 닫을 수 있다.
- **메인 1부**: 링 아래 "현재 목표"(`home.quest`)를 그리지 않는다. 서버는 그대로 보낸다(2부 비아 안내 띠·조사 차례 방이 쓴다).
- **연출**: 동심원·방사형 무늬를 모두 걷었다(글리치 잔 노이즈, 본인 확인 실패 경고, 비아 V, 이름 치환 몽타주 바탕, 방치 하이라이트, 안 읽은 점, NOW 배지, 심장박동 비네트). 경고 → 안전 모드 링 전환(`SafeModeTransition`, 3초 — 링 진입 연출은 2.35초부터), 다른 컴퓨터의 로고 대기·꺼짐 전환(`ScreenGhost`), 문서 뒤 흐림(16px + 어둡게), ALONE·LOVE 입력 버튼, 큰 영문 이름 획 굵기(Bodoni Moda `opsz` 14·`wght` 480).
- **전송 화면**: `p2-transmit`·`p2-code`를 지났는데 "전송 중"이면 완료로 바꾼다(13.1의 서버 보강과 같은 목적).
- `window.pe.snapshot()`에 `veaHold`·`namePrompt`·`safeModeFx`·`readOnly`·`voice` 추가(`docs/debug-and-recovery.md` §3.1).

### 13.3 릴리에서 진행이 멈추던 경우(조사 결과)

릴리 1부의 완료(`lily:p1-done`)는 오래된 기억(닫을 때 읽음)과 마지막 기록(음성 — 읽음은 `audio.viz off`에서만)이 모두 읽혀야 나간다. 막다른 길은 이랬다.

1. **마지막 기록의 읽음이 일시적 메시지 하나(`audio.viz off`)에만 걸려 있었다.** 메시지는 다시 보내지 않으므로(재접속·유실), 재생 런이 끝 명령을 못 보내고 끝나거나(런 중단·페이즈 재시작·운영자 abort) off가 유실되면 마지막 기록은 영영 읽음이 되지 않았다.
2. **1회용 재생 표시가 트리거를 보낸 순간 굳었다.** 재생 트리거가 서버에 닿지 않았거나(브리지 끊김) 서버가 받지 않았으면(같은 이벤트가 아직 실행 중 — `allowReentry: false`) 음성이 한 번도 나오지 않았는데도 다시 열면 글만 보여, 위 1과 같은 상태가 됐다.
3. **대사 잠금 해제(`ui.lock false`)가 유실되면** "대사 재생 중" 덮개가 영영 남아 아무것도 누를 수 없었다(`window.pe.unlockUi()` 말고는 풀 길이 없었다).
4. 같은 구조가 다른 방에도 있었다: 알렉스 통신 기록·에바의 메모·노아 메모·오펠리아 숨겨진 기록(구역 음성). 노아는 1부 `open`에서 메모가 열리는 순간 고정되어, 재생이 시작되지 않으면 닫을 수도(→ 다시 재생) 없었다.
5. 대사를 건너뛰면 줄 cue가 실행되지 않는다(RoomKit 규칙 — 건너뛰기는 남은 cue를 버리고 시퀀스를 이어 간다). 필독 완료에 필요한 명령은 cue에 없었지만, 에바 전송 화면의 끝 신호(`brainwave end`)와 이름 치환(`rename-applied`)이 cue에만 있어 건너뛰면 화면이 "전송 중"에 멈추거나 이름이 바뀌지 않았다(13.1에서 보강).

이 밖에 확인한 것(문제 없음): 마지막 기록을 먼저 읽든 오래된 기억을 먼저 읽든 같다, 재생 중에 닫아도 off가 오면 읽음, 승인 전송 오버레이(2.2초)는 `ui.reset`·언마운트 말고는 취소되지 않는다, `chain-break`(awaited)는 메인이 링을 그리지 않아도 시간으로 ack하고 오프라인이면 서버가 기다리지 않는다, 2부 `lily:enter`/`main:enter`는 한 번만(서버 `once.lily2Enter`·클라이언트 focus당 한 번), 보안 파일 창 닫힘(`main:input-closed`)은 비아가 다시 여는 고리라 막히지 않는다, 릴리 `open`의 필수 항목은 둘 다 위 보강으로 항상 읽음이 될 수 있다.

가상 진행(`tools/roomkit/playthrough.sh`)의 릴리 구간(`lily:approved` → `lily:play-last-record` → `lily:p1-done` → `main:run-project`)과 2부(`lily:enter` → `main:enter`(무시) → `main:input-closed` → `main:security-ok`)는 이번 개정으로 서버 쪽 순서가 바뀌지 않는다(승인 완료 메시지만 빠짐).

---

## 15. 2026-11-13 행성 엔딩 — 송출 화면 글과 대사 싱크

`ev.lever.up.ending`의 순서가 바뀌었다: `GOTO end-planet`(`main.signal`) **먼저** → `fx signal-step{step:'intro'}` → `dlg.ending-planet-1`(lineCues) → `fx signal-step{step:'transmit'}` → `WAIT 1500` → … (이후 그대로). 전에는 대사가 끝난 뒤에야 화면을 켜서 에바의 메모(파란 글씨)가 소리보다 한참 늦게 흘렀다.

- **새 fx `signal-step`**(main, 기다리지 않음): `{step:'intro'}` 실행 문구, `{step:'memo', i}` 메모 `i`번째 줄까지 표시(0~5), `{step:'transmit'}` 송출. 받으면 `SignalScreen`의 타이머는 멈춘다. `ui.reset`이나 `main.signal`을 벗어나는 state가 오면 비운다.
- **lineCues**(줄이 끝난 뒤 = 다음 줄 낭독이 시작될 때): 18-03→memo 0, 18-04→1, 18-05→2, 18-06→3, 18-08→4, 18-09→5. 마지막 줄(18-11) 뒤 transmit은 대사 다음 명령.
- **폴백**: 새로고침·건너뛰기(`end-planet`)로 `main.signal`에 들어와 `signal-step`이 없으면 클라이언트 타이머가 예전대로 진행한다.
- `GOTO end-planet`이 대사 앞으로 옮겨져 힌트폰 state(`공개 구조 신호 송출 중`)도 대사 시작 때 바뀐다.
- 서버 적용: `ev.lever.up.ending`만 바뀐다(`dlg.ending-planet-1`의 줄 ID·음원은 그대로 — 줄에 대본 번호만 붙였다). 사이트는 `rk deploy` 필요(`signal-step` 처리).

## 14. 2026-11-11 실물 레버 연결

실물 레버가 RoomKit 기기 `lever`(코드 `lever`, 웹사이트·플레이어 없음)로 붙는다 — `lever/reader.mjs`, 실행법과 경우별 동작은 `docs/debug-and-recovery.md` §2.

- **새 트리거 `lever:mid`**: 레버가 중립으로 돌아옴(표시만).
- **`main.lever`에 `pos` 추가**: `{armed, stage, attached, pos: 'up'|'mid'|'down'}`. 서버가 `'{{vars.leverPos}}'`로 채우고, `lever:down|up|mid`가 올 때마다 메인이 레버 화면이면 state를 다시 보낸다. 클라이언트는 로컬 위치 상태를 두지 않는다(`pos`가 없으면 중립) — 디버그 버튼·`window.pe.lever()`는 트리거만 보낸다(`'mid'` 추가, 디버그 버튼 **레버 중립** 추가).
- **`lever:down`·`lever:up`은 연결 여부를 보지 않는다**: 당겼다면 꽂혀 있는 것이므로 `leverAttached = true`로 적고 진행한다. "레버를 연결해 주십시오."로 막던 `ev.lever.need-connect`는 없앴다.
- **차례가 아닐 때의 당김은 무시**: 엔딩의 `lever:down|up`은 레버 화면이 `final`일 때만 엔딩을 시작한다(전에는 엔딩 페이즈의 고백·LOVE 장면에서도 시작됐다). 전환부는 그대로 `transitionLeverReady`.
- **`lever:attached`·`lever:detached`는 멱등**: 값이 그대로면 아무것도 하지 않는다(레버 기기가 접속·세션 시작 때마다 다시 보낸다). 분리 안내 "레버를 연결해 주십시오."는 엔딩 레버 대기 중(레버 화면 `final`, 아직 움직이지 않음)에 실제로 빠졌을 때만 — `ev.lever.detached.ending`은 `ev.lever.detached`에 합쳤다.
- **세션 시작은 `leverAttached`를 지우지 않는다**(이미 꽂힌 레버의 연결 보고와 순서가 엇갈릴 수 있다). `leverPos`는 세션 시작·건너뛰기·리셋·분리 때 `'mid'`.
- **최종 대사 중 당김**: `ev.main.love-complete`가 레버 대기 변수를 레버 화면을 켜기 전에 비운다. 최종 대사 도중에 당기면 엔딩이 시작되고 대기 단계는 시작하지 않는다(전에는 `leverDone`이 되돌아가 엔딩이 두 번 시작될 수 있었다).
- 서버 적용: 전체 적용(`node tools/roomkit/author.mjs`)이 기기 `lever`·`ev.lever.pos.*`를 만들고 `ev.lever.detached.ending`·`ev.lever.need-connect`를 지운다. 사이트는 `rk deploy`해야 위치 표시가 따라온다(옛 사이트는 `pos`를 무시할 뿐 깨지지 않는다).

## 15. 2026-11-13 힌트폰 지도 잠금(노아 추가 잠금)

- **`phone.quest`에 `locked`(boolean, 선택) 추가**: 체크포인트의 `panel.extra`가 있을 때(`p1-noah`·`p1-hidden-opened`)만 `true`, 나머지 모든 `phone.quest`는 `false`. 힌트폰은 `true`면 목표 창(지도 버튼)을 잠그고(자물쇠, 눌러도 지도·`phone:quest-tap` 없음) 목표 글자를 뭉갠다.
- **두 체크포인트의 힌트폰 `room`이 `ophelia` → `noah`**, 본문의 "오펠리아의 기록으로 돌아가 같은 입력칸을 찾으십시오." 삭제 — 다음 방이 오펠리아라는 것을 힌트폰이 알리지 않는다. `p1-noah-hidden`에서 `locked: false`로 풀린다.
- **서버 쪽 이중 잠금**: `phoneCmd`가 `locked`면 `vars.phoneTurn`을 비운다(`ev.phone.quest-tap`은 차례가 없으면 침묵). 음성 문서·`ev.phone.say.*`는 그대로.
- 서버 적용: 전체 적용(`node tools/roomkit/author.mjs`)이 `phone.quest` 정의에 `locked`를 더하고 두 체크포인트의 힌트폰 시퀀스를 갱신한다. 힌트폰 사이트(`phone`)는 다시 빌드·배포해야 한다.

## 16. 2026-11-13 노아 추가 잠금 — 알렉스는 바탕화면 사슬

- 알렉스는 추가 잠금 중에도 stage `done`을 유지한다(로그인 화면 `extra-locked`로 돌아가지 않는다). 체크포인트 `p1-noah`·`p1-hidden-opened`의 `alex`가 `done`.
- `home` state에 `extraLock`(boolean, 알렉스 기기만 의미 있음)을 추가했다. 추가 잠금 중에는 `true`, 풀리면 `false`. 클라이언트는 `true`일 때 바탕화면 전체를 사슬로 덮는다(`DesktopChains`).
- 에바·릴리는 이전과 같이 stage `extra-locked`(로그인 화면의 승인 코드 액자 전체가 사슬).
- 서버 적용 전에는 알렉스 바탕화면에 사슬이 뜨지 않는다.

## 17. 2026-11-13 프롤로그 본인 확인 연출 — 줄 사이 2초, 안내 창, 우주선 지도

- **인사·오답을 문장 단위로 쪼갰다**: `dlg.verify-intro.<p>`(릴리·알렉스·오펠리아·노아) = 인사(1-02 …, slot 0) → 정적 2초 → 안내(`…b`) → 정적 2초 → 질문(slot 1). `dlg.verify-fail.<p>` = "틀렸습니다."(slot 0) → 정적 2초 → "○○ 님이 가장 좋아하는 단어는 ‘…’입니다."(`…b`). 에바는 그대로 한 줄. 음원 `SYS_1-02·1-10·1-13·1-16·1-05·1-12·1-15·1-18`을 문장 사이 무음에서 잘라 뒷부분을 `…b.wav`로 두었다(`line-map.csv` 갱신, `system-audio.mjs`가 `b` 접미사를 받는다).
- **`dlg.safemode`도 줄 사이 정적 2초**(1-06 · 1-07 · 1-08 · 1-09, 정적은 `…~`).
- **새 fx 4개(메인, 기다리지 않음)**: `verify-notice{ on }`(안내 창) · `verify-alert`(ACCESS DENIED, 1-06 시작) · `safemode-fold`(경고판 접힘+SAFE MODE에서 멈춤, 1-07 시작) · `ship-map{ on }`(우주선 지도 전체 화면, 1-09 시작).
- **메인의 링 state(`home`/`safemode`)가 1-08 시작에 먼저 온다**(전에는 대사가 다 끝난 뒤). 클라이언트는 `safemode-fold`로 멈춰 둔 전환을 이때 푼다. 나머지 기기(네 태블릿·릴리의 컴퓨터·힌트폰)와 `part1` 페이즈, 안전 모드 브금은 지도가 걷힌 뒤(1-09 뒤 5초)에 온다.
- **`ev.main.name.<p>`는 `main.verify`를 인사 뒤(안내 뒤 정적이 끝난 순간)에 쓴다**(전에는 맨 앞). 그 전까지 화면은 이름 입력 화면이고, 클라이언트가 입력한 이름을 칸에 그대로 두고 깜박인다. 에바는 2초 뒤 `main.verify`.
- **`VerifyScreen`의 경고판**은 `alert` prop이 있으면 서버(`verify-alert`)가 켠다. prop이 없으면 예전처럼 실패 4초 뒤 저절로 뜬다.
- 서버 적용: 전체 적용(`node tools/roomkit/author.mjs`) 뒤 대사 줄 자막이 바뀐 음원은 `--drop-changed-audio` → `--link-system-audio`로 다시 붙인다. 사이트는 `rk deploy`.

## 18. 2026-11-14 LOVE 완성 뒤 엔터 입력 → "정답입니다." → 레버 재활성화

- **`main.alone` stage에 `love-ready`가 늘었다.** `ev.main.love-complete`는 이제 비아의 대사(`dlg.love-correct` = "그래, 그거야. 내 이름, 거기 잘 어울리네."만)까지만 재생하고 `end-love-ready`(`main.alone {mode:'love', stage:'love-ready'}`)로 넘어간다. 레버는 아직 켜지지 않는다.
- **새 트리거 `main:love-submit`**(`ev.main.love-submit`): 플레이어가 LOVE를 엔터·입력 버튼으로 제출하면 fx `love-letters:correct`(awaited, 화면에 "정답입니다.") → `dlg.love-activated`(시스템 음성 "…최종 제어 레버가 다시 활성화되었습니다.") → 레버 화면. 이후는 전과 같다.
- **`dlg.love-correct`에서 시스템 줄을 떼어 `dlg.love-activated`로 옮겼다.** 시스템 음성은 전체 적용 뒤 `--drop-changed-audio` → `--link-system-audio`로 새 대사에 다시 붙인다.
- 클라이언트: `AloneScreen`의 `stage='love-ready'`, `onLoveSubmit`, fx `love-letters:correct`. 새 체크포인트 `end-love-ready`.
- 서버 적용: 전체 적용 + 시스템 음원 재연결. 사이트는 `rk deploy`.

## 19. 2026-11-15 엔딩 끝 카드 · 탈출 엔딩 노래 끝까지 · 다시 시도

- **새 fx `end-card{ retry }`(메인, 기다리지 않음)**: 두 엔딩의 맨 끝(행성 엔딩은 `signal-burst` 2.5초 뒤, 탈출 엔딩은 심장 소리가 멈추고 2.5초 뒤)에 `EndCard`가 어두운 막 위에 "지금까지 『행성·탈출』이었습니다."를 띄운다(문구는 제안 — lines.md에 끝 문구 없음). `retry: true`(탈출 엔딩)면 잠시 뒤 "다시 시도해 보겠습니까?"와 예·아니오. 클라이언트: `GameApp` `case 'end-card'`, `ui.reset`이 걷는다.
- **새 트리거 `main:retry`(예)** → `reset.retry`(kind device, phase ending, 운영자 수동 실행도 가능): `vars.retryOpen`(탈출 엔딩이 끝 카드를 띄울 때 켠다)일 때만 한 번. 운영자 NOTIFY(조명 켜기·레버 원위치) → `checkpointSeq('p2-security')`(페이즈·잠금·대사·효과음·BGM 정지, 시계 재개, 모든 기기 `ui.reset` + 변수 초기화, 모든 기기를 보안 파일 열림 상태로) → `rename-applied` → `ev.p2.retry`: 고백 영상 5번 장면(노아)에서 시작, 새 대사 `dlg.lily2-confession-retry`(= `dlg.lily2-confession`의 14-28 이후, 줄 ID가 달라 음원은 `--link-cast-audio`로 새로 붙인다), 곡 `lily-confession-noah` → 이후는 처음과 같은 `CONFESSION_TAIL`(film-end·rename-applied·`MUSIC('off')`·`PHASE('ending')`·최종 콘솔·`dlg.love-intro`). 이름 치환 몽타주는 다시 보이지 않는다.
  - 2026-11-16 변경: `reset.retry`는 고백을 14-28부터 다시 잇지 않고 `checkpointSeq('end-lever')`로 엔딩 레버 대기(마지막 문제)에 바로 맞춘다. `ev.p2.retry`는 부르지 않는다(녹음 보존용으로 정의만 남김).
- **탈출 엔딩 BGM**: 엔딩 곡(2026-12-13부터 탈출 엔딩 전용 `bgm.ending-ark` — 행성 엔딩은 `bgm.ending`)은 main-player에서 자연스레 끝까지 흐르고, 심장 소리는 lily-player로 그 위에 겹친다(플레이어당 BGM 하나 — 두 플레이어 모두 speaker가 메인). 2026-11-15부터 심장 소리는 암전 직후가 아니라 17-30(“…이제 눈만 감으면 돼.”)이 시작될 때 나오며, 반복 음원 대신 한 번만 도는 `bgm.heartbeat-fade`(23.5초 — 17-30 동안 원래 박자, 이후 느려지고 약해지다 22.2초에 마지막 박동)를 쓴다. 심장 소리만 멈추고 노래는 두며, `ev.end.finish`는 둘 다 멈춘다. 레버 앞 6단계 뒤 심장 소리(main-player)는 그대로 — 레버를 움직이면 `CUT_WAIT`이 멈춘다.
- 서버 적용: 전체 적용(새 대사 `dlg.lily2-confession-retry`·이벤트 `ev.p2.retry`·`reset.retry`) 뒤 `--link-cast-audio`로 새 대사에 14-28~14-31 녹음을 붙인다. 사이트는 `rk deploy`.

## 20. 2026-11-15 비아 소개 뒤 예·아니오

- **`dlg.vea-intro`를 셋으로 나눴다**(playDialogue가 줄 구간을 못 재생한다): `dlg.vea-intro` = 9-01~9-05(줄 ID·cue 그대로), `dlg.vea-intro-no` = 9-06 + 정적 1400ms, `dlg.vea-intro-rest` = 9-07 + 정적(gaps.json 7900ms) + 9-08 + 9-09. 음원은 줄 단위로 그대로 옮긴다(적용 순서는 아래).
- **`main.lever`에 `choice`(boolean, 선택) 추가**: 서버 `vars.veaChoice`(`mainCmd`가 화면을 바꿀 때마다 끄고, `ev.lever.sync`가 `'{{vars.veaChoice}}'`로 채운다). 참이면 메인이 예·아니오(`VeaChoice`)를 띄운다.
- **`ev.lever.down.transition`**: 9-05(`dlg.vea-intro`)가 끝나면 `vars.veaChoice = true` → `ev.lever.sync`로 버튼을 띄우고 끝난다(V·이름은 그대로).
- **새 트리거 `main:vea-yes`·`main:vea-no`** → `ev.vea.choice.yes`·`ev.vea.choice.no`(phase transition): `veaChoice`가 켜진 동안의 첫 트리거만 받아(나머지는 무시) 끄고 sync로 버튼을 걷는다. 예는 `dlg.vea-intro-rest`, 아니오는 `dlg.vea-intro-no` → `dlg.vea-intro-rest` 뒤 `orange-v-clear` → `PHASE part2` → `p2-start`(원래 마무리 그대로). 건너뛰기·리셋은 `mainCmd`가 `veaChoice`를 꺼서 버튼이 사라지고 늦은 클릭은 무시된다.
- 서버 적용(순서 중요 — 전체 적용의 음원 보존 점검은 음원이 붙은 줄이 사라지면 멈춘다): ① `rk asset create`로 `dlg.vea-intro-no`·`dlg.vea-intro-rest`를 기존 줄 음원(fileKey·durationMs)째로 만들고 ② `rk asset update dlg.vea-intro`로 9-01~9-05만 남긴 뒤 ③ 전체 적용(`--keep-changed-audio`). 사이트는 `rk deploy`.

- **2026-11-15 추가 — 9-03 뒤 '그래'·'다시 켜줘'**: `dlg.vea-intro` = 9-01~9-03, 새 `dlg.vea-intro-restart` = 9-04, `dlg.vea-intro-explore` = 9-05(음원 줄째로 옮김). `main.lever.choice`는 문자열 `''|restart|explore`(`vars.veaChoice`). 9-03 뒤 `restart` → `main:vea-ok`(그래 → 9-05) · `main:vea-again`(다시 켜줘 → 9-04 → 9-05) → `ev.vea.restart.ok|again` → 9-05 뒤 `explore` → 기존 예·아니요.

- **2026-11-15 추가 — 9-09 뒤 '찾았어'·'못 찾겠어 다시 알려줘'**: `dlg.vea-intro-rest` = 9-07 + 정적, 9-08 녹음을 쉼에서 둘로 잘라 `dlg.vea-intro-rest` = 9-07 + 정적 + "…서랍에 없다고?", 새 `dlg.vea-intro-find` = "어… 쥐가 물어가기라도 했나? 화분 뒤쪽으로 한 번 살펴봐 줘." + 9-09(못 찾겠어면 정확히 "어…"부터). 9-09가 끝나면 `vars.veaChoice = 'found'` → 메인 선택지. `main:vea-found` → `ev.vea.found.yes`(V 걷고 2부 시작 — 원래 마무리), `main:vea-find-again` → `ev.vea.found.again`(9-08부터 다시 → 다시 묻는다, 몇 번이든). 서버 적용 순서: ① 잘라 둔 두 음원을 `rk upload` ② `rk asset create`로 `dlg.vea-intro-find`(뒷부분 + 9-09 음원째) ③ `rk asset update dlg.vea-intro-rest`로 9-07·정적·앞부분 ③ 전체 적용(`--keep-changed-audio`) ④ `rk deploy`.

## 21. 2026-11-17 행성 엔딩 기록 화면(기념 사진) — `main.result`

- **새 state `main.result{ clearMs: number, hints: number }`(메인)**: `ev.lever.up.ending`의 맨 끝 — `fx end-card{credits}` → `WAIT(CREDITS_ROLL_MS 45초 + END_TITLE_HOLD_MS 8초)` → `setState main.result`. `ResultScreen`이 로고·『행성·탈출』·클리어 시간(`H:MM:SS`)·힌트 사용(`N회`)을 띄운 채 끝난다. state라 새로고침·재접속에도 남는다. 클라이언트: `GAME_STATES`에 `main.result`, 받으면 끝 카드를 걷는다. 탈출 엔딩에는 없다.
- **`fx end-card`에 `rollMs`(선택)**: 크레딧이 다 올라가는 시간을 서버가 정해 내려보낸다(기록 화면으로 바꾸는 때와 맞추려고). 없으면 클라이언트 기본값(`FX_MS.creditsRoll`).
- **새 변수**: `startAt`(세션 시작 때, `ev.game.start`가 다시 — 클리어 시간의 시작), `hintsUsed`(힌트를 펼친 문제 번호 목록), `clearMs`·`hintCount`(레버를 올린 순간에 정한다 — 그 뒤 엔딩 대사·크레딧 시간은 들어가지 않는다). 건너뛰기·리셋은 `startAt`·`hintsUsed`를 건드리지 않는다.
- **새 이벤트 `ev.phone.hint-used.<코드>` 23개**(트리거 `phone:hint-used:<코드>`, 재진입 허용): 힌트가 있는 코드와 그 D·O 별칭마다 하나 — 문제 번호를 `vars.hintsUsed`에 더한다(한 문제는 한 번). 힌트폰은 고치지 않았다(전부터 보내던 트리거 그대로, 세션 기록에도 그대로 남아 `ops/tools/report.mjs`가 센다).
- 서버 적용: 전체 적용(새 state 1개·이벤트 23개, `ev.sys.start`·`ev.game.start`·`ev.lever.up.ending` 갱신 — 음원 변화 없음). 사이트는 `rk deploy`(showcase). 테마만 먼저 적용하면 옛 사이트는 `main.result`를 모르는 state로 보아 로고 대기 화면을 띄우므로 사이트를 같이 올린다.
