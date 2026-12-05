# 힌트폰(릴리의 핸드폰) — RoomKit 연동 계약

> **2026-11-10 변경:** §3.1 `phone.quest` 표를 지금 `author.mjs`의 `CK`에서 다시 뽑았다(2부 비아 본문이 `docs/lines.md`의 "비아 (힌트폰)" 줄로 바뀌고, 에바 체크포인트가 `p2-eva-private`·`p2-eva-device` → `p2-eva-file`·`p2-eva-button`·`p2-eva-code`·`p2-eva-transmit`로 바뀌었다). 방에 들어간 뒤 같은 체크포인트 안에서 본문이 한 번 더 바뀌는 곳이 생겼다(§3.1 아래). 건너뛰기는 7개만 남았다(§2). 건너뛰기·리셋은 힌트폰에도 `ui.reset`을 보낸다(§4.2). `eva:transmit` 트리거는 없어졌다(§4.3). 디버그 모드(`debug.set`)는 힌트폰에 보내지 않는다. 디버그·복구 전반은 `docs/debug-and-recovery.md`.

> **플레이어 UI 업데이트:** 기본 `phone/`는 원본 폰 내부 화면만 표시하며 RoomKit 상태·힌트·타이머에 연결한다. 채팅과 원본 7점 패턴 서버 판정용 로컬 정의도 추가했다. 새 서버 정의는 아직 원격 반영하지 않았다. 최신 실행·연동 범위는 `phone/README.md`를 따른다.

