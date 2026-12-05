# RoomKit 개선 제안 — eval을 줄이고 순수 명령으로 대체하기

현재 `tools/roomkit/author.mjs`는 eval을 쓰지 않는다(검증·읽음 추적을 클라이언트로 옮기고 서버는 체크포인트 표만 적용). 아래는 처음 초안이 eval에 기댔던 이유와, 서버 쪽에서 로직을 더 가져가고 싶을 때 필요한 명령들이다. 특히 **기기 하나에 상태 여러 개**를 둘 수 있게 되면 `home` 상태에 quest·panel·autoOpen을 함께 싣는 현재 구조를 풀 수 있다.

## 1. 조건 분기 — `guard` / `branch` 명령 (가장 많음)

현재: 거의 모든 이벤트가 `eval`에서 `if (!cond) return false;`로 시작한다(차례 확인, 이미 처리됨 확인, 페이로드 값 확인).

제안:
- `{"type":"guard","when":"vars.current == 'alex' && !vars.alex.approved"}` — 조건이 거짓이면 시퀀스를 멈춘다. 식은 `{{vars.x}}`·`{{payload.x}}`와 같은 경로에 `==`, `!=`, `&&`, `||`, `!`, `in` 정도만 허용하는 작은 식 언어면 충분하다(JS 샌드박스 불필요).
- `{"type":"branch","when":"...","then":[...],"else":[...]}` — 한 이벤트 안에서 두 결과(정답/오답, 비공개/숨겨진 기록)를 처리. 지금은 `ctx.trigger('<room>:wrong')`로 다른 이벤트를 부르거나, 같은 트리거에 이벤트를 여러 개 두고 각자 가드를 거는 식으로 우회한다.
- `callEvent`에 `when` 필드가 있어도 같은 효과를 낸다.

## 2. 변수 쓰기 — `setVars` 명령

현재: `v.alex.approved = true; v.approved.alex = true; v.current = 'ophelia';` 같은 대입이 eval의 대부분이다.

제안: `{"type":"setVars","values":{"alex.approved":true,"approved.alex":true,"current":"ophelia","nonce":"{{vars.nonce + 1}}"}}` — 경로 대입, 배열 `push`/`remove`(`read[]`에 문서 id 추가·제거), 간단한 산술. 이것과 `guard`만 있어도 승인 코드·잠금 해제·플래그 갱신 이벤트는 eval 없이 쓸 수 있다.

## 3. 정답 검증 — `checkAnswer` 명령 또는 트리거 옵션

현재: 공백 제거·대소문자 무시 정규화와 정답표 비교를 eval이 한다. 테스트 버튼(`payload.test`)과 실제 입력(`payload.code`)의 분기도 eval에 있다.

제안:
- `{"type":"checkAnswer","value":"{{payload.code}}","answers":["끝없는탐구"],"normalize":"trim-case","onFail":[...]}` — 실패 시 중단하거나 `onFail` 명령 실행. 정답을 서버 애셋(예: `answer` 애셋 또는 hint의 `answer`)으로 두면 Studio에서 정답을 고칠 수 있다.
- 이벤트 트리거 정의에 `payloadMatch: {"doc":"comm1"}`를 두면 "같은 트리거 이름을 쓰되 페이로드로 갈라지는" 이벤트(`doc-opened`/`doc-closed`가 문서마다 다른 대사)를 가드 없이 만들 수 있다.

## 4. 파생 값 계산 — 템플릿 식 확장 또는 상태 계산 애셋

현재: "다음 할 일" 문구, 현황판 패널(`{safeMode, approved, current}`), `required ⊆ read` 판정(`pending`)을 `sync()`가 매번 다시 계산한다.

제안:
- 템플릿에 조건식과 조회 허용: `"{{vars.part == 1 ? '1부' : '2부'}}"`, `"{{vars.quest[vars.current]}}"`. 문구 표는 `vars`에 한 번 넣어 두고 조회만 하면 된다.
- 또는 `derived` 변수 정의(테마 수준에서 `panel = {safeMode: vars.safeMode, ...}`처럼 선언)를 서버가 변수 변경 때마다 계산.
- `setState.values`에 객체 리터럴 합성 허용(`{"room":"main","flags":"{{vars.main}}"}`는 이미 되지만, `"{{vars.panel}}"`를 만들려고 eval이 필요했다).

## 5. 이벤트 간 호출 — `ctx.trigger` 대신 `triggerEvent` 명령

현재: 오답 처리와 `folder-done`은 eval 안의 `ctx.trigger(name)`로 다른 이벤트를 부른다.

제안: `{"type":"trigger","name":"alex:wrong","payload":{...}}` 명령. `callEvent`는 이벤트 id를 알아야 하지만 트리거 이름으로 부르면 페이즈별 분기를 서버가 알아서 고른다.

## 6. 세션 초기화·스냅샷 — 변수 프리셋

현재: `session:start`와 건너뛰기 19개가 같은 `buildVars()` 함수를 eval 문자열로 들고 있다.

제안: 테마에 `varPresets`(이름 → 변수 객체)를 두고 `{"type":"loadVars","preset":"p1-noah"}`로 적용. 건너뛰기 이벤트가 `loadVars` + `switchPhase` + `setState` 몇 개로 끝난다. 프리셋은 `rk vars preset set <name> --data @file`로 관리.

## 7. 다이얼로그 전후 자동 잠금

현재: 모든 `playDialogue` 앞뒤에 `sendMessage ui.lock {locked:true/false}`를 붙인다(대사 19개 → 메시지 38개).

제안: `playDialogue`에 `lockUi: true` 옵션(재생 시작·종료 때 Player가 헬퍼로 `ui:lock` 이벤트를 보냄). 재접속 때도 재생 중이면 잠금 상태를 다시 알려 줄 수 있어 메시지 방식의 빈틈(재접속 시 유실)도 사라진다.

## 8. 작은 것들

- `eval`에서 최상위 `return`을 허용하거나 문서에 "함수로 감싸라"를 명시.
- `rk --json` 출력이 64KB를 넘으면 파이프에서 잘린다(`rk session logs --limit 100`). stdout flush 후 종료하도록 수정.
- `rk session logs`에 `--all`(페이지 자동 순회) 옵션.
- 애셋 키를 kind별로 유일하게 하거나(website `phone`과 device `phone` 충돌) 충돌 메시지에 kind를 표시.
- `rk asset sync --file assets.json`: 선언 파일과 서버를 맞추는 공식 명령(없는 것은 만들고, 사라진 것은 삭제 확인). 지금은 author.mjs가 이 일을 한다.
