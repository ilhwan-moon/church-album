(function(){
'use strict';
var C = window.ALBUM_CONFIG, app = document.getElementById('app'), tabs = document.getElementById('tabs');
var tok = sessionStorage.getItem('tok'), me = null, homeData = null, view = {name:'albums'};
var LANGS = ['ko','en','es'];
var lang = (new URLSearchParams(location.search).get('lang')) || localStorage.getItem('lang') ||
  ((navigator.language||'ko').slice(0,2)==='es' ? 'es' : (navigator.language||'ko').slice(0,2)==='en' ? 'en' : 'ko');
if (LANGS.indexOf(lang) < 0) lang = 'ko';
var LOC = {ko:'ko-KR', en:'en-US', es:'es-US'};
var cols = Number(localStorage.getItem('cols')) || (innerWidth > 900 ? 6 : 4);

function t(k, vars){ var s = (T[lang] && T[lang][k]) || T.ko[k] || k; if (vars) Object.keys(vars).forEach(function(v){ s = s.replace('{'+v+'}', vars[v]); }); return s; }
function h(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function $(sel, root){ return (root||document).querySelector(sel); }
function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function toast(m){ var d = el('div','toast',h(m)); document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 2200); }

// ── 날짜 표시: 날짜만, 시간 없음 ──
function dayOf(id){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(id||'')); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; }
function fmtDay(id, withWeek){ var d = dayOf(id); if (!d) return String(id||'').slice(0,10);
  if (lang === 'ko') return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일'+(withWeek===false ? '' : ' ('+['주일','월','화','수','목','금','토'][d.getDay()]+')');
  return d.toLocaleDateString(LOC[lang], withWeek===false ? {year:'numeric',month:'long',day:'numeric'} : {year:'numeric',month:'long',day:'numeric',weekday:'short'}); }
function fmtMonth(id){ var d = dayOf(id); return d ? d.toLocaleDateString(LOC[lang], {year:'numeric', month:'long'}) : ''; }
function countText(a){ var p = a.count - (a.videos||0), vd = a.videos||0;
  if (lang === 'ko') return '사진 '+p+'장'+(vd ? ' · 영상 '+vd+'개' : '');
  return p + ' ' + t('photos') + (vd ? ' · ' + vd + ' ' + t('videos') : ''); }
function albumTitle(a){ return a.title || fmtDay(a.albumId); }

// ── 언어 ──
function applyLang(){
  document.documentElement.lang = lang;
  $('#bn').textContent = t('church'); $('#bs').textContent = t('app');
  document.title = t('church') + ' · ' + t('app');
  document.querySelectorAll('#langSeg button').forEach(function(b){ b.classList.toggle('on', b.dataset.lang === lang); });
}
document.querySelectorAll('#langSeg button').forEach(function(b){ b.onclick = function(){ lang = b.dataset.lang; localStorage.setItem('lang', lang); applyLang(); if (me) render(); else if (!tok) login(); }; });
applyLang();

// ── 서버 ──
// 예전 서버 코드(붙여넣기 전)에서도 사진이 보이도록 하는 호환 경로
var legacy = false;
function day10(v){ var s = String(v||''); if (/^\d{4}-\d{2}-\d{2}T/.test(s) && /Z$/.test(s)){ var d = new Date(s); if (!isNaN(d)) return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); } return s.slice(0,10); }
function api(action, extra){
  if (legacy && LEGACY[action]) return LEGACY[action](extra||{});
  return api0(action, extra).then(function(j){
    if (j && j.ok === false && /알 수 없는 요청/.test(j.error||'') && LEGACY[action]){ legacy = true; return LEGACY[action](extra||{}); }
    return j;
  });
}
var LEGACY = {
  home: function(){ return api0('albums').then(function(j){ if (!j.ok) return j;
    var by = {}; j.albums.forEach(function(a){ var id = day10(a.albumId), o = by[id];
      if (!o) by[id] = {albumId:id, title:a.title, event:a.event, count:a.count, videos:0, likes:a.likes, cover:a.cover, raw:[a.albumId]};
      else { o.count += a.count; o.likes += a.likes; o.raw.push(a.albumId); } });
    return {ok:true, albums:Object.keys(by).sort().reverse().map(function(k){ return by[k]; }), tags:[], featured:[]}; }); },
  media: function(q){ return api0('media', {tag:q.tag||''}).then(function(j){ if (!j.ok) return j;
    var list = j.media.map(function(m){ m.albumId = day10(m.albumId); return m; })
      .filter(function(m){ return (!q.albumId || m.albumId === q.albumId) && (!q.liked || m.liked); })
      .sort(function(a,b){ return a.albumId < b.albumId ? 1 : a.albumId > b.albumId ? -1 : 0; });
    return {ok:true, media:list}; }); },
  thumbs: function(q){ var items = {}; return Promise.all((q.fileIds||[]).map(function(id){ return api0('thumb', {fileId:id}).then(function(r){ if (r.ok) items[id] = {mime:r.mime, data:r.data}; }).catch(function(){}); })).then(function(){ return {ok:true, items:items}; }); },
  preview: function(q){ return api0('file', {fileId:q.fileId}); },
  dl: function(){ return Promise.resolve({ok:true}); }
};
function api0(action, extra){
  return fetch(C.API_URL, {method:'POST', headers:{'Content-Type':'text/plain'}, body:JSON.stringify(Object.assign({action:action, token:tok}, extra||{}))})
    .then(function(r){ return r.text(); })
    .then(function(txt){
      var j; try { j = JSON.parse(txt); } catch(e){ showErr(t('serverErr')+': '+txt.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,200)); throw e; }
      if (j.code === 'auth'){ sessionStorage.removeItem('tok'); tok = null; login(); showErr(t('authFail') + (j.reason ? ' ('+j.reason+')' : '') + '.'); throw new Error('auth'); }
      return j;
    })
    .catch(function(e){ if (e && e.message !== 'auth' && !(e instanceof SyntaxError)) showErr(t('netErr')+': '+e.message); throw e; });
}
function showErr(m){ var b = $('.box', app); if (!b){ toast(m); return; } var e = $('.err', b); if (!e){ e = el('p','err'); b.appendChild(e); } e.textContent = m; }

