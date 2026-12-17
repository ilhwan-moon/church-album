(function(){
'use strict';
var C = window.ALBUM_CONFIG, app = document.getElementById('app'), nav = document.getElementById('nav');
var tok = sessionStorage.getItem('tok'), me = null, homeData = null, view = {name:'albums'};
var LOC = {ko:'ko-KR', en:'en-US', es:'es-US'}, LANGS = ['ko','en','es'], LANG_NAME = {ko:'한국어', en:'English', es:'Español'};

/* ── 설정: 교회소식과 같은 키를 공유 (같은 주소) ── */
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){ return null; } }
var lang = new URLSearchParams(location.search).get('lang') || store('bb_lang') || ((navigator.language||'').slice(0,2) === 'es' ? 'es' : (navigator.language||'').slice(0,2) === 'en' ? 'en' : 'ko');
if (LANGS.indexOf(lang) < 0) lang = 'ko';
var cols = Number(store('alb_cols')) || (innerWidth >= 900 ? 6 : 4);

/* ── 아이콘 (교회소식과 같은 선 아이콘, 24px 격자) ── */
var I = {
  albums: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="15" height="14" rx="2.5"/><path d="M6.5 3h12A2.5 2.5 0 0 1 21 5.5v11"/><circle cx="8.5" cy="11" r="1.6"/><path d="M3.5 18l4.5-4.5 3 3 2.5-2.5L18 19"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.3C1 8 3.3 4.5 6.9 4.5c2 0 3.6 1.1 5.1 3 1.5-1.9 3.1-3 5.1-3 3.6 0 5.9 3.5 4.4 7.2C19.5 16.4 12 21 12 21z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18.5 14.8c1.7.7 2.8 2.4 3 5.2"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7a1.5 1.5 0 0 1 1 .4l7.4 7.4a1.5 1.5 0 0 1 0 2.1l-7.7 7.7a1.5 1.5 0 0 1-2.1 0L3.4 13.2a1.5 1.5 0 0 1-.4-1z"/><circle cx="8" cy="8" r="1.5"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10H5.5v10.5h13V10H17"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  slideshow: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M10 8.5v4.5l4-2.25z" fill="currentColor"/><path d="M8 21h8M12 17v4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  checkCircle: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.5-4.5L3 9M4 13a8 8 0 0 0 14.5 4.5L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>',
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 8l-4 4 4 4M6 12h10"/></svg>'
};
var FLAGS = {
  ko: '<svg class="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><g transform="translate(15 10) rotate(33.7)"><path d="M-5 0a5 5 0 0 1 10 0z" fill="#cd2e3a"/><path d="M-5 0a5 5 0 0 0 10 0z" fill="#0047a0"/><circle cx="-2.5" r="2.5" fill="#cd2e3a"/><circle cx="2.5" r="2.5" fill="#0047a0"/></g><g fill="#111"><rect x="3.5" y="2.6" width="5" height=".9" transform="rotate(-56 6 4)"/><rect x="3.5" y="4" width="5" height=".9" transform="rotate(-56 6 4)"/><rect x="21.5" y="15" width="5" height=".9" transform="rotate(-56 24 16)"/><rect x="21.5" y="16.4" width="5" height=".9" transform="rotate(-56 24 16)"/><rect x="21.5" y="2.6" width="5" height=".9" transform="rotate(56 24 4)"/><rect x="21.5" y="4" width="5" height=".9" transform="rotate(56 24 4)"/><rect x="3.5" y="15" width="5" height=".9" transform="rotate(56 6 16)"/><rect x="3.5" y="16.4" width="5" height=".9" transform="rotate(56 6 16)"/></g></svg>',
  en: '<svg class="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><g fill="#b22234"><rect width="30" height="1.54"/><rect y="3.08" width="30" height="1.54"/><rect y="6.15" width="30" height="1.54"/><rect y="9.23" width="30" height="1.54"/><rect y="12.31" width="30" height="1.54"/><rect y="15.38" width="30" height="1.54"/><rect y="18.46" width="30" height="1.54"/></g><rect width="13" height="10.77" fill="#3c3b6e"/></svg>',
  es: '<svg class="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="10" height="20" fill="#006847"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce1126"/><circle cx="15" cy="10" r="2.7" fill="#8c5a2b"/></svg>'
};
function ico(n){ return '<span class="ico" aria-hidden="true">'+(I[n]||'')+'</span>'; }

/* ── 작은 도구 ── */
function t(k, vars){ var s = (T[lang] && T[lang][k] != null) ? T[lang][k] : (T.ko[k] != null ? T.ko[k] : k); if (vars) Object.keys(vars).forEach(function(v){ s = s.replace('{'+v+'}', vars[v]); }); return s; }
function h(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function $(sel, root){ return (root||document).querySelector(sel); }
function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function btn(cls, html, fn, label){ var b = el('button', cls, html); b.type = 'button'; if (label) { b.title = label; b.setAttribute('aria-label', label); } if (fn) b.onclick = fn; return b; }
function toast(m){ var old = $('.toast'); if (old) old.remove(); var d = el('div','toast',h(m)); document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 2400); }
function v(id){ var e = document.getElementById(id); return e ? e.value : ''; }

/* ── 날짜: 날짜만, 시간 없음 ── */
function dayOf(id){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(id||'')); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; }
function fmtDay(id, withWeek){ var d = dayOf(id); if (!d) return String(id||'').slice(0,10);
  if (lang === 'ko') return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일'+(withWeek===false ? '' : ' ('+['주일','월','화','수','목','금','토'][d.getDay()]+')');
  return d.toLocaleDateString(LOC[lang], withWeek===false ? {year:'numeric',month:'short',day:'numeric'} : {year:'numeric',month:'long',day:'numeric',weekday:'short'}); }
function fmtShort(id){ var d = dayOf(id); if (!d) return ''; return lang === 'ko' ? (d.getMonth()+1)+'월 '+d.getDate()+'일' : d.toLocaleDateString(LOC[lang], {month:'short', day:'numeric'}); }
function fmtMonth(id){ var d = dayOf(id); return d ? (lang === 'ko' ? d.getFullYear()+'년 '+(d.getMonth()+1)+'월' : d.toLocaleDateString(LOC[lang], {year:'numeric', month:'long'})) : ''; }
function countText(a){ var p = a.count - (a.videos||0), vd = a.videos||0;
  if (lang === 'ko') return '사진 '+p+'장'+(vd ? ' · 영상 '+vd+'개' : '');
  return p + ' ' + t('photos') + (vd ? ' · ' + vd + ' ' + t('videos') : ''); }
function albumTitle(a){ return a.title || fmtDay(a.albumId); }

