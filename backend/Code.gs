// 성도교제 앨범 백엔드 (Apps Script 웹앱). 비밀값은 스크립트 속성: CLIENT_ID, FOLDER_ID, SHEET_ID, ADMINS(쉼표 이메일)
var P = PropertiesService.getScriptProperties();
var SHEETS = {
  Members:['이메일','이름','소속','확인번호','소개','상태','신청시각'],
  Albums:['앨범ID','제목','행사','커버'],
  Media:['파일ID','앨범ID','촬영시각','종류','올린이','태그','이름'],
  Likes:['파일ID','이메일','시각'],
  Downloads:['이메일','파일ID','시각'],
  Faces:['파일ID','번호','상자','특징','사람ID'],          // 특징: 기기에서 계산한 얼굴 특징값(128바이트, base64). 사진은 밖으로 안 나감
  People:['사람ID','이름','공개','숨김','빼기요청']          // 공개=예: 본인 동의를 받은 사람만 성도들에게 보임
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
// 시트 읽기는 느리므로 결과를 캐시해 두고, 쓰기가 있으면 버전을 올려 새로 읽는다
var rowsMemo_ = {}, fresh_ = false;  // fresh_: 쓰기 요청은 캐시 없이 시트를 직접 읽는다(행 번호가 정확해야 함)
function cache_(){ try{ return CacheService.getScriptCache(); }catch(e){ return null; } }
function ver_(){ var c = cache_(); return (c && c.get('ver')) || '0'; }
function bump_(){ rowsMemo_ = {}; var c = cache_(); if (c) try{ c.put('ver', String(Date.now()), 21600); }catch(e){} }
function rows_(n){
  if (rowsMemo_[n]) return rowsMemo_[n];
  if (fresh_) return (rowsMemo_[n] = readRows_(n));
  var c = cache_(), key = 'r_'+n+'_'+ver_();
  if (c){ try{
    var head = c.get(key);
    if (head){ var keys = []; for (var k=0;k<Number(head);k++) keys.push(key+'_'+k); var parts = c.getAll(keys);
      if (keys.every(function(x){return parts[x]!=null;})) return (rowsMemo_[n] = JSON.parse(keys.map(function(x){return parts[x];}).join(''))); }
  }catch(e){} }
  var out = readRows_(n);
  if (c){ try{ var js = JSON.stringify(out), chunks = {}, N = Math.ceil(js.length/90000) || 1;
    if (N <= 30){ for (var i=0;i<N;i++) chunks[key+'_'+i] = js.slice(i*90000,(i+1)*90000); c.putAll(chunks, 21600); c.put(key, String(N), 21600); } }catch(e){} }
  return (rowsMemo_[n] = out);
}
function readRows_(n){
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
  var lock = LockService.getScriptLock(), wrote = false;
  try{
    var p = JSON.parse(e.postData.contents), a = p.action;
    if (/^(apply|like|setMember|deleteMember|setAlbum|setTags|addTags|upload|sync|saveFaces|setPerson|assignFaces|deletePerson|clearFaces|faceOptOut)$/.test(a)) { wrote = true; fresh_ = true; }
    var email = verify_(p.token);
    if (!email) return out_({ok:false, error:'로그인이 필요합니다', code:'auth', reason:authReason_});
    var admin = isAdmin_(email), m = member_(email);
    var level = accessLevel(m ? {status:m['상태']} : null, admin);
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
    if (a==='media'){
      var only = null;
      if (p.personId){ only = personFiles_(String(p.personId), level==='admin'); }
      return out_({ok:true, media:media_(email, String(p.albumId||''), String(p.tag||''), p.liked===true, only)});
    }
    if (a==='people') return out_({ok:true, people:people_(level==='admin')});
    if (a==='faceOptOut'){  // 본인 요청: 바로 숨기고 관리자에게 표시
      lock.waitLock(10000);
      var pp = rows_('People').filter(function(x){return String(x['사람ID'])===String(p.personId);})[0];
      if (!pp) return out_({ok:false, error:'없는 사람'});
      sheet_('People').getRange(pp._row,4,1,2).setValues([['예', email+' '+isoText_(new Date())]]);
      return out_({ok:true});
    }
    if (a==='thumbs'){
      var known = knownIds_(), ids = (p.fileIds||[]).slice(0,40).filter(function(id){return known[id];});
      return out_({ok:true, items:sizedMany_(ids, 400)});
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
    if (a==='addTags'){  // 여러 장에 태그 한 번에 붙이기(기존 태그는 유지)
      lock.waitLock(20000);
      var add = parseTags(p.tags), want = {}; (p.fileIds||[]).forEach(function(id){ want[id]=1; });
      if (!add.length) return out_({ok:false, error:'태그를 입력하세요'});
      var sh2 = sheet_('Media'), n2 = 0;
      rows_('Media').forEach(function(x){ if (!want[x['파일ID']]) return;
        var cur = String(x['태그']||'').split(',').filter(Boolean), merged = parseTags(cur.concat(add).join(' '));
        if (merged.join(',') !== cur.join(',')){ sh2.getRange(x._row,6).setValue(merged.join(',')); n2++; } });
      return out_({ok:true, changed:n2});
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
    if (a==='faces') return out_({ok:true, faces:rows_('Faces').map(function(f){return {fileId:f['파일ID'], no:Number(f['번호'])||0, box:String(f['상자']||'').replace(/^'/,''), desc:String(f['특징']||'').replace(/^'/,''), personId:String(f['사람ID']||'')};}), people:people_(true)});
    if (a==='saveFaces'){
      lock.waitLock(20000);
      var knownF = knownIds_(), done = {}, add2 = [];
      rows_('Faces').forEach(function(f){ done[f['파일ID']] = 1; });
      (p.items||[]).slice(0,50).forEach(function(it){
        var fid = String(it && it.fileId || '');
        if (!knownF[fid] || done[fid]) return; done[fid] = 1;
        var fs = (it.faces||[]).map(cleanFace_).filter(Boolean).slice(0,40);
        if (!fs.length) add2.push([fid, 0, '', '', '']);   // 얼굴 없음도 기록(다시 분석 안 하도록)
        fs.forEach(function(f, i){ add2.push([fid, i+1, "'"+f.box, "'"+f.desc, '']); });  // ' : 시트가 수식·숫자로 바꾸지 않게
      });
      if (add2.length){ var shF = sheet_('Faces'); shF.getRange(shF.getLastRow()+1, 1, add2.length, 5).setValues(add2); }
      return out_({ok:true, added:add2.length});
    }
    if (a==='setPerson'){
      lock.waitLock(10000);
      var nm = cleanText(p.name, 30); if (!nm) return out_({ok:false, error:'이름을 입력하세요'});
      var row = [nm, p['public']===true?'예':'', p.hidden===true?'예':''];
      var ex = p.personId ? rows_('People').filter(function(x){return String(x['사람ID'])===String(p.personId);})[0] : null;
      if (ex){ sheet_('People').getRange(ex._row,2,1,3).setValues([row]); if (p.hidden!==true) sheet_('People').getRange(ex._row,5).setValue(''); return out_({ok:true, personId:String(ex['사람ID'])}); }
      var pid = 'p' + Date.now().toString(36) + Math.floor(Math.random()*1296).toString(36);
      sheet_('People').appendRow([pid].concat(row).concat(['']));
      return out_({ok:true, personId:pid});
    }
    if (a==='assignFaces'){  // personId '-' = 사람 아님/건너뛰기, '' = 지정 취소
      lock.waitLock(20000);
      var to = String(p.personId||'');
      if (to && to!=='-' && !rows_('People').some(function(x){return String(x['사람ID'])===to;})) return out_({ok:false, error:'없는 사람'});
      var wantF = {}; (p.faceIds||[]).forEach(function(k){ wantF[k] = 1; });
      var n3 = setFacePeople_(function(f){ return wantF[f['파일ID']+'#'+f['번호']] ? to : null; });
      return out_({ok:true, changed:n3});
    }
    if (a==='deletePerson'){
      lock.waitLock(20000);
      var dp = rows_('People').filter(function(x){return String(x['사람ID'])===String(p.personId);})[0];
      setFacePeople_(function(f){ return String(f['사람ID'])===String(p.personId) ? '' : null; });
      if (dp) sheet_('People').deleteRow(dp._row);
      return out_({ok:true});
    }
    if (a==='clearFaces'){  // 얼굴 정보 전부 지우기
      lock.waitLock(20000);
      ['Faces','People'].forEach(function(n){ var sh3 = sheet_(n), last = sh3.getLastRow(); if (last > 1) sh3.deleteRows(2, last-1); });
      return out_({ok:true});
    }
    return out_({ok:false, error:'알 수 없는 요청'});
  }catch(err){ return out_({ok:false, error:'서버 오류'}); }
  finally{ if (wrote) bump_(); try{lock.releaseLock();}catch(x){} }
}
function doGet(){ return out_({ok:true, app:'church-album'}); }

function knownIds_(){ var k={}; rows_('Media').forEach(function(x){k[x['파일ID']]=1;}); return k; }
// 크기 맞춘 미리보기(base64). Drive 썸네일 링크(=sNNN)를 쓰고, 안 되면 기본 썸네일
function sized_(id, size, cache){
  var key = 't'+size+'_'+id, c = cache_();
  try{ if (c){ var hit = c.get(key); if (hit) return JSON.parse(hit); } }catch(e){}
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
// 여러 장을 한 번에: 캐시 확인 → Drive 정보·썸네일을 병렬(fetchAll)로 받기
function sizedMany_(ids, size){
  var items = {}, c = cache_(), miss = ids.slice();
  if (c && ids.length){ try{ var got = c.getAll(ids.map(function(id){return 't'+size+'_'+id;}));
    miss = ids.filter(function(id){ var v = got['t'+size+'_'+id]; if (v){ items[id] = JSON.parse(v); return false; } return true; }); }catch(e){} }
  if (!miss.length) return items;
  try{
    var tok = ScriptApp.getOAuthToken(), hd = {Authorization:'Bearer '+tok};
    var metas = UrlFetchApp.fetchAll(miss.map(function(id){ return {url:'https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=thumbnailLink', headers:hd, muteHttpExceptions:true}; }));
    var reqIds = [], reqs = [];
    metas.forEach(function(r, i){ try{ var l = JSON.parse(r.getContentText()).thumbnailLink; if (l){ reqIds.push(miss[i]); reqs.push({url:l.replace(/=s\d+$/, '')+'=s'+size, headers:hd, muteHttpExceptions:true}); } }catch(e){} });
    var imgs = reqs.length ? UrlFetchApp.fetchAll(reqs) : [], put = {};
    imgs.forEach(function(r, i){ if (r.getResponseCode()===200){ var b = r.getBlob(), o = {mime:b.getContentType()||'image/jpeg', data:Utilities.base64Encode(b.getBytes())}; items[reqIds[i]] = o; if (o.data.length < 95000) put['t'+size+'_'+reqIds[i]] = JSON.stringify(o); } });
    if (c && Object.keys(put).length) try{ c.putAll(put, 21600); }catch(e){}
  }catch(e){}
  miss.forEach(function(id){ if (!items[id]){ var b = sized_(id, size, true); if (b) items[id] = b; } });
  return items;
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
function media_(email, albumId, tag, onlyLiked, only){
  var liked = {}, count = {};
  rows_('Likes').forEach(function(l){count[l['파일ID']]=(count[l['파일ID']]||0)+1; if(normalizeEmail(l['이메일'])===email) liked[l['파일ID']]=true;});
  return rows_('Media').filter(function(m){
    return (!only || only[m['파일ID']]) && (!albumId || m['앨범ID']===albumId) && (!tag || String(m['태그']).split(',').indexOf(tag)>=0) && (!onlyLiked || liked[m['파일ID']]);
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
  if (n) bump_();
  return n;
}

// ── 얼굴(사람별 보기). 분석은 관리자 기기 브라우저에서만, 여기에는 상자와 특징값만 저장 ──
function cleanFace_(f){
  if (!f) return null;
  var b = (f.box||[]).map(Number);
  if (b.length!==4 || b.some(function(x){return !(x>=0 && x<=1);})) return null;
  var d = String(f.desc||'');
  if (!/^[A-Za-z0-9+\/]{170,172}={0,2}$/.test(d)) return null;
  return {box:b.map(function(x){return Math.round(x*10000)/10000;}).join(','), desc:d};
}
function personVisible_(p){ return String(p['공개'])==='예' && String(p['숨김'])!=='예'; }
function personFiles_(pid, admin){
  var pp = rows_('People').filter(function(x){return String(x['사람ID'])===pid;})[0], out = {};
  if (!pp || (!admin && !personVisible_(pp))) return out;
  rows_('Faces').forEach(function(f){ if (String(f['사람ID'])===pid) out[f['파일ID']] = 1; });
  return out;
}
function people_(admin){
  var by = {};
  rows_('Faces').forEach(function(f){ var pid = String(f['사람ID']||''); if (!pid || pid==='-') return;
    var o = by[pid] || (by[pid] = {files:{}, cover:null, area:0});
    o.files[f['파일ID']] = 1;
    var bx = String(f['상자']||'').replace(/^'/,''), b = bx.split(',').map(Number), ar = (b[2]||0)*(b[3]||0);
    if (ar > o.area){ o.area = ar; o.cover = {fileId:f['파일ID'], box:bx}; } });
  return rows_('People').filter(function(p){ return admin || personVisible_(p); }).map(function(p){
    var o = by[String(p['사람ID'])] || {files:{}, cover:null}, r = {id:String(p['사람ID']), name:String(p['이름']), count:Object.keys(o.files).length, cover:o.cover};
    if (admin){ r['public'] = String(p['공개'])==='예'; r.hidden = String(p['숨김'])==='예'; r.optOut = String(p['빼기요청']||''); }
    return r;
  }).filter(function(r){ return admin || r.count; }).sort(function(a,b){ return b.count-a.count; });
}
// 얼굴 시트의 사람ID 열을 한 번에 다시 쓰기(fn이 null이 아닌 값을 주면 그 값으로)
function setFacePeople_(fn){
  var fs = rows_('Faces'); if (!fs.length) return 0;
  var n = 0, col = fs.map(function(f){ var v = fn(f); if (v!==null && v!==undefined && String(f['사람ID']||'')!==v){ n++; return [v]; } return [String(f['사람ID']||'')]; });
  if (n) sheet_('Faces').getRange(2, 5, col.length, 1).setValues(col);
  return n;
}
