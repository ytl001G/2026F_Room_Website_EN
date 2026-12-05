# 태블릿 로그인 화면 고치는 법

다른 도구(ChatGPT 등)에서 이어서 고칠 때 보는 안내. 방 태블릿·릴리 컴퓨터의 로그인 화면(승인 코드 입력)만 다룬다.

## 작업 방식: preview에서 고치고 원본에 적용

화면을 고칠 때는 저장소 원본이 아니라 **preview worktree**에서 고친다.

| | 경로 | 주소 |
| --- | --- | --- |
| preview (고치는 곳) | `/private/tmp/claude-501/-Users-stonegi-git-2026F-Room-Website/2e9698dc-ac5b-435f-81d3-d337982f2178/scratchpad/preview` | `http://localhost:5175` |
| 원본 (나중에 적용) | `/Users/stonegi/git/2026F_Room_Website` | — |

- preview는 이 저장소의 git worktree(`git worktree list`의 `preview`)다. 원본과 같은 커밋에서 출발했지만, 여러 세션이 고친 내용이 커밋되지 않은 채 쌓여 있어 원본과 다르다. 아래 경로(`site/src/...`)는 **preview 기준**으로 읽는다.
- 5175 서버는 `.claude/launch.json`의 `ui-preview` 설정으로 띄운다. preview의 `node_modules`는 원본의 `site/node_modules`를 가리키는 심볼릭 링크다.
- **5173(원본 `pnpm dev`)은 띄우지 않는다.** 여러 세션이 같은 화면을 보도록 5175 하나만 쓴다.
- 순서: ① preview 파일 수정 → ② 5175에서 같이 확인 → ③ 확정되면 원본에 적용. 적용할 때는 이번에 고친 부분만 옮길지, preview 전체를 옮길지 사람에게 먼저 묻는다(preview에는 다른 세션 변경도 섞여 있다). 커밋은 하지 않는다.
- 다른 세션이 같은 파일을 고치고 있을 수 있다. 고치기 직전에 파일을 다시 읽고, 바꿀 부분만 좁게 고친다.

## 파일

| 무엇 | 어디 |
| --- | --- |
| 화면 구조(JSX) | `site/src/components/screens/LoginScreen.tsx` |
| 화면 스타일 전부 | `site/src/design/desk.css`의 `/* ───────── 로그인(…) */` 구역 (`/* 로그인 → 바탕화면 전환 */` 바로 앞까지) |
| 글자 칸 입력·정답/오답 판정 | `site/src/components/dialogs/PasswordDialog.tsx`(`PasswordForm`), `site/src/components/ui/CodeBoxes.tsx` |
| 화면 키보드 | `site/src/components/ui/SoftKeyboard.tsx`, 기본 스타일 `site/src/design/keyboard.css` |
| 키 소리·오답음 | `site/src/components/ui/sfx.ts` |
| 글꼴 토큰 | `site/src/design/tokens.css` (`--font-cyber` 영문 Orbitron+한글 Orbit, `--font-cyber-ko` 한글, `--font-mono` D2Coding) |
| 테스트 | `site/src/components/components.test.tsx`(로그인 화면), `site/src/game/GameApp.test.tsx`(방 흐름) |

## 화면 구조

```
section.login  [data-room, data-person, data-mode, data-part, data-skb-nolift, style="--login-ink: var(--desk-<인물>-ink)"]
├─ .login__hud            장식 전부(aria-hidden, 눌리지 않음)
│  ├─ .hud-bar            위 띠: 마름모 + AUTHORIZATION TERMINAL + ONLINE
│  ├─ .hud-frame--l       왼쪽 틀(USER): .hud-tag, .hud-t(로고 위 T), .hud-arm--l/r(겨눔선), .hud-ruler(눈금자)
│  └─ .hud-frame--r       오른쪽 틀(ACCESS): .hud-orn--tl/tr/bl/br(모서리 장식 SVG), .hud-tag
├─ .login__main
│  ├─ .login__logo        로고
│  ├─ .login__person      계정 이름(글자마다 span, 너비에 고르게 벌림)
│  └─ .login__panel       (코드 입력 모드) 또는 .login__plain(로그인 버튼 모드)
│     ├─ svg.hud-inset    칸을 두르는 모서리 깎은 액자(판 크기를 따라감)
│     ├─ h1.login__title  "승인 코드 입력" / 오답이면 "틀렸습니다."
│     └─ .login__code     PasswordForm(글자 칸) — 또는 잠김(.login__locked)·로그인 버튼(.login__btn)
└─ .fx-vea-badge          2부 V 표시
```

모드(`mode`): `password`(칸 입력), `not-turn`·`extra-locked`(잠긴 칸 + 자물쇠), `direct`(로그인 버튼), `disabled`(2부, 꺼진 버튼).

## 좌표

화면은 논리 **1280×720** 고정이다(실제 화면 크기에 맞춰 통째로 확대·축소된다). 위치는 이 기준의 px로 적혀 있다.

- 위 띠 y24–64, 왼쪽 틀 x24–616, 오른쪽 틀 x648–1256, 두 틀 모두 y84–696
- 로고 가운데 (320, 334), 높이 `--login-logo-h`(230px). 로고를 키우거나 줄여도 가운데는 그대로이고, T 표지도 따라 움직인다.
- 이름 `.login__person`: 위 494px, 너비 250px(이 너비에 글자가 고르게 벌어진다 — 자간을 바꾸려면 너비를 바꾼다), 글자 40px
- 승인 코드 판: `.login__main`의 padding(84 24 24 648)으로 오른쪽 틀 가운데 (952, 390)에 온다

