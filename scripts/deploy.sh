#!/bin/bash
# 사용: scripts/deploy.sh <OAuth클라이언트ID> <관리자이메일(쉼표)>
# 전제: clasp login 완료, https://script.google.com/home/usersettings 에서 Apps Script API 켬.
set -euo pipefail
CID="${1:?클라이언트 ID}"; ADMINS="${2:?관리자 이메일}"
cd "$(dirname "$0")/.."
[[ "$CID" =~ ^[0-9A-Za-z._-]+\.apps\.googleusercontent\.com$ ]] || { echo "클라이언트 ID 형식이 아닙니다"; exit 1; }
cd backend
[ -f .clasp.json ] || clasp create --type standalone --title "성도교제 앨범" --rootDir . >/dev/null
# 로컬 전용(gitignore): 속성 주입 함수
cat > Local.gs <<L
function injectProps(){ PropertiesService.getScriptProperties().setProperties({CLIENT_ID:'$CID', ADMINS:'$ADMINS'}); setup(); }
L
clasp push -f
# @HEAD 는 소유자 전용이라 버전 배포(@숫자)를 쓴다. 이미 있으면 그 배포를 새 버전으로 갱신.
DEP=$(clasp deployments | grep -E '@[0-9]+' | grep -o 'AKfy[A-Za-z0-9_-]*' | head -1 || true)
if [ -z "$DEP" ]; then clasp deploy --description album >/dev/null; else clasp deploy -i "$DEP" --description album >/dev/null; fi
DEP=$(clasp deployments | grep -E '@[0-9]+' | grep -o 'AKfy[A-Za-z0-9_-]*' | head -1)
URL="https://script.google.com/macros/s/$DEP/exec"
cd ..
printf "// 공개 값만(비밀 아님).\nwindow.ALBUM_CONFIG = { API_URL: '%s', CLIENT_ID: '%s' };\n" "$URL" "$CID" > docs/config.js
echo "웹앱 주소: $URL"
echo "다음: script.google.com 에서 '성도교제 앨범' 프로젝트를 열고 injectProps 를 1회 실행(권한 허용). 그 뒤 git commit/push 로 Pages 반영."
