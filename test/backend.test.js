const t=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
function load(members,admins){
  const sheets={Members:[['이메일','이름','소속','확인번호','소개','상태','신청시각'],...members],Albums:[['앨범ID','제목','행사','커버']],Media:[['파일ID','앨범ID','촬영시각','종류','올린이','태그','이름'],['f1','2027-01-01','','image','x','','a.jpg']],Likes:[['파일ID','이메일','시각']],Downloads:[['이메일','파일ID','시각']]};
  const mk=n=>({getDataRange:()=>({getValues:()=>sheets[n].map(r=>r.slice())}),appendRow:r=>sheets[n].push(r),getRange:()=>({setValue(){},setValues(){}}),deleteRow(){},setFrozenRows(){}});
  const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>({CLIENT_ID:'cid',ADMINS:admins,SHEET_ID:'s'})[k]})},
   SpreadsheetApp:{openById:()=>({getSheetByName:mk,insertSheet:mk})},
   UrlFetchApp:{fetch:u=>{const e=decodeURIComponent(u.split('id_token=')[1]);return {getResponseCode:()=>e==='bad'?401:200,getContentText:()=>JSON.stringify({aud:'cid',email:e,email_verified:'true',exp:String(Date.now()/1000+100)})}}},
   ContentService:{createTextOutput:s=>({s,setMimeType(){return this}}),MimeType:{JSON:1}},
   LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{},DriveApp:{getFileById:()=>({getThumbnail:()=>({getContentType:()=>'image/png',getBytes:()=>[1]}),getBlob:()=>null})}};
  ctx.Utilities.base64Encode=()=>'AQ==';
  vm.createContext(ctx);vm.runInContext(fs.readFileSync('backend/Logic.gs','utf8')+fs.readFileSync('backend/Code.gs','utf8'),ctx);
  return (p)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(p)}}).s);
}
t('미승인/신청중/차단은 사진 요청 거부',()=>{
  const call=load([['p@x','p','g','1','','신청중',''],['b@x','b','g','1','','차단','']],'adm@x');
  for(const e of ['nobody@x','p@x','b@x']) for(const act of ['albums','media','thumb','file','like'])
    a.equal(call({action:act,token:e,fileId:'f1'}).ok,false,e+act);
});
t('잘못된 토큰 거부',()=>{a.equal(load([],'adm@x')({action:'me',token:'bad'}).code,'auth');});
t('승인 성도는 보기 가능하나 관리 기능 불가',()=>{
  const call=load([['m@x','m','g','1','','승인','']],'adm@x');
  a.equal(call({action:'albums',token:'m@x'}).ok,true);
  a.equal(call({action:'thumb',token:'m@x',fileId:'f1'}).ok,true);
  a.equal(call({action:'thumb',token:'m@x',fileId:'zzz'}).ok,false);
  for(const act of ['members','setMember','upload','setTags','addTags','setAlbum','deleteMember','sync']) a.equal(call({action:act,token:'m@x'}).code,'forbidden',act);
});
t('관리자 가능, 신청 흐름',()=>{
  const call=load([],'adm@x');
  a.equal(call({action:'members',token:'ADM@x'}).ok,true);
  a.equal(call({action:'apply',token:'n@x',name:'홍',group:'a',check:'1234',agree:true}).status,'신청중');
  a.equal(call({action:'apply',token:'n2@x',name:'',group:'a',check:'1234',agree:true}).ok,false);
});
t('시트가 날짜로 바꾼 앨범ID도 날짜만 돌려준다',()=>{
  const fs2=require('fs'),vm2=require('vm');
  const sheets={Albums:[['앨범ID','제목','행사','커버']],Media:[['파일ID','앨범ID','촬영시각','종류','올린이','태그','이름'],['f1',new Date(2026,11,13),new Date(2026,11,13,9,30),'image','x','성가대','a.jpg']],Likes:[['파일ID','이메일','시각']],Members:[['이메일']]};
  const mk=n=>({getDataRange:()=>({getValues:()=>sheets[n].map(r=>r.slice())}),appendRow(){},getRange:()=>({setValue(){},setValues(){}}),setFrozenRows(){}});
  const pad=n=>String(n).padStart(2,'0');
  const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>({CLIENT_ID:'cid',ADMINS:'adm@x'})[k]})},
   SpreadsheetApp:{openById:()=>({getSheetByName:mk,insertSheet:mk})},
   UrlFetchApp:{fetch:u=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({aud:'cid',email:'adm@x',email_verified:'true',exp:String(Date.now()/1000+100)})})},
   ContentService:{createTextOutput:s=>({s,setMimeType(){return this}}),MimeType:{JSON:1}},
   LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
   Utilities:{formatDate:(d,tz,f)=>f==='yyyy-MM-dd'?`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`}};
  vm2.createContext(ctx);vm2.runInContext(fs2.readFileSync('backend/Logic.gs','utf8')+fs2.readFileSync('backend/Code.gs','utf8'),ctx);
  const call=p=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(p)}}).s);
  const h=call({action:'home',token:'x'});
  a.equal(h.albums[0].albumId,'2026-12-13');
  a.deepEqual(h.tags,[{tag:'성가대',count:1}]);
  const m=call({action:'media',token:'x',albumId:'2026-12-13'});
  a.equal(m.media.length,1); a.equal(m.media[0].taken,'2026-12-13T09:30:00');
});
