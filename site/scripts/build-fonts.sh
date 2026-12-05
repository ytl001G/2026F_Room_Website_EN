#!/usr/bin/env bash
# 폰트 서브셋(woff2) 빌드 — 다시 돌려도 된다. 산출물(src/assets/fonts/*.woff2)은 커밋한다.
#
#   site/scripts/build-fonts.sh                 # fonts-src/의 원본으로 서브셋
#   FONT_ZIP=~/Downloads/261110_fonts.zip site/scripts/build-fonts.sh   # zip을 fonts-src/에 먼저 푼다
#
# 원본: site/fonts-src/(gitignore). 글자 = ASCII + 문장부호 + KS X 1001 한글 2350자 + 본문에 나오는 모든 글자
# (site/src, tools/roomkit/author.mjs, docs/lines.md, docs/final_scenario.md — font_glyphs.py). 본문에 새 글자가 생기면 다시 돌린다.
# 필요: fonttools + brotli (기본 /Users/pch/miniconda3/bin, PY_BIN으로 바꿀 수 있다).
# 원본 폰트·zip은 신뢰하지 않는 입력으로 다룬다: 스크립트는 scripts/에 두고 python은 -I로, 경로는 인자로만 넘긴다.
set -euo pipefail

SITE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="$(cd "$SITE/.." && pwd)"
SCRIPTS="$SITE/scripts"
SRC="$SITE/fonts-src"
OUT="$SITE/src/assets/fonts"
PY_BIN="${PY_BIN:-/Users/pch/miniconda3/bin}"
PY="$PY_BIN/python"
[ -x "$PY" ] || PY="$(command -v python3)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir -p "$SRC" "$OUT"
if [ -n "${FONT_ZIP:-}" ]; then
  echo "== zip 풀기: $FONT_ZIP"
  "$PY" -I "$SCRIPTS/font_extract.py" "$FONT_ZIP" "$SRC"
fi

echo "== 글자 목록"
"$PY" -I "$SCRIPTS/font_glyphs.py" "$TMP/all.txt" \
  "$SITE/src" "$SITE/index.html" "$REPO/tools/roomkit/author.mjs" "$REPO/docs/lines.md" "$REPO/docs/final_scenario.md"
"$PY" -I "$SCRIPTS/font_glyphs.py" "$TMP/latin.txt" --latin-only

# subset <원본> <산출 이름> <글자 목록> [pyftsubset 옵션…]
subset() {
  local src="$1" name="$2" glyphs="$3"
  shift 3
  if [ ! -f "$src" ]; then
    echo "!! 원본 없음: $src — $name 건너뜀" >&2
    return 0
  fi
  "$PY" -I -m fontTools.subset "$src" \
    --unicodes-file="$glyphs" --flavor=woff2 --output-file="$OUT/$name.woff2" \
    --no-hinting --desubroutinize --notdef-outline --name-IDs='1,2,4,6' "$@"
  printf '   %-34s %8s bytes\n' "$name.woff2" "$(wc -c < "$OUT/$name.woff2" | tr -d ' ')"
}

echo "== 서브셋"
# D2Coding ttc: 0 Regular / 1 Bold / 2·3 ligature(쓰지 않는다 — calt 합자가 로그 문구를 바꾼다).
D2="$(ls "$SRC"/D2Coding-*.ttc 2>/dev/null | head -1 || true)"
subset "${D2:-$SRC/D2Coding.ttc}" d2coding-regular "$TMP/all.txt" --font-number=0
subset "${D2:-$SRC/D2Coding.ttc}" d2coding-bold "$TMP/all.txt" --font-number=1
# SUITE: 가변 굵기 축(wght 300–900)을 그대로 둔다.
subset "$SRC/SUITE-Variable.ttf" suite-variable "$TMP/all.txt"
# 손글씨 3종.
subset "$SRC/KyoboHandwriting2022khn.otf" kyobo-handwriting-2022 "$TMP/all.txt"
subset "$SRC/GriunXHangeul_Gowoon-Rg.ttf" griun-gowoon "$TMP/all.txt"
# 강원교육모두 OTF(CFF)는 Chrome이 읽지 못한다 — TrueType 윤곽으로 바꾼 뒤 서브셋한다.
for w in Light Bold; do
  GW="$(ls "$SRC"/*"$w".otf 2>/dev/null | head -1 || true)"
  if [ -n "$GW" ]; then
    "$PY" -I "$SCRIPTS/font_otf2ttf.py" "$GW" "$TMP/gangwon-$w.ttf"
    subset "$TMP/gangwon-$w.ttf" "gangwon-edu-all-$(echo "$w" | tr 'A-Z' 'a-z')" "$TMP/all.txt"
  else
    echo "!! 원본 없음: 강원교육모두 $w.otf — 건너뜀" >&2
  fi
