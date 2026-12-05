<!-- roomkit-skill:start version=0.6.0 -->
## RoomKit

This project uses RoomKit (escape-room toolkit) and the `rk` CLI. Before any RoomKit-related work, read `.agents/skills/roomkit/SKILL.md` and the reference documents it links.

- Run `rk --json ...` for machine-readable output; errors arrive on stderr as `{"error":{"code","message"}}` with a non-zero exit code.
- The current theme and deploy targets come from `roomkit.json` (`rk status`). Do not hard-code theme or asset uuids; reference assets by `key`.
- Never run destructive commands (`rk theme delete`, `rk asset delete`, `rk session delete`, deploying over a live site) without explicit user confirmation.
- Keep game logic server-side (event sequences); websites only report triggers and act on received messages.
<!-- roomkit-skill:end -->

## 행성·탈출 프로젝트

RoomKit 관리 블록(위 `roomkit-skill` 마커 사이) 밖에 둔 프로젝트 안내다. 마커 안은 고치지 않는다.

- **문구 기준(높은 것이 이긴다):** `docs/lines.md`(대사·화면 문구) > `docs/final_scenario.md`(흐름·연출) > 디자인 PDF(`tablet.pdf`, `main computer.pdf`) > 녹음 > 코드 > 옛 문서(`docs/scenario.md`·`scenario.html`·`problems.md`). `docs/lines.md`·`docs/final_scenario.md`는 원본이므로 고치지 않는다.
- **서버 계약:** 서버 정의는 `tools/roomkit/author.mjs` 하나다(`node tools/roomkit/author.mjs --export`로 JSON). 2026-11-10 개정에서 클라이언트가 맞춰야 할 것은 `docs/server-contract-changes.md`, 컴포넌트·state·트리거 요약은 `docs/component-spec.md` §11, 화면 진행은 `docs/device_scenario.md`(트리거·기술 용어 없이).
- **디버그·복구:** 디버그 모드(`debug.on`/`debug.off`, `?debug=1`), 레버 연결 계약, `window.pe` 복구 API(`rk device eval <room> --session <id> --script 'return window.pe.snapshot()'`), 건너뛰기 7개는 `docs/debug-and-recovery.md`. 진행은 서버가 쥔다 — 진행을 옮길 때는 건너뛰기·`rk session trigger`를 먼저 쓰고, `window.pe`는 기기 로컬 UI를 맞출 때 쓴다.
- **폰트:** 서브셋 woff2는 `site/scripts/build-fonts.sh`로 만든다(원본은 gitignore된 `site/fonts-src/`, 산출물 `site/src/assets/fonts/`는 커밋). 화면 본문·대사에 새 글자가 생기면 다시 돌린다. 화면에서는 `site/src/design/tokens.css`의 `--font-*` 토큰만 쓴다.
- **고백 영상 그림:** 릴리의 고백 영상(메인, `ConfessionFilm`) 그림 5장(더 있는 판: 방 그림자 수별 `scene-2-1..4.webp`, 새벽의 손잡은 다섯 투명 층 `scene-3-group`(몸)·`scene-3-armr`·`scene-3-arml`(팔)`.webp`와 앞 언덕 `scene-3-front.webp`, 다섯이 손을 놓고 멀어질 때 쓰는 수치 `scene-3-spread.json`, 릴리가 고개 떨군 `scene-4-bow.webp`)은 `site/scripts/film-art.html`이 캔버스에 그리고 `node site/scripts/build-film-art.mjs`가 `site/src/assets/film/scene-N.webp`로 굽는다(산출물은 커밋). 그림을 고치면 다시 굽는다. 장면 번호와 대사 묶음은 `tools/roomkit/author.mjs`의 `FILM_SCENES`, 방의 그림자가 뜨는 때는 `FILM_REVEAL`, 새벽의 다섯이 손을 놓고 옆으로 멀어지는 시간은 `FILM_RECEDE`, 릴리가 고개 떨구는 줄은 `FILM_BOW_FROM`(cue로 내려보내고 클라이언트는 받은 값대로만 움직인다).
- **엔딩 자막:** 메인은 자막 자리를 맡아(`renders.subtitle`) `EndingSubtitle`이 `sp-end` 줄만 Orbit 자막 창으로 서서히 띄우고 뺀다. 두 줄로 넘어가는 긴 줄은 `node tools/subtitle-lab/serve.mjs`(http://localhost:5182)에서 나눌 지점을 정하면 `tools/roomkit/subtitle-splits.json`에 저장되고, 테마 적용 때 대사 `params.splits`로 내려간다(줄 HTML은 그대로 — 음원 보존).
- **마인드맵 편집기(알렉스 2부):** `node tools/mindmap-lab/serve.mjs`(http://localhost:5183). 마인드맵 그림(`assets/mindmap.png`, 화면에 끌어다 놓으면 교체)을 오려 옮기기·펜·지우개·글자로 고치고, 별자리 필름 8장(필름 PDF 1~2쪽, `assets/films/`)을 실제 크기로 얹어 이동·회전·뒤집기해 본다. 크기는 실측값 기준(마인드맵 가로 408 mm, 필름 한 장 143 × 87 mm — 화면에서 바꿀 수 있음). 편집은 `state.json`, 내보낸 PNG는 `out/`(gitignore).
- **힌트 편집기:** `node tools/hint-editor/serve.mjs`(http://localhost:5185). 힌트폰 힌트 전부(문제별 코드·D·O 별칭·스토리카드·단계·그림·정답, 보너스 13.5 카드)를 `author.mjs --export`에서 읽어 보여 주고 고친다. 저장은 `tools/hint-editor/hints.json`에만 — 반영은 그 파일과 `author.mjs`의 `story()`/`hint()`/보너스 정의를 비교해 손으로 옮긴다(코드가 바뀌면 `GameApp` 배지·`tools/hint-stickers`도). 새 그림은 `tools/roomkit/hint-images/`에 넣고 `rk upload` 뒤 `keys.json`에 적는다.
- **테스트 세션 새로 띄우기:** `node tools/dev-session.mjs` — 지난번에 이 스크립트가 만든 세션(`.dev-session`, gitignore)만 끝내고 지운 뒤 `rk dev --start`로 새 세션 하나를 연다(`--keep` 지우지 않음, `--clean` 정리만). 세션을 여러 개 만들지 않는다.
- **총괄 노트북(운영) 도구는 `ops/`:** 운영 중 AI 규칙은 `ops/CLAUDE.md`(총괄 노트북의 `CLAUDE.local.md`가 불러온다). 바탕화면 바로가기 「운영 시작」 = `ops/launch-ops.bat` — `ops/tools/new-session.mjs`로 **프로덕션 세션을 끄고 새로 만든 뒤** Edge(운영 화면·운영자 채팅 탭)와 Claude Code를 연다. 새 세션 id는 `ops/shots/current-session.txt`(gitignore)에 남고, Claude가 떠 있으면 끄고 새 대화로 다시 띄운다(/clear와 같음). AI는 시작하면 `ops/tools/watch.mjs --events`를 Monitor로 띄워 이상을 알림으로 받고, 운영자에게 보고만 한 뒤 고치라고 하면 고친다. 개발 중에는 `new-session.mjs`를 돌리지 않는다(라이브 게임이 끝난다) — 테스트 세션은 아래 `dev-session.mjs`로. 메인 PC 레버 리더는 예약 작업 `LeverReader`(`lever/setup-main-pc.bat`, `lever/run-forever.bat`)로 돌고, 다시 켜기는 메인 PC 바탕화면 「레버 켜기」(`lever/start-lever.bat`) — 원격 켜기는 없다. 사용법은 `docs/operator-guide.md` §2.4.
- **Player 창 배치(새 세션을 띄운 뒤 항상 적용):** 세션을 띄우고 창이 다 뜨면(`rk device status <방> --session <id>`로 확인) 아래 위치·크기로 맞춘다. 사용자가 2026-11-14에 직접 맞춘 배치를 저장한 것이다(macOS 화면 좌표, 단위 px). 사용자가 배치를 다시 저장하라고 하면 `osascript -e 'tell application "System Events" to tell process "roomkit-player" to get {name, position, size} of every window'`로 읽어 이 표를 고친다.

  | 창 제목 (`RoomKit Player — …`) | x | y | 너비 | 높이 |
  |---|---|---|---|---|
  | 릴리 방 메인 컴퓨터 | 2 | 30 | 835 | 639 |
  | 알렉스 방 | 838 | 30 | 465 | 309 |
  | 오펠리아 방 | 826 | 357 | 483 | 312 |
  | 노아 방 | 827 | 670 | 481 | 376 |
  | 에바 방 | 399 | 670 | 427 | 376 |
  | 릴리의 방 | 1 | 670 | 437 | 376 |
  | 힌트폰 | 1304 | 264 | 376 | 782 |
  | RoomKit Player (런처) | 460 | 115 | 760 | 680 |
  | 테스트 디버그 | 290 | 85 | 1100 | 800 |

  적용 예: `osascript -e 'tell application "System Events" to tell process "roomkit-player" to tell (first window whose name is "RoomKit Player — 알렉스 방") to set {position, size} to {{838, 30}, {465, 309}}'`
- **확인 없이 하지 않는 것:** 전체 테마 적용(`node tools/roomkit/author.mjs` 플래그 없음 — 정의에서 사라진 `ev.`/`skip.`/`reset.`/`debug.` 이벤트를 지운다. 붙은 음원은 보존한다), `--drop-changed-audio`, 음원 연결, `rk deploy`(라이브 사이트 덮어쓰기), `rk asset delete`·세션 삭제. 사용자에게 먼저 확인받는다. git 커밋도 사용자 몫이다.

### 작업 방식 메모 (자주 쓰는 것만)

- **소통:** 사용자는 한국어로 짧게 말하고, 방향이 틀리면 바로 잘라 고쳐 준다. 질문·선택지·보고는 한국어로. 모호한 요청은 가장 그럴듯한 해석으로 먼저 하고 무엇으로 이해했는지 한 줄로 밝힌다. 작업 중에 새 요청이 끼어들곤 하니, 하던 것을 마무리하고 끼어든 요청까지 모두 답한다. 화면을 직접 못 봤으면 봤다고 하지 않고 "Player에서 확인 필요"라고 쓴다.
- **쇼케이스로 미리보기:** 눈에 보이는 변경은 쇼케이스에 임시 미리보기를 만들어 보여 주고, 승인받은 뒤 실제 화면에 적용한다. 실행은 `cd site && npx vite --port 5199` → `http://localhost:5199/?debug=1#/components`(`#/dialogs`·`#/screens`도). `?debug=1`이 없으면 쇼케이스 대신 연결 대기 화면이 뜬다. 데모는 `site/src/showcase/demos/`, 목록은 `site/src/showcase/registry.ts`. 다 보여 준 뒤에는 띄운 서버를 끈다.
- **하기 전에 확인:** 새 파일·컴포넌트를 만들기 전에 이미 있는지 `grep`으로 본다(이미 있는 파일을 덮어쓴 적이 있다). 작업 트리에 남의 미커밋 변경이 섞여 있을 수 있으니 커밋 전에 `git status`로 무엇이 들어가는지 알린다.
- **커밋·푸시·배포·테마 적용은 사용자가 시킬 때만.** 끝나면 "커밋·배포까지 할까요?"로 묻는다. "진행합시다"처럼 답하면 내가 직전에 나열한 단계가 허락된 것이다.
- **서버 정의를 고쳤다면:** `site/src/game/content.ts`·`GameApp.tsx`(클라이언트)와 `docs/device_scenario.md`·`component-spec.md`도 같이 고친다. 서버에 올라갔는지는 `--dry-run` 결과만 믿지 말고 `rk --json sequence get <이벤트 키>`로 직접 본다.
- **검증:** 고친 뒤 `cd site && npx vitest run` · `npx tsc --noEmit -p .`를 돌리고, 실패하면 테스트를 새 동작에 맞게 고친다(jsdom은 `animationend`를 못 만들어 CSS 애니메이션 뒤의 동작은 단위 테스트가 안 된다). 스크린샷은 `phone/node_modules/playwright`에 시스템 Chrome 경로(`executablePath`)를 물려 찍는다.
- **디자인 취향:** 인물색(알렉스 빨강·릴리 보라·오펠리아 노랑·노아 초록·에바 파랑)을 지키고, 장식(후광·번짐)은 사용자가 요청하지 않으면 얹지 않는다. 화면 전체에 깔리는 효과(`mix-blend-mode`, 큰 블러)는 렉의 원인이니 피한다.
