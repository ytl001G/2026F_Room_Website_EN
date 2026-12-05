#!/usr/bin/env bash
# 건너뛰기 7개(author.mjs SKIPS)와 전체 리셋을 차례로 실행해 페이즈·기기 state를 확인한다. 이어서
#   - 전환부 레버 안내(10초 반복)가 skip.tr-lever를 두 번 눌러도 겹치지 않는지
#   - debug.on이 모든 방 기기(6대)에 debug.set {on:true}를 보내는지, 리셋 뒤에도 vars.debug가 유지되는지, client:sync가 현재 값을 다시 보내는지
#   - 레버: 차례가 아닐 때(LOVE 장면)의 lever:down은 무시 → skip.end-lever(레버 대기 자동 진행) → 힌트 2회 → lever:attached·detached(레버 화면 state 재전달, 멱등)
#     → 연결 보고 없이 lever:down(연결된 것으로 보고 탈출 엔딩)
# 를 확인한다. 사용: tools/roomkit/skips.sh [sessionId]
set -euo pipefail
OUT_PREFIX=skips
. "$(dirname "$0")/session.sh"
PHASES=$(rk asset list --kind phase --json)
FAIL=0
fail() { echo "  ✗ $*"; FAIL=1; }
show() {
  rk session get "$S" --json | jq -r --argjson ph "$PHASES" '"  phase=\(.phaseId as $p | ($ph[] | select(.id == $p) | .key) // "?") state=\(.state)"'
}
# 그 기기가 마지막으로 받은 state(이름 + payload 앞부분)
lastState() {
  jq -r --arg c "$(code "$1")" 'select(.event=="command" and .code==$c and .payload.type=="state") | "\(.payload.state.stateName) \(.payload.state.payload|tostring|.[0:160])"' "$OUT" | tail -1
}
# 지금까지 받은 debug.set 메시지 수(on 값별)
debugSets() { jq -r --arg on "$1" 'select(.event=="command" and .payload.type=="message" and .payload.messageName=="debug.set" and ((.payload.payload.on|tostring)==$on)) | .code' "$OUT" | wc -l | tr -d ' '; }

SKIPS="p1-safemode p1-lily tr-lever p2-start p2-security end-love-v end-lever"
# 서버에는 이 7개만 있어야 한다(옛 skip.* 이벤트가 남아 있으면 전체 적용의 stale 삭제가 되지 않은 것).
# rk --json 출력은 파이프로 받으면 64KB 근처에서 잘린다(이벤트 목록이 그보다 길다) — 파일로 받는다.
rk asset list --kind event --json > "$WORK/rk-events-$S.json"
SERVER_SKIPS=$(jq -r '[.[] | select(.key|startswith("skip.")) | .key | sub("^skip\\.";"")] | sort | join(" ")' "$WORK/rk-events-$S.json")
EXPECTED=$(tr ' ' '\n' <<<"$SKIPS" | sort | paste -sd' ' -)
[ "$SERVER_SKIPS" = "$EXPECTED" ] || fail "서버 skip 이벤트가 다르다: $SERVER_SKIPS (기대: $EXPECTED)"

for k in $SKIPS; do
  echo "▶ skip:$k"; rk session trigger "$S" "skip.$k" --json > /dev/null; sleep 1; show
  echo "    main: $(lastState main)"
done
# 전환부 레버 안내(10초 반복)는 겹치지 않는다: 안내 도중 skip.tr-lever를 다시 누르면 앞 런은 멈추고 마지막 런만 이어 간다(vars.leverRemindAt).
# 0초·3초에 skip → 27초까지 "레버를 연결해 주십시오."는 0·3·13·23초 = 4번(겹치면 0·3·10·13·20·23초 = 6번). 0번이면 아래 필터(assetName)를 고친다.
leverPrompts() { jq -r --arg c "$(code main)" 'select(.event=="command" and .code==$c and .payload.type=="play" and .payload.channel=="dialogue" and ((.payload.assetName // "")|test("lever-connect|레버 연결 안내"))) | .code' "$OUT" | wc -l | tr -d ' '; }
echo "▶ 전환부 레버 안내 — 안내 중 skip:tr-lever를 다시 눌러도 겹치지 않는다(약 30초)"
rk device trigger "$(code main)" lever:detached --json > /dev/null; sleep 1
BEFORE=$(leverPrompts)
rk session trigger "$S" skip.tr-lever --json > /dev/null; sleep 3
rk session trigger "$S" skip.tr-lever --json > /dev/null; sleep 24
N=$(( $(leverPrompts) - BEFORE ))
{ [ "$N" -ge 1 ] && [ "$N" -le 4 ]; } || fail "전환부 레버 안내: 27초 동안 ${N}번(기대 4 — 6이면 안내 런이 겹친다)"
# skip.p2-security = 오펠리아 복귀 직후·보안 파일 입력 직전: 메인 home p2-security-ready + focus main, 릴리의 컴퓨터 focus lily
rk session trigger "$S" skip.p2-security --json > /dev/null; sleep 1
lastState main | grep -q '"stage":"p2-security-ready".*"focus":"main"' || fail "skip.p2-security: 메인 state가 p2-security-ready/focus main이 아니다 — $(lastState main)"
lastState lily | grep -q '"stage":"p2-locked".*"focus":"lily"' || fail "skip.p2-security: 릴리의 컴퓨터 state — $(lastState lily)"
echo "▶ main:security-ok (4610) → 고백 → LOVE 화면"; rk device trigger "$(code main)" main:security-ok --json > /dev/null; sleep 1; show
echo "    main: $(lastState main)"

