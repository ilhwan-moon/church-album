const t=require('node:test'),a=require('node:assert/strict');
const L=require('../backend/Logic.gs');
t('apply 검증',()=>{
 a.equal(L.validateApply({name:'',group:'a',check:'1234',agree:true}).ok,false);
 a.equal(L.validateApply({name:'홍',group:'a',check:'12',agree:true}).ok,false);
 a.equal(L.validateApply({name:'홍',group:'a',check:'1234',agree:false}).ok,false);
 const r=L.validateApply({name:'<b>홍</b>',group:'a',check:'1234',agree:true});
 a.equal(r.ok,true);a.equal(r.value.name,'b홍/b');
});
t('업로드 검증',()=>{
 a.equal(L.validateUpload({name:'a.exe',mime:'application/x-msdownload',data:'AAAA'}).ok,false);
 a.equal(L.validateUpload({name:'a/b.jpg',mime:'image/jpeg',data:'AAAA'}).name,'a_b.jpg');
 a.equal(L.validateUpload({name:'a.jpg',mime:'image/jpeg',data:'A'.repeat(40e6)}).ok,false);
 a.equal(L.validateUpload(null).ok,false);
});
t('앨범ID',()=>{
 a.equal(L.albumIdFor('2027-01-15T10:00:00'),'2027-01-15');
 a.equal(L.albumIdFor('bad','2026-03-02T00:00:00'),'2026-03-02');
});
t('태그',()=>{a.deepEqual(L.parseTags('#어린이, 대집회 어린이'),['어린이','대집회']);});
t('접근',()=>{
 a.equal(L.accessLevel({status:'신청중'},false),'none');
 a.equal(L.accessLevel({status:'차단'},false),'none');
 a.equal(L.accessLevel(null,false),'none');
 a.equal(L.accessLevel({status:'승인'},false),'member');
 a.equal(L.accessLevel(null,true),'admin');
});
t('좋아요 토글',()=>{
 const l=[];a.equal(L.toggleLike(l,'f','e'),true);a.equal(L.toggleLike(l,'f','e'),false);a.equal(l.length,0);
});
