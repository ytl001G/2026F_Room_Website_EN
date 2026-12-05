# 행성탈출 — 플레이어용 힌트폰

기본 `/`는 **폰 내부 화면만** 표시합니다. 논리도, 탭, 옆 조작판, 편집 패널과 시제품 Start 버튼은 플레이어 DOM에 포함하지 않습니다. 원본 배경·SVG·색·키보드·지도·7점 패턴의 내부 렌더링을 재사용하며, 화면 밖의 폰 모형 테두리를 제거하고 뷰포트에 맞춥니다.

## 실행

Node.js 22 이상, pnpm 10.28.2를 사용합니다. 저장소 루트에서:

```sh
pnpm --dir phone install --frozen-lockfile
pnpm --dir phone dev
```

실제 연동은 인증된 컴퓨터에서 프로젝트 루트의 `rk dev`로 Player 테스트 세션을 열어 확인합니다. 일반 브라우저의 `/`에는 Player 연결이 없으므로 연결 끊김과 시간 미수신 상태가 표시됩니다. 옆 조작판으로 게임을 진행하는 페이지가 아닙니다.

## 상황에 따른 상호작용

- `phone.quest {mode,step,room,title,body,progress?}`로 잠금/릴리/비아/엔딩 화면과 지도 목적지를 표시합니다. `progress`는 서버가 제공할 때 사용하며 클라이언트가 게임 진행을 추정하지 않습니다.
- 타이머는 Helper의 `remainingMs`로 표시합니다. 로컬 모의 카운트다운을 사용하지 않습니다.
- `safemode-detected`, `vea-takeover`는 원본 연출로 표시합니다. 전환 중 새 목표를 받아도 마지막 서버 상태를 유지합니다.
- 코드 입력·다음 힌트·정답은 RoomKit 힌트 API에 요청하고 응답을 받은 뒤 원본 카드 디자인으로 표시합니다. 문제 16 힌트를 표시할 때마다 `phone:lever-hint`를 전송합니다.
- 채팅 입력은 `phone:chat {text}` 트리거로 운영자 알림·로그에 전달합니다. 운영자는 `phone.chat {text}` 메시지로 답장합니다. 자동 가짜 답장은 생성하지 않습니다.
- 패턴은 원본의 **중앙+둘레 6점** 모양을 그대로 사용합니다. `phone:bonus-submit {pattern,requestId}`을 보내고 `phone.bonus {requestId,solved,html}`의 성공 응답 후에만 카드를 엽니다. 성공은 서버 세션 변수에 저장됩니다.
- `ui.reset`은 입력·열린 카드·채팅·대기 요청을 정리합니다. 종료 상태에서는 전체 화면이 검게 꺼집니다.

## 서버 정의 반영 필요

`tools/roomkit/author.mjs`에 채팅 알림, 원본 7점 패턴 서버 판정, 새 메시지 스키마와 힌트폰 리셋을 추가했습니다. **실제 서버에는 아직 반영하지 않았습니다.** 반영 전 기존 서버는 새 채팅·패턴 요청에 응답하지 않습니다.

플래그 없는 author 실행은 애셋을 갱신·삭제하므로 검토 없이 실행하지 마세요. `--export`는 읽기 전용 로컬 정의 내보내기입니다. 라이브 배포도 별도입니다.

원본 238개 파일은 루트 `힌트폰/`에 그대로 보존하며 `upstream.json` 해시로 확인합니다. 그래서 이 저장소에서는 `힌트폰/src/build.sh`(해시로 고정된 `힌트폰_논리도.html`을 다시 만든다)와 `힌트폰/src/run_tests.sh`(저장소 밖 경로를 읽는다)를 실행하지 않습니다. 원본은 줄 끝까지 그대로 받도록 `.gitattributes`에서 `-text`로 둡니다(Windows에서 CRLF로 풀리면 빌드·해시 검사가 깨집니다). 서버 판정은 원본의 임시 7점 정답을 그대로 사용하므로 실제 문제 확정은 별도입니다. 기존 서버의 3×3 임시 패턴은 이 7점 화면과 호환되지 않습니다.

## 검증

```sh
pnpm --dir phone build
pnpm --dir phone test
node --test tools/roomkit/phone-contract.test.mjs
```

브라우저가 없다면 `pnpm --dir phone exec playwright install chromium`을 먼저 실행합니다. 시스템 Chromium 또는 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`도 지원합니다.

테스트 전용 경로에서만 원본 논리도와 React 렌더러를 비교합니다. 기본 플레이어 화면은 별도 테스트에서 실제 Helper 메시지로 상태·힌트·채팅·패턴·엔딩을 검증합니다. 실제 원격 RoomKit 서버 접속 검증과는 구분합니다.
