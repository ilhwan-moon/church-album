const t=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
// 시트에 실제로 쓰이는 흉내 시트로 얼굴 기능 권한과 흐름을 확인
function load(){
  const sheets={Members:[['이메일','이름','소속','확인번호','소개','상태','신청시각'],['m@x','m','g','1','','승인','']],
    Albums:[['앨범ID','제목','행사','커버']],
    Media:[['파일ID','앨범ID','촬영시각','종류','올린이','태그','이름'],['f1','2027-01-01','','image','x','','a.jpg'],['f2','2027-01-01','','image','x','','b.jpg'],['f3','2027-01-02','','image','x','','c.jpg']],
    Likes:[['파일ID','이메일','시각']],Downloads:[['이메일','파일ID','시각']]};
  const unq=v=>typeof v==='string'&&v[0]==="'"?v.slice(1):v;
  const mk=n=>{ if(!sheets[n]) sheets[n]=[]; const S=sheets[n]; return {
    getDataRange:()=>({getValues:()=>S.map(r=>r.slice())}),
    appendRow:r=>{ if(!S.length&&n) {} S.push(r.map(unq)); },
    getLastRow:()=>S.length,
    getRange:(row,col,nr=1,nc=1)=>({setValue(v){ (S[row-1]=S[row-1]||[])[col-1]=unq(v); },setValues(vs){ for(let i=0;i<nr;i++){ S[row-1+i]=S[row-1+i]||[]; for(let j=0;j<nc;j++) S[row-1+i][col-1+j]=unq(vs[i][j]); } }}),
    deleteRow:r=>S.splice(r-1,1), deleteRows:(r,k)=>S.splice(r-1,k), setFrozenRows(){}}; };
  const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>({CLIENT_ID:'cid',ADMINS:'adm@x',SHEET_ID:'s'})[k]})},
   SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]?mk(n):null,insertSheet:n=>{sheets[n]=[];return mk(n);}})},
   UrlFetchApp:{fetch:u=>{const e=decodeURIComponent(u.split('id_token=')[1]);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({aud:'cid',email:e,email_verified:'true',exp:String(Date.now()/1000+100)})}}},
   ContentService:{createTextOutput:s=>({s,setMimeType(){return this}}),MimeType:{JSON:1}},
   LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{formatDate:()=>'2027-01-01T00:00:00'},Session:{getScriptTimeZone:()=>'America/Los_Angeles'}};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync('backend/Logic.gs','utf8')+fs.readFileSync('backend/Code.gs','utf8'),ctx);
  // insertSheet 뒤 머리줄을 appendRow로 넣으므로 sheets[n]가 채워짐
  return {sheets, call:(p)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(p)}}).s)};
}
const D='A'.repeat(171)+'=';
t('얼굴 기능은 관리자만, 성도는 공개된 사람만 본다',()=>{
  const {call,sheets}=load();
  for (const act of ['faces','saveFaces','setPerson','assignFaces','deletePerson','clearFaces']) a.equal(call({action:act,token:'m@x'}).code,'forbidden',act);
  a.equal(call({action:'people',token:'nobody@x'}).ok,false);
  let r=call({action:'saveFaces',token:'adm@x',items:[{fileId:'f1',faces:[{box:[.1,.1,.2,.2],desc:D},{box:[.5,.5,.1,.1],desc:D}]},{fileId:'f2',faces:[]},{fileId:'zzz',faces:[{box:[.1,.1,.1,.1],desc:D}]},{fileId:'f3',faces:[{box:[2,0,0,0],desc:D},{box:[.1,.1,.1,.1],desc:'=bad'}]}]});
  a.equal(r.added,4);  // f1 얼굴 2 + f2 없음 + f3 잘못된 값만 → 없음
  a.equal(sheets.Faces.length,5);
  a.equal(call({action:'saveFaces',token:'adm@x',items:[{fileId:'f1',faces:[{box:[.1,.1,.2,.2],desc:D}]}]}).added,0,'이미 분석한 사진은 다시 저장 안 함');
  const f=call({action:'faces',token:'adm@x'});
  a.equal(f.faces.filter(x=>x.no>0).length,2); a.equal(f.faces[0].desc,D); a.equal(f.faces[0].box,'0.1,0.1,0.2,0.2');
  const pid=call({action:'setPerson',token:'adm@x',name:'홍길동'}).personId; a.ok(pid);
  a.equal(call({action:'assignFaces',token:'adm@x',personId:'nope',faceIds:['f1#1']}).ok,false);
  a.equal(call({action:'assignFaces',token:'adm@x',personId:pid,faceIds:['f1#1']}).changed,1);
  a.equal(call({action:'assignFaces',token:'adm@x',personId:'-',faceIds:['f1#2']}).changed,1);
  // 동의(공개) 전에는 성도에게 안 보임
  a.equal(call({action:'people',token:'m@x'}).people.length,0);
  a.equal(call({action:'media',token:'m@x',personId:pid}).media.length,0);
  const ap=call({action:'people',token:'adm@x'}).people; a.equal(ap.length,1); a.equal(ap[0].count,1); a.equal(ap[0].public,false);
  a.equal(call({action:'media',token:'adm@x',personId:pid}).media.length,1);
  call({action:'setPerson',token:'adm@x',personId:pid,name:'홍길동','public':true});
  const mp=call({action:'people',token:'m@x'}).people; a.equal(mp.length,1); a.equal(mp[0].name,'홍길동'); a.equal(mp[0].public,undefined); a.equal(mp[0].cover.fileId,'f1');
  a.deepEqual(call({action:'media',token:'m@x',personId:pid}).media.map(x=>x.fileId),['f1']);
  // 본인 요청: 바로 숨김
  a.equal(call({action:'faceOptOut',token:'m@x',personId:pid}).ok,true);
  a.equal(call({action:'people',token:'m@x'}).people.length,0);
  const ap2=call({action:'people',token:'adm@x'}).people[0]; a.equal(ap2.hidden,true); a.match(ap2.optOut,/m@x/);
  // 삭제하면 얼굴 연결도 풀림
  call({action:'deletePerson',token:'adm@x',personId:pid});
  a.equal(call({action:'people',token:'adm@x'}).people.length,0);
  a.ok(call({action:'faces',token:'adm@x'}).faces.every(x=>x.personId!==pid));
  call({action:'clearFaces',token:'adm@x'}); a.equal(sheets.Faces.length,1); a.equal(sheets.People.length,1);
});
