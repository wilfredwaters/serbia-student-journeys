// The closing scene: five maps side by side, each drawing a movement that came before a change.
//
//   narration clock --> share of each walk --> a line growing in its panel --> "Where will you move?"
//
// All set off together; each arrives as the narration tells of it (cues in data/finale.json).
var Finale = (function(){
'use strict';
var F = DATA.finale, CUES = F.cues[LANG], ASK = CUES[CUES.length - 1], SILENT_S = 24, TICK_MS = 40, PAD = {top:30, bottom:34, left:46, right:46}, STALL_MS = 4000;
var box = document.getElementById('end'), row = box.querySelector('.walks'), cta = box.querySelector('.cta');
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
var clip = new Audio(), maps = [], timer = null, began = 0, sound = false, moved = 0, heard = 0;
clip.preload = 'none';

var panels = F.walks.map(function(w){
  var lines = w.line ? [w.line] : DATA.journeys.map(function(j){ return j.line; }), el = document.createElement('figure');
  el.innerHTML = '<div class="m" aria-hidden="true"></div><figcaption><b>' + esc(w[LANG][0]) + '</b><small>' + esc(w[LANG][1]) + '</small><span>' + esc(w[LANG][2]) + '</span></figcaption>';
  row.appendChild(el);
  return {el:el, w:w, tracks:lines.map(function(l){ return Trip.measure({line:l}); })};
});
function set(features){ return {type:'FeatureCollection', features:features}; }
function feature(type, c, p){ return {type:'Feature', properties:p || {}, geometry:{type:type, coordinates:c}}; }
function open(p, n){
  var b = new maplibregl.LngLatBounds(), ends = p.w.ends && p.w.ends[LANG], l = p.tracks[0].line;
  p.tracks.forEach(function(t){ t.line.forEach(function(c){ b.extend(c); }); });
  if(!p.w.line){ b = new maplibregl.LngLatBounds([18.9, 42.9], [22.7, 46.2]); }          // Serbia, not Strasbourg and Brussels
  var m = new maplibregl.Map({
    container:p.el.querySelector('.m'), interactive:false, attributionControl:false, pixelRatio:1, bounds:b, fitBoundsOptions:{padding:ends ? PAD : 10}, fadeDuration:0,
    style:{version:8, glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources:Object.assign({}, BASEMAP.sources, {go:{type:'geojson', data:set([])}, ends:{type:'geojson', data:set(ends ? [feature('Point', l[0], {name:ends[0]}), feature('Point', l[l.length - 1], {name:ends[1]})] : [])}}),
      layers:BASEMAP.layers.concat([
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
function now(){ return calm ? Infinity : sound ? clip.currentTime : (performance.now() - began) / 1000 * ASK / SILENT_S; }
function paint(p, n, at){
  var share = Math.max(0, Math.min(1, at / CUES[n][1])), out = [];
  p.el.classList.toggle('told', at >= CUES[n][0] && at < (CUES[n + 1][0] || CUES[n + 1]));
  p.el.classList.toggle('there', share >= 1);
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
  cta.classList.toggle('now', at >= ASK);
  if(at === Infinity || !sound && at > ASK + 2){ clearInterval(timer); timer = null; panels.forEach(function(p, n){ p.el.classList.remove('told'); }); }
}

return {
  // voice: read the closing words aloud
  open:function(voice){
    box.hidden = false;
    sound = voice && !calm; began = moved = performance.now(); heard = 0;
    panels.forEach(function(p, n){ p.drawn = null; if(!maps[n]){ open(p, n); } });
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
    clearInterval(timer); timer = null;
    maps.forEach(function(m){ m.remove(); });                  // phones allow only a few maps at once
    maps = [];
  }
};
})();
