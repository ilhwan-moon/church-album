// 순수 로직(테스트 가능). Apps Script와 node 양쪽에서 동작.
var MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
var ALLOWED_MIME = ['image/jpeg','image/png','image/webp','image/heic','image/heif','video/mp4','video/quicktime'];
var STATUS = { PENDING:'신청중', APPROVED:'승인', REJECTED:'거절', BLOCKED:'차단' };

function normalizeEmail(e){ return String(e||'').trim().toLowerCase(); }

function pad2(n){ return (n<10?'0':'')+n; }
function dateKey(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
// 촬영 시각(ISO/Date) → 앨범 ID(날짜). 잘못된 값이면 fallback 사용.
function albumIdFor(taken, fallback){
  var d = taken ? new Date(taken) : null;
  if (!d || isNaN(d.getTime())) d = fallback ? new Date(fallback) : new Date();
  return dateKey(d);
}

function cleanText(s, max){ return String(s==null?'':s).replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,max); }

function validateApply(p){
  var name = cleanText(p.name, 30), group = cleanText(p.group, 30), bio = cleanText(p.bio, 100);
  var check = cleanText(p.check, 12);
  if (!name) return {ok:false, error:'이름을 입력하세요'};
  if (!group) return {ok:false, error:'소속을 입력하세요'};
  if (!/^\d{4}$/.test(check)) return {ok:false, error:'휴대폰 뒤 4자리 또는 출생연도 4자리를 입력하세요'};
  if (p.agree !== true) return {ok:false, error:'안내 확인에 동의해야 합니다'};
  return {ok:true, value:{name:name, group:group, check:check, bio:bio}};
}

function validateUpload(p){
  if (!p || !p.name || !p.data) return {ok:false, error:'파일이 없습니다'};
  if (ALLOWED_MIME.indexOf(String(p.mime).toLowerCase()) < 0) return {ok:false, error:'허용되지 않은 형식입니다'};
  var approx = Math.floor(String(p.data).length * 3 / 4);
  if (approx > MAX_UPLOAD_BYTES) return {ok:false, error:'25MB를 넘는 파일은 구글 드라이브 폴더로 올려 주세요'};
  return {ok:true, name: cleanText(p.name, 120).replace(/[\/\\]/g,'_')};
}

function parseTags(s){
  var seen = {}, out = [];
  String(s||'').split(/[,\s#]+/).forEach(function(t){
    t = cleanText(t, 20);
    if (t && !seen[t]) { seen[t] = 1; out.push(t); }
  });
  return out.slice(0, 10);
}

// 승인 상태에 따른 접근 수준: 'admin' | 'member' | 'none'
function accessLevel(member, isAdminEmail){
  if (isAdminEmail) return 'admin';
  if (member && member.status === STATUS.APPROVED) return 'member';
  return 'none';
}

// likes: [{fileId,email}] → 토글 결과
function toggleLike(likes, fileId, email){
  var idx = -1;
  for (var i=0;i<likes.length;i++) if (likes[i].fileId===fileId && likes[i].email===email) { idx=i; break; }
  if (idx>=0) { likes.splice(idx,1); return false; }
  likes.push({fileId:fileId, email:email}); return true;
}

if (typeof module !== 'undefined') module.exports = {normalizeEmail,albumIdFor,validateApply,validateUpload,parseTags,accessLevel,toggleLike,STATUS,MAX_UPLOAD_BYTES};
