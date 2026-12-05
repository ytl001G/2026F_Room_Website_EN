## 시작하기

1. node.js 22 이상, pnpm 10.28 이상 필요
2. 다음 명령어 실행

```
pnpm add -g --allow-build=@roomkit/cli "github:chanhyokpark/RoomKit#path:apps/cli"
rk login          # 서버 주소(https://rk.dshs.app)와 관리자 계정 저장
```

3. https://github.com/chanhyokpark/RoomKit/releases/tag/player-v0.15.0 에서 Player 설치(macOS의 경우에는 개인정보 보호 설정에서 그래도 열기 선택해야 함)
4. `rk dev` 명령어 입력한 뒤, '세션 시작'을 눌러 잘 실행되나 확인

## 구성

- `site/` 게임 화면(`?room=main|lily|alex|ophelia|noah|eva`) + 쇼케이스(`?debug=1`일 때만, `site/README.md`). 폰트 서브셋은 `site/scripts/build-fonts.sh`, 산출물은 `site/src/assets/fonts/`.
- `lever/` 실물 레버 기기(`node lever/reader.mjs [code]` — `rk dev`와 따로 실행, `docs/debug-and-recovery.md` §2.4).
- `phone/` 힌트폰(연동 계약은 `docs/hintphone.md`), `tools/roomkit/` 서버 애셋 작성(`author.mjs`)·검증 스크립트(`playthrough.sh`·`skips.sh`·`logs.sh`).
- 문서(문구 기준은 위에 있는 것이 이긴다):
  - `docs/lines.md` 대사·화면 문구(대본 번호) · `docs/final_scenario.md` 최종 시나리오(흐름·연출) — 원본, 고치지 않는다.
  - `docs/server-contract-changes.md` 2026-11-10 서버 계약 변경과 클라이언트가 맞출 일.
  - `docs/component-spec.md` React 컴포넌트 명세 + 서버 계약 요약(§11) · `docs/device_scenario.md` 기기 화면 진행 시나리오(플레이어 시점).
  - `docs/debug-and-recovery.md` 디버그 모드·실물 레버·`window.pe` 복구 API·건너뛰기 7개.
  - `docs/hintphone.md` 힌트폰 계약 · `docs/dev-breakdown.md` 작업 정리(2026-11-01 기준, 바뀐 곳만 표시).
  - 옛 자료: `docs/scenario.md`(색 표기 `docs/scenario.html`) · `docs/problems.md`.

## 확인

```sh
cd site && pnpm typecheck && pnpm test && pnpm build        # 사이트
cd lever && pnpm test                                       # 레버 상태 기계
node tools/roomkit/author.mjs --export > /tmp/defs.json     # 서버 정의를 JSON으로(서버 접속 없음)
node tools/roomkit/author.mjs --validate                    # 시퀀스 검증(서버에 아직 없는 새 키는 오류로 나온다 — 전체 적용 뒤 사라진다)
node tools/roomkit/author.mjs --plan-system-audio           # 음원 연결표 대조(읽기 전용). 오메가는 --plan-omega-audio
node tools/roomkit/author.mjs --plan-audio-drop             # 다음 적용에서 떨어질 음원 줄(서버 읽기 전용)
tools/roomkit/playthrough.sh                                # 가상 기기 전체 플레이(행성 엔딩). EARLY=1 / LATE=1 / LATE=2 분기
tools/roomkit/skips.sh                                      # 건너뛰기 7개·리셋·디버그 모드·레버 연결 검증
```

가상 기기 스크립트는 화면을 그리지 않는다. 실제 화면은 `rk dev` 뒤 `rk device eval <room> --session <id> --script 'return window.pe.snapshot()' --focus --screenshot shot.jpg --json`으로 확인한다(`docs/debug-and-recovery.md` §3).

## 디버그 모드

테스트 버튼(정답 처리·레버 연결/해제/아래/위/중립)·개발용 토스트·`DEBUG` 배지는 디버그 모드에서만 보인다. 켜는 법: 운영자 수동 이벤트 **"디버그 모드 켜기"**(`rk session trigger <id> debug.on`, 끄기는 `debug.off`) 또는 URL `?debug=1`(개발 서버에서만 — 배포 빌드에서는 URL로 켜지지 않고, 쇼케이스만 `?debug=1`로 열린다). 서버 값은 새로고침·건너뛰기 뒤에도 유지된다. 자세한 것은 `docs/debug-and-recovery.md`.

## 서버 테마 적용·음원 연결 (사용자 확인 뒤에만)

`node tools/roomkit/author.mjs`(플래그 없음 = 전체 적용)는 테마의 애셋을 정의대로 덮어쓴다. **정의에서 사라진 `ev.`/`skip.`/`reset.`/`debug.` 이벤트를 삭제한다**(서버에 이미 붙은 대사·sfx·bgm 음원은 보존). 모르는 인자(오타 포함)가 있으면 아무것도 하지 않고 멈추며, 적용 대상은 늘 `roomkit.json`의 테마다(`--theme`은 `--link-*-audio` 전용). Windows에서는 PATH의 `rk.cmd`가 가리키는 rk 진입 파일을 node로 직접 부른다. 반드시 사용자 확인을 받고, 적용 전에 `--dry-run`으로 바뀔 것을 본다. 순서:

```sh
node tools/roomkit/author.mjs --drop-changed-audio                          # 전체 적용 + 자막이 바뀐 줄의 서버 음원을 떼어 냄
node tools/roomkit/author.mjs --link-system-audio --mp3 --theme 행성탈출    # 시스템 음성 WAV → MP3 업로드·연결
node tools/roomkit/author.mjs --link-omega-audio --mp3 --theme 행성탈출     # 오메가 음성(이미 붙은 줄은 건너뜀)
node tools/roomkit/author.mjs --link-cast-audio --theme 행성탈출            # 배우 녹음(자막이 바뀌어 떨어진 줄을 다시 붙임)
node tools/roomkit/author.mjs --validate
```

사이트 배포(`rk deploy showcase`)도 라이브 사이트를 덮어쓰므로 사용자 확인 뒤에 한다.
