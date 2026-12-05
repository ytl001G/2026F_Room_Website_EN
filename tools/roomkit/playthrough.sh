#!/usr/bin/env bash
# 가상 기기로 전체 시나리오를 한 번 돌린다(행성 엔딩). 사용: tools/roomkit/playthrough.sh [sessionId]
#   EARLY=1 → 오펠리아 최적해 선입력 분기 / LATE=1 → 오펠리아 승인 뒤·노아 승인 전 최적해(늦은 분기) / LATE=2 → 노아 승인 뒤·완료 전 최적해
# 결과: 세션 로그를 stdout에, 기기 수신 명령을 $OUT(ndjson)에 남긴다.
set -euo pipefail
OUT_PREFIX=playthrough
. "$(dirname "$0")/session.sh"
PHASES=$(rk asset list --kind phase --json)
phase() { rk session get "$S" --json | jq -r --argjson ph "$PHASES" '"  → phase=\(($ph[] | select(.id == $k.phaseId) | .key) // "?") state=\(.state) verdict=\(.verdict)"' --argjson k "$(rk session get "$S" --json | jq -c '{phaseId}')"; }
t() { # t <deviceKey> <trigger> [payloadJson]
  local dev=$1 trig=$2 payload=${3:-null}
  echo "▶ $dev $trig $payload"
  rk device trigger "$(code "$dev")" "$trig" --payload "$payload" --json > /dev/null
}
m() { echo "▶ manual $1"; rk session trigger "$S" "$1" --json > /dev/null; }
C='{"test":"correct"}'; W='{"test":"wrong"}'

# 클라이언트가 검증을 맡으므로 정답/완료 트리거만 보낸다(오답·순서 위반은 서버에 도달하지 않는다).
t main client:sync                          # 기기 연결 → debug.set {on: vars.debug} 재전송(모든 방 기기)
t main main:wake                            # 메인 켜짐 → (3초 쉼) "이름을 입력해 주세요" → fx name-ready(이름 칸)
t main main:name-unknown                    # 미등록 이름 → 오답음 + "등록되지 않은 이름입니다."
t main main:name:lily                       # 이름(릴리) → 본인 확인 질문(main.verify{person:lily})
t main main:verify-failed:lily              # 10초 실패 → "틀렸습니다… 플라나리아" → ev.main.safemode-start → part1 화면(다섯 컴퓨터 부팅)
phase
t alex alex:wrong                           # 승인 코드 오답 → 오답음(sfx.wrong)
t alex alex:approved
t alex alex:play-comm1                      # 음성 문서 재생(잠금, 비주얼라이제이션 on/off, c1-n 강조 — 음성 24줄 + 정적 2줄 → 화면 19줄)
t alex alex:p1-done                         # 음성 끝 = 파일 모두 읽음 → 메인 수신, 오펠리아 차례(승인 완료 시스템 메시지는 없다 — 2026-11-10)
t ophelia ophelia:approved
if [ "${EARLY:-0}" = "1" ]; then
  # 분기: 보고서에 최적해를 먼저 입력 → 숨겨진 기록 먼저 → 끝없는탐구 → 노아 메모가 바뀌고 추가 잠금 없이 에바 방 점등
  t ophelia ophelia:hidden-early
  t ophelia ophelia:play-hidden             # 노아의 숨겨진 기록 구역(음성 문서, nh-n)
  t ophelia ophelia:private-opened-early
  t ophelia ophelia:p1-done-early
  t noah noah:approved-early
  t noah noah:play-memo-early               # 메모(음성)가 다르다 — "…뭐야. 벌써 열어 봤잖아?" → 에바 방 점등
  t noah noah:p1-done-early
elif [ "${LATE:-0}" = "1" ]; then
  t ophelia ophelia:private-opened
  t ophelia ophelia:p1-done                   # 오펠리아 승인 전송(노아 잠김)
  t ophelia ophelia:hidden-late               # 그 뒤 최적해 → 분기 합류(p1e-ophelia): 승인 수 유지, 노아는 추가 잠금 없음
  t ophelia ophelia:play-hidden
  t noah noah:approved-early
  t noah noah:play-memo-early
  t noah noah:p1-done-early
