(function(){
'use strict';
var C=window.ALBUM_CONFIG,app=document.getElementById('app'),tok=sessionStorage.getItem('tok'),me=null,state={album:null,tag:''};
function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function api(action,extra){
  return fetch(C.API_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({action:action,token:tok},extra||{}))})
   .then(function(r){return r.text();}).then(function(t){var j;try{j=JSON.parse(t);}catch(e){showErr('서버 오류: '+t.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,200));throw e;}
     if(j.code==='auth'){sessionStorage.removeItem('tok');tok=null;login();showErr('로그인 확인에 실패했습니다'+(j.reason?' ('+j.reason+')':'')+'.');throw new Error('auth');}return j;})
   .catch(function(e){if(e&&e.message!=='auth'&&!(e instanceof SyntaxError))showErr('연결 오류: '+e.message);throw e;});
}
function showErr(m){var b=app.querySelector('.box');if(!b)return;var e=b.querySelector('.err');if(!e){e=document.createElement('p');e.className='err';b.appendChild(e);}e.textContent=m;}
function login(){
  if(!C.API_URL||!C.CLIENT_ID){app.innerHTML='<div class="box">아직 설정되지 않았습니다. 관리자에게 문의하세요.</div>';return;}
  app.innerHTML='<div class="box"><p>성도교제 앨범은 승인된 성도만 볼 수 있습니다.<br>구글 계정으로 로그인하세요.</p><div id="g"></div></div>';
  var t=setInterval(function(){if(window.google&&google.accounts){clearInterval(t);
    google.accounts.id.initialize({client_id:C.CLIENT_ID,callback:function(r){tok=r.credential;sessionStorage.setItem('tok',tok);start();}});
    google.accounts.id.renderButton(document.getElementById('g'),{theme:'outline',size:'large',locale:'ko'});}},200);
}
function start(){
  api('me').then(function(j){me=j;document.getElementById('who').innerHTML='<button class="btn g" id="out">로그아웃</button>';
    document.getElementById('out').onclick=function(){sessionStorage.removeItem('tok');location.reload();};
    if(j.level==='none')return applyView(j);
    home();}).catch(function(){});
}
function applyView(j){
  if(j.status==='신청중')return app.innerHTML='<div class="box"><b>승인 대기 중</b><p>관리자가 확인하면 사진을 볼 수 있습니다.</p></div>';
  if(j.status==='차단')return app.innerHTML='<div class="box">이용할 수 없는 계정입니다.</div>';
  app.innerHTML='<div class="box"><b>'+(j.status==='거절'?'승인이 거절되었습니다. 다시 신청할 수 있습니다.':'승인 신청')+'</b>'+
  '<p style="color:var(--m);font-size:15px">입력한 정보는 관리자가 본인 확인에만 사용하며 외부에 공개되지 않습니다. 탈퇴를 원하면 관리자에게 삭제를 요청하세요. 로그인 이메일: '+h(j.email)+'</p>'+
  '이름<input id="n" maxlength="30">소속(구역/부서)<input id="g" maxlength="30">휴대폰 뒤 4자리 또는 출생연도 4자리<input id="c" maxlength="4" inputmode="numeric">한 줄 소개(선택)<input id="b" maxlength="100">'+
  '<label><input type="checkbox" id="a" style="width:auto"> 사진은 교회 성도에게만 보이며, 내려받은 사진을 외부에 올리지 않겠습니다.</label>'+
  '<p class="err" id="e"></p><button class="btn" id="s">신청하기</button></div>';
  document.getElementById('s').onclick=function(){api('apply',{name:v('n'),group:v('g'),check:v('c'),bio:v('b'),agree:document.getElementById('a').checked}).then(function(r){if(!r.ok)document.getElementById('e').textContent=r.error;else start();});};
}
function v(i){return document.getElementById(i).value;}
function img(fileId,cls){var im=document.createElement('img');im.className=cls||'';im.alt='';
  api('thumb',{fileId:fileId}).then(function(r){if(r.ok)im.src='data:'+r.mime+';base64,'+r.data;});return im;}