// ── 미리보기 이미지: 화면에 보이는 것만, 여러 장 한 번에 ──
var thumbCache = {}, want = [], inflight = 0, flushTimer = null, waiting = {};
var io = 'IntersectionObserver' in window ? new IntersectionObserver(function(es){
  es.forEach(function(e){ if (e.isIntersecting){ io.unobserve(e.target); queueThumb(e.target); } });
}, {rootMargin:'600px 0px'}) : null;
function thumbImg(id, cls){
  var im = el('img', cls||''); im.alt = ''; im.dataset.id = id; im.decoding = 'async';
  im.onload = function(){ im.classList.add('ok'); };
  if (thumbCache[id]) im.src = thumbCache[id];
  else if (io) io.observe(im); else queueThumb(im);
  return im;
}
function queueThumb(im){
  var id = im.dataset.id;
  if (thumbCache[id]){ im.src = thumbCache[id]; return; }
  (waiting[id] = waiting[id] || []).push(im);
  if (want.indexOf(id) < 0) want.push(id);
  if (!flushTimer) flushTimer = setTimeout(flushThumbs, 40);
}
function flushThumbs(){
  flushTimer = null;
  while (want.length && inflight < 3){
    var ids = want.splice(0, 12); inflight++;
    api('thumbs', {fileIds:ids}).then(function(ids){ return function(r){
      ids.forEach(function(id){ var it = r.items && r.items[id];
        if (it){ thumbCache[id] = 'data:'+it.mime+';base64,'+it.data; }
        (waiting[id]||[]).forEach(function(im){ if (thumbCache[id]) im.src = thumbCache[id]; else im.classList.add('ok'); });
        delete waiting[id]; });
    }; }(ids)).catch(function(){}).then(function(){ inflight--; if (want.length) flushThumbs(); });
  }
}

// ── 로그인 ──
function login(){
  tabs.hidden = true; $('#who').innerHTML = '';
  if (!C.API_URL || !C.CLIENT_ID){ app.innerHTML = '<div class="box">'+h(t('notReady'))+'</div>'; return; }
  app.innerHTML = '<div class="box"><p>'+h(t('loginLead'))+'<br>'+h(t('loginHow'))+'</p><div id="g"></div></div>';
  var iv = setInterval(function(){ if (window.google && google.accounts){ clearInterval(iv);
    google.accounts.id.initialize({client_id:C.CLIENT_ID, callback:function(r){ tok = r.credential; sessionStorage.setItem('tok', tok); start(); }});
    google.accounts.id.renderButton(document.getElementById('g'), {theme:'outline', size:'large', locale:lang, shape:'pill'}); } }, 200);
}
function start(){
  app.innerHTML = '<div class="box">'+h(t('loading'))+'</div>';
  api('me').then(function(j){
    me = j;
    $('#who').innerHTML = '<button class="btn g sm" id="out">'+h(t('logout'))+'</button>';
    $('#out').onclick = function(){ sessionStorage.removeItem('tok'); try{ google.accounts.id.disableAutoSelect(); }catch(e){} location.reload(); };
    if (j.level === 'none') return applyView(j);
    loadHome().then(function(){ route(location.hash); });
  }).catch(function(){});
}
function loadHome(){ return api('home').then(function(j){ if (!j.ok){ app.innerHTML = '<div class="box"><p class="err">'+h(t('serverErr'))+': '+h(j.error)+'</p></div>'; throw new Error('home'); } homeData = j; return j; }); }

function applyView(j){
  tabs.hidden = true;
  if (j.status === '신청중'){ app.innerHTML = '<div class="box"><b>'+h(t('pending'))+'</b><p>'+h(t('pendingS'))+'</p></div>'; return; }
  if (j.status === '차단'){ app.innerHTML = '<div class="box">'+h(t('blocked'))+'</div>'; return; }
  app.innerHTML = '<div class="box"><b>'+h(j.status==='거절' ? t('rejected') : t('apply'))+'</b>'+
    '<p class="sub">'+h(t('applyNote'))+h(j.email)+'</p>'+
    h(t('fName'))+'<input id="n" maxlength="30">'+h(t('fGroup'))+'<input id="gp" maxlength="30">'+h(t('fCheck'))+'<input id="c" maxlength="4" inputmode="numeric">'+h(t('fBio'))+'<input id="b" maxlength="100">'+
    '<label><input type="checkbox" id="a"> '+h(t('agree'))+'</label><p class="err" id="e"></p><button class="btn" id="s">'+h(t('send'))+'</button></div>';
  $('#s').onclick = function(){ api('apply', {name:v('n'), group:v('gp'), check:v('c'), bio:v('b'), agree:$('#a').checked}).then(function(r){ if (!r.ok) $('#e').textContent = r.error; else start(); }); };
}
function v(id){ return document.getElementById(id).value; }