echo "▶ reset:all"; rk session trigger "$S" reset.all --json > /dev/null; sleep 1; show

echo "▶ debug.on → 모든 방 기기에 debug.set {on:true}"
BEFORE=$(debugSets true)
rk session trigger "$S" debug.on --json > /dev/null; sleep 1
AFTER=$(debugSets true)
[ $((AFTER - BEFORE)) -eq 6 ] || fail "debug.on: debug.set {on:true} $((AFTER - BEFORE))건(기대 6)"
echo "▶ reset:all 뒤에도 vars.debug 유지"; rk session trigger "$S" reset.all --json > /dev/null; sleep 1
[ "$(rk session get "$S" --json | jq -r '.vars.debug')" = "true" ] || fail "reset.all이 vars.debug를 바꿨다"
echo "▶ client:sync → 현재 값(true)을 다시 보낸다"
BEFORE=$(debugSets true)
rk device trigger "$(code alex)" client:sync --json > /dev/null; sleep 1
[ $(($(debugSets true) - BEFORE)) -eq 6 ] || fail "client:sync: debug.set 재전송이 6건이 아니다"
echo "▶ debug.off"; rk session trigger "$S" debug.off --json > /dev/null; sleep 1
[ "$(rk session get "$S" --json | jq -r '.vars.debug')" = "false" ] || fail "debug.off 뒤 vars.debug가 false가 아니다"

PHONE=$(code hintphone); MAIN=$(code main)
vars() { rk session get "$S" --json | jq -r ".vars.$1"; }
echo "▶ skip:end-love-v → lever:down (차례가 아니다 — 엔딩은 시작하지 않고 위치만 적는다)"
rk session trigger "$S" skip.end-love-v --json > /dev/null; sleep 1
rk device trigger "$MAIN" lever:down --json > /dev/null; sleep 1
[ "$(vars leverDone)" != "true" ] || fail "LOVE 장면의 lever:down으로 엔딩이 시작됐다"
[ "$(vars leverPos)" = "down" ] || fail "lever:down 뒤 vars.leverPos가 down이 아니다 — $(vars leverPos)"
lastState main | grep -q '^main.alone ' || fail "LOVE 장면의 lever:down이 메인 화면을 바꿨다 — $(lastState main)"
rk device trigger "$MAIN" lever:mid --json > /dev/null; sleep 1

echo "▶ skip:end-lever → 자동 진행 2단계(10초 간격) → lever:attached·detached → lever:down (탈출 엔딩)"
rk session trigger "$S" skip.end-lever --json > /dev/null; sleep 1
sleep 22
rk session get "$S" --json | jq -c '.vars | {leverStage, leverDone, leverWait, leverAttached, leverView}'   # 기대: leverStage 2, leverDone false, leverWait true, leverView final
rk device trigger "$MAIN" lever:attached --json > /dev/null; sleep 1
rk device trigger "$MAIN" lever:attached --json > /dev/null; sleep 1   # 멱등(레버 기기가 접속할 때마다 다시 보낸다)
lastState main | grep -q '^main.lever .*"attached":true' || fail "lever:attached 뒤 main.lever state가 attached:true로 다시 오지 않았다 — $(lastState main)"
rk device trigger "$MAIN" lever:detached --json > /dev/null; sleep 1
lastState main | grep -q '^main.lever .*"attached":false' || fail "lever:detached 뒤 main.lever state가 attached:false로 다시 오지 않았다 — $(lastState main)"
# 연결 보고 없이 온 lever:down은 실물로는 있을 수 없다 — 연결된 것으로 보고 그대로 엔딩을 시작한다(엔딩은 한 번만)
rk device trigger "$MAIN" lever:down --no-wait --json > /dev/null; sleep 1
[ "$(vars leverDone)" = "true" ] || fail "lever:down으로 엔딩이 시작되지 않았다"
[ "$(vars leverAttached)" = "true" ] || fail "lever:down 뒤 vars.leverAttached가 true가 아니다"
rk session trigger "$S" ev.end.finish --json > /dev/null; sleep 2
rk session get "$S" --json | jq -c '{state, verdict, lever: (.vars | {leverStage, leverDone, leverWait})}'
echo "── 마지막 skip 뒤 각 기기가 받은 state (connect 소켓 기준) ──"
for d in main alex ophelia noah eva lily hintphone; do echo "  $d: $(lastState "$d")"; done
echo "── 로그 (info 외) ──"
tools/roomkit/logs.sh "$S" > "$WORK/rk-logs-$S.json"
jq -r '.[] | select(.level != "info") | "\(.level) [\(.kind)] \(.message) \(.data|tostring|.[0:200])"' "$WORK/rk-logs-$S.json" | head -20
[ "$FAIL" = 0 ] && echo "OK" || { echo "FAILED"; exit 1; }