function home(){
  state.album=null;
  api('albums').then(function(j){
    var yrs=[];j.albums.forEach(function(a){var y=a.albumId.slice(0,4);if(yrs.indexOf(y)<0)yrs.push(y);});
    var list=j.albums.filter(function(a){return !state.year||a.albumId.indexOf(state.year)===0;});
    app.innerHTML='<div class="bar">'+['전체'].concat(yrs).map(function(y){return '<button class="chip'+((y==='전체'&&!state.year)||y===state.year?' on':'')+'" data-y="'+h(y)+'">'+h(y)+'</button>';}).join('')+
      (me.level==='admin'?'<button class="chip" id="adm">관리자</button>':'')+'</div><div class="grid albums" id="gr"></div>'+
      (me.level==='admin'?'<button class="btn up" id="up">＋ 사진 올리기</button><input type="file" id="f" multiple accept="image/*,video/*" hidden>':'');
    app.querySelectorAll('[data-y]').forEach(function(b){b.onclick=function(){state.year=b.dataset.y==='전체'?'':b.dataset.y;home();};});
    var gr=document.getElementById('gr');
    list.forEach(function(a){var c=document.createElement('div');c.className='card';c.appendChild(img(a.cover));
      c.insertAdjacentHTML('beforeend','<div class="b"><b>'+h(a.title||a.albumId)+'</b><br><small>'+h(a.albumId)+' · '+a.count+'장 · ❤ '+a.likes+'</small></div>');
      c.onclick=function(){album(a);};gr.appendChild(c);});
    if(!list.length)gr.innerHTML='<p style="padding:20px">아직 사진이 없습니다.</p>';
    if(me.level==='admin'){document.getElementById('up').onclick=function(){document.getElementById('f').click();};document.getElementById('f').onchange=function(e){upload(e.target.files);};
      document.getElementById('adm').onclick=admin;}
  });
}
function album(a){
  state.album=a;
  api('media',{albumId:a.albumId}).then(function(j){
    var tags={};j.media.forEach(function(m){m.tags.forEach(function(t){tags[t]=1;});});
    app.innerHTML='<div class="row"><button class="btn g" id="bk">← 목록</button><b>'+h(a.title||a.albumId)+'</b></div>'+
     (me.level==='admin'?'<div class="row"><input id="t" placeholder="제목" value="'+h(a.title)+'"><input id="ev" placeholder="행사" value="'+h(a.event)+'"><button class="btn" id="sv">저장</button></div>':'')+
     '<div class="bar">'+Object.keys(tags).map(function(t){return '<button class="chip" data-t="'+h(t)+'">#'+h(t)+'</button>';}).join('')+'</div><div class="grid" id="gr"></div>';
    document.getElementById('bk').onclick=home;
    if(me.level==='admin')document.getElementById('sv').onclick=function(){api('setAlbum',{albumId:a.albumId,title:v('t'),event:v('ev')}).then(function(){a.title=v('t');alert('저장됨');});};
    var gr=document.getElementById('gr');
    function draw(tag){gr.innerHTML='';j.media.filter(function(m){return !tag||m.tags.indexOf(tag)>=0;}).forEach(function(m){var c=document.createElement('div');c.className='card';
      c.appendChild(img(m.fileId));c.insertAdjacentHTML('beforeend','<div class="b"><small>'+(m.kind==='video'?'🎬 ':'')+'❤ '+m.likes+(m.tags.length?' · #'+h(m.tags.join(' #')):'')+'</small></div>');
      c.onclick=function(){view(m);};gr.appendChild(c);});}
    draw('');app.querySelectorAll('[data-t]').forEach(function(b){b.onclick=function(){draw(b.dataset.t);};});
  });
}
function view(m){
  var o=document.createElement('div');o.className='m';o.innerHTML='<div id="box">불러오는 중…</div><div class="row"><button class="btn" id="lk">'+(m.liked?'❤ 취소':'♡ 좋아요')+' ('+m.likes+')</button><button class="btn g" id="dl">다운로드</button>'+
   (me.level==='admin'?'<input id="tg" placeholder="태그(공백 구분)" value="'+h(m.tags.join(' '))+'"><button class="btn g" id="st">태그 저장</button>':'')+'<button class="btn g" id="cl">닫기</button></div>';
  document.body.appendChild(o);
  function get(){return api('file',{fileId:m.fileId});}
  get().then(function(r){var b=o.querySelector('#box');if(!r.ok){b.textContent=r.error;return;}var u='data:'+r.mime+';base64,'+r.data;
    b.innerHTML=r.mime.indexOf('video')===0?'<video controls src="'+u+'"></video>':'<img src="'+u+'">';m._u=u;m._mime=r.mime;});
  o.querySelector('#cl').onclick=function(){o.remove();};
  o.querySelector('#lk').onclick=function(){api('like',{fileId:m.fileId}).then(function(r){if(r.ok){m.liked=r.liked;m.likes+=r.liked?1:-1;this.textContent=(m.liked?'❤ 취소':'♡ 좋아요')+' ('+m.likes+')';}}.bind(this));};
  o.querySelector('#dl').onclick=function(){if(!m._u)return;var a=document.createElement('a');a.href=m._u;a.download=m.name||'photo';a.click();};
  if(me.level==='admin')o.querySelector('#st').onclick=function(){api('setTags',{fileId:m.fileId,tags:v('tg')}).then(function(r){alert(r.ok?'저장됨':r.error);});};
}
function admin(){
  api('members').then(function(j){
    app.innerHTML='<div class="row"><button class="btn g" id="bk">← 목록</button><b>가입 신청·성도 관리</b></div><div id="l"></div>';
    document.getElementById('bk').onclick=home;
    var l=document.getElementById('l');
    j.members.sort(function(a,b){return (a.status==='신청중'?0:1)-(b.status==='신청중'?0:1);}).forEach(function(x){
      var d=document.createElement('div');d.className='box';d.innerHTML='<b>'+h(x.name)+'</b> · '+h(x.group)+'<br><small>'+h(x.email)+' · '+h(x.status)+'</small><br>'+
       '<button class="btn" data-s="승인">승인</button> <button class="btn g" data-s="거절">거절</button> <button class="btn g" data-s="차단">차단</button> <button class="btn g" data-d="1">삭제</button>';
      d.querySelectorAll('[data-s]').forEach(function(b){b.onclick=function(){api('setMember',{email:x.email,status:b.dataset.s}).then(admin);};});
      d.querySelector('[data-d]').onclick=function(){if(confirm('이 신청 정보를 삭제할까요?'))api('deleteMember',{email:x.email}).then(admin);};
      l.appendChild(d);});
    if(!j.members.length)l.innerHTML='<p style="padding:20px">신청이 없습니다.</p>';
  });
}
function exifDate(file){ // JPEG EXIF DateTimeOriginal → ISO, 실패 시 lastModified
  return file.slice(0,131072).arrayBuffer().then(function(buf){
    var d=new DataView(buf),s=new TextDecoder('latin1').decode(buf),i=s.indexOf('DateTimeOriginal');
    var m=/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s.slice(0));
    return m?m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+m[6]:new Date(file.lastModified).toISOString();
  }).catch(function(){return new Date(file.lastModified).toISOString();});
}
function b64(file){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]);};r.onerror=rej;r.readAsDataURL(file);});}
function upload(files){
  var arr=Array.prototype.slice.call(files),ok=0,msg=[];
  (function next(){var f=arr.shift();if(!f){alert(ok+'개 올림'+(msg.length?'\n'+msg.join('\n'):''));return home();}
    Promise.all([exifDate(f),b64(f)]).then(function(x){return api('upload',{name:f.name,mime:f.type,data:x[1],takenAt:x[0]});})
     .then(function(r){if(r.ok)ok++;else msg.push(f.name+': '+r.error);next();}).catch(function(){msg.push(f.name+': 실패');next();});})();
}
if(tok)start();else login();
})();