## 색

모두 `.login`의 변수에서 나온다. 인물마다 `.login[data-person='…'] { --login-tint: … }` 한 줄(알렉스 `#f55538`, 오펠리아 `#ffe047`, 노아 `#62f98f`, 에바 `#429eff`, 릴리 `#b98aff`)만 정하고 띠·선·로고·이름은 거기서 섞는다. 인물색을 바꾸려면 이 줄만 고친다.

| 변수 | 쓰임 |
| --- | --- |
| `--login-tint` | 인물 파스텔(다른 색의 재료) |
| `--login-screen` | 바탕(짙은 인물색). 더 어둡게 = `78%`를 낮춘다 |
| `--login-on` | 밝은 글자·칸 선·반전 띠 바탕 |
| `--hud` | 장식 글자·로고·이름 |
| `--hud-line` / `--hud-faint` / `--hud-dot` | 틀 선 / 보조선 / 점 격자(옅을수록 %가 낮다) |
| `--login-wrong` | 오답 빨강 |

정답 칸은 하얀 네온(`.code-boxes[data-status='ok']`)이고 자물쇠 표시 없이 제목 자리가 하얀 띠 "입력 완료"(`.login__done`, 서버 응답을 기다리는 `pending` 동안에도)로 바뀐다. 에바 이름은 세 글자라 폭 186px(알렉스와 같은 글자 사이). 오답은 빨간 칸 흔들림 + 제목 자리 빨간 띠 "틀렸습니다."(약 0.9초, `PW_CLEAR_MS`). 오답 중 다시 누른 입력은 무시된다.

## 칸을 눌렀을 때(키보드)

- 화면 키보드는 화면 밖(`.skb-host`)에 있고, 열리면 호스트에 `data-open`이 붙는다. 로그인 화면은 CSS만으로 반응한다: `.skb-host[data-open] .login …`
- 열리면 계기판·로고·이름·액자는 `opacity: 0`, 제목과 칸만 `transform: translate(-312px, -105px)`로 옮긴다. 판 가운데 (952, 390) → (640, 285). 위치를 바꾸려면 이 두 숫자만 고친다(키보드 위끝은 y449).
- `section.login`의 `data-skb-nolift`가 있어 키보드가 화면을 따로 밀어 올리지 않는다. 지우면 화면 전체가 또 올라가 이중으로 움직인다.
- 키보드 색은 `.skb-host:has(.login[data-person='…'])`로 인물색을 받아 `.skb-host:has(.login) …` 규칙에서 칠한다(desk.css 로그인 구역 끝). 다른 화면 키보드에는 영향이 없다.

## 지켜야 할 것

- **문구:** 화면 글·대사는 `docs/lines.md`가 기준이다(그다음 `docs/final_scenario.md`). 이 두 파일은 고치지 않는다.
- **단서처럼 보이는 글자 금지:** 방탈출이라 장식에 숫자·좌표·코드처럼 보이는 글자, 칸 수를 셀 수 있는 게이지 등을 넣지 않는다. 일반 라벨(USER, ACCESS 등)은 괜찮다.
- **글꼴:** 화면에서는 `tokens.css`의 `--font-*` 토큰만 쓴다. 한글 새 글자가 생기면 `site/scripts/build-fonts.sh`를 다시 돌린다(영문·숫자 ASCII는 항상 들어 있어 필요 없음).
- **게임 진행은 서버 몫:** 화면은 결과(정답·오답)만 넘긴다. 판정 흐름을 화면에서 바꾸지 않는다.
- **하지 않는 것(사람 확인 필요):** 서버 테마 적용(`node tools/roomkit/author.mjs` 플래그 없이), `rk deploy`, 애셋·세션 삭제, git 커밋.

## 확인

5175가 이미 떠 있으면 그대로 쓴다(`lsof -nP -iTCP:5175 -sTCP:LISTEN`). 꺼져 있으면 `.claude/launch.json`의 `ui-preview`로 띄운다:

```bash
/Users/stonegi/git/2026F_Room_Website/site/node_modules/.bin/vite \
  /private/tmp/claude-501/-Users-stonegi-git-2026F-Room-Website/2e9698dc-ac5b-435f-81d3-d337982f2178/scratchpad/preview/site \
  --port 5175 --strictPort
```

브라우저에서 `http://localhost:5175/?debug=1#/screens?id=t-login-alex` (다른 화면: `t-login-noah`(두 줄 칸), `t-login-lily`, `t-login-ophelia`, `t-login-eva`, `t-login-states`(잠김·로그인 버튼·2부 — 왼쪽 위 선택 상자)). `?debug=1`이면 칸 아래 "정답 처리" 버튼이 보인다(실제 화면엔 없음).

Playwright로 같은 화면을 볼 때는 `section.login` 요소만 찍으면 쇼케이스 틀 없이 1280×720 그대로 나온다(창은 1400×1100 정도로 넉넉히).

고친 뒤 (preview의 `site`에서):

```bash
cd <preview>/site
pnpm typecheck
pnpm test
```

테스트가 보는 것: `data-testid`의 `login-account`(제목 — 코드 모드에서 "승인 코드 입력"만), `login-name`(이름), `login-wrong`(오답 문구), `login-panel`. 이 id와 문구를 바꾸면 `components.test.tsx`도 같이 고친다.