done

# 큰 영문 이름용 Didone: Bodoni Moda(OFL, 가변 opsz·wght). google/fonts에서 받아 Basic Latin만 남긴다. 받지 못하면 건너뛴다(대체 서체 스택 사용).
BODONI_DIR="$SRC/bodoni-moda"
BODONI="$BODONI_DIR/BodoniModa.ttf"
if [ ! -s "$BODONI" ]; then
  mkdir -p "$BODONI_DIR"
  echo "== Bodoni Moda 내려받기"
  curl -fsSL --max-time 60 -o "$BODONI" \
    'https://raw.githubusercontent.com/google/fonts/main/ofl/bodonimoda/BodoniModa%5Bopsz%2Cwght%5D.ttf' \
    || { rm -f "$BODONI"; echo "!! Bodoni Moda를 받지 못했다 — 건너뜀" >&2; }
  if [ -s "$BODONI" ]; then
    curl -fsSL --max-time 30 -o "$BODONI_DIR/OFL.txt" 'https://raw.githubusercontent.com/google/fonts/main/ofl/bodonimoda/OFL.txt' || true
  fi
fi
subset "$BODONI" bodoni-moda "$TMP/latin.txt"
# OFL은 서체와 함께 라이선스 문서를 배포해야 한다.
[ -s "$BODONI_DIR/OFL.txt" ] && cp "$BODONI_DIR/OFL.txt" "$OUT/OFL-BodoniModa.txt"

# 메인 컴퓨터 이름 입력(패드)의 사이버네틱 글꼴: 영문 Orbitron(가변 wght), 한글 Orbit. 둘 다 OFL — google/fonts에서 받는다.
# gfont <google/fonts 폴더> <원본 파일(URL 인코딩)> <저장 이름> <산출 이름> <글자 목록> <라이선스 이름>
gfont() {
  local dir="$1" file="$2" save="$3" name="$4" glyphs="$5" lic="$6"
  local d="$SRC/$dir"
  if [ ! -s "$d/$save" ]; then
    mkdir -p "$d"
    echo "== $name 내려받기"
    curl -fsSL --max-time 90 -o "$d/$save" "https://raw.githubusercontent.com/google/fonts/main/ofl/$dir/$file" \
      || { rm -f "$d/$save"; echo "!! $name 원본을 받지 못했다 — 건너뜀" >&2; }
    [ -s "$d/$save" ] && { curl -fsSL --max-time 30 -o "$d/OFL.txt" "https://raw.githubusercontent.com/google/fonts/main/ofl/$dir/OFL.txt" || true; }
  fi
  subset "$d/$save" "$name" "$glyphs"
  [ -s "$d/OFL.txt" ] && cp "$d/OFL.txt" "$OUT/OFL-$lic.txt"
  return 0
}
gfont orbitron 'Orbitron%5Bwght%5D.ttf' 'Orbitron.ttf' orbitron "$TMP/latin.txt" Orbitron
gfont orbit 'Orbit-Regular.ttf' 'Orbit-Regular.ttf' orbit-regular "$TMP/all.txt" Orbit

echo "== 완료: $OUT"
ls -l "$OUT"