> 아래는 초기 프로토타입의 연동 계약이다. 플레이어용 힌트폰 UI는 아직 미구현이며, 클라이언트 패턴 판정·성공 로그만 저장하는 현재 방식은 완성형으로 간주하지 않는다. 서버 판정·지속 상태·리셋을 포함한 후속 작업은 [개발 정리 §9](dev-breakdown.md#9-완성을-위해-구현해야-할-내용)를 따른다.

힌트폰은 플레이어가 들고 다니는 **릴리의 핸드폰**이다. 1부에는 릴리가 미리 만들어 둔 복구 안내 프로그램이 안전 모드를 푸는 순서를 퀘스트처럼 안내하고, 2부에는 비아가 핸드폰에 들어와 다음 조사 방향을 안내한다. 힌트 코드를 입력하면 같은 문제의 스토리카드가 먼저 뜨고 이어서 힌트를 볼 수 있으며, 보너스(스토리카드 13.5)의 패턴 락도 이 화면에서 푼다. 시나리오 근거는 `docs/scenario.md`의 "힌트폰 설정 — 릴리의 핸드폰" 항목.

이 문서는 힌트폰 웹사이트를 만들 때 서버와 주고받아야 하는 것(상태·메시지·트리거·힌트 코드)과 `@roomkit/helper-react` 사용법을 정리한 것이다. 서버 쪽 정의는 `tools/roomkit/author.mjs`(체크포인트 표 `CK`의 `phone` 열, hint 애셋, `ev.phone.*`)에 있고, 이 문서와 어긋나면 `author.mjs`가 기준이다.

## 1. 프로젝트와 원칙

| 항목 | 값 |
|---|---|
| 웹사이트 프로젝트 | `phone/` (Vite + React + Tailwind, `@roomkit/helper-react`) |
| website 애셋 | key `phone` (hosted; `rk deploy phone`으로 배포) |
| device 애셋 | key `hintphone`, 코드 `PHONE`, `isHintDevice: true`, `startWebsite` = `phone` |
| 화면 비율 | 세로(스마트폰). Player 모바일 빌드 또는 데스크톱 창에서 실행 |

RoomKit 원칙(`.agents/skills/roomkit/SKILL.md`)을 그대로 따른다.

- **화면은 `rk.state`로 그린다.** 서버가 힌트폰에 주는 durable state는 `phone.quest` 하나이며, 체크포인트마다 화면에 필요한 값을 전부 담아 다시 보낸다. 페이지가 늦게 열리거나 새로고침·재접속해도 서버가 같은 상태를 다시 보내므로 상태만 보고 그리면 된다. 상태가 없으면 `rk.state.name === 'default'`(세션 시작 전·기기 리셋 직후)이다.
- **메시지는 연출에만 쓴다.** `fx` 메시지는 한 번만 오고 다시 재생되지 않으므로, 놓쳐도 화면이 깨지지 않게 만든다.
- **판단은 서버가 한다.** 힌트폰은 서버가 보낸 힌트 데이터로 코드를 열고(§4.1) 트리거를 보고할 뿐, 다른 기기의 진행을 바꾸지 않는다. 예외는 프로젝트 전체 관례대로 "정답 검증은 클라이언트"(보너스 패턴)이다.

## 2. 빠른 시작

```sh
cd phone && pnpm install && cd ..
rk dev            # 개발 서버(5173·5174) 기동 → 테스트 세션 생성 → Player가 main·alex·ophelia·noah·eva·lily·hintphone 창을 연다
```

- Player 디버그 창(또는 Studio 세션 대시보드)에서 **세션 시작**을 누르면 `phone.quest`가 `prologue-start`로 들어온다.
- 특정 시점으로 바로 가기: 디버그 창의 수동 이벤트 `건너뛰기 — …` 버튼, 또는 `rk session trigger <sessionId> skip.p2-start`. 건너뛰기는 7개뿐이다: `skip.p1-safemode`·`skip.p1-lily`·`skip.tr-lever`·`skip.p2-start`·`skip.p2-security`(→ step `p2-return`)·`skip.end-love-v`·`skip.end-lever`, 그리고 `reset.all`(→ `prologue-start`). 그 밖의 `step`은 진행으로만 도착한다(도착 상태는 `docs/debug-and-recovery.md` §4).
- 힌트 푸시(코드 입력 없이 힌트 표시): `rk session hint <sessionId> hint.09-alone --step 1`.
- 디버그 창의 힌트폰 기기 행 "+" 메뉴에서 `phone.quest` 값을 직접 넣어 볼 수 있다(페이지가 `states: ['phone.quest']`를 선언했을 때 목록에 뜬다).
- 일반 브라우저에서 열면 Player 브리지가 없어 상태·힌트·타이머가 동작하지 않는다(`rk.outsidePlayer === true`). 디자인 작업은 로컬 mock으로 하고, 연동 확인은 `rk dev`로 한다.

## 3. 서버 → 힌트폰

### 3.1 state `phone.quest` (durable, 힌트폰의 유일한 상태)

| 필드 | 타입 | 의미 |
|---|---|---|
| `mode` | `'idle' \| 'lily' \| 'vea' \| 'off'` | 화면 모드. `idle` 안전 모드 전 잠금 화면(코드 입력만), `lily` 1부 릴리 안내 프로그램, `vea` 2부 비아 챗, `off` 탈출 엔딩 암전 |
| `step` | string | 진행 체크포인트 키(아래 표). 분기·연출 판단은 이 값으로 한다 |
| `room` | `'alex' \| 'ophelia' \| 'noah' \| 'eva' \| 'lily' \| ''` | 우주선 지도에서 하이라이트할 방. 빈 문자열이면 하이라이트 없음 |
| `title` | string | 현재 목표 제목(1부 "현재 목표: …", 2부 조사 장소) |
| `body` | string | 안내 본문. 2부는 비아 말투의 한 줄(대본의 안내 대사와 같은 말) |
| `locked` | boolean(선택) | 1부 노아 추가 잠금 중(`p1-noah`·`p1-hidden-opened` — 체크포인트의 `panel.extra`)에만 `true`. 이때 `room`은 `noah`(다음 방인 오펠리아를 알리지 않고 노아의 방에 멈춘다)이고, 힌트폰은 목표 창을 **잠근다**: 눌러도 지도가 열리지 않고 `phone:quest-tap`도 보내지 않으며(그래서 승인 차례 음성도 없다), 자물쇠 아이콘과 뭉개진 글자(제목은 크게, '노아의 방'은 살짝)로 보인다. 힌트 코드·채팅 등 나머지는 그대로 동작한다. 잠금이 풀리면(`p1-noah-hidden`, `locked: false`) 지도가 다시 눌린다 |
| `line` | string(선택) | 2부: 본문이 대본의 "비아 (힌트폰)" 줄이면 그 대본 번호(`9-10`·`10-13`·`10-52`·`11-06`·`12-12`·`13-13`(13-13+13-14)·`14-09`), 아니면 빈 문자열. 지도 창을 누를 때 `phone:quest-tap`으로 그대로 돌려보낸다(§4.4) |

진행 이벤트와 모든 건너뛰기(`skip:*`)·리셋(`reset:all`)이 매번 이 상태를 다시 보낸다. 값이 같으면 helper가 중복을 걸러 `state` 이벤트가 나지 않는다. 체크포인트별 값(`author.mjs`의 `CK` 표가 기준이며 이 표는 거기서 생성했다):

| step | phase | mode | room | title | body |
|---|---|---|---|---|---|
| `prologue-start` | prologue | `idle` | — | 잠금 화면 | 힌트 코드를 입력할 수 있습니다. |
| `p1-safemode` | part1 | `lily` | `alex` | 현재 목표: 알렉스의 승인 확보 | 알렉스의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1-alex-approved` | part1 | `lily` | `alex` | 현재 목표: 알렉스의 기록 확인 | 알렉스의 폴더에서 통신 기록과 현재 소모량을 확인하십시오. |
| `p1-alex` | part1 | `lily` | `ophelia` | 현재 목표: 오펠리아의 승인 확보 | 오펠리아의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1-ophelia-approved` | part1 | `lily` | `ophelia` | 현재 목표: 오펠리아의 기록 확인 | 연구 보고서 안의 규칙을 찾아 비공개 기록의 잠금을 푸십시오. |
| `p1-ophelia-private` | part1 | `lily` | `ophelia` | 현재 목표: 오펠리아의 기록 확인 | 비공개 연구 기록을 확인하십시오. |
| `p1-ophelia` | part1 | `lily` | `noah` | 현재 목표: 노아의 승인 확보 | 노아의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1-noah-approved` | part1 | `lily` | `noah` | 현재 목표: 노아의 기록 확인 | 노아의 폴더를 확인하십시오. |
| `p1-noah` | part1 | `lily` | `noah` | 추가 잠금 감지 | 노아가 다음 단계에 추가 잠금을 걸어 두었습니다. |
| `p1-hidden-opened` | part1 | `lily` | `noah` | 추가 잠금 감지 | 노아의 숨겨진 기록을 확인하십시오. |
| `p1-noah-hidden` | part1 | `lily` | `eva` | 현재 목표: 에바의 승인 확보 | 추가 잠금이 해제되었습니다. 에바의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1e-public-hidden` | part1 | `lily` | `ophelia` | 현재 목표: 오펠리아의 기록 확인 | 연구 보고서 안의 규칙을 찾아 비공개 기록의 잠금을 푸십시오. |
| `p1e-private-hidden` | part1 | `lily` | `ophelia` | 현재 목표: 오펠리아의 기록 확인 | 비공개 연구 기록과 숨겨진 기록을 확인하십시오. |
| `p1e-ophelia` | part1 | `lily` | `noah` | 현재 목표: 노아의 승인 확보 | 노아의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1e-noah-approved` | part1 | `lily` | `noah` | 현재 목표: 노아의 기록 확인 | 노아의 폴더를 확인하십시오. |
| `p1e-noah` | part1 | `lily` | `eva` | 현재 목표: 에바의 승인 확보 | 에바의 방 태블릿에 승인 코드를 입력하십시오. |
| `p1-eva-approved` | part1 | `lily` | `eva` | 현재 목표: 에바의 기록 확인 | 에바의 폴더에서 메모와 『탈출』 프로젝트 설계를 확인하십시오. |
| `p1-eva` | part1 | `lily` | `lily` | 현재 목표: 릴리의 승인 확보 | 릴리의 방 — 릴리의 컴퓨터에 승인 코드를 입력하십시오. |
| `p1-lily-approved` | part1 | `lily` | `lily` | 안전 모드 해제 중 | 릴리 폴더의 기록을 모두 확인하십시오. |
| `p1-lily` | part1 | `lily` | `lily` | 복구 안내 완료 | 안전 모드가 해제되었습니다. 메인 데이터베이스를 확인하십시오. |
| `tr-project-id` | transition | `lily` | `lily` | 복구 안내 완료 | 『탈출』 프로젝트 — 실행자의 신원을 확인합니다. |
| `tr-alone` | transition | `lily` | `lily` | 복구 안내 완료 | 실행자 확인 — 에바 님이 가장 좋아하는 단어. |
| `tr-lever` | transition | `lily` | `lily` | 복구 안내 완료 | 『탈출』 준비 완료 — 『행성·탈출』 레버를 아래로 내리십시오. |
| `tr-interrupt` | transition | `lily` | — | … | 탈출 절차가 중단되었습니다. 안내 프로그램이 응답하지 않습니다. |
| `p2-start` | part2 | `vea` | `alex` | 알렉스의 방 2차 조사 | 열쇠 챙겼지? 그럼 알렉스 방으로 가 보자! |
| `p2-alex-opened` | part2 | `vea` | `alex` | 알렉스의 방 2차 조사 | 복구된 통신 기록을 읽어 보자. |
| `p2-alex` | part2 | `vea` | `ophelia` | 오펠리아의 방 2차 조사 | 제온 보고서를 다시 보러 오펠리아 방으로 가 보자! |
| `p2-ophelia-opened` | part2 | `vea` | `ophelia` | 오펠리아의 방 2차 조사 | 오, 열렸다. 빨리 읽어 봐. |
| `p2-ophelia` | part2 | `vea` | `noah` | 노아의 방 2차 조사 | 혹시 노아가 가져간 거 아냐? 노아 방에 가 보자! |
| `p2-noah-opened` | part2 | `vea` | `noah` | 노아의 방 2차 조사 | 노아의 기록이 열렸어. 끝까지 들어 보자. |
| `p2-noah` | part2 | `vea` | `eva` | 에바의 방 2차 조사 | 네 방에 가 보자. |
| `p2-eva-file` | part2 | `vea` | `eva` | 에바의 방 2차 조사 | 아까 잠겨 있던 ‘뇌파 장치’ 파일부터 열어 보자. |
| `p2-eva-button` | part2 | `vea` | `eva` | 에바의 방 2차 조사 | 근데 너도 제온 맞고 기억 날아갔잖아. 너도 되찾을 수 있는 거 아냐? |
| `p2-eva-code` | part2 | `vea` | `eva` | 에바의 방 2차 조사 | 지금은 네 방 금고 속 상자를 열어야 해! 머리띠에 적힌 코드를 네 태블릿에 넣어 봐! |
| `p2-eva-transmit` | part2 | `vea` | `eva` | 뇌파 전송 | 머리띠를 착용해 줘. 곧 전송이 시작돼. |
| `p2-return` | part2 | `vea` | `lily` | 릴리의 방 2차 조사 | 지금은 릴리의 방에서 보안 파일을 열어야 해! |
| `p2-security` | part2 | `vea` | `lily` | 릴리의 방 2차 조사 | 보안 파일의 잠금이 해제됐어. |
| `p2-confession` | ending | `vea` | `lily` | 최종 콘솔 | 본인 확인 — 에바 님이 가장 좋아하는 단어. |
| `end-love-v` | ending | `vea` | `lily` | 최종 콘솔 | 다시 만들어 봐. 이번에는 혼자라는 사실로 끝나는 답 말고, 그걸 알고도 앞으로 갈 수 있게끔. |
| `end-lever` | ending | `vea` | `lily` | 최종 선택 | 떨린다. 나 이런 거 처음이야. |
| `end-planet` | ending | `vea` | — | 공개 구조 신호 송출 중 | 좌표 전송 중 · 생체 반응 전송 중 · 여기는 알파… |
| `end-escape` | ending | `off` | — |  | 전원 차단 |

같은 `step` 안에서 본문만 한 번 더 바뀌는 곳(방에 들어가 처음 문서를 연 뒤 서버가 `phone.quest`를 다시 보낸다 — lines.md의 "비아 (힌트폰)" 줄): `p2-start`에서 통신 기록을 열면 _지금은 알렉스 방에서 금고 암호를 풀어야 해!_(10-13), `p2-alex`에서 보고서를 열면 _지금은 오펠리아 방에서 공동 연구 기록 암호를 찾아야 해!_(11-06), `p2-ophelia`에서 큐브를 열면 _지금은 노아 방에서 숨겨진 기록을 찾아야 해!_(12-12). 대본에 비아(힌트폰) 줄이 없는 `p2-alex-opened`·`p2-noah-opened`·`p2-eva-transmit`·`p2-security` 본문은 중립 문구다(`docs/server-contract-changes.md` §10).

`p1e-*` 다섯 줄은 오펠리아 보고서에 '최적해'를 먼저 입력했을 때의 분기다(숨겨진 기록이 먼저 열리고, 노아의 메모를 읽으면 노아의 대사 뒤 추가 잠금 없이 에바 방이 켜진다). `p1-eva-approved`에서 본선과 합류한다.

읽는 법: `mode`가 `lily`→`vea`로 바뀌는 지점이 2부 시작(`p2-start`)이고, 그 직전에 `fx: vea-takeover`가 온다. `tr-interrupt`는 레버를 내린 직후 화면이 멈춘 상태(메인 컴퓨터에 주황 V 등장, 비아 등장 대사)라 힌트폰은 "응답 없음" 느낌으로 둔다. 엔딩 두 종류는 `end-planet`(mode `vea`, 송출 중)과 `end-escape`(mode `off`, 암전)이며, 이어서 세션이 종료되면 기기가 리셋되어 `default` 상태가 된다.

### 3.2 message `fx` (transient 연출 지시)

필드 `{ name: string, params?: object }`. 방 기기들과 같은 메시지 애셋을 쓴다. 힌트폰에 오는 `name`:

| name | 시점 | 연출 |
|---|---|---|
| `safemode-detected` | 메인 컴퓨터 본인 확인 실패 → 확인 → 1부 시작. `phone.quest`가 `p1-safemode`로 바뀐 **직후** | "안전 모드 감지 / 릴리가 미리 등록해 둔 복구 안내를 시작합니다" 알림 → 안내 프로그램이 열리며 현재 목표 카드·지도 하이라이트 표시 |
| `vea-takeover` | 전환부 비아 등장 대사 → 확인 → 2부 시작. `phone.quest`가 `p2-start`로 바뀌기 **직전** | 릴리 안내 프로그램이 비아에게 넘어가는 전환(주황 V, 글리치 등). 전환 중에 `p2-start` 상태가 도착하므로 전환이 끝나면 비아 모드 화면을 그린다 |

둘 다 서버가 기다리지 않는다(`waitUntilEnd: false`). 핸들러에서 Promise를 돌려줄 필요는 없다. `sys.message`·`ui.lock` 메시지는 방 기기용이며 힌트폰에는 오지 않는다.

### 3.3 힌트 코드 (hint 애셋)

힌트 코드와 보너스 코드(FUEL)는 모두 RoomKit **hint 애셋**이다. 스토리 코드(2NN·299)는 2026-11-15에 없앴다 — 스토리카드는 같은 문제의 힌트 코드에 붙어 먼저 뜬다. 힌트폰은 코드를 `rk.hint.submit(code)`로 제출하고, 응답(`HintShow`)의 `params.type`으로 힌트·보너스 패턴 락을 구분해 다른 템플릿으로 렌더한다. 코드는 Studio나 `rk asset update <key> --code <새 코드>`로 바꿀 수 있고, 본문은 `rk asset update <key> --data`(또는 `author.mjs` 재실행)로 바꾼다. 힌트 코드는 노션 「문제 모음」의 값이다.

`params` 스키마:

| `params.type` | 나머지 params | 단계 | 렌더 |
|---|---|---|---|
| `hint` | `puzzle`(문제 번호 두 자리), `room`(alex\|ophelia\|noah\|eva\|lily), `title`, `story?`(`{card, person, title, html}` — 먼저 보일 스토리카드) | `steps[]` 여러 단계 + 정답이 정해진 문제는 `answer` | 힌트 뷰: 단계 이동(`prev/next`), 마지막에 정답 공개(`showAnswer`) |
| `bonus-lock` | `card: '13.5'`, `person: 'eva'`, `title`, `pattern: number[]`(3×3 인덱스 0~8, 그리는 순서) | 1단계(풀이 전 카드) + `answer`(성공 후 카드) | 풀이 전 카드와 3×3 패턴 그리기 UI. "정답 보기" 버튼은 숨긴다(§4.2) |

힌트 코드는 노션 「문제 모음」의 힌트코드 열, 단계·정답은 각 문제 페이지의 「문제 힌트」·「문제 정답」 그대로다(2026-11-14). 문제 1(본인 확인)은 힌트가 없고, 코드 `SELF`(2026-11-15)를 넣으면 스토리카드 1 뒤 「힌트 보기」에 「못 푸는 문제입니다. 다음 문제로 넘어가시죠.」 한 줄만 뜬다(`answer: null`·단계 1개). 문제 16(엔딩 최종 레버) 코드 `LVER`: 스토리카드 16 뒤 단계 5개와 정답 — ① 조금만 기다려 보자. 뭔가 생각이 더 날 수도 있으니까. ② 에바 태블릿의 설계도 파일이 달라진 것 같다 ③ 왜 ‘행성탈출 프로젝트’일까? ④ 『행성·탈출』 로고 그림(planet 위·escape 아래, `tools/roomkit/hint-images/lever-planet-escape.png`) ⑤ 에바의 금고에 있던 고리를 레버에 끼울 수 있을 것 같다 / 정답: 고리를 끼워 위에서 봤을 때 화살표가 지구를 가리키게 하면 위로 올릴 수 있다(2026-11-15). 힌트 단계 그림은 `rk upload`로 올린 저장 키를 `tools/roomkit/hint-images/keys.json`에 적고 `author.mjs`에서 `{ image: '파일 이름' }`로 쓴다.
문제 5(HIDE)는 스토리카드 5가 없어 노아 폴더의 메모(「내가 가진 정보는 **다른 곳**에 옮겨 놨다. 찾을 생각 말도록.」)를 카드로 먼저 보인다. 프롤로그 카드는 힌트 코드가 없어 힌트폰에서 볼 수 없다(인쇄물만).
인쇄 글씨체에서 D와 O가 헷갈려서, 코드의 D·O를 서로 바꾼 조합도 같은 힌트의 별칭 애셋(`<key>.alias-<별칭>`)으로 받는다(표의 `·` 뒤).
`params.story`(카드 번호·인물·제목·본문 HTML)가 있는 힌트는 코드를 넣으면 그 스토리카드를 먼저 보이고, 카드 아래 「힌트 보기」를 눌러야 힌트 1(이미 받아 둔 첫 단계)이 뜬다. 힌트 창 제목은 「문제 N · 제목」.

| 코드 | key | 문제 | 먼저 보이는 스토리카드 |
|---|---|---|---|
| NAME | `hint.00-name` | 이름 입력(LILY) | 0 |
| SELF | `hint.01-verify` | 본인 확인(풀 수 없음 — 「못 푸는 문제입니다. 다음 문제로 넘어가시죠.」, 정답 없음) | 1 |
| ALEX | `hint.02-alex-nav` | 알렉스 항법판(STAR) | 2 |
| OPHE · DPHE | `hint.03-ophelia-report` | 오펠리아 보고서 규칙(끝없는탐구) | 3 |
| NOAH · NDAH | `hint.04-noah-shelf` | 노아 책장(PLANET / ESCAPE) | 4 |
| HIDE · HIOE | `hint.05-ophelia-optimal` | 노아의 숨겨진 기록(최적해) | 노아의 메모 |
| EVA | `hint.06-eva-pun` | 에바 말장난(JOIN) | 6 |
| LILY | `hint.07-lily-badge` | 릴리 사원증(NONE) | 7 |
| WHOU · WHDU | `hint.08-name` | 이름 재입력(EVA) | 8 |
| NONE · NDNE | `hint.09-alone` | ALONE | 9 |
| MIND · MINO | `hint.10-alex-mindmap` | 알렉스 마인드맵(자포자기) | 10 |
| SGMT | `hint.11-ophelia-7seg` | 오펠리아 7세그먼트(HEAL) | 11 |
| CUBE | `hint.12-noah-cube` | 노아 큐브(BRAIN) | 12 |
| BELL | `hint.13-eva-handbell` | 에바 핸드벨(RDLLDRRULULR) | 13 |
| SECU | `hint.14-lily-keyboard` | 릴리 키보드(4610) | 14 |
| LAST | `hint.15-love` | LOVE | 15 |
| LVER | `hint.16-lever` | 엔딩 최종 레버(단계 5개 — 4단계는 로고 그림 — + 정답: 고리를 끼워 화살표가 지구를 가리키게) | 16 |
| FUEL | `story.13-5-bonus` | 보너스 13.5 패턴 락(`bonus-lock`) | — |

응답 payload(`HintShow`)와 오류(`HintError`)의 정확한 모양은 §5.3.

## 4. 힌트폰 → 서버

### 4.1 힌트 코드 — 기기에서 연다 (2026-11-15 밤)

힌트폰은 연결될 때마다(Player 브리지가 붙을 때, 받을 때까지 15초마다) `phone:hint-data`를 보내고, 서버(`ev.phone.hint-data`)가 `phone.hints {data}`로 힌트 애셋 전부를 한 번에 보낸다. `data`는 JSON 문자열 `{ hints: [{ key, code, steps: [{ html, image? }], answer, params }], codes: { <입력 코드(D·O 별칭 포함)>: <hints 번호> } }`이고 `tools/roomkit/author.mjs`의 `PHONE_HINTS`가 hint 애셋에서 만든다(정의는 hint 애셋 하나뿐). 받은 데이터는 기기 `localStorage['pe.hintData']`에도 둔다 — 새로고침 뒤 서버 응답 전에도 코드가 열린다.

- 데이터가 있으면 코드 입력·「힌트 보기」·「다음」·「정답」은 서버에 묻지 않고 바로 연다(`player-adapter.js` `hintFor`·`localPage` — 서버 `HintShow`와 같은 모양으로 만들어 같은 화면 코드로 보낸다). 스토리카드 먼저·순서 막기(「이전 스토리카드를 먼저 입력해 주세요.」)·다시 넣으면 보던 단계까지 펼침은 그대로다. 코드는 앞뒤 공백을 빼고 대문자로 맞춘다.
- 없는 코드는 바로 「등록되지 않은 코드입니다.」.
- 서버에는 기다리지 않는 트리거로만 알린다(세션 기록용, `ops/tools/report.mjs`가 센다 — 2026-11-17부터 `hint-used`만 서버 이벤트 `ev.phone.hint-used.<코드>`가 받아 행성 엔딩 기록 화면의 힌트 사용 횟수(`vars.hintsUsed`)에 더한다. 나머지는 이벤트 없음): 힌트를 처음 펼침 `phone:hint-used:<코드>`, 「다음」 `phone:hint-step:<코드>:<n>`(n = 새로 보인 힌트 번호, 2부터), 「정답」 `phone:hint-answer:<코드>`, 없는 코드 `phone:hint-wrong:<입력>`. 코드는 원래 코드다(별칭 NDAH를 넣어도 SECU).
- 코드를 넣어 힌트(스토리카드)를 열면 `phone:code-seen {codes}`도 보낸다(2026-11-16, 「이전 스토리카드를 먼저」로 막히면 보내지 않는다). codes는 그 힌트의 코드·별칭 전부(쉼표로). 서버 `ev.phone.code-seen`이 `vars.codesSeen`에 더해 방 화면에 `hint.seen`을 보내고, 방 화면은 아직 안 넣은 코드의 STORY 배지만 반짝인다.
- 단계 그림(`image`)은 서버 주소(서명이 만료됨) 대신 빌드에 넣은 `tools/roomkit/hint-images/` 파일을 쓴다(`App.tsx` `HINT_IMAGES`).
- 데이터를 한 번도 받지 못했으면(첫 연결 직후 등) 옛 길로 `rk.hint.submit(code)`·`next()`·`showAnswer()`를 서버에 보낸다(10초 안에 응답이 없으면 「응답이 없습니다…」). 운영자가 Studio에서 보낸 힌트(`hint:show`)도 그대로 받고, 그 뒤 「다음」은 데이터로 연다.
- 보너스 FUEL은 풀이 전 카드만 데이터에 있다. 패턴 판정과 성공 카드는 서버에만 있다(§4.2).
- FUEL을 코드로 넣으면 스토리카드 13.5 앞에 보너스 안내 팝업이 먼저 뜬다(2026-11-16): 「이 문제는 보너스 문제입니다. 큰 스토리 진행과는 관련이 없으나 엔딩이 달라지긴 합니다. 시간이 넉넉하다면 지금 푸시고, 아니면 엔딩을 보시고 푸셔도 됩니다.」 + 「확인」 → 스토리카드 13.5 → 「다음」 → 패턴. 운영자가 보낸 힌트(서버 `hint:show`)는 팝업 없이 카드부터.

### 4.2 원본 7점 패턴과 채팅 (새 로컬 정의)

원본 화면의 중앙+둘레 6점 패턴을 사용한다. 기존 3×3 임시 패턴과는 호환되지 않는다.

- `phone:bonus-submit {pattern,requestId}` → 서버 판정 → `phone.bonus {requestId,solved,html}`. 성공 전에 카드 본문을 반환하지 않는다.
- 진행 속도 경고(2026-11-21): 서버가 `phone.pace {kind, needMs}`를 보낸다 — 「방탈출 시작」에 `p1`(남은 50분 = 55분), 2부 방이 바뀌는 지점(알렉스 입장·MIND·HEAL·큐브·머리띠·4610)에 `room`(엔딩 레버까지 지난 팀 90%가 걸린 시간, `author.mjs` `PACE_NEED_MIN`), 세션 시작·건너뛰기에 끔(1부 이전 체크포인트는 `p1`), 연결 때(`ev.phone.hint-data`) 마지막 기준을 다시. 힌트폰은 남은 시간 ≤ needMs면 늦음 — `p1`은 1부 동안 매초, `room`은 받은 순간 한 번(같은 기준을 다시 받으면 다시 판단하지 않음). 전환부 시작(『행성·탈출』 실행)에 `hold` — 1부 매초 판단만 멈추고 늦음 아이콘은 그대로(1부 기준은 "55분에 아직 1부인 팀"). 늦어진 순간 중앙 창(테마색 모래시계·「진행도가 늦습니다. 이 속도라면 엔딩까지 보지 못할 수 있으니 주의해주세요.」·「확인」, 확인까지 2.5초마다 진동), 그 뒤 상태 줄 오른쪽 위 모래시계(누르면 창을 다시 연다), 이어서 늦으면 진동 없이 아이콘만, 따라잡으면 사라진다(`phone/build/player-adapter.js` PACE_*).
- 판정은 원본 데이터의 패턴을 사용하며 성공을 세션 변수에 저장한다. 첫 성공만 운영자에게 알린다.
- 판정은 제출할 때마다 그 패턴으로만 한다(2026-11-16 — 전에는 한 번 맞히면 그 뒤 어떤 패턴이든 정답이었다). 한 번 맞힌 힌트폰은 패턴 화면을 다시 띄우지 않는다: FUEL을 다시 넣거나 카드의 「다음」을 누르면 안내 팝업·패턴 없이 맞힌 카드로 바로 간다(`pe.bonusSolved` localStorage, 새 판 prologue-start에서 비운다).
- 새 hint 애셋에는 보너스 `answer`와 `params.pattern`을 넣지 않는다. 예전 `phone:bonus-success` 이벤트는 사용하지 않는다.
- `phone:chat {text}`는 서버 대화 기록(운영자 채팅 창)으로 간다 — 대시보드 알림은 띄우지 않는다(2026-11-14). 운영자는 `phone.chat {text}`로 답장하고, 답장이 오면 힌트폰이 진동한다(`navigator.vibrate`, 지원 기기만). 화면은 가짜 자동 답장을 생성하지 않는다.
- **운영자 채팅 창(2026-11-14):** 운영 PC 브라우저에서 쇼케이스 사이트 주소에 `?op=1`을 붙여 연다(Player 불필요). 기기 코드 `OPER`(운영자 채팅)로 지금 세션에 붙어 대화를 말풍선으로 보이고 답장한다. 서버가 대화를 `vars.chatLog`에 쌓아(`ev.phone.chat`·`ev.op.reply`) 바뀔 때마다 `op.chat {log}`로 통째로 보내고, 창이 붙으면 `op:sync`로 지금까지의 대화를 받는다. 답장(`op:reply {text}`)은 서버가 `phone.chat`으로 힌트폰에 보낸다. 테스트 세션은 `?op=1&code=<rk-…>`. Player로 띄울 때는 운영자 채팅 기기의 시작 웹사이트(`?op=player`, Helper)로 뜬다 — 운영자 창은 어떤 소리도 내지 않는다(효과음·말풍선 알림음 없음, 소리는 보내지 않는다). 대화 기록은 새 세션 시작과 프롤로그로 되돌리기(전체 리셋) 때 힌트폰과 함께 비운다(`CHAT_CLEAR`). 힌트폰의 운영자 말풍선은 글 길이에 맞춘다.
- `phone.quest.progress`는 선택적인 서버 진행도 필드다. 화면에서 임의로 게임 진행을 추정하지 않는다.
- 힌트폰도 `ui.reset`을 받아 입력·채팅·열린 카드·대기 요청을 정리한다(서버는 모든 건너뛰기·`reset.all`에서 방 기기 6대와 함께 `hintphone`에도 `ui.reset`을 보낸다).

실제 서버에서 사용하려면 검토 후 수정된 정의를 반영해야 한다. 원격 서버 반영·배포는 수행하지 않았다.

### 4.3 (없어짐) 트리거 `phone:lever-hint`

`phone:lever-hint` 트리거는 2026-11-14에 뺐다. 레버 대기 단계는 서버가 10초 간격으로만 흘려보낸다(`ev.lever.auto`). 문제 16 힌트 코드 `LVER`(2026-11-15)는 트리거 없이 힌트만 보여 주고 대기 단계를 건드리지 않는다.

### 4.4 트리거 `phone:quest-tap` (2026-11-13)

| 트리거 | payload | 보내는 시점 | 서버 동작 |
|---|---|---|---|
| `phone:quest-tap` | `{ line }` — 보고 있는 `phone.quest.line` | 2부(`mode: 'vea'`) 목표 창(비아 얼굴·목표·방)을 눌러 우주선 지도를 열 때마다. `line`이 빈 문자열이면 보내지 않는다 | `ev.phone.quest-tap`: `line`이 "비아 (힌트폰)" 줄 번호이고 힌트폰에서 그 줄이 재생 중이 아니면 `phone:say:<번호>` → `ev.phone.say.<번호>`가 `dlg.phone.<번호>`를 **힌트폰 플레이어(`hintphone-player`)에서만** 재생한다. 누를 때마다 다시 재생하고, 재생 중 누름은 무시한다(`vars.phoneSayUntil`, 끊긴 런은 2×길이+5초 뒤 풀림) |
| `phone:quest-tap` | `{ line: 'turn' }` | 1부(`mode: 'lily'`, 전환부 제외) 목표 창을 눌러 원본 지도가 열릴 때마다 | `ev.phone.quest-tap`: 지금 승인 차례(`vars.phoneTurn` — 체크포인트마다 힌트폰 상태와 함께 서버가 적는다. "기록 확인 중"에도 그 사람, 노아 추가 잠금 중에는 비운다 — `locked`라 클라이언트도 보내지 않는다)가 있으면 `phone:say:turn:<사람>` → `ev.phone.say.turn.<사람>`이 `dlg.approval-turn.<사람>`("현재는 ○○ 님의 승인 코드를 입력할 차례입니다.", 1-23…1-27)을 힌트폰에서만 재생한다. 차례가 없으면(안전 모드 전·DB 열림 뒤·전환부) 침묵. 같은 `phoneSayUntil`로 재생 중 누름은 무시. `line: 'turn:<사람>'`을 직접 보내면 받지 않는다 |

이 줄은 자동으로 나가지 않는다 — 힌트폰에서 비아가 말하는 것은 지도 창을 눌렀을 때뿐이다. 힌트폰은 자막 슬롯을 받아(`renders.subtitle`) 자막이 있는 동안 비아 얼굴 옆에 파형을 띄운다(Player 자막 상자는 그리지 않는다).

그 밖의 트리거는 없다. 2부 방 도착 감지는 그 방의 차례(`phone.quest.room`과 같은 `home.focus`)일 때 방 기기에 로그인해 바탕화면에 들어가는 순간(`<room>:enter`, 릴리의 방은 릴리의 컴퓨터 `lily:enter` 또는 메인 컴퓨터 `main:enter` 중 먼저 온 것)이, 에바 2부의 머리띠 코드는 에바 방 태블릿의 트리거(`eva:device-ok`)가 맡는다(뇌파 전송은 착용 안내 뒤 서버가 바로 시작한다 — `eva:transmit`은 없어졌다). 필요해지면 `phone:arrive {room}` 같은 트리거를 `author.mjs`에 추가한다.

### 4.5 메모 (2026-11-14)

메인 화면 위쪽, 채팅 단추 왼쪽의 메모 단추(`data-act="memo"`)가 손으로 그리는 메모장(`S.view = 'memo'`)을 연다. 서버와는 아무것도 주고받지 않는다(트리거·state 없음).

- 머리줄(뒤로·"메모"·시계) 아래 화면 가득 캔버스(`#pv-memo`)에 손가락·포인터로 그린다. 펜은 그 부의 테마색(1부 릴리 보라·2부 비아 주황, `--a`) 3px 둥근 선. 아래 단추는 **되돌리기**(마지막 획 지움)와 **전체 지우기** 둘뿐이다. 키보드는 없다.
- 그림은 기기 메모리(`S.memo` = 획 배열, 획 = `[x, y]` 점 배열 — 캔버스 CSS 픽셀, 폰의 `scale()`을 되돌린 값)에만 둔다. 화면을 새로 그릴 때마다(`render()`) 획 목록에서 다시 그리고, 그리는 중인 획만 점마다 이어 그린다. 뒤로 갔다 다시 열거나 1부→2부로 넘어가도 남고, 새 판(`prologue-start`)과 `ui.reset`에서 비워진다. 새로고침하면 사라진다(저장 없음).
- 채팅과 같은 때만 열린다: 전환부(`S.trans`)·연결 끊김·엔딩에서는 눌러도 열리지 않고 엔딩에는 단추도 없다.
- 구현: `phone/build/player-adapter.js`(`vMemo`·`bindMemo`·`MEMO_BTN`), `upstream-hintphone.mjs`의 `replace` 한 곳(화면 목록에 `memo: vMemo`), `phone/src/style.css`. 원본 `힌트폰_논리도.html`은 그대로다.

## 5. `@roomkit/helper-react` 사용법

전체 API는 `.agents/skills/roomkit/references/helper.md`. 힌트폰에서 쓰는 부분만 추린다.

### 5.1 초기화 (최상위에서 한 번)

```tsx
// main.tsx / App.tsx — 절대 언마운트되지 않는 최상위에서 한 번만. options는 마운트 때 한 번 읽는다.
<RoomKitProvider options={{ lockdown: import.meta.env.PROD, states: ['phone.quest'], messages: ['fx'] }}>
  <Phone />
</RoomKitProvider>
```

`states`/`messages`는 디버그 창 목록용 선언일 뿐 전달을 거르지 않는다. `renders`는 기본값(미청구)으로 둔다. 힌트폰은 자막·비디오를 그리지 않고, 힌트 코드 오버레이(`hintCode`)도 Player 기본 오버레이를 쓴다.

### 5.2 상태로 화면 그리기

```tsx
const rk = useRoomKit();
const q = rk.state.name === 'phone.quest' ? (rk.state.payload as PhoneQuest) : null;
if (!q || q.mode === 'idle') return <LockScreen />;      // default(세션 전)·프롤로그: 코드 입력만
if (q.mode === 'off') return <Blackout />;
return q.mode === 'lily'
  ? <LilyGuide step={q.step} room={q.room} title={q.title} body={q.body} />
  : <VeaChat step={q.step} room={q.room} title={q.title} body={q.body} />;

useRoomKitMessage('fx', (p) => {
  if (p.name === 'safemode-detected') showSafeModeAlert();
  if (p.name === 'vea-takeover') playTakeover();
});
```

`useRoomKitState('phone.quest', (payload) => …)`는 상태가 바뀔 때의 부수 효과(알림음, 지도 애니메이션)에 쓴다. 같은 값이 다시 오면 호출되지 않는다.

### 5.3 힌트 코드

`rk.hint`는 힌트 컨트롤러 파사드다.

| 멤버 | 의미 |
|---|---|
| `data: HintShow \| null` | 지금 보여 줄 단계. `null`이면 대기 |
| `error: HintError \| null` | 마지막 오류. 다음 성공 응답에서 지워진다 |
| `pending` | 요청 진행 중(응답 없으면 10초 뒤 자동 해제) |
| `hasPrev` / `hasNext` / `nextIsAnswer` | 단계 이동 가능 여부. `hasNext`는 정답 공개를 포함 |
| `counts` | `{ hintsUsed, stepsViewed, totalShows, answersOpened, wrongCodes }` (브라우저 수명 동안) |
| `submit(code)` | 코드 제출(공백 제거, 빈 값 무시) |
| `prev()` / `next()` / `showAnswer()` / `dismiss()` | 단계 이동·정답·닫기 |

`HintShow`: `{ hintId, code, step(0부터), stepCount, hasAnswer, isAnswer, textHtml(신뢰된 HTML), imageUrl \| null, params }`. `params`는 §3.3의 스키마이며 모든 단계에 같은 값이 붙는다.

`HintError.reason`: `unknown_code`(없는 코드; `error.code`에 입력값 에코) · `unknown_hint` · `invalid_step` · `not_hint_device`(기기가 힌트 기기가 아님 — `hintphone`은 설정됨) · `session_not_running`(세션이 시작 전·일시정지·종료).

헤드리스 컴포넌트 `HintInput`(`variant: 'keypad' | 'text'`, `maxLength` 기본 8)과 `HintRenderer`(단계 이동·정답·닫기 버튼, 한국어 기본 라벨)는 의미 있는 DOM과 클래스 훅(`rk-hint-input`, `rk-hint`)만 내보내고 스타일은 없다. 스토리 카드·패턴 락처럼 모양이 전혀 다른 템플릿은 `rk.hint.data`를 직접 읽어 렌더하고, `HintRenderer`는 `params.type === 'hint'`일 때만 쓰는 식이 편하다.

```tsx
const h = rk.hint;
if (h.data?.params.type === 'story') return <StoryCard card={h.data.params.card} person={h.data.params.person} html={h.data.textHtml} onClose={h.dismiss} />;
if (h.data?.params.type === 'bonus-lock') return h.data.isAnswer ? <BonusSuccess html={h.data.textHtml} /> : <PatternLock pattern={h.data.params.pattern} onSolved={() => { rk.trigger('phone:bonus-success'); h.showAnswer(); }} />;
return <><HintInput hint={h} variant="keypad" /><HintRenderer hint={h} /></>;
```

운영자가 대시보드나 `rk session hint`로 힌트를 푸시하면 코드 입력 없이 `data`가 바뀐다(힌트 사용으로 기록됨). 이 경우도 같은 렌더 경로를 타게 한다.

### 5.4 타이머

- `rk.remainingMs`: 남은 시간(ms). Player의 로컬 스냅샷을 1초마다 폴링한다(`timerPollMs`로 간격 조정, `false`면 끔). 테마에 제한 시간이 없거나 아직 모르면 `null`.
- `rk.refreshTimer()`: 서버와 재동기화(`{ resync: true }` 기본). 재접속 직후나 운영자가 시간을 조정한 뒤 호출한다.
- 세션 일시정지 중에는 값이 멈춘다. 0이 되면 서버에서 `timer:expired` 이벤트가 나는데 현재 테마에는 그 이벤트가 없다.
- **테마 `행성탈출`의 제한 시간은 105분(`timeLimitMs: 6300000`, 2026-11-13 변경)이다.** 세션이 시작되어 Player가 타이머를 전달하면 `remainingMs`로 표시한다. 시작 전·미연결 상태의 `null`은 별도로 처리한다. 현재 테마에는 `timer:expired` 이벤트가 없어 0초 도달 시 동작 정책을 정하고 구현해야 한다. 테스트 중 조정: `rk session timer <id> --delta 5m | --pause | --resume`.

### 5.5 연결 상태와 그 밖의 것

- `rk.bridge`: `connecting` → `connected`, 약 20초 동안 Player 응답이 없으면 `timeout`. `rk.outsidePlayer`가 true면 "Player 밖에서 열림" 안내를 띄운다. 연결 상태 표시 UI는 이 값으로 만든다.
- `rk.sessionMode`: `test` | `production`.
- `rk.haptics.vibrate(ms)` 등: Player 기기의 햅틱(모바일 빌드만 실제 동작, 데스크톱은 no-op). 알림·정답에 장식으로만 쓴다.
- `rk.call.request()`: 운영자와 음성 통화 요청(production 세션에서만; 테스트 세션은 `test_session`으로 거부). 통화 중(`rk.callState` connecting/connected)에는 페이지 자체 오디오를 음소거한다.

## 6. 검증 방법

```sh
# 1) 가상 기기로 서버 흐름만 확인(Player 없이)
S=$(rk session create --json | jq -r .session.id)
rk device connect --session $S --until-end --json > /tmp/phone.ndjson &   # 모든 기기 코드로 접속해 수신 명령을 기록
rk session start $S --json
rk session trigger $S skip.p2-start --json                               # 힌트폰이 phone.quest(p2-start)를 받는다
jq -c 'select(.payload.type=="state" and .payload.state.stateName=="phone.quest") | .payload.state.payload' /tmp/phone.ndjson
rk session hint $S hint.09-alone --step 0 --json                         # 힌트 푸시
rk session end $S --json

# 2) 전체 플레이(행성 엔딩)와 건너뛰기 전수 검사
tools/roomkit/playthrough.sh
tools/roomkit/skips.sh

# 3) Player에서 실제 사이트로: rk dev → 디버그 창 → 세션 시작. 화면 캡처·DOM 확인:
rk device status --session <id> --wait-ready
rk device eval hintphone --session <id> --file test.js --screenshot phone.png --json
```

`rk device trigger`로 힌트폰 트리거를 흉내 낼 때 기기 코드는 `rk session get <id> --json`의 `testDeviceCodes`에서 `hintphone` 것을 쓴다. 로그는 `tools/roomkit/logs.sh <id>`(64KB 출력 잘림을 피해 페이지 단위로 받는다).

## 7. 미정·주의

- **비아 대사의 출력 위치.** 2부 비아 대사는 지금 각 방 플레이어(스피커·자막)에서 재생되고 힌트폰에는 `phone.quest.body` 한 줄만 간다. 힌트폰 챗 UI에 대사 로그를 그대로 미러링하려면 서버가 대사 줄마다 메시지를 보내도록 `author.mjs`를 바꿔야 한다(결정 필요: 자막 위치, 음성 위치).
- **코드·정답은 플레이스홀더.** 힌트 코드 값, 힌트 본문, 보너스 패턴(`params.pattern`)은 임시값이다. 정답이 미정인 문제(항법판·책장·말장난·사원증·마인드맵·큐브·키보드)는 `answer`에 "(정답 미정 — placeholder)"가 들어 있다.
- **보너스 성공의 저장.** 서버는 세션 로그로만 남긴다(종료 요약에는 안 뜸). 엔딩 화면이나 책자 배부에서 쓰려면 운영자가 로그의 "보너스 성공"을 확인한다.
- **상태 하나 제약.** 힌트폰은 `phone.quest` 하나만 받는다. 열어 둔 힌트·스토리 카드·보너스 카드는 페이지 로컬 상태이며 새로고침하면 사라진다(관례상 무시).
- **시간 만료 정책 미정.** 제한 시간은 105분으로 설정되어 있으며, 0초 도달 시 처리와 UI는 후속 구현 대상이다(§5.4).
- **1부 목표 문구·2부 비아 문구**는 `author.mjs`의 `CK` 표 `phone` 열에서 바꾼다. 문구를 힌트폰이 자체적으로 들고 `step`만 보고 고르는 방식으로 바꿔도 된다(그 경우 `title`/`body`는 무시).

### 힌트 속 살아 있는 그림(2026-11-16)

힌트 단계 HTML에 `<div data-hint-widget="이름">`이 있으면 힌트폰(`phone/src/hintWidgets.tsx`)이 그 자리를 채운다. 원본 렌더러가 화면을 다시 그려도 위젯 노드를 옮겨 꽂아 상태(돌린 자세)가 이어진다. 자리 안의 글은 위젯을 모르는 화면(힌트 편집기·인쇄)에만 보이는 대체 글이다.

- `planet-escape` — 문제 16(LVER) 힌트 4. 위 「planet」(파랑 `#429eff`) · 3D 『행성·탈출』 로고(사이트 `OrbitLogo globe` — 화살표가 지구를 가리키고, 지구도 파랑, 끌어서 돌린다) · 아래 「escape」. 예전 그림 `lever-planet-escape.png`는 더 쓰지 않는다.

