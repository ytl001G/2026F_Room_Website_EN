# skips.sh·playthrough.sh 공통 머리: 테스트 세션 확보 → 기기 연결 → 세션 시작. 호출 쪽이 set -euo pipefail 과 OUT_PREFIX(출력 파일 이름 접두)를 정한 뒤
#   . "$(dirname "$0")/session.sh"   (첫 인자 = sessionId, 없으면 새로 만든다)
# 로 불러온다. 결과 변수·함수: S, WORK, OUT(기본 $WORK/rk-$OUT_PREFIX-$S.ndjson, OUT으로 바꿀 수 있다), CODES, code <deviceKey>.
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
S="${1:-$(rk session create --json | jq -r .session.id)}"
# 실제(production) 세션을 넘기면 리셋·종료해 버린다 — test 세션만 받는다.
MODE=$(rk session get "$S" --json | jq -r .mode)
[ "$MODE" = test ] || { echo "세션 $S 의 mode가 test가 아니다($MODE) — 중단" >&2; exit 1; }
WORK="${WORK:-${TMPDIR:-/tmp}}"
OUT="${OUT:-$WORK/rk-$OUT_PREFIX-$S.ndjson}"
CODES="$WORK/rk-codes-$S.tsv"
echo "session=$S out=$OUT"
jq -rn --argjson devs "$(rk asset list --kind device --json)" --argjson sess "$(rk session get "$S" --json)" \
  '$sess.testDeviceCodes[] as $c | $devs[] | select(.id == $c.deviceId) | [.key, $c.code] | @tsv' > "$CODES"
code() { awk -F'\t' -v k="$1" '$1==k {print $2}' "$CODES"; }
rk device connect --session "$S" --until-end --json > "$OUT" 2>/dev/null &
CONNECT=$!
trap 'kill $CONNECT 2>/dev/null || true' EXIT
sleep 2
rk session start "$S" --json > /dev/null
