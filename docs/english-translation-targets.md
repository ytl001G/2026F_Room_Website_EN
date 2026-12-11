# 영어판 번역 대상 리스트 (촬영 12/13)

동방 복구 할 일 「5. 번역」을 실제 자료 위치로 풀어 쓴 목록. 원래 테마는 그대로 두고 영어판을 따로 만든다(복제·fork).
문제 번호는 서버 정의(`tools/roomkit/author.mjs`의 `hint('NN', …)`) 기준이다. 노션 「문제 모음」 번호와 다를 수 있다.

범례: 🔴 문제 자체를 다시 만들어야 함(한국어 의존) · 🟡 문구만 번역 · 🟢 이미 영어라 확인만

---

## A. 음성 대사·자막

| 대상 | 위치 | 분량 | 메모 |
|---|---|---|---|
| 🟡 전체 대사(시스템·인물·정부·비아) | `docs/lines.md` (원본, 고치지 말고 영어판 사본으로) | 번호 붙은 줄 422개 | 1부·전환부·2부·클라이맥스·엔딩 전부 |
| 🟡 자막 표시 | `GameApp.tsx` `EndingSubtitle`, `tools/roomkit/subtitle-splits.json` | — | 지금 화면 자막은 엔딩(`sp-end`)만 메인에 뜬다. 영어판은 나머지 음성 장면에도 자막을 띄워야 함. 두 줄 나눔은 `tools/subtitle-lab`에서 다시 |
| 🟡 고백 영상 대사 묶음 | `author.mjs` `FILM_SCENES` (14-13·16·23·24·28) | 5장면 | 그림(`site/src/assets/film/`)에는 글자 없음 — 자막만 |

## B. 화면 문구 (메인 컴퓨터·각 방 태블릿)

| 대상 | 위치 |
|---|---|
| 🟡 문서·기록 본문(통신 기록, 보고서, 노아 기록, 메모) | `site/src/game/content.ts`, `reportContent.ts`, `noahRecordContent.ts`, `docText.ts` |
| 🟡 화면 UI 문구(로그인, 안전 모드, 홈, 레버, 비밀번호 창, 시스템 메시지, 전송 화면 등) | `site/src/components/screens/*`, `dialogs/*`, `fx/*` (한글 많은 순: AloneScreen, DocumentDialog, LoginScreen, SafeModeRingScreen, HomeScreen, LeverScreen, PasswordDialog, ReportBookViewer, BrainDeviceFile …) |
| 🟡 고정 문구 상수 | `fx/timing.ts`(SHUTDOWN_LINES, ACCESS_DENIED_LINES 등), `fx/credits.ts`, `fx/EndCard.tsx`, `SAFE_MODE_TITLE`, `RESULT_TITLE`, `PLANET_MEMO` |
| 🟡 로고·제목 『행성·탈출』 | `ui/OrbitLogo.tsx`, `assets/logo/planet-escape.svg`, `ArkWord.tsx` |
| 🟡 서버가 내려보내는 문구(시스템 메시지, 카드 HTML 등) | `tools/roomkit/author.mjs` |
| ⚠️ 한글 자판·조합 | `ui/hangul.ts`, `SoftKeyboard.tsx` — 정답이 한글인 문제(아래 3·5·10)가 영어가 되면 한글 자판 경로는 안 쓰게 됨 |
| ⚠️ 폰트 | `site/src/assets/fonts/` 서브셋 woff2 — 영어 문구로 바뀌면 `site/scripts/build-fonts.sh` 다시 돌려 라틴 글자 포함 확인 |

## C. 힌트폰

| 대상 | 위치 | 메모 |
|---|---|---|
| 🟡 스토리카드 0~16, 13.5(풀이 전·성공 후), 프롤로그(PROL), 노아의 메모 | `author.mjs` `story(…)`, `hint.99-prologue`, `story.13-5-bonus` | 종이로도 뽑혀 있으면 D와 함께 교체 |
| 🟡 문제별 힌트 단계·정답 문구 (00~16) | `author.mjs` `hint(…)` / 편집은 `tools/hint-editor` | 정답이 바뀌는 문제는 힌트도 다시 써야 함 |
| 🟡 힌트폰 앱 UI(규칙, 버튼, 진행 속도 경고, 운영자 채팅 등) | `힌트폰/힌트폰_논리도.html`(한글 656줄), `힌트폰/rules_btn.html`, `phone/src/App.tsx` | upstream 저장소(`phone/upstream.json`)에서 오는 파일 — 고칠 위치 확인 필요 |
| 🟢 힌트 코드(NAME, SELF, ALEX …) | `author.mjs` | 이미 영어 |

