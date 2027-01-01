// The closing scene: five maps side by side, each drawing a movement that came before a change.
//
//   narration clock --> share of each walk --> a line growing in its panel
//                   --> the walk told: its map pulls back to the country's border
//                   --> all told: a wider, empty map opens in the middle: "Where will you move?"
//
// All set off together; each arrives as the narration tells of it. Cues, in data/finale.json:
// [told, arrived] for each walk, then when the empty map opens, then when it asks.
var Finale = (function(){
'use strict';
var F = DATA.finale, CUES = F.cues[LANG], ASK = CUES[CUES.length - 1], OPEN = CUES[CUES.length - 2], SILENT_S = 30, TICK_MS = 40, PAD = {top:30, bottom:34, left:46, right:46}, STALL_MS = 4000;
var OUT_S = .4, OUT_MS = 2200, WIDEN_MS = 1200, OUT_PAD = {top:46, bottom:12, left:12, right:12}, START = [[19.4, 43.1], [22, 45.6]], SPECK = .05, SHORT = .15, MIDDLE = 3, GLOBE_SHARE = .96, CLEAR_PX = 6;   // a walk under these shares of its country shows as a dot, or as a line without its names
var box = document.getElementById('end'), row = box.querySelector('.walks');
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
var clip = new Audio(), maps = [], timer = null, began = 0, sound = false, moved = 0, heard = 0, yours = null, unspin = null, asking = false, settle = null;
clip.preload = 'none';

var panels = F.walks.map(function(w){
  var lines = w.line ? [w.line] : DATA.journeys.map(function(j){ return j.line; }), el = document.createElement('figure');
  el.innerHTML = '<div class="m" aria-hidden="true"></div><strong class="land">' + esc(w.land[LANG]) + '</strong><figcaption><b>' + esc(w[LANG][0]) + '</b><small>' + esc(w[LANG][1]) + '</small><span>' + esc(w[LANG][2]) + '</span></figcaption>';
  row.appendChild(el);
  return {el:el, w:w, tracks:lines.map(function(l){ return Trip.measure({line:l}); })};
});
// The reader's own panel, in the middle; the whole of it leads to the planner.
var you = document.createElement('button');
you.type = 'button'; you.className = 'you'; you.dataset.go = 'plan';
you.innerHTML = '<span class="ask"><b>' + L('Where will you move?') + '</b><span class="m" aria-hidden="true"></span><span class="say">' + L('Map your movement') + '</span><small class="cap"><i></i>' + L('Capitals of countries scoring 8 or more out of 10 for state-embedded actors, Global Organized Crime Index 2025') + '</small><small class="to">' + L('Then send it to Google Maps, Apple Maps or another app.') + '</small></span>';
row.insertBefore(you, row.children[MIDDLE]);
function set(features){ return {type:'FeatureCollection', features:features}; }
function feature(type, c, p){ return {type:'Feature', properties:p || {}, geometry:{type:type, coordinates:c}}; }
function open(p, n){
  var b = new maplibregl.LngLatBounds(), ends = p.w.ends && p.w.ends[LANG], l = p.tracks[0].line;
  p.tracks.forEach(function(t){ t.line.forEach(function(c){ b.extend(c); }); });
  if(!p.w.line){ b = new maplibregl.LngLatBounds(START); }          // the heart of Serbia, until its border is shown
  var land = F.countries[Border.ours && p.w.country + '_RS' in F.countries ? p.w.country + '_RS' : p.w.country], share = land && Math.max(b.getEast() - b.getWest(), b.getNorth() - b.getSouth()) / (land.box[1][0] - land.box[0][0]);
  p.land = land; p.speck = share < SPECK; p.short = share < SHORT; p.out = false;
  var m = new maplibregl.Map({
    container:p.el.querySelector('.m'), interactive:false, attributionControl:false, pixelRatio:1, bounds:b, fitBoundsOptions:{padding:ends ? PAD : 10}, fadeDuration:0,
    style:{version:8, projection:{type:'globe'}, glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources:Object.assign({}, BASEMAP.sources, {land:{type:'geojson', buffer:0, data:set(land ? land.lines.map(function(l){ return feature('Polygon', [l]); }).concat((land.border || land.lines.map(function(l){ return l.concat([l[0]]); })).map(function(l){ return feature('LineString', l); }), (land.dashed || []).map(function(l){ return feature('LineString', l, {dashed:true}); })) : [])}, go:{type:'geojson', data:set([])}, ends:{type:'geojson', data:set(ends ? [feature('Point', l[0], {name:ends[0]}), feature('Point', l[l.length - 1], {name:ends[1]})] : [])}}),
      layers:BASEMAP.layers.concat([
        {id:'land', type:'fill', source:'land', filter:['==', ['geometry-type'], 'Polygon'], paint:{'fill-antialias':false, 'fill-color':COLORS.walk, 'fill-opacity':0, 'fill-opacity-transition':{duration:OUT_MS}}},
        {id:'border', type:'line', source:'land', filter:['all', ['==', ['geometry-type'], 'LineString'], ['!', ['has', 'dashed']]], layout:{'line-join':'round'}, paint:{'line-color':'#1d1d1f', 'line-width':1.8, 'line-opacity':0, 'line-opacity-transition':{duration:OUT_MS}}},
        {id:'dashed', type:'line', source:'land', filter:['has', 'dashed'], paint:{'line-color':'#1d1d1f', 'line-width':1.8, 'line-dasharray':[2, 1.6], 'line-opacity':0, 'line-opacity-transition':{duration:OUT_MS}}},
        {id:'case', type:'line', source:'go', filter:['==', ['geometry-type'], 'LineString'], layout:{'line-cap':'round', 'line-join':'round'}, paint:{'line-color':'#fff', 'line-width':ends ? 8 : 4}},
        {id:'go', type:'line', source:'go', filter:['==', ['geometry-type'], 'LineString'], layout:{'line-cap':'round', 'line-join':'round'}, paint:{'line-color':COLORS.walk, 'line-width':ends ? 5 : 2.2}},
        {id:'ends', type:'circle', source:'ends', paint:{'circle-radius':5, 'circle-color':'#fff', 'circle-stroke-color':'#1d1d1f', 'circle-stroke-width':2}},
        {id:'head', type:'circle', source:'go', filter:['==', ['geometry-type'], 'Point'], paint:{'circle-radius':ends ? 9 : 3.5, 'circle-color':COLORS.walk, 'circle-stroke-color':'#fff', 'circle-stroke-width':ends ? 3 : 1}},
        {id:'names', type:'symbol', source:'ends', layout:{'text-field':['get', 'name'], 'text-font':['Noto Sans Bold'], 'text-size':13, 'text-variable-anchor':['top', 'bottom', 'left', 'right'], 'text-radial-offset':.9, 'text-justify':'auto'}, paint:{'text-color':'#1d1d1f', 'text-halo-color':'#fff', 'text-halo-width':2}}
      ])}
  });
  m.on('load', function(){ m.ready = true; paint(p, n, now()); });
  maps[n] = m;
}
// The walk is told: pull back until the border of its country is in view.
function country(p, n, ms){
  var m = maps[n];
  m.fitBounds(p.land.box, {padding:OUT_PAD, duration:calm ? 0 : ms, essential:true});
  if(p.out){ return; }
  p.out = true;
  p.el.classList.add('out');
  m.setPaintProperty('land', 'fill-opacity', .1);
  ['border', 'dashed'].forEach(function(id){ m.setPaintProperty(id, 'line-opacity', 1); });
  if(p.w.ends){ m.setPaintProperty('go', 'line-width', 3); m.setPaintProperty('case', 'line-width', 5); }
  m.setPaintProperty('ends', 'circle-radius', p.speck ? 6 : p.short ? 0 : 3.5);
  if(p.short){ m.setLayoutProperty('names', 'visibility', 'none'); m.setPaintProperty('ends', 'circle-stroke-width', p.speck ? 2 : 0); }
  if(p.speck){ m.setPaintProperty('ends', 'circle-color', COLORS.walk); m.setPaintProperty('ends', 'circle-stroke-color', '#fff'); }
}
// The empty map pushes the others aside; once they are narrower, each fits its scene again.
function ask(){
  asking = true;
  box.classList.add('asking');
  yours = new maplibregl.Map({container:you.querySelector('.m'), interactive:false, attributionControl:false, pixelRatio:1, fadeDuration:0,
    style:{version:8, projection:{type:'globe'}, sources:Object.assign({ideas:{type:'geojson', data:set([].concat.apply([], Globe.ideas.map(function(i){ return i.lines.map(function(l){ return feature('LineString', l); }); })))}, capitals:{type:'geojson', data:Capitals.source(true)}}, BASEMAP.sources),
      layers:BASEMAP.layers.concat([{id:'ideas', type:'line', source:'ideas', paint:{'line-color':COLORS.walk, 'line-width':2}}], Capitals.layers(false))}});
  Globe.labels(yours);
  settle = setTimeout(function(){
    panels.forEach(function(p, n){ if(p.out){ country(p, n, 600); } });
    yours.resize(); unspin = Globe.spin(yours, room);
    show(you);
  }, calm ? 0 : WIDEN_MS);
}
// The globe fills the panel, then makes room between the words once they appear.
function room(){
  var box = you.getBoundingClientRect(), top = box.top, foot = box.bottom;
  if(you.classList.contains('now')){ top = you.querySelector('b').getBoundingClientRect().bottom + CLEAR_PX; foot = you.querySelector('.say').getBoundingClientRect().top - CLEAR_PX; }
  return {wide:Math.min(box.width, foot - top) * GLOBE_SHARE, dy:(top + foot - box.top - box.bottom) / 2};
}
function show(el){ el.scrollIntoView({block:'nearest', behavior:calm ? 'auto' : 'smooth'}); }      // phones: the panels are taller than the screen
function now(){ return calm ? Infinity : sound ? clip.currentTime : (performance.now() - began) / 1000 * ASK / SILENT_S; }
function paint(p, n, at){
  var share = Math.max(0, Math.min(1, at / CUES[n][1])), out = [];
  var told = at >= CUES[n][0] && at < (CUES[n + 1][0] || CUES[n + 1]);
  if(told && !p.el.classList.contains('told')){ show(p.el); }
  p.el.classList.toggle('told', told);
  p.el.classList.toggle('there', share >= 1);
  if(p.land && maps[n] && maps[n].ready && !p.out && at >= CUES[n][1] + OUT_S){ country(p, n, OUT_MS); }
  if(!maps[n] || !maps[n].ready || p.drawn === share){ return; }
  p.drawn = share;
  p.tracks.forEach(function(t){
    var l = Trip.part(t, share);
    if(l.length > 1){ out.push(feature('LineString', l)); }
    if(share > 0 && share < 1){ out.push(feature('Point', l[l.length - 1])); }
  });
  maps[n].getSource('go').setData(set(out));
}
function tick(){
  var at = now(), t = performance.now();
  // No sound (blocked, or a slow line): go on without it, from the same moment.
  if(sound){
    if(clip.currentTime !== heard){ heard = clip.currentTime; moved = t; }
    else if(clip.ended){ at = Infinity; }
    else if(t - moved > STALL_MS){ sound = false; clip.pause(); began = t - heard / ASK * SILENT_S * 1000; }
  }
  panels.forEach(function(p, n){ paint(p, n, at); });
  if(at >= OPEN && !asking){ ask(); }
  you.classList.toggle('now', at >= ASK);
  if(at === Infinity || !sound && at > ASK + 2){ clearInterval(timer); timer = null; panels.forEach(function(p, n){ p.el.classList.remove('told'); }); }
}

return {
  // voice: read the closing words aloud
  open:function(voice){
    box.hidden = false;
    sound = voice && !calm; began = moved = performance.now(); heard = 0;
    panels.forEach(function(p, n){ p.drawn = null; p.el.classList.remove('out'); if(!maps[n]){ open(p, n); } });
    if(voice){
      if(!clip.src){ clip.src = 'audio/' + LANG + '/finale.mp3?v=' + F.clip[LANG]; }
      clip.currentTime = 0;
      clip.play().catch(function(){ if(sound){ sound = false; began = performance.now(); } });
    }
    clearInterval(timer);
    timer = setInterval(tick, TICK_MS);
  },
  close:function(){
    box.hidden = true;
    clip.pause();
    clearTimeout(settle);
    box.classList.remove('asking'); you.classList.remove('now'); asking = false;
    if(unspin){ unspin(); unspin = null; }
    if(yours){ yours.remove(); yours = null; }
    clearInterval(timer); timer = null;
    maps.forEach(function(m){ m.remove(); });                  // phones allow only a few maps at once
    maps = [];
  }
};
})();