/* ── 상단바·설정 창 (교회소식과 같은 모양) ── */
function applyPrefs(){
  document.documentElement.lang = lang;
  $('#bn').textContent = t('church'); $('#bs').textContent = t('app');
  document.title = t('church') + ' · ' + t('app');
  $('#setFlag').innerHTML = FLAGS[lang]; $('#setG').textContent = lang === 'ko' ? '가' : 'A';
  $('#setBtn').setAttribute('aria-label', t('settings'));
  var dark = document.documentElement.getAttribute('data-theme') === 'dark' || (document.documentElement.getAttribute('data-theme') === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  var mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.setAttribute('content', dark ? '#17130F' : '#F9F5EF');
}
function sheet(inner, onClose){
  var s = el('div','sheet'), box = el('div','sheet-box', '<div class="sheet-grip"></div>' + inner);
  s.appendChild(box); document.body.appendChild(s);
  s.addEventListener('click', function(e){ if (e.target === s && !s.dataset.lock){ s.remove(); if (onClose) onClose(); } });
  return s;
}
$('#setBtn').onclick = function(){
  var theme = store('bb_theme') || 'light', size = store('bb_size') || '1';
  var s = sheet('<h2 class="sheet-title">'+h(t('settings'))+'</h2>'+
    '<h3 class="sheet-h">'+h(t('language'))+'</h3><div class="opts" id="oL">'+LANGS.map(function(l){ return '<button type="button" data-v="'+l+'" lang="'+l+'" aria-pressed="'+(l===lang)+'">'+FLAGS[l]+'<span>'+LANG_NAME[l]+'</span></button>'; }).join('')+'</div>'+
    '<h3 class="sheet-h">'+h(t('textSize'))+'</h3><div class="opts" id="oS">'+['1','2','3'].map(function(z,i){ return '<button type="button" data-v="'+z+'" aria-pressed="'+(z===size)+'"><span class="sz" style="font-size:'+[17,22,28][i]+'px">'+(lang==='ko'?'가':'A')+'</span><span>'+h(t('size'+z))+'</span></button>'; }).join('')+'</div>'+
    '<h3 class="sheet-h">'+h(t('screen'))+'</h3><div class="opts" id="oT">'+[['auto','themeAuto'],['light','themeLight'],['dark','themeDark']].map(function(x){ return '<button type="button" data-v="'+x[0]+'" aria-pressed="'+(x[0]===theme)+'">'+I[x[0]==='auto'?'auto':x[0]==='light'?'sun':'moon']+'<span>'+h(t(x[1]))+'</span></button>'; }).join('')+'</div>'+
    '<button type="button" class="btn-block" id="oOk">'+h(t('ok'))+'</button>');
  function bind(id, fn){ $('#'+id, s).querySelectorAll('button').forEach(function(b){ b.onclick = function(){ $('#'+id, s).querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed', x === b); }); fn(b.dataset.v); }; }); }
  bind('oL', function(x){ lang = x; store('bb_lang', x); applyPrefs(); });
  bind('oS', function(x){ store('bb_size', x); if (x === '1') document.documentElement.removeAttribute('data-size'); else document.documentElement.setAttribute('data-size', x); });
  bind('oT', function(x){ store('bb_theme', x); document.documentElement.setAttribute('data-theme', x); applyPrefs(); });
  $('#oOk', s).onclick = function(){ s.remove(); rerender(); };
};
function rerender(){ if (me && me.level !== 'none') render(); else if (me) applyView(me); else login(); }
function setAccount(){
  var b = $('#acctBtn'); b.hidden = false; b.innerHTML = ico('user'); b.setAttribute('aria-label', t('account'));
  b.onclick = function(){
    var s = sheet('<h2 class="sheet-title">'+h(t('account'))+'</h2><p class="acct">'+h(me.email)+'</p>'+
      '<button type="button" class="btn-block ghost" id="lo">'+h(t('logout'))+'</button>');
    $('#lo', s).onclick = function(){ sessionStorage.removeItem('tok'); try{ google.accounts.id.disableAutoSelect(); }catch(e){} location.hash = ''; location.reload(); };
  };
}
applyPrefs();

/* ── 서버 ── */
var legacy = false;  // 예전 서버 코드(붙여넣기 전)와도 동작
function day10(v){ var s = String(v||''); if (/^\d{4}-\d{2}-\d{2}T.*Z$/.test(s)){ var d = new Date(s); if (!isNaN(d)) return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); } return s.slice(0,10); }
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
      if (!o) by[id] = {albumId:id, title:a.title, event:a.event, count:a.count, videos:0, likes:a.likes, cover:a.cover}; else { o.count += a.count; o.likes += a.likes; } });
    return {ok:true, albums:Object.keys(by).sort().reverse().map(function(k){ return by[k]; }), tags:[], featured:[]}; }); },
  media: function(q){ return api0('media', {tag:q.tag||''}).then(function(j){ if (!j.ok) return j;
    return {ok:true, media:j.media.map(function(m){ m.albumId = day10(m.albumId); return m; })
      .filter(function(m){ return (!q.albumId || m.albumId === q.albumId) && (!q.liked || m.liked); })
      .sort(function(a,b){ return a.albumId < b.albumId ? 1 : a.albumId > b.albumId ? -1 : 0; })}; }); },
  thumbs: function(q){ var items = {}; return Promise.all((q.fileIds||[]).map(function(id){ return api0('thumb', {fileId:id}).then(function(r){ if (r.ok) items[id] = {mime:r.mime, data:r.data}; }).catch(function(){}); })).then(function(){ return {ok:true, items:items}; }); },
  preview: function(q){ return api0('file', {fileId:q.fileId}); },
  dl: function(){ return Promise.resolve({ok:true}); }
};
function api0(action, extra){
  return fetch(C.API_URL, {method:'POST', headers:{'Content-Type':'text/plain'}, body:JSON.stringify(Object.assign({action:action, token:tok}, extra||{}))})
    .then(function(r){ return r.text(); })
    .then(function(txt){
      var j; try { j = JSON.parse(txt); } catch(e){ showErr(t('serverErr')); throw e; }
      if (j.code === 'auth'){ sessionStorage.removeItem('tok'); tok = null; me = null; login(); showErr(t('authFail') + (j.reason ? ' ('+j.reason+')' : '') + '.'); throw new Error('auth'); }
      return j;
    })
    .catch(function(e){ if (e && e.message !== 'auth' && !(e instanceof SyntaxError)) showErr(t('netErr')); throw e; });
}
function showErr(m){ var b = $('.center-card', app); if (!b){ toast(m); return; } var e = $('.err', b); if (!e){ e = el('p','err'); b.appendChild(e); } e.textContent = m; }

/* ── 빠르게: 목록은 저장해 두고 바로 보여 준 뒤 새로 받아 바꾸기 ── */
function ckey(k){ return 'alb_' + (me && me.email || '') + '_' + k; }
function cached(k, fresh, draw){
  var old = null; try { old = JSON.parse(store(ckey(k)) || 'null'); } catch(e){}
  if (old) draw(old, true);
  return fresh().then(function(j){
    if (!j || !j.ok) return;
    var js = JSON.stringify(j);
    if (!old || JSON.stringify(old) !== js){ try { store(ckey(k), js); } catch(e){ try{ localStorage.clear(); }catch(x){} } draw(j, false); }
  });
}

/* ── 미리보기 이미지: 보이는 것만, 한 번에 여러 장, 기기에 오래 저장 ── */
var mem = {}, want = [], inflight = 0, timer = null, waiting = {}, CACHE = 'church-album-v1', cacheP = ('caches' in window) ? caches.open(CACHE).catch(function(){ return null; }) : Promise.resolve(null);
var io = 'IntersectionObserver' in window ? new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ io.unobserve(e.target); need(e.target); } }); }, {rootMargin:'800px 400px'}) : null;
function b64toBlob(mime, data){ var bin = atob(data), u = new Uint8Array(bin.length); for (var i=0;i<bin.length;i++) u[i] = bin.charCodeAt(i); return new Blob([u], {type:mime}); }
function cacheGet(key){ return cacheP.then(function(c){ return c ? c.match('/_img/'+key) : null; }).then(function(r){ return r ? r.blob() : null; }).catch(function(){ return null; }); }
function cachePut(key, blob){ cacheP.then(function(c){ if (c) c.put('/_img/'+key, new Response(blob, {headers:{'Content-Type':blob.type}})); }).catch(function(){}); }
function img(id, cls){
  var im = el('img', 'ph ' + (cls||'')); im.alt = ''; im.decoding = 'async'; im.dataset.id = id;
  im.onload = function(){ im.classList.add('ok'); };
  if (mem['t'+id]) im.src = mem['t'+id]; else if (io) io.observe(im); else need(im);
  return im;
}
function need(im){
  var id = im.dataset.id;
  if (mem['t'+id]){ im.src = mem['t'+id]; return; }
  if (waiting[id]){ waiting[id].push(im); return; }
  waiting[id] = [im];
  cacheGet('t'+id).then(function(b){
    if (b){ done(id, URL.createObjectURL(b)); return; }
    want.push(id); if (!timer) timer = setTimeout(flush, 30);
  });
}
function done(id, url){ if (url) mem['t'+id] = url; (waiting[id]||[]).forEach(function(im){ if (url) im.src = url; else im.classList.add('ok'); }); delete waiting[id]; }
function flush(){
  timer = null;
  while (want.length && inflight < 4){
    var ids = want.splice(0, 24); inflight++;
    api('thumbs', {fileIds:ids}).then(function(ids){ return function(r){
      ids.forEach(function(id){ var it = r.items && r.items[id];
        if (it){ var b = b64toBlob(it.mime, it.data); cachePut('t'+id, b); done(id, URL.createObjectURL(b)); } else done(id, null); });
    }; }(ids)).catch(function(ids){ return function(){ ids.forEach(function(id){ done(id, null); }); }; }(ids)).then(function(){ inflight--; if (want.length) flush(); });
  }
}
var prevP = {};
function preview(id){
  if (mem['p'+id]) return Promise.resolve(mem['p'+id]);
  if (!prevP[id]) prevP[id] = cacheGet('p'+id).then(function(b){
    if (b) return (mem['p'+id] = URL.createObjectURL(b));
    return api('preview', {fileId:id}).then(function(r){ if (!r.ok) return null; var bl = b64toBlob(r.mime, r.data); if (!legacy) cachePut('p'+id, bl); return (mem['p'+id] = URL.createObjectURL(bl)); });
  }).catch(function(){ return null; }).then(function(u){ if (!u) delete prevP[id]; return u; });
  return prevP[id];
}

/* ── 로그인·신청 ── */
function login(){
  nav.hidden = true; $('#acctBtn').hidden = true;
  if (!C.API_URL || !C.CLIENT_ID){ app.innerHTML = '<div class="card center-card"><p>'+h(t('notReady'))+'</p></div>'; return; }
  app.innerHTML = '<div class="card center-card"><span class="hero-ico">'+I.lock+'</span><h2>'+h(t('app'))+'</h2><p>'+h(t('loginLead'))+'<br>'+h(t('loginHow'))+'</p><div id="gbtn"></div></div>';
  var iv = setInterval(function(){ if (window.google && google.accounts){ clearInterval(iv);
    google.accounts.id.initialize({client_id:C.CLIENT_ID, callback:function(r){ tok = r.credential; sessionStorage.setItem('tok', tok); start(); }});
    google.accounts.id.renderButton(document.getElementById('gbtn'), {theme:'outline', size:'large', locale:lang, shape:'pill', text:'signin_with'}); } }, 150);
}
function start(){
  app.innerHTML = '<div class="spin dark"></div>';
  api('me').then(function(j){
    me = j; setAccount();
    if (j.level === 'none') return applyView(j);
    route(location.hash);
  }).catch(function(){});
}
function loadHome(force){
  if (homeData && !force) return Promise.resolve(homeData);
  return api('home').then(function(j){ if (j.ok){ homeData = j; try { store(ckey('home'), JSON.stringify(j)); } catch(e){} } return homeData || j; });
}
function applyView(j){
  nav.hidden = true;
  if (j.status === '신청중'){ app.innerHTML = '<div class="card center-card"><span class="hero-ico">'+I.clock+'</span><h2>'+h(t('pending'))+'</h2><p>'+h(t('pendingS'))+'</p></div>'; return; }
  if (j.status === '차단'){ app.innerHTML = '<div class="card center-card"><p>'+h(t('blocked'))+'</p></div>'; return; }
  app.innerHTML = '<div class="card center-card"><span class="hero-ico">'+I.user+'</span><h2>'+h(j.status==='거절' ? t('rejected') : t('apply'))+'</h2>'+
    '<p style="font-size:.9rem">'+h(t('applyNote'))+'<b>'+h(j.email)+'</b></p>'+
    '<label class="field">'+h(t('fName'))+'<input id="n" maxlength="30" autocomplete="name"></label>'+
    '<label class="field">'+h(t('fGroup'))+'<input id="gp" maxlength="30"></label>'+
    '<label class="field">'+h(t('fCheck'))+'<input id="c" maxlength="4" inputmode="numeric"></label>'+
    '<label class="field">'+h(t('fBio'))+'<input id="b" maxlength="100"></label>'+
    '<label class="check"><input type="checkbox" id="a"><span>'+h(t('agree'))+'</span></label>'+
    '<button type="button" class="btn-block" id="s">'+h(t('send'))+'</button><p class="err" id="e"></p></div>';
  $('#s').onclick = function(){ $('#s').disabled = true; api('apply', {name:v('n'), group:v('gp'), check:v('c'), bio:v('b'), agree:$('#a').checked}).then(function(r){ $('#s').disabled = false; if (!r.ok) $('#e').textContent = r.error; else start(); }); };
}

