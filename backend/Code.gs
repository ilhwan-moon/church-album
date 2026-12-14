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
// 시트가 '2026-12-13'을 날짜로 바꿔 버리면 시간까지 붙어 나오므로 텍스트로 되돌린다
function tz_(){ try{ return Session.getScriptTimeZone(); }catch(e){ return 'America/Los_Angeles'; } }
function dayText_(v){
  if (Object.prototype.toString.call(v)==='[object Date]') return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  return String(v==null?'':v).replace(/^'/,'').slice(0,10);
}
function isoText_(v){
  if (Object.prototype.toString.call(v)==='[object Date]') return Utilities.formatDate(v, tz_(), "yyyy-MM-dd'T'HH:mm:ss");
  return String(v==null?'':v);
}
function rows_(n){
  var v = sheet_(n).getDataRange().getValues(), h = v.shift();
  return v.map(function(r,i){ var o={_row:i+2}; h.forEach(function(k,j){o[k]=r[j];});
    if ('앨범ID' in o) o['앨범ID'] = dayText_(o['앨범ID']);
    if ('촬영시각' in o) o['촬영시각'] = isoText_(o['촬영시각']);
    return o; });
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
    if (a==='me'){
      var pending = level==='admin' ? rows_('Members').filter(function(x){return x['상태']===STATUS.PENDING;}).length : 0;
      return out_({ok:true, email:email, level:level, status:m?m['상태']:null, name:m?m['이름']:null, pending:pending});
    }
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

    if (a==='albums' || a==='home') return out_(home_(email));
    if (a==='media') return out_({ok:true, media:media_(email, String(p.albumId||''), String(p.tag||''), p.liked===true)});
    if (a==='thumbs'){
      var ids = (p.fileIds||[]).slice(0,24), known = knownIds_(), items = {};
      ids.forEach(function(id){ if (known[id]) { var b = sized_(id, 400, true); if (b) items[id] = b; } });
      return out_({ok:true, items:items});
    }
    if (a==='thumb' || a==='preview'){
      if (!knownIds_()[p.fileId]) return out_({ok:false, error:'없는 파일'});
      var t = sized_(p.fileId, a==='thumb'?400:1600, a==='thumb');
      return t ? out_({ok:true, mime:t.mime, data:t.data}) : out_({ok:false, error:'미리보기 없음'});
    }
    if (a==='file'){
      var f = guardFile_(p.fileId);
      if (!f) return out_({ok:false, error:'없는 파일'});
      var blob = f.getBlob();
      if (p.dl) sheet_('Downloads').appendRow([email,p.fileId,new Date()]);
      if (!blob) return out_({ok:false, error:'파일 없음'});
      return out_({ok:true, mime:blob.getContentType(), name:f.getName(), data:Utilities.base64Encode(blob.getBytes())});
    }
    if (a==='dl'){ if (knownIds_()[p.fileId]) sheet_('Downloads').appendRow([email,p.fileId,new Date()]); return out_({ok:true}); }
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
      if (al) sheet_('Albums').getRange(al._row,2,1,2).setValues([[title,ev]]); else sheet_('Albums').appendRow(["'"+dayText_(p.albumId),title,ev,'']);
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
      sheet_('Media').appendRow([file.getId(),"'"+albumId,"'"+(taken||isoText_(new Date())),String(p.mime).indexOf('video')===0?'video':'image',email,parseTags(p.tags).join(','),u.name]);
      var evName = cleanText(p.event, 60);
      if (evName){
        var al2 = rows_('Albums').filter(function(x){return x['앨범ID']===albumId;})[0];
        if (!al2) sheet_('Albums').appendRow(["'"+albumId,evName,'','']);
        else if (!al2['제목']) sheet_('Albums').getRange(al2._row,2).setValue(evName);
      }
      return out_({ok:true, fileId:file.getId(), albumId:albumId});
    }
    if (a==='sync') return out_({ok:true, added:syncInbox()});
    return out_({ok:false, error:'알 수 없는 요청'});
  }catch(err){ return out_({ok:false, error:'서버 오류'}); }
  finally{ try{lock.releaseLock();}catch(x){} }
}
function doGet(){ return out_({ok:true, app:'church-album'}); }

