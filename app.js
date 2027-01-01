// Ties the clock to the map, the timeline, the panels and the media feed.
(function(){
'use strict';
var $ = function(s){ return document.querySelector(s); };
var STEPS = DATA.steps, JS = DATA.journeys, MEDIA = DATA.media;
var LIVE_VIDEOS = 2, STALL_S = 6, TICK_MS = 50, BUILT = 0.999, BEYOND = 'hu', REFIT_MS = 250, KIND = {rail:'#0a7d4b', event:'#1d1d1f', walk:COLORS.walk, bike:COLORS.bike, run:COLORS.run};
var t = 0, playing = false, last = 0, stepNow = -1, following = true, drawnAt = 0, railDay = null, shownMedia = -1, shotNow = '', openJ = null;

translatePage();
document.title = L(document.title);
document.querySelectorAll('.lang').forEach(function(b){ b.textContent = LANG === 'sr' ? 'English' : 'Srpski'; b.onclick = function(ev){ ev.stopPropagation(); setLang(LANG === 'sr' ? 'en' : 'sr'); }; });

// --- Words -------------------------------------------------------------------
function fmt(ms, o){ return new Intl.DateTimeFormat(LOCALE, Object.assign({timeZone:'UTC'}, o)).format(ms); }
function fullDay(ms){ return fmt(ms, {day:'numeric', month:'long', year:'numeric'}); }
function monthYear(ms){ return fmt(ms, {month:'short', year:'numeric'}); }
function dayOf(s){ return Date.parse(s + 'T00:00:00Z'); }
function num(n){ return Math.round(n).toLocaleString(LOCALE); }
function span(a, b){ return new Intl.DateTimeFormat(LOCALE, {timeZone:'UTC', day:'numeric', month:'short', year:'numeric'}).formatRange(a, b); }
function sources(list){ return '<ul class="src">' + list.map(function(s){ return '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(LANG === 'sr' && s[0].indexOf('Wikipedia') ? s[0].split(':')[0] : s[0]) + '</a></li>'; }).join('') + '</ul>'; }
function ends(j){ return town(j.stops[0].n) + ' → ' + town(j.stops[j.stops.length - 1].n); }

// --- Media ---------------------------------------------------------------------
function credit(m){ return (m.type === 'yt' ? 'YouTube: ' : L('Photo: ')) + '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.by) + '</a>' + (m.type === 'photo' ? ', ' + esc(m.lic) : ''); }
function when(m){ return m.date.length === 10 ? fullDay(m.day) : m.date; }
function embed(m, go){ return '<iframe title="' + esc(m.cap) + '" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/' + m.src + '?rel=0' + (go ? '&autoplay=1' : '') + '"></iframe>'; }
function entry(m){
  var d = document.createElement('div');
  d.className = 'entry'; d.dataset.n = m.n;
  d.innerHTML = '<div class="media">' + (m.type === 'photo' ? '<button type="button" class="pic"><img loading="lazy" alt="' + esc(m.cap) + '" src="' + m.src + '" width="' + m.w + '" height="' + m.h + '" style="height:auto"></button>' : embed(m)) + '</div>'
    + '<p>' + esc(m.cap) + '</p><small>' + esc(town(m.place)) + ', ' + when(m) + ' · ' + credit(m) + '</small>';
  return d;
}
var past = $('#past'), SCROLLED = 60;
// The picture at the top of the panel, for the map's dashed line: this stop's newest, or whichever the reader scrolled to.
view.beside(function(){
  var panel = $('#feed').getBoundingClientRect();
  if(!panel.width || panel.right > $('#map').getBoundingClientRect().left + 2){ return null; }
  var top = Array.prototype.find.call(past.children, function(e){ var b = e.firstChild.getBoundingClientRect(); return (b.top + b.bottom) / 2 > panel.top; });
  if(!top || STEPS[Math.max(0, stepNow)].all){ return {m:null}; }
  var m = MEDIA[+top.dataset.n], now = STEPS[Math.max(0, stepNow)].id;
  return {m:m.step === now || $('#feed').scrollTop > SCROLLED ? m : null, box:top.firstChild.getBoundingClientRect()};
});
$('#feed').addEventListener('scroll', function(){ view.tie(); });
function feed(){
  var c = 0;
  while(c < MEDIA.length && MEDIA[c].at <= t){ c++; }
  var s = STEPS[Trip.at(t).i], newest = c && MEDIA[c - 1].step === s.id ? MEDIA[c - 1] : null;
  view.media(s.all ? [] : MEDIA.slice(0, c), newest, openMedia);   // the closing stop shows routes alone
  if(c === shownMedia){ return; }
  if(c < shownMedia){ past.textContent = ''; shownMedia = 0; }
  for(var n = Math.max(0, shownMedia); n < c; n++){ past.prepend(entry(MEDIA[n])); }
  shownMedia = c;
  view.tie();
  // Players are heavy: only the newest few stay loaded, unless one is in use.
  Array.prototype.slice.call(past.querySelectorAll('iframe')).slice(LIVE_VIDEOS).forEach(function(f){
    if(f === document.activeElement){ return; }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'load'; b.textContent = '▶ ' + L('Load the video');
    f.replaceWith(b);
  });
}
past.addEventListener('click', function(ev){
  var e = ev.target.closest('.entry'), b = ev.target.closest('button');
  if(!b){ return; }
  if(b.className === 'load'){ setPlay(false); b.outerHTML = embed(MEDIA[e.dataset.n], true); return; }
  openMedia(+e.dataset.n);
});
// A click inside a YouTube frame only shows as the window losing focus to it: pause the story.
window.addEventListener('blur', function(){ setTimeout(function(){ if(document.activeElement && document.activeElement.tagName === 'IFRAME'){ setPlay(false); } }, 0); });

var box = $('#box'), boxAt = 0;
function openMedia(n){
  setPlay(false);
  boxAt = Math.max(0, Math.min(MEDIA.length - 1, n));
  var m = MEDIA[boxAt];
  box.querySelector('.view').innerHTML = m.type === 'photo' ? '<img alt="' + esc(m.cap) + '" src="' + m.src + '">' : embed(m, true);
  box.querySelector('p').innerHTML = esc(m.cap) + ' · ' + esc(town(m.place)) + ', ' + when(m) + ' · ' + credit(m);
  if(!box.open){ box.showModal(); }
}
box.addEventListener('click', function(ev){ var g = ev.target.dataset.go; if(ev.target === box || g === '0'){ return box.close(); } if(g){ openMedia(boxAt + (+g)); } });
box.addEventListener('close', function(){ box.querySelector('.view').innerHTML = ''; });
box.addEventListener('keydown', function(ev){ ev.stopPropagation(); if(ev.key === 'ArrowRight'){ openMedia(boxAt + 1); } if(ev.key === 'ArrowLeft'){ openMedia(boxAt - 1); } });

// --- Panels ------------------------------------------------------------------
function row(j, cls){
  return '<button type="button" class="j ' + (cls || '') + '" data-j="' + j.id + '" style="--c:' + COLORS[j.mode] + '">' + icon(j.mode) + '<b>' + esc(j.title) + '</b><small>'
    + (j.guessed ? L('until {day}, start estimated', {day:fullDay(dayOf(j.end))}) : span(dayOf(j.start), dayOf(j.end))) + ' · ' + L('about {km} km', {km:num(j.km)}) + '</small></button>';
}
function detail(j){
  return '<div class="detail" style="--c:' + COLORS[j.mode] + '">' + esc(j.people) + '. ' + esc(L(j.goal)) + '.<ol>' + j.stops.map(function(s){
    return '<li' + (s.g ? ' class="g"' : '') + '>' + esc(town(s.n)) + (s.d ? ', ' + fmt(dayOf(s.d), {day:'numeric', month:'short'}) : '') + (s.g ? ' (' + L('our guess') + ')' : '') + '</li>'; }).join('')
    + '</ol>' + L('Route known from: {basis}', {basis:L(j.basis)}) + sources(j.src) + '</div>';
}
function story(){
  var s = STEPS[stepNow];
  $('#story').innerHTML = '<div class="when">' + (s.intro ? L('In half a minute') : L('Stop {n} of {all}', {n:stepNow, all:STEPS.length - 1})) + ' · ' + (s.all ? span(FIRST_DAY, LAST_DAY) : span(s.t0, s.t1)) + '</div><h2>' + esc(s.title) + '</h2><p class="say">' + esc(s.text) + '</p>'
    + (s.id === Trains.STOP ? '<div id="trains"></div>' : '') + (s.id === Votes.STOP ? '<div id="votes"></div>' : '')
    + (s.id === PROTEST_STOP ? '<p class="note key"><i class="k-protest"></i>' + L('Towns with a protest by the date shown. Not a full list.') + '</p>' : '')
    + s.js.map(function(j){ return row(j, j.id === openJ ? 'on' : '') + (j.id === openJ ? detail(j) : ''); }).join('') + (s.all ? '<p class="move"><button type="button" class="go">' + L('Map your movement') + '</button></p>' : '') + sources(s.src);
  Trains.stop(s.id, playing);
  Votes.stop(s.id);
}
function rows(){
  $('#rows').innerHTML = STEPS.filter(function(s){ return s.js.length; }).map(function(s){
    return '<h3>' + esc(s.title) + '</h3>' + s.js.map(function(j){ return row(j, j.id === openJ ? 'on' : '') + (j.id === openJ ? detail(j) : ''); }).join(''); }).join('');
}
function choose(id, jump){
  openJ = openJ === id && !jump ? null : id;
  rows();
  if(jump && openJ){ goStep(STEPS.findIndex(function(s){ return s.journeys.indexOf(id) >= 0; })); }
  story();
  var d = openJ && document.querySelector('#rows .j.on');
  if(d && jump){ d.scrollIntoView({block:'start'}); }
}
$('#panel').addEventListener('click', function(ev){
  var b = ev.target.closest('.j');
  if(!b){ return; }
  var inList = $('#list').contains(b), opening = openJ !== b.dataset.j;
  choose(b.dataset.j, inList && opening);
  if(!opening){ return; }
  var d = document.querySelector((inList ? '#rows' : '#story') + ' .detail');
  if(d){ d.scrollIntoView({block:'nearest'}); }
});
function tab(name){
  document.querySelectorAll('#tabs [data-tab]').forEach(function(b){ b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
  document.querySelectorAll('#panel .tab').forEach(function(p){ p.hidden = p.id !== name; });
  document.body.classList.toggle('t-feed', name === 'feed');
  AddForm.open(name === 'add');
  Plan.open(name === 'plan');
}
$('#tabs').addEventListener('click', function(ev){ var b = ev.target.closest('[data-tab]'); if(!b){ return; } tab(b.dataset.tab); if(b.dataset.tab === 'add' && ev.isTrusted){ setPlay(false); } });   // the opening demo's own clicks don't pause
SEARCH.box({mount:$('#search'), placeholder:L('Search towns, universities, rallies'), none:L('Nothing found'), items:function(){
  return STEPS.map(function(s, i){ return {kind:L('Stop'), title:s.title, text:s.text, pick:function(){ tab('story'); goStep(i); }}; })
    .concat(JS.map(function(j){ return {kind:L('Journey'), title:j.title, text:j.people + '. ' + L(j.goal) + '. ' + j.stops.map(function(s){ return town(s.n); }).join(', '), pick:function(){ choose(j.id, true); }}; }));
}});

// --- Layers ------------------------------------------------------------------
document.querySelectorAll('[data-layer]').forEach(function(c){ c.onchange = function(){ view.show(c.dataset.layer, c.checked); redrawAll(); }; });
document.querySelectorAll('[data-mode]').forEach(function(b){ b.onclick = function(){ var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); view.mode(b.dataset.mode, on); redrawAll(); }; });
$('#base').onchange = function(ev){ view.base(ev.target.value); };

// --- The moment on the map -----------------------------------------------------
var OPENING = 'open1', signNow = '';
var PROTEST_STOP = 'blockades', protestsNow = 0, NAMES_AT = .55;      // NAMES_AT: share of the election stop at which the narration turns to the towns in purple
var FIRST_DAY = Math.min.apply(null, JS.map(function(j){ return j.t0; })), LAST_DAY = Math.max.apply(null, JS.map(function(j){ return dayOf(j.end); }));
function earlier(i){ return STEPS.slice(0, i).reduce(function(a, s){ return a.concat(s.js); }, []); }
// The yellow line reaches Novi Sad before the section opens: the label says so, until it does.
function sign(a){
  var id = STEPS[a.i].id, opens = STEPS.filter(function(s){ return s.id === OPENING; })[0].t0;
  var first = DATA.rail.filter(function(r){ return r.id === 'bg-ns'; })[0];
  var kind = $('[data-layer=rail]').checked ? id === OPENING ? 'open' : a.date < opens && Trip.built(first, a.date) >= BUILT ? 'works' : '' : '';
  if(kind === signNow){ return; }
  signNow = kind;
  if(kind === 'open'){ view.sign(kind, L('Open'), L('Since {day}', {day:fullDay(opens)})); }
  else { view.sign(kind, L('Still under construction'), L('Opens {day}', {day:fullDay(opens)})); }
}
// Towns with a protest so far, at the stop where the blockades spread; their names again on the election map.
function protests(a){
  var id = STEPS[a.i].id, list = id === PROTEST_STOP ? DATA.protests.filter(function(x){ return dayOf(x.date) <= a.date; }) : [];
  view.winter(id === Votes.STOP && a.f >= NAMES_AT);
  if(list.length === protestsNow){ return; }
  protestsNow = list.length;
  view.protests(list);
}
function rail(a){
  var key = Math.floor(a.date / Trip.DAY_MS), s = STEPS[a.i];
  if(key === railDay){ return; }
  railDay = key;
  view.rail(DATA.rail.reduce(function(out, r){
    var state = s.rail[r.id], share = Trip.built(r, a.date);
    if(share >= BUILT){ share = 1; }
    if(!state){ return out; }
    if(state === 'open'){ return out.concat({line:r.line, state:'open'}); }
    if(share < 1){ out.push({line:r.line, state:'plan'}); }
    return share > 0 ? out.concat({line:Trip.part(r, share), state:'built', growing:share < 1}) : out;
  }, []));
}
function draw(force){
  var a = Trip.at(t), s = STEPS[a.i], changed = a.i !== stepNow, shot = Trip.shot(a), cut = shot.key !== shotNow;
  shotNow = shot.key;
  if(changed){
    stepNow = a.i; railDay = null; stage();
    view.stop(s, s.all ? [] : earlier(a.i));
    if(s.journeys.indexOf(openJ) < 0){ openJ = null; rows(); }
    story();
    history.replaceState(null, '', '#' + s.id);
  }
  var parts = (s.all ? JS : s.js).map(function(j){
    var k = Trip.km(j, a), sp = Trip.spot(j, k);
    return {j:j, km:k, p:sp.p, line:sp.line, moving:k > 0 && k < j.km};
  });
  view.draw(parts, s.all);
  if(changed || cut){ view.beyond(s.id === Trains.STOP && shot.rail && shot.rail.some(function(r){ return r.id === BEYOND; })); }
  rail(a);
  protests(a);
  sign(a);
  Trains.opening(s.id, t - s.from);
  feed();
  var done = s.all ? [] : earlier(a.i), km = done.reduce(function(x, j){ return x + j.km; }, 0) + parts.reduce(function(x, p){ return x + p.km; }, 0), n = done.length + parts.filter(function(p){ return p.km > 0; }).length;
  var last = s.id === Trains.STOP;                   // there the date box shows the trains' clock
  if(!last){ $('#hud .date').textContent = s.all ? s.title : fullDay(a.date); }
  if(!last){ $('#hud .sums').textContent = n ? L('{n} journeys, {km} km so far', {n:n, km:num(km)}) : L('Before the journeys'); }
  $('#now').innerHTML = s.all ? '' : parts.map(function(p){ return '<div style="--c:' + COLORS[p.j.mode] + '"><i></i><span>' + esc(ends(p.j)) + '</span><b>' + num(p.km) + ' km</b></div>'; }).join('');
  Intro.show(s.intro && playing ? t - s.from - Trip.VOICE_LEAD_S : null);
  $('#tip').textContent = s.title;
  if((changed || cut) && following){ view.frame(s, shot); }        // after the date box has its new height
  chart();
}
function redrawAll(){ stepNow = -1; railDay = null; var f = following; following = false; draw(); following = f; }

// --- Timeline ------------------------------------------------------------------
//  | date labels                         |
//  | one block per stop, its journeys as |
//  | bars by mode; the line is "now"     |
var cv = $('#chart');
function chart(){
  var w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
  if(!w || !h){ return; }
  if(cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)){ cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  var g = cv.getContext('2d'), TOP = 16, free = 0, said = '';
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  g.font = '11px sans-serif'; g.textBaseline = 'top';
  STEPS.forEach(function(s, i){
    var x = s.from / Trip.total * w, ww = s.dur / Trip.total * w - 2, H = h - TOP;
    g.fillStyle = i === stepNow ? '#ffe9a8' : '#eceef1';
    g.fillRect(x, TOP, ww, H);
    g.fillStyle = KIND[s.kind];
    g.fillRect(x, TOP, ww, 4);
    var bh = Math.min(8, (H - 10) / Math.max(1, s.js.length));
    s.js.forEach(function(j, n){
      var p = s.parts[Trip.partOf(s, j)], many = s.parts.length > 1, from = many ? p.from : 0, wide = many ? p.to - p.from : 1;
      var a = from + (j.t0 - p.t0) / Trip.DAY_MS * DATA.dayH / p.hours * wide, b = a + j.anchors[j.anchors.length - 1][0] / p.hours * wide;
      g.fillStyle = COLORS[j.mode];
      g.fillRect(x + 3 + a * (ww - 6), TOP + 7 + n * bh, Math.max(2, (b - a) * (ww - 6)), Math.max(1, bh - 1.5));
    });
    var label = monthYear(s.t0), lw = g.measureText(label).width;
    if(!s.intro && label !== said && x >= free && x + lw <= w){ said = label; g.fillStyle = '#333'; g.fillText(label, x, 2); free = x + lw + 8; }
  });
  g.fillStyle = '#111';
  g.fillRect(t / Trip.total * w - 1, TOP - 4, 2.5, h);
  cv.setAttribute('aria-valuemin', 1); cv.setAttribute('aria-valuemax', STEPS.length); cv.setAttribute('aria-valuenow', stepNow + 1);
  cv.setAttribute('aria-valuetext', STEPS[Math.max(0, stepNow)].title);
}
var grabbed = false;
function scrub(ev){ var b = cv.getBoundingClientRect(); follow(true); t = Math.max(0, Math.min(Trip.total - 0.01, (ev.clientX - b.left) / b.width * Trip.total)); draw(); }
cv.addEventListener('pointerdown', function(ev){ cv.setPointerCapture(ev.pointerId); grabbed = true; setPlay(false); scrub(ev); });
cv.addEventListener('pointermove', function(ev){ if(grabbed){ scrub(ev); } });
['pointerup', 'pointercancel'].forEach(function(e){ cv.addEventListener(e, function(){ grabbed = false; }); });

// --- Playing ---------------------------------------------------------------------
var rate = dock.speed($('#play'), 1, {demo:false});
function setPlay(on){
  if(on === playing){ return; }
  if(on && t >= Trip.total - 0.05){ t = 0; }
  playing = on;
  stage();
  if(!on){ Intro.show(null); }
  if(on){ Trains.stop(STEPS[Math.max(0, stepNow)].id, true); }
  voice();
  $('#play').textContent = on ? '⏸ ' + L('Pause') : '▶ ' + L('Play');
  if(on){ last = performance.now(); requestAnimationFrame(tick); }
}
// While the opening plays, the map has the whole window. The panels, and the demo that points them out, come with the story.
var DEMO_WAIT_MS = 1200, shown = false;
function stage(){
  var s = STEPS[Math.max(0, stepNow)], on = playing && s.intro;
  if(document.body.classList.contains('opening') !== on){
    document.body.classList.toggle('opening', on);
    window.dispatchEvent(new Event('resize'));
  }
  if(playing && !s.intro && !shown){ shown = true; setTimeout(function(){ dock.demo(); }, DEMO_WAIT_MS); }
}
function tick(now){
  if(!playing){ return; }
  t += Math.min(0.25, (now - last) / 1000) * rate();
  last = now;
  var s = STEPS[Math.max(0, stepNow)], end = s.from + s.dur;
  if(t >= end && speaking(now)){ t = end - 0.001; }      // the voice is behind, at high speed or on a slow line: wait for it
  if(t >= Trip.total){ t = Trip.total; draw(); setPlay(false); Trains.now(); clip.pause(); Finale.open(narrOn); return; }
  if(now - drawnAt >= TICK_MS){ drawnAt = now; var was = stepNow; draw(); if(stepNow !== was){ voice(); } }
  requestAnimationFrame(tick);
}
// --- Narration: each stop's text, read aloud --------------------------------------------
// The clip runs beside the clock: second n of the clip is second VOICE_LEAD_S + n of the stop.
var clip = new Audio(), clipOf = '', narrOn = true, heardAt = 0, heardTo = 0, wait = null;
clip.preload = 'auto';
try { narrOn = localStorage.getItem('ssj-narr') !== 'off'; } catch(e){}
function voice(){
  var s = STEPS[Math.max(0, Trip.at(t).i)], at = t - s.from - Trip.VOICE_LEAD_S;
  clearTimeout(wait);
  if(!playing || !narrOn || !s.said || at >= s.said - 0.3){ clip.pause(); return; }
  if(clipOf !== s.id){ clip.src = 'audio/' + LANG + '/' + s.id + '.mp3?v=' + s.clip[LANG]; clipOf = s.id; }
  if(at < 0){ clip.pause(); wait = setTimeout(voice, Math.max(40, -at * 1000 / rate())); return; }
  clip.playbackRate = Math.max(0.5, Math.min(2, rate()));
  clip.currentTime = Math.max(0, at);
  heardAt = performance.now(); heardTo = -1;
  var go = clip.play();
  if(go){ go.catch(function(){}); }
}
function speaking(now){
  if(!narrOn || clip.paused || clip.ended || clipOf !== STEPS[stepNow].id){ return false; }
  if(clip.currentTime !== heardTo){ heardTo = clip.currentTime; heardAt = now; }
  return now - heardAt < STALL_S * 1000;
}
$('#speed').addEventListener('click', function(){ clip.playbackRate = Math.max(0.5, Math.min(2, rate())); });
$('#narr').onclick = function(){ narrOn = !narrOn; try { localStorage.setItem('ssj-narr', narrOn ? 'on' : 'off'); } catch(e){} $('#narr').setAttribute('aria-pressed', String(narrOn)); voice(); };
$('#narr').setAttribute('aria-pressed', String(narrOn));

function goStep(i){ i = Math.max(0, Math.min(STEPS.length - 1, i)); follow(true); t = Trip.start(i) + 0.001; stepNow = -1; draw(); voice(); }
function follow(on){ if(on && !following){ following = true; view.frame(STEPS[Math.max(0, stepNow)], Trip.shot(Trip.at(t))); } following = on; $('#follow').hidden = on; }
view.hands(function(){ follow(false); });
$('#follow').onclick = function(){ follow(true); };
$('#play').onclick = function(){ setPlay(!playing); };
$('#back').onclick = function(){ goStep(Trip.at(t).f > 0.15 ? stepNow : stepNow - 1); };
$('#next').onclick = function(){ goStep(stepNow + 1); };
$('#restart').onclick = function(){ goStep(0); setPlay(true); };
document.addEventListener('keydown', function(ev){
  if(/INPUT|TEXTAREA|SELECT|BUTTON/.test(ev.target.tagName) || document.getElementById('tour-say') && document.getElementById('tour-say').style.display !== 'none' || !$('#splash').hidden){ return; }
  if(ev.key === ' '){ ev.preventDefault(); setPlay(!playing); }
  if(ev.key === 'ArrowRight'){ ev.preventDefault(); goStep(stepNow + 1); }
  if(ev.key === 'ArrowLeft'){ ev.preventDefault(); goStep(stepNow - 1); }
});

// The planner has no tab: the end screen and the last stop lead to it.
function move(){ setPlay(false); if(STEPS[stepNow].intro){ goStep(1); } follow(false); document.body.classList.remove('no-right'); tab('plan'); Plan.world(); }
$('#story').addEventListener('click', function(ev){ if(ev.target.closest('.move button')){ move(); } });

Intro.on(function(what){ if(what === 'plan'){ move(); } else { goStep(1); } });
view.asked(move);

// --- Splash, end, tutorial ----------------------------------------------------------
var CHAPTERS = ['line', 'collapse', 'walk1', 'final'];
var TOUR = [
  {at:'#play', say:'Play the story here. The button beside it changes the speed.'},
  {at:'#chart', say:'Each block is a stop; the bars inside are its journeys. Drag to any moment.'},
  {at:'#hud', say:'The date, and how far each group has come.'},
  {at:'#feed', say:'Photos and videos appear here as the journeys pass them.'},
  {at:'[data-tab="list"]', say:'Every journey, with its route and sources. You can search them.', click:true, act:function(){ tab('list'); }},
  {at:'[data-tab="layers"]', say:'Switch walks, rides, the railway or the background on and off.', click:true, act:function(){ tab('layers'); }},
  {at:'[data-tab="add"]', say:'Know a journey we missed? Draw it here.', click:true, act:function(){ tab('add'); }}
];
function tour(){ setPlay(false); Tour.start(TOUR, {seen:'serbia-student-journeys-tour', done:function(){ tab('story'); }}); }
$('#tourBtn').onclick = tour;
$('#spN').textContent = JS.length;
$('.spCh').innerHTML = CHAPTERS.map(function(id){ var s = STEPS.filter(function(x){ return x.id === id; })[0]; return '<button type="button" data-ch="' + id + '"><small>' + monthYear(s.t0) + '</small>' + esc(s.title) + '</button>'; }).join('');
$('#splash').addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b){ return; }
  $('#splash').hidden = true;
  if(b.dataset.ch){ goStep(STEPS.findIndex(function(s){ return s.id === b.dataset.ch; })); setPlay(true); }
  if(b.dataset.go === 'play'){ $('#play').click(); }
  if(b.dataset.go === 'explore'){ goStep(1); }
  if(b.dataset.go === 'tour'){ goStep(1); tour(); }
});
var kmAll = JS.reduce(function(a, j){ return a + j.km; }, 0);
$('#end .pts').innerHTML = [['16', 'people killed by the canopy'], [String(JS.length), 'journeys on this map'], [num(kmAll) + ' km', 'of road between them, as reconstructed'],
  ['68.89%', 'turnout on 25 October 2026'], ['53.69%', 'of votes for the Student List'], ['140', 'of 250 seats in parliament']].map(function(x){ return '<div><div class="n">' + x[0] + '</div><div class="t">' + L(x[1]) + '</div></div>'; }).join('');
$('#end').addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b){ return; }
  Finale.close();
  if(b.dataset.go === 'again'){ goStep(0); setPlay(true); }
  if(b.dataset.go === 'add'){ tab('add'); setPlay(false); }
  if(b.dataset.go === 'plan'){ move(); }
});

// --- Start ------------------------------------------------------------------------
dock.panel({id:'feed', side:'left', width:'33.333vw', bottom:'0px'});
dock.panel({id:'panel', side:'right', width:390, bottom:'0px'});
dock.strip({id:'strip', prop:'--strip', min:96, max:0.5, play:$('#play'), slim:88});
// A map that changes size (a panel opened, shut or dragged) drops its camera move: fit the scene again once it rests.
var refit = null;
view.resized(function(){
  clearTimeout(refit);
  refit = setTimeout(function(){ if(following && stepNow >= 0){ view.frame(STEPS[stepNow], Trip.shot(Trip.at(t))); } }, REFIT_MS);
});
// The date and distances head the right panel. They float on the map where that panel is hidden or below it (phones).
var roomy = matchMedia('(min-width:701px) and (min-height:501px)');
function seat(){
  var home = roomy.matches && !document.body.classList.contains('no-right') && !document.body.classList.contains('opening') ? $('#head') : $('#map'), hud = $('#hud');
  if(hud.parentNode !== home){ home.prepend(hud); }
}
seat();
window.addEventListener('resize', function(){ seat(); view.size(); chart(); });
rows();
var first = STEPS.findIndex(function(s){ return s.id === location.hash.slice(1); });
if(first > 0){ $('#splash').hidden = true; }
// #end opens the closing scene.
if(location.hash === '#end'){ first = STEPS.length - 1; $('#splash').hidden = true; view.ready(function(){ goStep(first); Finale.open(narrOn); }); }
else { view.ready(function(){ goStep(Math.max(0, first)); }); }
})();