elif [ "${LATE:-0}" = "2" ]; then
  t ophelia ophelia:private-opened
  t ophelia ophelia:p1-done
  t noah noah:approved                        # 노아 승인(기록 확인 중)
  t ophelia ophelia:hidden-late-2             # 그 뒤 최적해 → p1e-noah-approved: 노아는 메모만, 추가 잠금 없음
  t ophelia ophelia:play-hidden
  t noah noah:play-memo-early
  t noah noah:p1-done-early
else
  t ophelia ophelia:private-opened            # 끝없는탐구
  t ophelia ophelia:p1-done                   # → 노아 차례
  t noah noah:approved
  t noah noah:play-memo                       # 메모(음성 1줄) 재생
  t noah noah:p1-done                         # 재생 끝 → 추가 잠금(알렉스·에바·릴리 extra-locked, 메인 노아 메모 오버레이) → 오펠리아 숨겨진 기록 입력 가능
  t ophelia ophelia:hidden-opened             # 최적해
  t ophelia ophelia:play-hidden               # 숨겨진 기록 구역을 펼치면 노아의 음성(nh-n 강조) — 끝나면 구역 읽음
  t ophelia ophelia:hidden-done               # → 추가 잠금 해제, 에바 점등
fi
t eva eva:approved
t eva eva:play-memo
t eva eva:p1-done                           # → 릴리 차례(릴리의 컴퓨터에 current)
t lily lily:approved                        # 릴리의 컴퓨터 사원증 코드 → "릴리 님의 승인 확인." → 릴리 폴더
t lily lily:play-last-record                # 마지막 기록(음성 문서, lr-n 강조 — 7-18만 노아의 목소리)
t lily lily:p1-done                         # 폴더 다 읽고 뒤로가기 → 안전 모드 해제 → 사슬 풀림 → 메인 db-ready
t main main:run-project                     # → 다른 컴퓨터 로고 대기
phase
t main main:project-intro:alex              # 다른 이름(알렉스) → 인사 + 질문 음성
t main main:project-wrong:alex              # X 자동 제출 → "틀렸습니다."
t main main:project-intro:lily              # 다른 이름(릴리) → 인사 + 질문 음성(입력 없음 — 5초 뒤 클라이언트가 이름 입력으로)
t main main:name2-ok                        # → 실행자 확인 질문(ALONE 화면)
t main main:alone-wrong-tr                  # ALONE이 아닌 답 → "틀렸습니다."
t main main:alone-ok                         # → "탈출 준비 완료" → 레버 화면(연결 안 됨 → 10초마다 "레버를 연결해 주십시오.")
t main lever:detached                        # 연결 해제(레버 화면 state attached:false 재전달)
t main lever:attached                        # 연결 → main.lever attached:true 재전달 → "레버 연결이 확인되었습니다 / 아래로 내려 주십시오"
t main lever:up                              # 무시(아래로 내려 달라)
t main lever:down                            # 중단 → 다른 컴퓨터 꺼짐 → 주황 V(남는다) → 비아 등장 대사 → orange-v-clear → part2(재부팅)
phase
t noah noah:not-turn                        # 차례가 아닌 방(1번째) → "거기 말고. 지금은 다른 데부터 보자."
t eva eva:not-turn                          # 2번째 → "내가 힌트폰으로 안내해주잖아!"
t alex alex:enter                           # 로그인 → 환청(glitch cue) → 통신 기록 하이라이트(fx attention comm)
t alex alex:comm-opened                     # 플레이어가 통신 기록을 연다 → 말소 줄(c1-19)로 doc-reveal → 대사 → 힌트폰 10-13 → (10초 방치 시 입력창 하이라이트 + "암호는 여기…")
t alex alex:input-closed                    # 통신 창을 닫음(1번째) → "야, 암호를 입력하라니까…" → 비아가 다시 연다(vea-open)
t alex alex:comm2-opened                    # QUIT → comm-restore → 복구 음성(c2-n) → 비아·알렉스 대사 → 오펠리아 차례
t ophelia ophelia:enter                     # "보고서는 그대로네." → (20초 방치 시 보고서 하이라이트)
t ophelia ophelia:report-opened             # 보고서를 열면 → 암호 칸 장으로(doc-reveal section input) → 11-02·03 → 힌트폰 11-06
t ophelia ophelia:joint-opened              # HEAL → 구역 열림 → doc-reveal → 짚으며 읽기(하이라이트 cue) → 낭독 끝 = 완료(노아 차례)
t noah noah:enter                           # 환청 → (방치 시 큐브 하이라이트)
t noah noah:cube-opened                     # 큐브를 열면 12-09 → 힌트폰 12-12
t noah noah:record2-opened                  # BRAIN → 기록 열림 → vea-open → 낭독(n2-n) → 대화 → 끝 = 완료(에바 차례)
t eva eva:enter                             # "자, 노아가 뭘 바꿔 놨는지 볼까?" → (방치 시 설계 하이라이트)
t eva eva:design-opened                     # 설계 다시 열기 → 13-02·03 → ‘뇌파 장치’ 파일 열림(p2-device)
t eva eva:device-opened                     # 파일 열기 → 비아가 짚으며 읽기(er-1·er-2·pm-3) → 버튼 활성(p2-button)
t eva eva:device-button                     # 버튼 → 코드 입력(p2-code) → 13-09·10
t eva eva:device-ok                         # 머리띠 코드 → 착용 안내 → 전송 연출(brainwave + sfx.brainwave-rise) → 오펠리아 복귀 → 릴리의 방 차례(p2-return)
t lily lily:enter                           # 릴리의 컴퓨터를 처음 만짐 → 입장 대사(한 번) → (방치 시 메인 보안 파일 하이라이트)
t main main:enter                           # 무시(입장 대사는 한 번만)
t main main:input-closed                    # 보안 파일 창을 닫음 → "아, 닫지 마…" → 비아가 다시 연다
t main main:security-ok                     # 보안 파일 4610 → 잠금 해제 → 릴리 고백(메인, 이름 치환 cue) → ending, 메인 최종 콘솔(LOVE 화면) → 진입 대사
phase
t main main:alone-wrong                     # 입력 차단 → 대사(줄 사이 love-letters:* cue) → v-ready → V 드래그 가능
t main main:love-complete                   # LOVE 완성 → 레버 재활성화 → 최종 대사 → 레버 대기 시작(ev.lever.auto, 10초 간격)
sleep 25                                    # 대기 1·2단계(10초 간격 자동 진행)
t main lever:up                              # 대기 대사 중단(leverDone) → 행성 엔딩 대사 → 송출 화면 → 노래 → 대사
t main lever:down                            # 무시(엔딩은 한 번만 — leverDone guard, 위치 표시만)
t main lever:mid                             # 레버가 중립으로 돌아옴(표시만)
m ev.end.finish                              # 운영자 수동 → 세션 종료
sleep 2
phase
echo "── 레버 대기 변수 ──"
rk session get "$S" --json | jq -c '.vars | {leverStage, leverDone, leverWait}'
echo "── 로그 (info 외) ──"
tools/roomkit/logs.sh "$S" > "$WORK/rk-logs-$S.json"
jq -r '.[] | select(.level != "info") | "\(.level) [\(.kind)] \(.message) \(.data|tostring|.[0:200])"' "$WORK/rk-logs-$S.json" | head -40
echo "── 이벤트 실행 순서 ──"
jq -r '.[] | select(.kind=="event" and (.message|test("started"))) | .message' "$WORK/rk-logs-$S.json" | sed 's/^Event "//; s/" started//' 
