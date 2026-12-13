#!/usr/bin/env node
/**
 * 행성·탈출 — RoomKit 테마 애셋 작성 스크립트.
 *
 * 실행: node tools/roomkit/author.mjs                    # 생성/갱신 (멱등). 정의에서 사라진 ev./skip./reset./debug. 이벤트는 삭제한다 — 사용자 확인 뒤에만
 *                                                        # 서버 애셋을 한 번에 읽어(rk asset list --data) 정의와 다른 것만 쓴다 — 바뀐 것이 없으면 쓰기 호출도 없다
 *       node tools/roomkit/author.mjs --dry-run          # 위와 같이 비교만 하고, 만들기·갱신·삭제할 목록을 출력한다(읽기 전용)
 *       node tools/roomkit/author.mjs --keep-changed-audio  # 자막을 녹음된 실제 대사에 맞춰 고친 줄: 서버 음원을 그대로 두고 자막만 바꾼다(녹음을 검토한 뒤에만)
 *       node tools/roomkit/author.mjs --drop-changed-audio  # 위와 같되, 자막이 바뀐 줄의 서버 음원은 떼어 낸다(뒤이어 --link-system-audio로 다시 붙인다)
 *       node tools/roomkit/author.mjs --validate         # 시퀀스만 rk sequence validate (서버에 아직 없는 새 키는 오류로 나온다)
 *       node tools/roomkit/author.mjs --export           # 로컬 정의를 JSON으로(서버 접속 없음)
 *       node tools/roomkit/author.mjs --plan-system-audio | --plan-omega-audio   # 음원 연결표를 로컬 대사와 대조(서버 접속 없음)
 *       node tools/roomkit/author.mjs --plan-audio-drop  # 서버에 음원이 붙은 줄 가운데 이번 정의로 떨어질 줄 목록(읽기 전용)
 *       node tools/roomkit/author.mjs --plan-cast-audio | --link-cast-audio --theme <ref> [--replace] [--only 화자/번호,…]   # 배우 녹음(media/dialogue/cast: 비아·노아·릴리·알렉스·에바·오펠리아)을 자막 글로 대조·연결. --replace는 이미 붙은 음원도 새 녹음으로 바꾼다(cast-audio.mjs)
 *   브금 곡 파일은 스크립트로 올리지 않는다 — 필요할 때 손으로(또는 AI가) `rk upload <mp3> --set <bgm 키> --theme <ref>`로 붙인다(목록은 bgm-audio.mjs).
 *
 * 설계 요약 (2026-11-10 최종 대본 반영 — 문구는 docs/lines.md > docs/final_scenario.md 순서로 따른다. 이번 개정의 클라이언트 계약 변경은 docs/server-contract-changes.md)
 * - 서버는 흐름만 지시한다. 각 이벤트 = 효과(메시지·대사·연출 지시) + 체크포인트 표(CK)의 기기 상태 적용.
 *   순서·분기는 트리거 이름과 체크포인트로 정한다. eval·변수는 아래 "서버 변수"에 적은 곳에만 쓴다(E 헬퍼).
 * - 암호 검증·문서 읽음 추적·로그인 규칙·순서 안내는 클라이언트가 하고, 정답/완료 트리거만 보낸다(검증하지 않고 신뢰).
 * - 기기: 메인 컴퓨터(main)와 릴리의 컴퓨터(lily) — 둘 다 릴리의 방 —, 네 방 태블릿(alex·ophelia·noah·eva), 힌트폰(hintphone).
 *   기기당 활성 state는 하나뿐이므로 `home` 상태에 stage·current·focus·quest·panel·autoOpen을 함께 담는다.
 *   모든 컴퓨터는 로그인 화면부터 보여 준다(로그인·전원·부팅은 클라이언트 로컬). 메인의 로그인 화면은 안전 모드 링이고
 *   stage는 safemode → db-ready → p2(보안 파일 "아직 아니야.") → p2-security-ready(보안 파일이 4610을 받는다) → p2-security(고백 중)다.
 *   릴리의 컴퓨터는 1부 릴리 폴더(승인)만 맡고, 2부에는 오래된 기억·마지막 기록을 읽을 수 있을 뿐이다. 2부 보안 파일·고백·이름 치환은 메인이 맡는다.
 * - 건너뛰기는 SKIPS의 7개만 만든다(skip.<키> → 체크포인트 표 적용, skip.p2-security는 p2-return = 보안 파일 4610 입력 직전). reset.all은 같은 시퀀스 빌더(checkpointSeq)로
 *   프롤로그 시작을 적용한다(skip 이벤트를 부르지 않는다). 건너뛰기·리셋은 진행 변수만 비우고 vars.debug·leverAttached는 그대로 둔다.
 * - 대사는 docs/lines.md와 줄 단위로 맞춘다(대본 번호 = 대사 한 줄). 음성 문서는 대사 줄 여러 개가 문서의 한 줄(문단)에 들어갈 수 있어
 *   줄 → 문단 id 표(COMM1_LINES 등, paraGroups)로 read-highlight를 보낸다(같은 문단이 이어지면 다시 보내지 않는다).
 *   미연결 줄은 재생 시간만 지정한다. 서버에 연결된 음원은 정의 갱신 때 보존한다(줄 ID = uuidFrom(키:slot ?? 줄 번호) — 구조가 바뀐 대사는 slot을 명시한다).
 *   자막 HTML은 화자별 <span class="sp sp-<인물>">로 감싸고, 색은 player 애셋의 subtitleCss(SUBTITLE_CSS)가 정한다:
 *   alex 빨강 · ophelia 노랑 · noah 초록 · eva 파랑 · lily 보라 · vea 주황 · sys 회색(시스템 음성) · gov 회색 밝음(오메가).
 *   "(정적)"은 자막 없는 빈 줄(PAUSE)이다. 화면에 파란 글씨로 뜨는 에바의 메모는 sp-eva sp-memo, 환청은 sp-echo.
 * - 대사 도중의 연출·상태 전환은 playDialogue lineCues(SAY의 cues)로, 문서/화면이 그려진 뒤 대사는 doc-reveal(awaited fx)로, 화면을 잠깐 보여 줄 때는 wait로 맞춘다.
 * - 프롤로그: 메인을 건드리면(main:wake) 이름 안내 → 이름(main:name:<인물>) → 그 인물의 1차 본인 확인 질문(state main.verify{person}) →
 *   제출 또는 10초(main:verify-failed:<인물>) → 인물별 "틀렸습니다" → 공통 안전 모드 가동(ev.main.safemode-start: 대사·경보 → part1, 네 태블릿·릴리의 컴퓨터 부팅).
 * - 1부 승인은 두 단계다 — 코드 정답(폴더 열림, 현황판 "기록 확인 중" pending) → 그 방 파일을 모두 확인하면 방 기기의 "승인 코드 전송" 연출과 함께
 *   완료 트리거가 오고, 서버는 메인에 `fx approval-received {person}`을 보낸 뒤 승인 카운트를 올린다. "승인 완료" 시스템 메시지는 보내지 않는다(2026-11-10 플레이테스트 —
 *   다음 방 안내는 힌트폰·메인 링이 맡고, 방 기기에는 클라이언트의 "승인 코드 전송 중 → 전송 완료" 오버레이만 남는다).
 *   음성 문서: 알렉스 통신 기록·에바의 메모·노아 메모, 그리고 노아의 숨겨진 기록(ophelia:play-hidden)·마지막 기록(lily:play-last-record). 재생이 끝나면(audio.viz off) 읽음.
 *   노아 추가 잠금 단계는 메인 panel `{current:'noah', extra:'ophelia'}`, 오펠리아 autoOpen `section`, 에바 태블릿·릴리 extra-locked(알렉스는 done 그대로).
 *   최적해를 먼저 찾은 분기(p1e-*)는 메모 내용 자체가 다르고(noah:play-memo-early, "…뭐야. 벌써 열어 봤잖아?") 잠금 없이 에바 방이 켜진다.
 *   릴리는 릴리의 컴퓨터에서 승인(lily:approved) → 폴더 확인 뒤 뒤로가기(lily:p1-done) → 메인 사슬 해제 → 메인 db-ready.
 * - 전환부: 『행성·탈출』 실행(main:run-project) → 다른 컴퓨터는 로고 대기(idle). 다른 팀원 이름은 인사 + 질문 음성(main:project-intro:<인물>),
 *   알렉스·노아는 X가 저절로 제출된 뒤 "틀렸습니다"(main:project-wrong:<인물>), ALONE이 아닌 답도 "틀렸습니다"(main:alone-wrong-tr), 미등록 이름은 오답음 + 안내.
 *   레버 중단 때 모두 꺼짐(off) → 2부 시작에 재부팅(p2-*, 클라이언트 부팅 연출).
 * - 2부 공통: 조사 차례(home.focus)인 방은 로그인해 바탕화면에 들어가면 `<room>:enter` → 입장·환청 대사. 환청 줄(sp-echo) 직전에는 fx glitch(SAY_ECHO).
 *   조사가 끝난 방(done 계열 stage — alex·noah·eva·lily p2-done, ophelia p2-joint-done)은 차례가 지나도 로그인된 채 읽기 전용으로 남는다(클라이언트 loginModeOf).
 *   아직 차례가 오지 않은 방만 로그인 화면에서 "차례 아님"(`<room>:not-turn`)이다.
 *   릴리의 방 차례(focus 'lily')에는 메인 home만 focus 'main'을 받는다(mainFocusOf — 보안 파일·고백이 메인에 있다). 메인은 그때 처음 만지면 main:enter.
 *   (a) 방치 하이라이트 — 눌러야 할 곳을 IDLE_MS 동안 누르지 않으면 `fx attention {target}`(EXPECT·ev.idle.*). (b) 입력칸이 있는 창을 닫으면(`<room>:input-closed`)
 *   비아가 한마디 하고 다시 연다(방마다 두 마디까지, 그 뒤로는 말없이 다시 연다). (c) 차례가 아닌 방을 누르면(`<room>:not-turn`) 방마다 따로 센다 — 1·2번째는 각자의 대사, 3번째부터는 "너랑 말 안 해."를 계속 반복한다.
 *   완료는 서버가 낭독·대사 끝에 결정하고(클라이언트 `*:p2-done` 없음), 완료 GOTO에 다음 방 기기를 넣어 home.focus를 전달한다.
 *   (d) 오답음: 암호 오답의 소리는 기기(사이트)가 바로 낸다(2026-11-12 — 서버를 거치면 늦다). `<room>:wrong`은 기록용으로만 받는다. (e) 제한 시간 종료(timer:expired): 모든 화면 암전(fx time-up 덮개 → idle/off·phone.quest off)·BGM 2초 페이드아웃 뒤 대사·효과음 정지(ev.sys.timer-expired).
 * - 알렉스 2부: 환청·입장 대사 → 비아의 주황 커서가 통신 기록을 눌러 연다(vea-open → alex:comm-opened) → 말소 줄(c1-19)까지 스크롤 → 대사 → 입력창 하이라이트("암호는 여기…")
 *   → 자포자기(alex:comm2-opened) → 복구 연출(fx comm-restore, awaited) → 복구 음성(PLAY, c2-n 강조) → 비아·알렉스 대사.
 * - 오펠리아 2부: 입장 → 보고서를 열면(ophelia:report-opened) 암호 칸이 있는 장으로 넘어가고(doc-reveal section input) 대사 → HEAL(ophelia:joint-opened) → 구역 펼침 → 비아 낭독 강조.
 * - 노아 2부: 환청·입장 → 큐브를 열면(noah:cube-opened) 대사 → BRAIN(noah:record2-opened) → 기록이 바로 열린다(처음 풀 때) / 이미 읽은 뒤면 네온 강조 → 열리면(noah:record2-read) 노아의 기록 음성과 대화.
 * - 에바 2부(비공개 폴더 없음): 입장 → 『탈출』 설계를 다시 연다(eva:design-opened) → ‘뇌파 장치’ 파일이 열린다(stage p2-device) → 파일을 열면(eva:device-opened)
 *   비아가 복구 실험 결과(er-n)·비공개 메모(pm-n)를 짚으며 읽는다 → 버튼 활성(p2-button) → 버튼(eva:device-button) → 코드 안내·입력(p2-code)
 *   → 머리띠 코드(eva:device-ok) → 착용 안내(p2-transmit) → 자동 전송 연출(fx brainwave + sfx.brainwave-rise) → 오펠리아 복귀 → 릴리의 방 차례(p2-return).
 * - 릴리 2부: 릴리의 컴퓨터(lily:enter)나 메인(main:enter)을 처음 만지면 입장 대사(한 번) → 메인 데이터베이스의 보안 파일에 4610(main:security-ok, 별칭 lily:security-ok)
 *   → 고백(대사, 메인) 도중 이름 치환(fx rename-last-record → rename-all-records, awaited)과 모든 기기의 rename-applied → 고백이 끝나면 메인이 최종 콘솔(LOVE 장면). 영상은 쓰지 않는다.
 * - 클라이맥스(love-letters:*): V 등장(v-appear) → V→VEA→EVA(morph-out) → EVA→VEA→V(morph-back) → A 소멸(vanish-a) → N 회색·밑줄 주황(n-gray) → V 드래그(v-ready). N은 사라지지 않는다.
 * - 레버: 실물 레버는 device `lever`(lever/reader.mjs — 웹사이트·플레이어 없음)가 lever:attached|detached|down|up|mid를 보낸다. 디버그 버튼·window.pe.lever도 같은 트리거를 보낸다.
 *   state `main.lever {armed, stage, attached, pos}`. 연결 여부(vars.leverAttached)와 위치(vars.leverPos)는 레버 이벤트가 적고, 메인이 레버 화면이면(vars.leverView) state를 다시 보낸다.
 *   연결·분리 이벤트는 멱등이다(레버 기기가 접속할 때마다 현재 상태를 다시 보낸다). 차례가 아닐 때의 lever:down|up은 위치 표시만 바꾼다(전환부는 transitionLeverReady,
 *   엔딩은 leverView === 'final'일 때만 진행). 연결되지 않은 채 온 lever:down|up은 실물로는 있을 수 없으므로 연결된 것으로 보고 그대로 진행한다.
 * - 레버 앞: 최종 대사 뒤 대기 6단계(dlg.lever-wait-1..6, 잠금 없음). ev.lever.auto가 10초 간격으로 단계를 부른다(문제 16 힌트 LVER는 글 한 줄만 보여 주고 단계를 부르지 않는다).
 *   단계는 eval guard로 한 번씩만 나가고, 6단계 뒤 심장 소리 BGM이 반복되며 화면이 그 박자로 뛴다(fx heartbeat).
 *   레버 트리거가 오면 leverDone → stopDialogue·stopBgm 뒤 엔딩 대사(엔딩은 한 번만).
 * - 엔딩 끝 카드: 두 엔딩 모두 마지막에 fx end-card {retry, credits}("지금까지 『행성·탈출』이었습니다.")를 메인에 띄운다. 행성 엔딩만 credits:true — 문구 앞에 엔딩 크레딧이 약 45초 올라간다(2026-11-16). 탈출(BAD) 엔딩만 retry:true — 카드 아래 "다시 시도해 보겠습니까?"(예·아니오). 다시 시도는 한 번뿐: 그 뒤에는 레버를 내려도 탈출 엔딩이 없다(retryUsed).
 *   예 → main:retry → reset.retry(조명·레버 NOTIFY, checkpointSeq('end-lever')로 모든 기기·변수를 엔딩 레버 대기로 — 고백·LOVE는 다시 거치지 않는다, 2026-11-16).
 * - 기록 화면(2026-11-17, 행성 엔딩만): 크레딧(CREDITS_ROLL_MS — fx end-card의 rollMs로 내려보낸다)과 끝 카드 문구(END_TITLE_HOLD_MS)가 지나면 메인을 state `main.result {clearMs, hints}`로 바꾼다 —
 *   기념 사진용: 로고·『행성·탈출』·클리어 시간·힌트 사용 횟수. state라 새로고침·재접속에도 그대로 남는다. 값은 레버를 올린 순간에 정한다(vars.clearMs·hintCount).
 *   탈출 엔딩의 노래(엔딩 곡)는 main-player에서 끝까지 흐르고, 심장 소리는 그 위에 lily-player(HEART_PLAYER)로 겹친다(플레이어당 BGM 하나).
 * - 디버그 모드: vars.debug(세션 시작 때 false, 건너뛰기·리셋은 건드리지 않는다). 수동 이벤트 debug.on/off가 값을 바꾸고 모든 방 기기에 `debug.set {on, text}`를 보낸다.
 *   기기는 페이지를 열 때 한 번 client:sync를 보내고, ev.sys.client-sync가 현재 값을 다시 보낸다(멱등).
 * - 레버 버튼: vars.leverButtons(세션 시작 때 false — 기본 숨김, 건너뛰기·리셋은 건드리지 않는다). 수동 이벤트 lever.buttons.on/off가 값을 바꾸고 메인에 `lever.buttons {on}`을 보낸다.
 *   메인 레버 화면의 올리기·내리기 버튼(실물 레버 대신 누르는 버튼)을 보일지 정한다. client:sync 때 다시 보낸다.
 * - 힌트폰(릴리의 핸드폰, device `hintphone`)은 체크포인트마다 `phone.quest` 상태를 받는다(1부 릴리 안내 프로그램, 2부 비아 — 대본의 "비아 (힌트폰)" 줄). 계약은 docs/hintphone.md.
 *
 * 서버 변수(ctx.vars)
 * - timeUp: 제한 시간이 끝나 화면이 꺼진 뒤 true(TIME_GUARD가 새 화면·대사를 막는다). 세션 시작·건너뛰기·리셋이 푼다.
 * - clockStopped: 엔딩이 끝나 제한 시간 시계를 멈췄으면 true(건너뛰기·리셋이 시계를 되살리며 false로).
 * - debug: 디버그 모드. phoneBonusSolved·phoneBonusResult: 힌트폰 보너스 패턴.
 * - startAt: 방탈출 시작 시각(ms) — 세션 시작 때 적고 ev.game.start(시계가 흐르기 시작)가 다시 적는다. 건너뛰기·리셋은 건드리지 않는다(제한 시간 시계와 같다).
 *   hintsUsed: 힌트를 펼친 문제 번호 목록("02,05" — ev.phone.hint-used.*가 더한다, 별칭 코드도 같은 문제). clearMs·hintCount: 레버를 올린 순간의 걸린 시간(ms)·힌트 쓴 문제 수(main.result에 보간).
 * - leverAttached: 레버 연결 여부. leverPos: 레버 위치('up'|'mid'|'down'). leverView: 메인이 레버 화면일 때 그 stage(아니면 ''). leverArmed: 그 화면의 armed.
 * - veaChoice: 비아 소개 중 메인에 떠 있는 선택지(main.lever.choice). '' 없음 | 'restart' 9-03 뒤 '그래'·'다시 켜줘'(main:vea-ok|again) | 'explore' 9-05 뒤 '예'·'아니요'(main:vea-yes|no) | 'found' 9-09 뒤 '찾았어'·'못 찾겠어 다시 알려줘'(main:vea-found|vea-find-again). 트리거가 한 번 쓰고 비운다(mainCmd가 화면을 바꿀 때도 비운다).
 * - transitionLeverReady: 전환부 레버 안내(10초 반복)의 유효 구간. leverRemindAt: 그 안내의 다음 기한(겹친 런 중 마지막 런만 이어 간다).
 * - leverStage·leverDone·leverWait: 엔딩 레버 앞 대기 단계. retryOpen: 탈출 엔딩의 끝 카드가 떠 있어 main:retry를 받는 구간(reset.retry가 한 번 쓰고 끈다).
 *   gameOver: 게임이 끝났으면 'planet'(행성 크레딧) 또는 'escape'(탈출 끝 카드에서 아니오) — 운영 노트북 auto-report.mjs가 이것을 보고 운영기록을 쓴다.
 *   retryUsed: 이 세션에서 이미 다시 시도했으면 true — 그 뒤 레버를 내리면 탈출 엔딩 없이 메인이 지지직거리기만 하고(ev.lever.down.blocked) 올려야 행성 엔딩.
 *   세션 시작과 전체 리셋(reset.all = prologue-start)만 푼다(다른 건너뛰기·reset.retry 자신의 되돌리기는 그대로 둔다). endView: skip.view-escape가 그 막음을 한 번 지나가게 한다.
 * - idle·idleAt: 2부 방치 하이라이트의 기기별 대상과 기한. closed: 기기별 "입력창을 닫은 횟수". notTurn: 방별로 센, 차례가 아닌 방을 누른 횟수(방마다 독립 — 세 번까지 비아가 말한다). once: 한 번만 나가는 대사 표시.
 * - skipGen·rg: 건너뛰기·리셋 세대와 이벤트별 시작 세대(ev 위 RUN_GEN·RUN_GUARD) — 건너뛰기 전에 시작한 런이 그 뒤에 화면·대사를 덮지 못하게 한다.
 * - securityDone: 보안 파일 해제 시퀀스가 시작됨(main·lily 두 트리거의 중복 방지).
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { BONUS_HTML, BONUS_PATTERN, validatePhonePattern } from './phone-contract.mjs';
import { linkDialogueAudio, loadOmegaAudio, loadSystemAudio, preserveDialogueAudio } from './system-audio.mjs';
import { loadCastAudio } from './cast-audio.mjs';
import { MUSIC as MUSIC_TRACKS, preserveMediaFile, trackFades } from './bgm-audio.mjs';

// 대사 간격 조정(tools/gap-lab이 쓴다): { "<대사 키>": { "<줄 인덱스>": ms } }.
//   그 줄이 정적(PAUSE)이면 정적의 길이를, 말하는 줄이면 그 줄이 끝난 뒤 다음 줄 전에 기다리는 시간(ms, 녹음 자체의 앞뒤 여백에 더한다)을 바꾼다.
//   파일이 없거나 비어 있으면 아무것도 바뀌지 않는다(명령 id도 그대로).
const GAPS = (() => {
  // fileURLToPath: Windows에서 URL.pathname은 '/C:/…%EB…'라 파일을 못 찾고 간격이 조용히 빠진다.
  const file = fileURLToPath(new URL('./gaps.json', import.meta.url));
  if (!existsSync(file)) throw new Error(`간격 표가 없습니다: ${file}`);
  return JSON.parse(readFileSync(file, 'utf8'));
})();
const isPause = (line) => line.html.includes('sp-empty');
// 긴 엔딩 자막을 두 번에 나눠 띄우는 지점(tools/subtitle-lab에서 정한다): { 대사 키: { 줄 인덱스: { at: 글자 위치, ms: 뒷부분으로 넘어가는 시각 } } }.
// 줄의 자막 HTML은 건드리지 않고(음원이 붙은 줄이 바뀌지 않게) 대사 params.splits로 내려 보낸다 — 메인(EndingSubtitle)이 받아 나눠 그린다.
const SPLITS = (() => {
  const file = fileURLToPath(new URL('./subtitle-splits.json', import.meta.url));
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
})();
// 끊고 들어오는 대사(한 파일로 이은 줄 묶음, 2026-11-18): { 대사 키: { 앞 줄 인덱스: [{ line: 끊고 들어오는 줄, ms: 앞 줄 시작 뒤 그 줄 목소리가 들어오는 시각 }] } }.
// Player는 줄 파일을 바꿀 때마다 0.4~0.5초 쉬어서, 목소리 한가운데서 파일을 나누면 버벅인다 — 앞 줄 파일에 뒤 줄 음성까지 이어 담고, 뒤 줄은 음원 없는 1ms 줄로 둔다(서버는 0ms를 받지 않는다).
// 줄 ID·자막은 그대로(음원 보존). 뒤 줄 자막과 그 경계의 화면 연출(그 방에 가는 fx)은 대사 params.joins로 내려가 클라이언트가 ms에 맞춰 바꾼다(useJoinedSubtitle).
const JOINS = (() => {
  const file = fileURLToPath(new URL('./dialogue-joins.json', import.meta.url));
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
})();
// 대사 키 → params.joins(DLG가 경계의 fx를 옮겨 담는다).
const JOIN_PARAMS = {};
// 줄 인덱스 → 그 줄을 품은 앞 줄(합쳐진 줄만).
const joinedInto = (key) => Object.fromEntries(Object.entries(JOINS[key] ?? {}).flatMap(([i, js]) => js.map((j) => [j.line, Number(i)])));

// 모르는 옵션은 멈춘다 — 옵션이 없으면 서버에 정의를 적용하므로, 오타나 없어진 옵션이 적용으로 이어지지 않게 한다.
const KNOWN_FLAGS = new Set(['--validate', '--export', '--voice-preview', '--dry-run', '--drop-changed-audio', '--keep-changed-audio', '--plan-audio-drop', '--mp3', '--replace', '--theme', '--speaker', '--only',
  ...['system', 'omega', 'cast'].flatMap((k) => [`--plan-${k}-audio`, `--link-${k}-audio`])]);
// `-dry-run`·`dry-run` 같은 오타도 걸린다: --theme·--speaker 값 말고는 모든 인자가 알려진 옵션이어야 한다.
const unknownFlags = process.argv.slice(2).filter((arg, i, args) => !KNOWN_FLAGS.has(arg) && args[i - 1] !== '--theme' && args[i - 1] !== '--speaker' && args[i - 1] !== '--only');
if (unknownFlags.length) {
  console.error(`Unknown option(s): ${unknownFlags.join(' ')} — nothing was applied. Known: ${[...KNOWN_FLAGS].join(' ')}`);
  process.exit(2);
}
const VALIDATE_ONLY = process.argv.includes('--validate');

// ───────────────────────────── rk 호출 ─────────────────────────────
// rk --json 출력은 파이프로 받으면 64KB 근처에서 잘린다(애셋 목록이 그보다 길다) — 임시 파일로 받는다.
const RK_OUT = join(mkdtempSync(join(tmpdir(), 'rk-author-')), 'out.json');
process.on('exit', () => rmSync(dirname(RK_OUT), { recursive: true, force: true }));
// Windows의 pnpm·npm은 rk를 rk.cmd 셸 스크립트로 깐다. Node는 .cmd를 shell 없이 실행하지 않고, shell을 켜면 cmd.exe가 한글·공백 인자를 깨뜨린다.
// 그래서 PATH의 rk.cmd가 가리키는 JS 진입 파일을 찾아 지금 node로 직접 부른다. 다른 OS는 rk를 그대로 부른다.
function rkCommand() {
  if (process.platform !== 'win32') return ['rk', []];
  for (const dir of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const shim = join(dir, 'rk.cmd');
    if (!existsSync(shim)) continue;
    // pnpm: "%~dp0\..\global\…\index.js" · npm: "%dp0%\node_modules\…\index.js"
    const entry = readFileSync(shim, 'utf8').match(/"%(?:~dp0|dp0%)\\([^"]+\.js)"/)?.[1];
    if (entry && existsSync(resolve(dir, entry))) return [process.execPath, [resolve(dir, entry)]];
  }
  return ['rk', []]; // 못 찾으면 ENOENT → rkMissing이 설치 안내
}
const [RK_BIN, RK_PRE] = rkCommand();
function rk(args, input) {
  const fd = openSync(RK_OUT, 'w');
  try {
    execFileSync(RK_BIN, [...RK_PRE, ...args, '--json'], { input: input === undefined ? undefined : JSON.stringify(input), stdio: ['pipe', fd, 'inherit'] });
  } catch (err) {
    throw rkMissing(err) ?? err;
  } finally {
    closeSync(fd);
  }
  const out = readFileSync(RK_OUT, 'utf8');
  return out.trim() ? JSON.parse(out) : null;
}
function rkMissing(err) {
  return err?.code === 'ENOENT' ? new Error('rk를 찾지 못했습니다 — README의 "시작하기"대로 rk CLI를 설치하세요.') : null;
}
function uuidFrom(text) {
  const h = createHash('md5').update(text).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// 정답표는 클라이언트(site/src/game/content.ts)에 있다. 서버는 정답 여부 트리거만 받는다.
// 방 기기: 메인 컴퓨터 + 릴리의 컴퓨터 + 네 방 태블릿. 잠금 해제·대사 중단·로컬 UI 초기화·건너뛰기·플레이어가 모두 이 목록을 돈다.
const ROOMS = ['main', 'alex', 'ophelia', 'noah', 'eva', 'lily'];
const OTHERS = ROOMS.filter((r) => r !== 'main'); // 메인 외의 컴퓨터(체크포인트의 방 열)
const DEVICES = [...ROOMS, 'hintphone']; // 방 컴퓨터 + 힌트폰

// ───────────────────────────── 설계 ─────────────────────────────
// 서버는 흐름만 지시한다: 각 이벤트 = (효과음·메시지·대사) + 다음 체크포인트의 기기 상태 적용.
// 암호 검증, 문서 읽음 추적, 로그인 규칙, 순서 안내 문구 결정은 클라이언트(site/src/game)가 하고,
// 클라이언트는 자기 상태(stage)에서 보낼 수 있는 이벤트만 보낸다고 신뢰한다 → eval·변수는 머리말 "서버 변수"에 적은 곳에만(E 헬퍼).
// 기기당 활성 state가 하나뿐이므로 `home` 상태에 stage·quest·panel·autoOpen을 함께 담는다.
// 건너뛰기(skip.*)도 같은 체크포인트 표를 적용한다.

// ───────────────────────────── 시퀀스 헬퍼 ─────────────────────────────
let seqId = 0;
const id = (p) => `${p}-${++seqId}`;
const SS = (device, state, values) => ({ id: id('state'), type: 'setState', deviceId: device, stateId: state, values });
const IDLE = (device, variant = 'logo', extra = {}) => SS(device, 'idle', { variant, ...extra });
// ack: 확인 버튼이 보낼 트리거(선택). 지금은 쓰는 메시지가 없다 — 대사·연출과 겹치던 시스템 메시지는 전부 지우고,
// 화면 전환은 대사·연출이 끝난 직후 체크포인트 적용으로 한다(2026-10-31). 남은 시스템 메시지는 대사가 없는 안내뿐이다.
// room: 다음에 갈 방(alex|ophelia|noah|eva|lily). 있으면 클라이언트가 다이얼로그에 우주선 지도로 "다음 장소"를 보여 준다.
const MSG = (device, variant, title, text, ack = '', room = '') => ({
  id: id('msg'), type: 'sendMessage', deviceId: device, messageId: 'sys.message', values: { variant, title, text, ack, room }, waitUntilEnd: false,
});
// 연출 지시. awaited=true면 클라이언트가 연출을 끝낼 때까지 시퀀스가 기다린다.
const FX = (device, name, params = {}, awaited = false) => ({ id: id('fx'), type: 'sendMessage', deviceId: device, messageId: 'fx', values: { name, params }, waitUntilEnd: awaited });
// ms: 잠금 최대 길이 — 클라이언트는 잠금 해제(ui.lock false)가 이만큼 오지 않으면 스스로 푼다(LOCKED 참고). 없으면 클라이언트 기본값(5분).
// watch: 다른 방의 연출을 보는 동안 이 기기를 반투명 막으로 덮어 누르지 못하게 한다(값 = 연출 중인 방). 이 기기 자신의 잠금(busy)과 따로 센다.
const LOCK = (device, locked, ms, watch) => ({ id: id('lock'), type: 'sendMessage', deviceId: device, messageId: 'ui.lock', values: { locked, ...(ms === undefined ? {} : { ms }), ...(watch ? { watch } : {}) }, waitUntilEnd: false });
// 건너뛰기 직전: 클라이언트의 로컬 UI(열린 다이얼로그·메시지·읽음·환청 플래그)를 비운다.
const RESET = (device) => ({ id: id('reset'), type: 'sendMessage', deviceId: device, messageId: 'ui.reset', values: {}, waitUntilEnd: false });
const CHAT_TO_OP = () => ({ id: id('opchat'), type: 'sendMessage', deviceId: 'operator', messageId: 'op.chat', values: { log: '{{vars.chatLogJson}}' }, waitUntilEnd: false });
// 운영자 채팅 기록 비우기: 힌트폰이 대화를 비우는 때(새 세션 시작·프롤로그로 되돌리기)와 맞춘다.
const CHAT_CLEAR = () => [E("ctx.vars.chatLog = []; ctx.vars.chatLogJson = '[]'; ctx.vars.chatLast = '';"), CHAT_TO_OP()];
// 음성 문서의 비주얼라이제이션: 대사 시작 때 켜고 끝나면 끈다. 끌 때 doc을 함께 보내 클라이언트가 그 문서를 "읽음"으로 처리한다(끝나자마자 다음 대사가 이어질 수 있도록).
// section: 기록집(report) 안의 한 구역만 음성 문서일 때 그 구역 id(노아의 숨겨진 기록 noah-hidden) — 읽음도 그 구역만이다. 문서 전체면 ''.
const VIZ = (device, playing, doc, section = '') => ({ id: id('viz'), type: 'sendMessage', deviceId: device, messageId: 'audio.viz', values: { playing, doc, section }, waitUntilEnd: false });
// 문서를 먼저 보여 준 뒤 대사: 클라이언트는 지정한 문서 뷰어(기록집이면 그 구역 페이지, paragraph가 있으면 그 줄까지 스크롤)·화면이 그려진 뒤 ack한다. 항상 awaited.
//   target = { doc, section?, paragraph? } 또는 { screen }. section 'input'은 오펠리아 보고서의 암호 칸이 있는 장이다.
const REVEAL = (device, target) => FX(device, 'doc-reveal', target, true);
// 낭독 하이라이트: 현재 문단(paragraph: null이면 해제). 장을 넘기는 문서(오펠리아 보고서·노아의 기록·에바 ‘뇌파 장치’ 파일)는 페이지 배치 ack 후 다음 줄을 재생한다.
// upto: 낭독 문서(음성 = 문서 글)에서 지금 읽는 음성 줄의 글 — 클라이언트가 그 문단을 이 글이 끝나는 자리까지만 드러낸다(한 줄씩 대사에 맞춰, 2026-11-16).
const HIGHLIGHT = (device, doc, paragraph, upto) => FX(device, 'read-highlight', { doc, paragraph, ...(upto ? { upto } : {}) }, device === 'ophelia' || device === 'noah' || (device === 'eva' && doc === 'transmit'));
const lineText = (line) => line?.html.replace(/<[^>]+>/g, '').trim() ?? '';
// 비아가 직접 파일을 연다(2부): 커서가 그 파일을 눌러 열고, 문서(프로그램·암호 입력창)가 그려지면 ack. 항상 awaited.
const VEA_OPEN = (device, doc) => FX(device, 'vea-open', { doc }, true);
// 눌러야 할 곳 하이라이트(2부, 기다리지 않음). target = 바탕화면 파일 id(comm·report·cube·design·transmit·security), 열린 창의 입력칸 'input', ‘뇌파 장치’ 버튼 'button'. null이면 해제.
const ATTENTION = (device, target) => FX(device, 'attention', { target });
// 디버그 모드 표시(기기 로컬 플래그). text가 있으면 토스트로 띄운다.
// 힌트폰에 넣어 본 코드 목록(vars.codesSeen)을 방 화면에 보낸다 — 아직 안 넣은 STORY 배지는 반짝인다(2026-11-16).
const HINT_SEEN = (device) => ({ id: id('seen'), type: 'sendMessage', deviceId: device, messageId: 'hint.seen', values: { codes: '{{vars.codesSeen}}' }, waitUntilEnd: false });
const DEBUG_SET = (device, on, text = '') => ({ id: id('debug'), type: 'sendMessage', deviceId: device, messageId: 'debug.set', values: { on, text }, waitUntilEnd: false });
// 승인 코드 수신(메인, 1부): 현황판에 그 사람 노드 → 코어 패킷 + 수신 칩. 기다리지 않는다.
const RECEIVED = (person) => FX('main', 'approval-received', { person });
// 서버 타이머(세션 일시정지와 함께 멈춘다). 상태 전환 사이에 화면을 잠깐 보여 줄 때 쓴다.
const WAIT = (ms) => ({ id: id('wait'), type: 'wait', durationMs: ms });
// 화면 순서가 바뀌어도 명시한 줄 ID를 사용한다.
const LINE = (key, i) => uuidFrom(`${key}:${DIALOGUES[key][i].slot ?? i}`);
// cues = { [줄 인덱스]: [명령...] } — 그 줄이 끝난 뒤 명령을 실행하고(awaited면 끝날 때까지 대사를 멈춤) 다음 줄로 이어진다.
// 마지막 줄 뒤의 cue는 실행되지 않으므로(RoomKit 규칙) 대사 끝에 할 일은 시퀀스의 다음 명령으로 둔다. playDialogue는 cue 안에 넣을 수 없다.
// 자체 점검: 정의되지 않은 대사, 범위를 벗어난 cue 줄 번호, 마지막 줄 뒤의 cue는 빌드할 때 바로 오류로 낸다.
// 줄마다 "비아가 아닌 사람이 말하는가"(쉼 줄은 앞 줄을 따른다). 처음은 비아.
const veaMuteStates = (lines) => {
  let cur = false;
  return lines.map((line) => {
    if (!isPause(line)) { const who = /class="sp sp-(\w+)/.exec(line.html)?.[1]; cur = Boolean(who) && who !== 'vea'; }
    return cur;
  });
};
const DLG = (key, room, cues = {}) => {
  const lines = DIALOGUES[key];
  if (!lines) throw new Error(`DLG: 정의되지 않은 대사 ${key}`);
  for (const i of Object.keys(cues)) {
    const n = Number(i);
    if (!Number.isInteger(n) || n < 0 || n >= lines.length) throw new Error(`DLG ${key}: cue 줄 번호 ${i}가 범위를 벗어났습니다(줄 수 ${lines.length})`);
    if (n === lines.length - 1) throw new Error(`DLG ${key}: 마지막 줄(${i}) 뒤의 cue는 실행되지 않습니다 — 대사 다음 명령으로 옮기십시오`);
  }
  // 대사 간격 조정(GAPS): 말하는 줄 뒤에 WAIT를 맨 앞에 붙인다 — 같은 줄 뒤의 glitch·강조는 다음 줄이 시작될 때 나가야 하므로 기다린 뒤에 실행한다.
  const merged = Object.fromEntries(Object.entries(cues).map(([i, seq]) => [i, [...seq]]));
  for (const [i, ms] of Object.entries(GAPS[key] ?? {})) {
    const n = Number(i);
    if (!Number.isInteger(n) || n < 0 || n >= lines.length) throw new Error(`gaps.json ${key}: 줄 번호 ${i}가 범위를 벗어났습니다(줄 수 ${lines.length})`);
    if (isPause(lines[n]) || n === lines.length - 1 || !(ms > 0)) continue;
    merged[n] = [WAIT(ms), ...(merged[n] ?? [])];
  }
  // 비아 배지: 비아가 아닌 사람(환청·시스템 음성·기록의 주인 등)이 말하는 구간에서는 파동이 움직이지 않는다(fx vea-mute, 2026-11-14).
  // 구간이 바뀌는 줄 앞(앞 줄 뒤 cue)에 on/off를 보낸다. 0번 줄이 비아가 아니면 LOCKED가 대사 직전에 on을 붙인다. 끝나면 클라이언트가 잠금 해제 때 스스로 푼다.
  const muted = veaMuteStates(lines);
  muted.forEach((m, i) => { if (i > 0 && m !== muted[i - 1]) (merged[i - 1] ??= []).push(FX(room, 'vea-mute', { on: m })); });
  // 한 파일로 이은 줄(JOINS): 뒤 줄 앞 경계의 cue는 합친 음원이 다 끝난 뒤에야 돌므로, 그 방에 가는 fx를 params.joins로 옮겨 클라이언트가 제때 낸다.
  // 다른 명령(다른 기기·기다림 등)이 남으면 제때 낼 수 없으니 오류. 같은 대사를 다른 연출로 두 번 틀어도 오류(params는 대사에 하나뿐).
  for (const [line, into] of Object.entries(joinedInto(key))) {
    const b = Number(line) - 1;
    const seq = merged[b] ?? [];
    const fx = seq.filter((c) => c.type === 'sendMessage' && c.messageId === 'fx' && c.deviceId === room);
    if (fx.length !== seq.length) throw new Error(`DLG ${key}: 합친 줄 ${line} 앞 cue에 fx가 아닌 명령이 있습니다 — 제때 낼 수 없습니다`);
    delete merged[b];
    const join = JOIN_PARAMS[key][into].find((j) => j.line === Number(line));
    const values = fx.map((c) => c.values);
    if (join.played && JSON.stringify(join.fx) !== JSON.stringify(values)) throw new Error(`DLG ${key}: 합친 줄 ${line}을 다른 연출로 두 번 틉니다`);
    join.fx = values;
    Object.defineProperty(join, 'played', { value: true, enumerable: false });
  }
  return {
    id: id('dlg'), type: 'playDialogue', dialogueId: key, playerId: `${room}-player`, waitUntilEnd: true,
    lineCues: Object.entries(merged).map(([i, sequence]) => ({ afterLineId: LINE(key, Number(i)), sequence })),
  };
};
// 대본 번호(N으로 붙인 no)로 줄 인덱스를 찾는다 — cue 위치를 줄 수를 세지 않고 대본 번호로 적는다. 없으면 오류.
const AT = (key, no) => {
  const i = (DIALOGUES[key] ?? []).findIndex((line) => line.no === no);
  if (i < 0) throw new Error(`AT: ${key}에 대본 번호 ${no}인 줄이 없습니다`);
  return i;
};
// 잠긴 구간의 예상 길이: 기다리는 대사(줄 길이 합 + 줄 cue) + WAIT + 기다리는 연출·이벤트(개당 AWAITED_MS로 침).
// 줄 길이는 로컬 정의값이다(음원이 붙은 줄은 실제 녹음 길이가 다를 수 있다) — 그래서 LOCKED가 두 배 + 10초를 준다.
const AWAITED_MS = 5000;
// 알렉스 2부 fx comm-restore 전체 길이(site/src/components/fx/timing.ts commBlink 900 + commRestoreText 1100 + glitch 420).
// 복구 연출·"말소된 기록을 복구합니다."가 끝난 뒤 에바의 복구 음성이 시작되기까지의 공백(ms).
const COMM_RESTORE_GAP_MS = 1800;
const COMM_RESTORE_MS = 900 + 1100 + 420;
const dlgMs = (key) => DIALOGUES[key].reduce((s, l) => s + l.ms, 0);
const spanMs = (cmds) => cmds.reduce((s, c) => s + (
  c.type === 'wait' ? c.durationMs
    : c.type === 'playDialogue' ? (c.waitUntilEnd ? dlgMs(c.dialogueId) + c.lineCues.reduce((t, q) => t + spanMs(q.sequence), 0) : 0)
      : c.waitUntilEnd || c.waitUntilFinish ? AWAITED_MS : 0), 0);
// 잠금 구간: [잠금(최대 길이 = 2 × 예상 길이 + 10초), ...body(), 해제]. 해제 메시지를 놓친 기기(잠깐 오프라인 — RoomKit은 다시 보내지 않는다)도
// 그 시간 뒤 스스로 푼다. body는 잠금 명령 뒤에 만들어 명령 id 순서를 예전과 같게 둔다.
const LOCKED = (room, body) => {
  const lock = LOCK(room, true);
  // 대사 사이로 이어지는 구간 상태: 앞 대사가 끝난 상태(muteNow)와 다음 대사 첫 줄이 다르면 대사 직전에 맞춰 보낸다(잠금 해제는 한 번뿐이다).
  let muteNow = false;
  const cmds = body().flatMap((c) => {
    if (c.type !== 'playDialogue') return [c];
    const st = veaMuteStates(DIALOGUES[c.dialogueId] ?? []);
    const first = st[0] ?? false;
    const out = first !== muteNow ? [FX(c.playerId.replace(/-player$/, ''), 'vea-mute', { on: first }), c] : [c];
    muteNow = st.length ? st[st.length - 1] : muteNow;
    return out;
  });
  const ms = 2 * spanMs(cmds) + 10000;
  lock.values.ms = ms;
  const others = ROOMS.filter((r) => r !== room); // 다른 모든 화면은 이 연출이 끝날 때까지 반투명 막으로 막는다
  // vars.roomSay[방] = 끝 시각: 방 대사가 나오는 동안 힌트폰 지도 창 음성(ev.phone.quest-tap)을 막는다(2026-11-13). 방마다 따로 적어 두 방 대사가 겹쳐도
  // 먼저 끝난 쪽이 다른 방 것을 풀지 않는다. 런이 끊겨도 ms 뒤 저절로 풀리고, 건너뛰기·리셋(P2_RESET)은 바로 비운다.
  return [TIME_GUARD(), lock, E(`ctx.vars.roomSay = Object.assign({}, ctx.vars.roomSay, { '${room}': Date.now() + ${ms} });`), ...others.map((r) => LOCK(r, true, ms, room)), ...cmds, LOCK(room, false), E(`ctx.vars.roomSay = Object.assign({}, ctx.vars.roomSay, { '${room}': 0 });`), ...others.map((r) => LOCK(r, false, undefined, room))];
};
// 대사 재생: 재생 전 잠그고 끝난 뒤 푼다(서버 메시지로 조작 차단). cues는 DLG 참고.
const SAY = (key, room, cues = {}) => LOCKED(room, () => [DLG(key, room, cues)]);
// 환청이 섞인 대사: 연속된 sp-echo 줄 구간이 재생되는 동안 fx glitch(on/off)로 화면이 계속 지직거린다 — 구간 앞 줄 뒤 cue(0번 줄이면 대사 직전)에 on, 구간 끝에 off.
// 기존 cues와 합친다(같은 줄이면 기존 명령 뒤에 glitch). 환청 줄이 없는 대사는 SAY와 같다. 줄 표는 dialogue()가 DIALOGUES에 남긴다.
// opts.speakers: sp-echo가 아닌 줄도 이 화자들이면 환청처럼 지직거린다(줄 HTML은 그대로 — 음원 보존). 엔딩 레버 앞 사람들의 말(2026-11-14).
// opts.arkTo: 노아 줄 구간 동안 이 기기들에 fx ark-noah {on}(지직거림 없이) — 엔딩 에바 설계도의 『탈출』이 그동안 내내 「노아의 방주」로 머문다(2026-11-16).
const echoCues = (key, room, cues = {}, { speakers = [], arkTo = [] } = {}) => {
  const merged = Object.fromEntries(Object.entries(cues).map(([i, seq]) => [i, [...seq]]));
  const lines = DIALOGUES[key];
  const before = [];
  const after = [];
  // 구간 안에서 화자가 바뀌면(알렉스 → 노아 등) 그 줄 직전에 새 화자 색으로 다시 on — 앞 화자 색이 남지 않게(2026-11-14).
  const whoOf = (line) => /class="sp sp-(\w+)/.exec(line.html)?.[1];
  const echo = (line) => Boolean(line && (line.echo || speakers.includes(whoOf(line))));
  // 환청이 들리는 동안(연속된 환청 줄 구간)은 계속 지직거린다: 구간 첫 줄 직전에 on(화자 색), 구간 마지막 줄이 끝나면 off.
  // 마지막 줄 뒤 cue는 실행되지 않으므로 그 경우의 off는 대사 다음 명령으로 둔다.
  lines.forEach((line, i) => {
    if (!echo(line)) return;
    if (i === 0 || !echo(lines[i - 1]) || whoOf(lines[i - 1]) !== whoOf(line)) {
      const who = whoOf(line);
      const on = [FX(room, 'glitch', { on: true, ...(who ? { who } : {}) }), ...arkTo.map((r) => FX(r, 'ark-noah', { on: who === 'noah' }))];
      if (i === 0) before.push(...on);
      else (merged[i - 1] ??= []).push(...on);
    }
    if (i === lines.length - 1 || !echo(lines[i + 1])) {
      const off = [FX(room, 'glitch', { on: false }), ...arkTo.map((r) => FX(r, 'ark-noah', { on: false }))];
      if (i === lines.length - 1) after.push(...off);
      else (merged[i] ??= []).push(...off);
    }
  });
  return [...before, DLG(key, room, merged), ...after];
};
const SAY_ECHO = (key, room, cues = {}, opts = {}) => LOCKED(room, () => echoCues(key, room, cues, opts));
// 잠그지 않는 환청 대사(레버 앞 대기 — 레버는 실물이라 화면을 잠그지 않는다).
const DLG_ECHO = (key, room, cues = {}, opts = {}) => echoCues(key, room, cues, opts);
// 엔딩 레버 앞에서 환청처럼 지직거리는 화자: 사람들(비아·시스템·화면에 글로 뜨는 에바의 메모는 뺀다).
const LEVER_ECHO = { speakers: ['alex', 'ophelia', 'noah', 'lily'], arkTo: ['eva'] }; // 노아가 말하는 동안 에바 설계도도 「노아의 방주」(ark-noah)
// 낭독 강조 표 → 명령. table = { [줄 인덱스]: 문서 안의 줄/문단 id | null } — 그 줄을 읽는 동안 read-highlight로 강조·스크롤한다
// (0번 줄은 대사 직전에, 나머지는 앞 줄 뒤 cue로). 음성 줄 여러 개가 같은 문단이면(같은 id가 이어지면) 다시 보내지 않는다. null은 강조 해제.
// cues = { [줄 인덱스]: [명령...] } — 그 줄 뒤에 추가로 실행할 명령(DLG 참고). 같은 줄 뒤의 강조보다 먼저 실행한다.
// voice: 음성이 곧 문서 글인 낭독(PLAY·노아 기록) — 같은 문단의 둘째 줄부터도 보내고 줄 글(upto)을 붙인다.
const highlightCues = (key, room, doc, table, cues, { voice = false } = {}) => {
  const count = DIALOGUES[key]?.length ?? 0;
  const lineCues = Object.fromEntries(Object.entries(cues).map(([i, seq]) => [i, [...seq]]));
  const before = [];
  let prev;
  for (const i of Object.keys(table).map(Number).sort((a, b) => a - b)) {
    if (!Number.isInteger(i) || i < 0 || i >= count) throw new Error(`${key}: 강조 표의 줄 ${i}가 대사 줄 수(${count})를 벗어났습니다`);
    const para = table[i];
    if (para === prev && !(voice && para)) continue;
    prev = para;
    const cmd = HIGHLIGHT(room, doc, para, voice && para ? lineText(DIALOGUES[key][i]) : undefined);
    if (i === 0) { if (para) before.push(cmd); }
    else (lineCues[i - 1] ??= []).push(cmd);
  }
  // 영어판: 음성이 곧 화면의 문서 글인 구간(voice)은 자막을 끈다 — 첫 문서 줄 전에 끄고, 마지막 문서 줄 뒤에 다시 켠다(그 뒤 줄은 대화라 자막이 뜬다).
  if (voice) {
    const voiced = Object.keys(table).map(Number).filter((i) => table[i]);
    if (voiced.length) {
      before.unshift(FX(room, 'subtitle', { on: false }));
      const last = Math.max(...voiced);
      if (last < count - 1) (lineCues[last] ??= []).unshift(FX(room, 'subtitle', { on: true })); // 마지막 줄이면 대사 다음 명령(PLAY·READ)이 켠다
    }
  }
  return { before, lineCues };
};
// 음성 문서 재생: 잠금 + 비주얼라이제이션 on → 대사(강조 표대로 read-highlight) → 잠금 해제 → 비주얼라이제이션 off(문서 읽음 처리, 클라이언트가 강조도 끈다).
// section: 기록집(report)의 한 구역만 음성 문서일 때(노아의 숨겨진 기록) — 그 구역 페이지가 그려진 뒤(doc-reveal) 재생하고, 읽음도 그 구역만이다(VIZ 참고).
// 음성 문서 재생 기록(--voice-preview: 쇼케이스가 문서를 열 때 녹음과 문단 강조를 흉내 낸다).
const VOICE_PLAYS = [];
const PLAY = (key, room, doc, lines = {}, cues = {}, { section = '' } = {}) => {
  VOICE_PLAYS.push({ key, room, doc, section, table: lines });
  const { before, lineCues } = highlightCues(key, room, doc, lines, cues, { voice: true });
  return [
    ...LOCKED(room, () => [
      ...(section ? [REVEAL(room, { doc, section })] : room === 'noah' ? [REVEAL(room, { doc })] : []), VIZ(room, true, doc, section),
      ...before,
      DLG(key, room, lineCues),
    ]),
    FX(room, 'subtitle', { on: true }), // 마지막 줄 뒤 cue가 돌지 않아도 자막을 다시 켠다
    VIZ(room, false, doc, section),
  ];
};
// 비아(또는 기록의 주인)가 화면의 문서를 짚으며 읽는 대사: 강조 표는 PLAY와 같고, 비주얼라이제이션·읽음 처리는 없다(환청 줄은 SAY_ECHO처럼 glitch).
// 대사 끝에 강조를 끄려면 표에 null을 두거나(마지막 줄이 아니면) 대사 뒤에 HIGHLIGHT(…, null)을 둔다.
const READ = (key, room, doc, table, cues = {}, { voice = false } = {}) => {
  const { before, lineCues } = highlightCues(key, room, doc, table, cues, { voice });
  return [...before, ...SAY_ECHO(key, room, lineCues), ...(voice ? [FX(room, 'subtitle', { on: true })] : [])];
};
// 음성 문서의 줄 id 표. 음성 줄과 문서의 줄(문단)이 일대일이면 everyLine { 0: 'nm-1', 1: 'nm-2', … },
// 음성 줄 여러 개가 문서의 한 줄(문단)에 들어 있으면 paraGroups(prefix, [문단별 음성 줄 수…]) — 예: paraGroups('em', [2, 2, 1]) = { 0: 'em-1', 1: 'em-1', 2: 'em-2', 3: 'em-2', 4: 'em-3' }.
// 문단 id는 site/src/game(통신 기록 c1-n·c2-n, 에바의 메모 em-n, 노아 메모 nm-n, 노아의 숨겨진 기록 nh-n, 마지막 기록 lr-n, 노아의 기록 n2-n, 복구 실험 결과 er-n, 비공개 메모 pm-n)과 맞춘다.
//   대응표는 docs/server-contract-changes.md에 있다.
const everyLine = (prefix, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, `${prefix}-${i + 1}`]));
const paraGroups = (prefix, groups) => Object.fromEntries(groups.flatMap((n, g) => Array.from({ length: n }, () => `${prefix}-${g + 1}`)).map((para, i) => [i, para]));
const SFX = (key, room) => ({ id: id('sfx'), type: 'playSfx', sfxId: key, playerId: `${room}-player`, waitUntilEnd: false });
const STOPSFX = (room) => ({ id: id('stopsfx'), type: 'stopSfx', playerId: `${room}-player`, allPlayers: false });
const PHASE = (key) => ({ id: id('phase'), type: 'switchPhase', phaseId: key });
const END = (verdict) => ({ id: id('end'), type: 'endTheme', verdict });
const NOTIFY = (message) => ({ id: id('notify'), type: 'notify', message });
// 다른 이벤트를 재사용한다(현재 payload 전달). wait=false면 부르기만 하고 다음 명령으로 넘어간다(레버 대기 자동 진행).
const CALL = (key, wait = true) => ({ id: id('call'), type: 'callEvent', eventId: key, waitUntilFinish: wait });
// eval: 스크립트로 실행되어 최상위 return이 허용되지 않으므로 함수로 감싼다. 완료값이 false면 그 시퀀스가 멈춘다(guard 관용구 `return false`).
// 시퀀스 안에서 갈라야 할 때는 guard로 시작하는 작은 이벤트를 CALL로 부른다(불린 쪽만 멈추고 부른 쪽은 이어진다). 쓰는 변수는 머리말 "서버 변수".
const E = (code) => ({ id: id('eval'), type: 'eval', code: `(function () { ${code} })();` });
// 제한 시간 종료(vars.timeUp) 뒤에는 화면·대사를 새로 쓰는 헬퍼(LOCKED·GOTO·APPLY·PHONE)가 그 자리에서 시퀀스를 멈춘다 — 이미 돌던 런이 검은 화면을 덮어쓰지 못하게.
const TIME_GUARD = () => E('if (ctx.vars.timeUp) return false;');
// 엔딩이 다 끝나면 제한 시간 시계를 멈춘다(2026-11-14): 남은 시간이 얼어붙고 timer:expired(암전)가 더는 나지 않는다. 세션은 끝내지 않는다(마지막 화면 유지).
// vars.clockStopped는 건너뛰기·리셋(checkpointSeq)이 시계를 다시 흐르게 할 때 쓴다 — 운영자가 따로 멈춘 시계는 건드리지 않는다.
const STOP_CLOCK = () => E("if (ctx.vars.clockStopped) return; ctx.vars.clockStopped = true; ctx.adjustTimer('pause');");

const STOPDLG = (room) => ({ id: id('stopdlg'), type: 'stopDialogue', playerId: `${room}-player`, allPlayers: false });
// BGM: 엔딩 곡(파일 없음·플레이스홀더), 레버 앞·암전의 심장 소리(반복).
const BGM = (key, room, loop = false) => ({ id: id('bgm'), type: 'playBgm', bgmId: key, playerId: `${room}-player`, loop, waitUntilEnd: false });
const STOPBGM = (room) => ({ id: id('stopbgm'), type: 'stopBgm', playerId: `${room}-player`, allPlayers: false });
// 플레이어 BGM 기본 볼륨(0~100%, ms에 걸쳐 바꾼다). 기기를 리셋할 때까지 유지되므로 제한 시간 종료(0)를 세션 시작·건너뛰기·리셋이 100으로 되돌린다.
const BGMVOL = (room, value, durationMs = 0) => ({ id: id('bgmvol'), type: 'adjustBgmVolume', playerId: `${room}-player`, value, durationMs });
// 브금 자리(slot) — 한 번에 한 곡만 울린다(옛 EscapeRoom main.py song_change와 같은 방식, 2026-11-09 결정. 곡 파일은 bgm-audio.mjs).
//   메인 컴퓨터에서 메인 브금이 돌다가, 1부에 차례인 방의 기기를 건드리면(<room>:touch) 그 인물의 곡이 그 방 기기에서 나오고
//   그 방이 끝나기 직전(완료 트리거)까지 이어진다. 노아의 숨겨진 기록을 열면 노아의 기록, 그 뒤 메인 브금은 '노아의 기록 이후' 판.
//   전환부는 『탈출』 실행부터 이륙장치, 레버를 내려 화면이 멈추는 순간 끊긴다. 멈춘 화면 뒤(비아 등장)부터 2부 시작까지 오르골.
//   2부는 알렉스의 방에 들어가면(alex:enter) 알렉스 2부 곡, 오펠리아의 방에 들어가면(ophelia:enter) 오펠리아 2부 곡, 노아의 방에 들어가면(noah:enter) 노아 2부 곡, 큐브를 맞춘 뒤 플레이어가 노아의 기록을 열면(noah:record2-read) Villain's Watch, 에바의 방에 들어가면(eva:enter) 에바 2부 곡으로 바뀌고 뇌파 전송이 시작되면(internal:eva-transmit) 끄고, 전송이 끝나는 대사(13-24) 뒤 다시 켠다. 비아가 릴리의 방으로 안내하는 대사가 끝나면 메인에서 Le Carrousel로 바뀐다. ‘뇌파 장치’ 3·4장을 보는 동안만 나비야 반복곡(클라이언트가 3·4장을 펼칠 때 eva:nabiya-show, 1·2장으로 넘기거나 닫을 때 bgm:eva-nabiya-off — 나비야가 나오던 중이면 에바 2부 곡으로 돌아간다, 2026-11-16). 릴리 2부는 메인·릴리의 컴퓨터를 처음 만지면(main:enter·lily:enter) 메인에서 Le Carrousel, 보안 파일이 열리면(internal:security-open) 끄고, 고백(dlg.lily2-confession)이 나오는 동안 릴리 고백 곡을 튼다. ALONE 오답 뒤 비아의 "…더는 모르는 척 못 하겠다."(15-10)부터 그 곡이 다시 나오고, LOVE 입력 뒤 레버 대기 곡이 이어받는다(2026-11-15).
//   클라이언트가 직접 보내는 브금 트리거(ev.bgm.<slot>의 trigger — 계약 테스트가 소스에서 찾는다): 'bgm:eva-nabiya'(‘뇌파 장치’ 열림). 닫힘은 'bgm:eva-nabiya-off'(ev.eva.nabiya-off).
//   자리를 바꿀 때는 ev.bgm.<slot>을 부른다(MUSIC). 같은 자리면 다시 틀지 않고(ctx.vars.bgmNow), 다른 기기의 곡은 멈춘다.
//   엔딩의 심장 소리·엔딩 곡은 자리 밖에서 BGM()으로 직접 튼다(그때 bgmNow는 'off').
const MUSIC_SLOTS = {
  'main.tutorial': ['main', 'bgm.tutorial'], 'main.opening': ['main', 'bgm.opening'],
  'main.safemode': ['main', 'bgm.safemode'], 'main.safemode-after': ['main', 'bgm.safemode-after'], 'main.takeoff': ['main', 'bgm.takeoff'], 'main.interrupt': ['main', 'bgm.interrupt'], 'main.lever-wait': ['main', 'bgm.opening'],
  alex: ['alex', 'bgm.room.alex'], ophelia: ['ophelia', 'bgm.room.ophelia'], noah: ['noah', 'bgm.room.noah'], eva: ['eva', 'bgm.safemode-after'], /* 2026-11-14: 에바 1부 곡 = 노아의 기록 이후 메인 브금(bgm.room.eva는 쓰지 않는다) */ lily: ['lily', 'bgm.room.lily'],
  'noah-record': ['ophelia', 'bgm.noah-record'],
  'alex-p2': ['alex', 'bgm.room.alex-p2'],
  'ophelia-p2': ['ophelia', 'bgm.room.ophelia-p2'],
  'eva-p2': ['eva', 'bgm.room.eva-p2'], 'eva-nabiya': ['eva', 'bgm.eva-nabiya'], 'lily-p2': ['main', 'bgm.lily-carrousel'], 'lily-confession': ['main', 'bgm.lily-confession'], 'lily-confession-noah': ['main', 'bgm.lily-confession-noah'], 'noah-p2': ['noah', 'bgm.room.noah-p2'], 'noah-villain': ['noah', 'bgm.noah-villain'],
  off: null,
};
const MUSIC = (slot) => {
  if (!(slot in MUSIC_SLOTS)) throw new Error(`Unknown music slot: ${slot}`);
  return CALL(`ev.bgm.${slot}`);
};
// 체크포인트마다 [브금 자리, 건드리면 그 인물의 곡으로 바뀌는 방(1부 차례, ctx.vars.bgmTurn)]. 진행·건너뛰기 이벤트가 쓴다. 표에 없는 체크포인트는 무음.
const CK_MUSIC = {
  'prologue-start': ['main.tutorial', ''],
  'p1-safemode': ['main.safemode', 'alex'], 'p1-alex-approved': ['alex', 'alex'], 'p1-alex': ['main.safemode', 'ophelia'],
  'p1-ophelia-approved': ['ophelia', 'ophelia'], 'p1-ophelia-private': ['ophelia', 'ophelia'], 'p1-ophelia': ['main.safemode', 'noah'],
  'p1-noah-approved': ['noah', 'noah'],
  // 추가 잠금: 오펠리아의 방으로 돌아가 건드리면 오펠리아의 곡, 숨겨진 기록이 열리면 노아의 기록.
  'p1-noah': ['main.safemode', 'ophelia'], 'p1-hidden-opened': ['noah-record', ''], 'p1-noah-hidden': ['main.safemode-after', 'eva'],
  'p1e-public-hidden': ['noah-record', ''], 'p1e-private-hidden': ['noah-record', ''], 'p1e-ophelia': ['main.safemode-after', 'noah'],
  'p1e-noah-approved': ['noah', 'noah'], 'p1e-noah': ['main.safemode-after', 'eva'],
  'p1-eva-approved': ['eva', 'eva'], 'p1-eva': ['main.safemode-after', 'lily'],
  'p1-lily-approved': ['lily', 'lily'], 'p1-lily': ['main.safemode-after', ''],
  'tr-project-id': ['main.takeoff', ''], 'tr-alone': ['main.takeoff', ''], 'tr-lever': ['main.takeoff', ''], 'tr-interrupt': ['main.interrupt', ''],
  // 2부: p2-start는 알렉스 입장 전까지 오르골을 잇는다(2026-11-14). 진행 이벤트는 ev.alex.enter·ev.ophelia.enter·ev.noah.enter가 직접 바꾼다.
  'p2-start': ['main.interrupt', ''], 'p2-alex-opened': ['alex-p2', ''], 'p2-alex': ['alex-p2', ''],
  'p2-ophelia-opened': ['ophelia-p2', ''], 'p2-ophelia': ['ophelia-p2', ''],
  'p2-noah-opened': ['noah-villain', ''], 'p2-noah': ['noah-villain', ''],
  'p2-eva-file': ['eva-p2', ''], 'p2-eva-button': ['eva-p2', ''], 'p2-eva-code': ['eva-p2', ''],
  'p2-return': ['eva-p2', ''], // 2026-11-14: 릴리 패드를 만질 때까지 에바 곡을 그대로 둔다(ev.main.enter·ev.lily.enter가 lily-p2로 바꾼다)
  // 엔딩 레버 대기: 초반부 곡을 다시 쓴다(bgm.opening — 새 파일 없음). 6단계 뒤 심장 소리가 이어받고, 레버를 움직이면 멈춘다(ev.lever.down.ending).
  'end-lever': ['main.lever-wait', ''],
  // 15-10부터 레버 대기 전까지는 릴리 고백 곡(ev.main.alone-wrong) — 그 사이로 건너뛰어도 같은 곡. p2-confession(ALONE 입력 전)은 무음.
  'end-love-v': ['lily-confession', ''], 'end-love-ready': ['lily-confession', ''],
};
// 체크포인트의 브금 자리로 맞춘다(slot을 주면 그 자리 — 분기에서 노아의 기록을 이어 갈 때). 건너뛰기는 표에 없는 체크포인트도 'off'로 맞춘다.
const MUSIC_AT = (key, slot = CK_MUSIC[key]?.[0] ?? 'off') => [E(`ctx.vars.bgmTurn = '${CK_MUSIC[key]?.[1] ?? ''}';`), MUSIC(slot)];
// 진행 이벤트용: 표(CK_MUSIC)에 있는 체크포인트만 브금을 바꾼다(2부·엔딩 진행은 건드리지 않는다).
const MUSIC_CK = (key) => (key in CK_MUSIC ? MUSIC_AT(key) : []);

// ───────────────────────────── 체크포인트 표 ─────────────────────────────
// 각 방 기기(네 태블릿·릴리의 컴퓨터)의 `home` 상태 payload: { room, stage, current, focus, quest, autoOpen? }  (stage 목록은 component-spec §11.1·site/src/game/content.ts와 일치해야 한다)
//   current = 안전 모드에서 지금 승인 코드를 입력해야 하는 사람(승인 순서상 다음 사람, 1부만), focus = 지금 조사 중인 방(힌트폰 지도 하이라이트와 같다; 2부 로그인·입장 대사의 기준).
//   1부 로그인(클라이언트): 잠금 stage(locked)이고 current가 그 방이면 암호 입력창, 아니면 "아직 순서가 되지 않았습니다. 메인 컴퓨터 또는 핸드폰에서 순서를 확인해주십시오." 노아 추가 잠금 중 알렉스·에바·릴리는 extra-locked.
//   그래서 current가 바뀌는 완료 이벤트의 GOTO에는 다음 차례 방 기기를 넣는다(에바 완료 → 릴리의 컴퓨터).
// 메인: { room:'main', stage, quest, panel:{approved, current, extra, pending}, current, focus, autoOpen:null }
//   stage safemode(안전 모드 링·사슬) · db-ready(사슬 해제·중앙 활성 — 누르면 메인 데이터베이스)
//   · p2(메인 데이터베이스가 열려 있고 안의 파일은 모두 "아직 아니야.") · p2-security-ready(릴리의 방 차례 — 보안 파일 ‘진짜진짜 기밀정보’만 4610을 받는다 → main:security-ok)
//   · p2-security(보안 파일 실행 중 — 고백·이름 치환. 입력 없음).
// 방 stage 'off' = 전원이 꺼진 암전 화면(idle/off). 'idle' = 로고 대기 화면. 'blackout' = 탈출 엔딩 암전.
// 'planet' = 엔딩 레버 대기·행성 엔딩의 알렉스·오펠리아·노아·릴리 화면(idle/planet — 3D 행성 로고만, 2026-11-16). 에바는 'end-design'(『행성·탈출』 프로젝트 설계도를 연 채).
// 완료 트리거(doneTrigger)가 있는 stage는 그 완료 이벤트가 나가는 체크포인트에서만 쓰고, 끝난 뒤의 체크포인트는 트리거 없는 'done' 계열 stage로 둔다
//   (alex done·p2-done, ophelia private-done·private-done-noah-open·hidden-done·p2-joint-done, noah extra-wait·p2-done, eva done, lily done·p2-done).
//   건너뛰기로 뒤 체크포인트를 적용했을 때 이미 끝난 방의 완료 트리거가 다시 나가 승인 수가 되돌아가는 일을 막는다.
//   같은 이유로 완료 이벤트의 GOTO에는 끝난 방 기기도 넣어 그 기기 stage를 done 계열로 바꾼다(auto-open stage가 아니라 열린 문서는 그대로 남는다).
const P = ['alex', 'ophelia', 'noah', 'eva', 'lily'];
const approvedUpTo = (k) => Object.fromEntries(P.map((x, i) => [x, i < k]));
const ck = (key, label, phase, s) => ({ key, label, phase, ...s });
// main: [stage, approvedCount, quest]  — stage 'name'|'verify'|'project-id'|'alone:*'|'lever:*'|'signal'|'blackout' 는 home이 아닌 화면
//   approvedCount는 "승인 코드가 메인으로 전송된" 사람 수다: 코드 정답 때가 아니라 그 방 파일을 모두 확인한 완료 체크포인트에서 올라간다.
//   panel: { current, extra, pending } — current/extra는 "지금 입력할 사람"을 승인 순서 대신 직접 지정(노아 추가 잠금 단계: current 노아, extra 오펠리아 → 링크·노아 메모),
//   pending은 코드는 맞았지만 기록 확인이 끝나지 않아 전송 전인 사람(현황판 "기록 확인 중").
//   quest는 링 하단 한 줄(힌트폰과 같은 문구)이며, 조사 차례(focus)인 방 기기에도 같이 내려간다(화면에는 띄우지 않는다 — 비아 안내 띠는 없앴다).
// phone: [mode, room, title, body] — 힌트폰 `phone.quest` 상태. mode idle|lily|vea|off, room = 지도 하이라이트(alex|ophelia|noah|eva|lily|''), step은 체크포인트 키를 그대로 쓴다.
//   1부 body는 릴리 안내 프로그램의 문구, 2부 body는 비아의 한 줄(대본의 안내 대사와 같은 말).
// 방 값: stage 문자열, 또는 [stage, autoOpenDoc, autoOpenSection?, autoOpenFolder?] (잠금 해제 직후 그 파일(기록집이면 그 구역)까지 자동으로 연다 — 1부 릴리 안내 프로그램용).
//   2부: 알렉스 통신 기록·오펠리아 보고서·노아 큐브·에바 설계와 ‘뇌파 장치’ 파일은 플레이어가 직접 연다(열면 `<room>:…-opened`). 풀린 뒤에는 그 문서(구역)를 그대로 열어 두고,
//   노아의 기록은 시퀀스의 VEA_OPEN(비아가 직접 연다)으로 연다. 에바의 ‘뇌파 장치’ 파일(문서 id transmit)은 코드 입력(p2-code)·착용 안내(p2-transmit) 단계에 열어 둔다.
//   에바 stage(2부): p2(입장·설계) → p2-device(‘뇌파 장치’ 파일을 열 수 있다) → p2-button(낭독 끝 — 버튼 활성) → p2-code(코드 입력) → p2-transmit(착용·전송) → p2-done.
//   릴리의 컴퓨터 stage(2부): p2-locked(오래된 기억·마지막 기록만 — 보안 파일은 메인에 있다) → p2-done. 릴리 폴더 id는 방 이름과 같은 'lily'다.
const CK = [
  // 시작: 메인 외의 컴퓨터(네 태블릿·릴리의 컴퓨터)는 전원이 꺼진 암전(off). 안전 모드 가동 때 켜지며 클라이언트가 부팅 연출을 넣는다. 메인도 입력이 있어야 켜진다(main:wake).
  ck('prologue-start', '프롤로그 시작(이름 입력)', 'prologue', { main: ['name'], alex: 'off', ophelia: 'off', noah: 'off', eva: 'off', lily: 'off', phone: ['idle', '', 'Lock Screen', 'You can enter a hint code.'] }),
  // 안전 모드: 다섯 컴퓨터가 동시에 부팅해 로그인 화면이 된다. 차례가 아닌 방은 잠긴 채(locked) "아직 순서가 되지 않았습니다. 메인 컴퓨터 또는 핸드폰에서 순서를 확인해주십시오."(current로 클라이언트가 판단).
  ck('p1-safemode', '1부 안전 모드 시작', 'part1', { main: ['home', 'safemode', 0, 'Current goal: Get Alex\'s approval — enter the approval code in Alex\'s room, then check the records'], alex: 'locked', ophelia: 'locked', noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'alex', 'Current goal: Get Alex\'s approval', 'Enter the approval code on the tablet in Alex\'s room.'] }),
  ck('p1-alex-approved', '1부 알렉스 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 0, 'Current goal: Check Alex\'s records — comm log and memo'], panel: { pending: 'alex' }, alex: 'open', ophelia: 'locked', noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'alex', 'Current goal: Check Alex\'s records', 'Check the comm log and memo in Alex\'s folder.'] }),
  ck('p1-alex', '1부 알렉스 완료', 'part1', { main: ['home', 'safemode', 1, 'Current goal: Get Ophelia\'s approval — enter the approval code in Ophelia\'s room, then check the records'], alex: 'done', ophelia: 'locked', noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'ophelia', 'Current goal: Get Ophelia\'s approval', 'Enter the approval code on the tablet in Ophelia\'s room.'] }),
  ck('p1-ophelia-approved', '1부 오펠리아 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 1, 'Current goal: Check Ophelia\'s records — use the rule in the research report to open the private record'], panel: { pending: 'ophelia' }, alex: 'done', ophelia: 'public', noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'ophelia', 'Current goal: Check Ophelia\'s records', 'Find the rule in the research report and unlock the private record.'] }),
  ck('p1-ophelia-private', '1부 오펠리아 비공개 기록 열림', 'part1', { main: ['home', 'safemode', 1, 'Current goal: Check Ophelia\'s records — private research record'], panel: { pending: 'ophelia' }, alex: 'done', ophelia: ['private', 'report'], noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'ophelia', 'Current goal: Check Ophelia\'s records', 'Check the private research record.'] }),
  ck('p1-ophelia', '1부 오펠리아 완료', 'part1', { main: ['home', 'safemode', 2, 'Current goal: Get Noah\'s approval — enter the approval code in Noah\'s room, then check the records'], alex: 'done', ophelia: 'private-done', noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'noah', 'Current goal: Get Noah\'s approval', 'Enter the approval code on the tablet in Noah\'s room.'] }),
  ck('p1-noah-approved', '1부 노아 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 2, 'Current goal: Check Noah\'s records'], panel: { pending: 'noah' }, alex: 'done', ophelia: 'private-done-noah-open', noah: 'open', eva: 'locked', lily: 'locked', phone: ['lily', 'noah', 'Current goal: Check Noah\'s records', 'Check Noah\'s folder.'] }),
  // 노아 추가 잠금: 에바 방은 불이 들어오지 않는다. 현황판은 승인 순서상 다음 사람 대신 노아(추가 잠금)와 오펠리아(같은 입력칸)를 가리킨다. 오펠리아 기록집은 플레이어가 열면 표지부터 보인다(autoOpen section은 클라이언트가 쓰지 않는다).
  //   에바 태블릿과 릴리의 컴퓨터는 로그인 화면으로 돌아가 추가 잠금 안내만 띄운다(extra-locked). 알렉스는 이미 열려 있어 그대로 둔다(done). 메인의 안전 모드 링은 노아 메모 오버레이에 덮여 조작할 수 없다(클라이언트가 panel.current·extra로 판단).
  ck('p1-noah', '1부 노아 완료(추가 잠금 대기)', 'part1', { main: ['home', 'safemode', 3, 'Extra lock detected — Noah has put an extra lock on the next step. Go back to Ophelia\'s records and find the same input field'], panel: { current: 'noah', extra: 'ophelia' }, alex: 'done', ophelia: ['hidden-available', 'report', 'noah-hidden'], noah: 'extra-wait', eva: 'extra-locked', lily: 'extra-locked', phone: ['lily', 'noah', 'Extra lock detected', 'Noah has put an extra lock on the next step.'] }),
  ck('p1-hidden-opened', '1부 노아 숨겨진 기록 열림', 'part1', { main: ['home', 'safemode', 3, 'Extra lock — check Noah\'s hidden record'], panel: { current: 'noah', extra: 'ophelia' }, alex: 'done', ophelia: ['hidden', 'report'], noah: 'extra-wait', eva: 'extra-locked', lily: 'extra-locked', phone: ['lily', 'noah', 'Extra lock detected', 'Check Noah\'s hidden record.'] }),
  ck('p1-noah-hidden', '1부 숨겨진 기록 확인·추가 잠금 해제', 'part1', { main: ['home', 'safemode', 3, 'Current goal: Get Eva\'s approval — enter the approval code in Eva\'s room, then check the records'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'locked', lily: 'locked', phone: ['lily', 'eva', 'Current goal: Get Eva\'s approval', 'The extra lock has been released. Enter the approval code on the tablet in Eva\'s room.'] }),
  // ── 분기: 오펠리아 보고서에 처음부터 '최적해'를 넣은 경우(노아 승인 전). 노아는 계산이 틀어진 것을 알아차리고 추가 잠금을 걸지 않는다(메모 내용이 다르고, 재생 뒤 에바 방이 켜진다).
  ck('p1e-public-hidden', '1부(분기) 최적해 먼저 — 숨겨진 기록만 열림', 'part1', { main: ['home', 'safemode', 1, 'Current goal: Check Ophelia\'s records — use the rule in the research report to open the private record'], panel: { pending: 'ophelia' }, alex: 'done', ophelia: ['public-hidden', 'report'], noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'ophelia', 'Current goal: Check Ophelia\'s records', 'Find the rule in the research report and unlock the private record.'] }),
  ck('p1e-private-hidden', '1부(분기) 비공개·숨겨진 기록 모두 열림', 'part1', { main: ['home', 'safemode', 1, 'Current goal: Check Ophelia\'s records'], panel: { pending: 'ophelia' }, alex: 'done', ophelia: ['private-hidden', 'report'], noah: 'locked', eva: 'locked', lily: 'locked', phone: ['lily', 'ophelia', 'Current goal: Check Ophelia\'s records', 'Check the private research record and the hidden record.'] }),
  ck('p1e-ophelia', '1부(분기) 오펠리아 완료', 'part1', { main: ['home', 'safemode', 2, 'Current goal: Get Noah\'s approval — enter the approval code in Noah\'s room, then check the records'], alex: 'done', ophelia: 'hidden-done', noah: 'locked-early', eva: 'locked', lily: 'locked', phone: ['lily', 'noah', 'Current goal: Get Noah\'s approval', 'Enter the approval code on the tablet in Noah\'s room.'] }),
  ck('p1e-noah-approved', '1부(분기) 노아 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 2, 'Current goal: Check Noah\'s records'], panel: { pending: 'noah' }, alex: 'done', ophelia: 'hidden-done', noah: 'open-early', eva: 'locked', lily: 'locked', phone: ['lily', 'noah', 'Current goal: Check Noah\'s records', 'Check Noah\'s folder.'] }),
  ck('p1e-noah', '1부(분기) 노아 메모 확인', 'part1', { main: ['home', 'safemode', 3, 'Current goal: Get Eva\'s approval — enter the approval code in Eva\'s room, then check the records'], alex: 'done', ophelia: 'hidden-done', noah: 'early-done', eva: 'locked', lily: 'locked', phone: ['lily', 'eva', 'Current goal: Get Eva\'s approval', 'Enter the approval code on the tablet in Eva\'s room.'] }),
  // ── 합류
  ck('p1-eva-approved', '1부 에바 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 3, 'Current goal: Check Eva\'s records — memo and the Project ESCAPE design'], panel: { pending: 'eva' }, alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'open', lily: 'locked', phone: ['lily', 'eva', 'Current goal: Check Eva\'s records', 'Check the memo and the Project ESCAPE design in Eva\'s folder.'] }),
  ck('p1-eva', '1부 에바 완료', 'part1', { main: ['home', 'safemode', 4, 'Current goal: Get Lily\'s approval — enter the ID badge approval code on Lily\'s computer'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'locked', phone: ['lily', 'lily', 'Current goal: Get Lily\'s approval', 'Lily\'s room — enter the approval code on Lily\'s computer.'] }),
  ck('p1-lily-approved', '1부 릴리 승인(기록 확인 중)', 'part1', { main: ['home', 'safemode', 4, 'Lily\'s computer — check every record in Lily\'s folder, then go back'], panel: { pending: 'lily' }, alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'open', phone: ['lily', 'lily', 'Releasing Safe Mode', 'Check every record in Lily\'s folder.'] }),
  ck('p1-lily', '1부 릴리 폴더 확인·메인 DB 열림', 'part1', { main: ['home', 'db-ready', 5, 'Main Database — run the PLANET·ESCAPE project'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'done', phone: ['lily', 'lily', 'Recovery guide complete', 'Safe Mode has been released. Check the Main Database.'] }),
  // 전환부: 『행성·탈출』을 실행해도 다른 컴퓨터는 1부 끝 바탕화면 그대로(기록을 계속 볼 수 있다, 2026-11-15 — 전에는 로고 대기 idle). 아래 값은 건너뛰기·리셋으로 들어올 때만 쓴다. 레버를 내려 비아가 나타날 때 모두 꺼진다(off).
  ck('tr-project-id', '전환부 실행자 신원 확인', 'transition', { main: ['project-id'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'done', phone: ['lily', 'lily', 'Recovery guide complete', 'Project ESCAPE — verifying the operator\'s identity.'] }),
  ck('tr-alone', '전환부 ALONE 입력', 'transition', { main: ['alone', 'alone', 'start'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'done', phone: ['lily', 'lily', 'Recovery guide complete', 'Operator check — Eva\'s favorite word.'] }),
  ck('tr-lever', '전환부 레버 안내', 'transition', { main: ['lever', true, 'transition'], alex: 'done', ophelia: 'hidden-done', noah: 'extra-cleared', eva: 'done', lily: 'done', phone: ['lily', 'lily', 'Recovery guide complete', 'ESCAPE is ready — pull the PLANET·ESCAPE lever down.'] }),
  ck('tr-interrupt', '전환부 레버 중단(비아 등장)', 'transition', { main: ['lever', false, 'disabled'], alex: 'off', ophelia: 'off', noah: 'off', eva: 'off', lily: 'off', phone: ['lily', '', '…', 'The escape procedure has been interrupted. The guide program is not responding.'] }),
  // 2부 시작: 꺼졌던 컴퓨터가 모두 재부팅해 로그인 화면이 된다(클라이언트 부팅 연출, 암호 없음). 조사 차례(focus)인 방만 로그인된다.
  //   힌트폰 본문은 대본의 "비아 (힌트폰)" 줄이다. 방에 들어간 뒤의 줄(10-13·11-06·12-12)은 입장 이벤트가 PHONE으로 바꿔 보낸다.
  ck('p2-start', '2부 시작', 'part2', { main: ['home', 'p2', 5, 'Second search of Alex\'s room — erased comm log, safe'], alex: 'p2-locked', ophelia: 'p2-joint-locked', noah: 'p2-locked', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'alex', 'Second search of Alex\'s room', 'Got the key? Then let\'s head to Alex\'s room!'] }),
  // 2부 잠금 해제 체크포인트: 알렉스 통신 기록·오펠리아 보고서는 그 문서를 열어 둔 채로, 노아는 폴더만 연다(파일은 시퀀스의 VEA_OPEN이 연다).
  ck('p2-alex-opened', '2부 알렉스 기록 복구', 'part2', { main: ['home', 'p2', 5, 'Second search of Alex\'s room — restored comm log'], alex: ['p2-open', 'comm'], ophelia: 'p2-joint-locked', noah: 'p2-locked', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'alex', 'Second search of Alex\'s room', 'Right now you need to crack the safe code in Alex\'s room!'] }),
  ck('p2-alex', '2부 알렉스 완료', 'part2', { main: ['home', 'p2', 5, 'Second search of Ophelia\'s room — joint research record'], alex: 'p2-done', ophelia: 'p2-joint-locked', noah: 'p2-locked', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'ophelia', 'Second search of Ophelia\'s room', 'Let\'s go to Ophelia\'s room and take another look at the Xeon report!'] }),
  ck('p2-ophelia-opened', '2부 공동 연구 구역 열림', 'part2', { main: ['home', 'p2', 5, 'Second search of Ophelia\'s room — check the joint research record'], alex: 'p2-done', ophelia: ['p2-joint', 'report', 'joint'], noah: 'p2-locked', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'ophelia', 'Second search of Ophelia\'s room', 'Right now you need to find the password for the joint research record in Ophelia\'s room!'] }),
  ck('p2-ophelia', '2부 오펠리아 완료', 'part2', { main: ['home', 'p2', 5, 'Second search of Noah\'s room — the moved result file'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-locked', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'noah', 'Second search of Noah\'s room', 'Maybe Noah took it? Let\'s go to Noah\'s room!'] }),
  ck('p2-noah-opened', '2부 노아 기록 열림', 'part2', { main: ['home', 'p2', 5, 'Second search of Noah\'s room — hidden record'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-open', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'noah', 'Second search of Noah\'s room', 'Right now you need to find the hidden record in Noah\'s room!'] }),
  ck('p2-noah', '2부 노아 완료', 'part2', { main: ['home', 'p2', 5, 'Second search of Eva\'s room — the device Noah tampered with'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2', lily: 'p2-locked', phone: ['vea', 'eva', 'Second search of Eva\'s room', 'Let\'s go to your room.'] }),
  // 에바 2부(비공개 폴더 없음): 설계를 다시 열면 ‘뇌파 장치’ 파일이 열리고(p2-device), 비아가 파일을 다 읽으면 버튼이 켜지고(p2-button), 버튼을 누르면 코드 입력(p2-code),
  //   머리띠 코드가 맞으면 착용 안내·전송(p2-transmit). ‘뇌파 장치’ 파일(문서 id transmit)은 보고서 형식: 왼쪽 장 = 복구 실험 결과(er-n) + 비공개 메모(pm-n), 오른쪽 장 = 버튼.
  ck('p2-eva-file', '2부 에바 ‘뇌파 장치’ 파일 열림', 'part2', { main: ['home', 'p2', 5, 'Second search of Eva\'s room — the "Brainwave Device" file'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-device', lily: 'p2-locked', phone: ['vea', 'eva', 'Second search of Eva\'s room', 'Let\'s start with that "Brainwave Device" file that was locked earlier.'] }),
  ck('p2-eva-button', '2부 에바 ‘뇌파 장치’ 버튼 활성', 'part2', { main: ['home', 'p2', 5, 'Second search of Eva\'s room — the "Brainwave Device" button'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-button', lily: 'p2-locked', phone: ['vea', 'eva', 'Second search of Eva\'s room', 'But you got hit with Xeon and lost your memory too. Couldn\'t you get yours back as well?'] }),
  ck('p2-eva-code', '2부 에바 머리띠 코드 입력', 'part2', { main: ['home', 'p2', 5, 'Second search of Eva\'s room — the box in the safe, headband code'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: ['p2-code', 'transmit'], lily: 'p2-locked', phone: ['vea', 'eva', 'Second search of Eva\'s room', 'Right now you need to open the box in your room\'s safe! Enter the code written on the headband into your tablet!'] }),
  ck('p2-eva-transmit', '2부 머리띠 코드 확인·뇌파 전송 대기', 'part2', { main: ['home', 'p2', 5, 'Eva\'s room — auto transfer once the headband is on'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: ['p2-transmit', 'transmit'], lily: 'p2-locked', phone: ['vea', 'eva', 'Brainwave transfer', 'Put the headband on. The transfer will start soon.'] }),
  // 릴리의 방 차례: 메인 데이터베이스의 보안 파일만 잠금이 풀린다(p2-security-ready — 4610 입력 직전). 건너뛰기 skip.p2-security가 이 상태를 적용한다.
  ck('p2-return', '2부 뇌파 전송 완료·오펠리아 복귀(보안 파일 입력 직전)', 'part2', { main: ['home', 'p2-security-ready', 5, 'Lily\'s room — the security file in the Main Database'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-locked', phone: ['vea', 'lily', 'Second search of Lily\'s room', 'Right now you need to open the security file in Lily\'s room!'] }),
  // 보안 파일 해제 → 메인에서 고백·이름 치환(메인 stage p2-security). 릴리의 컴퓨터는 끝난 상태(p2-done).
  ck('p2-security', '2부 보안 파일 열림(릴리 고백)', 'part2', { main: ['home', 'p2-security', 5, 'Second search of Lily\'s room — security file'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-done', phone: ['vea', 'lily', 'Second search of Lily\'s room', 'The security file has been unlocked.'] }),
  ck('p2-confession', '클라이맥스 시작(LOVE 장면)', 'ending', { main: ['alone', 'love', 'start'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-done', phone: ['vea', 'lily', 'Final console', 'Identity check — Eva\'s favorite word.'] }),
  ck('end-love-v', '클라이맥스 V 등장(LOVE 완성 대기)', 'ending', { main: ['alone', 'love', 'v-available'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-done', phone: ['vea', 'lily', 'Final console', 'Make it again. Not an answer that ends with "alone" this time, but one that lets you keep going, even knowing it.'] }),
  ck('end-love-ready', '클라이맥스 LOVE 완성(엔터 입력 대기)', 'ending', { main: ['alone', 'love', 'love-ready'], alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-done', phone: ['vea', 'lily', 'Final console', 'Yes, that\'s it. My name looks good there.'] }),
  ck('end-lever', '엔딩 레버 활성(최종 선택 대기)', 'ending', { main: ['lever', true, 'final'], alex: 'planet', ophelia: 'planet', noah: 'planet', eva: ['end-design', 'design'], lily: 'planet', phone: ['vea', 'lily', 'Final choice', 'I\'m nervous. I\'ve never done anything like this.'] }),
  ck('end-planet', '행성 엔딩(구조 신호)', 'ending', { main: ['signal'], alex: 'planet', ophelia: 'planet', noah: 'planet', eva: ['end-design', 'design'], lily: 'planet', phone: ['vea', '', 'Broadcasting open distress signal', 'Sending coordinates · Sending vital signs · This is Alpha…'] }),
  ck('end-escape', '탈출 엔딩(암전)', 'ending', { main: ['blackout'], alex: 'blackout', ophelia: 'blackout', noah: 'blackout', eva: 'blackout', lily: 'blackout', phone: ['off', '', '', 'Power off'] }),
];
const CKI = Object.fromEntries(CK.map((c, i) => [c.key, i]));
for (const [k, [slot]] of Object.entries(CK_MUSIC)) if (!(k in CKI) || !(slot in MUSIC_SLOTS)) throw new Error(`Bad CK_MUSIC entry: ${k}`);
// 안전 모드에서 지금 승인 코드를 입력해야 하는 사람: 승인 순서상 다음 사람(1부 home에서만, 다 승인되면 ''). 체크포인트의 panel.current가 있으면 그것.
const currentOf = (c) => (c.panel?.current ?? (c.main[0] === 'home' && c.phase === 'part1' ? (P[c.main[2]] ?? '') : ''));
const extraOf = (c) => c.panel?.extra ?? '';
const pendingOf = (c) => c.panel?.pending ?? '';
const questOf = (c) => (c.main[0] === 'home' ? c.main[3] ?? '' : '');
const focusOf = (c) => c.phone[1] ?? '';
// 메인의 focus: 2부 릴리의 방 차례(focus 'lily')에는 'main' — 보안 파일·고백이 메인에 있다. 클라이언트는 home.focus === 자기 방일 때만
// 2부 입력(암호·input-closed·main:enter)을 받으므로, 메인만 'main'을 받고 릴리의 컴퓨터는 'lily'를 받는다(로그인·lily:enter).
const mainFocusOf = (c) => (c.phase === 'part2' && focusOf(c) === 'lily' ? 'main' : focusOf(c));
// 메인 화면 명령. 레버 화면이면 먼저 vars.leverView(그 stage)·leverArmed를 적고 `attached`·`pos`를 vars.leverAttached·leverPos에서 채운다(레버 이벤트가 같은 값으로 state를 다시 보낸다 — ev.lever.sync).
// 그 밖의 화면은 leverView를 비운다. 그래서 명령 여러 개(배열)를 돌려준다.
const mainCmd = (c) => {
  const [kind, ...a] = c.main;
  if (kind === 'lever') {
    return [
      E(`ctx.vars.leverView = '${a[1]}'; ctx.vars.leverArmed = ${Boolean(a[0])}; ctx.vars.leverAttached = ctx.vars.leverAttached === true; ctx.vars.leverPos = ctx.vars.leverPos || 'mid'; ctx.vars.veaChoice = '';`),
      SS('main', 'main.lever', { armed: a[0], stage: a[1], attached: '{{vars.leverAttached}}', pos: '{{vars.leverPos}}', choice: '' }),
    ];
  }
  const screen = () => {
    switch (kind) {
      case 'name': return SS('main', 'main.name', {});
      case 'verify': return SS('main', 'main.verify', { person: a[0] ?? 'lily' });
      case 'project-id': return SS('main', 'main.project-id', {});
      case 'alone': return SS('main', 'main.alone', { mode: a[0], stage: a[1] });
      case 'signal': return SS('main', 'main.signal', {});
      case 'blackout': return IDLE('main', 'blackout');
      case 'home': {
        const [stage, approvedCount, quest] = a;
        const current = currentOf(c);
        return SS('main', 'home', {
          room: 'main', stage, quest, current, focus: mainFocusOf(c),
          panel: { approved: approvedUpTo(approvedCount), current, extra: extraOf(c), pending: pendingOf(c) },
          autoOpen: null, // 메인 데이터베이스는 링 중앙을 눌러 들어간다(db-ready) — 자동으로 열지 않는다
        });
      }
      default: throw new Error(`mainCmd: 알 수 없는 메인 화면 ${kind}`);
    }
  };
  return [E("ctx.vars.leverView = ''; ctx.vars.veaChoice = '';"), screen()];
};
// 잠금 해제 직후의 stage에서는 폴더를 자동으로 연다(1부 open = 승인 직후 그 방 폴더, 릴리의 컴퓨터는 릴리 폴더). 방 값이 [stage, doc, section?, folder?]이면 그 파일(기록집 구역)까지 연다.
// 음성 문서(노아 메모 등)는 지정하지 않는다 — 플레이어가 직접 열 때 재생한다(클라이언트도 재생 트리거가 있는 문서는 자동으로 열지 않는다, 2026-11-10 플레이테스트).
// nonce는 체크포인트 번호라 건너뛰기에서도 다시 열린다.
// quest: 이 방이 조사 차례(focus)면 메인의 "다음 할 일"을 같이 준다(화면에는 띄우지 않는다 — 비아 안내 띠는 없앴다).
const AUTO_OPEN_STAGES = new Set(['open', 'open-early', 'public', 'public-hidden', 'private', 'private-hidden', 'hidden-available', 'hidden', 'p2-open', 'p2-joint', 'p2-code', 'p2-transmit']); // end-design(엔딩의 에바)은 설계도를 열어 두지 않는다(2026-11-16) — 바탕화면 아이콘의 「탈출」이 지직인다
const roomCmd = (room, c, i) => {
  const v = c[room];
  const [stage, doc, section, folder] = Array.isArray(v) ? v : [v, null, null, null];
  if (stage === 'off') return IDLE(room, 'off');
  if (stage === 'idle') return IDLE(room, 'logo');
  if (stage === 'blackout') return IDLE(room, 'blackout');
  if (stage === 'planet') return IDLE(room, 'planet', c.main?.[0] === 'lever' ? { pulse: true } : {}); // 레버 최종 선택 대기 동안만 지구 로고 점멸
  return SS(room, 'home', {
    room, stage, current: currentOf(c), focus: focusOf(c), quest: focusOf(c) === room ? questOf(c) : '',
    autoOpen: AUTO_OPEN_STAGES.has(stage) ? { folder: folder ?? room, doc: doc ?? null, section: section ?? null, nonce: i } : null,
    ...(room === 'alex' ? { extraLock: extraOf(c) !== '' } : {}), // 노아 추가 잠금 중에는 알렉스 바탕화면 전체가 초록 사슬에 묶인다(로그인 화면으로는 돌아가지 않는다)
    ...(room === 'noah' ? { memoBranch: '{{vars.memoBranch}}' } : {}), // 새로고침·건너뛰기 뒤에도 2부에서 다시 여는 메모(A/B)가 1부 분기를 따른다
  });
};
// 힌트폰: 체크포인트마다 안내 상태 전체를 내려 준다(상태 하나에 화면에 필요한 값을 모두 담는다).
// 2부 "비아 (힌트폰)" 줄(대본 번호 → 글). 이 줄은 힌트폰 지도 창을 눌렀을 때만 힌트폰에서 재생한다(ev.phone.quest-tap). 본문이 이 글과 같으면 phone.quest.line에 번호를 싣는다.
const PHONE_SAY = {
  '9-10': ['Got the key? Then let\'s head to Alex\'s room!'],
  '10-13': ['Right now you need to crack the safe code in Alex\'s room!'],
  '10-52': ['Let\'s go to Ophelia\'s room and take another look at the Xeon report!'],
  '11-06': ['Right now you need to find the password for the joint research record in Ophelia\'s room!'],
  '12-12': ['Right now you need to find the hidden record in Noah\'s room!'],
  '13-13': ['Right now you need to open the box in your room\'s safe!', 'Enter the code written on the headband into your tablet!'], // 13-13 + 13-14
  '14-09': ['Right now you need to open the security file in Lily\'s room!'],
};
const phoneLine = (body) => Object.keys(PHONE_SAY).find((no) => PHONE_SAY[no].join(' ') === body) ?? '';
// 노아 추가 잠금 중(panel.extra)에는 힌트폰 지도 창이 잠긴다(phone.quest.locked) — 다음 방(오펠리아)을 알리지 않고 노아의 방에 멈춰 있으며, 눌러도 지도·음성이 없다(phoneTurn도 비운다).
const phoneLocked = (c) => !!c.panel?.extra;
// 힌트폰 상태와 함께 vars.phoneTurn(= 그 체크포인트의 승인 차례 currentOf, 없으면 '')을 적는다 — 1부 지도 창 누름(line 'turn')이 이 사람의 차례 안내를 재생한다.
// 2부 재촉(2026-11-14): 힌트폰 본문이 지도 창 누름 줄(PHONE_SAY)인 체크포인트에서 NAG_MS 동안 진행이 없으면 힌트폰이 그 줄을 저절로 말하고,
// 진행(다른 체크포인트·본문)이 올 때까지 NAG_MS마다 계속 반복한다(ev.phone.nag). 줄이 없는 체크포인트·잠긴 지도는 재촉을 멈춘다.
const NAG_MS = 20000;
// 그 줄이 가리키는 방(힌트폰 room)의 2부 입장 기록(vars.once 키). 그 방의 메인 화면에 이미 들어갔으면 재촉하지 않는다(2026-11-15: 노아 방 안에서 12-12가 20초마다 되풀이됐다).
// 입장 키는 ev.<방>.enter의 ONCE와 같다(릴리는 메인·릴리의 컴퓨터가 함께 쓰는 lily2Enter). 다른 방에 들어가는 것은 이 줄의 재촉을 멈추지 않는다.
const NAG_ENTER = (room) => (room === 'lily' ? 'lily2Enter' : room ? `${room}:enter` : '');
const NAG = (c, body) => {
  const no = phoneLine(body);
  return no && !phoneLocked(c)
    ? E(`ctx.vars.nagStep = '${c.key}'; ctx.vars.nagLine = '${no}'; ctx.vars.nagEnter = '${NAG_ENTER(c.phone[1])}'; ctx.vars.nagAt = Date.now() + ${NAG_MS}; ctx.trigger('phone:nag');`)
    : E("ctx.vars.nagStep = ''; ctx.vars.nagLine = ''; ctx.vars.nagEnter = '';");
};
const phoneCmd = (c) => [E(`ctx.vars.phoneTurn = '${phoneLocked(c) ? '' : currentOf(c)}';`), phoneSS(c, c.phone[3]), NAG(c, c.phone[3])];
// 같은 체크포인트에서 힌트폰 본문만 바꾼다(2부 방에 들어간 뒤의 "비아 (힌트폰)" 줄).
// 힌트폰 진행도(%) — 이론값: 그 체크포인트에서 이미 푼 문제 수 / 전체 17문제(힌트 00~16, 보너스 제외). 승인 코드·암호가 풀린 체크포인트에서 오르고 기록 읽기만으로는 그대로다(2026-11-16).
// 표에 없는 키는 빌드 오류(체크포인트를 늘리면 여기에도 넣는다). phoneSS가 c.key로 찾으므로 같은 체크포인트의 PHONE(...)도 같은 값이다.
const PHONE_PROGRESS = {
  'prologue-start': 0,
  'p1-safemode': 12, 'p1-alex-approved': 18, 'p1-alex': 18, 'p1-ophelia-approved': 18, 'p1-ophelia-private': 24, 'p1-ophelia': 24, 'p1-noah-approved': 29, 'p1-noah': 29, 'p1-hidden-opened': 35, 'p1-noah-hidden': 35, 'p1-eva-approved': 41, 'p1-eva': 41, 'p1-lily-approved': 47, 'p1-lily': 47,
  'p1e-public-hidden': 24, 'p1e-private-hidden': 29, 'p1e-ophelia': 29, 'p1e-noah-approved': 35, 'p1e-noah': 35,
  'tr-project-id': 47, 'tr-alone': 53, 'tr-lever': 59, 'tr-interrupt': 59,
  'p2-start': 59, 'p2-alex-opened': 65, 'p2-alex': 65, 'p2-ophelia-opened': 71, 'p2-ophelia': 71, 'p2-noah-opened': 76, 'p2-noah': 76, 'p2-eva-file': 76, 'p2-eva-button': 76, 'p2-eva-code': 76, 'p2-eva-transmit': 82, 'p2-return': 82, 'p2-security': 88,
  'p2-confession': 88, 'end-love-v': 88, 'end-love-ready': 94, 'end-lever': 94, 'end-planet': 100, 'end-escape': 100,
};
const phoneProgress = (c) => { const v = PHONE_PROGRESS[c.key]; if (v === undefined) throw new Error(`PHONE_PROGRESS에 체크포인트 ${c.key}가 없다`); return v; };
const phoneSS = (c, body) => { const [mode, room, title] = c.phone; return SS('hintphone', 'phone.quest', { mode, step: c.key, room, title, body, line: phoneLine(body), locked: phoneLocked(c), progress: phoneProgress(c) }); };
const PHONE = (key, body) => [TIME_GUARD(), phoneSS(ckOf(key), body), NAG(ckOf(key), body)];
const ckOf = (key) => { const c = CK[CKI[key]]; if (!c) throw new Error(`정의되지 않은 체크포인트 ${key}`); return c; };
// 체크포인트의 기기 상태를 모두 적용(건너뛰기용). 진행 이벤트는 바뀐 기기 + 힌트폰만 적용한다(힌트폰은 같은 값이면 클라이언트가 무시).
// 분기(p1e-*) 체크포인트에 들어서면 노아 메모 분기를 기억한다(home.memoBranch). 세션 시작과 1부 이전으로의 건너뛰기가 normal로 되돌린다.
const BRANCH = (key) => (key.startsWith('p1e-') ? [E("ctx.vars.memoBranch = 'early';")] : []);
// devices: 'main' | 'lily' | 'alex' | 'ophelia' | 'noah' | 'eva' (메인 외는 모두 같은 home 규칙, roomCmd)
// 2부 체크포인트는 차례가 아직 오지 않은 방(조사 순서상 focus 뒤 방)의 기기도 함께 다시 적는다 — 그 방의 focus가 옛 값으로 남거나(테스트·재진입으로 앞 체크포인트가 다시 나갈 때) 열려 있는 채로 남지 않게.
// 다시 적는 상태는 잠금 stage(p2·p2-locked·p2-joint-locked)뿐이라 자동 열기가 없고 읽고 있던 문서도 없다.
const P2_ORDER = ['alex', 'ophelia', 'noah', 'eva', 'lily'];
const GOTO = (key, devices) => {
  const c = ckOf(key); const i = CKI[key]; const at = c.phase === 'part2' ? P2_ORDER.indexOf(focusOf(c)) : -1;
  const later = at < 0 ? [] : P2_ORDER.slice(at + 1).filter((r) => !devices.includes(r));
  return [TIME_GUARD(), ...BRANCH(key), ...[...devices, ...later].flatMap((d) => (d === 'main' ? mainCmd(c) : [roomCmd(d, c, i)])), ...phoneCmd(c)];
};
const APPLY = (key) => GOTO(key, ROOMS);
/** 행성 엔딩 크레딧부터의 다섯 방(2026-11-16): 행성 엔딩 체크포인트에 방만 2부를 마친 바탕화면으로(자동 열기 없음, 차례·안내 없음). */
const END_CREDITS_ROOMS = { ...ckOf('end-planet'), alex: 'p2-done', ophelia: 'p2-joint-done', noah: 'p2-done', eva: 'p2-done', lily: 'p2-done' };

// ───────────────────────────── 애셋 정의 ─────────────────────────────
const assets = [];
const def = (kind, key, name, data, extra = {}) => assets.push({ kind, key, name, data, ...extra });

for (const r of ROOMS) {
  const label = { main: '릴리 방 메인 컴퓨터', lily: '릴리의 방', alex: '알렉스 방', ophelia: '오펠리아 방', noah: '노아 방', eva: '에바 방' }[r];
  def('device', r, label, { displayName: label, isHintDevice: false, hintCodeCss: '', startWebsite: { websiteId: 'showcase', query: [{ key: 'room', value: r }] } }, { code: r.toUpperCase() });
}
// 실물 레버(lever/reader.mjs가 @roomkit/client로 직접 붙는다). 웹사이트·플레이어가 없고 lever:* 트리거만 보낸다 — ui.reset·debug.set 대상(ROOMS)이 아니다.
def('device', 'lever', '최종 제어 레버', { displayName: '최종 제어 레버', isHintDevice: false, hintCodeCss: '', startWebsite: null }, { code: 'lever' });
// 운영자 채팅 창: 운영 PC 브라우저의 사이트 ?op=1(Player 없이 @roomkit/client로 코드 OPER) 또는 Player 창(?op=player, Helper). 힌트폰 채팅을 주고받기만 한다.
def('device', 'operator', '운영자 채팅', { displayName: '운영자 채팅', isHintDevice: false, hintCodeCss: '', startWebsite: { websiteId: 'showcase', query: [{ key: 'op', value: 'player' }] } }, { code: 'OPER' });
def('device', 'hintphone', '힌트폰 (릴리의 핸드폰)', { displayName: '힌트폰', isHintDevice: true, hintCodeCss: '', startWebsite: { websiteId: 'phone', query: [] } }, { code: 'PHONE' });

// 자막 스타일(Player가 그린다). 화자 span은 dialogue()의 L()이 만든다. 색은 site/src/design/tokens.css의 인물색과 같다.
const SUBTITLE_CSS = `
.sp-alex{color:#f3908e}
.sp-ophelia{color:#ffe98a}
.sp-noah{color:#9bd89e}
.sp-eva{color:#8ec4f5}
.sp-lily{color:#d9a6ea}
.sp-vea{color:#ffc27a}
.sp-sys{color:#c9ccc8}
.sp-gov{color:#8d9295}
.sp-memo{color:#8ec4f5;font-style:italic}
.sp-echo{opacity:.8;font-style:italic}
.sp-empty{display:none}
`.trim();
// 자막 끔(2026-11-11): 모든 기기에서 Player 자막을 숨긴다. Player는 자막을 .rk-subtitle 상자(반투명 검정 배경)에 넣으므로
// 글만 숨기면 빈 상자가 남는다 — 상자째 숨기고, 혹시 상자 이름이 달라도 화자 span(.sp)은 보이지 않게 한다.
// 다시 켜려면 SUBTITLES_ON을 true로 바꾸고 author.mjs를 적용한다(대사 정의의 자막 HTML은 그대로라 음원 대조에 영향 없음).
// 단 2026-11-18부터 모든 방 사이트가 자막 자리를 맡으므로(site/src/App.tsx renders.subtitle — 한 파일로 이은 줄의 시각을 받으려고) Player 자막 상자가 뜨지 않는다 — 켜려면 방 화면에 자막을 그려야 한다.
const SUBTITLES_ON = false;
const HIDDEN_SUBTITLE_CSS = '.rk-subtitle{display:none!important}\n.sp{display:none!important}';
// 엔딩 자막(2026-11-14): 메인 화면에서 엔딩 대사(.sp-end)만 "이름: 대사"로 보인다. 그 밖의 대사는 자막을 계속 숨긴다.
// 자막 상자는 배치를 건드리지 않게 투명도로만 켜고 끈다(:has — .sp-end 줄이 들어 있을 때만 보임).
const SUBTITLE_CSS_ENDING = `${HIDDEN_SUBTITLE_CSS.split('\n')[0].replace('display:none', 'opacity:0').replace('!important', '!important;pointer-events:none')}
.rk-subtitle:has(.sp-end){opacity:1!important}
.sp:not(.sp-end){display:none!important}
.sp-end::before{content:attr(data-name) ": ";font-weight:700}
${SUBTITLE_CSS}`;

// 대사가 나오는 동안 배경음 크기(원래의 %). 모든 방 플레이어가 이 값 하나를 쓴다 — 클수록 덜 줄어든다(2026-11-13: 40 → 70, 2026-11-14: 대사 중 더 줄여 달라는 의견으로 70 → 40).
const DIALOGUE_BGM_PERCENT = 30; // 2026-11-14: 40 → 25, 2026-11-15: 25 → 40(대사 중 배경음이 너무 작다는 의견), 2026-11-15 저녁: 40 → 30(대사를 조금 더 크게 들리게)
// 배경음 기본 크기(원래의 %): 세션 초기화·시간 종료 복구 때 모든 방 플레이어에 건다(2026-11-15: 100 → 85, 노래를 조금 줄여 달라는 의견).
const BGM_BASE_PERCENT = 85;
// 엔딩 곡: 대사 중에는 원래의 20%, 대사가 없을 때는 원곡 그대로. 대사 중 배경음 비율(40%)이 곱해지므로 대사 동안만 기본 볼륨을 50%로 두었다가(40% × 50% = 20%) 대사가 끝나면 100%로 되돌린다.
// 2026-11-15: 노래 전체를 더 작게(대사 없을 때 100 → 70, 대사 중 50 → 35 — 대사 중 실제 크기 40% × 35% = 14%).
const ENDING_SONG_FULL_PERCENT = 70;
const ENDING_SONG_TALK_BASE_PERCENT = 35;
// 2026-11-14: 소리(대사·효과음·BGM)는 힌트폰을 빼고 모두 중앙(메인) 컴퓨터 스피커로 낸다 — iPadOS 18 태블릿에서 Player 재생이 멈추는 문제를 피한다. 자막·화면은 각 방 그대로.
for (const r of ROOMS) def('player', `${r}-player`, `${r} 플레이어`, { speakerDeviceId: 'main', screenDeviceId: r, subtitleCss: SUBTITLES_ON ? SUBTITLE_CSS : SUBTITLE_CSS_ENDING, dialogueDuckPercent: DIALOGUE_BGM_PERCENT, sfxDuckPercent: null });
// 힌트폰 플레이어: 비아 (힌트폰) 줄만 재생한다(ev.phone.say.*). 자막은 힌트폰 웹사이트가 받아(renders.subtitle) 비아 파형만 켠다.
def('player', 'hintphone-player', '힌트폰 플레이어', { speakerDeviceId: 'hintphone', screenDeviceId: 'hintphone', subtitleCss: HIDDEN_SUBTITLE_CSS, dialogueDuckPercent: DIALOGUE_BGM_PERCENT, sfxDuckPercent: null });

['prologue', 'part1', 'transition', 'part2', 'ending'].forEach((k, i) =>
  def('phase', k, { prologue: '프롤로그', part1: '1부 범인 찾기', transition: '전환부', part2: '2부 진실 복구', ending: '클라이맥스·엔딩' }[k], { order: i + 1, deviceStates: [], deviceWebsites: [], playerBgms: [] }),
);

const F = (key, label, type, required = true) => ({ key, label, type, required });
def('state', 'idle', 'idle', { displayName: '대기 중 화면', fields: [F('variant', '변형 logo|off|blackout|planet', 'string')] });
def('state', 'home', 'home', { displayName: '홈화면', fields: [F('room', '방', 'string'), F('stage', '진행 단계', 'string'), F('current', '지금 승인 코드를 입력해야 하는 사람(1부)', 'string', false), F('focus', '지금 조사 중인 방', 'string', false), F('quest', '다음 할 일(메인)', 'string', false), F('panel', '안전 모드 현황판(메인)', 'json', false), F('autoOpen', '자동으로 열 폴더·파일', 'json', false), F('extraLock', '노아 추가 잠금 중(알렉스 기기만) — 바탕화면 전체에 사슬', 'boolean', false), F('memoBranch', '노아 메모 분기 normal|early(노아 기기만, 세션 시작 전 값이 없으면 null)', 'json', false)] });
def('state', 'main.name', 'main.name', { displayName: '(릴리) 이름 입력', fields: [] });
def('state', 'main.verify', 'main.verify', { displayName: '(릴리) 본인 확인', fields: [F('person', '본인 확인 대상 lily|alex|ophelia|noah|eva', 'string')] });
def('state', 'main.project-id', 'main.project-id', { displayName: '(릴리) 『탈출』 프로젝트 실행자 신원 확인', fields: [] });
def('state', 'main.alone', 'main.alone', { displayName: '(릴리) ALONE 입력', fields: [F('mode', 'alone|love', 'string'), F('stage', 'start|v-available', 'string')] });
// attached·pos는 vars.leverAttached·leverPos를 보간해 채운다(mainCmd·ev.lever.sync). 재접속하면 state가 다시 전달되므로 연결 표시도 그대로 돌아온다.
def('state', 'main.lever', 'main.lever', { displayName: '(릴리) 레버 안내', fields: [F('armed', '레버 활성', 'boolean'), F('stage', 'transition|disabled|final', 'string'), F('attached', '레버가 거치대에 연결됨', 'boolean'), F('pos', '레버 위치 up|mid|down', 'string', false), F('choice', '비아 소개 중 선택지 — vars.veaChoice: 빈 값 | restart(9-03 뒤 그래·다시 켜줘) | explore(9-05 뒤 예·아니요)', 'string', false)] });
def('state', 'main.signal', 'main.signal', { displayName: '(릴리) 행성 엔딩 구조 신호 송출', fields: [] });
// 행성 엔딩의 크레딧·끝 카드 뒤 기념 사진 화면(2026-11-17): 로고·『행성·탈출』·클리어 시간·힌트 사용 횟수. 값은 vars.clearMs·hintCount를 보간한다(ev.lever.up.ending).
def('state', 'main.result', 'main.result', { displayName: '(릴리) 행성 엔딩 기록 화면(기념 사진)', fields: [F('clearMs', '클리어하는 데 걸린 시간(ms) — 방탈출 시작부터 레버를 올릴 때까지', 'number'), F('hints', '힌트 사용 횟수(힌트를 펼친 문제 수)', 'number')] });
def('state', 'phone.quest', 'phone.quest', { displayName: '(힌트폰) 안내 화면', fields: [F('mode', '모드 idle|lily|vea|off', 'string'), F('step', '체크포인트 키', 'string'), F('room', '지도 하이라이트(alex|ophelia|noah|eva|lily|빈 문자열)', 'string', false), F('title', '현재 목표 제목', 'string'), F('body', '안내 본문', 'string'), F('line', '지도 창을 누르면 재생할 비아 (힌트폰) 줄 번호(없으면 빈 문자열)', 'string', false), F('locked', '노아 추가 잠금 중 — 지도 창 잠김(글자 뭉개짐, 눌러도 지도·음성 없음)', 'boolean', false), F('progress', '서버 진행도 0~100', 'number', false)] });

def('message', 'sys.message', 'sys.message', { displayName: '시스템 메시지', fields: [F('variant', 'info|error', 'string'), F('title', '제목', 'string'), F('text', '본문', 'string'), F('ack', '확인 시 보낼 트리거', 'string', false), F('room', '다음에 갈 방(지도 강조)', 'string', false)] });
def('message', 'fx', 'fx', { displayName: '연출 지시', fields: [F('name', '연출 이름', 'string'), F('params', '추가 값', 'json', false)] });
def('message', 'ui.lock', 'ui.lock', { displayName: '조작 잠금(대사 재생 중)', fields: [F('locked', '잠금', 'boolean'), F('ms', '최대 길이(ms) — 해제가 안 오면 이 시간 뒤 기기가 스스로 푼다', 'number', false), F('watch', '다른 방의 연출을 보는 중 — 연출 중인 방(이 값이 있으면 이 기기는 반투명 막만 덮고 자기 잠금은 건드리지 않는다)', 'string', false)] });
def('message', 'ui.reset', 'ui.reset', { displayName: '로컬 UI 초기화(건너뛰기 직전)', fields: [] });
def('message', 'ui.read', 'ui.read', { displayName: '읽음 표시(운영 — 방 안 파일 순서 맞추기)', fields: [F('id', '문서 id(content.ts required)', 'string')] });
def('message', 'op.chat', 'op.chat', { displayName: '운영자 채팅 기록', fields: [F('log', '대화 기록(JSON: [{from, text, at}])', 'string')] });
def('message', 'phone.chat', 'phone.chat', { displayName: '운영자 답장', fields: [F('text', '답장 내용', 'string')] });
def('message', 'phone.hints', 'phone.hints', { displayName: '힌트폰 힌트 데이터(연결 때 한 번에)', fields: [F('data', '힌트·스토리카드·코드(JSON: {hints, codes})', 'string')] });
def('message', 'phone.pace', 'phone.pace', { displayName: '진행 속도 경고 기준', fields: [F('kind', "'p1' 1부 동안 계속 · 'room' 받은 순간 한 번 · '' 끔", 'string'), F('needMs', '남은 시간이 이 값 이하면 늦음(ms)', 'number')] });
def('message', 'phone.bonus', 'phone.bonus', { displayName: '패턴 판정 결과', fields: [F('requestId', '요청 식별자', 'string'), F('solved', '성공 여부', 'boolean'), F('html', '성공한 경우 카드 본문', 'string')] });
def('message', 'audio.viz', 'audio.viz', { displayName: '음성 문서 비주얼라이제이션 on/off', fields: [F('playing', '재생 중', 'boolean'), F('doc', '문서 id', 'string'), F('section', '기록집의 구역 id(구역만 음성 문서일 때)', 'string', false)] });
// 디버그 모드: debug.on/off(운영자 수동)와 client:sync(기기 연결 때)가 보낸다. on은 boolean(client:sync는 vars.debug를 보간한 값), text는 토스트 문구(없으면 빈 문자열).
def('message', 'hint.seen', 'hint.seen', { displayName: '힌트폰에 넣어 본 스토리 코드(아직 안 넣은 배지는 반짝인다)', fields: [F('codes', '넣어 본 코드(쉼표로, 별칭 포함)', 'string')] });
def('message', 'debug.set', 'debug.set', { displayName: '디버그 모드 표시', fields: [F('on', '디버그 모드', 'boolean'), F('text', '토스트 문구', 'string', false)] });
// 레버 버튼: lever.buttons.on/off(운영자 수동)와 client:sync가 메인에 보낸다. on이면 레버 화면에 올리기·내리기 버튼(기본 꺼짐).
def('message', 'lever.buttons', 'lever.buttons', { displayName: '레버 버튼 표시', fields: [F('on', '레버 버튼', 'boolean')] });

for (const [k, n] of [['sfx.unlock', '잠금 해제음'], ['sfx.wrong', '오답음'], ['sfx.alarm', '안전 모드 경보']]) def('sfx', k, n, { fileKey: null, durationMs: 1500 });
// 뇌파 전송(에바 2부): 낮은 전자음이 점점 높아진다. 파일 없음(자리 표시) — "재활성화를 시도합니다" 뒤 stopSfx로 뚝 끊는다.
def('sfx', 'sfx.brainwave-rise', '뇌파 전송 상승음', { fileKey: null, durationMs: 12000 });
// 뇌파 전송 신호음: "재활성화를 시도합니다"(13-23)와 "전송이 완료되었습니다"(13-24) 사이 7초(원본 2~9초 구간, media/sfx/brainwave-signal.mp3).
def('sfx', 'sfx.brainwave-signal', '뇌파 전송 신호음 (7초)', { fileKey: null, durationMs: 7000 });
// 화면 효과음(2026-11-14): 메인이 아닌 방의 기기는 효과음을 직접 내지 않고 `ui:sfx-<이름>`을 보낸다 — 힌트폰을 뺀 모든 소리는 메인 컴퓨터에서.
// 파일은 media/sfx/ui/<이름>.mp3(사이트 sfx.ts의 기기 볼륨을 구워 넣은 것, `rk upload … --set sfx.ui.<이름>`). 오답은 sfx.wrong. 값은 길이(ms).
const UI_SFX = { keyboard1: 366, keyboard2: 366, keyboard3: 470, backspace: 287, buttonpress: 1992, pageflip1: 1202, pageflip2: 1202, chain: 1000 };
for (const [n, ms] of Object.entries(UI_SFX)) def('sfx', `sfx.ui.${n}`, `화면 효과음 — ${n}`, { fileKey: null, durationMs: ms });
// BGM(파일 없음 — 나중에 `rk upload <file> --set <key>`): 엔딩 곡, 레버 앞·암전의 심장 소리(반복 재생).
def('bgm', 'bgm.ending', '엔딩 곡 (에바가 넣어 둔 노래 — 행성 엔딩)', { fileKey: null, durationMs: 240000, fadeInMs: 0, fadeOutMs: 1500 });
// 탈출(방주) 엔딩은 따로 더 느리고 슬픈 곡을 쓴다(2026-12-13 — 행성 엔딩 곡은 너무 희망차다).
def('bgm', 'bgm.ending-ark', '탈출(방주) 엔딩 곡', { fileKey: null, durationMs: 240000, fadeInMs: 0, fadeOutMs: 1500 });
def('bgm', 'bgm.heartbeat', '심장 소리 (반복)', { fileKey: null, durationMs: 4000, fadeInMs: 500, fadeOutMs: 800 });
// 탈출 엔딩의 심장 소리(한 번만 재생): bgm.heartbeat 원본의 박동 하나(3.06초부터 1.34초)를 아래 시각(초, 17-30 시작 기준)·세기로 이어 붙인 23.5초 파일.
// 17-30(7.3초) 동안은 원래 박자 1.84초, 이후 간격이 늘며 약해지다 22.2초에 마지막 — 17-34 대사 끝 무렵. 파일은 media/bgm/heartbeat-fade.mp3 → `rk upload media/bgm/heartbeat-fade.mp3 --set bgm.heartbeat-fade`.
//   HEART_FADE_BEATS_S = [0.3 1] [2.14 1] [3.98 1] [5.82 1] [7.66 .95] [9.76 .88] [12.16 .8] [14.96 .72] [18.26 .62] [22.16 .5]
def('bgm', 'bgm.heartbeat-fade', '심장 소리 (탈출 엔딩 — 느려지다 멈춤)', { fileKey: null, durationMs: 23500, fadeInMs: 0, fadeOutMs: 0 });
// 배경 곡(브금 자리 MUSIC_SLOTS): 파일은 손으로 `rk upload <mp3> --set <키>`로 붙인다. 정의 갱신은 붙은 파일을 지우지 않는다(preserveMediaFile).
for (const t of MUSIC_TRACKS) def('bgm', t.key, t.name, { fileKey: null, durationMs: 120000, ...trackFades(t) });

// ── 힌트폰 코드: 모두 hint 애셋. 힌트 코드는 노션 「문제 모음」의 힌트코드(NAME, ALEX…), 보너스 13.5는 FUEL.
// 스토리 코드(2NN·299)는 2026-11-15에 없앴다(프롤로그만 2026-11-16 PROL로 되살림) — 스토리카드는 같은 문제의 힌트 코드에 붙어(params.story) 코드를 넣으면 먼저 뜬다.
// params.type: 'hint'(퍼즐 힌트, 단계별) | 'bonus-lock'(패턴 락: 1단계 = 풀이 전 카드 + 패턴 화면, answer = 성공 후 카드).
// 힌트 단계: 글(HTML) 하나, 또는 { html, image } — image는 tools/roomkit/hint-images/의 파일 이름(저장 키는 keys.json, `rk upload`로 올린 값).
const HINT_IMAGE_KEYS = JSON.parse(readFileSync(new URL('./hint-images/keys.json', import.meta.url), 'utf8'));
const H = (step) => {
  if (typeof step === 'string') return { textHtml: step, imageKey: null };
  if (!step.image) return { textHtml: step.html ?? '', imageKey: null };
  const imageKey = HINT_IMAGE_KEYS[step.image];
  if (!imageKey) throw new Error(`힌트 그림 ${step.image}의 저장 키가 tools/roomkit/hint-images/keys.json에 없다 — rk upload로 올리고 적는다`);
  return { textHtml: step.html ?? '', imageKey };
};
const STORY = {};
const story = (num, person, title, desc) => { STORY[num] = { card: num, person, title, html: desc }; };
// 스토리카드 본문은 docs/final_scenario.md 그대로(굵은 글씨 포함). 프롤로그 카드는 아래 PROL(카드만).
story('0', 'lily', 'Story Card 0', 'Grab <b>your ID badge</b> before you use the computer!<br>Just don\'t pick up someone else\'s by mistake. <b>And don\'t toss it just anywhere, you might need it again later!</b><br>— Lily');
story('1', 'lily', 'Story Card 1', 'If knowing my name were enough to open all my records, that wouldn\'t be security, would it?<br>So I set it up so you have to pass an <b>identity check</b> too. Hehe.<br>…I wouldn\'t forget this myself, would I?<br>— Lily');
story('2', 'alex', 'Story Card 2', 'The harder the voyage, the more I steered by the stars.<br>I never leave checking the course to anyone else. Knowing the destination and knowing the way are different things.<br>I built my password from constellations too. I will not forget something I have checked every day.<br><b>When you are done with the constellation films, put them back where they belong.</b><br>— Alex');
story('3', 'ophelia', 'Story Card 3', '<b>The password is REPORT.</b> Research reports should be open to everyone, so I\'m making it public for now. That doesn\'t mean you get to dig through everything, though!<br>— Ophelia');
story('4', 'noah', 'Story Card 4', 'There\'s nothing to do. Really, nothing. At first I thought some rest would be nice, but doing this every day is unbearably boring.<br>So I ended up reading. At least time passes while I read.<br><b>Books are what I look at every day now, so if I make my password out of them, I won\'t forget it.</b><br>— Noah');
story('6', 'eva', 'Story Card 6', 'What on earth is this, you ask?<br>When my head gets noisy with thoughts pulling in different directions, making <b>silly jokes</b> sometimes shakes loose something I never expected.<br>Even when things are serious, looking at this always makes me laugh, and I like that.<br>— Eva');
story('7', 'lily', 'Story Card 7', 'ID badges look so stiff. I never liked them.<br>So I gave mine a special design. I like it better than a card with just a name and a photo.<br><b>I decided to use this badge for my password too.</b> I feel safer leaving important things to something I always carry.<br>— Lily');
story('8', '', 'Story Card 8', 'Who am I?');
story('9', 'eva', 'Story Card 9', 'Picking one favorite word is harder than I thought. A word I like today might not be one I like tomorrow.<br>After thinking it over for a long time, <b>I ended up picturing the people I know best.</b> Better than some meaningless number. They\'re the names that are part of every single day I spend here.<br>— Eva');
story('10', 'alex', 'Story Card 10', 'I tried to write a report, but it would not come together in sentences. I wrote down every possible way and drew lines between the thoughts that were connected. I thought if I laid it out the way I chart a course, I would see what to do. It was the method I knew best.<br><b>If you find a constellation of your own, you will find the answer one day.</b><br>— Alex');
// 11(공동 연구, 2026-11-15): 대사마다 앞에 '-'를 말한 사람 색으로(data-who — 힌트폰 style.css .scard), 에바의 '나는 단순한…'과 서명의 에바는 에바 색.
story('11', 'ophelia', 'Story Card 11', '<span class="dash" data-who="ophelia">-</span>Let\'s give the joint research record its own password. We did the research together, so it feels wrong if I\'m the only one who can open it.<br><span class="dash" data-who="eva">-</span>Then how about this? <span data-who="eva">I like making letters out of simple shapes.</span><br><span class="dash" data-who="ophelia">-</span>Sounds good. For the word, let\'s use the reason we keep doing this research. So we don\'t forget it even on days a hypothesis fails.<br>— Ophelia · <span data-who="eva">Eva</span>');
story('12', 'noah', 'Story Card 12', 'I like the cube. However complicated it looks, it moves exactly as calculated. People don\'t. They know there\'s no chance and still go on about hope and responsibility.<br><b>If you\'re looking for something, I hid it in the cube program on the desktop.</b> Not that anyone who can\'t calculate will get it open.<br>— Noah');
story('13', 'eva', 'Story Card 13', 'I\'m taking over the follow-up checks for the experiment I ran with Ophelia.<br>Experiments really are no fun. <b>At least for the lock, I picked music I like.</b><br>Complicated things keep slipping away, but a familiar melody stays. I hope this box won\'t only remind me of the experiment every time I see it.<br>— Eva');
story('14', 'lily', 'Story Card 14', 'Even while you had forgotten, I remembered. For a long time I was glad you never asked. Then, the first time you did ask, I dodged the question.<br>But I can\'t let you go on not knowing forever. In case I lose the nerve to say it again, I\'m leaving it here.<br>— Lily');
story('15', 'vea', 'Story Card 15', 'Not alone anymore.');
// 노아의 메모(문제 5 HIDE에 붙는다 — 스토리카드 5는 없다): 노아 폴더의 메모(content.ts memoA, lines.md 4-02) 그대로. '다른 곳'은 화면처럼 굵게.
story('noah-memo', 'noah', 'Noah\'s Memo', 'I moved the information I have <b>somewhere else</b>. Don\'t bother looking for it.<br>— Noah');
story('16', 'eva', 'Story Card 16', 'When you hit a dead end, the road in front of you can feel like the only one there is.<br>That\'s exactly when you should stop for a moment and look around. Whatever comes, if you keep your head, you\'ll find the next place to step.<br>— Eva');
// 힌트 코드·단계·정답은 노션 「문제 모음」(힌트코드 열, 각 문제 페이지의 「문제 힌트」·「문제 정답」) 그대로(2026-11-14).
// card: 같은 문제의 스토리카드(STORY 키) — 코드를 넣으면 힌트폰이 그 스토리카드를 먼저 보이고, 「힌트 보기」를 누르면 힌트 1부터 연다(params.story).
// 문제 1(본인 확인 — 무엇을 넣어도 실패)은 노션에 힌트코드가 없어 SELF(2026-11-15)를 새로 정했다: 스토리카드 1 → 「못 푸는 문제입니다. 다음 문제로 넘어가시죠.」(정답 없음). 문제 16은 정답 없는 힌트 하나(LVER). 13.5(FUEL)는 보너스 패턴(story.13-5-bonus).
// 인쇄 글씨체에서 D와 O가 헷갈린다 — 코드의 D·O를 서로 바꾼 모든 조합을 같은 힌트의 별칭 애셋(키 끝 `.alias-별칭`)으로 둔다(예: NOAH ↔ NDAH).
// 힌트 서비스는 코드 하나에 애셋 하나라서 별칭도 같은 본문의 애셋이다. 힌트폰 코드가 겹치면 아래 목록 끝에서 멈춘다.
const doVariants = (code) => [...code].reduce((acc, ch) => acc.flatMap((p) => (ch === 'D' || ch === 'O' ? [p + 'D', p + 'O'] : [p + ch])), ['']);
const hint = (num, slug, room, title, steps, answer, code, card = null) => {
  const story = card === null ? null : STORY[card];
  const data = { steps: steps.map(H), answer: answer ? H(answer) : null, params: { type: 'hint', puzzle: num, room, title, ...(story ? { story } : {}) } };
  def('hint', `hint.${num}-${slug}`, `힌트 — 문제 ${Number(num)} ${title}`, data, { code });
  for (const alias of doVariants(code).filter((c) => c !== code))
    def('hint', `hint.${num}-${slug}.alias-${alias.toLowerCase()}`, `힌트 — 문제 ${Number(num)} ${title} (별칭 ${alias} — D·O 혼동)`, data, { code: alias });
};
// 프롤로그 스토리카드(2026-11-16 되살림, 옛 코드 299 → PROL): 힌트 없이 카드만(params.type 'story' — 힌트폰이 카드만 띄운다). 본문은 옛 story.99-prologue 그대로.
def('hint', 'hint.99-prologue', '스토리 — 프롤로그 스토리카드', { steps: [H('I wake up somewhere I don\'t know. I can\'t remember anything. Stars are drifting past the window, so this must be a spaceship. There\'s someone\'s observation log in my hand, and an ID badge on the desk. But no matter where I look, there\'s no one here but <span class="me">me</span>. Where did everyone go?')], answer: null, params: { type: 'story', card: 'prologue', person: '' } }, { code: 'PROL' });
hint('00', 'name', 'lily', 'Name Entry', ['If you can\'t remember anything, start by checking what you have with you.', 'Whose ID badge is it?', 'Enter the name written on the ID badge.'], 'LILY', 'NAME', '0');
// 문제 1(본인 확인)은 풀 수 없는 문제 — 스토리카드 1 뒤 「힌트 보기」에 안내 한 줄만(정답 없음, 단계 1개). 메인 본인 확인 화면 우하단에 SELF 배지(GameApp hintCode).
hint('01', 'verify', 'lily', 'Identity Check', ['This one can\'t be solved. Let\'s move on to the next puzzle.'], null, 'SELF', '1');
hint('02', 'alex-nav', 'alex', 'Navigation Board', ['Try matching the constellations up in pairs.', 'Looks like they should line up on the brightest star…', 'Line up each pair of same-colored constellations on their alpha star, <br>then combine them in the order shown on the route.'], 'STAR', 'ALEX', '2');
hint('03', 'ophelia-report', 'ophelia', 'Report Rule', ['Use a certain action to reveal what\'s hidden.', 'Something seems to show up when you drag.', 'Dragging highlights part of a word in each Planet Day. Put the pieces together in order to get the answer.'], 'ENDLESSRESEARCH', 'OPHE', '3');
hint('04', 'noah-shelf', 'noah', 'Bookshelf', ['There are six books, and you have to enter six letters twice. The capital letters seem to be the password.', 'The arrow on top means ascending book height, and the rainbow below means color order.', 'Sort by height and by color, and read the word that shows up each time.'], 'PLANET / ESCAPE', 'NOAH', '4');
hint('05', 'ophelia-optimal', 'ophelia', 'Noah\'s Hidden Record', ['Why is "somewhere else" in Noah\'s memo written in a different color?', 'Go back to the records of the person who uses that color, and apply the rule you used before.', 'Read the green word pieces in Ophelia\'s private record in date order, and enter them in the same field where you entered the password before.'], 'OPTIMALSOLUTION', 'HIDE', 'noah-memo');
hint('06', 'eva-pun', 'eva', 'Wordplay', ['What word does each icon stand for?', 'Put water and a musical note together and you get... a question mark?', 'Connect the lines that match the water and the note and you get a J. The rest should work the same way, right?'], 'JOIN', 'EVA', '6');
hint('07', 'lily-badge', 'lily', 'ID Badge', ['Pressing LILY brings up a picture. What does it mean?', 'Couldn\'t the triangular hole in the ID badge fit over the triangle in the picture?', 'Line up the badge with the triangle in the picture, and L, I and Y show through the strap hole. Check the letters the corner arrows point to.'], 'NONE', 'LILY', '7');
hint('08', 'name', 'lily', 'Name Re-entry', ['Am I really Lily?', 'Think again about who left the last record in Lily\'s room.', 'Enter the name of the person who fled to Lily\'s room.'], 'EVA', 'WHOU', '8');
hint('09', 'alone', 'lily', 'Identity Check (ALONE)', ['Think of the five people who have been together all this time.', 'Each of the five colors on the screen points to one person.', 'ALEX, LILY, OPHELIA, NOAH, EVA. Read the first letter of each name in order.'], 'ALONE', 'NONE', '9');
hint('10', 'alex-mindmap', 'alex', 'Mind Map', ['Looks like you need the constellation films again.', 'Find marks on the mind map and the films that can be lined up, and lay one over the other.', 'With the marks lined up, check the letter that falls on the biggest star, then join the letters in numbered order.'], 'QUIT', 'MIND', '10');
hint('11', 'ophelia-7seg', 'ophelia', '7-Segment', ['Each of the four icons stands for one of four features.', 'Work out which segments each one picks: color, wave, round part, and 3.', 'Pick only the segments that match each feature, see what letter they form, and read the letters in order.'], 'HEAL', 'SGMT', '11');
hint('12', 'noah-cube', 'noah', 'Cube', ['Look for letters or words in the journal that mean a direction.', 'Check the direction key and the center planet on the poster, then move between blocks in the directions you got from each date.', 'Apply the directions in date order and read the letters on the squares you land on.', 'Enter the word you get into the cube program on Noah\'s tablet.'], 'BRAIN', 'CUBE', '12');
hint('13', 'eva-handbell', 'eva', 'Handbells', ['Compare the melody that\'s playing with the notes of the handbells.', 'Start at the blue handbell and find which direction the handbell for the next note is in.', 'Write down the directions you move following "G-E-E F-D-D C-D-E-F-G-G-G", then move the box\'s directional lock in that order.'], '→↓←←↓→→↑←↑←→', 'BELL', '13');
hint('14', 'lily-keyboard', 'lily', 'Keyboard', ['Put the picture next to the keyboard layout and compare them.', 'Follow the keys the material points to and English words appear.', 'Turn each word into a number and enter them one after another, in the order of the security procedure steps.'], '4610', 'SECU', '14');
hint('15', 'love', 'lily', 'Identity Check (LOVE)', ['ALONE used to be Eva\'s favorite word, but the answer she would give now has changed.', 'Read the word left on the screen after Alex leaves.', 'Put the V that Vea handed you where Noah\'s N is.'], 'LOVE (drag the V)', 'LAST', '15');
// 문제 16(엔딩 레버)은 정답이 없다 — 단계 하나뿐인 힌트(answer null: 힌트폰은 「다음」·「정답」 버튼 없이 이 글만 보인다). 엔딩 선택의 스토리카드 16을 먼저 보인다. 메인 레버 대기 화면에 LVER 배지(GameApp hintCode).
// 문제 16(레버, 2026-11-15): 단계 5개 + 정답. 4단계는 『행성·탈출』 로고(planet 위·escape 아래).
// 4단계(2026-11-16): 그림(lever-planet-escape.png) 대신 힌트폰이 그 자리에 3D 로고를 그린다 — 화살표가 지구를 가리키고, 끌어서 돌려 볼 수 있다.
// data-hint-widget="planet-escape"를 힌트폰(phone/src/hintWidgets.tsx)이 찾아 채운다. 안의 글은 그 위젯을 모르는 화면(편집기·인쇄)에서만 보인다.
const PLANET_ESCAPE_WIDGET = '<div class="hint-widget" data-hint-widget="planet-escape"><b style="color:#429eff">planet</b><br>(PLANET·ESCAPE logo: the arrow points at Earth)<br>escape</div>';
hint('16', 'lever', 'lily', 'Final Choice', [
  'Let\'s wait a little. Something more might come to mind.',
  'The design file on Eva\'s tablet seems to have changed a bit.',
  'It used to be Project ESCAPE, so why is it called the "PLANET·ESCAPE project"?',
  { html: PLANET_ESCAPE_WIDGET },
  'It looks like the ring from Eva\'s safe could fit onto the lever.',
], 'Fit the ring from Eva\'s safe onto the lever so that the arrow points at Earth when seen from above, and you can push the lever up.', 'LVER', '16');
// 보너스: 원본 7점 패턴을 서버에서 판정한다. 정답 카드와 패턴은 hint API로 공개하지 않는다.
def('hint', 'story.13-5-bonus', '보너스 코드 — 스토리카드 13.5 (보너스 패턴 락)', {
  steps: [H('It holds data from experiments on whether Xeon can be used as propellant. Not much to show for it yet.<br>For the password, I used things I like again.<br>Wordplay, and music.<br>— Eva')],

  params: { type: 'bonus-lock', card: '13.5', person: 'eva', title: 'Story Card 13.5' },
}, { code: 'FUEL' });
{ // 힌트폰 코드(힌트·별칭·보너스)는 서로 겹치면 안 된다.
  const seen = new Map();
  for (const a of assets.filter((x) => x.kind === 'hint')) {
    if (seen.has(a.code)) throw new Error(`힌트 코드 ${a.code}가 겹칩니다: ${seen.get(a.code)} · ${a.key}`);
    seen.set(a.code, a.key);
  }
}
// 힌트폰 로컬 힌트 데이터(2026-11-15): 힌트폰이 연결될 때마다 phone:hint-data → phone.hints {data} 한 번에 전부 받고,
// 코드·스토리카드·단계·정답을 기기에서 바로 연다(연결이 끊겨도). 위 hint 애셋에서 만든다 — 별칭은 codes에서 원래 힌트를 가리킨다.
// 보너스 13.5는 풀이 전 카드만 들어 있다(성공 카드·패턴은 서버 판정 ev.phone.bonus-submit에만).
const HINT_IMAGE_NAMES = Object.fromEntries(Object.entries(HINT_IMAGE_KEYS).map(([name, key]) => [key, name]));
const PHONE_HINTS = (() => {
  const hints = [], codes = {}, byData = new Map();
  const S = (s) => ({ html: s.textHtml, ...(s.imageKey ? { image: HINT_IMAGE_NAMES[s.imageKey] } : {}) });
  for (const a of assets.filter((x) => x.kind === 'hint')) {
    if (!byData.has(a.data)) {
      byData.set(a.data, hints.length);
      hints.push({ key: a.key, code: a.code, steps: a.data.steps.map(S), answer: a.data.answer ? S(a.data.answer) : null, params: a.data.params });
    }
    codes[a.code] = byData.get(a.data);
  }
  return { hints, codes };
})();

// ───────────────────────────── 대사 ─────────────────────────────
// 문구·화자·순서는 docs/lines.md(대본 번호)가 기준이다. 줄 = L(화자, 자막 HTML) 또는 PAUSE("(정적)" — 자막 없음).
// 화자: alex|ophelia|noah|eva|lily|vea|sys(시스템 음성, 회색)|gov(오메가·정부).
// 로컬 정의는 플레이스홀더(재생 시간만). 적용할 때 같은 줄(ID·자막이 같은 줄)의 서버 음원을 보존한다. 자막 색은 SUBTITLE_CSS.
const NAME = { alex: 'Alex', ophelia: 'Ophelia', noah: 'Noah', eva: 'Eva', lily: 'Lily', vea: 'Vea', sys: 'System', gov: 'Ω Omega' };
const estimate = (html) => Math.min(9000, Math.max(1600, 700 + html.replace(/<[^>]+>/g, '').length * 95));
// extra: 추가 클래스(sp-memo = 화면에 파란 글씨로 뜨는 에바의 메모, sp-echo = 멀리서 들리는 환청 느낌).
const L = (who, html, extra = '') => ({ html: `<span class="sp sp-${who}${extra ? ` ${extra}` : ''}" data-name="${NAME[who]}">${html}</span>`, ms: estimate(html), echo: extra.split(' ').includes('sp-echo') });
// 오펠리아의 목소리(2부 뇌파 전송 뒤 복귀 — 에바에게만 들리는 환청): 자막 HTML은 그대로 두고(음원이 붙은 줄이 바뀌지 않게) 지직거림만 켠다(SAY_ECHO).
const LE = (who, html) => ({ ...L(who, html), echo: true });
const PAUSE = (ms = 1400) => ({ html: '<span class="sp sp-empty"></span>', ms });
// 줄 ID = uuidFrom(`${대사 키}:${slot ?? 줄 인덱스}`). 음원은 줄 ID에 붙으므로, 줄을 넣고 빼서 인덱스가 밀리는 대사는 slot을 명시해 ID를 고정한다.
// N(대본 번호, 줄, slot?) — 대본 번호(no)를 붙인다. no는 cue 위치를 찾는 이름(AT)이고, slot을 따로 주지 않으면 줄 ID의 씨앗도 된다.
//   이미 음원이 연결된 줄은 옛 줄 인덱스를 slot으로 준다(예: N('17-05', SYS(…), 5)). 정적은 앞 줄 번호에 '~'를 붙인다(N('17-03~', PAUSE())).
// 구조가 그대로인 대사는 N 없이 줄 인덱스를 쓴다(ID가 바뀌지 않는다).
const N = (no, line, slot = no) => ({ ...line, no, slot });
// NO(대본 번호, 줄) — 구조가 그대로인 대사에서 cue 위치(AT)를 찾을 대본 번호만 붙인다. 줄 ID는 줄 인덱스 그대로(음원 보존).
const NO = (no, line) => ({ ...line, no });
// 대사 키 → 줄 표. SAY_ECHO가 환청 줄(sp-echo)의 위치를, AT이 대본 번호의 위치를 여기서 찾는다.
const DIALOGUES = {};
// 릴리 2부 고백~엔딩(LOVE 장면~레버 앞~탈출·행성 엔딩) 대사: 이 대사들만 메인 화면에 이름 붙은 자막이 뜬다(그 줄 HTML에 sp-end가 붙는다 — 아래 SUBTITLE_CSS_ENDING).
// 2026-11-14: 릴리 2부 고백(lily2-confession)부터. 단 화면에 이미 글로 나오는 에바의 메모(sp-memo — 행성 엔딩의 『행성』 프로젝트 메모)는 자막에서 뺀다.
const ENDING_DIALOGUE = /^dlg\.(lily2-confession|love-|lever-|ending-)/;
// 화면에 이미 글로 뜨는 시스템 줄은 엔딩 자막에서 뺀다(2026-11-14: ALONE 제출 뒤 "틀렸습니다." — AloneScreen이 입력칸 아래에 띄운다).
const NO_END_SUBTITLE = ['>Incorrect.<', '>Please connect the lever.<', '>Lever connection confirmed.<', '>Please pull the final control lever down.<']; // 레버 안내 세 줄은 레버 화면이 같은 문장을 이미 글자로 띄운다(2026-11-15)
// 나눔 지점 점검: 엔딩 자막 대사의 말하는 줄만, 글 안쪽 위치만 받는다(틀리면 빌드 오류 — 저장된 표가 대사와 어긋난 것).
const splitParams = (key, lines) => {
  const table = SPLITS[key];
  if (!table) return {};
  if (!ENDING_DIALOGUE.test(key)) throw new Error(`자막 나눔: ${key}는 엔딩 자막 대사가 아닙니다`);
  for (const [i, sp] of Object.entries(table)) {
    const line = lines[Number(i)];
    const text = line?.html.replace(/<[^>]+>/g, '') ?? '';
    if (!line || isPause(line) || !Number.isInteger(sp?.at) || sp.at <= 0 || sp.at >= text.length || !(sp.ms >= 0)) throw new Error(`자막 나눔: ${key} ${i}번 줄의 지점이 맞지 않습니다(${JSON.stringify(sp)})`);
  }
  return { splits: table };
};
const dialogue = (key, name, lines) => {
  if (DIALOGUES[key]) throw new Error(`대사 ${key}가 두 번 정의되었습니다`);
  // 정적(PAUSE) 줄의 길이는 gaps.json이 덮어쓴다(말하는 줄의 간격은 DLG가 cue로 넣는다).
  for (const [i, ms] of Object.entries(GAPS[key] ?? {})) {
    const line = lines[Number(i)];
    if (line && isPause(line) && ms >= 0) lines[Number(i)] = { ...line, ms };
  }
  DIALOGUES[key] = lines;
  // 자체 점검: 한 대사 안에서 줄 ID(= slot)와 대본 번호가 겹치면 음원·cue가 엉뚱한 줄에 붙는다 — 빌드할 때 오류로 낸다.
  const ids = lines.map((_, i) => LINE(key, i));
  ids.forEach((lineId, i) => {
    const j = ids.indexOf(lineId);
    if (j !== i) throw new Error(`대사 ${key}: ${j}번 줄과 ${i}번 줄의 ID가 같습니다(slot ${lines[i].slot ?? i}) — slot이 겹치지 않게 지정하십시오`);
  });
  const nos = lines.map((line) => line.no).filter((no) => no !== undefined);
  const dupNo = nos.find((no, i) => nos.indexOf(no) !== i);
  if (dupNo !== undefined) throw new Error(`대사 ${key}: 대본 번호 ${dupNo}가 두 번 나옵니다`);
  const into = joinedInto(key);
  const data = lines.map((l, i) => ({ id: ids[i], fileKey: null, durationMs: i in into ? 1 : l.ms, subtitleHtml: !isPause(l) && !l.html.includes('sp-memo') && !NO_END_SUBTITLE.some((t) => l.html.includes(t)) ? l.html.replace(/^<span class="([^"]*)"/, '<span class="$1 sp-end"') : l.html }));
  const params = splitParams(key, lines);
  if (JOINS[key]) {
    // 자체 점검: 앞 줄 바로 뒤 줄부터 차례로, 쉼 줄 없이, ms는 커지게.
    for (const [i, js] of Object.entries(JOINS[key])) {
      js.forEach((j, k) => {
        const prev = k ? js[k - 1].ms : 0;
        if (j.line !== Number(i) + k + 1 || !lines[j.line] || isPause(lines[j.line]) || isPause(lines[Number(i)]) || !(j.ms > prev)) throw new Error(`dialogue-joins.json ${key} ${i}: 줄 ${j.line}(${j.ms}ms)이 맞지 않습니다`);
      });
    }
    params.joins = Object.fromEntries(Object.entries(JOINS[key]).map(([i, js]) => [i, js.map((j) => ({ ms: j.ms, line: j.line, html: data[j.line].subtitleHtml, fx: [] }))]));
    JOIN_PARAMS[key] = params.joins;
  }
  def('dialogue', key, name, { keepSubtitleAfterEnd: false, lines: data, params });
};
const SYS = (t) => L('sys', t);
// 오메가(정부) 줄: 녹음 번호 = 대본 번호. 모두 음원이 연결돼 있으므로 slot(옛 줄 번호)을 꼭 준다.
const OMEGA = (omegaNumber, text, slot) => ({ ...L('gov', text), omegaNumber, no: omegaNumber, slot });
const SYSTEM = (key, title, text) => dialogue(key, `시스템 — ${title}`, [SYS(text)]);
// 음성 문서의 강조 표(paraGroups)가 대사의 줄 수와 맞는지 확인하고 돌려준다.
const voiceMap = (key, prefix, groups) => {
  const map = paraGroups(prefix, groups);
  if (Object.keys(map).length !== DIALOGUES[key].length) throw new Error(`voiceMap ${key}: 문단 묶음의 줄 수(${Object.keys(map).length})가 대사 줄 수(${DIALOGUES[key].length})와 다릅니다`);
  return map;
};

// ── 프롤로그 ──
// 메인 컴퓨터를 건드려 켜지면(main:wake) 이름 입력 화면 위에서.
dialogue('dlg.name-prompt', '시스템 — 이름 입력 안내', [SYS('Hello. Please enter your name.')]);
SYSTEM('dlg.name-unknown', '미등록 이름', 'That name is not registered.');
SYSTEM('dlg.verify-countdown', '본인 확인 카운트다운', 'Time limit 10…9…');
SYSTEM('dlg.approval-order', '승인 순서 안내', 'It is not your turn for approval yet. Approvals proceed in the order the team members were registered.');
SYSTEM('dlg.approvals-needed', '안전 모드 승인 필요', 'Approval from all five team members is required.');
for (const person of ['alex', 'ophelia', 'noah', 'eva', 'lily']) {
  SYSTEM(`dlg.approval-turn.${person}`, `${NAME[person]} 승인 차례`, `Please enter ${NAME[person]}'s approval code now.`);
  if (person !== 'lily') SYSTEM(`dlg.approved.${person}`, `${NAME[person]} 승인 코드 확인`, `${NAME[person]}'s approval code accepted. Access to ${NAME[person]}'s database granted.`);
}
const REPORT_OPEN_TEXT = 'The research report has been unlocked. The private research record is now available.';
SYSTEM('dlg.report-unlock', '비공개 연구 기록 잠금 해제', REPORT_OPEN_TEXT);
SYSTEM('dlg.comm-restore', '말소 기록 복구', 'Restoring the erased record.');
SYSTEM('dlg.eva-safe-mode', '뇌파 장치 잠금', 'This can only be opened after Safe Mode is released.');
// "틀렸습니다."(15-05와 같은 문장·같은 녹음): 전환부의 다른 이름(알렉스·노아의 X 자동 제출 뒤)과 ALONE이 아닌 답에 쓴다.
SYSTEM('dlg.wrong', '틀렸습니다', 'Incorrect.');
// 이름별 1차 본인 확인: 질문(VerifyScreen이 글자 칸·10초 타이머와 함께 화면에도 띄운다)과 실패 대사. 에바는 인사 없이 질문만 나오고(1-19) 정답을 공개하지 않는다(1-20).
// 질문은 모든 인물에게 같다("가장 좋아하는 단어"). 키 순서 = 이벤트 정의 순서.
const VERIFY = { lily: 'Planaria', alex: 'Mizar', ophelia: 'Nuclear Fission', noah: 'Tesseract', eva: null };
const QUESTION = (p) => `Question: What is ${NAME[p]}'s favorite word?`;
// 줄 사이는 2초씩 띄운다(2026-11-13): 인사 → 2초 → 안내(안내 창) → 2초 → 질문(질문 창이 뜨며 바로). 오답도 "틀렸습니다." → 2초 → 정답 공개.
// 인사·안내를 한 파일로 녹음했던 1-02·1-10·1-13·1-16은 문장 사이에서 둘로 잘랐다(인사 = 대본 번호 그대로, 안내 = 번호 뒤 'b'). 오답 1-05·1-12·1-15·1-18도 같다.
// 정적 줄은 앞 줄 번호에 '~'. 인사 줄은 옛 0번 줄의 ID(slot 0), 질문 줄은 옛 1번 줄의 ID(slot 1)를 유지한다.
const VERIFY_NO = { lily: ['1-02', '1-03', '1-05'], alex: ['1-10', '1-11', '1-12'], ophelia: ['1-13', '1-14', '1-15'], noah: ['1-16', '1-17', '1-18'], eva: [null, '1-19', null] };
const VERIFY_GAP_MS = 2000;
const VERIFY_NOTICE = 'To access the main computer, you must first answer an identity check question.';
for (const [p, answer] of Object.entries(VERIFY)) {
  const [greet, ask, wrong] = VERIFY_NO[p];
  dialogue(`dlg.verify-intro.${p}`, `시스템 — 1차 본인 확인 질문(${NAME[p]})`, p === 'eva'
    ? [N(ask, SYS(QUESTION(p)), 1)] // 옛 0번 줄(인사)을 뺐다 — 질문 줄의 음원 ID(옛 1번)를 유지한다
    : [
      N(greet, SYS(`Welcome, ${NAME[p]}.`), 0),
      N(`${greet}~`, PAUSE(VERIFY_GAP_MS)),
      N(`${greet}b`, SYS(VERIFY_NOTICE)),
      N(`${greet}b~`, PAUSE(VERIFY_GAP_MS)),
      N(ask, SYS(QUESTION(p)), 1),
    ]);
  dialogue(`dlg.verify-fail.${p}`, `시스템 — 본인 확인 오답(${NAME[p]})`, answer
    ? [
      N(wrong, SYS('Incorrect.'), 0),
      N(`${wrong}~`, PAUSE(VERIFY_GAP_MS)),
      N(`${wrong}b`, SYS(`${NAME[p]}'s favorite word is "${answer}".`)),
    ]
    : [SYS('Incorrect.')]);
}
// 어느 인물로 실패하든 같다(ev.main.safemode-start). 0번 줄("본인 확인에 실패했습니다") 뒤 경보음.
// 줄 사이 2초(2026-11-13). 화면 연출은 줄 cue로 맞춘다(ev.main.safemode-start): 1-06 시작 = 경고판+경보음, 1-07을 말한 뒤 = 경고판이 접히고(2초 쉬는 동안) 이어 SAFE MODE, 1-08 시작 = 링 화면이 열려 구축, 1-09 시작 = 우주선 지도.
dialogue('dlg.safemode', '시스템 — 안전 모드 가동', [
  N('1-06', SYS('Identity check failed.'), 0),
  N('1-06~', PAUSE(VERIFY_GAP_MS)),
  N('1-07', SYS('Activating Safe Mode in accordance with security procedures.'), 1),
  N('1-07~', PAUSE(VERIFY_GAP_MS)),
  N('1-08', SYS('Access to the Main Database is restricted. To release it, approval from every registered team member is required.'), 2),
  N('1-08~', PAUSE(VERIFY_GAP_MS)),
  N('1-09', SYS('Please go to each team member\'s room and enter their approval code.'), 3),
]);
const SAFEMODE_MAP_HOLD_MS = 5000; // 1-09가 끝난 뒤에도 지도를 이만큼 더 띄운다

// ── 1부: 음성 포함 문서(문서를 열면 동시에 재생). 음성 줄은 대본 번호 단위이고, 문서의 줄(문단)과의 대응은 *_LINES 표(paraGroups)로 준다(PLAY의 read-highlight). ──
// 알렉스 통신 기록(제17행성일, 2-02…2-25). 화면은 c1-1…c1-19 — c1-6(Ω의 정적)은 화면에 없고 c1-5 강조 그대로 3초 쉰다(2026-11-12), c1-19는 [이후 응답 말소됨](음성 없음, 마지막 정적 동안 짚는다).
dialogue('dlg.alex-comm1', '알렉스 통신 기록 — 제17행성일 (음성)', [
  N('2-02', L('alex', 'This is Alpha. This is Alpha.')),                                                    // c1-1
  OMEGA('2-03', 'Copy.', 1),                                                                            // c1-2
  N('2-04', L('alex', 'There has been a major breakthrough in the Xeon research.')),                                            // c1-3
  N('2-05', L('alex', 'We have confirmed that Xeon molecules can be synthesized, at a level that looks reproducible on Earth.')),
  N('2-06', L('alex', 'Transmitting the research report now.')),
  OMEGA('2-07', 'Received.', 3),                                                                       // c1-4
  N('2-08', L('alex', 'One more thing to report.')),                                                             // c1-5
  N('2-09', L('alex', 'I consider the mission objective complete. I therefore request that all Team Alpha members be returned to Earth.')),
  N('2-09~', PAUSE(3000)),                                                                              // (정적) — 화면 줄 없음, c1-5에 머문다
  N('2-10', L('alex', 'Omega?')),                                                                      // c1-7
  OMEGA('2-11', 'The report is under review.', 7),                                                            // c1-8
  N('2-12', L('alex', 'Requesting a reply on the return request.')),                                              // c1-9
  N('2-13', L('alex', 'The long stay is using up supplies faster than expected.')),
  OMEGA('2-15', 'Alpha, thank you for your service.', 9),                                        // c1-10
  N('2-16', L('alex', 'The transmission just cut out.')),                                                          // c1-11
  N('2-17', L('alex', 'Say again.')),
  OMEGA('2-18', 'Ending transmission.', 11),                                                                // c1-12
  N('2-19', L('alex', 'Wait, my report is not finished.')),                                             // c1-13
  N('2-20', L('alex', 'Omega, respond.')),
  N('2-21', L('alex', 'Omega?')),                                                                      // c1-14
  N('2-22', L('alex', 'This is Alpha. Requesting a reply on the return request.')),                                 // c1-15
  N('2-23', L('alex', 'This is Alpha. Requesting a reply on the return request.')),                                 // c1-16
  N('2-24', L('alex', 'This is Alpha. This is Alpha.')),                                                    // c1-17
  N('2-25', L('alex', 'thisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisisAlphathisis')), // c1-18
  N('2-25~', PAUSE(1800)),                                                                              // c1-19 [이후 응답 말소됨]
]);
const COMM1_LINES = voiceMap('dlg.alex-comm1', 'c1', [1, 1, 3, 1, 2, 1, 1, 1, 2, 1, 2, 1, 2, 1, 1, 1, 1, 1, 1]);
COMM1_LINES[AT('dlg.alex-comm1', '2-09~')] = 'c1-5'; // c1-6(정적)은 화면에 없다 — 3초 정적 동안 c1-5 강조에 머문다
// 복구된 통신 기록(제26행성일, 10-14…10-43). 화면은 c2-1…c2-18(오메가의 두 문장은 한 줄). 오메가 줄의 slot은 음원이 붙은 옛 줄 번호다.
dialogue('dlg.alex-comm2', '알렉스 통신 기록 2부 — 제26행성일 (복구, 음성)', [
  N('10-15', L('eva', 'Hello. This is Eva from Team Alpha.')),                                     // c2-1 (2026-11-13 녹음: 10-14를 10-15에 합침)
  N('10-16', L('eva', 'I\'ve discovered something critical about Xeon.')),
  N('10-17', L('eva', 'To synthesize it, you need… [See more]')),
  N('10-18', L('eva', 'Hey. I can see you got my messages, right there in the chat. Why are you ignoring me?')),                        // c2-2 (10-19를 10-18에 합침)
  OMEGA('10-21', 'Alpha\'s objective has been achieved.', 2),                                                       // c2-3
  N('10-22', L('eva', 'Why did you abandon us?')),                                                         // c2-4
  N('10-23', L('eva', 'It\'s not like you\'ve got money to burn. You can\'t just throw away five astronauts in a place like this.')),
  OMEGA('10-24', 'Hah… I knew this would happen.', 4),                                                        // c2-5
  OMEGA('10-25', 'Listen. Project ALPHA sent exactly one person.', 5),                                  // c2-6
  N('10-26', L('eva', 'What are you talking about?')),                                                                 // c2-7
  N('10-27', L('eva', 'Sorry for joking around, but throwing it right back at me is pretty childish.')),
  OMEGA('10-28', 'No more small talk.', 7),                                                          // c2-8
  OMEGA('10-29', 'The return request is denied.', '7.split-1'),
  N('10-30', L('eva', 'At least tell me why.')),                                                          // c2-9
  N('10-31', L('eva', 'What did we do that was so wrong?')),
  OMEGA('10-32', 'The pre-mission psychiatric evaluation found that the individual in question required isolation.', 9),                         // c2-10
  OMEGA('10-33', 'In short, return to Earth is not permitted.', '9.split-1'),
  N('10-34', L('eva', 'Psychiatric evaluation…?')),                                                                  // c2-11
  OMEGA('10-35', 'This comm log will be erased.', 11),                                                       // c2-12
  OMEGA('10-36', 'From this point on, we will no longer respond on the Alpha channel.', '11.split-1'),
  N('10-37', L('eva', 'Omega.')),                                                                      // c2-13
  OMEGA('10-38', 'End of transmission.', 13),                                                                     // c2-14
  N('10-39', L('eva', 'Omega, please.')),                                                              // c2-15
  N('10-40', L('eva', 'This is Alpha. This is Alpha.')),                                                    // c2-16
  N('10-42', L('eva', 'Please, just answer me.')),                                                    // c2-17 (10-41은 대본에서 빠짐)
  N('10-43', L('eva', 'This is Alpha.')),                                                                 // c2-18
]);
const COMM2_LINES = voiceMap('dlg.alex-comm2', 'c2', [3, 1, 1, 2, 1, 1, 2, 2, 2, 2, 1, 2, 1, 1, 1, 1, 1, 1]);
// 에바의 메모(6-02…6-17, 6-04는 대본에 없다). 화면은 em-1…em-9.
dialogue('dlg.eva-memo', '에바의 메모 (음성)', [
  N('6-02', L('eva', 'A few days ago, I snuck into the captain\'s study.')),                                         // em-1
  N('6-03', L('eva', 'I was going to sneak up behind him and scare him…')),
  N('6-05', L('eva', 'When I tiptoed up to him, the captain was doing something with a grim look on his face.')),            // em-2
  N('6-06', L('eva', 'This is Alpha, this is Alpha… He kept typing the same message, one that was never going to get a reply.')),
  N('6-07', L('eva', 'After the captain told me the whole story, I thought,')),                                      // em-3
  N('6-08', L('eva', 'we can\'t just stay like this.')),                                                        // em-4
  N('6-09', L('eva', 'Ever since, all I\'ve thought about is how to get out of here, and I finally found a way.')),         // em-5
  N('6-10', L('eva', 'There\'s enough fuel left to send exactly one person back to Earth.')),                      // em-6
  N('6-11', L('eva', 'I\'m going to use it to get back to Earth first and help the others come home too.')),
  N('6-12', L('eva', 'I named the project ESCAPE.')),
  N('6-13', L('eva', 'Hmm… better keep quiet for now, right?')),                                             // em-7
  N('6-14', L('eva', 'Nobody knows about this yet… I\'ll tell them once it\'s finished.')), // 2026-11-14 사용자 승인(녹음과 같음)
  N('6-15', L('eva', '<b>I\'m going to put Project ESCAPE on the main computer.</b>')),                  // em-8
  N('6-16', L('eva', 'So that anyone can use it, even if something happens to me.')),
  N('6-17', L('eva', 'But what if this fails? I should make one more plan just in case. Ugh, so busy…')), // em-9
]);
const EVA_MEMO_LINES = voiceMap('dlg.eva-memo', 'em', [2, 2, 1, 1, 1, 3, 2, 2, 1]);
// 노아의 메모(음성 문서, 1줄): 열면 편지 내레이션처럼 노아의 목소리로 읽힌다(환청이 아니므로 sp-echo 없음).
dialogue('dlg.noah-memo', '노아의 메모 (음성)', [L('noah', 'I moved the information I have somewhere else. Don\'t bother looking for it.')]);
// 노아(분기): 최적해를 먼저 찾아 숨겨진 기록을 이미 열어 본 팀 — 메모(음성 문서)의 내용 자체가 다르다. 노아의 대사 뒤 시스템이 잠금 해제를 알린다.
dialogue('dlg.noah-early', '노아 1부(분기) — 벌써 열어 봤잖아', [
  L('noah', 'Everything I know is inside "the optimal solution". If you can\'t find that, this is where it ends.', 'sp-echo'),
  L('noah', '…What? You already opened it?', 'sp-echo'),
  L('noah', 'How boring.', 'sp-echo'),
  SYS('The extra lock has already been released. Proceeding to Eva\'s approval step.'),
]);
// 노아의 숨겨진 기록(오펠리아 보고서의 noah-hidden 구역, 5-01…5-19). 화면은 nh-1…nh-9. 편지 내레이션(환청 아님).
dialogue('dlg.noah-hidden', '노아의 숨겨진 기록 (음성)', [
  N('5-01', L('noah', 'So someone actually managed to find this… Congratulations.')),                                    // nh-1
  N('5-02', L('noah', 'I\'m bored. Stay a while and hear a little story.')),
  N('5-03', L('noah', 'Since I came here, I\'ve had nothing to do.')),                                   // nh-2
  N('5-04', L('noah', 'Truly nothing.')),
  N('5-05', L('noah', 'So I picked up a hobby: observing other people.')),
  N('5-06', L('noah', 'At some point, I started to see what the other crew members were thinking.')),
  N('5-07', L('noah', 'It sounds like nonsense, but I really could.')),
  N('5-08', L('noah', 'Alex and Eva were hiding something.')),                                        // nh-3
  N('5-09', L('noah', 'I searched their rooms while they were away and learned a great deal.')),
  N('5-10', L('noah', 'For instance, that the government abandoned us.')),                                  // nh-4
  N('5-11', L('noah', 'No more fuel. No more supplies.')),
  N('5-12', L('noah', 'Once they learned Xeon can be synthesized on Earth, they had no reason to come for us.')),
  N('5-13', L('noah', 'On top of that, Eva was secretly planning to go back to Earth.')),                       // nh-5
  N('5-14', L('noah', 'She called it Project ESCAPE. Did you know?')),
  N('5-15', L('noah', 'Do you know why she was preparing it in secret, without telling us?')),                         // nh-6
  N('5-16', L('noah', 'That woman meant to abandon us and go back alone.')),
  N('5-17', L('noah', 'Hah, and I do hate being betrayed…')),                                             // nh-7
  N('5-18', L('noah', '<b>I\'ll have to make the first move.</b>')),                                            // nh-8
  N('5-19', L('noah', 'Ah, it won\'t do you any good, but since you made it this far, I\'ll release the lock.')),                // nh-9
]);
const NOAH_HIDDEN_LINES = voiceMap('dlg.noah-hidden', 'nh', [2, 5, 2, 3, 2, 2, 1, 1, 1]);
dialogue('dlg.extra-cleared', '시스템 — 추가 잠금 해제', [SYS('The extra lock has been released. Proceeding to Eva\'s approval step.')]);
dialogue('dlg.lily-approved', '시스템 — 릴리 승인 확인', [SYS('Lily\'s approval confirmed.')]);
dialogue('dlg.safemode-off', '시스템 — 안전 모드 해제', [SYS('Approval from all registered team members has been confirmed. Releasing Safe Mode.')]);
// 마지막 기록(릴리의 컴퓨터, 7-03…7-24). 에바의 목소리, 7-18만 노아의 목소리. 화면은 lr-1…lr-5(서명 줄 제외).
dialogue('dlg.last-record', '마지막 기록 (음성)', [
  N('7-03', L('eva', 'Oh, this is bad.')),                                                                 // lr-1
  N('7-04', L('eva', 'I barely got away, and I\'m writing this on Lily\'s computer.')),
  N('7-05', L('eva', 'On the day I was supposed to do research with Ophelia, I went to the lab and found her collapsed on the floor.')),
  N('7-06', L('eva', 'Before the shock could even sink in, someone hiding behind me hit me over the head.')),
  N('7-07', L('eva', 'When I came to, Lily and I were both tied up in the lab.')),
  N('7-08', L('eva', 'Noah was furious, saying he\'d "caught the traitor who tried to run away alone". He seems to have completely misread my plan.')), // lr-2
  N('7-09', L('eva', 'Then he kept repeating the same thing like a madman.')),
  N('7-09n', L('noah', '“You won\'t make it back with that plan.”', 'sp-echo')), // 2026-11-13 에바 녹음은 인용을 빼고 읽는다 — 노아 녹음(7-18)을 다시 쓴다
  N('7-10', L('eva', 'I don\'t know how long it was before Noah said a purge was needed and started injecting us with a near-lethal dose of Xeon.')),
  N('7-11', L('eva', 'My head went hazy, and just before I passed out, Lily whispered to me.')),                      // lr-3
  N('7-12', L('eva', 'There was a lab scalpel on the floor right next to my hand.')),
  N('7-13', L('eva', 'While Noah was busy ranting to himself, I cut the rope with the scalpel, but I got caught trying to free Lily too.')),
  N('7-14', L('eva', 'Noah lunged at me, but I shook him off and ran, and I ended up here, in Lily\'s room.')),
  N('7-15', L('eva', 'Strangely, Noah didn\'t chase me any further.')),                                         // lr-4
  N('7-16', L('eva', 'But I keep hearing his voice.')),
  N('7-17', L('eva', 'As if he\'s talking right next to me.')),
  N('7-18', L('noah', '“You won\'t make it back with that plan.”', 'sp-echo')),
  N('7-19', L('eva', 'Hah… what does that mean?')),
  N('7-20', L('eva', 'I can feel the Xeon spreading through my veins.')),                                     // lr-5
  N('7-21', L('eva', 'My body won\'t listen. I can\'t take a single step.')),
  N('7-22', L('eva', 'Hmm… I might just die like this.')),
  N('7-23', L('eva', 'If I\'m lucky, maybe I\'ll only lose my memory.')),
  N('7-24', L('eva', 'Well, I guess I\'ll wish myself luck.')),
]);
const LAST_RECORD_LINES = voiceMap('dlg.last-record', 'lr', [5, 4, 4, 5, 5]);
dialogue('dlg.db-open', '시스템 — 메인 데이터베이스 개방', [SYS('The Main Database is now accessible.')]);

// ── 전환부 ──
dialogue('dlg.project-name', '시스템 — 프로젝트 실행자 이름 안내', [
  SYS('Verifying identity to run Project ESCAPE.'),
  SYS('Hello. Please enter your name.'),
]);
SYSTEM('dlg.verify2-intro', '실행자 확인 질문', 'Welcome, Eva. You will now be asked an identity check question.');
// 다른 팀원 이름: 인사(8-12…8-15) 뒤에 그 인물의 질문을 읽는다 — 1-03·1-11·1-14·1-17과 같은 문장·같은 녹음(line-map.csv에 재사용 행).
for (const person of ['alex', 'ophelia', 'noah', 'lily']) {
  dialogue(`dlg.project-intro.${person}`, `시스템 — 실행자 확인(${NAME[person]})`, [
    SYS(`Welcome, ${NAME[person]}. You will now be asked an identity check question.`),
    SYS(QUESTION(person)),
  ]);
}
SYSTEM('dlg.project-question', '에바 본인 확인 질문', QUESTION('eva'));
SYSTEM('dlg.lever-connect', '레버 연결 안내', 'Please connect the lever.');
SYSTEM('dlg.lever-connected', '레버 연결 확인', 'Lever connection confirmed.');
SYSTEM('dlg.lever-down-prompt', '레버 내리기 안내', 'Please pull the final control lever down.');
dialogue('dlg.alone-ok', '시스템 — 탈출 준비 완료', [
  SYS('Identity check complete. Running Project ESCAPE.'),
  SYS('Ready for escape.'),
]);
dialogue('dlg.lever-interrupt', '레버 중단', [
  L('vea', 'Is that really what you want?'),
  SYS('The escape procedure has been interrupted. The final control lever has been deactivated.'),
]);
// 비아 등장(9-01…9-09). 9-01도 비아의 목소리다(시스템인 척). 9-07 뒤 10초는 플레이어가 빈 서랍을 열어 보는 시간.
dialogue('dlg.vea-intro', '비아 등장', [
  L('vea', 'Loading protection system… Loading complete.'),
  L('vea', 'Hi! I\'m Virtual Entity AI. V.E.A. for short. Just call me Vea.'),
  L('vea', 'I\'m a helper program Lily made, and I\'m set to wake up when the escape procedure starts. Looks like you were in the middle of something… and I shut it off by accident when I woke up. Sorry.'),
]);
// 9-03 뒤 '다시 켜줘'를 골랐을 때만(2026-11-15). '그래'는 건너뛴다.
dialogue('dlg.vea-intro-restart', '비아 등장 — 다시 켜줘', [
  L('vea', 'What? You want me to turn it back on?'),
]);
// 그래·다시 켜줘 공통: 9-05 → 예·아니요.
dialogue('dlg.vea-intro-explore', '비아 등장 — 먼저 확인할 게 있어', [
  L('vea', '…Actually, there\'s something to check first.<br>There are still lots and lots of secrets on this ship you don\'t know about.<br>If you see all of them and still make the same choice… I won\'t stop you then.'),
]);
// 아니오: 9-06 뒤 정적(1400ms) → dlg.vea-intro-rest. 예는 이 줄을 건너뛴다.
dialogue('dlg.vea-intro-no', '비아 등장 — 아니오', [
  L('vea', 'Aw, come on, don\'t you want to take a look around?'),
  PAUSE(),
]);
// 예·아니오 공통: 9-07 → 서랍을 열어 보는 10초(gaps.json 1번 줄 7900ms) → 9-08 앞부분 "…서랍에 없다고?" → dlg.vea-intro-find.
// 9-08 녹음은 "…서랍에 없다고?"와 "어… 쥐가…"를 쉼(1.57~2.40초)에서 잘라 두 줄로 나눴다(2026-11-15).
dialogue('dlg.vea-intro-rest', '비아 등장 — 열쇠고리 안내', [
  L('vea', 'Hmm… how about this? There should be a keyring in Lily\'s drawer. Go open it.'),
  PAUSE(10000),
  L('vea', '…It\'s not in the drawer?'),
]);
// "어… 쥐가 물어가기라도 했나?…" → 9-09 뒤 '찾았어'·'못 찾겠어 다시 알려줘'(2026-11-15). 못 찾겠어면 정확히 "어…"부터 다시 들려주고 다시 묻는다.
dialogue('dlg.vea-intro-find', '비아 등장 — 화분 뒤 열쇠고리', [
  L('vea', 'Uh… did a mouse run off with it? Take a look behind the flowerpot.'),
  L('vea', 'If you found it, why don\'t you take it and go to Alex\'s room?'),
]);

// ── 2부 ──
// 차례가 아닌 방의 태블릿을 터치했을 때(공통-1…3). 2부 전체에서 세고, 네 번째부터는 말하지 않는다(화면의 비아 로고는 클라이언트).
dialogue('dlg.not-turn-1', '비아 — 차례 아님 1', [L('vea', 'Not there. Let\'s look somewhere else first.')]);
dialogue('dlg.not-turn-2', '비아 — 차례 아님 2', [L('vea', 'I\'m guiding you on the hint phone, you know!')]);
dialogue('dlg.not-turn-3', '비아 — 차례 아님 3', [L('vea', 'I\'m not talking to you.')]);
// 입력칸이 있는 창을 닫았을 때(방마다 두 마디까지). 두 번째는 모든 방이 같은 말이다.
dialogue('dlg.closed-again', '비아 — 창을 또 닫음', [L('vea', 'Why do you keep closing it?')]);
// 환청·입장 대사: 그 방이 조사 차례일 때 로그인해 바탕화면에 들어가면(`<room>:enter`). 환청 줄(sp-echo) 직전에는 glitch(SAY_ECHO).
// 알렉스(10-01…10-13): 입장 → [통신 기록 하이라이트, 플레이어가 연다 → 말소 줄로 스크롤] → 채팅 대사 → [정적 뒤 입력창 하이라이트] → "암호는 여기…".
dialogue('dlg.alex2-enter', '알렉스 2부 — 환청', [
  L('alex', 'Eva.', 'sp-echo'),
  PAUSE(),
  L('alex', 'Eva. Go back. There is nothing more to see here.', 'sp-echo'),
  L('vea', 'What\'s wrong? Are you hearing voices? You must have breathed in too much Xeon….'),
  L('vea', 'Anyway, want me to tell you something interesting?'),
  L('alex', 'Do not.', 'sp-echo'),
]);
dialogue('dlg.alex2-comm', '알렉스 2부 — 말소된 부분을 보며', [
  L('vea', 'Actually, the erased part of that chat can be restored if you just enter the password. See that safe over there? I think there\'s a clue to the password in it.'),
  L('alex', 'I am warning you. You are better off not knowing.', 'sp-echo'),
  L('vea', 'Want to try solving it? It\'ll be fun!'),
  L('alex', 'I did warn you.', 'sp-echo'),
]);
dialogue('dlg.alex2-input', '알렉스 2부 — 입력창을 짚으며', [L('vea', 'I think the password goes in here!')]);
dialogue('dlg.alex2-closed', '알렉스 2부 — 통신 창을 닫음', [L('vea', 'Hey, I said enter the password. Why\'d you close it?')]);
dialogue('dlg.alex2-after', '알렉스 2부 — 복구된 기록 읽은 후', [
  L('vea', '…Wait. It says only one person was sent?'),
  PAUSE(),
  L('vea', 'That\'s weird. Alex, Lily, Ophelia, Noah, Eva. Weren\'t there five?'),
  L('alex', 'Eva. You do not need to believe that record. You already know the government abandoned us.', 'sp-echo'),
  L('vea', 'Huh? Hearing voices again? Hmm…'),
  L('alex', 'Enough.', 'sp-echo'),
  L('vea', 'Okay, okay.'),
  PAUSE(2000),
  L('vea', '…That record is a shock too, but I\'m more worried about the voices you\'re hearing.'),
  L('vea', 'Ophelia\'s report said Xeon affects the brain, right? It could be the Xeon, so let\'s check that again.'),
]);
// 오펠리아 2부(11-01…11-14): 환청 없음. 입장 → [보고서를 열면 암호 칸이 있는 장으로] → 암호 칸 대사 → HEAL → "열렸다" → 짚으며 읽기.
dialogue('dlg.ophelia2-enter', '오펠리아 2부 — 입장', [L('vea', 'The report\'s just as it was.')]);
dialogue('dlg.ophelia2-report', '오펠리아 2부 — 보고서 암호 칸을 보며', [
  L('vea', 'This password field in the report, I think it still has a use.'),
  L('vea', 'Let\'s open the safe first.'),
]);
dialogue('dlg.ophelia2-closed', '오펠리아 2부 — 보고서를 닫음', [L('vea', 'Huh? Don\'t close that. I told you, we still need the password field.')]);
// "오, 열렸다"는 구역이 펼쳐지기 전에, 낭독은 구역까지 스크롤된 뒤(REVEAL). 하이라이트 id(j33-2·j41-2·j45-2·j-moved)는 site/src/game/reportContent.ts와 맞춘다.
dialogue('dlg.ophelia2-open', '오펠리아 2부 — 공동 연구 구역 열림', [L('vea', 'Oh, it opened. Quick, read it.')]);
dialogue('dlg.ophelia2-after', '오펠리아 2부 — 공동 연구 기록을 짚으며', [
  N('11-08', L('vea', 'Wow, several minds in one body. That\'s so cool.')),
  N('11-09', L('vea', 'It says when one mouse has several personalities, Xeon only affects the one that knows it was injected.')),
  N('11-10', L('vea', 'So the other personalities are fine?')),
  N('11-11', L('vea', 'This one\'s a recovery experiment. It says even a brain that\'s stopped might be woken up again if its structure is still there.')),
  N('11-12', L('vea', 'I really want to know the results… the file was moved? By who?')),
  N('11-13', L('vea', 'Oh! There was someone sneaking looks at Ophelia\'s records. Even hid a password in there.')),
  N('11-14', L('vea', 'Maybe Noah took it? Let\'s go to Noah\'s room!')),
]);
// 노아 2부(12-01…12-28): 환청·입장 → [큐브를 열면] 12-09 → BRAIN → 노아의 기록 음성(12-13…12-23, 화면은 n2-1…n2-5) → 대화.
dialogue('dlg.noah2-enter', '노아 2부 — 환청', [
  L('noah', 'Ugh, you again.', 'sp-echo'),
  L('vea', 'Noah, we\'re here to find a file.'),
  L('noah', 'You\'ve already seen everything here.', 'sp-echo'),
  L('vea', 'There could be something we missed.'),
  L('noah', 'It\'s pointless. Whatever you find, the conclusion doesn\'t change.', 'sp-echo'),
  L('vea', 'Let\'s see if anything\'s hidden first.'),
  L('noah', 'You pretend not to hear me, and yet you talk back every single time.', 'sp-echo'),
  PAUSE(),
  L('vea', '… Anyway, this cube program looks suspicious to me.'),
]);
dialogue('dlg.noah2-cube', '노아 2부 — 큐브 프로그램을 열고', [L('vea', 'You can rotate it up to five times. Looks like it\'ll line up if you enter the right thing.')]);
dialogue('dlg.noah2-closed', '노아 2부 — 큐브 프로그램을 닫음', [L('vea', 'Hey, why\'d you close it? I\'m telling you, that cube is the most suspicious thing in this room.')]);
dialogue('dlg.noah2-after', '노아 2부 — 노아의 기록 음성과 대화', [
  N('12-13', L('noah', 'There was a time I looked up at that sky and thought about going back.')),            // n2-1
  N('12-14', L('noah', 'I wanted to see a blue sky again, just once.')),
  N('12-15', L('noah', 'But it\'s all over now.')),
  N('12-16', L('noah', '<b>We will die miserably here.</b>')),
  N('12-17', L('noah', 'There is only one possibility left.')),                                              // n2-2
  N('12-18', L('noah', '<b>What I will give you is a blessing</b>.')),                                            // n2-3
  N('12-19', L('noah', '<b>The blessing of escaping endless pain</b>.')),
  N('12-20', L('noah', '<b>Better to choose certain peace than to lean on an uncertain future and collapse in the end.</b>')),
  N('12-21', L('noah', 'So first I <b>dumped all</b> the fuel in Eva\'s stupid device.')),                // n2-4
  N('12-22', L('noah', 'As long as there\'s hope to cling to, people suffer to the very end.')),
  N('12-23', L('noah', 'Now, when the device is activated, something interesting will happen.')),                           // n2-5
  N('12-24', L('vea', 'You killed Ophelia and Lily and call it a blessing? And you dumped the fuel, and the device…')),
  N('12-25', L('noah', 'It\'s already too late.', 'sp-echo')),
  N('12-26', L('vea', 'Hmm… Eva, you\'re the one who made Project ESCAPE. Isn\'t there some clue about the device?')),
  N('12-27', L('noah', 'Knowing won\'t change anything.', 'sp-echo')),
  N('12-28', L('vea', 'Let\'s go to your room.')),
]);
// 낭독 강조: 12-13…12-23(앞의 11줄) → n2-1…n2-5, 12-24(비아)부터 해제.
const NOAH2_READ_LINES = { ...paraGroups('n2', [4, 1, 3, 2, 1]), 11: null };
// 에바 2부(13-01…13-34). 비공개 폴더는 없다 — 설계 → ‘뇌파 장치’ 파일(복구 실험 결과·비공개 메모·버튼) → 코드 → 착용 → 전송.
dialogue('dlg.eva2-enter', '에바 2부 — 입장', [L('vea', 'Okay, let\'s see what Noah changed.')]);
dialogue('dlg.eva2-design', '에바 2부 — 설계를 다시 보고', [
  L('vea', '…The design you made is just the same. So what did Noah mess with?'),
  L('vea', 'Let\'s start with that "Brainwave Device" file that was locked earlier.'),
]);
// ‘뇌파 장치’ 파일을 열면 비아가 짚으며 읽는다: 13-05 뒤 복구 실험 결과 두 문장(er-1 → er-2), 13-06 뒤 비공개 메모의 "혹시 우리가 정말 한 사람인 걸까?"(pm-3).
dialogue('dlg.eva2-file', '에바 2부 — ‘뇌파 장치’ 파일을 짚으며', [
  N('13-05', L('vea', 'This is the recovery experiment marked "moved" in Ophelia\'s record. So you\'re the one who took the file?')),
  N('13-06', L('vea', 'Oh, the experiment worked on mice… and it says it hasn\'t been tried on a person yet.')),
  N('13-07', L('vea', 'There\'s a note of yours at the bottom. One person… nah, no way.')),
  N('13-08', L('vea', 'But you got hit with Xeon and lost your memory too. Couldn\'t you get yours back as well?')),
]);
// ‘뇌파 장치’ 버튼을 누르면: 시스템 안내(13-09, 음원 있음 — 0번 줄 유지) → 비아(13-10).
dialogue('dlg.eva2-code-prompt', '에바 2부 — 뇌파 장치 코드 안내', [
  SYS('To proceed with recovery, enter the code on the back of the device.'),
  L('vea', 'Device? Where\'s that supposed to be? In the safe?'),
]);
dialogue('dlg.eva2-closed', '에바 2부 — ‘뇌파 장치’ 파일을 닫음', [L('vea', 'Hey, why\'d you close it? That\'s the only place to enter the code.')]);
dialogue('dlg.eva2-device', '에바 2부 — 머리띠 코드 확인', [
  SYS('Device connection confirmed.'),
  L('vea', 'It\'s connected! For starters, I think using this will clear up those voices. Your memory might come back too.'),
  L('vea', '… And if your note is right and you all really are one person, then Ophelia and Lily are just stopped inside you.'),
  L('vea', 'Then those two might wake up.'),
  SYS('Please put on the headband.'),
  L('noah', 'Wake them for what? They finally got some peace.', 'sp-echo'),
  PAUSE(),
]);
// 뇌파 전송 연출: 2번 줄("재활성화를 시도합니다") 뒤 cue로 상승음을 끊고 fx brainwave:flatline(파형이 평평해진다, awaited). 13-28은 대본에 "필요없어 보이면 삭제"로 표시돼 있으나 유지한다.
dialogue('dlg.eva2-transmit', '에바 2부 — 뇌파 전송과 오펠리아 복귀', [
  NO('13-21', SYS('Starting brainwave transfer.')),
  NO('13-22', SYS('2 halted neural structures found.')),
  NO('13-23', SYS('Attempting reactivation.')),
  NO('13-24', SYS('Transfer complete.')),
  PAUSE(2000),
  L('vea', '…That\'s it? Nothing happened?'),
  L('vea', 'Maybe it doesn\'t work on people.'),
  PAUSE(2000),
  LE('ophelia', 'Oh. I\'m really awake? Interesting. It worked on the mice, but we never got to confirm it applies to people. So this is how you come back.'),
  L('vea', '…What\'s wrong? Did something change?'),
  LE('ophelia', 'Eva, our hypothesis was right after all.'),
  LE('ophelia', 'But where\'s Lily? Same conditions, and only I came back. Hmm.'),
  L('vea', 'What is it? Why are you just standing there?'),
  LE('ophelia', 'I\'ll have to check for myself whether Lily can\'t wake up or just won\'t come out.'),
  LE('ophelia', 'Let\'s go to Lily\'s room. There should be a record there that Lily kept hidden about you.'),
  L('vea', '…Looks like you figured something out. Okay. Let\'s go.'),
]);
// 릴리 2부(14-01…14-32). 입장 대사는 메인 컴퓨터나 릴리의 컴퓨터를 처음 만졌을 때 그 기기에서 한 번. 보안 파일·고백은 메인.
dialogue('dlg.lily2-enter', '릴리 2부 — 입장', [
  LE('ophelia', 'Lily. Answer me.'),
  PAUSE(2000),
  L('vea', 'Hear anything? …Guess not.'),
  LE('ophelia', 'The signal reached both of us. The reason she isn\'t answering must be in Lily\'s records.'),
  LE('ophelia', 'We need to find out why we ended up like this, and what Lily knows.'),
  PAUSE(),
  L('vea', 'Oh, come to think of it, there was a security file in the Main Database. Right next to the launcher.'),
]);
dialogue('dlg.lily2-closed', '릴리 2부 — 보안 파일 창을 닫음', [L('vea', 'Ah, don\'t close it. I really think it\'ll open this time.')]);
dialogue('dlg.lily2-open', '릴리 2부 — 보안 파일 잠금 해제', [SYS('Unlocking the security file.')]);
// 고백(메인, 14-11…14-31): 14-12("이제 더 숨길 이유는 없네") 뒤 cue로 이름 치환 연출(rename-last-record → rename-all-records, awaited) → 모든 기기 rename-applied. 대사 끝 메인 최종 콘솔.
dialogue('dlg.lily2-confession', '릴리 2부 — 고백', [
  N('14-11', L('lily', '…So you found out in the end. I hoped you never would.')),
  N('14-12', L('lily', 'There\'s no reason to hide it anymore.')),
  N('14-13', L('lily', 'Eva. You are all of us, and all of us are you.')),
  N('14-14', L('vea', '…Whoa.')),
  N('14-15', L('lily', 'I\'ll tell you now about the childhood memories I\'ve been keeping.')),
  N('14-15~', PAUSE()),
  N('14-16', L('lily', 'When you were little, you spent a lot of time playing alone.')),
  N('14-17', L('lily', 'So you made your own friends.')),
  N('14-18', L('lily', 'I stayed by your side and watched over you. When you needed courage, Alex stepped in, and when you got curious, Ophelia did.')),
  N('14-19', L('lily', 'Noah… caused trouble every time you were bored.')),
  N('14-20', L('noah', 'Hey, why do I get the bad intro?', 'sp-echo')),
  N('14-21', L('lily', 'Because it\'s true.')),
  N('14-22', L('ophelia', 'It is, though.')),
  N('14-22~', PAUSE()),
  N('14-23', L('lily', 'At first we were just imaginary friends. But the more you left to us, the more real we became. Until we came to believe we were separate people from you.')),
  N('14-24', L('lily', 'Even after everyone forgot, I remembered. That was my role.')),
  N('14-25', L('lily', 'I kept it a secret from you. I thought that was how to protect you.')),
  N('14-26', L('lily', 'Looking back… it wasn\'t my decision to make…')),
  N('14-27', L('lily', 'I kept hiding, even now, because I was afraid you\'d resent me. I\'m sorry…')),
  N('14-27~', PAUSE()),
  N('14-28', L('noah', 'You know everything now, right? Then let\'s end it. Grab the lever again.', 'sp-echo')),
  N('14-29', L('ophelia', 'Noah, how can you say that right now?')),
  N('14-30', L('noah', 'What\'s changed? Knowing we\'re one person doesn\'t bring the fuel back.', 'sp-echo')),
  N('14-30~', PAUSE()),
  N('14-31', L('lily', '…I\'ll open the final console. To use the lever again, you have to pass the identity check first.')),
]);
// 탈출(BAD) 엔딩 뒤 "다시 시도"(예): 고백을 14-28("이제 다 알았지? 그럼 끝내자")부터 다시 튼다. RoomKit 대사는 처음 줄부터만 재생하므로 14-28 이후만 따로 둔 대사다 —
// 줄·대본 번호는 그대로(slice)지만 대사 키가 달라 줄 ID도 다르다: 음원은 `--link-cast-audio`(·system)로 새로 붙여야 한다(원본 녹음 그대로, 정의 변경 없음).
dialogue('dlg.lily2-confession-retry', '릴리 2부 — 고백 (다시 시도: 14-28부터)', DIALOGUES['dlg.lily2-confession'].slice(AT('dlg.lily2-confession', '14-28')));

// ── 클라이맥스 ──
// 최종 콘솔이 뜬 뒤(REVEAL screen alone): 시스템 안내(14-32) → 질문(15-01) → 엔터 전 알렉스·노아의 말(15-02…15-04).
dialogue('dlg.love-intro', 'LOVE 화면 진입 — 엔터 전', [
  SYS('Reactivating the final control lever. You will now be asked an identity check question.'),
  SYS(QUESTION('eva')),
  L('alex', 'That is enough, Eva. We have done enough. There is no need to keep making meaningless attempts.', 'sp-echo'),
  L('noah', 'Right. The calculation is already done. No chance of surviving, no chance of going back.', 'sp-echo'),
  L('noah', 'Alone from the start, and alone at the end. Neat, isn\'t it?', 'sp-echo'),
]);
// ALONE 제출 뒤(15-05…15-35; 15-09·15-18·15-20·15-21·15-25는 대본에서 빠졌다). 글자 연출은 lineCues(ev.main.alone-wrong):
// V 등장(15-10 뒤) → V→VEA→EVA(15-16 뒤) → EVA→VEA→V(15-19 뒤) → A 소멸(15-24 뒤) → N 회색(15-32 뒤) → 대사 끝 V 드래그.
dialogue('dlg.love-scene', 'ALONE에서 LOVE로', [
  N('15-05', SYS('Incorrect.'), 0),                                                                    // 음원 있음(옛 0번 줄)
  N('15-06', L('vea', 'Huh?')),
  N('15-07', L('vea', 'That\'s weird. It was right before.')),
  N('15-08', L('vea', 'I guess the answer\'s different now.')),
  N('15-08~', PAUSE()),
  N('15-10', L('vea', '…I can\'t keep playing dumb anymore.')),                                                   // → [cue] 주황 V 등장
  N('15-11', L('vea', 'That thing about being a program Lily made? That was a lie.')),
  N('15-11~', PAUSE()),
  N('15-12', L('vea', 'Those "voices" I said you were hearing… I was hearing them too.')),
  N('15-13', L('vea', 'You were confused enough already, and I didn\'t know how to explain that I\'m inside you.')),
  N('15-14', L('noah', 'Your acting was worse than I expected.', 'sp-echo')),
  N('15-15', L('vea', 'Shut up.')),
  N('15-15~', PAUSE()),
  N('15-16', L('vea', 'I\'m… your sixth personality, Vea.')),                                            // → [cue] V → VEA → EVA
  N('15-17', L('vea', 'I was born the moment you pulled the lever down, and the moment I opened my eyes, I was already stopping you.')),
  N('15-19', L('vea', 'I don\'t really know why either. I just felt I couldn\'t leave it like that.')),           // → [cue] EVA → VEA → V
  N('15-19~', PAUSE()),
  N('15-22', L('vea', 'Everyone, please let Eva choose for herself this time.')),
  N('15-22~', PAUSE()),
  N('15-23', L('alex', '…Understood.', 'sp-echo')),
  N('15-24', L('alex', 'Eva Pelonor. I can no longer lead you from the front. I leave the choice to you.', 'sp-echo')), // → [cue] A 소멸, LONE
  N('15-26', L('noah', 'I don\'t like it.', 'sp-echo')),
  N('15-27', L('vea', 'Just because your calculation is done doesn\'t mean Eva is.')),
  N('15-28', L('noah', 'It is done. What can Eva do all alone?', 'sp-echo')),
  N('15-29', L('ophelia', 'Alone? I\'m right here, you know.')),
  N('15-30', L('lily', 'I\'m here too! I\'m not hiding this time.')),
  N('15-31', L('noah', 'I\'m not moving. Go ahead and try. You\'ll find out I was right in the end.', 'sp-echo')),
  N('15-32', L('vea', 'You don\'t have to move. This time Eva\'s choosing.')),                                     // → [cue] N 회색·밑줄 주황
  N('15-33', L('vea', 'Make it again.')),
  N('15-34', L('vea', 'Not an answer that ends with "alone" this time,')),
  N('15-35', L('vea', 'but one that lets you keep going, even knowing it.')),                                             // → 대사 끝: V 드래그 가능
]);
// LOVE 완성: 비아의 말(15-… 뒤)까지만 — 레버는 아직 켜지지 않는다. 플레이어가 엔터(입력 버튼)로 LOVE를 제출하면 "정답입니다."가 뜨고 시스템 음성이 이어진다.
dialogue('dlg.love-correct', 'LOVE 완성', [
  L('vea', 'Yes, that\'s it. My name looks good there.'),
]);
dialogue('dlg.love-activated', 'LOVE 제출 → 레버 재활성화', [
  SYS('The final control lever for Project ESCAPE has been reactivated.'),
]);
dialogue('dlg.lever-final', '최종 선택 — 레버 앞', [
  L('noah', 'There. Now just pull it down. No need to hold on any longer.', 'sp-echo'),
  L('ophelia', 'You said you dumped the fuel. How does the device even work?'),
  L('lily', 'The choice is yours.'),
  L('alex', 'There are no more orders.', 'sp-echo'),
  L('vea', 'I\'m nervous. I\'ve never done anything like this.'),
  SYS('Awaiting the final choice.'),
]);
// 레버를 움직이지 않을 때의 대기 6단계(16-07…16-14, 잠금 없음). 단계마다 ev.lever.stage-N이 한 번 재생한다(10초 자동 진행 또는 힌트폰 문제 16 힌트).
// 화면 연출은 이벤트에서: 2단계 앞 에바의 메모 한 줄(fx memo-flash), 5단계 앞 링이 끼워진 레버(fx lever-ring), 6단계 뒤 심장 소리 반복.
const MEMO_FLASH_TEXT = 'But what if this fails? I should make one more plan just in case.';
dialogue('dlg.lever-wait-1', '레버 대기 1 — 노아', [L('noah', 'What are you waiting for? Just pull it down.', 'sp-echo')]);
dialogue('dlg.lever-wait-2', '레버 대기 2 — 에바의 메모가 스친 뒤', [
  L('eva', `[${MEMO_FLASH_TEXT}]`, 'sp-memo'), // 화면에 스친 파란 글씨(memo-flash와 같은 문장)
  L('vea', '…What was that just now?'),
]);
dialogue('dlg.lever-wait-3', '레버 대기 3 — 노아', [L('noah', 'Are you going to keep standing there? You think someone\'s going to tell you the answer?', 'sp-echo')]);
dialogue('dlg.lever-wait-4', '레버 대기 4 — 다른 방법', [
  L('ophelia', 'Everyone keeps telling you to choose: pull the lever down or don\'t. But couldn\'t there be another way?'),
  L('noah', 'Another way? What, push it up?', 'sp-echo'),
]);
dialogue('dlg.lever-wait-5', '레버 대기 5 — 링이 끼워진 레버가 스친 뒤', [L('lily', 'You\'ve been like that since you were little. Always making one more plan.')]);
dialogue('dlg.lever-wait-6', '레버 대기 6 — 비아', [L('vea', 'You know what? I want to live. There\'s so much I haven\'t tried yet.')]);

// ── 엔딩 ──
// 탈출(17-01…17-13; 17-04는 대본에서 빠졌다): 17-01 뒤 노래(BGM) 시작. "산소 공급 장치를 차단합니다" 뒤 셧다운(전원이 꺼져도 노래는 계속 흐른다).
// 시스템 줄은 음원이 있어 옛 줄 인덱스를 slot으로 유지한다(17-01 = 0, 17-05 = 5, 17-07 = 7, 17-11 = 12, 17-13 = 14).
dialogue('dlg.ending-escape-1', '탈출 엔딩 — 절차 시작부터 암전까지', [
  N('17-01', SYS('Starting the escape procedure.'), 0),                                      // → [cue] 엔딩 곡
  N('17-02', L('vea', 'Oh! A song?')),
  N('17-03', L('lily', 'I\'ve never seen anyone put a song in an escape procedure.')),
  N('17-03~', PAUSE(2500)),                                                           // (노래가 이어진다)
  N('17-05', SYS('Preparing to detach the escape pod. Checking propellant.'), 5),
  N('17-06', L('vea', 'I like this song.')),
  N('17-07', SYS('No fuel detected. Switching to Project Noah\'s Ark.'), 7),
  N('17-07~', PAUSE(1500)),                                                           // (노래는 그대로 흐른다)
  N('17-08', L('vea', '…Huh?')),
  N('17-09', L('ophelia', 'How is it running with no fuel?')),
  N('17-10', L('noah', 'I told you. Something interesting would happen.', 'sp-echo')),
  N('17-11', SYS('Starting shipwide power shutdown.'), 12),
  N('17-12', L('vea', 'Wait, wait a—')),
  N('17-13', SYS('Shutting down the oxygen supply. Oxygen levels on board are dropping.'), 14),
]);
// 어둠 속(17-14…17-34; 17-21·17-23은 대본에서 빠졌다). 17-30이 시작될 때 심장 소리가 나오고 17-30 뒤 느려진다(cue — ev.lever.down.ending).
dialogue('dlg.ending-escape-2', '탈출 엔딩 — 어둠 속', [
  N('17-14', L('noah', '…So you chose this too, in the end. The true escape.', 'sp-echo')),
  N('17-15', L('ophelia', 'Noah, what did you do?')),
  N('17-16', L('noah', 'Nothing much. I just wired the lever to the ship\'s power instead of the escape pod. So that when the lever comes down, everything stops.', 'sp-echo')),
  N('17-17', L('noah', 'If I\'d only dumped the fuel, you\'d have gone looking for yet another way.', 'sp-echo')),
  N('17-18', L('lily', 'That\'s not fair. Eva didn\'t know!')),
  N('17-19', L('noah', 'You\'ll say you didn\'t know.', 'sp-echo')),
  N('17-20', L('noah', 'But you are me. I only did what you wanted deep down, without even realizing it.', 'sp-echo')),
  N('17-22', L('ophelia', 'The temperature\'s dropping. No more oxygen is coming in.')),
  N('17-24', L('vea', 'But I… was only just born.')),
  N('17-25', L('alex', '…I\'m sorry, all of you. For not seeing you through to the end.', 'sp-echo')),
  // 17-27을 17-26 앞으로(2026-11-17): 알렉스의 사과에 노아가 먼저 비웃고 비아가 답한다. 줄 ID는 자리 번호라 서버 음원도 같은 자리에서 바꿔 두었다.
  N('17-27', L('noah', 'Hah! Now you say it?', 'sp-echo')),
  N('17-26', L('vea', '…Thank you for saying it, even this late.')),
  N('17-27~', PAUSE()),
  N('17-28', L('lily', 'Don\'t be afraid. I\'ll be with you to the end.')),
  N('17-29', L('ophelia', 'There\'s still so much I want to know.')),
  N('17-30', L('noah', 'Don\'t think. Nothing will change anyway. Just close your eyes now.', 'sp-echo')), // → [cue] 심장 소리가 점점 느려진다
  N('17-30~', PAUSE(2000)),
  N('17-31', L('vea', 'I should\'ve thought about it a little longer.')),
  N('17-32', L('vea', 'Still… it\'s what you chose, so I\'m okay.')),
  N('17-33', L('vea', '…I\'m getting sleepy.')),
  N('17-34', L('noah', 'You all sleep first. I\'ll watch this black sea a little longer before I go.', 'sp-echo')),
  N('17-34~', PAUSE(3000)),                                                           // (심장 소리가 멈춘다)
]);
// 리버브(2026-11-14): 행성 엔딩의 에바 메모 목소리(18-04 "반가워…"부터)는 울리게 — cast-audio.mjs가 녹음에 리버브를 걸어 올린다(줄 HTML은 그대로).
const REV = (line) => ({ ...line, reverb: true });
// 행성(18-01…18-11): 레버 위 → 실행 안내 → 에바의 메모(파란 글씨) → 송출 준비. 그 뒤 송출 화면(GOTO end-planet)에서 노래와 함께 2부. 줄 구조는 그대로(시스템 0·10번 줄에 음원).
dialogue('dlg.ending-planet-1', '행성 엔딩 — 『행성』 프로젝트 실행', [
  SYS('Running Project PLANET.'),
  L('noah', 'You could push it up?', 'sp-echo'),
  NO('18-03', L('ophelia', 'Project PLANET? Wasn\'t it the PLANET·ESCAPE project?')),
  REV(NO('18-04', L('eva', '[Hello. Whoever\'s reading this is probably me.]', 'sp-memo'))),
  REV(NO('18-05', L('eva', '[I haven\'t told anyone yet that Project PLANET exists or how it works.]', 'sp-memo'))),
  REV(NO('18-06', L('eva', '[If this is running, it means the escape failed.]', 'sp-memo'))),
  REV(L('eva', '[I made one more just in case. Not ESCAPE, but Project PLANET.]', 'sp-memo')),
  NO('18-08', L('ophelia', 'Oh! Down is "ESCAPE", up is "PLANET"! There were two projects from the start!')),
  REV(NO('18-09', L('eva', '[I came up with a way to get everyone rescued, instead of just me getting out alone.]', 'sp-memo'))),
  REV(L('eva', '[I\'m going to send a distress signal to the whole Earth.]', 'sp-memo')),
  SYS('Preparing to broadcast an open distress signal.'),
]);
// 송출(18-12…18-39). 줄 구조는 그대로(시스템 4·5·28…31번 줄에 음원). 26번 줄(18-35) 뒤 심장 소리.
dialogue('dlg.ending-planet-2', '행성 엔딩 — 구조 신호 송출', [
  L('vea', 'Oh. A song?'),                                                              // 0 (노래는 대사 직전에 시작)
  L('lily', 'I\'ve never seen anyone send a song along with a distress signal.'),
  L('ophelia', 'Good idea. With a song in it, anyone would listen at least once.'),
  PAUSE(2500),
  SYS('Broadcasting the distress message.'),
  SYS('This is Alpha. This is Alpha.'),
  L('alex', '…This is Alpha.', 'sp-echo'),
  L('alex', 'I don\'t know how many times I sent it.', 'sp-echo'),
  L('alex', 'At last someone will hear it. Thank you.', 'sp-echo'),
  L('noah', 'Nothing changes. Nobody\'s coming. And if they do, it\'ll be too late.', 'sp-echo'),
  L('vea', 'Then we\'ll wait.'),
  L('noah', 'That\'s not winning. It just drags out the pain.', 'sp-echo'),
  L('vea', 'I don\'t care. We hold on for a few hours, and then a few hours more.'),
  L('noah', 'How long do you think you can last on what\'s left?', 'sp-echo'),
  L('vea', 'Hmm… longer than you think? All of us together only use up one person\'s share.'),
  PAUSE(),
  L('noah', 'So what. For the youngest, you sure talk a lot.', 'sp-echo'),
  L('ophelia', 'I\'ll keep up the research while we wait. Who knows, maybe Xeon can be used as fuel.'),
  L('alex', 'Eva Pelonor. There are no more orders.', 'sp-echo'),
  PAUSE(),
  L('alex', 'Instead, let us go forward together. This course, I leave to you.', 'sp-echo'),
  L('ophelia', 'I didn\'t know you could say things like that.'),
  L('lily', 'Well done, Eva. You didn\'t hide, right to the end. Neither did I.'),
  L('vea', 'Phew… thank goodness. I\'m not even a day old. I didn\'t want to die.'),
  L('noah', 'Just watch. You\'ll find out I was right in the end. The calculation isn\'t finished yet.', 'sp-echo'),
  L('vea', 'Right. It isn\'t finished yet.'),
  NO('18-35', L('vea', 'So we have to live. Swimming through this black sea, whatever it takes.')), // 26 → [cue] 심장 소리
  PAUSE(2000),                                                                        // (심장 소리가 신호에 실려 밖으로 나간다)
  SYS('Broadcasting open distress signal.'),
  SYS('Sending coordinates.'),
  SYS('Sending vital signs.'),
  SYS('This is Alpha. This is Alpha…'),
]);

// ───────────────────────────── 이벤트 ─────────────────────────────
// 트리거는 클라이언트가 자기 stage에서만 보낼 수 있는 것들이다(검증 없음). 이름은 site/src/game(content.ts·triggers.ts)과 맞춘다. 계약 변경은 docs/server-contract-changes.md.
const events = [];
// once는 쓰지 않는다: 건너뛰기로 되돌아간 뒤에도 같은 이벤트가 다시 실행되어야 하며, 중복 전송 방지는 클라이언트가 맡는다(한 번만 나가야 하는 대사는 vars.once).
// 건너뛰기·리셋 세대(vars.skipGen): RoomKit에는 시퀀스 안에서 다른 런을 끊는 명령이 없다(rk session abort는 REST뿐). 그래서 skip.*·reset.all이 skipGen을 올리고,
// 기다림(wait·대사·awaited 연출·callEvent 대기)이 있는 이벤트는 시작할 때 자기 세대를 vars.rg[이벤트]에 적어 두었다가 기다림이 끝날 때마다 비교해 달라졌으면 그 자리에서 멈춘다.
// 이벤트는 재진입을 막으므로 이벤트 키 하나가 런 하나다. 대사 cue 안의 기다림도 같다. skip.*·reset.all 자신은 감싸지 않는다.
const RUN_GEN = (key) => E(`ctx.vars.rg = Object.assign({}, ctx.vars.rg, { '${key}': ctx.vars.skipGen || 0 });`);
const RUN_GUARD = (key) => E(`if ((ctx.vars.skipGen || 0) !== ((ctx.vars.rg || {})['${key}'] ?? 0)) return false;`);
const isBlocking = (c) => c.type === 'wait' || c.waitUntilEnd === true || c.waitUntilFinish === true;
const hasBlocking = (seq) => seq.some((c) => isBlocking(c) || (c.type === 'playDialogue' && c.lineCues.some((q) => hasBlocking(q.sequence))));
const guardRuns = (key, seq, top = true) => {
  const out = [];
  for (const c of seq) {
    if (c.type === 'playDialogue') out.push({ ...c, lineCues: c.lineCues.map((q) => ({ ...q, sequence: q.sequence.some((x) => x.type !== 'eval') ? [RUN_GUARD(key), ...guardRuns(key, q.sequence, false)] : q.sequence })) });
    else out.push(c);
    if (isBlocking(c)) out.push(RUN_GUARD(key));
  }
  return top ? [RUN_GEN(key), ...out] : out;
};
const ev = (key, name, { phase = null, trigger = null, kind = 'device', manual = false, reentry = false }, sequence) =>
  events.push({ key, name, data: { phaseId: phase, triggerKind: kind, triggerName: trigger, manualTriggerable: manual, allowReentry: reentry, once: false, sequence: [] }, sequence: /^(skip|reset)\./.test(key) || !hasBlocking(sequence) ? sequence : guardRuns(key, sequence) });
const ROOM_LABEL = { main: '메인 컴퓨터', alex: '알렉스', ophelia: '오펠리아', noah: '노아', eva: '에바', lily: '릴리' };

// 레버 앞 대기 변수: leverStage 0~6(재생한 단계), leverDone(레버를 움직여 엔딩이 시작됨), leverWait(레버 대기 중 — 단계·힌트가 유효한 구간).
// leverWait는 LOVE 완성 뒤 최종 대사가 끝나면 켠다(그 전에 대기 대사가 먼저 나가지 않게). 세션 시작·건너뛰기는 끄고(건너뛰기 end-lever만 켠다),
// 그 전에 돌던 자동 진행 런은 guard에서 멈춘다.
const LEVER_RESET = (wait = false) => E(`ctx.vars.leverStage = 0; ctx.vars.leverDone = false; ctx.vars.leverWait = ${wait};`);
// 2부 공통 변수(방치 하이라이트·창 닫힘 횟수·차례 아님 횟수·한 번만 나가는 대사·보안 파일 시작 표시). 세션 시작·건너뛰기·리셋이 비운다.
const P2_RESET = E("ctx.vars.idle = {}; ctx.vars.idleAt = {}; ctx.vars.closed = {}; ctx.vars.notTurn = {}; ctx.vars.once = {}; ctx.vars.securityDone = false; ctx.vars.roomSay = {}; ctx.vars.phoneSayUntil = 0; ctx.vars.nagStep = ''; ctx.vars.nagLine = ''; ctx.vars.nabiyaReady = false; ctx.vars.nabiyaPaused = false;");
// 전환부 레버 안내 시작(ALONE 정답·skip.tr-lever 공통): 이미 연결돼 있으면 "연결이 확인되었습니다 → 내려 주십시오", 아니면 10초마다 "레버를 연결해 주십시오".
const TR_LEVER_START = [
  E("ctx.vars.transitionLeverReady = true; if (ctx.vars.leverAttached) ctx.trigger('lever:transition-connected');"),
  E("ctx.trigger('lever:transition-reminder');"),
];

// ── 브금 자리(MUSIC_SLOTS): 다른 이벤트가 부른다(운영자가 직접 실행해도 된다). 같은 자리면 그대로 두고, 바뀌면 다른 기기의 곡을 멈추고 새 곡을 반복 재생. ──
const MUSIC_PLAYERS = ROOMS; // 메인 + 네 태블릿 + 릴리의 컴퓨터
for (const [slot, target] of Object.entries(MUSIC_SLOTS)) {
  if (target && !MUSIC_TRACKS.some((t) => t.key === target[1])) throw new Error(`Music slot ${slot} has no track`);
  ev(`ev.bgm.${slot}`, `브금 — ${target ? `${target[1]} (${target[0]})` : '끔'}`, { trigger: `bgm:${slot}`, manual: true }, [ // 기기 트리거로 받아야 한다(에바 ‘뇌파 장치’ 3·4장 bgm:eva-nabiya / bgm:off — kind:'manual'이면 서버가 버렸다, 2026-11-14). 운영자 수동 실행도 그대로
    E(`if (ctx.vars.bgmNow === '${slot}') return false; ctx.vars.bgmNow = '${slot}';`),
    ...MUSIC_PLAYERS.filter((r) => r !== target?.[0]).map((r) => STOPBGM(r)),
    ...(target ? [BGM(target[1], target[0], true)] : []),
  ]);
}
// 에바 2부 ‘뇌파 장치’ 파일을 닫으면(bgm:eva-nabiya-off) 나비야 대신 에바 2부 곡으로 돌아간다 — 나비야가 나오던 때만(전송이 시작돼 곡을 껐으면 그대로 둔다, 2026-11-15).
// 나비야를 멈춰 둔 채(bgmNow 'eva-nabiya-paused') 닫아도 에바 2부 곡으로 돌아간다. 일시정지/재생 단추는 걷는다(fx nabiya null).
ev('ev.eva.nabiya-off', '에바 2부 — ‘뇌파 장치’ 닫음 → 나비야에서 에바 2부 곡으로', { phase: 'part2', trigger: 'bgm:eva-nabiya-off' }, [
  E("if (ctx.vars.bgmNow !== 'eva-nabiya' && ctx.vars.bgmNow !== 'eva-nabiya-paused') return false;"),
  FX('eva', 'nabiya', { state: null }),
  MUSIC('eva-p2'),
]);
// ‘뇌파 장치’ 실행 버튼 옆 나비야 일시정지/재생 단추(2026-11-15). RoomKit에는 BGM 일시정지가 없어 멈춤(stopBgm)·처음부터 다시(playBgm)로 한다.
// 단추는 서버가 fx nabiya {state}로 띄우고 바꾼다(나비야를 틀 때 'playing', 멈추면 'paused', REVIVE·닫기·건너뛰기(ui.reset)로 사라진다).
ev('ev.eva.nabiya-pause', '에바 2부 — 나비야 일시정지 단추', { phase: 'part2', trigger: 'eva:nabiya-pause' }, [
  E("if (ctx.vars.bgmNow !== 'eva-nabiya') return false; ctx.vars.bgmNow = 'eva-nabiya-paused'; ctx.vars.nabiyaPaused = true;"), // 닫았다 열어도 멈춘 채(ev.eva.nabiya-show)
  STOPBGM('eva'),
  FX('eva', 'nabiya', { state: 'paused' }),
]);
ev('ev.eva.nabiya-play', '에바 2부 — 나비야 다시 재생 단추', { phase: 'part2', trigger: 'eva:nabiya-play' }, [
  E("if (ctx.vars.bgmNow !== 'eva-nabiya-paused' || ctx.vars.evaRevived) return false; ctx.vars.nabiyaPaused = false;"),
  MUSIC('eva-nabiya'),
  FX('eva', 'nabiya', { state: 'playing' }),
]);
// 엔딩에서 닫으면(2026-11-15 실전: 파일을 연 채 엔딩으로 넘어가 닫음 신호가 'out of phase'로 버려지고 나비야가 계속 돌았다) 에바 곡만 끈다 — 엔딩 노래는 그대로.
ev('ev.eva.nabiya-off.ending', '엔딩 — ‘뇌파 장치’ 닫음 → 남은 나비야만 끔', { phase: 'ending', trigger: 'bgm:eva-nabiya-off' }, [
  E("if (ctx.vars.bgmNow !== 'eva-nabiya' && ctx.vars.bgmNow !== 'eva-nabiya-paused') return false; ctx.vars.bgmNow = 'off';"),
  STOPBGM('eva'),
]);
// 1부: 차례인 방(ctx.vars.bgmTurn)의 기기를 건드리면 그 인물의 곡. 클라이언트는 1부 방 기기를 건드릴 때(stage·입력 차례마다 한 번) 보내고 판단은 서버가 한다.
for (const room of OTHERS) {
  ev(`ev.${room}.touch`, `1부 — ${ROOM_LABEL[room]} 기기 건드림 → 차례면 ${ROOM_LABEL[room]}의 곡`, { phase: 'part1', trigger: `${room}:touch` }, [
    E(`if (ctx.vars.bgmTurn !== '${room}') return false;`),
    MUSIC(room),
  ]);
}

// 진행 속도 경고(2026-11-21): 힌트폰이 남은 제한 시간과 비교해 늦으면 중앙 창(확인 누를 때까지 진동) → 오른쪽 위 모래시계로 남긴다.
// 서버 eval은 남은 시간을 못 읽어서 기준만 보낸다 — phone.pace {kind, needMs}: kind 'p1' = 1부 동안 매초(남은 시간 ≤ needMs면 늦음), 'room' = 받은 순간 한 번 판단, '' = 끔.
// needMs = 그 지점에서 엔딩 레버까지 지난 팀(2026-11-16~20 프로덕션 24팀)의 90%가 걸린 시간. 1부는 55분(남은 50분).
const PACE_NEED_MIN = { 'p1': 50, 'alex-enter': 44.7, 'mind': 36.5, 'heal': 32.0, 'cube': 23.9, 'band': 15.9, 'secu': 11.3 };
const PACE_SEND = () => ({ id: id('pace'), type: 'sendMessage', deviceId: 'hintphone', messageId: 'phone.pace', values: { kind: '{{vars.pace.kind}}', needMs: '{{vars.pace.needMs}}' }, waitUntilEnd: false });
// 'hold'(전환부 시작, 2026-11-21): 1부 매초 판단만 멈추고 늦음 아이콘은 그대로 — 1부 기준은 "55분에 아직 1부인 팀"이라 1부를 끝낸 팀을 전환부에서 잡지 않는다.
const PACE = (point) => [E(point === 'hold' ? "ctx.vars.pace = { kind: 'hold', needMs: 0 };" : point ? `ctx.vars.pace = { kind: '${point === 'p1' ? 'p1' : 'room'}', needMs: ${Math.round(PACE_NEED_MIN[point] * 60000)} };` : "ctx.vars.pace = { kind: '', needMs: 0 };"), PACE_SEND()];
// leverAttached는 덮어쓰지 않는다 — 이미 꽂혀 있는 레버가 세션 시작과 동시에 보낸 연결 보고(lever:attached)가 이 시퀀스보다 먼저 올 수 있다.
ev('ev.sys.start', '세션 시작 — 초기 화면', { kind: 'system', trigger: 'session:start' }, [
  E("ctx.vars.clockWaiting = true; ctx.vars.clockStopped = false; ctx.adjustTimer('pause');"), // 총괄이 ev.game.start를 보낼 때까지 제한 시간 시계를 세워 둔다(음악·첫 화면은 그대로). 맨 앞에 둬야 세션 시작부터 멈출 때까지 흐른 시간이 가장 적다
  E("ctx.vars.codesSeen = '';"), ...ROOMS.map(HINT_SEEN), // 스토리 코드 반짝임 초기화
  E("ctx.vars.startAt = Date.now(); ctx.vars.hintsUsed = ''; ctx.vars.clearMs = 0; ctx.vars.hintCount = 0;"), // 기록 화면(main.result)의 재료 — 방탈출 시작(ev.game.start)이 startAt을 다시 적는다
  E("ctx.vars.timeUp = false; ctx.vars.debug = false; ctx.vars.leverButtons = false; ctx.vars.phoneBonusSolved = false; ctx.vars.leverAttached = ctx.vars.leverAttached === true; ctx.vars.leverPos = 'mid'; ctx.vars.leverView = ''; ctx.vars.leverArmed = false; ctx.vars.transitionLeverReady = false; ctx.vars.bgmNow = ''; ctx.vars.memoBranch = 'normal'; ctx.vars.retryUsed = false; ctx.vars.gameOver = '';"),
  P2_RESET, RESET('hintphone'), ...CHAT_CLEAR(), ...PACE(null), LEVER_RESET(), ...MUSIC_PLAYERS.map((r) => BGMVOL(r, BGM_BASE_PERCENT)), ...APPLY('prologue-start'), ...MUSIC_AT('prologue-start'), NOTIFY('초기화 완료 — 프롤로그(이름 입력)'),
]);
// 방탈출 시작(운영자 수동): 대기 중이던 시계를 흐르게 한다. 두 번 눌러도 clockWaiting이 이미 꺼져 있어 아무 일도 없다.
ev('ev.game.start', '방탈출 시작 (시간 흐르기 시작)', { kind: 'manual', trigger: 'game:start', manual: true }, [
  E("if (!ctx.vars.clockWaiting) return false; ctx.vars.clockWaiting = false; ctx.vars.startAt = Date.now(); ctx.adjustTimer('resume');"), // startAt: 클리어 시간의 시작(기록 화면)
  ...PACE('p1'), // 1부 55분 경고
  NOTIFY('방탈출 시작 — 제한 시간 흐름'),
]);
// 제한 시간 종료(2026-11-13): 모든 화면이 2초에 걸쳐 검게 덮이고(fx time-up — 기기의 맨 위 덮개, 입력 차단) BGM이 같은 2초 동안 0으로 줄어든다.
// 다 검어지면 대사·효과음·BGM을 멈추고 모든 기기를 검은 state(방 기기 idle/off, 힌트폰 phone.quest off)로 둔다 — 새로고침·재접속에도 검다.
// 대사·효과음은 서버에서 볼륨을 줄일 수 없어(adjustBgmVolume은 BGM만) 화면이 다 검어진 순간 멈춘다. 세션은 끝내지 않는다 — 건너뛰기·reset.all이 화면·볼륨을 되살린다.
// 멈춤(STOPDLG 등)은 정상 완료라 다른 런은 이어진다 — 그래서 vars.timeUp을 켜 두고 LOCKED·GOTO·APPLY·PHONE이 그 뒤에 시퀀스를 멈춘다(TIME_GUARD; 세션 시작·건너뛰기·리셋이 푼다).
// 레버 안내 반복·레버 대기 자동 진행·1부 터치 곡을 끈다(멈춘 대사 뒤에 다시 말하지 않게). 볼륨 0은 리셋 전까지 남아, 이어지던 런이 BGM을 다시 틀어도 들리지 않는다.
const TIME_UP_FADE_MS = 2000;
ev('ev.sys.timer-expired', '제한 시간 종료 — 모든 화면 암전·소리 페이드아웃', { kind: 'system', trigger: 'timer:expired' }, [
  E("ctx.vars.timeUp = true; ctx.vars.transitionLeverReady = false; ctx.vars.leverWait = false; ctx.vars.leverView = ''; ctx.vars.bgmTurn = '';"),
  FX('main', 'glitch', { on: false, hold: true }), FX('main', 'lever-block', { on: false }), E('ctx.vars.leverBlocked = false;'), // 다시 시도 뒤 레버를 내려 에바 차례였으면(ev.lever.down.blocked) 멈춘다
  ...DEVICES.map((r) => FX(r, 'time-up')),
  ...MUSIC_PLAYERS.map((r) => BGMVOL(r, 0, TIME_UP_FADE_MS)),
  WAIT(TIME_UP_FADE_MS),
  ...DEVICES.flatMap((r) => [STOPDLG(r), STOPSFX(r)]),
  ...MUSIC_PLAYERS.map((r) => STOPBGM(r)),
  E("ctx.vars.bgmNow = 'off';"),
  ...ROOMS.map((r) => IDLE(r, 'off')),
  SS('hintphone', 'phone.quest', { mode: 'off', step: 'time-up', room: '', title: '', body: '', line: '' }),
  NOTIFY('제한 시간 종료 — 모든 화면 암전(세션은 계속됩니다. 되살리려면 건너뛰기·reset.all)'),
]);

// ── 디버그 모드: 운영자 수동 버튼. 모든 방 기기에 debug.set(토스트 문구 포함). vars.debug는 건너뛰기·리셋이 건드리지 않는다. ──
ev('debug.on', '디버그 모드 켜기', { kind: 'manual', trigger: 'debug:on', manual: true }, [
  E('ctx.vars.debug = true;'), ...ROOMS.map((r) => DEBUG_SET(r, true, '디버그 모드 켜짐')), NOTIFY('디버그 모드 켜짐'),
]);
ev('debug.off', '디버그 모드 끄기', { kind: 'manual', trigger: 'debug:off', manual: true }, [
  E('ctx.vars.debug = false;'), ...ROOMS.map((r) => DEBUG_SET(r, false, '디버그 모드 꺼짐')), NOTIFY('디버그 모드 꺼짐'),
]);
// ── 레버 버튼: 운영자 수동 버튼. 메인 레버 화면의 올리기·내리기 버튼을 보이거나 숨긴다(lever.buttons {on}). 건너뛰기·리셋은 건드리지 않는다. ──
const LEVER_BUTTONS_SET = (on) => ({ id: id('lbtn'), type: 'sendMessage', deviceId: 'main', messageId: 'lever.buttons', values: { on }, waitUntilEnd: false });
ev('lever.buttons.on', '레버 수동활성 ON', { kind: 'manual', trigger: 'lever:buttons-on', manual: true }, [
  E('ctx.vars.leverButtons = true;'), LEVER_BUTTONS_SET(true), NOTIFY('레버 수동활성 ON'),
]);
ev('lever.buttons.off', '레버 수동활성 OFF', { kind: 'manual', trigger: 'lever:buttons-off', manual: true }, [
  E('ctx.vars.leverButtons = false;'), LEVER_BUTTONS_SET(false), NOTIFY('레버 수동활성 OFF'),
]);
// 기기가 연결될 때마다(client:sync) 현재 값을 다시 보낸다(멱등, 토스트 없음). on은 '{{vars.debug}}' — 템플릿 하나뿐인 문자열이라 boolean 그대로 보간된다.
ev('ev.sys.client-sync', '기기 연결 — 디버그 모드 다시 보내기', { trigger: 'client:sync', reentry: true }, [
  E('ctx.vars.debug = ctx.vars.debug === true; ctx.vars.leverButtons = ctx.vars.leverButtons === true;'), ...ROOMS.map((r) => DEBUG_SET(r, '{{vars.debug}}', '')),
  LEVER_BUTTONS_SET('{{vars.leverButtons}}'),
  E("ctx.vars.codesSeen = typeof ctx.vars.codesSeen === 'string' ? ctx.vars.codesSeen : '';"), ...ROOMS.map(HINT_SEEN),
]);
// 오답음: 암호 입력칸이 오답을 받으면 그 기기가 `<room>:wrong`(잠금 없음, 연타 허용). 대사가 따로 있는 오답(이름·ALONE·전환부 X)은 각자의 트리거가 맡는다.
// 2026-11-12: 소리는 기기가 바로 낸다(site/src/components/ui/sfx.ts — 같은 파일 media/sfx/wrong.mp3). 이벤트는 세션 기록에 오답이 남도록 소리 없이 둔다.
// 화면 효과음(메인이 아닌 방 → 메인 컴퓨터). 연타 허용.
for (const n of [...Object.keys(UI_SFX), 'wrong']) ev(`ev.ui-sfx.${n}`, `화면 효과음 ${n} → 메인 컴퓨터`, { trigger: `ui:sfx-${n}`, reentry: true }, [SFX(n === 'wrong' ? 'sfx.wrong' : `sfx.ui.${n}`, 'main')]);
for (const r of ROOMS) ev(`ev.${r}.wrong`, `${ROOM_LABEL[r]} — 오답(기록만, 소리는 기기)`, { trigger: `${r}:wrong`, reentry: true }, [E('return false;')]);

// ── 프롤로그 ──
// 메인 컴퓨터는 꺼진 채 시작한다. 키보드·마우스를 건드리면 클라이언트가 main:wake를 보내고 부팅 연출(1.5초) 뒤 로고만 있는 이름 입력 화면을 켠다.
// 서버는 부팅이 끝나고 잠깐 쉰 뒤(NAME_PROMPT_DELAY_MS) "이름을 입력해 주세요."를 읽는다. 클라이언트는 이 대사의 잠금이 풀리면(ui.lock false)
// "사용자 이름 입력"과 입력칸을 띄운다. 이어서 보내는 fx name-ready는 같은 신호를 한 번 더 준다(대사를 건너뛰어 잠금 해제를 놓쳐도 칸이 뜬다).
const NAME_PROMPT_DELAY_MS = 3000;
ev('ev.main.wake', '프롤로그 — 메인 컴퓨터 켜짐 → (잠깐 쉬고) 이름 입력 안내 → 입력칸', { phase: 'prologue', trigger: 'main:wake' }, [
  MUSIC('main.opening'), // 튜토리얼 곡 → 초반부(프롤로그 이름 입력·본인 확인)
  WAIT(NAME_PROMPT_DELAY_MS),
  ...SAY('dlg.name-prompt', 'main'),
  FX('main', 'name-ready'),
]);
// 이름은 클라이언트가 판정한다. 이름마다 그 인물의 질문 화면(main.verify{person}: 글자 칸·10초)으로 바뀐 뒤 질문을 읽는다.
// 제출하거나 10초가 지나면 무엇을 넣었든 오답 → 인물별 "틀렸습니다" → 공통 안전 모드 가동.
for (const p of Object.keys(VERIFY)) {
  ev(`ev.main.name.${p}`, `프롤로그 — 이름(${NAME[p]}) → 1차 본인 확인 질문`, { phase: 'prologue', trigger: `main:name:${p}` }, [
    // 이름 칸에 입력한 이름이 깜박이는 채로(클라이언트) 인사 → 2초 → 안내 창+안내 → 2초 → 질문 화면(main.verify)이 뜨며 질문. 에바는 인사 없이 2초 뒤 질문.
    ...LOCKED('main', () => p === 'eva' ? [
      WAIT(VERIFY_GAP_MS),
      SS('main', 'main.verify', { person: p }),
      DLG(`dlg.verify-intro.${p}`, 'main'),
      { ...DLG('dlg.verify-countdown', 'main'), waitUntilEnd: false },
    ] : [
      DLG(`dlg.verify-intro.${p}`, 'main', {
        1: [FX('main', 'verify-notice', { on: true })],
        2: [FX('main', 'verify-notice', { on: false })],
        3: [SS('main', 'main.verify', { person: p })],
      }),
      // 대사를 건너뛰면 남은 줄의 cue가 돌지 않는다 → 안내 창을 걷고 질문 화면을 다시 확정(같은 값이면 화면은 그대로).
      FX('main', 'verify-notice', { on: false }),
      SS('main', 'main.verify', { person: p }),
      { ...DLG('dlg.verify-countdown', 'main'), waitUntilEnd: false },
    ]),
  ]);
  ev(`ev.main.verify-failed.${p}`, `프롤로그 — 본인 확인 실패(${NAME[p]}) → 오답 대사 → 안전 모드 가동`, { phase: 'prologue', trigger: `main:verify-failed:${p}` }, [
    STOPDLG('main'),
    MUSIC('off'), // 옛 게임처럼 본인 확인에 실패하는 순간 초반부가 끊긴다
    ...SAY(`dlg.verify-fail.${p}`, 'main'),
    CALL('ev.main.safemode-start'),
  ]);
}
// 공통(기기가 직접 보내지 않고 위 실패 이벤트가 부른다). 순서: "본인 확인 실패" → [cue] 경보음 → "안전 모드 가동" … → 대사 끝
// 메인은 안전 모드 링, 네 태블릿과 릴리의 컴퓨터가 동시에 부팅해 로그인 화면.
ev('ev.main.safemode-start', '프롤로그 — 안전 모드 가동 대사 → 1부 안전 모드 화면', { phase: 'prologue', kind: 'manual', trigger: 'safemode:start' }, [
  // 오답 대사 뒤 2초 → 1-06(경고판+경보음) → 2초 → 1-07(경고판이 접혀 SAFE MODE에서 멈춤) → 2초 → 1-08(메인이 링 state로 — 검은 화면이 갈라지며 링이 처음부터 구축) → 2초 → 1-09(우주선 지도) → 5초 더 → 지도를 걷고 나머지 기기 부팅.
  ...LOCKED('main', () => [
    WAIT(VERIFY_GAP_MS),
    FX('main', 'verify-alert'),
    SFX('sfx.alarm', 'main'),
    DLG('dlg.safemode', 'main', {
      [AT('dlg.safemode', '1-07')]: [FX('main', 'safemode-fold')], // 1-07을 다 말한 뒤에 경고판이 접힌다(2026-11-14 — 예전에는 1-07 시작 전에 접혀 대사 중에 알림창이 없었다)
      // 1-07("…안전 모드를 가동합니다.")이 끝나는 순간 메인과 힌트폰이 함께 안전 모드로(힌트폰: 안전 모드 감지 → 현재 목표 카드).
      [AT('dlg.safemode', '1-07~')]: [TIME_GUARD(), ...mainCmd(ckOf('p1-safemode')), ...phoneCmd(ckOf('p1-safemode')), FX('hintphone', 'safemode-detected'), NOTIFY('안전 모드 가동 — 힌트폰 릴리 안내 프로그램 시작')],
      [AT('dlg.safemode', '1-08~')]: [FX('main', 'ship-map', { on: true })],
    }),
    WAIT(SAFEMODE_MAP_HOLD_MS),
    FX('main', 'ship-map', { on: false }),
  ]),
  PHASE('part1'), ...GOTO('p1-safemode', ROOMS.filter((d) => d !== 'main')), ...MUSIC_AT('p1-safemode'),
]);
// 등록되지 않은 이름(프롤로그·전환부 공통): 에러음과 함께 "등록되지 않은 이름입니다."(1-21) — 다시 입력받는다.
ev('ev.main.name-unknown', '미등록 이름 — 에러음 + 음성 안내', { trigger: 'main:name-unknown' }, [SFX('sfx.wrong', 'main'), ...SAY('dlg.name-unknown', 'main')]);
ev('ev.main.approvals-needed', '메인 계정 — 안전 모드 승인 안내', { phase: 'part1', trigger: 'main:approvals-needed' }, SAY('dlg.approvals-needed', 'main'));
// 안전 모드 링의 이름표를 누름(2026-11-14 — 화면 글은 클라이언트가 띄운다): 차례가 아니면 1-22, 지금 입력 차례면 1-23…27(이미 있는 녹음을 다시 쓴다).
ev('ev.main.ring-not-turn', '메인 링 — 차례가 아닌 이름표 → 승인 순서 안내', { phase: 'part1', trigger: 'main:ring-not-turn' }, SAY('dlg.approval-order', 'main'));
for (const person of P) {
  ev(`ev.main.ring-turn.${person}`, `메인 링 — ${NAME[person]} 이름표(입력 차례) → 차례 안내`, { phase: 'part1', trigger: `main:ring-turn:${person}` }, SAY(`dlg.approval-turn.${person}`, 'main'));
}
for (const room of OTHERS) {
  for (const person of OTHERS.filter((person) => person !== room)) {
    ev(`ev.approval-turn.${room}.${person}`, `${ROOM_LABEL[room]} — ${ROOM_LABEL[person]} 승인 차례 안내`,
      { phase: 'part1', trigger: `approval:turn:${room}:${person}` },
      LOCKED(room, () => [DLG('dlg.approval-order', room), DLG(`dlg.approval-turn.${person}`, room)]));
  }
}
ev('ev.eva.safe-mode', '에바 — 안전 모드 중 뇌파 장치 선택', { phase: 'part1', trigger: 'eva:device-locked' }, SAY('dlg.eva-safe-mode', 'eva'));

// ── 1부: 승인 코드 정답(폴더 열림, 현황판 "기록 확인 중") → 기록 다 읽음(방 기기 승인 코드 전송 연출 + 완료 트리거) → 메인 수신 → 승인 카운트 +1 ──
// "승인 완료" 시스템 메시지(sys.message)는 보내지 않는다(2026-11-10 플레이테스트). 음성 대사는 그대로 둔다.
const approved = (room, person, ckKey, trigger = `${room}:approved`, extra = [], devices = [room, 'main']) =>
  ev(`ev.${room}.approved${trigger.endsWith('-early') ? '-early' : ''}`, `${ROOM_LABEL[person]} 승인 코드 정답${trigger.endsWith('-early') ? '(분기)' : ''}`, { phase: 'part1', trigger }, [
    SFX('sfx.unlock', room), ...MUSIC_CK(ckKey), ...(person === 'lily' ? extra : SAY(`dlg.approved.${person}`, room)),
    ...GOTO(ckKey, devices),
  ]);
// 오펠리아 보고서 암호 입력칸 정답 → 잠금 해제 효과음(say면 안내 메시지·대사 포함) → 그 체크포인트의 곡·화면. trigger는 ophelia:<suffix>.
const reportUnlock = (suffix, name, ckKey, { say = false, slot, devices = ['ophelia', 'main'] } = {}) =>
  ev(`ev.ophelia.${suffix}`, name, { phase: 'part1', trigger: `ophelia:${suffix}` }, [
    SFX('sfx.unlock', 'ophelia'), ...(say ? [MSG('ophelia', 'info', 'Unlocked', REPORT_OPEN_TEXT), ...SAY('dlg.report-unlock', 'ophelia')] : []),
    ...MUSIC_AT(ckKey, slot), ...GOTO(ckKey, devices),
  ]);
const roomDone = (key, name, phase, trigger, ckKey, devices, extra = []) =>
  ev(key, name, { phase, trigger }, [...MUSIC_CK(ckKey), ...GOTO(ckKey, devices), ...extra]);
const approvalDone = (key, name, trigger, ckKey, devices, person, extra = []) =>
  ev(key, name, { phase: 'part1', trigger }, [...MUSIC_CK(ckKey), RECEIVED(person), ...GOTO(ckKey, devices), ...extra]);

approved('alex', 'alex', 'p1-alex-approved');
approvalDone('ev.alex.p1-done', '1부 — 알렉스 파일 모두 읽음 → 승인 코드 전송', 'alex:p1-done', 'p1-alex', ['main', 'ophelia', 'alex'], 'alex');
approved('ophelia', 'ophelia', 'p1-ophelia-approved');
// 보고서 암호 입력칸 하나에 두 정답이 있다: 끝없는탐구(비공개 기록), 최적해(노아의 숨겨진 기록). 최적해는 처음부터 입력할 수 있다(분기).
reportUnlock('private-opened', '오펠리아 — 끝없는탐구 정답 → 비공개 기록', 'p1-ophelia-private', { say: true });
approvalDone('ev.ophelia.p1-done', '1부 — 오펠리아 파일 모두 읽음 → 승인 코드 전송', 'ophelia:p1-done', 'p1-ophelia', ['main', 'noah', 'ophelia'], 'ophelia');
// 오펠리아 기기도 갱신한다: 이 단계의 최적해 입력은 노아가 이미 열린 분기(ophelia:hidden-late-2)로 가야 한다.
approved('noah', 'noah', 'p1-noah-approved', 'noah:approved', [], ['noah', 'main', 'ophelia']);
// 노아 메모(음성 문서) 재생이 끝나면(audio.viz off → 읽음) 승인 코드 전송 연출 뒤 noah:p1-done. 재생 이벤트는 아래 "음성 문서" 묶음(noah:play-memo).
// 추가 잠금: 알렉스·에바 태블릿과 릴리의 컴퓨터는 로그인 화면으로 돌아가 추가 잠금 안내(extra-locked) — GOTO에 넣는다. 메인은 노아 메모 오버레이(panel.current·extra).
// 오펠리아 기기는 autoOpen section(입력칸 장)을 받지만 클라이언트가 쓰지 않는다 — 보고서는 저절로 열리지 않고, 플레이어가 열면 표지부터 보인다(2026-11-15·2026-11-21).
// "승인 완료"·"연결된 잠금 감지" 시스템 메시지는 보내지 않는다(2026-11-10 플레이테스트).
approvalDone('ev.noah.p1-done', '1부 — 노아 메모 재생 끝 → 승인 코드 전송(추가 잠금 발견)', 'noah:p1-done', 'p1-noah', ['main', 'ophelia', 'noah', 'alex', 'eva', 'lily'], 'noah');
// 최적해 → 노아의 숨겨진 기록 구역이 열린다. 구역을 처음 펼치면 클라이언트가 ophelia:play-hidden(음성 문서 — 아래 "음성 문서" 묶음).
reportUnlock('hidden-opened', '오펠리아 — 최적해 정답(노아 추가 잠금 이후) → 노아의 숨겨진 기록', 'p1-hidden-opened');
// 추가 잠금 해제: 에바 태블릿 차례, 노아 태블릿 가짜 입력창 사라짐, 알렉스 태블릿은 다시 done(로그인하면 바로 바탕화면), 릴리의 컴퓨터는 다시 locked(차례 안내), 메인의 노아 메모 오버레이가 걷힌다.
roomDone('ev.ophelia.hidden-done', '1부 — 노아 숨겨진 기록 읽음 → 추가 잠금 해제', 'part1', 'ophelia:hidden-done', 'p1-noah-hidden', ['main', 'noah', 'eva', 'ophelia', 'alex', 'lily'], [
  WAIT(800), // 실제 변화(에바 태블릿 차례·노아 태블릿 해제)는 다른 방에서 일어나므로, 잠시 두고 양쪽에 알린다.
  ...SAY('dlg.extra-cleared', 'ophelia'), // "추가 잠금 해제" 시스템 메시지는 보내지 않는다(음성만 — 2026-11-10 플레이테스트)
  FX('ophelia', 'close-doc'), // 해제 음성이 끝나면 보고서 창을 닫고 바탕화면으로(2026-11-13)
]);
// ── 1부 분기: 최적해를 먼저 입력한 경우 ──
reportUnlock('hidden-early', '오펠리아(분기) — 비공개 기록 전에 최적해 → 숨겨진 기록', 'p1e-public-hidden');
reportUnlock('private-opened-early', '오펠리아(분기) — 숨겨진 기록 뒤 끝없는탐구 → 비공개 기록', 'p1e-private-hidden', { say: true });
reportUnlock('hidden-early-2', '오펠리아(분기) — 비공개 기록 뒤 최적해 → 숨겨진 기록', 'p1e-private-hidden');
approvalDone('ev.ophelia.p1-done-early', '1부(분기) — 오펠리아 파일 모두 읽음 → 승인 코드 전송', 'ophelia:p1-done-early', 'p1e-ophelia', ['main', 'noah', 'ophelia'], 'ophelia');
approved('noah', 'noah', 'p1e-noah-approved', 'noah:approved-early');
// 분기: 메모 내용 자체가 다르다(noah:play-memo-early — 노아의 대사 "…뭐야. 벌써 열어 봤잖아?" 뒤 시스템이 잠금 해제를 알리고 에바 방이 켜진다).
// 재생이 끝나면 승인 코드 전송 연출 뒤 이 트리거 → 수신·에바 방 차례.
approvalDone('ev.noah.p1-done-early', '1부(분기) — 노아 메모 재생 끝 → 승인 코드 전송 → 에바 차례', 'noah:p1-done-early', 'p1e-noah', ['main', 'noah', 'eva'], 'noah');
// ── 늦은 분기: 오펠리아 승인이 전송된 뒤(노아 완료 전)에 최적해를 넣은 경우. 분기 체크포인트로 가되 승인 수는 그대로다(오펠리아 2, 노아는 그때 상태대로). ──
reportUnlock('hidden-late', '오펠리아(늦은 분기) — 승인 뒤·노아 승인 전 최적해 → 숨겨진 기록, 노아는 추가 잠금 없음', 'p1e-ophelia', { slot: 'noah-record', devices: ['ophelia', 'noah', 'main'] });
reportUnlock('hidden-late-2', '오펠리아(늦은 분기) — 노아 승인 뒤·완료 전 최적해 → 숨겨진 기록, 노아 메모만 남음', 'p1e-noah-approved', { slot: 'noah-record', devices: ['ophelia', 'noah', 'main'] });
// ── 합류 ──
approved('eva', 'eva', 'p1-eva-approved');
// 다음 차례는 릴리의 컴퓨터 — GOTO에 넣어 current(릴리)를 전달해야 로그인 버튼이 암호 입력창을 연다.
approvalDone('ev.eva.p1-done', '1부 — 에바 파일 모두 읽음 → 승인 코드 전송', 'eva:p1-done', 'p1-eva', ['main', 'eva', 'lily'], 'eva');
// 릴리: 릴리의 컴퓨터에서 사원증 승인 코드 → "릴리 님의 승인 확인." → 릴리 폴더(오래된 기억·마지막 기록 — 마지막 기록은 음성 문서 lily:play-last-record)가 열린다.
approved('lily', 'lily', 'p1-lily-approved', 'lily:approved', SAY('dlg.lily-approved', 'lily'));
// 두 기록을 읽고 폴더에서 뒤로가기 → 릴리의 컴퓨터에 승인 코드 전송 연출 → lily:p1-done → 메인 사슬 풀림 → 패킷 수신 → 안전 모드 해제 대사 → 링 중앙 활성(db-ready).
ev('ev.lily.p1-done', '1부 — 릴리 폴더 모두 읽고 뒤로가기 → 사슬 풀림 → 패킷 수신 → 안전 모드 해제 → 메인 데이터베이스', { phase: 'part1', trigger: 'lily:p1-done' }, [
  FX('main', 'chain-break', {}, true), // 연출: 릴리의 사슬을 포함해 남은 사슬이 모두 끊어지고 중앙 메인 계정이 빛난다(연출이 끝날 때까지 기다림)
  RECEIVED('lily'), // 이어서 릴리의 승인 코드 전송 → 현황판 패킷
  WAIT(1200),
  ...SAY('dlg.safemode-off', 'main'),
  ...SAY('dlg.db-open', 'main'),
  ...MUSIC_AT('p1-lily'), // 릴리의 곡 → 메인 브금(노아의 기록 이후)
  ...GOTO('p1-lily', ['main', 'lily']), // 메인 db-ready(중앙을 누르면 메인 데이터베이스), 릴리의 컴퓨터 done
]);
// 『행성·탈출』 실행: 다른 컴퓨터(네 태블릿·릴리의 컴퓨터)는 열려 있던 창을 닫고 로고 대기(idle).
ev('ev.main.run-project', '메인 — 『행성·탈출』 프로젝트 실행 → 실행자 신원 확인', { phase: 'part1', trigger: 'main:run-project' }, [
  PHASE('transition'), ...PACE('hold'), ...GOTO('tr-project-id', ['main']), ...MUSIC_AT('tr-project-id') /* 2026-11-15: 다른 태블릿은 1부 끝 바탕화면 그대로(로고 대기로 막지 않는다 — 기록을 계속 볼 수 있게) */, ...SAY('dlg.project-name', 'main'),
]);

// ── 전환부 ──
// 다른 팀원 이름: 확인 화면은 클라이언트가 그리고, 인사 + 그 인물의 질문(1-03·1-11·1-14·1-17과 같은 녹음)은 서버가 읽는다.
for (const person of ['alex', 'ophelia', 'noah', 'lily']) {
  ev(`ev.main.project-intro.${person}`, `전환부 — ${NAME[person]} 인사·확인 질문`,
    { phase: 'transition', trigger: `main:project-intro:${person}` }, SAY(`dlg.project-intro.${person}`, 'main'));
}
// 알렉스·노아: 질문 대사가 끝난 뒤(ui.lock 해제 뒤) X가 저절로 입력·제출되면 클라이언트가 main:project-wrong:<인물> → "틀렸습니다."(15-05와 같은 녹음).
for (const [person, trigger] of [['alex', 'main:project-wrong:alex'], ['noah', 'main:project-wrong:noah']]) {
  ev(`ev.main.project-wrong.${person}`, `전환부 — ${NAME[person]} X 자동 제출 → 틀렸습니다`, { phase: 'transition', trigger }, SAY('dlg.wrong', 'main'));
}
ev('ev.main.name2-ok', '전환부 — 진짜 이름(에바) 확인 → 실행자 확인 질문', { phase: 'transition', trigger: 'main:name2-ok' }, [
  ...GOTO('tr-alone', ['main']),
  REVEAL('main', { screen: 'alone' }),
  ...LOCKED('main', () => [DLG('dlg.verify2-intro', 'main'), DLG('dlg.project-question', 'main')]),
]);
// ALONE이 아닌 답(전환부): "틀렸습니다." 뒤 다시 입력받는다. 클라이맥스의 ALONE 제출은 main:alone-wrong(LOVE 장면)이다.
ev('ev.main.alone-wrong-tr', '전환부 — ALONE 오답 → 틀렸습니다', { phase: 'transition', trigger: 'main:alone-wrong-tr' }, SAY('dlg.wrong', 'main'));
ev('ev.main.alone-ok', '전환부 — ALONE 정답 → 탈출 준비 완료 → 레버', { phase: 'transition', trigger: 'main:alone-ok' }, [
  ...SAY('dlg.alone-ok', 'main'),
  ...GOTO('tr-lever', ['main']),
  ...TR_LEVER_START,
]);
ev('ev.lever.down.transition', '전환부 — 레버 아래로 → 중단 → 비아 등장 → 2부', { phase: 'transition', trigger: 'lever:down' }, [
  E('if (!ctx.vars.transitionLeverReady) return false; ctx.vars.transitionLeverReady = false; ctx.vars.leverAttached = true;'),
  STOPDLG('main'),
  MUSIC('off'), // 이륙장치가 화면이 멈추는 순간 끊긴다
  FX('main', 'freeze', {}, true), // 연출: 탈출이 시작되기 직전 화면이 비정상적으로 멈춤
  MUSIC('main.interrupt'), // 멈춘 화면 뒤 오르골(페이드인) — 2부 시작까지
  // "너가 정말로 바라는 게 그거야?"는 멈춘 화면 위에서, 레버 비활성(+ 다른 컴퓨터는 모두 꺼짐)은 그 다음, "탈출 절차가 중단되었습니다"는 레버가 꺼진 뒤.
  ...SAY('dlg.lever-interrupt', 'main', { 0: APPLY('tr-interrupt') }),
  FX('hintphone', 'vea-takeover', { step: 0 }), // 연출(힌트폰): 주황 V가 뜨는 순간 함께 지지직 → 아래 비아 대사에 맞춰 ?·V → 2부 목표(p2-start)가 오면 비아 화면
  FX('main', 'orange-v', {}, true), // 연출: 주황색 V자 등장(V가 다 나타나면 ack) — V는 화면에 남아 다음 대사 내내 보인다
  FX('hintphone', 'vea-takeover', { step: 1 }), // "보호 시스템 로딩 중…"이 시작될 때 ?
  ...SAY('dlg.vea-intro', 'main', { 0: [FX('hintphone', 'vea-takeover', { step: 2 })], 1: [FX('main', 'vea-name')] }), // cue 0 = 9-01이 끝나고 "안녕! 나는…" 직전에 V, cue 1 = 자기소개("…그냥 비아라고 불러.")가 끝나면 메인에 비아 상징과 이름
  // 9-03(…미안.)이 끝나면 메인에 '그래'·'다시 켜줘'(main.lever.choice = restart). 그래 → ev.vea.restart.ok(9-05), 다시 켜줘 → ev.vea.restart.again(9-04 → 9-05). 9-05 뒤 '예'·'아니요'(explore).
  E("ctx.vars.veaChoice = 'restart';"),
  CALL('ev.lever.sync'),
]);
// 선택지 한 번만: 그 선택지가 떠 있는 동안의 첫 트리거만 받는다(두 번 눌러도, 둘을 동시에 눌러도 한 번). 건너뛰기·리셋은 mainCmd가 veaChoice를 비워 선택지가 사라진다.
const VEA_TAKE = (kind) => [E(`if (ctx.vars.veaChoice !== '${kind}') return false; ctx.vars.veaChoice = '';`), CALL('ev.lever.sync')];
// 9-05 뒤 '예'·'아니요'를 띄운다.
const VEA_EXPLORE = [...SAY('dlg.vea-intro-explore', 'main'), E("ctx.vars.veaChoice = 'explore';"), CALL('ev.lever.sync')];
ev('ev.vea.restart.ok', '전환부 — 비아 9-03 뒤 그래 → 9-05 → 예·아니요', { phase: 'transition', trigger: 'main:vea-ok' }, [...VEA_TAKE('restart'), ...VEA_EXPLORE]);
ev('ev.vea.restart.again', '전환부 — 비아 9-03 뒤 다시 켜줘 → 9-04 → 9-05 → 예·아니요', { phase: 'transition', trigger: 'main:vea-again' }, [...VEA_TAKE('restart'), ...SAY('dlg.vea-intro-restart', 'main'), ...VEA_EXPLORE]);
// 9-08 → 9-09 → '찾았어'·'못 찾겠어 다시 알려줘'.
const VEA_FIND = [...SAY('dlg.vea-intro-find', 'main'), E("ctx.vars.veaChoice = 'found';"), CALL('ev.lever.sync')];
// 예·아니오 공통(9-07 → 정적 → 9-08 → 9-09 → 찾았어·못 찾겠어).
const VEA_CHOICE_REST = [...SAY('dlg.vea-intro-rest', 'main'), ...VEA_FIND];
// 찾았어 → 2부 시작.
const VEA_TO_PART2 = [
  FX('main', 'orange-v-clear'), // 비아 소개가 끝나면 V를 걷는다(클라이언트는 2부 state로 바뀔 때도 스스로 걷는다)
  PHASE('part2'),
  // 오르골은 2부 시작 뒤에도 이어 둔다(2026-11-14: 비아 등장 뒤 무음이 문제) — 알렉스 입장(ev.alex.enter)이 알렉스 2부 곡으로 바꾼다.
  ...APPLY('p2-start'), NOTIFY('2부 시작 — 힌트폰 비아 모드'), // 꺼졌던 컴퓨터가 모두 재부팅(클라이언트 부팅 연출) → 로그인 화면
];
// 한 번만: veaChoice가 켜진 동안의 첫 트리거만 받는다(두 번 눌러도, 예·아니오를 동시에 눌러도 한 번). 건너뛰기·리셋은 mainCmd가 veaChoice를 꺼서 버튼이 사라진다.
const VEA_CHOICE_TAKE = VEA_TAKE('explore');
ev('ev.vea.choice.yes', '전환부 — 비아 소개 뒤 예 → 9-07부터 → 2부', { phase: 'transition', trigger: 'main:vea-yes' }, [...VEA_CHOICE_TAKE, ...VEA_CHOICE_REST]);
ev('ev.vea.choice.no', '전환부 — 비아 소개 뒤 아니오 → 9-06 → 9-07부터 → 2부', { phase: 'transition', trigger: 'main:vea-no' }, [
  ...VEA_CHOICE_TAKE,
  ...SAY('dlg.vea-intro-no', 'main'),
  ...VEA_CHOICE_REST,
]);
ev('ev.vea.found.again', '전환부 — 비아 9-09 뒤 못 찾겠어 → 9-08부터 다시 → 찾았어·못 찾겠어', { phase: 'transition', trigger: 'main:vea-find-again' }, [...VEA_TAKE('found'), ...VEA_FIND]);
ev('ev.lever.up.transition', '전환부 — 레버 위로 (무시)', { phase: 'transition', trigger: 'lever:up' }, [
  E('if (!ctx.vars.transitionLeverReady) return false; ctx.vars.leverAttached = true;'),
  ...SAY('dlg.lever-down-prompt', 'main'),
]);
// ── 레버 연결 상태·위치(실물 레버 기기 `lever`, 디버그 버튼·window.pe.lever가 같은 트리거를 보낸다) ──
// var 갱신 → 메인이 레버 화면이면(vars.leverView) main.lever state를 다시 보낸다(ev.lever.sync) → 그 다음 안내 대사.
ev('ev.lever.sync', '레버 — 메인 레버 화면에 연결 상태·위치 다시 보내기', { kind: 'manual', trigger: 'internal:lever-sync' }, [
  E('if (!ctx.vars.leverView) return false;'),
  SS('main', 'main.lever', { armed: '{{vars.leverArmed}}', stage: '{{vars.leverView}}', attached: '{{vars.leverAttached}}', pos: '{{vars.leverPos}}', choice: '{{vars.veaChoice}}' }),
]);
// 연결·분리는 멱등이다: 레버 기기가 (재)접속·세션 시작 때마다 현재 상태를 다시 보내므로, 값이 그대로면 아무것도 하지 않는다(알림·대사가 겹치지 않는다).
// 분리: 위치는 중립으로. 엔딩 레버 대기 중(레버 화면 final, 아직 움직이지 않음)에 빠졌으면 "레버를 연결해 주십시오."를 한 번 말한다 — 차례가 아닐 때는 말하지 않는다.
ev('ev.lever.detached', '레버 — 거치대에서 분리됨', { trigger: 'lever:detached' }, [
  E("if (ctx.vars.leverAttached !== true) return false; ctx.vars.leverAttached = false; ctx.vars.leverPos = 'mid';"),
  CALL('ev.lever.sync'), NOTIFY('최종 제어 레버 분리됨'),
  E("if (ctx.vars.leverView !== 'final' || ctx.vars.leverDone || ctx.vars.leverAttached) return false;"),
  { ...DLG('dlg.lever-connect', 'main'), waitUntilEnd: false }, // 기다리면 그동안 온 다음 분리 보고가 거부되어 연결됨으로 남는다
]);
ev('ev.lever.attached', '레버 — 거치대에 연결됨', { trigger: 'lever:attached' }, [
  E('if (ctx.vars.leverAttached === true) return false; ctx.vars.leverAttached = true;'),
  CALL('ev.lever.sync'),
  E("if (ctx.vars.transitionLeverReady) ctx.trigger('lever:transition-connected');"),
  NOTIFY('최종 제어 레버 연결됨'),
]);
// 위치 표시: 차례와 상관없이 실물 위치를 적고 레버 화면에 다시 보낸다(진행은 아래 페이즈별 lever:down|up 이벤트가 따로 정한다). lever:mid는 표시만 바꾼다.
// 연결 보고 없이 온 당김은 연결된 것으로 본다(당길 수 있었다면 꽂혀 있는 것이다).
for (const [pos, trigger, label] of [['down', 'lever:down', '아래'], ['up', 'lever:up', '위'], ['mid', 'lever:mid', '중립']]) {
  ev(`ev.lever.pos.${pos}`, `레버 — 위치 표시: ${label}`, { trigger }, [
    E(`ctx.vars.leverPos = '${pos}';${pos === 'mid' ? '' : ' ctx.vars.leverAttached = true;'}`),
    CALL('ev.lever.sync'),
  ]);
}
ev('ev.lever.transition-connected', '전환부 — 레버 연결 확인 → 내리기 안내',
  { phase: 'transition', trigger: 'lever:transition-connected' }, [
    E('if (!ctx.vars.transitionLeverReady || !ctx.vars.leverAttached) return false;'),
    STOPDLG('main'), DLG('dlg.lever-connected', 'main'),
    E('if (!ctx.vars.transitionLeverReady || !ctx.vars.leverAttached) return false;'),
    DLG('dlg.lever-down-prompt', 'main'),
  ]);
ev('ev.lever.connect-prompt', '전환부 — 미연결 안내', { phase: 'transition', kind: 'manual', trigger: 'internal:lever-connect-prompt' }, [
  E('if (!ctx.vars.transitionLeverReady || ctx.vars.leverAttached) return false;'),
  { ...DLG('dlg.lever-connect', 'main'), waitUntilEnd: false },
]);
// 런이 겹치면(안내 중 skip.tr-lever 등으로 다시 시작) 마지막에 시작한 런의 기한(leverRemindAt)만 이어 간다 — 방치 하이라이트와 같은 방식.
ev('ev.lever.transition-reminder', '전환부 — 레버 미연결 10초마다 안내',
  { phase: 'transition', trigger: 'lever:transition-reminder', reentry: true }, [
    E('if (!ctx.vars.transitionLeverReady) return false; ctx.vars.leverRemindAt = Date.now() + 10000;'),
    CALL('ev.lever.connect-prompt'),
    WAIT(10000),
    E("if (ctx.vars.transitionLeverReady && Date.now() + 500 >= (ctx.vars.leverRemindAt || 0)) ctx.trigger('lever:transition-reminder');"),
  ]);

// ── 2부 공통 ──
// (a) 방치 하이라이트: 눌러야 할 곳이 생기면 EXPECT(room, target)가 기대 대상과 기한을 vars에 적고 ev.idle.<room>.<target>을 띄운다.
//     기한(IDLE_MS)까지 그 대상이 그대로면 fx attention {target}(기다리지 않음; 클라이언트는 대상을 열면 스스로 해제). 다음 단계 트리거가 오면 CLEAR_IDLE.
//     같은 대상이 다시 기대되면 기한이 늦춰져 앞선 런은 guard에서 멈춘다(전환부 레버 안내와 같은 방식).
// (b) 입력칸이 있는 창을 닫으면 `<room>:input-closed` → 첫 번째는 방마다 다른 말, 두 번째는 "왜 자꾸 끄는 거야?", 그 뒤로는 말없이 → 비아가 다시 연다.
// (c) 차례가 아닌 방을 누르면 `<room>:not-turn` → 방마다 세어 1·2번째는 각자의 대사, 3번째부터 "너랑 말 안 해."를 반복한다.
const IDLE_MS = 20000;
const IDLE_TARGETS = []; // [room, target, ms, then] — ev.idle.* 생성용(EXPECT가 쓴 대상만)
const EXPECT = (room, target, ms = IDLE_MS, then = []) => {
  if (!IDLE_TARGETS.some(([r, t]) => r === room && t === target)) IDLE_TARGETS.push([room, target, ms, then]);
  return E(`ctx.vars.idle = Object.assign({}, ctx.vars.idle, { '${room}': '${target}' }); ctx.vars.idleAt = Object.assign({}, ctx.vars.idleAt, { '${room}': Date.now() + ${ms} }); ctx.trigger('idle:${room}:${target}');`);
};
// 한 번만 나가는 대사: 기기를 새로고침해 같은 트리거가 다시 와도 다시 말하지 않는다. vars.once는 세션 시작·건너뛰기·리셋이 비운다(P2_RESET).
const ONCE = (key, also = '') => E(`ctx.vars.once = Object.assign({}, ctx.vars.once); if (ctx.vars.once['${key}']${also && ` || ${also}`}) return false; ctx.vars.once['${key}'] = true;`);
const CLEAR_IDLE = (room) => E(`ctx.vars.idle = Object.assign({}, ctx.vars.idle, { '${room}': '' });`);
// 입장 대사: 그 방이 조사 차례(focus)일 때만 로그인 버튼이 켜지고, 로그인해 바탕화면에 들어가면 클라이언트가 `<room>:enter`를 보낸다(focus당 한 번).
// 그러려면 앞 방의 완료 GOTO에 다음 방 기기를 넣어 `home.focus`를 전달해야 한다. 환청 줄 직전에는 glitch(SAY_ECHO).

// ── 알렉스 2부(10-01…10-53) ──
// 입장(환청) → 통신 기록 하이라이트 → 플레이어가 연다(alex:comm-opened, 말소 줄 c1-19로 스크롤) → 대사 → 정적 뒤 입력창 하이라이트 + "암호는 여기…"
ev('ev.alex.enter', '알렉스 2부 — 입장(환청) → 비아가 통신 기록을 연다', { phase: 'part2', trigger: 'alex:enter' }, [
  ONCE('alex:enter'),
  ...PACE('alex-enter'), // 진행 속도 경고: 방이 바뀌는 지점
  MUSIC('alex-p2'), // 알렉스 2부 곡 — 오펠리아의 방에 들어갈 때까지
  ...SAY_ECHO('dlg.alex2-enter', 'alex'),
  VEA_OPEN('alex', 'comm'), // 비아의 주황 커서가 통신 기록을 직접 눌러 연다 — 열리면 alex:comm-opened가 와서 아래 이벤트가 이어진다(하이라이트로 플레이어를 기다리지 않는다)
]);
ev('ev.alex.comm-opened', '알렉스 2부 — 통신 기록이 열리면 말소 줄에서 대사 → 입력창 안내', { phase: 'part2', trigger: 'alex:comm-opened' }, [
  ONCE('alex:comm-opened'),
  REVEAL('alex', { doc: 'comm', paragraph: 'c1-19' }), // 말소된 줄까지 스크롤된 뒤 말한다
  ...SAY_ECHO('dlg.alex2-comm', 'alex'),
  ...PHONE('p2-start', 'Right now you need to crack the safe code in Alex\'s room!'), // 10-13
  EXPECT('alex', 'input', 10000, SAY('dlg.alex2-input', 'alex')), // (이후 정적. 시간이 지나면 입력창 하이라이트) "암호는 여기 넣으면 될 것 같아!"
]);
// 통신 기록 창의 잠금 줄(c1-19)에 자포자기 → 같은 창에서 복구 연출 → 26행성일 복구 음성(c2-n 강조) → 비아·알렉스 대사 → 오펠리아 차례.
ev('ev.alex.comm2-opened', '알렉스 2부 — 마인드맵 정답 → 통신 기록 복구 연출 → 복구 음성 → 비아·알렉스 대사 → 오펠리아로', { phase: 'part2', trigger: 'alex:comm2-opened' }, [
  CLEAR_IDLE('alex'),
  ...PACE('mind'),
  SFX('sfx.unlock', 'alex'), ...GOTO('p2-alex-opened', ['alex', 'main']),
  // 복구 연출(약 2.4초)을 먼저 띄우고(기다리지 않음) 그 위로 "말소된 기록을 복구합니다."(10-53)를 끝까지 들려준다 — 대사가 끝나기 전에 다음 음성이 시작되지 않게 대사를 기다리고, 연출이 더 길면 그만큼 더 기다린다.
  LOCK('alex', true, 30000), // 복구 대사(10-53)·지직거림 동안에도 터치를 막는다(2026-11-15 — 이 구간은 잠그지 않아 다른 파일을 열면 대사가 끊길 수 있었다). 뒤 PLAY가 이어 잠그고 끝에 푼다.
  FX('alex', 'comm-restore', {}, false), // 잠금 줄이 깜박이다 "[말소된 기록을 복구합니다]"로 바뀌고 사라질 때까지(commBlink+commRestoreText+glitch = COMM_RESTORE_MS)
  DLG('dlg.comm-restore', 'alex'),
  WAIT(COMM_RESTORE_MS - 2030), // 영어판: 음원은 한국어 그대로라 한국어판 값(한국어 자막 14자 추정 2030ms → 390ms)을 쓴다 — 영어 자막 길이로 재면 0이 되어 서버가 거부한다
  FX('alex', 'glitch', { on: true }), // 복구 대사·연출이 끝난 뒤 에바의 목소리가 나오기 전까지 치직거림을 유지한다(2026-11-14)
  WAIT(COMM_RESTORE_GAP_MS), // 잠깐 비우고 에바의 목소리가 나온다(2026-11-14: 150 → 1800ms)
  FX('alex', 'glitch', { on: false }), // 에바 음성 직전 — 작은 지직거림이 한 번 잦아들며 끝난다
  ...PLAY('dlg.alex-comm2', 'alex', 'comm', COMM2_LINES), // 복구된 줄은 강조가 올 때 나타난다(1부 c1-n과 같은 창)
  WAIT(1500), // 에바의 "여기는 알파…"가 끝난 뒤 잠깐 비우고 비아가 말한다(2026-11-14)
  ...READ('dlg.alex2-after', 'alex', 'comm', { 0: 'c2-6', 1: null }), // "파견 인원이 한 명이라는데?"를 말하는 동안 기록의 그 줄(c2-6)을 네온으로 강조하고, 다음 줄에서 끈다
  ...GOTO('p2-alex', ['main', 'alex', 'ophelia']), // 다음 방(오펠리아)에 focus를 줘야 그 기기의 로그인·입장 대사가 나간다
]);

// ── 오펠리아 2부(11-01…11-14): 환청 없음 ──
// 입장 → [방치 시 보고서 하이라이트] → 보고서를 열면(ophelia:report-opened) 암호 칸이 있는 장으로 넘어간 뒤 대사 → [방치 시 암호 칸 하이라이트] → HEAL → 펼침 → 짚으며 읽기.
ev('ev.ophelia.enter', '오펠리아 2부 — 입장 대사', { phase: 'part2', trigger: 'ophelia:enter' }, [
  ONCE('ophelia:enter'),
  MUSIC('ophelia-p2'), // 오펠리아 2부 곡 — 노아의 방에 들어갈 때까지
  ...SAY('dlg.ophelia2-enter', 'ophelia'),
  ATTENTION('ophelia', 'report'), // "보고서는 그대로네." — 비아가 짚은 것은 바로 밝힌다
  EXPECT('ophelia', 'report'),
]);
ev('ev.ophelia.report-opened', '오펠리아 2부 — 보고서를 열면 암호 칸 장으로 → 비아 대사', { phase: 'part2', trigger: 'ophelia:report-opened' }, [
  CLEAR_IDLE('ophelia'),
  REVEAL('ophelia', { doc: 'report', section: 'input' }), // 보고서가 암호 칸이 있는 장으로 저절로 넘어간 뒤 ack
  ...SAY('dlg.ophelia2-report', 'ophelia'),
  ...PHONE('p2-alex', 'Right now you need to find the password for the joint research record in Ophelia\'s room!'), // 11-06
  ATTENTION('ophelia', 'input'), // "이 보고서 암호 칸, 아직 쓸 데가 남아 있는 것 같아."
  EXPECT('ophelia', 'input'),
]);
// 하이라이트 id(j33-2·j41-2·j45-2·j-moved)는 site/src/game/reportContent.ts와 맞춘다. 33일 → 41일(두 줄) → 45일 → 옮겨짐(11-12) → 해제.
const OPHELIA2_READ = { 0: 'j33-2', 1: 'j41-2', 2: 'j41-2', 3: 'j45-2', 4: 'j-moved', 5: null };
ev('ev.ophelia.joint-opened', '오펠리아 2부 — HEAL 정답 → "열렸다" → 공동 연구 구역까지 펼침 → 짚으며 읽기', { phase: 'part2', trigger: 'ophelia:joint-opened' }, [
  CLEAR_IDLE('ophelia'),
  ...PACE('heal'),
  SFX('sfx.unlock', 'ophelia'), ...GOTO('p2-ophelia-opened', ['ophelia', 'main']),
  ...SAY('dlg.ophelia2-open', 'ophelia'), // "오, 열렸다. 빨리 읽어 봐."는 구역이 펼쳐지기 전에
  REVEAL('ophelia', { doc: 'report', section: 'joint' }), // 펼쳐진 공동 연구 구역까지 넘어간 뒤 읽는다
  ...READ('dlg.ophelia2-after', 'ophelia', 'report', OPHELIA2_READ),
  // 비아가 다 읽으면 바로 완료(문서를 닫는 것에 묶지 않는다). 노아 기기에 focus.
  ...GOTO('p2-ophelia', ['main', 'ophelia', 'noah']),
]);

// ── 노아 2부(12-01…12-28) ──
// 환청·입장 → [방치 시 큐브 하이라이트] → 큐브를 열면(noah:cube-opened) 12-09 → BRAIN(noah:record2-opened) → 기록 네온 → 플레이어가 연다(noah:record2-read) → 노아의 기록 음성(n2-n) → 대화.
ev('ev.noah.enter', '노아 2부 — 입장(환청) 대사', { phase: 'part2', trigger: 'noah:enter' }, [
  ONCE('noah:enter'),
  MUSIC('noah-p2'), // 노아 2부 곡(오펠리아 2부 곡은 멈춘다) — 노아의 기록이 열릴 때까지
  ...SAY_ECHO('dlg.noah2-enter', 'noah'),
  ATTENTION('noah', 'cube'), // "나는 이 큐브 프로그램이 수상해."
  EXPECT('noah', 'cube'),
]);
ev('ev.noah.cube-opened', '노아 2부 — 큐브 프로그램을 열면 비아 대사', { phase: 'part2', trigger: 'noah:cube-opened' }, [
  CLEAR_IDLE('noah'),
  ...SAY('dlg.noah2-cube', 'noah'),
  ...PHONE('p2-ophelia', 'Right now you need to find the hidden record in Noah\'s room!'), // 12-12
]);
// 노아의 기록 낭독(NOAH2_READ_LINES). 장을 넘기는 문서라 read-highlight는 awaited.
// 비아가 열어 주지 않는다(2026-11-13): 큐브가 맞춰지면 나타난 기록이 네온으로 빛나고, 플레이어가 눌러 열면(noah:record2-read) 낭독.
ev('ev.noah.record2-opened', '노아 2부 — 큐브 정답 → 노아의 기록이 바로 열림(처음) / 네온 강조(이미 읽은 뒤)', { phase: 'part2', trigger: 'noah:record2-opened' }, [
  // 처음인지는 여기서 한 번만 정한다(2026-11-14): 자동으로 열린 기록의 noah:record2-read가 바로 와서 아래 네온 검사가 '이미 읽음'으로 보던 경합.
  E("ctx.vars.noahRecFirst = !(ctx.vars.once || {})['noah:record2-read'];"),
  CLEAR_IDLE('noah'),
  ...PACE('cube'),
  SFX('sfx.unlock', 'noah'), ...GOTO('p2-noah-opened', ['noah', 'main']),
  // 큐브를 처음 풀 때(기록을 아직 한 번도 열지 않았을 때)는 기록이 바로 켜진다(2026-11-14 — 우선 이렇게): 클라이언트가 문서를 열면 noah:record2-read가 가서 낭독이 이어진다.
  // 이미 읽은 뒤에 다시 풀면(재진입) 예전처럼 네온 강조만.
  CALL('ev.noah.record2-autoopen'),
  CALL('ev.noah.record2-neon'),
]);
ev('ev.noah.record2-autoopen', '노아 2부 — 큐브를 처음 풀면 기록이 바로 열린다', { phase: 'part2', kind: 'manual', trigger: 'internal:noah:record2-autoopen' }, [
  E('if (!ctx.vars.noahRecFirst) return false;'),
  WAIT(800), // 큐브 정답 상태(p2-noah-opened)가 화면에 먼저 반영돼 기록 파일이 생긴 뒤 연다
  VEA_OPEN('noah', 'record2'),
]);
ev('ev.noah.record2-neon', '노아 2부 — 기록을 이미 읽은 뒤 다시 나타나면 네온 강조', { phase: 'part2', kind: 'manual', trigger: 'internal:noah:record2-neon' }, [
  E('if (ctx.vars.noahRecFirst) return false;'),
  ATTENTION('noah', 'record2'),
]);
ev('ev.noah.record2-read', '노아 2부 — 플레이어가 기록을 열면 노아의 기록 음성 → 대화', { phase: 'part2', trigger: 'noah:record2-read' }, [
  ONCE('noah:record2-read'),
  MUSIC('noah-villain'), // 플레이어가 기록을 연 뒤부터 Villain's Watch — 에바의 방에 들어갈 때까지
  ...READ('dlg.noah2-after', 'noah', 'record2', NOAH2_READ_LINES, {}, { voice: true }), // 노아가 자기 기록을 그대로 읽는다 — 글이 한 줄씩 드러난다
  // 낭독과 대화가 끝나면 바로 완료. 에바 기기에 focus.
  ...GOTO('p2-noah', ['main', 'noah', 'eva']),
]);

// ── 에바 2부(13-01…13-34): 비공개 폴더 없음 ──
// 입장 → [설계 하이라이트] → 설계를 다시 열면(eva:design-opened) 13-02·03 → ‘뇌파 장치’ 파일이 열린다(p2-device) → [파일 하이라이트] → 파일을 열면(eva:device-opened)
// 비아가 짚으며 읽는다(13-05…08) → 버튼 활성(p2-button) → [버튼 하이라이트] → 버튼(eva:device-button) → 13-09·10, 코드 입력(p2-code) → 머리띠 코드(eva:device-ok)
// → 착용 안내(p2-transmit) → 전송 연출 → 오펠리아 복귀 → 릴리의 방 차례(p2-return).
ev('ev.eva.enter', '에바 2부 — 입장 대사', { phase: 'part2', trigger: 'eva:enter' }, [
  ONCE('eva:enter'),
  MUSIC('eva-p2'), // 에바 2부 곡(Villain's Watch는 멈춘다) — 뇌파 전송이 시작될 때까지
  ...SAY('dlg.eva2-enter', 'eva'),
  ATTENTION('eva', 'design'), // "노아가 뭘 바꿔 놨는지 볼까?" — 다른 방 입장처럼 바로 밝힌다
  EXPECT('eva', 'design'),
]);
ev('ev.eva.design-opened', '에바 2부 — 『탈출』 설계를 다시 열면 → 비아 대사 → ‘뇌파 장치’ 파일 열림', { phase: 'part2', trigger: 'eva:design-opened' }, [
  CLEAR_IDLE('eva'),
  ...SAY('dlg.eva2-design', 'eva'),
  SFX('sfx.unlock', 'eva'),
  ...GOTO('p2-eva-file', ['eva', 'main']),
  ATTENTION('eva', 'transmit'), // 파일이 열리자마자 밝힌다(알렉스 통신 기록처럼). 방치 하이라이트는 그대로 둔다.
  EXPECT('eva', 'transmit'),
]);
// ‘뇌파 장치’ 파일(문서 id transmit): 13-05 뒤 복구 실험 결과 er-1 → er-2(“…까지 하이라이트”), 13-06 뒤 비공개 메모 pm-3(“혹시 우리가 정말 한 사람인 걸까?”) → 끝나면 해제.
const EVA2_READ = { 1: 'er-2', 2: 'pm-3' };
// 2026-11-15: ‘뇌파 장치 실행’ 버튼은 파일이 열릴 때부터 켜 두고(예전: 비아 말이 끝난 뒤), 비아 말이 모두 끝나면 나비야 반복곡을 튼다(예전: 3·4장을 볼 때 클라이언트가 켰다).
ev('ev.eva.device-opened', '에바 2부 — ‘뇌파 장치’ 파일을 열면 → 버튼 활성 → 비아가 짚으며 읽기 → 나비야', { phase: 'part2', trigger: 'eva:device-opened' }, [
  CLEAR_IDLE('eva'),
  E('ctx.vars.evaRevived = false; ctx.vars.nabiyaReady = false; ctx.vars.nabiyaPaused = false;'),
  REVEAL('eva', { doc: 'transmit' }),
  ...GOTO('p2-eva-button', ['eva', 'main']), // 처음부터 ‘뇌파 장치’ 버튼이 켜져 있다
  ...READ('dlg.eva2-file', 'eva', 'transmit', EVA2_READ, { 0: [HIGHLIGHT('eva', 'transmit', 'er-1'), WAIT(1500)] }),
  HIGHLIGHT('eva', 'transmit', null),
  ATTENTION('eva', 'button'),
  EXPECT('eva', 'button'),
  E('if (ctx.vars.evaRevived) return false; ctx.vars.nabiyaReady = true;'), // 말하는 동안 REVIVE까지 맞혔으면 나비야를 틀지 않는다. nabiyaReady: 이제부터 다시 열면 나비야(ev.eva.device-reopened)
  MUSIC('eva-nabiya'),
  FX('eva', 'nabiya', { state: 'playing' }), // 실행 버튼 옆 일시정지 단추
]);
// ‘뇌파 장치’ 3·4장(나는 누구지? + 실행 버튼)이 보이면(클라이언트 eva:nabiya-show — 열 때 그 장이거나 넘겨 왔을 때, 2026-11-16) 나비야 반복곡.
// 비아의 첫 낭독이 끝난 뒤(nabiyaReady)·REVIVE 전에만. 1·2장으로 넘기거나 닫으면 에바 2부 곡(클라이언트 bgm:eva-nabiya-off → ev.eva.nabiya-off, 2026-11-16), 다시 3·4장이면 다시 나비야.
// 플레이어가 일시정지해 뒀으면(nabiyaPaused — 닫았다 열어도 유지) 다시 틀지 않고 멈춘 단추만 다시 띄운다. 재생 단추·REVIVE·건너뛰기만 푼다.
ev('ev.eva.nabiya-show', '에바 2부 — ‘뇌파 장치’ 3·4장이 보임 → 나비야(일시정지해 뒀으면 그대로)', { phase: 'part2', trigger: 'eva:nabiya-show' }, [
  E('if (!ctx.vars.nabiyaReady || ctx.vars.evaRevived) return false;'),
  CALL('ev.eva.nabiya-resume'),
  CALL('ev.eva.nabiya-hold'),
]);
ev('ev.eva.nabiya-resume', '에바 2부 — 나비야 다시 틀기(일시정지 아님)', { phase: 'part2', kind: 'manual', trigger: 'internal:eva-nabiya-resume' }, [
  E("if (ctx.vars.nabiyaPaused === true || ctx.vars.bgmNow === 'eva-nabiya') return false;"),
  MUSIC('eva-nabiya'),
  FX('eva', 'nabiya', { state: 'playing' }),
]);
ev('ev.eva.nabiya-hold', '에바 2부 — 일시정지해 둔 나비야: 멈춘 채 단추만', { phase: 'part2', kind: 'manual', trigger: 'internal:eva-nabiya-hold' }, [
  E("if (ctx.vars.nabiyaPaused !== true) return false; ctx.vars.bgmNow = 'eva-nabiya-paused';"),
  STOPBGM('eva'), // 닫을 때 돌아간 에바 2부 곡도 멈춘다 — 멈춘 그대로
  FX('eva', 'nabiya', { state: 'paused' }),
]);
ev('ev.eva.device-button', '에바 2부 — ‘뇌파 장치’ 버튼 → 코드 입력 → 코드 안내', { phase: 'part2', trigger: 'eva:device-button' }, [
  CLEAR_IDLE('eva'),
  ...GOTO('p2-eva-code', ['eva', 'main']), // 코드 입력창이 뜬다(파일은 열린 채)
  ...SAY('dlg.eva2-code-prompt', 'eva'), // "복구 절차를 진행하려면 기기 뒤의 코드를 입력하십시오." → "기기? 그런 게 어디 있는데. 금고에 있나?"
]);
ev('ev.eva.device-ok', '에바 2부 — 머리띠 코드 정답 → 착용 안내 → 자동 전송', { phase: 'part2', trigger: 'eva:device-ok' }, [
  CLEAR_IDLE('eva'),
  ...PACE('band'),
  SFX('sfx.unlock', 'eva'),
  E('ctx.vars.evaRevived = true;'),
  FX('eva', 'nabiya', { state: null }), // 나비야가 끝났다 — 일시정지/재생 단추를 걷는다
  MUSIC('eva-p2'), // REVIVE를 맞히면 나비야 반복곡 대신 에바 2부 테마(나비야 편곡)로(2026-11-15) — 전송이 시작되면 끈다
  ...GOTO('p2-eva-transmit', ['eva', 'main']),
  ...SAY_ECHO('dlg.eva2-device', 'eva'),
  CALL('ev.eva.transmit'),
]);
// 뇌파 전송: 파형·진행 막대(fx brainwave start, 기다리지 않음)와 낮은 전자음이 점점 높아진다(sfx.brainwave-rise, 파일 없음) →
// "재활성화를 시도합니다" 뒤 전자음이 뚝 끊기고 파형이 평평해진다(stopSfx + fx brainwave flatline, awaited) → "전송이 완료되었습니다" 뒤 end.
ev('ev.eva.transmit', '에바 2부 — 뇌파 전송 → 전송 연출 → 오펠리아 복귀 → 릴리의 방으로', { phase: 'part2', kind: 'manual', trigger: 'internal:eva-transmit' }, [
  MUSIC('off'), // 에바 2부 곡을 끈다 — 전송 연출(전자음)이 시작된다(전송 완료 뒤 13-24 cue에서 다시 켠다)
  ...LOCKED('eva', () => [
    FX('eva', 'brainwave', { phase: 'start' }),
    SFX('sfx.brainwave-rise', 'eva'),
    ...SAY_ECHO('dlg.eva2-transmit', 'eva', {
      [AT('dlg.eva2-transmit', '13-23')]: [STOPSFX('eva'), SFX('sfx.brainwave-signal', 'eva'), FX('eva', 'brainwave', { phase: 'flatline' }, true), WAIT(5000)], // 신호음 7초 = flatline(awaited 2초) + 5초 대기 → 13-24
      [AT('dlg.eva2-transmit', '13-24')]: [FX('eva', 'brainwave', { phase: 'end' }), MUSIC('eva-p2')], // 전송이 끝나면 에바 테마가 다시 나온다
    }),
    // 대사를 건너뛰면 줄 cue(flatline·end)가 실행되지 않는다 — 전송 화면이 "전송 중"에 멈추지 않게 끝 신호를 한 번 더 보낸다(클라이언트에서 멱등).
    STOPSFX('eva'), FX('eva', 'brainwave', { phase: 'end' }),
  ]),
  FX('eva', 'brainwave', { phase: 'close' }), // 오펠리아의 말까지 끝나면 뇌파 장치를 닫는다 — 바탕화면에서 설계 파일 아이콘이 3D 행성(지구를 가리킴)으로 바뀐다(2026-11-14)
  MUSIC('eva-p2'), // 대사를 건너뛰어 cue가 실행되지 않았어도 에바 테마(같은 자리면 다시 틀지 않는다)
  // 에바 테마는 그대로 이어진다(2026-11-14): 릴리 곡(Le Carrousel)은 플레이어가 메인·릴리 패드를 만질 때(ev.main.enter·ev.lily.enter)에야 바뀐다.
  // 릴리의 방 차례: 메인 데이터베이스의 보안 파일이 4610을 받는다(메인 focus 'main'), 릴리의 컴퓨터는 로그인 가능(focus 'lily').
  ...GOTO('p2-return', ['eva', 'main', 'lily']),
]);

// ── 릴리 2부(14-01…14-32) — 메인 컴퓨터 ──
// 입장 대사는 메인(main:enter)이나 릴리의 컴퓨터(lily:enter)를 처음 만졌을 때 그 기기에서 한 번 → [보안 파일 하이라이트(메인)] → 4610(main:security-ok, 별칭 lily:security-ok)
// → 잠금 해제 → 고백(메인) 도중 이름 치환 → 최종 콘솔(LOVE 장면).
for (const [room, trigger] of [['lily', 'lily:enter'], ['main', 'main:enter']]) {
  ev(`ev.${room}.enter`, `릴리 2부 — ${room === 'lily' ? '릴리의 컴퓨터를' : `${ROOM_LABEL[room]}를`} 처음 만지면 입장 대사(한 번)`, { phase: 'part2', trigger }, [
    ONCE('lily2Enter', 'ctx.vars.securityDone'),
    MUSIC('lily-p2'), // Le Carrousel(메인) — 보안 파일이 열릴 때까지
    ...SAY_ECHO('dlg.lily2-enter', room),
    E('if (ctx.vars.securityDone) return false;'), // 입장 대사 중에 이미 4610을 풀었으면 짚지 않는다(2026-11-15)
    ATTENTION('main', 'security'), // "메인 데이터베이스에 보안 파일이 하나 있었어."
    EXPECT('main', 'security'),
  ]);
}
// 고백 영상(fx film, 메인 — site ConfessionFilm): 이름 치환 뒤 14-13부터 14-30까지 옛 필름처럼 돌려 보는 파스텔 그림 슬라이드(2026-11-14).
// 줄이 시작될 때(앞 줄 뒤 cue) 그 줄의 장면을 보낸다. 자막은 영상이 따로 띄우지 않는다 — 엔딩 자막(sp-end)이 이 대사에도 뜬다. 14-27 뒤 정적은 화면을 어둡게(dim),
// 14-28이 시작할 때 노아의 간섭으로 초록 지지직(burst). 14-31(최종 콘솔을 열게)이 시작하면 film-end — 필름이 걷히고 콘솔로 돌아온다.
// 장면은 한 장을 11초 넘게 보여 주도록 줄을 묶었다(장면 사이는 crossfade). 장면 번호는 ConfessionFilm의 SCENES와 같다.
// 2번(방)은 14-16·17에 에바 혼자(벽이 빈 그림), 릴리가 한 명씩 소개할 때마다 벽에 그림자가 하나씩 뜬다 — 줄 시작 뒤 ms는 14-18 음원(7320ms)의 무음 구간을 잰 값
// (1856~2001·2247~2766·4269~4751ms 사이 — "나는 곁에서 너를 지켜 줬고," 릴리 0 · "용기가 없을 때는 알렉스가," 2770 · "궁금한 게 생기면 오펠리아가" 4750). 타이머는 클라이언트가 건다.
const FILM_REVEAL = { '14-18': [[0, 'lily'], [2770, 'alex'], [4750, 'ophelia']], '14-19': [[0, 'noah']] };
// 3번(새벽)은 줄이 흐르는 동안 손잡은 다섯이 손을 놓고 서로에게서 옆으로 멀어진다(크기는 그대로. hold = 가만히 서 있는 ms, recede = 멀어지는 데 걸리는 ms. 14-23 음원 12216ms — 첫 문장 "처음에는 그냥 상상 속 친구였어."(무음 2726~3508ms)까지 가만히 있다가 "그런데…"부터 멀어져 끝나기 조금 앞에서 멈춘다). 4번은 14-26 줄이 시작될 때 릴리가 고개를 떨군다(bow, 14-27 끝까지).
const FILM_RECEDE = { '14-23': { hold: 3500, recede: 8200 } };
const FILM_BOW_FROM = '14-26';
const FILM_SCENES = { '14-13': 1, '14-16': 2, '14-23': 3, '14-24': 4, '14-28': 5 };
const FILM_END_AT = '14-31';
const filmCues = (key, from) => {
  const lines = DIALOGUES[key];
  const cues = {};
  let scene = 0;
  for (let i = AT(key, from); i < lines.length; i++) {
    const { no } = lines[i];
    if (no === FILM_END_AT) { cues[i - 1] = [FX('main', 'film-end')]; break; }
    scene = FILM_SCENES[no] ?? scene;
    cues[i - 1] = [FX('main', 'film', { scene, dim: no === '14-27~', burst: no === '14-28', ...(FILM_REVEAL[no] && { reveal: FILM_REVEAL[no] }), ...FILM_RECEDE[no], ...(scene === 4 && i >= AT(key, FILM_BOW_FROM) && { bow: true }) })];
  }
  return cues;
};
const CONFESSION_CUES = filmCues('dlg.lily2-confession', '14-13');
CONFESSION_CUES[AT('dlg.lily2-confession', '14-28') - 1].push(MUSIC('lily-confession-noah')); // 고백 영상에 노아가 나타나는 줄부터 곡을 바꾼다(곡 미정, 2026-11-14)
CONFESSION_CUES[AT('dlg.lily2-confession', '14-12')].unshift(FX('main', 'rename-last-record', {}, true), FX('main', 'rename-all-records', {}, true), ...ROOMS.map((r) => FX(r, 'rename-applied')));
// 고백이 끝난 뒤 → 최종 콘솔(LOVE 장면). 처음 고백(ev.p2.security)과 탈출 엔딩 뒤 다시 시도(reset.retry → ev.p2.retry)가 함께 쓴다.
const CONFESSION_TAIL = [
  FX('main', 'film-end'), // 대사를 건너뛰어 남은 cue가 실행되지 않아도 영상은 여기서 걷힌다
  // 고백을 건너뛰어 14-12 cue가 실행되지 않았어도 이후 기록은 이름이 바뀐 상태로 열린다(rename-applied는 멱등).
  ...ROOMS.map((r) => FX(r, 'rename-applied')),
  MUSIC('off'), // 고백이 끝났다
  PHASE('ending'), ...GOTO('p2-confession', ['main', 'lily']),
  REVEAL('main', { screen: 'alone' }), // 최종 콘솔(본인 확인 화면)이 뜬 뒤에
  ...SAY('dlg.love-intro', 'main'), // "최종 제어 레버를 다시 활성화합니다…" → 질문 → 알렉스·노아의 말(엔터 전). 환청 효과는 넣지 않는다 — ALONE 화면은 말하는 인물의 글자가 흔들린다(2026-11-14)
];
ev('ev.p2.security', '릴리 2부 — 보안 파일 잠금 해제 → 릴리 고백(이름 치환) → 최종 콘솔(LOVE 장면)', { phase: 'part2', kind: 'manual', trigger: 'internal:security-open' }, [
  CLEAR_IDLE('main'),
  ...PACE('secu'),
  MUSIC('off'), // Le Carrousel을 끈다
  SFX('sfx.unlock', 'main'),
  ...SAY('dlg.lily2-open', 'main'), // "보안 파일의 잠금을 해제합니다."
  ...GOTO('p2-security', ['main', 'lily']),
  MUSIC('lily-confession'), // 릴리 고백 곡 — 고백이 끝날 때까지
  // "이제 더 숨길 이유는 없네." 뒤: 마지막 기록이 다시 뜨며 이름이 '에바'로 바뀌고(awaited) → 다른 기록들이 지나가며 바뀐다(awaited) → 이후 모든 기기의 기록은 바뀐 상태로 열린다.
  // 14-12 뒤 cue: 이름 치환(awaited) → 고백 영상 시작(14-13). 그 뒤 줄마다 장면(CONFESSION_CUES).
  ...SAY_ECHO('dlg.lily2-confession', 'main', CONFESSION_CUES),
  ...CONFESSION_TAIL,
]);
// 두 트리거 중 먼저 온 것만(vars.securityDone). 고백은 페이즈를 넘기므로 부르기만 하고 기다리지 않는다.
for (const [room, trigger] of [['main', 'main:security-ok'], ['lily', 'lily:security-ok']]) {
  ev(`ev.${room}.security-ok`, `릴리 2부 — 보안 파일 4610 정답(${ROOM_LABEL[room]})`, { phase: 'part2', trigger }, [
    E('if (ctx.vars.securityDone) return false; ctx.vars.securityDone = true;'),
    CALL('ev.p2.security', false),
  ]);
}

// ── 2부 공통 이벤트 생성 ──
// (b) 입력창 닫힘: 방마다 첫 마디와 다시 여는 명령. 릴리의 방 차례에는 메인(보안 파일)이 보낸다.
const INPUT_CLOSED = {
  alex: { first: 'dlg.alex2-closed', reopen: [VEA_OPEN('alex', 'comm'), REVEAL('alex', { doc: 'comm', paragraph: 'c1-19' }), ATTENTION('alex', 'input')] },
  ophelia: { first: 'dlg.ophelia2-closed', reopen: [VEA_OPEN('ophelia', 'report'), REVEAL('ophelia', { doc: 'report', section: 'input' }), ATTENTION('ophelia', 'input')] },
  noah: { first: 'dlg.noah2-closed', reopen: [VEA_OPEN('noah', 'cube')] },
  eva: { first: 'dlg.eva2-closed', reopen: [VEA_OPEN('eva', 'transmit')] }, // 파일을 다시 열어 코드 입력창(p2-code)을 띄운다
  main: { first: 'dlg.lily2-closed', reopen: [VEA_OPEN('main', 'security')] }, // 보안 파일의 암호 입력창
};
for (const [r, { first, reopen }] of Object.entries(INPUT_CLOSED)) {
  ev(`ev.${r}.input-closed`, `${ROOM_LABEL[r]} 2부 — 입력창을 닫음 → 비아 한마디(두 번까지) → 다시 연다`, { phase: 'part2', trigger: `${r}:input-closed` }, [
    E(`ctx.vars.closed = Object.assign({}, ctx.vars.closed); ctx.vars.closed['${r}'] = (ctx.vars.closed['${r}'] || 0) + 1;`),
    CALL(`ev.${r}.input-closed-1`), CALL(`ev.${r}.input-closed-2`),
    ...reopen,
  ]);
  [first, 'dlg.closed-again'].forEach((dlg, i) =>
    ev(`ev.${r}.input-closed-${i + 1}`, `${ROOM_LABEL[r]} 2부 — 입력창 닫음 ${i + 1}번째 대사`, { phase: 'part2', kind: 'manual', trigger: `internal:${r}:input-closed-${i + 1}` }, [
      E(`if ((ctx.vars.closed || {})['${r}'] !== ${i + 1}) return false;`), ...SAY(dlg, r),
    ]));
}
// (c) 차례 아님(방마다 따로 센다 — ctx.vars.notTurn[방], 2026-11-14): 방마다 1·2번째는 각자의 대사, 3번째부터는 누를 때마다 "너랑 말 안 해."를 계속 반복한다(화면에는 비아 로고).
for (const r of OTHERS) {
  ev(`ev.${r}.not-turn`, `${ROOM_LABEL[r]} 2부 — 차례가 아닌 방을 누름 → 비아(세 번까지)`, { phase: 'part2', trigger: `${r}:not-turn` }, [
    E(`ctx.vars.notTurn = Object.assign({}, ctx.vars.notTurn); ctx.vars.notTurn['${r}'] = (ctx.vars.notTurn['${r}'] || 0) + 1;`),
    ...[1, 2, 3].map((n) => CALL(`ev.${r}.not-turn-${n}`)),
  ]);
  for (const n of [1, 2, 3]) {
    ev(`ev.${r}.not-turn-${n}`, `${ROOM_LABEL[r]} 2부 — 차례 아님 ${n}번째 대사`, { phase: 'part2', kind: 'manual', trigger: `internal:${r}:not-turn-${n}` }, [
      // 세 번째 대사("너랑 말 안 해.")는 그 뒤로도 누를 때마다 계속 반복한다(2026-11-14).
      E(`if ((ctx.vars.notTurn || {})['${r}'] ${n === 3 ? '<' : '!=='} ${n}) return false;`), ...SAY(`dlg.not-turn-${n}`, r),
    ]);
  }
}
// 규칙: 비아가 대사로 짚은 화면 대상(파일·입력칸·버튼)은 그 대사 직후 ATTENTION으로 바로 밝힌다. EXPECT의 방치 하이라이트는 그 위에 덧붙는 재안내다.
// (a) 방치 하이라이트: EXPECT가 쓴 대상마다 하나(재진입 허용 — 최신 기한만 통과).
for (const [room, target, ms, then] of IDLE_TARGETS) {
  ev(`ev.idle.${room}.${target}`, `2부 방치 — ${ROOM_LABEL[room]} ${target} 하이라이트`, { phase: 'part2', trigger: `idle:${room}:${target}`, reentry: true }, [
    WAIT(ms),
    E(`if ((ctx.vars.idle || {})['${room}'] !== '${target}' || Date.now() + 500 < ((ctx.vars.idleAt || {})['${room}'] || 0)) return false;`),
    ATTENTION(room, target),
    ...then,
  ]);
}

// ── 클라이맥스·엔딩 ──
// ALONE 제출 → "틀렸습니다" → 글자 연출(love-letters:*, 모두 awaited라 연출 동안 대사가 멈췄다가 이어진다). 줄은 대본 번호로 찾는다(AT).
// V 등장(15-10 뒤) → V→VEA→EVA(15-16 뒤) → EVA→VEA→V(15-19 뒤) → A 소멸·LONE(15-24 뒤) → N 회색·밑줄 주황(15-32 뒤) → 대사 끝 V 드래그.
const LOVE = (no) => AT('dlg.love-scene', no);
ev('ev.main.alone-wrong', '클라이맥스 — ALONE 제출 → 틀렸습니다 → V 등장·변형 → A 소멸 → N 회색 → V 드래그', { phase: 'ending', trigger: 'main:alone-wrong' }, [
  FX('main', 'lock-input'), // 연출: 다른 글자 입력 차단(틀렸습니다 — 빨강)
  ...SAY('dlg.love-scene', 'main', {
    // 비아가 "…더는 모르는 척 못 하겠다."(15-10)를 말하기 시작할 때 릴리 고백 곡을 다시 튼다(2026-11-15) — 고백이 끝날 때 껐던 곡(MUSIC off). LOVE를 넣고 레버 대기 곡(main.lever-wait)이 이어받는다.
    [LOVE('15-10') - 1]: [MUSIC('lily-confession')],
    [LOVE('15-10')]: [FX('main', 'love-letters:v-appear', {}, true)],
    [LOVE('15-16')]: [FX('main', 'love-letters:morph-out', {}, true)],
    [LOVE('15-19')]: [FX('main', 'love-letters:morph-back', {}, true)],
    [LOVE('15-24')]: [FX('main', 'love-letters:vanish-a', {}, true)],
    [LOVE('15-32')]: [FX('main', 'love-letters:n-gray', {}, true)],
  }),
  FX('main', 'love-letters:v-ready', {}, true), // "그걸 알고도 앞으로 갈 수 있게끔." 뒤 V 드래그 가능(마지막 줄 뒤 cue는 실행되지 않아 대사 뒤에 둔다)
  ...GOTO('end-love-v', ['main']), // V 드래그 가능 상태를 durable state로 남긴다
]);
ev('ev.main.love-complete', '클라이맥스 — LOVE 완성 → 비아의 말 → 엔터로 입력하기를 기다림', { phase: 'ending', trigger: 'main:love-complete' }, [
  ...SAY('dlg.love-correct', 'main'), // LOVE가 완성된 화면 위에서
  ...GOTO('end-love-ready', ['main']), // 입력(엔터) 대기를 durable state로 남긴다 — 새로고침해도 LOVE가 켜진 채 입력 버튼이 살아 있다
]);
ev('ev.main.love-submit', '클라이맥스 — LOVE 입력(엔터) → "정답입니다." → 레버 재활성화 → 최종 선택 대사 → 레버 대기 시작', { phase: 'ending', trigger: 'main:love-submit' }, [
  FX('main', 'love-letters:correct', {}, true), // 화면에 "정답입니다."(awaited)
  ...SAY('dlg.love-activated', 'main'), // 『탈출』 프로젝트의 최종 제어 레버가 다시 활성화되었습니다.
  LEVER_RESET(), // 레버가 켜지기 전에 비운다 — 최종 대사 도중에 당겨도(실물 레버) leverDone이 되돌아가지 않게
  ...APPLY('end-lever'), // 모든 기기(2026-11-16): 알렉스·오펠리아·노아·릴리는 3D 행성 로고(idle planet), 에바는 『행성·탈출』 프로젝트 설계도(end-design)
  ...SAY_ECHO('dlg.lever-final', 'main', {}, LEVER_ECHO), // 사람들이 한 명씩 말할 때마다 그 사람 색으로 지직거린다(2026-11-14)
  // 레버 대기 시작: 자동 진행(10초 간격)은 기다리지 않고 띄운다. 힌트폰 문제 16 힌트는 ev.lever.hint가 다음 단계를 바로 재생한다. 대사 도중에 이미 당겼으면 시작하지 않는다.
  E('if (ctx.vars.leverDone) return false; ctx.vars.leverWait = true;'),
  MUSIC('main.lever-wait'), // 초반부 곡(이미 올라가 있는 bgm.opening) — 심장 소리(6단계 뒤)나 레버 동작이 이어받는다
  CALL('ev.lever.auto', false),
]);
// ── 레버 앞 대기 6단계(16-07…16-14) ──
// 단계마다 한 번만: 대기 중(leverWait)이고, 레버를 아직 움직이지 않았고(leverDone), 이 단계를 아직 재생하지 않았을 때(leverStage < N). 대사는 잠그지 않는다(레버는 실물).
const LEVER_STAGE = (n) => E(`if (!ctx.vars.leverWait || ctx.vars.leverDone || (ctx.vars.leverStage || 0) >= ${n}) return false; ctx.vars.leverStage = ${n};`);
// 단계 연출이 이어지는 동안(lever-cue on → off) 레버 화면의 「노아의 방주」·『행성』 지직임은 쉰다(2026-11-16 — 노아가 말하는 동안 머무는 「노아의 방주」는 그대로).
const leverStage = (n, label, steps) => ev(`ev.lever.stage-${n}`, `엔딩 — 레버 대기 ${n}단계: ${label}`, { phase: 'ending', trigger: `lever:stage-${n}` }, [LEVER_STAGE(n), FX('main', 'lever-cue', { on: true }), ...steps, FX('main', 'lever-cue', { on: false })]);
leverStage(1, '노아 "뭘 기다려"', [...DLG_ECHO('dlg.lever-wait-1', 'main', {}, LEVER_ECHO)]);
leverStage(2, '에바의 메모가 스침 → "방금 그거 뭐였지?"', [
  FX('main', 'memo-flash', { text: MEMO_FLASH_TEXT, hold: true }), // 화면이 지직거리며 파란 글씨가 뜬다(16-08과 같은 문장) — 에바의 줄이 끝날 때까지 남는다(2026-11-16)
  DLG('dlg.lever-wait-2', 'main', { 0: [FX('main', 'memo-flash', { off: true })] }), // 에바의 메모(화면에 글로 뜬다) 뒤 글씨를 걷고 비아 — 지직거림 없음
  FX('main', 'memo-flash', { off: true }), // 안전장치(대사가 끊겨도)
]);
leverStage(3, '노아 "계속 서 있을 거야?"', [...DLG_ECHO('dlg.lever-wait-3', 'main', {}, LEVER_ECHO)]);
leverStage(4, '오펠리아 "혹시 다른 방법은 없을까?"', [...DLG_ECHO('dlg.lever-wait-4', 'main', {}, LEVER_ECHO)]);
leverStage(5, '링이 끼워진 레버가 스침 → 릴리', [
  FX('main', 'lever-ring', { hold: true }), // 화면이 다시 지직거리며 링이 끼워진 레버의 전체 모습 — 대사가 끝날 때까지 남는다(2026-11-16)
  ...DLG_ECHO('dlg.lever-wait-5', 'main', {}, LEVER_ECHO),
  FX('main', 'lever-ring', { off: true }),
]);
leverStage(6, '"나 살고 싶어" → 심장 소리', [
  ...DLG_ECHO('dlg.lever-wait-6', 'main', {}, LEVER_ECHO),
  E('if (!ctx.vars.leverWait || ctx.vars.leverDone) return false;'), // 대사 도중 레버를 움직였거나(엔딩이 stopDialogue로 끊는다) 건너뛰기로 대기가 끝났으면 심장 소리를 다시 켜지 않는다
  BGM('bgm.heartbeat', 'main', true), // 이후 심장 소리가 반복되고
  FX('main', 'heartbeat', { on: true }), // 화면이 그 박자로 희미하게 뛴다
]);
// 자동 진행: 10초 간격(2026-11-14: 20 → 10초, 2026-11-16: 잠깐 7초였다가 다시 10초)으로 다음 단계를 부른다. 힌트로 이미 재생한 단계는 그 단계의 guard에서 건너뛴다.
// 레버를 움직였거나 6단계까지 끝났거나 건너뛰기로 대기가 끝났으면(leverWait false) 멈춘다.
const LEVER_AUTO_MS = 10000;
ev('ev.lever.auto', '엔딩 — 레버 대기 자동 진행(10초 간격)', { phase: 'ending', kind: 'manual', trigger: 'lever:auto' }, [1, 2, 3, 4, 5, 6].flatMap((n) => [
  WAIT(LEVER_AUTO_MS),
  E('if (!ctx.vars.leverWait || ctx.vars.leverDone || (ctx.vars.leverStage || 0) >= 6) return false;'),
  CALL(`ev.lever.stage-${n}`),
]));
// 엔딩 공통: 레버 화면이 final일 때만(엔딩 페이즈는 고백·LOVE 장면부터라 그 전의 당김은 무시한다), 한 번만(leverDone — 레버를 내린 뒤 올려도 다른 엔딩이 겹치지 않는다.
// 대기 단계·자동 진행도 이 값으로 멈춘다) → 대기 대사·심장 소리·펄스를 끊는다. 연결 여부는 보지 않는다(당겼다면 꽂혀 있는 것이다).
const CUT_WAIT = [
  E("if (ctx.vars.leverView !== 'final' || ctx.vars.leverDone) return false; ctx.vars.leverDone = true; ctx.vars.leverAttached = true; ctx.vars.leverBlocked = false;"),
  STOPDLG('main'), STOPBGM('main'), FX('main', 'heartbeat', { on: false }), FX('main', 'glitch', { on: false, hold: true }), FX('main', 'lever-block', { on: false }), // 다시 시도 뒤 내림의 에바 차례(ev.lever.down.blocked)도 끈다
];
const ESC2 = (no) => AT('dlg.ending-escape-2', no);
// 탈출(BAD) 엔딩의 심장 소리 플레이어. 노래(엔딩 곡)는 main-player에서 끝까지 흐르므로 겹쳐 울리려면 다른 플레이어여야 한다(lily-player도 speakerDeviceId가 'main' — 같은 스피커).
const HEART_PLAYER = 'lily';
// 엔딩이 끝나고 끝 카드(fx end-card — "지금까지 『행성·탈출』이었습니다.")가 뜨기까지의 여운.
const END_CARD_WAIT_MS = 2500;
// 행성 엔딩 크레딧이 다 올라가는 시간(fx end-card의 rollMs로 내려보낸다 — 클라이언트는 받은 값대로 올린다)과, 그 뒤 끝 카드 문구를 보여 주는 시간.
// 둘이 지나면 메인이 기록 화면(main.result — 기념 사진용)으로 바뀐다(2026-11-17).
const CREDITS_ROLL_MS = 45000;
const END_TITLE_HOLD_MS = 8000;
// 다시 시도한 뒤(retryUsed)에는 탈출을 다시 고를 수 없다(2026-11-15): 레버를 내리면 엔딩 없이 메인 레버 화면이 에바 차례로 머문다(2026-11-16 — fx lever-block:
// 파란 지직거림·「『행성』 레버」·「다른 방법은 언제나 있어.」). 중간으로 되돌리면(ev.lever.mid.blocked) 풀리고, 올리면 CUT_WAIT가 끄고 행성 엔딩.
// 환청 지직거림(glitch)과 따로 둔다 — 레버 대기 중 노아·오펠리아 환청이 겹쳐도 서로 끄지 않는다. 「엔딩 보기 — 탈출」(skip.view-escape)은 endView로 이 막음을 한 번 지나간다.
ev('ev.lever.down.blocked', '엔딩 — 다시 시도 뒤 레버 아래로: 엔딩 없이 에바 차례(파란 지직)', { phase: 'ending', kind: 'manual', trigger: 'internal:lever-down-blocked' }, [
  E("if (ctx.vars.retryUsed !== true || ctx.vars.endView === true || ctx.vars.leverView !== 'final' || ctx.vars.leverDone) return false; ctx.vars.leverBlocked = true;"),
  FX('main', 'lever-block', { on: true }), // 다시 내려도 다시 보낸다(멱등)
]);
ev('ev.lever.mid.blocked', '엔딩 — 다시 시도 뒤 내렸던 레버를 중간으로: 에바 차례 풀기', { phase: 'ending', trigger: 'lever:mid' }, [
  E('if (ctx.vars.leverBlocked !== true || ctx.vars.leverDone) return false; ctx.vars.leverBlocked = false;'),
  FX('main', 'lever-block', { on: false }),
]);
ev('ev.lever.down.ending', '엔딩 — 레버 아래로 → 탈출 엔딩 (BAD)', { phase: 'ending', trigger: 'lever:down' }, [
  CALL('ev.lever.down.blocked'),
  E('const view = ctx.vars.endView === true; ctx.vars.endView = false; if (ctx.vars.retryUsed === true && !view) return false;'),
  ...CUT_WAIT,
  // 레버를 내린 뒤 레버 화면(2026-11-16): 『행성』 레버(에바 차례) 지직임은 없다(lever-escape start) → 17-07("…『노아의 방주』로 전환합니다.") 뒤로는 「노아의 방주」·초록 「『노아의 방주』 프로젝트를 실행합니다.」로 고정(ark).
  FX('main', 'lever-escape', { step: 'start' }),
  ...SAY('dlg.ending-escape-1', 'main', {
    [AT('dlg.ending-escape-1', '17-07')]: [FX('main', 'lever-escape', { step: 'ark' })],
    [AT('dlg.ending-escape-1', '17-01')]: [BGMVOL('main', ENDING_SONG_TALK_BASE_PERCENT), BGM('bgm.ending-ark', 'main', false)], // "탈출 절차를 시작합니다" 뒤 노래(대사 중에는 20%) — 방주 엔딩 전용 곡
    // 실제 조명 암전은 수동이다: "선내 전원 차단을 시작합니다."(17-11)가 끝나고 비아의 "잠깐, 잠깐만—"(17-12)이 시작될 때 총괄이 끈다(2026-11-15).
    [AT('dlg.ending-escape-1', '17-11')]: [NOTIFY('암전 — 총괄: 지금 조명을 끄세요(비아 "잠깐, 잠깐만—")')],
  }),
  BGMVOL('main', ENDING_SONG_FULL_PERCENT), // 대사가 끝나면 노래는 기본 크기로
  // 연출: 시스템 로그가 하나씩 꺼지는 셧다운(클라이언트가 끝내면 ack). 노래는 계속 흐른다. 그 뒤 암전 state.
  FX('main', 'shutdown', {}, true), // 전원이 꺼져도 노래(엔딩 곡)는 끄지 않는다 — 어둠 속에서도 끝까지 이어지고, 심장 소리는 그 위에 겹쳐 울린다
  ...APPLY('end-escape'),
  WAIT(1500),
  // 심장 소리는 17-30("…이제 눈만 감으면 돼.")이 시작될 때 처음 나온다(2026-11-15 — 전에는 암전 직후부터). 17-29 뒤 cue = 17-30 시작.
  // bgm.heartbeat-fade는 한 번만 도는 23.5초 음원: 17-30 동안은 원래 박자, 이후 간격이 늘며 약해지다 17-34 무렵 마지막 박동(HEART_FADE_BEATS_S).
  // 노래(main-player)와 겹쳐 울리도록 다른 플레이어로 튼다(플레이어 하나에는 BGM이 하나). 화면 펄스는 같이 켜고, 17-30 뒤 느려진다.
  ...SAY('dlg.ending-escape-2', 'main', {
    [ESC2('17-29')]: [BGM('bgm.heartbeat-fade', HEART_PLAYER, false), FX('main', 'heartbeat', { on: true })],
    [ESC2('17-30')]: [FX('main', 'heartbeat-slow')],
  }),
  STOPBGM(HEART_PLAYER), FX('main', 'heartbeat', { on: false }), // 심장 소리만 멈춘다(음원은 이미 끝났다 — 안전장치) — 노래는 그대로 끝까지
  WAIT(END_CARD_WAIT_MS), // 어둠 속의 여운
  E('ctx.vars.retryOpen = true;'), // 끝 카드의 "다시 시도" 예(main:retry)를 받는 구간
  FX('main', 'end-card', { retry: true }),
  STOP_CLOCK(),
]);
ev('ev.lever.up.ending', '엔딩 — 레버 위로 → 행성 엔딩 (GOOD)', { phase: 'ending', trigger: 'lever:up' }, [
  ...CUT_WAIT,
  // 기록 화면(main.result)에 띄울 값은 레버를 올린 지금 정한다: 방탈출 시작(startAt)부터 걸린 시간, 힌트를 펼친 문제 수.
  E("ctx.vars.clearMs = ctx.vars.startAt ? Math.max(0, Date.now() - ctx.vars.startAt) : 0; ctx.vars.hintCount = String(ctx.vars.hintsUsed || '').split(',').filter(Boolean).length;"),
  // 송출 화면을 대사 앞에 켠다 — 화면은 서버가 단계를 정한다(fx signal-step): 실행 문구(18-01~03) → 에바 메모를 18-04…18-10 대사가 시작되는 순간 한 줄씩 → 대사 끝에 송출.
  // 클라이언트 타이머는 이 신호가 오면 멈춘다(새로고침·건너뛰기에서만 타이머로 진행).
  ...GOTO('end-planet', ['main']),
  FX('main', 'signal-step', { step: 'intro' }),
  ...SAY('dlg.ending-planet-1', 'main', Object.fromEntries([['18-03', 0], ['18-04', 1], ['18-05', 2], ['18-06', 3], ['18-08', 4], ['18-09', 5]]
    .map(([no, i]) => [AT('dlg.ending-planet-1', no), [FX('main', 'signal-step', { step: 'memo', i })]]))), // cue는 그 줄이 끝난 뒤 = 다음 메모 줄(18-04…)의 낭독이 시작될 때
  FX('main', 'signal-step', { step: 'transmit' }), // "공개 구조 신호 송출을 준비합니다"(마지막 줄) 뒤
  WAIT(1500), // 송출 로그가 올라오기 시작할 시간
  BGMVOL('main', ENDING_SONG_TALK_BASE_PERCENT), BGM('bgm.ending', 'main', false), // 스피커에서 에바가 넣어 둔 노래(대사 중에는 20%)
  ...SAY('dlg.ending-planet-2', 'main'),
  BGMVOL('main', ENDING_SONG_FULL_PERCENT), // 대사가 끝나면 노래는 기본 크기로 // 노래는 끝까지 이어진다(2026-11-14: 18-35 뒤 심장 소리 BGM이 노래를 대신하던 것을 뺐다 — 심장 파형은 송출 화면이 그린다)
  FX('main', 'signal-burst'), // 마지막 줄("여기는 알파…") 뒤 강조. 마지막 줄 뒤 cue는 실행되지 않아 대사 뒤에 둔다
  WAIT(END_CARD_WAIT_MS), // 강조(1초)가 지나고
  E("ctx.vars.gameOver = 'planet';"), // 게임 끝(운영 노트북 auto-report.mjs가 보고 운영기록을 쓴다)
  FX('main', 'end-card', { retry: false, credits: true, rollMs: CREDITS_ROLL_MS }), // 끝 카드 — 행성 엔딩은 "다시 시도"가 없고, 문구 앞에 엔딩 크레딧이 올라간다(2026-11-16, 노래는 그대로 흐른다)
  // 크레딧이 시작되면 다섯 방 바탕화면을 모두 풀어 둔다(2026-11-16) — 2부를 마친 모습(USER 카드·열어 둔 설계도 대신), 파일을 눌러 다시 볼 수 있다.
  ...P2_ORDER.map((r) => roomCmd(r, END_CREDITS_ROOMS, CKI['end-planet'])),
  STOP_CLOCK(),
  // 크레딧과 끝 카드 문구가 지나면 기록 화면(2026-11-17): 로고·『행성·탈출』·클리어 시간·힌트 사용 횟수가 떠 있는 채로 끝난다(기념 사진용). 노래는 그대로 흐른다.
  // 건너뛰기·리셋이 그사이에 오면 이 기다림 뒤의 RUN_GUARD가 멈춘다.
  WAIT(CREDITS_ROLL_MS + END_TITLE_HOLD_MS),
  SS('main', 'main.result', { clearMs: '{{vars.clearMs}}', hints: '{{vars.hintCount}}' }),
]);
// 세션 종료는 운영자가 엔딩 화면을 충분히 보여 준 뒤 수동으로 한다(어떤 엔딩이든 성공). 노래·심장 소리를 모두 멈춘다.
ev('ev.end.finish', '엔딩 — 세션 종료 (운영자 수동, 어떤 엔딩이든 성공)', { phase: 'ending', kind: 'manual', trigger: 'end:finish', manual: true }, [STOPBGM('main'), STOPBGM(HEART_PLAYER), END('success')]);

// ── 공통: 음성 포함 문서를 열면 대사 재생(잠금 포함). 클라이언트가 그 문서(구역)를 처음 열 때 한 번만 보낸다(1회용 — 다시 열면 1부든 2부든 글만 보인다) ──
// 음성 줄 → 문서의 줄(문단) id 표(*_LINES)로 read-highlight를 보낸다. 같은 문단이 이어지면 다시 보내지 않는다. 재생이 끝나면 audio.viz off → 읽음.
// 2부 복구 음성(c2-n)은 ev.alex.comm2-opened가 복구 연출 뒤 직접 재생한다.
ev('ev.alex.play-comm1', '알렉스 — 통신 기록 재생(제17행성일)', { trigger: 'alex:play-comm1' }, PLAY('dlg.alex-comm1', 'alex', 'comm', COMM1_LINES));
ev('ev.eva.play-memo', '에바 — 메모 재생', { trigger: 'eva:play-memo' }, PLAY('dlg.eva-memo', 'eva', 'memo', EVA_MEMO_LINES));
// 노아 메모(음성 1줄, 문단 nm-1).
ev('ev.noah.play-memo', '노아 — 메모 재생', { trigger: 'noah:play-memo' }, PLAY('dlg.noah-memo', 'noah', 'memo', everyLine('nm', 1)));
// 분기 메모(노아 세 줄 nm-1~3 + 시스템 한 줄): "재미없게." 뒤 → 시스템 "추가 잠금이 해제되어 있습니다".
ev('ev.noah.play-memo-early', '노아(분기) — 메모 재생(벌써 열어 봤잖아)', { trigger: 'noah:play-memo-early' },
  PLAY('dlg.noah-early', 'noah', 'memo', everyLine('nm', 3), { 2: [HIGHLIGHT('noah', 'memo', null), WAIT(600)] }));
// 노아의 숨겨진 기록(오펠리아 보고서의 noah-hidden 구역, nh-1…nh-9): 구역 페이지가 그려진 뒤 재생하고, 끝나면 그 구역만 읽음.
ev('ev.ophelia.play-hidden', '오펠리아 — 노아의 숨겨진 기록 재생', { trigger: 'ophelia:play-hidden' }, PLAY('dlg.noah-hidden', 'ophelia', 'report', NOAH_HIDDEN_LINES, {}, { section: 'noah-hidden' }));
// 마지막 기록(릴리의 컴퓨터, lr-1…lr-5): 에바의 목소리, 7-18만 노아.
ev('ev.lily.play-last-record', '릴리의 컴퓨터 — 마지막 기록 재생', { trigger: 'lily:play-last-record' }, PLAY('dlg.last-record', 'lily', 'last-record', LAST_RECORD_LINES));

// ── 힌트폰: 원본 7점 패턴 판정과 운영자 채팅 ──
ev('ev.phone.bonus-submit', '힌트폰 — 패턴 제출', { trigger: 'phone:bonus-submit' }, [
  E(`return (${validatePhonePattern.toString().replace(/\r/g, '')})(ctx, ${JSON.stringify(BONUS_PATTERN)}, ${JSON.stringify(BONUS_HTML)});`),
  { id: id('bonus'), type: 'sendMessage', deviceId: 'hintphone', messageId: 'phone.bonus', values: {
    requestId: '{{vars.phoneBonusResult.requestId}}', solved: '{{vars.phoneBonusResult.solved}}', html: '{{vars.phoneBonusResult.html}}',
  }, waitUntilEnd: false },
]);
// 힌트폰에서 코드를 넣으면(phone:code-seen, payload.codes = 그 힌트의 코드·별칭을 쉼표로) 넣어 본 코드에 더해 방 화면에 알린다 — 아직 안 넣은 STORY 배지만 반짝인다(2026-11-16).
ev('ev.phone.code-seen', '힌트폰 — 코드 입력 → 스토리 코드 배지 반짝임 끄기', { trigger: 'phone:code-seen', reentry: true }, [
  E("const seen = new Set(String(ctx.vars.codesSeen || '').split(',').filter(Boolean)); const n = seen.size; for (const c of String(ctx.payload?.codes ?? '').toUpperCase().split(',')) if (/^[A-Z0-9]{2,8}$/.test(c)) seen.add(c); if (seen.size === n) return false; ctx.vars.codesSeen = [...seen].join(',');"),
  ...ROOMS.map(HINT_SEEN),
]);
// 힌트폰이 연결될 때마다(phone:hint-data) 힌트 데이터를 통째로 보낸다 — 코드 입력·「다음」·「정답」은 기기가 이 데이터로 바로 연다(서버에 묻지 않는다).
// 기기는 힌트를 펼치면 phone:hint-used:<코드>, 「다음」은 phone:hint-step:<코드>:<n>(n = 보인 힌트 번호), 「정답」은 phone:hint-answer:<코드>, 없는 코드는 phone:hint-wrong:<입력>을 보낸다(hint-used 말고는 이벤트 없음 — 세션 기록용).
ev('ev.phone.hint-data', '힌트폰 — 연결 때 힌트 데이터 보내기', { trigger: 'phone:hint-data', reentry: true }, [
  { id: id('hints'), type: 'sendMessage', deviceId: 'hintphone', messageId: 'phone.hints', values: { data: JSON.stringify(PHONE_HINTS) }, waitUntilEnd: false },
  E("if (!ctx.vars.pace) ctx.vars.pace = { kind: '', needMs: 0 };"), PACE_SEND(), // 진행 속도 경고 기준도 다시(새로고침·재접속)
]);
// 힌트 사용 횟수(2026-11-17, 행성 엔딩 기록 화면 main.result): 힌트를 펼친 문제 번호를 vars.hintsUsed에 모은다 — 한 문제는 몇 단계를 보든 한 번, 별칭 코드(D·O)도 같은 문제.
// 코드는 트리거 이름에 실려 오므로(세션 기록 때문에 — ops/tools/report.mjs) 힌트 코드마다 이벤트를 하나씩 둔다. 스토리카드만 있는 코드(PROL·FUEL)는 힌트가 아니라 없다.
for (const a of assets.filter((x) => x.kind === 'hint' && x.data.params?.type === 'hint')) {
  ev(`ev.phone.hint-used.${a.code.toLowerCase()}`, `힌트폰 — 힌트 사용 기록(${a.code}, 문제 ${Number(a.data.params.puzzle)})`, { trigger: `phone:hint-used:${a.code}`, reentry: true }, [
    E(`const used = new Set(String(ctx.vars.hintsUsed || '').split(',').filter(Boolean)); used.add('${a.data.params.puzzle}'); ctx.vars.hintsUsed = [...used].sort().join(',');`),
  ]);
}
// 2부 지도 창 누름(phone:quest-tap, payload.line = 보고 있는 phone.quest.line): 그 줄을 힌트폰에서만 다시 재생한다(누를 때마다).
// 재생 중 누름은 무시한다 — phoneSayUntil은 누를 때 잡고(두 번 연달아 눌러도 한 번만) 재생이 끝나면 푼다. 런이 끊겨도 2×길이+5초 뒤 저절로 풀린다.
const PHONE_SAY_MS = {};
const phoneSay = (evKey, trigger, name, dlg) => ev(evKey, name, { trigger }, [DLG(dlg, 'hintphone'), E('ctx.vars.phoneSayUntil = 0;')]);
for (const [no, texts] of Object.entries(PHONE_SAY)) {
  dialogue(`dlg.phone.${no}`, `비아 (힌트폰) — ${no}`, texts.map((t) => L('vea', t)));
  PHONE_SAY_MS[no] = 2 * dlgMs(`dlg.phone.${no}`) + 5000;
  phoneSay(`ev.phone.say.${no}`, `phone:say:${no}`, `힌트폰 — 비아 ${no} 재생(지도 창을 누름)`, `dlg.phone.${no}`);
}
// 1부 지도 창 누름(line 'turn'): 지금 승인 차례(vars.phoneTurn — phoneCmd가 체크포인트마다 적는다, "기록 확인 중"에도 그 사람)의 1-23…1-27을 힌트폰에서.
// 차례가 없으면(안전 모드 전·다섯 명 승인 뒤 DB 열림·전환부·2부) 침묵. 'turn:<사람>'을 직접 보내면 받지 않는다 — 차례는 서버만 정한다.
// 찾았어 → 힌트폰 지도 창 줄과 같은 9-10("열쇠 챙겼지? 그럼 알렉스 방으로 가 보자!")을 메인에서 먼저 말하고 2부로(2026-11-15). dlg.phone.* 정의 뒤에 둔다.
ev('ev.vea.found.yes', '전환부 — 비아 9-09 뒤 찾았어 → 9-10 알렉스 방으로 → 2부', { phase: 'transition', trigger: 'main:vea-found' }, [...VEA_TAKE('found'), ...SAY('dlg.phone.9-10', 'main'), ...VEA_TO_PART2]);
for (const p of P) {
  PHONE_SAY_MS[`turn:${p}`] = 2 * dlgMs(`dlg.approval-turn.${p}`) + 5000;
  phoneSay(`ev.phone.say.turn.${p}`, `phone:say:turn:${p}`, `힌트폰 — ${NAME[p]} 승인 차례 안내(1부 지도 창을 누름)`, `dlg.approval-turn.${p}`);
}
ev('ev.phone.quest-tap', '힌트폰 — 지도 창을 누름 → 지금 줄(1부는 승인 차례 안내)을 힌트폰에서 재생', { trigger: 'phone:quest-tap' }, [
  E('if (Object.values(ctx.vars.roomSay || {}).some((t) => t > Date.now())) return false;'), // 방 대사 중에는 침묵(힌트는 따로 — 막지 않는다)
  E(`const ms = ${JSON.stringify(PHONE_SAY_MS)}, line = String(ctx.payload?.line ?? ''), no = line === 'turn' ? 'turn:' + (ctx.vars.phoneTurn || '') : line; if (line.startsWith('turn:') || !Object.prototype.hasOwnProperty.call(ms, no) || Date.now() < (ctx.vars.phoneSayUntil || 0)) return false; ctx.vars.phoneSayUntil = Date.now() + ms[no]; ctx.trigger('phone:say:' + no);`),
]);
// 2부 재촉: NAG가 vars에 적은 줄을 NAG_MS 뒤(진행이 없으면) 힌트폰에서 말하고 스스로 다시 건다. 최신 기한만 통과(앞선 런은 guard에서 멈춘다).
// 방 대사·힌트폰 대사가 나오는 중이면 이번 차례만 말하지 않고 다음 차례를 기다린다.
ev('ev.phone.nag', '힌트폰 — 2부 진행이 없으면 지도 창 줄을 저절로 반복', { trigger: 'phone:nag', reentry: true }, [
  WAIT(NAG_MS),
  E(`if (ctx.vars.timeUp || !ctx.vars.nagStep || Date.now() + 500 < (ctx.vars.nagAt || 0)) return false; if (ctx.vars.nagEnter && (ctx.vars.once || {})[ctx.vars.nagEnter]) { ctx.vars.nagStep = ''; ctx.vars.nagLine = ''; return false; }`),
  E(`const ms = ${JSON.stringify(PHONE_SAY_MS)}, no = ctx.vars.nagLine; if (!Object.prototype.hasOwnProperty.call(ms, no)) return false; if (!Object.values(ctx.vars.roomSay || {}).some((t) => t > Date.now()) && Date.now() >= (ctx.vars.phoneSayUntil || 0)) { ctx.vars.phoneSayUntil = Date.now() + ms[no]; ctx.trigger('phone:say:' + no); } ctx.vars.nagAt = Date.now() + ${NAG_MS}; ctx.trigger('phone:nag');`),
]);
// 대화 기록은 세션 변수 chatLog(최근 300줄)에 쌓고, 바뀔 때마다 운영자 창에 통째로 보낸다(op.chat). 새 세션 시작·전체 리셋(프롤로그)에서 힌트폰과 함께 비운다(CHAT_CLEAR). 다른 건너뛰기는 지우지 않는다.
const CHAT_PUSH = (from) => E(`const t = typeof ctx.payload?.text === 'string' ? ctx.payload.text.trim() : ''; if (!t || t.length > 1000) return false; const log = (ctx.vars.chatLog || []).concat([{ from: '${from}', text: t, at: Date.now() }]).slice(-300); ctx.vars.chatLog = log; ctx.vars.chatLogJson = JSON.stringify(log); ctx.vars.chatLast = t;`);
ev('ev.phone.chat', '힌트폰 — 운영자에게 메시지', { trigger: 'phone:chat', reentry: true }, [
  CHAT_PUSH('player'),
  // 대시보드 알림은 띄우지 않는다(2026-11-14 — 운영자 채팅 창으로 본다).
  CHAT_TO_OP(),
]);
ev('ev.op.reply', '운영자 채팅 창 — 힌트폰에 답장', { trigger: 'op:reply', reentry: true }, [
  CHAT_PUSH('op'),
  { id: id('opreply'), type: 'sendMessage', deviceId: 'hintphone', messageId: 'phone.chat', values: { text: '{{vars.chatLast}}' }, waitUntilEnd: false },
  CHAT_TO_OP(),
]);
ev('ev.op.sync', '운영자 채팅 창 — 연결 때 지금까지의 대화 보내기', { trigger: 'op:sync', reentry: true }, [
  E('ctx.vars.chatLogJson = JSON.stringify(ctx.vars.chatLog || []);'),
  CHAT_TO_OP(),
]);

// ── 공통: 건너뛰기·리셋 ──
// 건너뛰기는 SKIPS의 7개만 만든다: [skip 키, 적용할 체크포인트, 표시 이름?]. skip.p2-security는 "오펠리아 복귀 직후, 보안 파일(4610) 입력 직전"(p2-return)이다 —
// 거기서 4610을 넣으면 고백으로 이어진다. 체크포인트 표(CK)는 진행 이벤트의 GOTO에 그대로 쓰인다.
const SKIPS = [
  ['p1-safemode', 'p1-safemode'],
  ['p1-lily', 'p1-lily'],
  ['tr-lever', 'tr-lever'],
  ['p2-start', 'p2-start'],
  ['p2-noah', 'p2-ophelia', '2부 노아의 방 시작(오펠리아 완료 직후)'],
  ['p2-security', 'p2-return', '2부 보안 파일 입력 직전(오펠리아 복귀 직후)'],
  ['end-love-v', 'end-love-v'],
  ['end-lever', 'end-lever'],
];
// 체크포인트로 맞추는 시퀀스(건너뛰기·리셋 공통): 페이즈 → 잠금 해제·대사·BGM 중단 → 로컬 UI 초기화(열린 다이얼로그·메시지·읽음·환청 플래그)
// → 진행 변수 초기화(debug·leverAttached는 그대로) → 체크포인트 적용 → 그 체크포인트에서 돌아야 하는 안내(전환부 레버 안내, 엔딩 레버 대기 자동 진행).
const checkpointSeq = (ckKey, { prologue = false } = {}) => {
  const c = ckOf(ckKey);
  return [
    E('ctx.vars.skipGen = (ctx.vars.skipGen || 0) + 1;'), // 돌고 있던 다른 런은 다음 기다림이 끝나는 자리에서 멈춘다(ev 위 RUN_GUARD). 대사 중단보다 먼저 올려야 중단으로 풀린 런이 바로 멈춘다
    PHASE(c.phase),
    ...ROOMS.map((r) => LOCK(r, false)),
    ...DEVICES.map((r) => STOPDLG(r)), // 힌트폰 대사(phone:say)도
    ...DEVICES.map((r) => STOPSFX(r)), // 울리던 효과음(알람·뇌파 전자음 등)
    ...MUSIC_PLAYERS.map((r) => STOPBGM(r)),
    ...MUSIC_PLAYERS.map((r) => BGMVOL(r, BGM_BASE_PERCENT)), // 제한 시간 종료가 0으로 내렸으면 되돌린다
    E("if (ctx.vars.clockStopped) { ctx.vars.clockStopped = false; if (!ctx.vars.clockWaiting) ctx.adjustTimer('resume'); }"), // 엔딩이 멈춘 시계를 되살린다 — 시작 대기(clockWaiting) 중이면 건너뛰기·리셋이 시계를 풀지 않고 ev.game.start만 푼다
    E("ctx.vars.timeUp = false; ctx.vars.bgmNow = '';"), // timeUp을 풀어야 아래 APPLY의 가드가 통과한다. 브금은 체크포인트 적용 뒤 그 체크포인트의 자리(CK_MUSIC)로 다시 튼다
    ...DEVICES.map((r) => RESET(r)),
    E(`ctx.vars.transitionLeverReady = false; ctx.vars.leverBlocked = false; ctx.vars.leverPos = 'mid';${prologue ? ' ctx.vars.phoneBonusSolved = false;' : ''}${ckKey === 'prologue-start' ? ' ctx.vars.retryUsed = false;' : ''}${['prologue', 'part1'].includes(c.phase) ? " ctx.vars.memoBranch = 'normal';" : ''}`),
    P2_RESET,
    ...PACE(['prologue', 'part1'].includes(c.phase) ? 'p1' : null), // 진행 속도 경고: 1부 이전은 1부 규칙, 그 뒤는 다음 방 지점까지 끔
    // 에바 ‘뇌파 장치’ 버튼·코드 시점: 비아의 첫 낭독은 지난 것으로 본다 — 3·4장을 보면 나비야(ev.eva.nabiya-show)
    ...(['p2-eva-button', 'p2-eva-code'].includes(ckKey) ? [E('ctx.vars.nabiyaReady = true; ctx.vars.evaRevived = false;')] : []),
    ...(ckKey === 'prologue-start' ? CHAT_CLEAR() : []), // 힌트폰이 prologue-start에서 대화를 비운다
    LEVER_RESET(ckKey === 'end-lever'), // end-lever는 대기 중으로 둔다(자동 진행으로 단계를 시험)
    ...APPLY(ckKey),
    ...MUSIC_AT(ckKey),
    ...(ckKey === 'tr-lever' ? TR_LEVER_START : []),
    ...(ckKey === 'end-lever' ? [CALL('ev.lever.auto', false)] : []),
  ];
};
for (const [key, ckKey, label = ckOf(ckKey).label] of SKIPS) {
  ev(`skip.${key}`, `건너뛰기 — ${label}`, { kind: 'manual', trigger: `skip:${key}`, manual: true }, [...checkpointSeq(ckKey), NOTIFY(`건너뛰기: ${label}`)]);
}
// 운영 AI용 읽음 표시(2026-11-15): 방 안 파일은 순서 없이 읽으므로, 어떤 조합이든 '승인 직후' 시점(skip.p1-<방>-approved) 뒤에 읽은 파일만 골라 보낸다.
// 그 방의 필독을 다 채우면 기기가 평소처럼 완료 트리거를 보낸다.
const OPS_READS = [['alex', 'comm', '통신 기록'], ['alex', 'alex-memo', '메모'], ['eva', 'memo', '메모'], ['eva', 'design', '『탈출』 프로젝트 설계'], ['eva', 'memo2', '메모 2'], ['lily', 'memory', '오래된 기억'], ['lily', 'last-record', '마지막 기록']];
for (const [room, doc, label] of OPS_READS) {
  ev(`ops.read.${room}.${doc}`, `읽음 표시 — ${room} ${label}`, { kind: 'manual', trigger: `ops:read:${room}:${doc}`, manual: true, reentry: true }, [
    { id: id('read'), type: 'sendMessage', deviceId: room, messageId: 'ui.read', values: { id: doc }, waitUntilEnd: false },
  ]);
}
// 운영 AI용 시점 이벤트(2026-11-15): 방마다 '끝난 직후 — 다음 방 시작' 같은 안정된 체크포인트로 옮긴다. 디버그 화면 건너뛰기(SKIPS)에는 넣지 않는다(Studio·rk로만).
// 키는 skip.<체크포인트>, 표시 이름은 '시점 — …'. 진행 변수·로그인·읽음은 건너뛰기와 똑같이 초기화된다.
// [skip 키, 체크포인트, 표시 이름?] — skip.p2-noah(노아의 방 시작)는 SKIPS에 이미 있으니 '2부 노아 완료'는 skip.p2-eva(에바의 방 시작)로 둔다.
const OPS_SKIPS = [
  ['p1-alex', 'p1-alex'], ['p1-ophelia', 'p1-ophelia'], ['p1-noah', 'p1-noah'], ['p1-noah-hidden', 'p1-noah-hidden'],
  ['p1-eva', 'p1-eva', '1부 에바 완료(릴리 사원증 승인 코드 입력 전)'],
  ['tr-project-id', 'tr-project-id'], ['tr-alone', 'tr-alone'],
  ['p2-alex', 'p2-alex', '2부 알렉스 완료(오펠리아의 방 시작)'], ['p2-eva', 'p2-noah', '2부 노아 완료(에바의 방 시작)'],
  ['p2-eva-code', 'p2-eva-code'], ['p2-eva-transmit', 'p2-eva-transmit'], ['end-love-ready', 'end-love-ready'],
  // 세부 시점(2026-11-15): 승인 직후·기록 열림 등 방 안의 중간 단계. 프롤로그 시작은 reset.all, 두 엔딩(end-planet·end-escape)은 엔딩이 바로 돌아 넣지 않는다.
  ['p1-alex-approved', 'p1-alex-approved'], ['p1-ophelia-approved', 'p1-ophelia-approved'], ['p1-ophelia-private', 'p1-ophelia-private'],
  ['p1-noah-approved', 'p1-noah-approved'], ['p1-hidden-opened', 'p1-hidden-opened'],
  ['p1e-public-hidden', 'p1e-public-hidden'], ['p1e-private-hidden', 'p1e-private-hidden'], ['p1e-ophelia', 'p1e-ophelia'],
  ['p1e-noah-approved', 'p1e-noah-approved'], ['p1e-noah', 'p1e-noah'],
  ['p1-eva-approved', 'p1-eva-approved'], ['p1-lily-approved', 'p1-lily-approved'],
  ['tr-interrupt', 'tr-interrupt'],
  ['p2-alex-opened', 'p2-alex-opened'], ['p2-ophelia-opened', 'p2-ophelia-opened'], ['p2-noah-opened', 'p2-noah-opened'],
  ['p2-eva-file', 'p2-eva-file'], ['p2-eva-button', 'p2-eva-button'],
  ['p2-security-opened', 'p2-security'], ['p2-confession', 'p2-confession'],
];
for (const [key, ckKey, label = ckOf(ckKey).label] of OPS_SKIPS) {
  if (SKIPS.some(([k]) => k === key)) throw new Error(`OPS_SKIPS: skip.${key}가 SKIPS와 겹친다`);
  ev(`skip.${key}`, `시점 — ${label}`, { kind: 'manual', trigger: `skip:${key}`, manual: true }, [...checkpointSeq(ckKey), NOTIFY(`시점 이동: ${label}`)]);
}
// 엔딩 보기(2026-11-15): 운영·시험용으로 한 엔딩을 바로 본다. 엔딩 레버 대기(end-lever)로 맞추되 자동 진행(ev.lever.auto)은 돌리지 않고,
// 레버를 움직인 것처럼 그 엔딩 시퀀스를 부른다. 제한 시간 종료(암전 덮개·vars.timeUp) 뒤에도 쓴다 — checkpointSeq가 timeUp을 풀고 ui.reset이 덮개를 걷는다.
// 키는 skip.view-* (건너뛰기처럼 세대 가드로 감싸지 않고, 정의에서 빠지면 지워진다. 체크포인트 이름 end-escape·end-planet과 겹치지 않게). Studio 간단 모드 빠른 실행에도 둔다(QUICK_RUN).
const END_VIEWS = [['escape', '탈출', 'ev.lever.down.ending'], ['planet', '행성', 'ev.lever.up.ending']];
for (const [key, label, ending] of END_VIEWS) {
  const seq = checkpointSeq('end-lever').filter((c) => !(c.type === 'callEvent' && c.eventId === 'ev.lever.auto'));
  ev(`skip.view-${key}`, `엔딩 보기 — ${label}`, { kind: 'manual', trigger: `skip:view-${key}`, manual: true }, [
    ...seq,
    E(`ctx.vars.leverView = 'final'; ctx.vars.leverDone = false; ctx.vars.leverWait = false;${key === 'escape' ? ' ctx.vars.endView = true;' : ''}`), // CUT_WAIT 가드가 통과하도록(레버 대기 화면 = final). endView: 다시 시도 뒤의 막음을 지나간다
    NOTIFY(`엔딩 보기: ${label}`),
    CALL(ending),
  ]);
}
ev('reset.all', '전체 리셋 (프롤로그 시작)', { kind: 'manual', trigger: 'reset:all', manual: true }, [...checkpointSeq('prologue-start', { prologue: true }), NOTIFY('전체 리셋: 프롤로그 시작')]);
// ── 탈출(BAD) 엔딩 뒤 "다시 시도해 보겠습니까?" → 예(main:retry): 릴리의 고백을 14-28("이제 다 알았지? 그럼 끝내자. 레버 다시 잡아.")부터 다시 이어 간다 ──
// reset.retry는 skip.*·reset.all처럼 감싸지 않는다(스스로 skipGen을 올리므로 RUN_GUARD가 자기 자신을 멈춘다) — 되돌린 뒤에 시작하는 ev.p2.retry가 새 세대로 돈다.
// 되돌리기 = checkpointSeq('p2-security'): 페이즈·잠금·대사·효과음·BGM(노래·심장 소리 포함) 정지, 멈춘 시계 재개, 모든 기기 ui.reset(심장 펄스·끝 카드·암전 로컬 상태 포함)과
// 변수(leverStage·leverDone·leverWait·leverPos·transitionLeverReady·bgmNow·idle·securityDone…) 초기화, 모든 방·힌트폰을 보안 파일 열림 상태(p2-security)로.
// 고백 영상은 5번 장면(노아)에서 시작하고 이름 치환 몽타주는 다시 보이지 않는다(rename-applied만 다시 보낸다 — ui.reset이 지우므로). 그 뒤는 처음과 같다(CONFESSION_TAIL).
const RETRY_CUES = filmCues('dlg.lily2-confession-retry', '14-28');
const RETRY_OPENING = [...RETRY_CUES[-1], MUSIC('lily-confession-noah')]; // 14-28 앞(처음에는 14-27~ 뒤 cue): 영상 5번 장면(초록 지지직) + 노아 곡
delete RETRY_CUES[-1];
ev('ev.p2.retry', '릴리 2부 — 다시 시도: 고백 14-28부터 → 최종 콘솔(LOVE 장면)', { phase: 'part2', kind: 'manual', trigger: 'internal:retry-confession' }, [
  CLEAR_IDLE('main'),
  ...RETRY_OPENING,
  ...SAY_ECHO('dlg.lily2-confession-retry', 'main', RETRY_CUES),
  ...CONFESSION_TAIL,
]);
// 2026-11-16: 다시 시도는 고백·LOVE(ALONE)를 다시 거치지 않고 마지막 문제(엔딩 레버 대기, end-lever)로 바로 간다 — 건너뛰기 「end-lever」와 같다(레버 대기 자동 진행 포함).
// ev.p2.retry(고백 14-28부터)는 정의만 남겨 둔다(부르지 않는다 — 녹음 dlg.lily2-confession-retry를 지우지 않게).
ev('reset.retry', '엔딩 — 탈출 엔딩 뒤 다시 시도(예) → 엔딩 레버 대기(마지막 문제)', { phase: 'ending', trigger: 'main:retry', manual: true }, [
  E('if (!ctx.vars.retryOpen) return false; ctx.vars.retryOpen = false; ctx.vars.retryUsed = true;'), // 탈출 엔딩의 끝 카드가 떠 있을 때만, 한 번만. retryUsed: 이제 레버를 내려도 탈출 엔딩이 없다(ev.lever.down.blocked)
  NOTIFY('다시 시도 — 총괄: 조명을 다시 켜고 레버를 가운데로 돌려 주세요(암전 해제)'),
  ...checkpointSeq('end-lever'),
  ...ROOMS.map((r) => FX(r, 'rename-applied')), // ui.reset이 이름 치환을 지우므로 다시 보낸다
]);
// 탈출 엔딩 끝 카드에서 "아니오"(main:retry-no) → 게임 끝. 화면은 클라이언트가 질문만 거둔다. 운영 노트북 auto-report.mjs가 gameOver를 보고 운영기록을 쓴다(2026-11-16).
ev('ev.end.retry-no', '엔딩 — 탈출 엔딩 뒤 다시 시도 안 함(아니오) → 게임 끝 표시', { phase: 'ending', trigger: 'main:retry-no' }, [
  E("if (!ctx.vars.retryOpen) return false; ctx.vars.retryOpen = false; ctx.vars.gameOver = 'escape';"),
]);
// ───────────────────────────── 적용 ─────────────────────────────
// Studio 운영 화면(간단 모드)의 빠른 실행 단추는 운영자가 손으로 누를 것만 남긴다(2026-11-15 — 총괄은 대부분 운영 AI가 rk로 하므로).
// 나머지(브금·디버그·건너뛰기·시점·읽음 표시·리셋)는 빠른 실행에서 빠질 뿐 키로는 그대로 실행된다(rk session trigger <sid> <키>, Studio 이벤트 목록).
const QUICK_RUN = new Set(['ev.game.start', 'ev.end.finish', 'lever.buttons.on', 'lever.buttons.off', 'skip.view-escape', 'skip.view-planet']);
for (const e of events) e.data.manualTriggerable = QUICK_RUN.has(e.key);
if (process.argv.includes('--export')) { writeFileSync(1, JSON.stringify({ assets, events })); process.exit(0); }
// 쇼케이스 음성 미리보기: 음성 문서 트리거 → 줄마다 녹음 파일(media/ 기준)·재생 시간·강조 문단. 서버 접속 없음.
//   node tools/roomkit/author.mjs --voice-preview > site/src/showcase/voicePreview.json
if (process.argv.includes('--voice-preview')) {
  const quiet = () => {};
  const files = new Map();
  for (const b of [...loadCastAudio(assets, DIALOGUES, { log: quiet }), ...loadOmegaAudio(assets, DIALOGUES)]) {
    const [who, codes] = b.filename.endsWith('.wav') ? [null, null] : b.filename.slice(0, -4).split('/');
    const index = assets.find((a) => a.key === b.assetKey).data.lines.findIndex((l) => l.id === b.lineId);
    files.set(`${b.assetKey}#${index}`, who ? codes.split('+').map((c) => `dialogue/cast/${who}/${c}.mp3`) : [`dialogue/omega/${b.filename}`]);
  }
  const out = {};
  for (const e of events) {
    const trigger = e.data.triggerName;
    const step = trigger && e.sequence.find((s) => s.type === 'playDialogue' && VOICE_PLAYS.some((v) => v.key === s.dialogueId));
    if (!step) continue;
    const play = VOICE_PLAYS.find((v) => v.key === step.dialogueId);
    let para = null;
    out[trigger] = {
      dialogue: play.key, room: play.room, doc: play.doc, section: play.section || null,
      lines: DIALOGUES[play.key].map((line, i) => {
        if (i in play.table) para = play.table[i];
        return { files: files.get(`${play.key}#${i}`) ?? [], ms: line.ms, para };
      }),
    };
  }
  writeFileSync(1, `${JSON.stringify(out, null, 1)}\n`);
  process.exit(0);
}
// 대사 음원: system(SYS_*.wav)·omega(OMG_*.wav)·cast(비아·노아·릴리 녹음 mp3, 자막 글로 녹음 대본과 맞춘다 — cast-audio.mjs).
const audioModes = process.argv.slice(2).filter((arg) => /^--(?:plan|link)-(?:system|omega|cast)-audio$/.test(arg));
if (audioModes.length) {
  if (audioModes.length !== 1) throw new Error('Select one audio mode per run');
  const [mode] = audioModes;
  const all = mode.endsWith('-omega-audio') ? loadOmegaAudio(assets, DIALOGUES)
    : mode.endsWith('-cast-audio') ? loadCastAudio(assets, DIALOGUES)
      : loadSystemAudio(assets);
  // --speaker eva: 그 화자 녹음(`eva/…`)만 — 한 사람만 재녹음했을 때 다른 사람 줄을 다시 올리지 않는다.
  const speaker = process.argv.includes('--speaker') ? process.argv[process.argv.indexOf('--speaker') + 1] : undefined;
  // --only vea/12-24,noah/12-25: 그 파일(`화자/번호`, 확장자 생략 가능)만 — 몇 줄만 다시 녹음·편집했을 때 나머지를 다시 올리지 않는다.
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',').map((f) => f.replace(/\.mp3$/, '')) : undefined;
  const bindings = all.filter(({ filename }) => (!speaker || filename.startsWith(`${speaker}/`)) && (!only || only.includes(filename.replace(/\.mp3$/, ''))));
  if ((speaker || only) && !bindings.length) throw new Error(`No ${mode} files for ${only ? `--only ${only.join(',')}` : `--speaker ${speaker}`}`);
  if (mode.startsWith('--plan-')) {
    for (const { filename, assetKey, lineId } of bindings) console.log(`${filename} → ${assetKey} (${lineId})`);
    console.log(`${bindings.length} audio files verified against the local dialogue definitions`);
  } else {
    const themeIndex = process.argv.indexOf('--theme');
    const theme = themeIndex < 0 ? undefined : process.argv[themeIndex + 1];
    if (!theme || theme.startsWith('--')) throw new Error(`${mode} requires an explicit --theme <ref>`);
    linkDialogueAudio((args, data) => rk([...args, '--theme', theme], data), bindings, console.log, { mp3: process.argv.includes('--mp3'), replace: process.argv.includes('--replace') });
  }
  process.exit(0);
}
if (VALIDATE_ONLY) {
  // rk는 아직 서버에 없는 키(새 기기·대사·이벤트)를 만나면 그 시퀀스 검사를 오류로 멈춘다. 이벤트마다 오류를 모아 끝까지 돌린다
  // (새 키 오류는 전체 적용을 한 번 하면 사라진다 — 적용은 애셋을 먼저 만들고 시퀀스를 넣는다).
  let bad = 0;
  for (const e of events) {
    try {
      const out = execFileSync(RK_BIN, [...RK_PRE, 'sequence', 'validate', '--sequence', '-', '--json'], { input: JSON.stringify(e.sequence), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
      const r = out.trim() ? JSON.parse(out) : null;
      if (r?.warnings?.length) { bad++; console.log(e.key, JSON.stringify(r.warnings)); }
    } catch (err) {
      const missing = rkMissing(err);
      if (missing) throw missing;
      bad++; console.log(e.key, 'ERROR', String(err.stderr || err.message).trim());
    }
  }
  console.log(`validated ${events.length} sequences, ${bad} with warnings/errors`);
  process.exit(bad ? 1 : 0);
}
if (process.argv.includes('--plan-audio-drop')) {
  // 읽기 전용: 서버 대사 가운데 음원이 붙은 줄을 로컬 정의와 대조한다(전체 적용의 preserveDialogueAudio와 같은 규칙).
  // 같은 ID·같은 자막이면 보존, 자막이 바뀌었거나 ID가 사라졌으면 --drop-changed-audio 때 떨어지는 줄이다(같은 녹음이면 --link-system-audio로 다시 붙인다).
  const local = new Map(assets.filter((a) => a.kind === 'dialogue').map((a) => [a.key, a.data.lines]));
  let kept = 0;
  const dropped = [];
  for (const { key, data } of rk(['asset', 'list', '--kind', 'dialogue', '--data'])) {
    for (const old of (data?.lines ?? []).filter((l) => l.fileKey)) {
      const line = local.get(key)?.find((l) => l.id === old.id);
      if (line?.subtitleHtml === old.subtitleHtml) { kept++; continue; }
      const why = line ? '자막 변경' : local.has(key) ? '줄 ID 없음' : '로컬에 없는 대사';
      dropped.push(`${key} (${old.id}) ${why}: ${old.fileKey.split('/').pop()} — ${old.subtitleHtml.replace(/<[^>]+>/g, '')}${line ? ` → ${line.subtitleHtml.replace(/<[^>]+>/g, '')}` : ''}`);
    }
  }
  for (const d of dropped) console.log(`drop ${d}`);
  console.log(`audio lines: ${kept} kept, ${dropped.length} would be dropped with --drop-changed-audio`);
  process.exit(0);
}

// 서버 애셋을 data까지 한 번에 읽어 정의와 비교하고, 다른 것만 쓴다(rk 호출 하나가 0.5초쯤이라 전부 다시 쓰면 몇 분이 걸린다).
const DRY_RUN = process.argv.includes('--dry-run');
// 전체 적용은 roomkit.json의 테마에만 쓴다. --theme을 주면 그 테마에 쓴다고 오해하므로 멈춘다.
if (process.argv.includes('--theme')) {
  console.error('--theme은 --link-*-audio에서만 씁니다. 전체 적용·--dry-run은 roomkit.json의 테마(rk status)에 쓰므로 --theme 없이 실행하세요 — nothing was applied.');
  process.exit(2);
}
const server =rk(['asset', 'list', '--data']);
const existing = new Map(server.map((a) => [`${a.kind}:${a.key}`, a]));
// 비교용 정규화: 서버는 참조를 uuid로 저장하므로 키로 되돌리고, 속성 순서(jsonb)와 null·누락의 차이를 없앤다.
// 시퀀스(seq)에서는 명령 id도 뺀다 — id는 스크립트 전체의 일련번호(id())라 앞쪽에 명령 하나만 늘어도 뒤의 모든 이벤트에서 달라진다.
const keyOfId = new Map(server.filter((a) => a.key).map((a) => [a.id, a.key]));
const canon = (v, seq) => {
  if (Array.isArray(v)) return v.map((x) => canon(x, seq));
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort()
      .filter((k) => v[k] != null && !(seq && k === 'id' && typeof v.type === 'string'))
      .map((k) => [k, canon(v[k], seq)]));
  }
  return keyOfId.get(v) ?? v;
};
const same = (a, b, seq = false) => JSON.stringify(canon(a, seq)) === JSON.stringify(canon(b, seq));
const count = { created: 0, updated: 0, unchanged: 0 };
const write = (verb, label, args, data) => {
  count[verb]++;
  console.log(`${DRY_RUN ? 'would be ' : ''}${verb} ${label}`);
  return DRY_RUN ? null : rk(args, data);
};
// Check existing dialogue audio before updating any asset.
for (const asset of assets.filter(({ kind }) => kind === 'dialogue')) {
  const found = existing.get(`dialogue:${asset.key}`);
  if (found) asset.data = preserveDialogueAudio(asset.data, found.data, asset.key, { dropChanged: process.argv.includes('--drop-changed-audio'), keepChanged: process.argv.includes('--keep-changed-audio') });
}
// bgm·sfx·video: 정의는 fileKey null(플레이스홀더)이므로, 서버에 이미 붙은 파일은 그대로 둔다(손으로 rk upload --set 한 것).
for (const asset of assets.filter(({ kind }) => ['bgm', 'sfx', 'video'].includes(kind))) {
  const found = existing.get(`${asset.kind}:${asset.key}`);
  if (found) asset.data = preserveMediaFile(asset.data, found.data);
}
const upsert = ({ kind, key, name, data, code }) => {
  const found = existing.get(`${kind}:${key}`);
  if (found && found.name === name && (!code || found.code === code) && same(found.data, data)) { count.unchanged++; return; }
  const args = found
    ? ['asset', 'update', found.id, '--name', name, '--data', '-', ...(code ? ['--code', code] : [])]
    : ['asset', 'create', '--kind', kind, '--name', name, '--key', key, '--data', '-', ...(code ? ['--code', code] : [])];
  const r = write(found ? 'updated' : 'created', `${kind} ${key}`, args, data);
  if (!found && r) existing.set(`${kind}:${key}`, r);
};
// 참조 순서: device → player/phase/state/message/media/hint → event
for (const a of assets.filter((a) => a.kind === 'device')) upsert(a);
for (const a of assets.filter((a) => a.kind !== 'device')) upsert(a);
// 이벤트: 트리거 설정(data)과 시퀀스를 따로 비교한다. 설정만 바뀐 이벤트는 서버의 시퀀스를 그대로 실어 갱신한다
// (--data는 전체 교체라 빈 시퀀스를 보내면 sequence set 전까지, 또는 도중에 멈추면 계속, 이벤트가 비어 있게 된다).
const changedSequences = [];
for (const e of events) {
  const found = existing.get(`event:${e.key}`);
  const { sequence: current = [], ...trigger } = found?.data ?? {};
  const { sequence: _, ...wanted } = e.data;
  if (!found) {
    const r = write('created', `event ${e.key}`, ['asset', 'create', '--kind', 'event', '--name', e.name, '--key', e.key, '--data', '-'], e.data);
    if (r) existing.set(`event:${e.key}`, r);
  } else if (found.name !== e.name || !same(trigger, wanted)) {
    write('updated', `event ${e.key}`, ['asset', 'update', found.id, '--name', e.name, '--data', '-'], { ...e.data, sequence: current });
  } else if (same(current, e.sequence, true)) {
    count.unchanged++;
  }
  if (!found || !same(current, e.sequence, true)) changedSequences.push(e);
}
// 시퀀스는 이벤트를 모두 만든 뒤에 넣는다(callEvent가 다른 이벤트를 참조한다).
let warned = 0;
for (const e of changedSequences) {
  console.log(`${DRY_RUN ? 'would set' : 'set'} sequence ${e.key}`);
  if (DRY_RUN) continue;
  const r = rk(['sequence', 'set', e.key, '--sequence', '-'], e.sequence);
  if (r?.warnings?.length) { warned++; console.log(`WARN ${e.key}:`, JSON.stringify(r.warnings)); }
}
// 정의에서 사라진 이벤트(이 스크립트가 만드는 ev./skip./reset./debug. 키)는 삭제한다 — 남겨 두면 옛 트리거가 계속 실행된다.
// 전체 적용 자체가 삭제를 포함하므로 사용자 확인을 받은 뒤에만 플래그 없이 실행한다(AGENTS.md). 대사·상태 등 다른 애셋은 지우지 않는다.
const defined = new Set(events.map((e) => e.key));
const stale = server.filter((a) => a.kind === 'event' && a.key && /^(ev|skip|reset|debug)\./.test(a.key) && !defined.has(a.key));
for (const a of stale) {
  if (!DRY_RUN) rk(['asset', 'delete', a.id, '--yes']);
  console.log(`${DRY_RUN ? 'would delete' : 'deleted'} stale event ${a.key}`);
}
console.log(`${DRY_RUN ? 'dry run' : 'done'}: ${assets.length} assets, ${events.length} events — ${count.created} created, ${count.updated} updated, ${changedSequences.length} sequences set, ${count.unchanged} unchanged, ${warned} with warnings, ${stale.length} stale deleted`);
