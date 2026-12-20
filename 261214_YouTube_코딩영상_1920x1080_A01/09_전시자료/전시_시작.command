#!/bin/bash
# 운해 — 전시 화면 실행 (맥 전용)
# Finder에서 더블클릭하면 크롬 키오스크(전체화면) 모드로 작품을 띄우고,
# 이 터미널 창이 열려 있는 동안 화면이 꺼지거나 잠들지 않게 합니다.
# 끝내기: 크롬에서 Cmd+Q, 그 다음 이 터미널 창을 닫기.
#
# 주소 옵션을 덧붙이려면 터미널에서:  ./전시_시작.command "speed=0.5&bit=8&t=0.25"

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$HERE/../03_코드/src" 2>/dev/null && pwd)"
HTML="$SRC/index.html"

if [ -z "$SRC" ] || [ ! -f "$HTML" ]; then
  echo "index.html을 찾지 못했습니다: $HERE/../03_코드/src/index.html"
  echo "이 파일을 작품 폴더의 09_전시자료 안에 그대로 두고 실행하세요."
  read -r -p "Enter를 누르면 닫힙니다."
  exit 1
fi

if [ ! -d "/Applications/Google Chrome.app" ]; then
  echo "Google Chrome이 /Applications에 없습니다. 크롬을 설치한 뒤 다시 실행하세요."
  read -r -p "Enter를 누르면 닫힙니다."
  exit 1
fi

# 경로의 공백만 URL용으로 바꿈 (한글은 크롬이 그대로 처리)
URL="file://${HTML// /%20}?ui=0"
[ -n "$1" ] && URL="$URL&$1"

# 전시 전용 크롬 프로필을 따로 써서, 평소 쓰는 크롬 창을 닫지 않아도 키오스크로 열림
open -na "Google Chrome" --args \
  --user-data-dir="$HOME/.unhae-kiosk" \
  --kiosk --no-first-run --noerrdialogs --disable-session-crashed-bubble \
  --disable-infobars --autoplay-policy=no-user-gesture-required \
  "$URL"

echo "전시 화면을 띄웠습니다: $URL"
echo "이 창을 열어 두면 화면 꺼짐·잠자기를 막습니다. 전시를 끝낼 때 닫으세요."
caffeinate -dis
