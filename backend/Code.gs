// 성도교제 앨범 백엔드 (Apps Script 웹앱). 비밀값은 스크립트 속성: CLIENT_ID, FOLDER_ID, SHEET_ID, ADMINS(쉼표 이메일)
var P = PropertiesService.getScriptProperties();
var SHEETS = {
  Members:['이메일','이름','소속','확인번호','소개','상태','신청시각'],
  Albums:['앨범ID','제목','행사','커버'],
  Media:['파일ID','앨범ID','촬영시각','종류','올린이','태그','이름'],
  Likes:['파일ID','이메일','시각'],
  Downloads:['이메일','파일ID','시각']
};

function ss_(){ return SpreadsheetApp.openById(P.getProperty('SHEET_ID')); }
function sheet_(n){
  var s = ss_(), sh = s.getSheetByName(n);
  if (!sh){ sh = s.insertSheet(n); sh.appendRow(SHEETS[n]); sh.setFrozenRows(1); }
  return sh;
}
function rows_(n){
  var v = sheet_(n).getDataRange().getValues(), h = v.shift();
  return v.map(function(r,i){ var o={_row:i+2}; h.forEach(function(k,j){o[k]=r[j];}); return o; });
}
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

var authReason_ = '';
function verify_(idToken){
  authReason_ = '';
  if (!idToken) { authReason_ = 'no-token'; return null; }
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(idToken), {muteHttpExceptions:true});
  if (r.getResponseCode()!==200) { authReason_ = 'tokeninfo-'+r.getResponseCode(); return null; }
  var t = JSON.parse(r.getContentText());
  if (t.aud !== String(P.getProperty('CLIENT_ID')||'').trim()) { authReason_ = 'client-id-mismatch'; return null; }
  if (String(t.email_verified)!=='true') { authReason_ = 'email-not-verified'; return null; }
  if (Number(t.exp) < Date.now()/1000) { authReason_ = 'expired'; return null; }
  return normalizeEmail(t.email);
}
function isAdmin_(email){
  return String(P.getProperty('ADMINS')||'').split(',').map(normalizeEmail).indexOf(email) >= 0;
}
function member_(email){
  var m = rows_('Members').filter(function(x){return normalizeEmail(x['이메일'])===email;})[0];
  return m || null;
}

// 서버 단 접근 통제: 승인 전에는 사진·썸네일 요청 전부 거부
function doPost(e){
  var lock = LockService.getScriptLock();
  try{
    var p = JSON.parse(e.postData.contents);
    var email = verify_(p.token);
    if (!email) return out_({ok:false, error:'로그인이 필요합니다', code:'auth', reason:authReason_});
    var admin = isAdmin_(email), m = member_(email);
    var level = accessLevel(m ? {status:m['상태']} : null, admin);
    var a = p.action;
    if (a==='me') return out_({ok:true, email:email, level:level, status:m?m['상태']:null, name:m?m['이름']:null});
    if (a==='apply'){
      if (level!=='none' || (m && m['상태']!==STATUS.REJECTED)) return out_({ok:true, status:m?m['상태']:level});
      var v = validateApply(p); if(!v.ok) return out_(v);
      lock.waitLock(10000);
      var now = new Date();
      if (m) { sheet_('Members').getRange(m._row,1,1,7).setValues([[email,v.value.name,v.value.group,"'"+v.value.check,v.value.bio,STATUS.PENDING,now]]); }
      else sheet_('Members').appendRow([email,v.value.name,v.value.group,"'"+v.value.check,v.value.bio,STATUS.PENDING,now]);
      return out_({ok:true, status:STATUS.PENDING});
    }
    if (level==='none') return out_({ok:false, error:'승인 후 이용할 수 있습니다', code:'forbidden'});

    if (a==='albums') return out_({ok:true, albums:albums_(email)});
    if (a==='media') return out_({ok:true, media:media_(email, String(p.albumId||''), String(p.tag||''))});
    if (a==='thumb' || a==='file'){
      var f = guardFile_(p.fileId);
      if (!f) return out_({ok:false, error:'없는 파일'});
      var blob = a==='thumb' ? f.getThumbnail() : f.getBlob();
      if (a==='file') sheet_('Downloads').appendRow([email,p.fileId,new Date()]);
      if (!blob) return out_({ok:false, error:'미리보기 없음'});
      return out_({ok:true, mime:blob.getContentType(), data:Utilities.base64Encode(blob.getBytes())});
    }
    if (a==='like'){
      lock.waitLock(10000);
      if (!guardFile_(p.fileId)) return out_({ok:false, error:'없는 파일'});
      var sh = sheet_('Likes'), likes = rows_('Likes'), mine = likes.filter(function(l){return l['파일ID']===p.fileId && normalizeEmail(l['이메일'])===email;})[0];
      if (mine){ sh.deleteRow(mine._row); return out_({ok:true, liked:false}); }
      sh.appendRow([p.fileId,email,new Date()]); return out_({ok:true, liked:true});
    }
    // 이하 관리자 전용
    if (level!=='admin') return out_({ok:false, error:'관리자 전용', code:'forbidden'});
    if (a==='members') return out_({ok:true, members:rows_('Members').map(function(x){return {email:x['이메일'],name:x['이름'],group:x['소속'],bio:x['소개'],status:x['상태'],at:x['신청시각']};})});
    if (a==='setMember'){
      lock.waitLock(10000);
      var target = member_(normalizeEmail(p.email));
      if (!target || [STATUS.APPROVED,STATUS.REJECTED,STATUS.BLOCKED].indexOf(p.status)<0) return out_({ok:false, error:'잘못된 요청'});
      sheet_('Members').getRange(target._row,6).setValue(p.status); return out_({ok:true});
    }
    if (a==='deleteMember'){ lock.waitLock(10000); var t2=member_(normalizeEmail(p.email)); if(t2) sheet_('Members').deleteRow(t2._row); return out_({ok:true}); }
    if (a==='setAlbum'){
      lock.waitLock(10000);
      var al = rows_('Albums').filter(function(x){return x['앨범ID']===p.albumId;})[0], title=cleanText(p.title,60), ev=cleanText(p.event,40);
      if (al) sheet_('Albums').getRange(al._row,2,1,2).setValues([[title,ev]]); else sheet_('Albums').appendRow([p.albumId,title,ev,'']);
      return out_({ok:true});
    }
    if (a==='setTags'){
      lock.waitLock(10000);
      var md = rows_('Media').filter(function(x){return x['파일ID']===p.fileId;})[0]; if(!md) return out_({ok:false,error:'없는 파일'});
      sheet_('Media').getRange(md._row,6).setValue(parseTags(p.tags).join(',')); return out_({ok:true});
    }
    if (a==='upload'){
      var u = validateUpload(p); if(!u.ok) return out_(u);
      lock.waitLock(20000);
      var blob2 = Utilities.newBlob(Utilities.base64Decode(p.data), p.mime, u.name);
      var taken = p.takenAt || null, albumId = albumIdFor(taken, null);
      var file = folderFor_(albumId).createFile(blob2);
      sheet_('Media').appendRow([file.getId(),albumId,taken||new Date(),String(p.mime).indexOf('video')===0?'video':'image',email,'',u.name]);
      return out_({ok:true, fileId:file.getId(), albumId:albumId});
    }
    if (a==='sync') return out_({ok:true, added:syncInbox()});
    return out_({ok:false, error:'알 수 없는 요청'});
  }catch(err){ return out_({ok:false, error:'서버 오류'}); }
  finally{ try{lock.releaseLock();}catch(x){} }
}
function doGet(){ return out_({ok:true, app:'church-album'}); }

