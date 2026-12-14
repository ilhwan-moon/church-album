# 성도교제 앨범
승인된 성도만 보는 사진·영상 앨범. 외부 공개 없음. 설계: ../DESIGN.md (v0.2)
- backend/: Apps Script 웹앱 (Logic.gs 순수 로직, Code.gs API)
- docs/: 정적 PWA (GitHub Pages)
- 테스트: `node --test test/*.test.js`
- 화면 문구: docs/i18n.js (한국어·English·Español). 화면 파일을 바꾸면 index.html의 `?v=N`을 올린다.
- backend/*.gs를 바꾸면 Apps Script에 다시 붙여넣고 배포 관리 → 새 버전으로 배포해야 반영된다.

## 배포 (주인 손이 필요한 단계)
1. Google Cloud 콘솔 → OAuth 클라이언트 ID(웹) 생성, 승인된 JavaScript 원본에 Pages 주소 추가.
2. 새 구글 시트·Drive 폴더(하위 `inbox` 폴더 포함) 생성.
3. script.google.com에서 새 프로젝트 → backend/*.gs, appsscript.json 붙여넣기 → 스크립트 속성: CLIENT_ID, FOLDER_ID, SHEET_ID, ADMINS(쉼표 구분 관리자 이메일).
4. 배포 → 웹 앱(실행: 나, 액세스: 모든 사용자) → URL 복사. (선택) syncInbox 시간 트리거.
5. docs/config.js에 API_URL, CLIENT_ID 입력 후 push → Pages 게시.
롤백: Pages 되돌리기. Drive 원본은 그대로 보존.
한계: 업로드 25MB/파일(큰 영상은 Drive inbox 폴더), Drive 15GB, OAuth 테스트 모드 사용자 100명(초과 시 앱 게시 필요, 공식 문서 재확인).
