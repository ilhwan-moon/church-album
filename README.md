# 성도교제 앨범
승인된 성도만 보는 사진·영상 앨범. 외부 공개 없음. 설계: ../DESIGN.md (v0.2)
- backend/: Apps Script 웹앱 (Logic.gs 순수 로직, Code.gs API)
- docs/: 정적 PWA (GitHub Pages)
- 테스트: `node --test test/*.test.js`
- 화면 문구: docs/i18n.js (한국어·English·Español). 화면 파일을 바꾸면 index.html의 `?v=N`을 올린다.
- backend/*.gs를 바꾸면 Apps Script에 다시 붙여넣고 배포 관리 → 새 버전으로 배포해야 반영된다.

## 배포 (맥북에서 한 번에, 본인 손이 필요한 3단계만)
1. `clasp login` (구글 승인, 1회) + https://script.google.com/home/usersettings 에서 'Google Apps Script API' 켜기.
2. Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹), 승인된 JavaScript 원본 `https://ilhwan-moon.github.io` → 클라이언트 ID 복사 (동의 화면: 외부·테스트 모드, 테스트 사용자에 본인 추가).
3. `scripts/deploy.sh <클라이언트ID> <관리자이메일>` → 출력 안내대로 script.google.com에서 `injectProps` 1회 실행(권한 허용) → `docs/config.js` 커밋·push → Pages 반영.
롤백: Pages 되돌리기. Drive 원본은 그대로 보존.
한계: 업로드 25MB/파일(큰 영상은 Drive inbox 폴더), Drive 15GB, OAuth 테스트 모드 사용자 100명(초과 시 앱 게시 필요, 공식 문서 재확인).

## 얼굴로 사람별 보기
- 관리 → 얼굴 정리: 관리자 기기 브라우저에서 얼굴을 찾고(face-api, `docs/vendor/face`, 외부 서버 없음) 비슷한 얼굴끼리 묶어 이름을 붙입니다.
- 서버(시트 Faces, People)에는 얼굴 상자와 특징값(128바이트)만 저장. 사진은 밖으로 보내지 않습니다.
- '본인이 동의했어요'(공개)를 켠 사람만 성도들의 찾기 → 사람에 보입니다. 본인이 '빼 주세요'를 누르면 바로 숨겨지고 관리자 화면에 표시됩니다.
- '얼굴 정보 모두 지우기'로 언제든 전부 삭제할 수 있습니다.