/* ── 화면 이동 ── */
function go(hash){ if (location.hash === hash) route(hash); else location.hash = hash; }
window.addEventListener('hashchange', function(){ if (me && me.level !== 'none') route(location.hash); });
function route(hash){
  closeViewer(); document.querySelectorAll('.sheet:not([data-lock])').forEach(function(x){ x.remove(); });
  var p = String(hash||'').replace(/^#\/?/, '').split('/').map(function(x){ try { return decodeURIComponent(x); } catch(e){ return x; } });
  if (p[0] === 'album' && p[1]) view = {name:'album', albumId:p[1]};
  else if (p[0] === 'all') view = {name:'all'};
  else if (p[0] === 'search') view = {name:'search', q:p[1]||''};
  else if (p[0] === 'tag' && p[1]) view = {name:'tag', tag:p[1]};
  else if (p[0] === 'liked') view = {name:'liked'};
  else if (p[0] === 'admin' && me.level === 'admin') view = {name:'admin'};
  else if (p[0] === 'faces' && me.level === 'admin') view = {name:'faces'};
  else if (p[0] === 'person' && p[1]) view = {name:'person', id:p[1]};
  else view = {name:'albums'};
  render();
}
function render(){
  if (!me || me.level === 'none') return;
  endSelect(true); drawNav(); window.scrollTo(0, 0);
  ({albums:homeView, album:albumView, all:allView, search:searchView, tag:tagView, liked:likedView, admin:adminView, faces:facesView, person:personView})[view.name]();
}
function drawNav(){
  nav.hidden = false;
  var items = [['albums','albums',t('tAlbums')],['all','grid',t('tAll')],['search','search',t('tSearch')],['liked','heart',t('tLiked')]];
  if (me.level === 'admin') items.push(['admin','shield',t('tAdmin')]);
  var cur = view.name === 'album' ? 'albums' : (view.name === 'tag' || view.name === 'person') ? 'search' : view.name === 'faces' ? 'admin' : view.name;
  nav.innerHTML = '';
  items.forEach(function(x){
    var b = btn('', ico(x[1]) + '<span>'+h(x[2])+'</span>', function(){ go(x[0] === 'albums' ? '#/' : '#/'+x[0]); });
    if (x[0] === cur) b.setAttribute('aria-current', 'true');
    if (x[0] === 'admin' && me.pending) b.appendChild(el('span','dot', String(me.pending)));
    nav.appendChild(b);
  });
}
function head(title, meta, back){
  var d = el('div','page-head'), r = el('div','head-row');
  if (back) r.appendChild(btn('pill icon-only back', ico('back'), function(){ history.length > 1 ? history.back() : go('#/'); }, t('back')));
  var tx = el('div'); tx.style.minWidth = '0'; tx.appendChild(el('h1','', h(title))); if (meta) tx.appendChild(el('p','meta', h(meta)));
  r.appendChild(tx); d.appendChild(r); return d;
}
function loading(){ app.innerHTML = '<div class="spin dark"></div>'; }

/* ── 앨범 홈: 많이 좋아한 사진 + 월별 모임 ── */
function homeView(){
  var first = true;
  if (!homeData) loading();
  cached('home', function(){ return api('home'); }, function(d){
    if (view.name !== 'albums') return;
    homeData = d; app.innerHTML = '';
    app.appendChild(head(t('app'), d.albums.length ? countText({count:d.albums.reduce(function(s,a){return s+a.count;},0), videos:d.albums.reduce(function(s,a){return s+(a.videos||0);},0)}) : ''));
    if (d.featured && d.featured.length){
      app.appendChild(el('div','eyebrow','<span class="badge">'+ico('star')+'</span>'+h(t('featured'))));
      var strip = el('div','strip'), list = d.featured.map(function(x){ return {fileId:x.fileId, albumId:x.albumId, kind:'image', likes:x.likes, tags:[]}; });
      list.forEach(function(f, i){ var it = btn('it'); it.appendChild(img(f.fileId)); it.appendChild(el('span','cap', I.heart+' '+f.likes+' · '+h(fmtShort(f.albumId)))); it.onclick = function(){ openViewer(list, i); }; strip.appendChild(it); });
      app.appendChild(strip);
    }
    app.appendChild(el('div','eyebrow','<span class="badge">'+ico('calendar')+'</span>'+h(t('gatherings'))));
    if (!d.albums.length) app.appendChild(el('p','empty', h(t('empty'))));
    var lastMonth = '', grid = null;
    d.albums.forEach(function(a){
      var mo = a.albumId.slice(0,7);
      if (mo !== lastMonth){ lastMonth = mo; app.appendChild(el('div','month', h(fmtMonth(a.albumId)))); grid = el('div','albums'); app.appendChild(grid); }
      var c = btn('acard'), cv = el('div','cv skel'); cv.appendChild(img(a.cover)); cv.appendChild(el('span','n', String(a.count)));
      c.appendChild(cv); c.appendChild(el('span','t', h(albumTitle(a))));
      c.appendChild(el('span','d', h(a.title ? fmtDay(a.albumId) : countText(a))));
      c.onclick = function(){ go('#/album/'+encodeURIComponent(a.albumId)); };
      grid.appendChild(c);
    });
    uploadFab();
    first = false;
  }).catch(function(){});
}

/* ── 사진 격자 ── */
var selecting = false, selected = {}, selList = [];
function tiles(list, all, offset){
  var g = el('div','grid'); g.style.setProperty('--cols', cols);
  list.forEach(function(m, i){
    var b = btn('tile skel'); b.dataset.id = m.fileId;
    b.appendChild(img(m.fileId));
    if (m.kind === 'video') b.appendChild(el('span','b r', I.play));
    if (m.likes) b.appendChild(el('span','b l', I.heart + m.likes));
    b.appendChild(el('span','ck', I.check));
    b.onclick = function(){ if (selecting) toggleSel(b, m); else openViewer(all, offset + i); };
    g.appendChild(b);
  });
  return g;
}
function tools(list){
  var r = el('div','tools');
  if (!list.length) return r;
  r.appendChild(btn('pill', ico('slideshow') + h(t('slideshow')), function(){ openViewer(list, 0, true); }));
  r.appendChild(btn('pill', ico('checkCircle') + h(t('select')), function(){ startSelect(list); }));
  r.appendChild(btn('pill', ico('download') + h(t('downloadAll')), function(){ downloadMany(list.map(function(m){ return m.fileId; })); }));
  r.appendChild(el('span','sp'));
  r.appendChild(btn('pill icon-only', ico('minus'), function(){ setCols(cols+1); }, t('zoomOut')));
  r.appendChild(btn('pill icon-only', ico('plus'), function(){ setCols(cols-1); }, t('zoomIn')));
  return r;
}
function setCols(n){ cols = Math.max(2, Math.min(9, n)); store('alb_cols', String(cols)); document.querySelectorAll('.grid').forEach(function(g){ g.style.setProperty('--cols', cols); }); }
(function(){ var d0 = 0;  // 두 손가락으로 격자 크기 바꾸기 (iPhone 사진 앱처럼)
  function dist(e){ var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY); }
  document.addEventListener('touchstart', function(e){ if (e.touches.length === 2 && e.target.closest && e.target.closest('.grid') && !V) d0 = dist(e); }, {passive:true});
  document.addEventListener('touchend', function(e){ if (e.touches.length < 2) d0 = 0; }, {passive:true});
  document.addEventListener('touchmove', function(e){ if (!d0 || e.touches.length !== 2) return; var d = dist(e); if (d/d0 > 1.35){ setCols(cols-1); d0 = d; } else if (d0/d > 1.35){ setCols(cols+1); d0 = d; } }, {passive:true});
})();
function startSelect(list){
  selecting = true; selected = {}; selList = list; app.classList.add('selecting'); nav.hidden = true;
  var bar = el('div','selbar'); bar.id = 'selbar';
  bar.appendChild(btn('pill', h(t('cancel')), function(){ endSelect(); }));
  bar.appendChild(el('span','n', h(t('selectedN',{n:0}))));
  if (me.level === 'admin') bar.appendChild(btn('pill', ico('tag') + h(t('addTags')), function(){ var ids = Object.keys(selected); if (ids.length) tagSheet(ids); }));
  if (navigator.share) bar.appendChild(btn('pill icon-only', ico('share'), function(){ var ids = Object.keys(selected); if (ids.length){ endSelect(); shareMany(ids); } }, t('share')));
  bar.appendChild(btn('pill primary icon-only', ico('download'), function(){ var ids = Object.keys(selected); if (ids.length){ endSelect(); downloadMany(ids); } }, t('download')));
  document.body.appendChild(bar);
}
function toggleSel(b, m){ if (selected[m.fileId]) delete selected[m.fileId]; else selected[m.fileId] = m; b.classList.toggle('sel', !!selected[m.fileId]); $('#selbar .n').textContent = t('selectedN', {n:Object.keys(selected).length}); }
function endSelect(silent){ if (!selecting) return; selecting = false; app.classList.remove('selecting'); document.querySelectorAll('.tile.sel').forEach(function(x){ x.classList.remove('sel'); }); var b = $('#selbar'); if (b) b.remove(); if (!silent) nav.hidden = false; }
function fetchFile(id){ return api('file', {fileId:id}).then(function(r){ if (!r.ok) throw new Error(r.error); api('dl', {fileId:id}).catch(function(){}); return r; }); }
function saveBlob(blob, name){ var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'photo'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function downloadMany(ids){ var i = 0; (function next(){ if (i >= ids.length){ toast(t('done')); return; } toast(t('downloadingN', {i:i+1, n:ids.length})); fetchFile(ids[i++]).then(function(r){ saveBlob(b64toBlob(r.mime, r.data), r.name); }).catch(function(){}).then(next); })(); }
function shareMany(ids){ toast(t('loading')); Promise.all(ids.slice(0,10).map(fetchFile)).then(function(rs){
  var files = rs.map(function(r){ return new File([b64toBlob(r.mime, r.data)], r.name || 'photo.jpg', {type:r.mime}); });
  if (navigator.canShare && navigator.canShare({files:files})) return navigator.share({files:files}); files.forEach(function(f){ saveBlob(f, f.name); }); }).catch(function(){}); }

/* ── 앨범 하나 ── */
function findAlbum(id){ return (homeData && homeData.albums.filter(function(x){ return x.albumId === id; })[0]) || {albumId:id, title:'', event:'', count:0}; }
function albumView(){
  var a = findAlbum(view.albumId), want = view;
  loading();
  cached('m_'+a.albumId, function(){ return api('media', {albumId:a.albumId}); }, function(j){
    if (view !== want) return;
    var list = j.media; app.innerHTML = '';
    var vids = list.filter(function(m){ return m.kind === 'video'; }).length;
    app.appendChild(head(albumTitle(a), (a.title ? fmtDay(a.albumId) + ' · ' : '') + countText({count:list.length, videos:vids}), true));
    if (me.level === 'admin') {
      var tl = tools(list);
      tl.insertBefore(btn('pill', ico('edit') + h(t('edit')), function(){ editAlbum(a); }), tl.firstChild);
      app.appendChild(tl);
    } else app.appendChild(tools(list));
    if (!list.length) app.appendChild(el('p','empty', h(t('empty'))));
    app.appendChild(tiles(list, list, 0));
    uploadFab();
  }).catch(function(){});
}
function editAlbum(a){
  var titles = homeData ? homeData.albums.map(function(x){ return x.title; }).filter(Boolean) : [];
  var s = sheet('<h2 class="sheet-title">'+h(t('edit'))+'</h2><p class="acct">'+h(fmtDay(a.albumId))+'</p>'+
    '<label class="field">'+h(t('title'))+'<input id="at" value="'+h(a.title)+'" list="dlT"></label><datalist id="dlT">'+titles.map(function(x){ return '<option value="'+h(x)+'">'; }).join('')+'</datalist>'+
    '<label class="field">'+h(t('event'))+'<input id="ae" value="'+h(a.event)+'"></label><button type="button" class="btn-block" id="as">'+h(t('save'))+'</button>');
  $('#as', s).onclick = function(){ $('#as', s).disabled = true; api('setAlbum', {albumId:a.albumId, title:v('at'), event:v('ae')}).then(function(){ s.remove(); toast(t('saved')); a.title = v('at'); a.event = v('ae'); loadHome(true).then(render); }); };
}

/* ── 모든 사진: 날짜별 ── */
function allView(){
  var want = view; loading();
  cached('all', function(){ return api('media', {}); }, function(j){
    if (view !== want) return;
    var list = j.media; app.innerHTML = '';
    app.appendChild(head(t('tAll'), countText({count:list.length, videos:list.filter(function(m){ return m.kind === 'video'; }).length})));
    app.appendChild(tools(list));
    if (!list.length) app.appendChild(el('p','empty', h(t('empty'))));
    var i = 0;
    while (i < list.length){
      var id = list[i].albumId, k = i; while (k < list.length && list[k].albumId === id) k++;
      var a = findAlbum(id), hd = btn('dayh', '<b>'+h(fmtDay(id))+'</b>' + (a.title ? '<small>'+h(a.title)+'</small>' : ''));
      hd.onclick = function(id){ return function(){ go('#/album/'+encodeURIComponent(id)); }; }(id);
      app.appendChild(hd); app.appendChild(tiles(list.slice(i, k), list, i)); i = k;
    }
    uploadFab();
  }).catch(function(){});
}

/* ── 찾기: 검색창 + 사람(얼굴) + 태그 모아보기 ── */
function searchView(){
  Promise.all([loadHome(), loadPeople()]).then(function(rs){
    var d = rs[0], ps = rs[1] || [];
    if (view.name !== 'search') return;
    app.innerHTML = '';
    app.appendChild(head(t('tSearch')));
    var box = el('label','field'); box.innerHTML = '<input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="'+h(t('searchPh'))+'" value="'+h(view.q)+'">'; app.appendChild(box);
    var out = el('div'); app.appendChild(out);
    function run(){
      var q = v('q').trim().toLowerCase(); out.innerHTML = '';
      var tags = (d.tags||[]).filter(function(x){ return !q || x.tag.toLowerCase().indexOf(q) >= 0; });
      var pp = ps.filter(function(p){ return !q || p.name.toLowerCase().indexOf(q) >= 0; });
      if (pp.length){ out.appendChild(el('div','eyebrow','<span class="badge">'+ico('people')+'</span>'+h(t('people')))); out.appendChild(peopleRow(pp)); }
      var albs = q ? d.albums.filter(function(a){ return (a.title+' '+a.event+' '+a.albumId+' '+fmtDay(a.albumId)).toLowerCase().indexOf(q) >= 0; }) : [];
      if (tags.length){
        out.appendChild(el('div','eyebrow','<span class="badge">'+ico('tag')+'</span>'+h(t('tagsHead'))));
        var g = el('div','colls');
        tags.forEach(function(x){ g.appendChild(btn('coll', '<span class="badge">'+ico('tag')+'</span><div><b>'+h(x.tag)+'</b><small>'+x.count+' '+h(t('items'))+'</small></div>', function(){ go('#/tag/'+encodeURIComponent(x.tag)); })); });
        out.appendChild(g);
      }
      if (albs.length){
        out.appendChild(el('div','eyebrow','<span class="badge">'+ico('calendar')+'</span>'+h(t('albumsHead'))));
        var ag = el('div','albums');
        albs.forEach(function(a){ var c = btn('acard'), cv = el('div','cv skel'); cv.appendChild(img(a.cover)); c.appendChild(cv); c.appendChild(el('span','t', h(albumTitle(a)))); c.appendChild(el('span','d', h(a.title ? fmtDay(a.albumId) : countText(a)))); c.onclick = function(){ go('#/album/'+encodeURIComponent(a.albumId)); }; ag.appendChild(c); });
        out.appendChild(ag);
      }
      if (!tags.length && !albs.length && !pp.length) out.appendChild(el('p','empty', h(q ? t('noResult') : t('noTags'))));
    }
    var deb; $('#q').oninput = function(){ clearTimeout(deb); deb = setTimeout(function(){ history.replaceState(null, '', '#/search/'+encodeURIComponent(v('q'))); run(); }, 150); };
    run();
  });
}
function tagView(){ listView('tag_'+view.tag, {tag:view.tag}, '#' + view.tag, true); }
function likedView(){ listView('liked', {liked:true}, t('tLiked'), false, t('noLiked')); }
function listView(key, q, title, back, emptyMsg, after){
  var want = view; loading();
  cached(key, function(){ return api('media', q); }, function(j){
    if (view !== want) return;
    var list = j.media; app.innerHTML = '';
    app.appendChild(head(title, list.length ? countText({count:list.length, videos:list.filter(function(m){ return m.kind === 'video'; }).length}) : '', back));
    app.appendChild(tools(list));
    if (!list.length) app.appendChild(el('p','empty', h(emptyMsg || t('empty'))));
    app.appendChild(tiles(list, list, 0));
    if (after) after(list);
  }).catch(function(){});
}

/* ── 태그 붙이기 창: 자주 쓴 태그를 눌러 추가 ── */
function tagChips(target){
  var tags = (homeData && homeData.tags || []).slice(0, 16); if (!tags.length) return '';
  return '<h3 class="sheet-h">'+h(t('recentTags'))+'</h3><div class="chips" data-for="'+target+'">'+tags.map(function(x){ return '<button type="button" class="chip" data-t="'+h(x.tag)+'">#'+h(x.tag)+'</button>'; }).join('')+'</div>';
}
function bindChips(root){
  root.querySelectorAll('.chips[data-for]').forEach(function(c){ var inp = document.getElementById(c.dataset.for); if (!inp) return;
    c.querySelectorAll('.chip').forEach(function(b){ b.onclick = function(){
      var cur = inp.value.split(/[\s,#]+/).filter(Boolean), tg = b.dataset.t, i = cur.indexOf(tg);
      if (i >= 0) cur.splice(i, 1); else cur.push(tg); inp.value = cur.join(' '); b.setAttribute('aria-pressed', i < 0); }; });
    inp.addEventListener('input', function(){ var cur = inp.value.split(/[\s,#]+/); c.querySelectorAll('.chip').forEach(function(b){ b.setAttribute('aria-pressed', cur.indexOf(b.dataset.t) >= 0); }); });
  });
}
function tagSheet(ids){
  var s = sheet('<h2 class="sheet-title">'+h(t('addTagsT', {n:ids.length}))+'</h2><input class="up-input" id="tg" placeholder="'+h(t('tagsPh'))+'">'+tagChips('tg')+'<button type="button" class="btn-block" id="tgo">'+h(t('apply2'))+'</button>');
  bindChips(s);
  $('#tgo', s).onclick = function(){ if (!v('tg').trim()) return; $('#tgo', s).disabled = true;
    api('addTags', {fileIds:ids, tags:v('tg')}).then(function(r){ s.remove(); if (r.ok){ toast(t('changedN', {n:ids.length})); endSelect(); loadHome(true).then(render); } else toast(r.error); }); };
}

/* ── 크게 보기: 넘기기·두 번 탭 확대·아래로 밀어 닫기·슬라이드쇼 ── */
var V = null;
function openViewer(list, idx, slideshow){
  closeViewer();
  var w = el('div','viewer'); document.body.appendChild(w); document.body.style.overflow = 'hidden';
  V = {list:list, i:idx, w:w, zoom:1, show:null};
  w.innerHTML = '<div class="stage"><div class="track" id="vtr"></div></div>'+
    '<div class="bar top"><button class="vbtn" id="vx" aria-label="'+h(t('close'))+'">'+I.close+'</button><div class="vinfo" id="vi"></div><span class="count" id="vc"></span></div>'+
    '<button class="vbtn nav-arrow l" id="vp" aria-label="prev">'+I.back+'</button><button class="vbtn nav-arrow r" id="vn" aria-label="next">'+I.next+'</button>'+
    '<div class="bar bottom"><div class="film" id="vf"></div><div class="acts">'+
      '<button id="vl">'+I.heart+'<span></span></button>'+
      '<button id="vs">'+I.slideshow+'<span>'+h(t('slideshow'))+'</span></button>'+
      '<button id="vd">'+I.download+'<span>'+h(t('download'))+'</span></button>'+
      (navigator.share ? '<button id="vh">'+I.share+'<span>'+h(t('share'))+'</span></button>' : '')+
      (me.level === 'admin' ? '<button id="vt">'+I.tag+'<span>'+h(t('tags'))+'</span></button>' : '')+
    '</div></div>';
  $('#vx',w).onclick = closeViewer; $('#vp',w).onclick = function(){ show(V.i-1); }; $('#vn',w).onclick = function(){ show(V.i+1); };
  $('#vl',w).onclick = like; $('#vs',w).onclick = toggleShow;
  $('#vd',w).onclick = function(){ var m = cur(); toast(t('loading')); fetchFile(m.fileId).then(function(r){ saveBlob(b64toBlob(r.mime, r.data), r.name || m.name); }); };
  if ($('#vh',w)) $('#vh',w).onclick = function(){ shareMany([cur().fileId]); };
  if ($('#vt',w)) $('#vt',w).onclick = function(){ var m = cur(); var s = sheet('<h2 class="sheet-title">'+h(t('tags'))+'</h2><input class="up-input" id="tg1" value="'+h((m.tags||[]).join(' '))+'" placeholder="'+h(t('tagsPh'))+'">'+tagChips('tg1')+'<button type="button" class="btn-block" id="tgs">'+h(t('save'))+'</button>');
    bindChips(s); s.style.zIndex = 60;
    $('#tgs', s).onclick = function(){ api('setTags', {fileId:m.fileId, tags:v('tg1')}).then(function(r){ s.remove(); if (r.ok){ m.tags = v('tg1').split(/[\s,#]+/).filter(Boolean); show(V.i); toast(t('saved')); loadHome(true); } else toast(r.error); }); }; };
  var film = $('#vf',w);
  if (list.length > 1 && list.length <= 500) list.forEach(function(m, i){ var b = btn(''); b.appendChild(img(m.fileId)); b.onclick = function(){ show(i); }; film.appendChild(b); });
  gestures(w); show(idx);
  if (slideshow) toggleShow();
}
function cur(){ return V.list[V.i]; }
function closeViewer(){ if (!V) return; stopShow(); V.w.remove(); V = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); }
function show(i){
  if (!V) return;
  V.i = (i + V.list.length) % V.list.length; V.zoom = 1;
  var tr = $('#vtr', V.w); tr.style.transition = 'none'; tr.style.transform = ''; tr.innerHTML = ''; tr.appendChild(slide(cur()));
  var m = cur(), a = findAlbum(m.albumId);
  $('#vi', V.w).innerHTML = '<b>'+h(a.title || fmtDay(m.albumId))+'</b><small>'+h(a.title ? fmtDay(m.albumId) : '')+(m.tags && m.tags.length ? (a.title ? ' · ' : '')+'#'+h(m.tags.join(' #')) : '')+'</small>';
  $('#vc', V.w).textContent = (V.i+1) + ' / ' + V.list.length;
  var lb = $('#vl', V.w); lb.classList.toggle('on', !!m.liked); $('span', lb).textContent = m.likes ? String(m.likes) : t('like');
  V.w.querySelectorAll('.film button').forEach(function(x, k){ x.classList.toggle('on', k === V.i); if (k === V.i) x.scrollIntoView({inline:'center', block:'nearest'}); });
  [1, 2, -1].forEach(function(d){ var n = V.list[(V.i+d+V.list.length)%V.list.length]; if (n && n.kind !== 'video') preview(n.fileId); });
}
function slide(m){
  var s = el('div','slide');
  if (m.kind === 'video'){
    var poster = img(m.fileId); poster.style.objectFit = 'contain'; s.appendChild(poster);
    var pb = btn('playbtn', I.play, null, t('play')); s.appendChild(pb);
    pb.onclick = function(){ pb.innerHTML = '<div class="spin dark" style="margin:0"></div>';
      fetchFile(m.fileId).then(function(r){ var vd = el('video'); vd.controls = true; vd.playsInline = true; vd.autoplay = true; vd.src = URL.createObjectURL(b64toBlob(r.mime, r.data)); s.innerHTML = ''; s.appendChild(vd); }).catch(function(){ pb.innerHTML = I.close; }); };
    return s;
  }
  var im = el('img'); im.alt = ''; s.appendChild(im);
  if (mem['p'+m.fileId]) im.src = mem['p'+m.fileId];
  else {
    if (mem['t'+m.fileId]){ im.src = mem['t'+m.fileId]; im.className = 'lo'; } else s.appendChild(el('div','spin'));
    preview(m.fileId).then(function(u){ if (!u) return; im.src = u; im.className = ''; var sp = $('.spin', s); if (sp) sp.remove(); });
  }
  return s;
}
function like(){ var m = cur(); m.liked = !m.liked; m.likes = (m.likes||0) + (m.liked ? 1 : -1); show(V.i);
  api('like', {fileId:m.fileId}).then(function(r){ if (r.ok && r.liked !== m.liked){ m.liked = r.liked; m.likes += r.liked ? 1 : -1; if (V) show(V.i); } }); }
function toggleShow(){ if (!V) return; if (V.show) return stopShow(); V.w.classList.add('hide');
  V.show = setInterval(function(){ if (!V) return; var n = V.list[(V.i+1)%V.list.length]; (n.kind === 'video' ? Promise.resolve() : preview(n.fileId)).then(function(){ if (V && V.show) show(V.i+1); }); }, 4000); }
function stopShow(){ if (V && V.show){ clearInterval(V.show); V.show = null; V.w.classList.remove('hide'); } }
function onKey(e){ if (!V) return; if (e.key === 'ArrowRight') show(V.i+1); else if (e.key === 'ArrowLeft') show(V.i-1); else if (e.key === 'Escape') closeViewer(); else if (e.key === ' '){ e.preventDefault(); toggleShow(); } }
function gestures(w){
  document.addEventListener('keydown', onKey);
  var st = $('.stage', w), sx = 0, sy = 0, dx = 0, dy = 0, t0 = 0, moving = false, lastTap = 0, pan = {x:0,y:0}, pan0 = null, touched = false;
  function pic(){ return $('.slide img', w); }
  function applyZoom(){ var im = pic(); if (im) im.style.transform = V.zoom > 1 ? 'translate('+pan.x+'px,'+pan.y+'px) scale('+V.zoom+')' : ''; }
  function toggleZoom(){ V.zoom = V.zoom > 1 ? 1 : 2.5; pan = {x:0,y:0}; applyZoom(); }
  st.addEventListener('touchstart', function(e){ touched = true; if (e.touches.length !== 1) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = dy = 0; t0 = Date.now(); moving = true; pan0 = {x:pan.x, y:pan.y}; stopShow(); }, {passive:true});
  st.addEventListener('touchmove', function(e){ if (!moving || e.touches.length !== 1) return; dx = e.touches[0].clientX - sx; dy = e.touches[0].clientY - sy;
    if (V.zoom > 1){ pan.x = pan0.x + dx; pan.y = pan0.y + dy; applyZoom(); return; }
    var tr = $('#vtr', w); tr.style.transition = 'none';
    if (Math.abs(dy) > Math.abs(dx) && dy > 0){ tr.style.transform = 'translateY('+dy+'px) scale('+Math.max(.8, 1 - dy/1500)+')'; w.style.background = 'rgba(13,11,9,'+Math.max(.25, 1 - dy/400)+')'; }
    else tr.style.transform = 'translateX('+dx+'px)'; }, {passive:true});
  st.addEventListener('touchend', function(){ if (!moving) return; moving = false; var tr = $('#vtr', w);
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - t0 < 300){ var now = Date.now();
      if (now - lastTap < 300){ toggleZoom(); lastTap = 0; } else { lastTap = now; setTimeout(function(){ if (lastTap === now) w.classList.toggle('hide'); }, 300); } return; }
    if (V.zoom > 1) return;
    w.style.background = '';
    if (dy > 110 && Math.abs(dy) > Math.abs(dx)) return closeViewer();
    if (Math.abs(dx) > 60){ var dir = dx < 0 ? 1 : -1; tr.style.transition = 'transform .18s ease-out'; tr.style.transform = 'translateX('+(dir > 0 ? '-' : '')+'100%)'; setTimeout(function(){ show(V.i + dir); }, 170); }
    else { tr.style.transition = 'transform .18s'; tr.style.transform = ''; } });
  st.addEventListener('dblclick', toggleZoom);
  st.addEventListener('click', function(e){ if (touched || V.zoom > 1 || e.detail !== 1) return; setTimeout(function(){ if (V && V.zoom === 1) w.classList.toggle('hide'); }, 250); });
}

/* ── 올리기 (관리자): 미리보기·진행 막대·장마다 표시 ── */
var uploadingNow = false;
window.addEventListener('beforeunload', function(e){ if (uploadingNow){ e.preventDefault(); e.returnValue = t('leaveWarn'); return t('leaveWarn'); } });
function uploadFab(){
  if (me.level !== 'admin' || $('.fab')) return;
  app.appendChild(btn('fab', ico('upload') + '<span>'+h(t('up'))+'</span>', uploadSheet, t('upload')));
}
function uploadSheet(){
  var files = [], recent = homeData ? homeData.albums.filter(function(a){ return a.title; }).slice(0, 6) : [];
  var s = sheet('<h2 class="sheet-title">'+h(t('upload'))+'</h2>'+
    '<input type="file" id="uf" multiple accept="image/*,video/*" hidden><button type="button" class="pick" id="up">'+ico('albums')+h(t('pick'))+'</button>'+
    '<div class="pgrid" id="upg"></div>'+
    '<h3 class="sheet-h">'+h(t('albumsHead'))+'</h3><input class="up-input" id="uev" placeholder="'+h(t('evPh'))+'" list="dlE"><datalist id="dlE">'+recent.map(function(a){ return '<option value="'+h(a.title)+'">'; }).join('')+'</datalist>'+
    (recent.length ? '<div class="chips" id="evc">'+recent.slice(0,4).map(function(a){ return '<button type="button" class="chip" data-e="'+h(a.title)+'">'+h(a.title)+'</button>'; }).join('')+'</div>' : '')+
    '<h3 class="sheet-h">'+h(t('tags'))+'</h3><input class="up-input" id="utg" placeholder="'+h(t('tagsPh'))+'">'+tagChips('utg')+
    '<div id="ust"></div><p class="hint">'+h(t('tooBig'))+'</p>'+
    '<button type="button" class="btn-block" id="ugo" disabled>'+h(t('upload'))+'</button>');
  bindChips(s);
  s.querySelectorAll('[data-e]').forEach(function(b){ b.onclick = function(){ $('#uev', s).value = b.dataset.e; s.querySelectorAll('[data-e]').forEach(function(x){ x.setAttribute('aria-pressed', x === b); }); }; });
  $('#up', s).onclick = function(){ $('#uf', s).click(); };
  $('#uf', s).onchange = function(e){
    files = Array.prototype.slice.call(e.target.files); var g = $('#upg', s); g.innerHTML = '';
    files.forEach(function(f){ var d = el('div'); var u = URL.createObjectURL(f);
      if (f.type.indexOf('video') === 0){ var vd = el('video'); vd.src = u; vd.muted = true; vd.preload = 'metadata'; d.appendChild(vd); } else { var im = el('img'); im.src = u; im.decoding = 'async'; d.appendChild(im); }
      d.appendChild(el('div','st')); g.appendChild(d); });
    $('#ugo', s).disabled = !files.length; $('#ugo', s).textContent = t('upload') + (files.length ? ' ('+files.length+')' : '');
  };
  $('#ugo', s).onclick = function(){
    if (!files.length || uploadingNow) return;
    uploadingNow = true; s.dataset.lock = '1'; $('#ugo', s).disabled = true; $('#up', s).disabled = true;
    var tl = $('#upg', s).children, ok = 0, fail = [], i = 0, ev = v('uev'), tg = v('utg');
    $('#ust', s).innerHTML = '<h3 class="sheet-h" id="ucnt"></h3><div class="prog"><i id="ubar"></i></div><p class="hint">'+h(t('dontClose'))+'</p>';
    function st(k, cls, html){ var x = tl[k].querySelector('.st'); x.className = 'st ' + cls; x.innerHTML = html; }
    (function next(){
      if (i >= files.length){
        uploadingNow = false; delete s.dataset.lock;
        $('#ust', s).innerHTML = '<h3 class="sheet-h">'+h(t('uploadedN',{ok:ok}))+'</h3>'+(fail.length ? '<p class="err">'+h(t('failedN',{n:fail.length}))+'<br>'+fail.map(h).join('<br>')+'</p>' : '');
        var g = $('#ugo', s); g.disabled = false; g.textContent = t('done'); g.onclick = function(){ s.remove(); store(ckey('home'), null); store(ckey('all'), null); loadHome(true).then(render); };
        return;
      }
      var k = i++, f = files[k];
      $('#ucnt', s).textContent = t('uploading', {i:k+1, n:files.length}); $('#ubar', s).style.width = (k / files.length * 100) + '%';
      st(k, 'run', '<div class="spin"></div>');
      if (f.size > 25*1024*1024){ fail.push(f.name + ': 25MB+'); st(k, 'no', I.close); return next(); }
      Promise.all([exifDate(f), b64(f)]).then(function(x){ return api('upload', {name:f.name, mime:f.type, data:x[1], takenAt:x[0], event:ev, tags:tg}); })
        .then(function(r){ if (r.ok){ ok++; st(k, 'ok', I.check); } else { fail.push(f.name + ': ' + r.error); st(k, 'no', I.close); } })
        .catch(function(){ fail.push(f.name); st(k, 'no', I.close); })
        .then(function(){ $('#ubar', s).style.width = ((k+1) / files.length * 100) + '%'; next(); });
    })();
  };
}
function exifDate(file){
  return file.slice(0, 131072).arrayBuffer().then(function(buf){
    var s = new TextDecoder('latin1').decode(buf), m = /(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s);
    return m ? m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+m[6] : localIso(new Date(file.lastModified));
  }).catch(function(){ return localIso(new Date(file.lastModified)); });
}
function localIso(d){ function p(n){ return (n<10?'0':'')+n; } return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds()); }
function b64(file){ return new Promise(function(res, rej){ var r = new FileReader(); r.onload = function(){ res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(file); }); }

/* ── 얼굴로 사람별 보기 ──
   분석은 관리자 기기 브라우저에서만(face-api, 파일은 이 사이트 안에 있음). 서버에는 얼굴 상자와 특징값만 저장.
   이름은 관리자만 붙이고, '공개'(본인 동의)한 사람만 성도들에게 보임. 본인이 빼 달라고 하면 바로 숨김. */
var peopleData = null, peopleP = null;
function loadPeople(force){
  if (peopleData && !force) return Promise.resolve(peopleData);
  if (!peopleP || force) peopleP = api('people').then(function(j){ peopleData = j && j.ok ? j.people : []; return peopleData; }).catch(function(){ return peopleData || []; }).then(function(x){ peopleP = null; return x; });
  return peopleP;
}
function loadImg(url){ return new Promise(function(res, rej){ var im = new Image(); im.onload = function(){ res(im); }; im.onerror = rej; im.src = url; }); }
function thumbUrl(id){
  if (mem['t'+id]) return Promise.resolve(mem['t'+id]);
  return new Promise(function(res){ var im = el('img'); im.dataset.id = id; im.onload = function(){ res(im.src); }; im.onerror = function(){ res(null); }; need(im); setTimeout(function(){ res(im.src || null); }, 30000); });
}
var cropMem = {}, cropQ = [], cropRun = 0;
function faceEl(fileId, box, cls){
  var b = String(box).split(',').map(Number), key = fileId + '|' + b.join(','), c = el('span', 'face skel ' + (cls||''));
  function put(u){ c.style.backgroundImage = 'url(' + u + ')'; c.classList.remove('skel'); }
  if (cropMem[key]){ put(cropMem[key]); return c; }
  cropQ.push(function(){
    return (b[2] < 0.12 ? preview(fileId) : thumbUrl(fileId)).then(function(u){ return u ? loadImg(u) : null; }).then(function(im){
      if (!im) return;
      var W = im.naturalWidth, H = im.naturalHeight, s = Math.max(b[2]*W, b[3]*H) * 1.5, cx = (b[0] + b[2]/2) * W, cy = (b[1] + b[3]/2) * H;
      var cv = document.createElement('canvas'); cv.width = cv.height = 120; var g = cv.getContext('2d');
      g.fillStyle = '#d9d2c8'; g.fillRect(0, 0, 120, 120);
      var sx = cx - s/2, sy = cy - s/2, x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(W, sx + s), y1 = Math.min(H, sy + s), k = 120 / s;
      g.drawImage(im, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * k, (y0 - sy) * k, (x1 - x0) * k, (y1 - y0) * k);
      put(cropMem[key] = cv.toDataURL('image/jpeg', .85));
    }).catch(function(){});
  });
  pumpCrops();
  return c;
}
function pumpCrops(){ while (cropRun < 3 && cropQ.length){ cropRun++; cropQ.shift()().then(function(){ cropRun--; pumpCrops(); }); } }

var FA = null;
function loadFaceApi(){
  if (FA) return FA;
  FA = new Promise(function(res, rej){ var s = document.createElement('script'); s.src = 'vendor/face/face-api.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); })
    .then(function(){ var u = 'vendor/face/model'; return Promise.all([faceapi.nets.ssdMobilenetv1.loadFromUri(u), faceapi.nets.faceLandmark68Net.loadFromUri(u), faceapi.nets.faceRecognitionNet.loadFromUri(u)]); })
    .catch(function(e){ FA = null; throw e; });
  return FA;
}
// 특징값 128개 → 1바이트씩(작게 저장)
function q8(d){ var s = ''; for (var i = 0; i < 128; i++){ var x = Math.max(-127, Math.min(127, Math.round(d[i] * 400))); s += String.fromCharCode(x & 255); } return btoa(s); }
function dq8(b){ var s = atob(b), f = new Float32Array(128); for (var i = 0; i < 128; i++){ var x = s.charCodeAt(i); f[i] = (x > 127 ? x - 256 : x) / 400; } return f; }
function fdist(a, b){ var s = 0; for (var i = 0; i < 128; i++){ var d = a[i] - b[i]; s += d*d; } return Math.sqrt(s); }
function detectFaces(url){
  return loadImg(url).then(function(im){
    return faceapi.detectAllFaces(im, new faceapi.SsdMobilenetv1Options({minConfidence:.5})).withFaceLandmarks().withFaceDescriptors().then(function(rs){
      var W = im.naturalWidth, H = im.naturalHeight;
      return rs.filter(function(r){ return r.detection.box.width >= 28; }).map(function(r){ var x = r.detection.box;
        var bx = [Math.max(0, x.x/W), Math.max(0, x.y/H)]; bx.push(Math.min(1 - bx[0], x.width/W)); bx.push(Math.min(1 - bx[1], x.height/H));
        return {box:bx, desc:q8(r.descriptor)}; });
    });
  });
}
// 이름 있는 사람과 가까우면 '제안', 나머지는 서로 비슷한 것끼리 묶기
function groupFaces(F){
  var faces = F.faces.filter(function(f){ return f.no > 0 && f.desc; }), samples = {};
  faces.forEach(function(f){ f.id = f.fileId + '#' + f.no; f.v = f.v || dq8(f.desc);
    if (f.personId && f.personId !== '-'){ var a = samples[f.personId] || (samples[f.personId] = []); if (a.length < 40) a.push(f.v); } });
  var sugg = {}, rest = [];
  faces.forEach(function(f){ if (f.personId) return;
    var best = null, bd = .5; Object.keys(samples).forEach(function(pid){ samples[pid].forEach(function(v){ var d = fdist(f.v, v); if (d < bd){ bd = d; best = pid; } }); });
    if (best) (sugg[best] = sugg[best] || []).push(f); else rest.push(f); });
  var groups = [];
  rest.forEach(function(f){
    var bg = null, bd = .5; groups.forEach(function(g){ var d = fdist(f.v, g.c); if (d < bd){ bd = d; bg = g; } });
    if (!bg){ groups.push({f:[f], s:Float32Array.from(f.v), c:Float32Array.from(f.v)}); return; }
    bg.f.push(f); for (var i = 0; i < 128; i++){ bg.s[i] += f.v[i]; bg.c[i] = bg.s[i] / bg.f.length; }
  });
  groups.sort(function(a, b){ return b.f.length - a.f.length; });
  return {sugg:sugg, groups:groups.filter(function(g){ return g.f.length > 1; }), singles:groups.filter(function(g){ return g.f.length === 1; }).map(function(g){ return g.f[0]; })};
}
function personById(F, id){ return F.people.filter(function(p){ return p.id === id; })[0]; }
function assign(F, faces, pid){
  return api('assignFaces', {personId:pid, faceIds:faces.map(function(f){ return f.id; })}).then(function(r){
    if (!r.ok){ toast(r.error || t('serverErr')); return false; }
    faces.forEach(function(f){ f.personId = pid; });
    F.people.forEach(function(p){ var files = {}; F.faces.forEach(function(f){ if (f.personId === p.id) files[f.fileId] = 1; }); p.count = Object.keys(files).length;
      if (!p.cover){ var c = F.faces.filter(function(f){ return f.personId === p.id; })[0]; if (c) p.cover = {fileId:c.fileId, box:c.box}; } });
    peopleData = null; return true;
  });
}
function nameSheet(F, faces, done){
  var names = F.people.map(function(p){ return p.name; });
  var s = sheet('<h2 class="sheet-title">'+h(t('nameIt'))+'</h2><div class="faces sm" id="nf"></div>'+
    '<label class="field">'+h(t('pName'))+'<input id="pn" maxlength="30" list="dlP" autocomplete="off"></label><datalist id="dlP">'+names.map(function(x){ return '<option value="'+h(x)+'">'; }).join('')+'</datalist>'+
    (F.people.length ? '<div class="chips" id="pch">'+F.people.slice(0, 12).map(function(p){ return '<button type="button" class="chip" data-n="'+h(p.name)+'">'+h(p.name)+'</button>'; }).join('')+'</div>' : '')+
    '<label class="check"><input type="checkbox" id="pc"><span>'+h(t('consent'))+'</span></label>'+
    '<button type="button" class="btn-block" id="ps">'+h(t('save'))+'</button>');
  faces.slice(0, 8).forEach(function(f){ $('#nf', s).appendChild(faceEl(f.fileId, f.box)); });
  s.querySelectorAll('#pch .chip').forEach(function(c){ c.onclick = function(){ $('#pn', s).value = c.dataset.n; }; });
  setTimeout(function(){ $('#pn', s).focus(); }, 50);
  $('#ps', s).onclick = function(){
    var nm = $('#pn', s).value.trim(); if (!nm) return;
    var b = $('#ps', s); b.disabled = true;
    var ex = F.people.filter(function(p){ return p.name === nm; })[0];
    (ex ? Promise.resolve(ex) : api('setPerson', {name:nm, 'public':$('#pc', s).checked}).then(function(r){
      if (!r.ok) throw new Error(r.error); var p = {id:r.personId, name:nm, count:0, cover:null, 'public':$('#pc', s).checked, hidden:false, optOut:''}; F.people.push(p); return p; }))
    .then(function(p){ return assign(F, faces, p.id); })
    .then(function(ok){ if (ok){ s.remove(); toast(t('saved')); done(); } else b.disabled = false; })
    .catch(function(e){ b.disabled = false; toast(e.message || t('serverErr')); });
  };
}
function personSheet(F, p, done){
  var mine = F.faces.filter(function(f){ return f.personId === p.id; });
  var s = sheet('<h2 class="sheet-title">'+h(p.name)+'</h2>'+(p.optOut ? '<p class="err">'+h(t('optOutReq'))+': '+h(p.optOut)+'</p>' : '')+
    '<label class="field">'+h(t('pName'))+'<input id="pn" maxlength="30" value="'+h(p.name)+'"></label>'+
    '<label class="check"><input type="checkbox" id="pc"'+(p['public'] ? ' checked' : '')+'><span>'+h(t('consent'))+'</span></label>'+
    '<label class="check"><input type="checkbox" id="ph"'+(p.hidden ? ' checked' : '')+'><span>'+h(t('hide'))+'</span></label>'+
    '<button type="button" class="btn-block" id="ps">'+h(t('save'))+'</button>'+
    '<p class="hint">'+h(t('tapToExclude'))+'</p><div class="faces sm" id="pf"></div>'+
    '<div class="tools"><button type="button" class="pill" id="px">'+h(t('notThis'))+'</button><button type="button" class="pill" id="pv">'+h(t('viewPhotos'))+'</button><span class="sp"></span><button type="button" class="pill" id="pd">'+h(t('del'))+'</button></div>');
  var off = {};
  mine.slice(0, 60).forEach(function(f){ var b = btn('fbtn'); b.appendChild(faceEl(f.fileId, f.box)); b.onclick = function(){ off[f.id] = !off[f.id]; b.classList.toggle('off', off[f.id]); }; $('#pf', s).appendChild(b); });
  $('#ps', s).onclick = function(){ var nm = $('#pn', s).value.trim(); if (!nm) return; this.disabled = true;
    api('setPerson', {personId:p.id, name:nm, 'public':$('#pc', s).checked, hidden:$('#ph', s).checked}).then(function(r){ if (!r.ok) return toast(r.error);
      p.name = nm; p['public'] = $('#pc', s).checked; p.hidden = $('#ph', s).checked; if (!p.hidden) p.optOut = ''; peopleData = null; s.remove(); toast(t('saved')); done(); }); };
  $('#px', s).onclick = function(){ var fs = mine.filter(function(f){ return off[f.id]; }); if (!fs.length) return; assign(F, fs, '-').then(function(){ s.remove(); done(); }); };
  $('#pv', s).onclick = function(){ s.remove(); go('#/person/' + encodeURIComponent(p.id)); };
  $('#pd', s).onclick = function(){ if (!confirm(t('delPersonQ'))) return; api('deletePerson', {personId:p.id}).then(function(){
    F.faces.forEach(function(f){ if (f.personId === p.id) f.personId = ''; }); F.people = F.people.filter(function(x){ return x !== p; }); peopleData = null; s.remove(); done(); }); };
}
var scan = null;
function facesView(){
  var want = view; loading();
  Promise.all([api('faces'), api('media', {})]).then(function(rs){
    if (view !== want) return;
    if (!rs[0].ok){ app.innerHTML = ''; app.appendChild(head(t('faces'), '', true)); app.appendChild(el('p','empty', h(t('needServer')))); return; }
    var F = rs[0], images = (rs[1].media || []).filter(function(m){ return m.kind !== 'video'; });
    drawFaces(F, images);
  }).catch(function(){});
}
function drawFaces(F, images){
  if (view.name !== 'faces') return;
  var scanned = {}; F.faces.forEach(function(f){ scanned[f.fileId] = 1; });
  var todo = images.filter(function(m){ return !scanned[m.fileId]; }).map(function(m){ return m.fileId; });
  app.innerHTML = '';
  app.appendChild(head(t('faces'), '', true));
  app.appendChild(el('div','card note', '<span class="badge">'+ico('shield')+'</span><p>'+h(t('facesNote'))+'</p>'));
  // 분석 진행
  var sc = el('div','card scan'), info = el('p','meta'), bar = el('div','prog','<i></i>'), row = el('div','tools');
  function nFaces(){ return F.faces.filter(function(f){ return f.no > 0; }).length; }
  function upd(){ var d = images.length - todo.length + (scan ? scan.done : 0);
    info.textContent = scan && scan.loading ? t('scanLoading') : t('scanInfo', {n:images.length, d:Math.min(d, images.length), f:nFaces() + (scan ? scan.found : 0)});
    bar.firstChild.style.width = (images.length ? Math.round(100 * Math.min(d, images.length) / images.length) : 0) + '%'; }
  sc.appendChild(info); sc.appendChild(bar); sc.appendChild(row); app.appendChild(sc);
  if (scan) row.appendChild(btn('pill', h(t('scanStop')), function(){ scan.stop = true; this.disabled = true; }));
  else if (todo.length) row.appendChild(btn('pill primary', ico('search') + h(t('scanStart')), function(){ runScan(F, images, todo); }));
  else row.appendChild(el('span','meta', h(t('scanAll'))));
  upd(); if (scan) scan.upd = upd;
  // 이름 있는 사람
  if (F.people.length){
    app.appendChild(el('div','eyebrow','<span class="badge">'+ico('people')+'</span>'+h(t('named'))));
    var pg = el('div','people');
    F.people.forEach(function(p){
      var b = btn('pcard'); b.appendChild(p.cover ? faceEl(p.cover.fileId, p.cover.box) : el('span','face', ico('user')));
      b.appendChild(el('b','', h(p.name))); b.appendChild(el('small','', h(countText({count:p.count})) +
        (!p['public'] ? ' · ' + h(t('privateBadge')) : '') + (p.hidden ? ' · ' + h(t('hiddenBadge')) : '') + (p.optOut ? ' · ⚠' : '')));
      b.onclick = function(){ personSheet(F, p, function(){ drawFaces(F, images); }); };
      pg.appendChild(b);
    });
    app.appendChild(pg);
  }
  var G = groupFaces(F), redraw = function(){ drawFaces(F, images); };
  function groupCard(title, faces, yesLabel, onYes){
    var c = el('div','card fgroup'), off = {};
    c.appendChild(el('div','fg-head', '<b>'+h(title)+'</b><small>'+faces.length+'</small>'));
    var fw = el('div','faces'); faces.slice(0, 24).forEach(function(f){ var b = btn('fbtn'); b.appendChild(faceEl(f.fileId, f.box)); b.onclick = function(){ off[f.id] = !off[f.id]; b.classList.toggle('off', off[f.id]); }; fw.appendChild(b); });
    c.appendChild(fw);
    var tl = el('div','tools'), pick = function(){ return faces.filter(function(f){ return !off[f.id]; }); };
    tl.appendChild(btn('pill primary', h(yesLabel), function(){ var fs = pick(); if (fs.length) onYes(fs); }));
    tl.appendChild(btn('pill', h(t('skip')), function(){ var fs = pick(); if (fs.length) assign(F, fs, '-').then(redraw); }));
    c.appendChild(tl); return c;
  }
  var any = false;
  Object.keys(G.sugg).forEach(function(pid){ var p = personById(F, pid); if (!p) return; any = true;
    app.appendChild(groupCard(t('suggest', {name:p.name}), G.sugg[pid], t('yes'), function(fs){ assign(F, fs, pid).then(redraw); })); });
  if (G.groups.length){ any = true;
    app.appendChild(el('div','eyebrow','<span class="badge">'+ico('people')+'</span>'+h(t('sameFace'))));
    G.groups.slice(0, 12).forEach(function(g){ app.appendChild(groupCard(t('sameFace'), g.f, t('nameIt'), function(fs){ nameSheet(F, fs, redraw); })); });
  }
  if (G.singles.length){ any = true;
    app.appendChild(el('div','eyebrow','<span class="badge">'+ico('user')+'</span>'+h(t('others'))+' · '+G.singles.length));
    var sw = el('div','faces');
    G.singles.slice(0, 60).forEach(function(f){ var b = btn('fbtn'); b.appendChild(faceEl(f.fileId, f.box)); b.onclick = function(){ nameSheet(F, [f], redraw); }; sw.appendChild(b); });
    app.appendChild(sw);
  }
  if (!any && !F.people.length) app.appendChild(el('p','empty', h(t('noFaceYet'))));
  if (F.faces.length){ var z = el('div','tools'); z.style.marginTop = '28px';
    z.appendChild(btn('pill', h(t('clearFaces')), function(){ if (!confirm(t('clearQ'))) return; api('clearFaces').then(function(){ peopleData = null; facesView(); }); })); app.appendChild(z); }
}
function runScan(F, images, todo){
  scan = {stop:false, done:0, found:0, loading:true, upd:function(){}};
  drawFaces(F, images); scan.upd();
  var batch = [], st = scan;
  function save(){ if (!batch.length) return Promise.resolve(); var items = batch; batch = [];
    return api('saveFaces', {items:items}).then(function(){ items.forEach(function(it){ if (!it.faces.length) F.faces.push({fileId:it.fileId, no:0, box:'', desc:'', personId:''});
      it.faces.forEach(function(f, i){ F.faces.push({fileId:it.fileId, no:i+1, box:f.box.map(function(x){ return Math.round(x*10000)/10000; }).join(','), desc:f.desc, personId:''}); }); }); }).catch(function(){}); }
  loadFaceApi().then(function(){
    st.loading = false; st.upd();
    var list = todo.slice();
    return (function next(){
      if (st.stop || !list.length) return save();
      var id = list.shift();
      return preview(id).then(function(u){ return u ? detectFaces(u) : null; }).catch(function(){ return null; }).then(function(fs){
        st.done++; if (fs){ batch.push({fileId:id, faces:fs}); st.found += fs.length; }
        st.upd(); return batch.length >= 6 ? save() : null;
      }).then(next);
    })();
  }).catch(function(){ toast(t('scanFail')); }).then(function(){ scan = null; if (view.name === 'faces') drawFaces(F, images); });
}
function personView(){
  var id = view.id, want = view;
  loadPeople().then(function(ps){
    if (view !== want) return;
    var p = ps.filter(function(x){ return x.id === id; })[0];
    listView('p_' + id, {personId:id}, p ? p.name : t('person'), true, t('empty'), function(){
      var d = el('div','optout'); d.appendChild(btn('linkbtn', h(t('optOutBtn')), function(){
        if (!confirm(t('optOutQ'))) return; api('faceOptOut', {personId:id}).then(function(r){ if (r.ok){ toast(t('optOutDone')); peopleData = null; store(ckey('p_' + id), null); go('#/search'); } }); }));
      app.appendChild(d); });
  });
}
function peopleRow(ps){
  var r = el('div','prow');
  ps.forEach(function(p){ var b = btn('pchip'); b.appendChild(p.cover ? faceEl(p.cover.fileId, p.cover.box) : el('span','face', ico('user')));
    b.appendChild(el('b','', h(p.name))); if (me.level === 'admin' && (!p['public'] || p.hidden)) b.classList.add('priv');
    b.onclick = function(){ go('#/person/' + encodeURIComponent(p.id)); }; r.appendChild(b); });
  return r;
}

/* ── 관리 ── */
function adminView(){
  loading();
  api('members').then(function(j){
    if (view.name !== 'admin') return;
    app.innerHTML = '';
    app.appendChild(head(t('members')));
    var r = el('div','tools'); r.appendChild(btn('pill', ico('sync') + h(t('sync')), function(){ this.disabled = true; var b = this; api('sync').then(function(x){ toast(t('synced',{n:x.added||0})); b.disabled = false; loadHome(true); }); }));
    r.appendChild(btn('pill', ico('people') + h(t('faces')), function(){ go('#/faces'); })); app.appendChild(r);
    var list = (j.members||[]).sort(function(a,b){ return (a.status==='신청중'?0:1) - (b.status==='신청중'?0:1); });
    me.pending = list.filter(function(x){ return x.status === '신청중'; }).length; drawNav();
    if (!list.length) app.appendChild(el('p','empty', h(t('noApply'))));
    list.forEach(function(x){
      var d = el('div','card member'), cls = x.status === '신청중' ? 'pending' : x.status === '승인' ? 'ok' : '';
      d.innerHTML = '<div class="who">'+h(x.name)+' <span class="status '+cls+'">'+h(x.status)+'</span></div><div class="meta">'+h(x.group)+' · '+h(x.email)+(x.bio ? ' · '+h(x.bio) : '')+'</div>';
      var tl = el('div','tools');
      [['승인','approve','pill primary'],['거절','reject','pill'],['차단','block','pill']].forEach(function(s){ tl.appendChild(btn(s[2], h(t(s[1])), function(){ api('setMember', {email:x.email, status:s[0]}).then(adminView); })); });
      tl.appendChild(btn('pill', h(t('del')), function(){ if (confirm(t('delQ'))) api('deleteMember', {email:x.email}).then(adminView); }));
      d.appendChild(tl); app.appendChild(d);
    });
  }).catch(function(){});
}

if (tok) start(); else login();
})();