function knownIds_(){ var k={}; rows_('Media').forEach(function(x){k[x['파일ID']]=1;}); return k; }
// 크기 맞춘 미리보기(base64). Drive 썸네일 링크(=sNNN)를 쓰고, 안 되면 기본 썸네일
function sized_(id, size, cache){
  var key = 't'+size+'_'+id, c = null;
  try{ c = CacheService.getScriptCache(); var hit = c.get(key); if (hit) return JSON.parse(hit); }catch(e){ c = null; }
  var res = null;
  try{
    var tok = ScriptApp.getOAuthToken(), h = {headers:{Authorization:'Bearer '+tok}, muteHttpExceptions:true};
    var meta = JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=thumbnailLink', h).getContentText());
    if (meta.thumbnailLink){
      var r = UrlFetchApp.fetch(meta.thumbnailLink.replace(/=s\d+$/, '')+'=s'+size, h);
      if (r.getResponseCode()===200){ var b = r.getBlob(); res = {mime:b.getContentType()||'image/jpeg', data:Utilities.base64Encode(b.getBytes())}; }
    }
  }catch(e){ res = null; }
  if (!res){
    try{ var tb = DriveApp.getFileById(id).getThumbnail(); if (tb) res = {mime:tb.getContentType(), data:Utilities.base64Encode(tb.getBytes())}; }catch(e){}
  }
  if (res && cache && c && res.data.length < 95000){ try{ c.put(key, JSON.stringify(res), 21600); }catch(e){} }
  return res;
}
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
function home_(email){
  var media = rows_('Media'), meta = {};
  rows_('Albums').forEach(function(a){meta[a['앨범ID']]=a;});
  var likes = {}; rows_('Likes').forEach(function(l){likes[l['파일ID']]=(likes[l['파일ID']]||0)+1;});
  var by = {}, tags = {};
  media.forEach(function(m){
    var id=m['앨범ID'], o = by[id] || (by[id]={albumId:id,title:(meta[id]&&meta[id]['제목'])||'',event:(meta[id]&&meta[id]['행사'])||'',count:0,videos:0,likes:0,cover:(meta[id]&&meta[id]['커버'])||m['파일ID']});
    o.count++; if (m['종류']==='video') o.videos++; o.likes += likes[m['파일ID']]||0;
    String(m['태그']||'').split(',').filter(Boolean).forEach(function(t){ tags[t]=(tags[t]||0)+1; });
  });
  var featured = media.filter(function(m){return likes[m['파일ID']] && m['종류']!=='video';})
    .sort(function(a,b){return likes[b['파일ID']]-likes[a['파일ID']];}).slice(0,12)
    .map(function(m){return {fileId:m['파일ID'], albumId:m['앨범ID'], likes:likes[m['파일ID']]};});
  return {ok:true, total:media.length,
    albums:Object.keys(by).sort().reverse().map(function(k){return by[k];}),
    tags:Object.keys(tags).map(function(t){return {tag:t,count:tags[t]};}).sort(function(a,b){return b.count-a.count;}),
    featured:featured};
}
function media_(email, albumId, tag, onlyLiked){
  var liked = {}, count = {};
  rows_('Likes').forEach(function(l){count[l['파일ID']]=(count[l['파일ID']]||0)+1; if(normalizeEmail(l['이메일'])===email) liked[l['파일ID']]=true;});
  return rows_('Media').filter(function(m){
    return (!albumId || m['앨범ID']===albumId) && (!tag || String(m['태그']).split(',').indexOf(tag)>=0) && (!onlyLiked || liked[m['파일ID']]);
  }).map(function(m){return {fileId:m['파일ID'],albumId:m['앨범ID'],taken:m['촬영시각'],kind:m['종류'],name:m['이름'],tags:String(m['태그']).split(',').filter(Boolean),likes:count[m['파일ID']]||0,liked:!!liked[m['파일ID']]};})
   .sort(function(a,b){ return a.albumId===b.albumId ? (a.taken<b.taken?-1:a.taken>b.taken?1:0) : (a.albumId<b.albumId?1:-1); });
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
    sheet_('Media').appendRow([f.getId(),"'"+id,"'"+isoText_(taken),mime.indexOf('video')===0?'video':'image','drive-sync','',f.getName()]);
    n++;
  }
  return n;
}