// ── 화면 이동 (뒤로가기 지원) ──
function go(hash){ if (location.hash === hash) route(hash); else location.hash = hash; }
window.addEventListener('hashchange', function(){ if (me && me.level !== 'none') route(location.hash); });
function route(hash){
  closeViewer(true);
  var p = String(hash||'').replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (p[0] === 'album' && p[1]) view = {name:'album', albumId:p[1]};
  else if (p[0] === 'all') view = {name:'all'};
  else if (p[0] === 'tags') view = {name:'tags'};
  else if (p[0] === 'tag' && p[1]) view = {name:'tag', tag:p[1]};
  else if (p[0] === 'liked') view = {name:'liked'};
  else if (p[0] === 'admin' && me.level === 'admin') view = {name:'admin'};
  else view = {name:'albums'};
  render();
}
function render(){
  if (!me || me.level === 'none') return;
  drawTabs();
  window.scrollTo(0, 0);
  ({albums:homeView, album:albumView, all:allView, tags:tagsView, tag:tagView, liked:likedView, admin:adminView})[view.name]();
}
function drawTabs(){
  tabs.hidden = false;
  var items = [['albums','🖼',t('tAlbums')],['all','▦',t('tAll')],['tags','🏷',t('tCollections')],['liked','♡',t('tLiked')]];
  if (me.level === 'admin') items.push(['admin','⚙',t('tAdmin')]);
  var cur = view.name === 'album' ? 'albums' : view.name === 'tag' ? 'tags' : view.name;
  tabs.innerHTML = items.map(function(x){ return '<button data-v="'+x[0]+'" class="'+(x[0]===cur?'on':'')+'"><span class="i">'+x[1]+'</span>'+h(x[2])+(x[0]==='admin'&&me.pending?'<span class="badge">'+me.pending+'</span>':'')+'</button>'; }).join('');
  tabs.querySelectorAll('button').forEach(function(b){ b.onclick = function(){ go(b.dataset.v === 'albums' ? '#/' : '#/'+b.dataset.v); }; });
}

// ── 홈: 추천 + 월별 모임 앨범 ──
function homeView(){
  var d = homeData; app.innerHTML = '';
  if (d.featured && d.featured.length){
    app.appendChild(el('h2', '', h(t('featured'))));
    var car = el('div','car');
    d.featured.forEach(function(f, i){ var it = el('div','it'); it.appendChild(thumbImg(f.fileId)); it.appendChild(el('span','', '♥ '+f.likes+' · '+h(fmtDay(f.albumId,false))));
      it.onclick = function(){ openViewer(d.featured.map(function(x){ return {fileId:x.fileId, albumId:x.albumId, kind:'image', likes:x.likes, tags:[]}; }), i, true); };
      car.appendChild(it); });
    app.appendChild(car);
  }
  app.appendChild(el('h2', '', h(t('gatherings'))));
  if (!d.albums.length){ app.appendChild(el('p','pad sub', h(t('empty')))); }
  var lastMonth = '', grid = null;
  d.albums.forEach(function(a){
    var mo = a.albumId.slice(0,7);
    if (mo !== lastMonth){ lastMonth = mo; app.appendChild(el('h3','', h(fmtMonth(a.albumId)))); grid = el('div','albums'); app.appendChild(grid); }
    var c = el('div','acard'), cv = el('div','cv'); cv.appendChild(thumbImg(a.cover)); c.appendChild(cv);
    c.appendChild(el('b','', h(albumTitle(a))));
    c.appendChild(el('small','', h((a.title ? fmtDay(a.albumId)+' · ' : '') + countText(a)) + (a.likes ? ' · ♥ '+a.likes : '')));
    c.onclick = function(){ go('#/album/'+encodeURIComponent(a.albumId)); };
    grid.appendChild(c);
  });
  uploadFab();
}