## D. 문제 (언어 의존도)

| # | 문제 | 지금 정답 | 판정 | 해야 할 일 |
|---|---|---|---|---|
| 00 | 이름 입력 | LILY | 🟢 | — |
| 01 | 본인 확인 | (못 풂) | 🟡 | 좋아하는 단어(플라나리아·미자르·핵분열·초입방체) 번역 |
| 02 | 알렉스 항법판 | STAR | 🟢 | 별자리 필름 문구만 확인 |
| **03** | 오펠리아 보고서 규칙 | **끝없는탐구** | 🔴 | 드래그 시 행성일마다 한 글자씩 강조 → 영어 본문에서 영어 정답이 나오게 보고서(`reportContent.ts`) 다시 짜기 |
| 04 | 노아 책장 | PLANET / ESCAPE | 🟢 | 책 표지·포스트잇 문구 확인 |
| **05** | 노아의 숨겨진 기록 | **최적해** | 🔴 | 03과 같은 규칙 — 비공개 기록에서 영어 정답이 나오게 |
| **06** | 에바 말장난 | JOIN | 🔴 | 물+음표=물음표 같은 **한국어 말장난**. 아이콘(`assets/eva-code/` coins·pinwheel·question·seal)과 선 연결을 영어 말장난으로 새로 만들어야 함. (할 일 목록의 「12(JOIN)」이 이것으로 보임) |
| 07 | 릴리 사원증 | NONE | 🟢 | 사원증 문구 확인 |
| 08 | 이름 재입력 | EVA | 🟢 | — |
| 09 | ALONE | ALONE | 🟢 | — |
| **10** | 알렉스 마인드맵 | **자포자기** | 🔴 | 마인드맵 그림(`tools/mindmap-lab/assets/mindmap.png`) 글자와 정답을 영어로. 필름(`assets/films/`)과 겹쳐 맞는 위치도 다시. 통신 기록 잠금 줄(c1-19)의 정답도 같이 |
| 11 | 오펠리아 7세그먼트 | HEAL | 🟡 | 문제지 설명 문구만 |
| **12** | 노아 큐브 | BRAIN | 🔴 | 일지 속 **방향을 뜻하는 한국어 글자·단어**를 영어 일지에 다시 숨기기. 포스터 문구도 |
| 13 | 에바 핸드벨 | →↓←←↓→→↑←↑←→ | 🟡 | 힌트의 「솔미미 파레레…」를 영어 계이름(Sol-Mi-Mi…)으로 |
| **13.5** | 보너스(패턴) | 7점 패턴 | 🔴 | 물건 이름이 **도레미…로 시작**하는 한국어 기반 → 번역할지, 그림으로 대체할지 결정 필요 |
| 14 | 릴리 키보드 | 4610 (FOUR/SIX/TEN) | 🟢 | 자료 설명 문구만 |
| 15 | LOVE | LOVE | 🟢 | — |
| 16 | 레버 | (선택) | 🟡 | 힌트 문구, 『행성·탈출』 → planet/escape 로고 설명 |

## E. 오프라인 기물 (영어판으로 다시 인쇄)

`docs/final_scenario.md` 기준.

- 프롤로그 스토리카드, 스토리카드 0~16·13.5 (종이로 놓인 것)
- 사원증(LILY 등)
- 노아 레버 포스트잇(책 여섯 권은 2026-12-11부터 노아 태블릿 화면에 있다 — 실물 책 표지는 필요 없다)
- 에바의 쪽지(레버 상자)
- 금고 자료: 알렉스 마인드맵·별자리 필름, 오펠리아 7세그먼트 문제지, 노아 포스터·일지, 에바 핸드벨 자료·보너스 자료, 키보드 자료
- 힌트 코드 스티커(`tools/hint-stickers`) — 코드는 영어, 함께 찍힌 문구 확인
- 엔딩 책자(`docs/final_scenario.md` §책자: 엔딩 그 이후, 인격들의 기원, 비아가 생겨난 이유, 에바의 관찰 일지, 정부의 바보짓, 제온의 숨겨진 사실, 17번 생쥐, 여섯 글자, 제작자의 말)
- 방 안내·규칙 종이(있다면)

## F. 번역하지 않는 것

- 운영 도구·운영자 화면(`ops/`, `site/src/operator/`), 쇼케이스, 개발 문서 — 촬영에 안 나옴
- 효과음·BGM(음악 교체는 「4. 음악」에서)