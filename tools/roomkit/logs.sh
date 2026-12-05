#!/usr/bin/env bash
# 세션 로그 전체를 페이지 단위로 받아 한 JSON 배열로 출력한다.
# rk --json 출력은 약 64KB를 넘으면 파이프에서 잘리므로 40개씩 받는다. 사용: tools/roomkit/logs.sh <sessionId>
set -euo pipefail
# 페이지는 파일에 모아 마지막에 합친다 — 누적 배열을 --argjson으로 넘기면 Windows 명령줄 길이 제한(약 32KB)에 걸린다.
S=$1; AFTER=""; PAGES=$(mktemp); trap 'rm -f "$PAGES"' EXIT
while :; do
  PAGE=$(rk session logs "$S" --limit 40 ${AFTER:+--after "$AFTER"} --json)
  jq -c '.logs' <<<"$PAGE" >> "$PAGES"
  N=$(jq '.logs|length' <<<"$PAGE"); NEXT=$(jq -r '.nextAfterId // empty' <<<"$PAGE")
  [ "$N" -lt 40 ] || [ -z "$NEXT" ] && break
  AFTER=$NEXT
done
jq -s 'add // []' "$PAGES"
