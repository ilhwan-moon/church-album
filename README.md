# 성도교제 앨범
승인된 성도만 보는 사진·영상 앨범. 외부 공개 없음. 설계: ../DESIGN.md (v0.2)
- backend/: Apps Script 웹앱 (Logic.gs 순수 로직, Code.gs API)
- docs/: 정적 PWA (GitHub Pages)
- 테스트: `node --test test/`

## 배포 (맥북에서 한 번에, 본인 손이 필요한 3단계만)
1. `clasp login` (구글 승인, 1회) + https://script.google.com/home/usersettings 에서 'Google Apps Script API' 켜기.
2. Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹), 승인된 JavaScript 원본 `https://ilhwan-moon.github.io` → 클라이언트 ID 복사 (동의 화면: 외부·테스트 모드, 테스트 사용자에 본인 추가).
3. `scripts/deploy.sh <클라이언트ID> <관리자이메일>` → 출력 안내대로 script.google.com에서 `injectProps` 1회 실행(권한 허용) → `docs/config.js` 커밋·push → Pages 반영.
롤백: Pages 되돌리기. Drive 원본은 그대로 보존.
한계: 업로드 25MB/파일(큰 영상은 Drive inbox 폴더), Drive 15GB, OAuth 테스트 모드 사용자 100명(초과 시 앱 게시 필요, 공식 문서 재확인).
