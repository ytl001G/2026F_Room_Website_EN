#!/usr/bin/env bash
# 유튜브 영상의 특정 구간만 mp3로 받는다.
#
# 사용법:
#   tools/yt-clip.sh <URL> <시작> <끝> [출력파일명]
#
# 시간 형식: 초(90), 분:초(1:30), 시:분:초(0:01:30), 소수점 허용(1:30.5)
#
# 예:
#   tools/yt-clip.sh "https://youtu.be/XXXX" 1:05 1:32
#   tools/yt-clip.sh "https://youtu.be/XXXX" 0:10 0:25 alarm
#
# 필요: yt-dlp, ffmpeg  (brew install yt-dlp ffmpeg)

set -euo pipefail

if [[ $# -lt 3 ]]; then
  sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
fi

url="$1"
start="$2"
end="$3"
name="${4:-}"

for cmd in yt-dlp ffmpeg; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "오류: $cmd 가 없습니다. 'brew install $cmd' 로 설치하세요." >&2
    exit 1
  fi
done

if [[ -n "$name" ]]; then
  out="${name%.mp3}.%(ext)s"
else
  # 제목_시작-끝.mp3  (파일명에 쓸 수 없는 ':' 는 '.' 로 바꾼다)
  out="%(title)s_${start//:/.}-${end//:/.}.%(ext)s"
fi

yt-dlp \
  --no-playlist \
  --download-sections "*${start}-${end}" \
  --force-keyframes-at-cuts \
  -f "bestaudio/best" \
  -x --audio-format mp3 --audio-quality 0 \
  -o "$out" \
  "$url"