function guardFile_(id){
  if (!id) return null;
  var known = rows_('Media').some(function(x){return x['파일ID']===id;});   // 앨범에 등록된 파일만 전달
  if (!known) return null;
  try{ return DriveApp.getFileById(id); }catch(e){ return null; }
}
function folderFor_(albumId){
  var root = DriveApp.getFolderById(P.getProperty('FOLDER_ID'));
  var y = albumId.slice(0,4), it = root.getFoldersByName(y), yf = it.hasNext()?it.next():root.createFolder(y);
  var d = yf.getFoldersByName(albumId), df = d.hasNext()?d.next():yf.createFolder(albumId);
  return df;
}
function albums_(email){
  var media = rows_('Media'), meta = {};
  rows_('Albums').forEach(function(a){meta[a['앨범ID']]=a;});
  var likes = {}; rows_('Likes').forEach(function(l){likes[l['파일ID']]=(likes[l['파일ID']]||0)+1;});
  var by = {};
  media.forEach(function(m){
    var id=m['앨범ID'], o = by[id] || (by[id]={albumId:id,title:(meta[id]&&meta[id]['제목'])||'',event:(meta[id]&&meta[id]['행사'])||'',count:0,likes:0,cover:m['파일ID']});
    o.count++; o.likes += likes[m['파일ID']]||0;
  });
  return Object.keys(by).sort().reverse().map(function(k){return by[k];});
}
function media_(email, albumId, tag){
  var liked = {}, count = {};
  rows_('Likes').forEach(function(l){count[l['파일ID']]=(count[l['파일ID']]||0)+1; if(normalizeEmail(l['이메일'])===email) liked[l['파일ID']]=true;});
  return rows_('Media').filter(function(m){
    return (!albumId || m['앨범ID']===albumId) && (!tag || String(m['태그']).split(',').indexOf(tag)>=0);
  }).map(function(m){return {fileId:m['파일ID'],albumId:m['앨범ID'],kind:m['종류'],name:m['이름'],tags:String(m['태그']).split(',').filter(Boolean),likes:count[m['파일ID']]||0,liked:!!liked[m['파일ID']]};});
}
// 드라이브 폴더에 직접 올린 파일 수집(영상 등). 시간 트리거 또는 관리자 'sync'
function syncInbox(){
  var inbox = DriveApp.getFolderById(P.getProperty('FOLDER_ID')).getFoldersByName('inbox');
  if (!inbox.hasNext()) return 0;
  var known = {}; rows_('Media').forEach(function(m){known[m['파일ID']]=1;});
  var it = inbox.next().getFiles(), n=0;
  while (it.hasNext()){
    var f = it.next(); if (known[f.getId()]) continue;
    var mime = f.getMimeType(); if (ALLOWED_MIME.indexOf(mime)<0) continue;
    var taken = f.getDateCreated(), id = albumIdFor(taken, null);
    f.moveTo(folderFor_(id));
    sheet_('Media').appendRow([f.getId(),id,taken,mime.indexOf('video')===0?'video':'image','drive-sync','',f.getName()]);
    n++;
  }
  return n;
}