// ── 사진 격자 (선택·확대 축소·크게 보기) ──
var selecting = false, selected = {};
function gridBlock(list, all, offset){
  var g = el('div','grid'); g.style.setProperty('--cols', cols);
  list.forEach(function(m, i){
    var b = el('button','tile'); b.type = 'button'; b.dataset.id = m.fileId;
    b.appendChild(thumbImg(m.fileId));
    if (m.kind === 'video') b.appendChild(el('span','vd','▶'));
    if (m.likes) b.appendChild(el('span','lk','♥ '+m.likes));
    b.appendChild(el('span','ck'));
    b.onclick = function(){ if (selecting){ toggleSel(b, m); } else openViewer(all, offset + i); };
    g.appendChild(b);
  });
  return g;
}
function toolbar(list, opts){
  var wrap = el('div'), r = el('div','row');
  if (opts.back) { var bk = el('button','icon','‹'); bk.title = t('back'); bk.onclick = function(){ history.length > 1 ? history.back() : go('#/'); }; r.appendChild(bk); }
  r.appendChild(el('div','', '<b style="font:700 21px/1.25 var(--serif)">'+h(opts.title)+'</b>'+(opts.sub ? '<br><span class="sub">'+h(opts.sub)+'</span>' : '')));
  wrap.appendChild(r);
  if (list.length){
    var r2 = el('div','row'); r2.style.paddingTop = '0';
    var ss = el('button','btn g sm','▶ '+h(t('slideshow'))); ss.onclick = function(){ openViewer(list, 0, false, true); };
    var se = el('button','btn g sm', '✓ '+h(t('select'))); se.onclick = function(){ startSelect(list); };
    var zo = el('button','icon','−'); zo.title = t('zoomOut'); zo.onclick = function(){ setCols(cols+1); };
    var zi = el('button','icon','+'); zi.title = t('zoomIn'); zi.onclick = function(){ setCols(cols-1); };
    r2.appendChild(ss); r2.appendChild(se); r2.appendChild(el('span','spacer')); r2.appendChild(zo); r2.appendChild(zi);
    wrap.appendChild(r2);
  }
  return wrap;
}
function setCols(n){ cols = Math.max(2, Math.min(9, n)); localStorage.setItem('cols', cols); document.querySelectorAll('.grid').forEach(function(g){ g.style.setProperty('--cols', cols); }); }
// 핀치로 격자 크기 바꾸기 (iPhone 사진 앱처럼)
(function(){ var d0 = 0;
  document.addEventListener('touchstart', function(e){ if (e.touches.length === 2 && e.target.closest('.grid') && !document.querySelector('.viewer')) d0 = dist(e); }, {passive:true});
  document.addEventListener('touchend', function(e){ if (d0 && e.touches.length < 2){ d0 = 0; } }, {passive:true});
  document.addEventListener('touchmove', function(e){ if (!d0 || e.touches.length !== 2) return; var d = dist(e);
    if (d / d0 > 1.35){ setCols(cols-1); d0 = d; } else if (d0 / d > 1.35){ setCols(cols+1); d0 = d; } }, {passive:true});
  function dist(e){ var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY); }
})();
function startSelect(list){
  selecting = true; selected = {}; app.classList.add('selecting');
  var bar = el('div','selbar'); bar.id = 'selbar';
  bar.innerHTML = '<button class="btn g" id="sc">'+h(t('cancel'))+'</button><span class="spacer" id="sn">'+h(t('selectedN',{n:0}))+'</span>'+
    (navigator.share ? '<button class="btn g" id="sh">'+h(t('share'))+'</button>' : '')+'<button class="btn" id="sd">'+h(t('download'))+'</button>';
  document.body.appendChild(bar); tabs.hidden = true;
  $('#sc').onclick = endSelect;
  $('#sd').onclick = function(){ var ids = Object.keys(selected); endSelect(); downloadMany(ids); };
  if ($('#sh')) $('#sh').onclick = function(){ var ids = Object.keys(selected); endSelect(); shareMany(ids); };
}
function toggleSel(b, m){ if (selected[m.fileId]) delete selected[m.fileId]; else selected[m.fileId] = m; b.classList.toggle('sel', !!selected[m.fileId]); $('#sn').textContent = t('selectedN', {n:Object.keys(selected).length}); }
function endSelect(){ selecting = false; app.classList.remove('selecting'); document.querySelectorAll('.tile.sel').forEach(function(x){ x.classList.remove('sel'); }); var b = $('#selbar'); if (b) b.remove(); tabs.hidden = false; }
function fetchFile(id){ return api('file', {fileId:id}).then(function(r){ if (!r.ok) throw new Error(r.error); api('dl', {fileId:id}).catch(function(){}); return r; }); }
function b64Blob(r){ var bin = atob(r.data), u = new Uint8Array(bin.length); for (var i=0;i<bin.length;i++) u[i] = bin.charCodeAt(i); return new Blob([u], {type:r.mime}); }
function saveBlob(blob, name){ var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'photo'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function downloadMany(ids){ var i = 0; (function next(){ if (i >= ids.length) return; toast(t('loading')+' '+(i+1)+'/'+ids.length); fetchFile(ids[i++]).then(function(r){ saveBlob(b64Blob(r), r.name); }).catch(function(){}).then(next); })(); }
function shareMany(ids){ toast(t('loading')); Promise.all(ids.slice(0,10).map(fetchFile)).then(function(rs){
  var files = rs.map(function(r){ return new File([b64Blob(r)], r.name || 'photo.jpg', {type:r.mime}); });
  if (navigator.canShare && navigator.canShare({files:files})) return navigator.share({files:files}); files.forEach(function(f){ saveBlob(f, f.name); }); }).catch(function(){}); }

// ── 앨범 하나 ──
function albumView(){
  var a = (homeData.albums.filter(function(x){ return x.albumId === view.albumId; })[0]) || {albumId:view.albumId, title:'', event:'', count:0};
  app.innerHTML = '<div class="box">'+h(t('loading'))+'</div>';
  api('media', {albumId:a.albumId}).then(function(j){
    if (view.name !== 'album') return;
    var list = j.media; app.innerHTML = '';
    app.appendChild(toolbar(list, {back:true, title:albumTitle(a), sub:(a.title ? fmtDay(a.albumId)+' · ' : '') + (a.event ? a.event+' · ' : '') + countText({count:list.length, videos:list.filter(function(m){return m.kind==='video';}).length})}));
    if (me.level === 'admin'){
      var ed = el('div','row'); ed.innerHTML = '<details><summary class="sub">✎ '+h(t('edit'))+'</summary><div class="row" style="padding:8px 0"><input id="at" placeholder="'+h(t('title'))+'" value="'+h(a.title)+'"><input id="ae" placeholder="'+h(t('event'))+'" value="'+h(a.event)+'"><button class="btn sm" id="as">'+h(t('save'))+'</button></div></details>';
      app.appendChild(ed);
      $('#as').onclick = function(){ api('setAlbum', {albumId:a.albumId, title:v('at'), event:v('ae')}).then(function(){ toast(t('saved')); loadHome().then(render); }); };
    }
    if (!list.length) app.appendChild(el('p','pad sub', h(t('empty'))));
    app.appendChild(gridBlock(list, list, 0));
    uploadFab();
  });
}
// ── 모든 사진: 날짜별 머리글 ──
function allView(){
  app.innerHTML = '<div class="box">'+h(t('loading'))+'</div>';
  api('media', {}).then(function(j){
    if (view.name !== 'all') return;
    var list = j.media; app.innerHTML = '';
    app.appendChild(toolbar(list, {title:t('tAll'), sub:list.length+' '+t('items')}));
    if (!list.length) app.appendChild(el('p','pad sub', h(t('empty'))));
    var meta = {}; homeData.albums.forEach(function(a){ meta[a.albumId] = a; });
    var i = 0;
    while (i < list.length){
      var id = list[i].albumId, j2 = i; while (j2 < list.length && list[j2].albumId === id) j2++;
      var hd = el('div','dayh', h(fmtDay(id)) + (meta[id] && meta[id].title ? '<small>'+h(meta[id].title)+'</small>' : ''));
      hd.style.cursor = 'pointer'; hd.onclick = function(id){ return function(){ go('#/album/'+encodeURIComponent(id)); }; }(id);
      app.appendChild(hd); app.appendChild(gridBlock(list.slice(i, j2), list, i)); i = j2;
    }
    uploadFab();
  });
}
// ── 모아보기 (태그별) ──
function tagsView(){
  app.innerHTML = ''; app.appendChild(el('h2','', h(t('tCollections'))));
  var tg = homeData.tags || [];
  if (!tg.length){ app.appendChild(el('p','pad sub', h(t('noTags')))); return; }
  var g = el('div','colls');
  tg.forEach(function(x){ var b = el('button','coll', '<b>#'+h(x.tag)+'</b><small>'+x.count+' '+h(t('items')||t('photos'))+'</small>'); b.onclick = function(){ go('#/tag/'+encodeURIComponent(x.tag)); }; g.appendChild(b); });
  app.appendChild(g);
}
function tagView(){ listView({tag:view.tag}, '#'+view.tag, true); }
function likedView(){ listView({liked:true}, t('tLiked'), false, t('noLiked')); }
function listView(q, title, back, emptyMsg){
  var name = view.name;
  app.innerHTML = '<div class="box">'+h(t('loading'))+'</div>';
  api('media', q).then(function(j){
    if (view.name !== name) return;
    var list = j.media; app.innerHTML = '';
    app.appendChild(toolbar(list, {back:back, title:title, sub:list.length ? list.length+' '+t('items') : ''}));
    if (!list.length) app.appendChild(el('p','pad sub', h(emptyMsg || t('empty'))));
    app.appendChild(gridBlock(list, list, 0));
  });
}

// ── 크게 보기: 넘겨보기·확대·슬라이드쇼 ──
var V = null;
function openViewer(list, idx, light, slideshow){
  closeViewer(true);
  var w = el('div','viewer'); document.body.appendChild(w); document.body.style.overflow = 'hidden';
  V = {list:list, i:idx, w:w, zoom:1, show:null, full:{}};
  w.innerHTML = '<div class="vt"><button class="icon" id="vx" aria-label="'+h(t('close'))+'">✕</button><div class="vinfo" id="vi"></div><span class="spacer"></span><span id="vc" class="sub" style="color:#fffb"></span></div>'+
    '<div class="stage"><div class="track" id="vtr"></div></div>'+
    '<div class="vb"><div class="film" id="vf"></div><div class="acts">'+
      '<button id="vl"><span class="i">♡</span><span></span></button>'+
      '<button id="vs"><span class="i">▶</span>'+h(t('slideshow'))+'</button>'+
      '<button id="vd"><span class="i">⤓</span>'+h(t('download'))+'</button>'+
      (navigator.share ? '<button id="vh"><span class="i">⇪</span>'+h(t('share'))+'</button>' : '')+
      (me.level==='admin' && !light ? '<button id="vt"><span class="i">#</span>'+h(t('tags'))+'</button>' : '')+
    '</div></div>';
  $('#vx',w).onclick = function(){ closeViewer(); };
  $('#vl',w).onclick = like;
  $('#vs',w).onclick = toggleShow;
  $('#vd',w).onclick = function(){ var m = cur(); fetchFile(m.fileId).then(function(r){ saveBlob(b64Blob(r), r.name || m.name); }); };
  if ($('#vh',w)) $('#vh',w).onclick = function(){ shareMany([cur().fileId]); };
  if ($('#vt',w)) $('#vt',w).onclick = editTags;
  var film = $('#vf',w);
  if (list.length > 1 && list.length <= 400) list.forEach(function(m, i){ var im = thumbImg(m.fileId); im.onclick = function(){ show(i); }; film.appendChild(im); });
  bindGestures(w);
  show(idx);
  if (slideshow) toggleShow();
}
function cur(){ return V.list[V.i]; }
function closeViewer(silent){ if (!V) return; stopShow(); V.w.remove(); V = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); }
function show(i){
  if (!V) return;
  V.i = (i + V.list.length) % V.list.length; V.zoom = 1;
  var tr = $('#vtr', V.w); tr.style.transition = 'none'; tr.style.transform = 'translateX(0)'; tr.innerHTML = '';
  tr.appendChild(slide(cur()));
  var m = cur();
  $('#vi', V.w).innerHTML = '<b>'+h(fmtDay(m.albumId))+'</b>'+(m.tags && m.tags.length ? '<br><small>#'+h(m.tags.join(' #'))+'</small>' : '');
  $('#vc', V.w).textContent = (V.i+1) + ' / ' + V.list.length;
  $('#vl .i', V.w).textContent = m.liked ? '♥' : '♡'; $('#vl span:last-child', V.w).textContent = (m.likes||0) ? String(m.likes) : t('like');
  V.w.querySelectorAll('.film img').forEach(function(x, k){ x.classList.toggle('on', k === V.i); if (k === V.i) x.scrollIntoView({inline:'center', block:'nearest'}); });
  [1,-1].forEach(function(d){ var n = V.list[(V.i+d+V.list.length)%V.list.length]; if (n && n.kind !== 'video') loadPreview(n.fileId); });
}
function slide(m){
  var s = el('div','slide');
  if (m.kind === 'video'){
    var poster = thumbImg(m.fileId); s.appendChild(poster);
    var pb = el('button','playbtn','▶'); pb.setAttribute('aria-label', t('play')); s.appendChild(pb);
    pb.onclick = function(){ pb.innerHTML = '<div class="spin" style="margin:auto;border-color:#0003;border-top-color:#000"></div>';
      fetchFile(m.fileId).then(function(r){ var vd = el('video'); vd.controls = true; vd.playsInline = true; vd.autoplay = true; vd.src = URL.createObjectURL(b64Blob(r)); s.innerHTML = ''; s.appendChild(vd); }).catch(function(){ pb.textContent = '!'; }); };
    return s;
  }
  var im = el('img'); im.alt = '';
  if (V.full[m.fileId]) im.src = V.full[m.fileId];
  else { if (thumbCache[m.fileId]) { im.src = thumbCache[m.fileId]; im.className = 'lo'; } else s.appendChild(el('div','spin'));
    loadPreview(m.fileId).then(function(src){ if (!src) return; im.src = src; im.className = ''; var sp = $('.spin', s); if (sp) sp.remove(); }); }
  s.appendChild(im);
  return s;
}
var previewP = {};
function loadPreview(id){
  if (V && V.full[id]) return Promise.resolve(V.full[id]);
  if (!previewP[id]) previewP[id] = api('preview', {fileId:id}).then(function(r){ var src = r.ok ? 'data:'+r.mime+';base64,'+r.data : null; if (src && V) V.full[id] = src; if (!src) delete previewP[id]; return src; }).catch(function(){ delete previewP[id]; return null; });
  return previewP[id];
}
function like(){ var m = cur(); api('like', {fileId:m.fileId}).then(function(r){ if (!r.ok) return; m.liked = r.liked; m.likes = (m.likes||0) + (r.liked ? 1 : -1); if (V && cur() === m) show(V.i); }); }
function editTags(){ var m = cur(); var s = prompt(t('tagsPh'), (m.tags||[]).join(' ')); if (s == null) return;
  api('setTags', {fileId:m.fileId, tags:s}).then(function(r){ if (r.ok){ m.tags = s.split(/[,\s#]+/).filter(Boolean); show(V.i); toast(t('saved')); loadHome(); } else toast(r.error); }); }
function toggleShow(){ if (!V) return; if (V.show) return stopShow(); V.w.classList.add('hide'); $('#vs .i', V.w).textContent = '❚❚';
  V.show = setInterval(function(){ var n = V.list[(V.i+1)%V.list.length]; loadPreview(n.fileId).then(function(){ if (V && V.show) show(V.i+1); }); }, 4000); }
function stopShow(){ if (V && V.show){ clearInterval(V.show); V.show = null; V.w.classList.remove('hide'); var b = $('#vs .i', V.w); if (b) b.textContent = '▶'; } }
function onKey(e){ if (!V) return; if (e.key === 'ArrowRight') show(V.i+1); else if (e.key === 'ArrowLeft') show(V.i-1); else if (e.key === 'Escape') closeViewer(); else if (e.key === ' '){ e.preventDefault(); toggleShow(); } }
function bindGestures(w){
  document.addEventListener('keydown', onKey);
  var touched = false, st = $('.stage', w), sx = 0, sy = 0, dx = 0, dy = 0, t0 = 0, moving = false, lastTap = 0, pan = {x:0,y:0}, pan0 = null;
  function img(){ return $('.slide img:not(.lo)', w) || $('.slide img', w); }
  function applyZoom(){ var im = img(); if (im) im.style.transform = 'translate('+pan.x+'px,'+pan.y+'px) scale('+V.zoom+')'; }
  st.addEventListener('touchstart', function(e){ touched = true; if (e.touches.length !== 1) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = dy = 0; t0 = Date.now(); moving = true; pan0 = {x:pan.x, y:pan.y}; stopShow(); }, {passive:true});
  st.addEventListener('touchmove', function(e){ if (!moving || e.touches.length !== 1) return; dx = e.touches[0].clientX - sx; dy = e.touches[0].clientY - sy;
    if (V.zoom > 1){ pan.x = pan0.x + dx; pan.y = pan0.y + dy; applyZoom(); return; }
    var tr = $('#vtr', w);
    if (Math.abs(dy) > Math.abs(dx) && dy > 0){ tr.style.transition = 'none'; tr.style.transform = 'translateY('+dy+'px)'; w.style.background = 'rgba(0,0,0,'+Math.max(.3, 1 - dy/400)+')'; }
    else { tr.style.transition = 'none'; tr.style.transform = 'translateX('+dx+'px)'; } }, {passive:true});
  st.addEventListener('touchend', function(){ if (!moving) return; moving = false; var tr = $('#vtr', w);
    var tap = Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - t0 < 300;
    if (tap){ var now = Date.now(); if (now - lastTap < 300){ V.zoom = V.zoom > 1 ? 1 : 2.5; pan = {x:0,y:0}; applyZoom(); lastTap = 0; } else { lastTap = now; setTimeout(function(){ if (lastTap === now) w.classList.toggle('hide'); }, 300); } return; }
    if (V.zoom > 1) return;
    w.style.background = '';
    if (dy > 120 && Math.abs(dy) > Math.abs(dx)) return closeViewer();
    if (Math.abs(dx) > 60){ var dir = dx < 0 ? 1 : -1; tr.style.transition = 'transform .18s ease-out'; tr.style.transform = 'translateX('+(dir < 0 ? '' : '-')+'100%)';
      setTimeout(function(){ show(V.i + dir); }, 170); }
    else { tr.style.transition = 'transform .18s'; tr.style.transform = 'translateX(0)'; } });
  st.addEventListener('dblclick', function(){ V.zoom = V.zoom > 1 ? 1 : 2.5; pan = {x:0,y:0}; applyZoom(); });
  st.addEventListener('click', function(e){ if (touched || V.zoom > 1) return; var r = st.getBoundingClientRect();
    if (e.clientX < r.left + r.width*0.25) show(V.i-1); else if (e.clientX > r.right - r.width*0.25) show(V.i+1); else if (e.detail === 1) w.classList.toggle('hide'); });
}

// ── 올리기 (관리자): 미리보기 + 진행 표시 ──
var uploadingNow = false;
window.addEventListener('beforeunload', function(e){ if (uploadingNow){ e.preventDefault(); e.returnValue = t('leaveWarn'); return t('leaveWarn'); } });
function uploadFab(){
  if (me.level !== 'admin') return;
  var b = el('button','btn fab','＋ '+h(t('up'))); b.title = t('upload'); b.onclick = uploadSheet; app.appendChild(b);
}
function uploadSheet(){
  var sh = el('div','sheet'), files = [];
  sh.innerHTML = '<div class="in"><div class="row" style="padding:0"><b style="font:700 20px var(--serif)">'+h(t('upload'))+'</b><span class="spacer"></span><button class="icon" id="ux">✕</button></div>'+
    '<input type="file" id="uf" multiple accept="image/*,video/*" hidden><button class="btn g" id="up" style="width:100%;margin:12px 0">📷 '+h(t('pick'))+'</button>'+
    '<input id="uev" placeholder="'+h(t('evPh'))+'"><input id="utg" placeholder="'+h(t('tagsPh'))+'">'+
    '<div class="pgrid" id="upg"></div><div id="ust"></div><p class="sub">'+h(t('tooBig'))+'</p>'+
    '<button class="btn" id="ugo" style="width:100%" disabled>'+h(t('upload'))+'</button></div>';
  document.body.appendChild(sh);
  $('#ux').onclick = function(){ if (!uploadingNow) sh.remove(); };
  $('#up').onclick = function(){ $('#uf').click(); };
  $('#uf').onchange = function(e){
    files = Array.prototype.slice.call(e.target.files); var g = $('#upg'); g.innerHTML = '';
    files.forEach(function(f){ var d = el('div'); var u = URL.createObjectURL(f);
      if (f.type.indexOf('video') === 0){ var vd = el('video'); vd.src = u; vd.muted = true; d.appendChild(vd); } else { var im = el('img'); im.src = u; d.appendChild(im); }
      d.appendChild(el('div','st wait','')); g.appendChild(d); });
    $('#ugo').disabled = !files.length; $('#ugo').textContent = t('upload') + (files.length ? ' ('+files.length+')' : '');
  };
  $('#ugo').onclick = function(){
    if (!files.length || uploadingNow) return;
    uploadingNow = true; $('#ugo').disabled = true; $('#up').disabled = true; $('#ux').style.visibility = 'hidden';
    var tiles = $('#upg').children, ok = 0, fail = [], i = 0, ev = v('uev'), tg = v('utg');
    $('#ust').innerHTML = '<b id="ucnt"></b><div class="prog"><i id="ubar"></i></div><p class="sub">'+h(t('dontClose'))+'</p>';
    function setSt(k, cls, html){ var s = tiles[k].querySelector('.st'); s.className = 'st '+cls; s.innerHTML = html; }
    (function next(){
      if (i >= files.length){
        uploadingNow = false;
        $('#ust').innerHTML = '<b>'+h(t('uploadedN',{ok:ok}))+'</b>'+(fail.length ? '<p class="err">'+h(t('failedN',{n:fail.length}))+'<br>'+fail.map(h).join('<br>')+'</p>' : '');
        $('#ugo').disabled = false; $('#ugo').textContent = t('done'); $('#ugo').onclick = function(){ sh.remove(); loadHome().then(render); };
        $('#ux').style.visibility = '';
        return;
      }
      var k = i++, f = files[k];
      $('#ucnt').textContent = t('uploading', {i:k+1, n:files.length}); $('#ubar').style.width = (k / files.length * 100) + '%';
      setSt(k, '', '<div class="spin"></div>');
      if (f.size > 25*1024*1024){ fail.push(f.name+': 25MB+'); setSt(k, 'no', '!'); return next(); }
      Promise.all([exifDate(f), b64(f)]).then(function(x){ return api('upload', {name:f.name, mime:f.type, data:x[1], takenAt:x[0], event:ev, tags:tg}); })
        .then(function(r){ if (r.ok){ ok++; setSt(k, 'ok', '✓'); } else { fail.push(f.name+': '+r.error); setSt(k, 'no', '!'); } })
        .catch(function(){ fail.push(f.name); setSt(k, 'no', '!'); })
        .then(function(){ $('#ubar').style.width = ((k+1) / files.length * 100) + '%'; next(); });
    })();
  };
}
function exifDate(file){ // JPEG 촬영일(DateTimeOriginal) → 로컬 시각 문자열, 없으면 파일 수정일
  return file.slice(0, 131072).arrayBuffer().then(function(buf){
    var s = new TextDecoder('latin1').decode(buf), m = /(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s);
    return m ? m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+m[6] : localIso(new Date(file.lastModified));
  }).catch(function(){ return localIso(new Date(file.lastModified)); });
}
function localIso(d){ function p(n){ return (n<10?'0':'')+n; } return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds()); }
function b64(file){ return new Promise(function(res, rej){ var r = new FileReader(); r.onload = function(){ res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(file); }); }

// ── 관리 ──
function adminView(){
  app.innerHTML = '<div class="box">'+h(t('loading'))+'</div>';
  api('members').then(function(j){
    if (view.name !== 'admin') return;
    app.innerHTML = ''; app.appendChild(el('h2','', h(t('members'))));
    var sy = el('div','row'), sb = el('button','btn g sm', '⟳ '+h(t('sync'))); sb.onclick = function(){ sb.disabled = true; api('sync').then(function(r){ toast(t('synced',{n:r.added||0})); loadHome(); sb.disabled = false; }); }; sy.appendChild(sb); app.appendChild(sy);
    var list = j.members.sort(function(a,b){ return (a.status==='신청중'?0:1) - (b.status==='신청중'?0:1); });
    me.pending = list.filter(function(x){ return x.status === '신청중'; }).length; drawTabs();
    if (!list.length) app.appendChild(el('p','pad sub', h(t('noApply'))));
    list.forEach(function(x){
      var d = el('div','box'); d.style.margin = '10px 16px';
      d.innerHTML = '<b>'+h(x.name)+'</b> · '+h(x.group)+'<br><small class="sub">'+h(x.email)+' · '+h(x.status)+(x.bio ? ' · '+h(x.bio) : '')+'</small><div class="mem" style="margin-top:10px">'+
        '<button class="btn sm" data-s="승인">'+h(t('approve'))+'</button><button class="btn g sm" data-s="거절">'+h(t('reject'))+'</button><button class="btn g sm" data-s="차단">'+h(t('block'))+'</button><button class="btn g sm" data-d="1">'+h(t('del'))+'</button></div>';
      d.querySelectorAll('[data-s]').forEach(function(b){ b.onclick = function(){ api('setMember', {email:x.email, status:b.dataset.s}).then(adminView); }; });
      d.querySelector('[data-d]').onclick = function(){ if (confirm(t('delQ'))) api('deleteMember', {email:x.email}).then(adminView); };
      app.appendChild(d);
    });
  });
}

if (tok) start(); else login();
})();
