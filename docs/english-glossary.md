# English edition — glossary and translation rules

This fork is the English edition for the 12/13 shoot. Korean voice recordings stay; players read English on screen and in subtitles.

## Rules

- Translate only text a **player** sees or reads: subtitles, on-screen UI, documents, story cards, hints, phone UI. Leave code comments, identifiers, keys, trigger names, test ids, CSS class names, log/debug/operator text and dev docs in Korean as they are.
- Do not change line structure: one Korean dialogue line = one English line, same order, same wrappers (`L`, `N`, `NO`, `SYS`, `OMEGA`, slots, numbers). Keep HTML tags, `<b>`, `<br>`, `data-*`, class names exactly.
- Natural spoken English, the way a person would say it. No translationese, no stiff word-for-word phrasing, no inflated vocabulary ("crucial", "delve", "testament"), no added em-dash flourishes. Short lines stay short. Contractions are fine in speech.
- Keep each character's voice:
  - **System**: flat, polite machine voice. "Please enter your name." Drop the honorific 님 ("Welcome, Lily.").
  - **Alex**: military radio brevity. "This is Alpha." "Requesting a reply."
  - **Ophelia**: warm, curious scientist; casual notes.
  - **Noah**: cold, contemptuous, precise.
  - **Eva**: thoughtful, playful, a bit wry; diary voice.
  - **Lily**: bright and teasing early, raw later.
  - **Vea**: chatty, friendly sidekick, casual ("Hey!", "Let's check it out.").
  - **Omega (government)**: terse radio operator.
- Where code compares against a Korean string (answers, `includes('…')`, labels used as lookup keys, tests), change both sides together. Run the tests for what you touch and fix them to the English text.
- If a line cannot work in English because the puzzle itself depends on Korean, translate the meaning as well as you can and add it to your final report under "needs redesign". Do not invent a new puzzle.

## Names and terms

| Korean | English |
|---|---|
| 알렉스 / 릴리 / 오펠리아 / 노아 / 에바 | Alex / Lily / Ophelia / Noah / Eva |
| 비아 (V.E.A., Virtual Entity AI) | Vea (keep "V.E.A." where spelled out: "I'm Virtual Entity AI. V.E.A. for short. Just call me Vea.") |
| 시스템 | System |
| 오메가 / 알파 (호출 부호) | Omega / Alpha |
| 정부 | the government |
| 제온 | Xeon |
| 행성일 (제12행성일) | Planet Day 12 |
| 『행성·탈출』 | PLANET·ESCAPE (project name, as on the logo) |
| 『탈출』 프로젝트 / 『행성』 프로젝트 | Project ESCAPE / Project PLANET |
| 노아의 방주 | Noah's Ark |
| 안전 모드 | Safe Mode |
| 승인 / 승인 코드 | approval / approval code |
| 본인 확인 | identity check |
| 메인 컴퓨터 / 메인 데이터베이스 | main computer / Main Database |
| 데이터베이스 접근을 허가합니다 | Database access granted. |
| 통신 기록 | comm log |
| 연구 보고서 / 비공개 기록 / 공동 연구 기록 | research report / private record / joint research record |
| 뇌파 장치 / 뇌파 전송 | Brainwave Device / brainwave transfer |
| 머리띠 | headband |
| 사원증 | ID badge |
| 금고 / 열쇠 | safe / key |
| 레버 | lever |
| 스토리카드 | Story Card |
| 힌트폰 / 힌트 코드 | hint phone / hint code |
| 인격 | personality |
| 생쥐 | mouse (lab mice) |
| 팀원 | team member |
| 좋아하는 단어: 플라나리아 / 미자르 / 핵분열 / 초입방체 | Planaria / Mizar / Fission / Tesseract |
| 틀렸습니다. | Incorrect. |
| 등록되지 않은 이름입니다. | That name is not registered. |

## Puzzle answers that change

| Puzzle | Korean answer | English answer | Note |
|---|---|---|---|
| 03 Ophelia public report | 끝없는탐구 | **ENDLESSRESEARCH** | one highlighted word piece per Planet Day (12, 17, 25, 27, 30), in order END-LESS-RE-SEAR-CH |
| 05 Noah hidden record | 최적해 | **OPTIMALSOLUTION** | one highlighted word piece per Planet Day of the private record (31, 42, 48), OPTIMAL-SOLU-TION. Noah's line 4-03 refers to it: "Everything I know is inside 'the end'." |
| 10 Alex mind map | 자포자기 | **QUIT** | physical mind map must be redrawn to match |

Answers already in English (LILY, STAR, PLANET, ESCAPE, JOIN, NONE, EVA, ALONE, HEAL, BRAIN, 4610, LOVE) do not change. Hint codes do not change.
