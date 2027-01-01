// The only file that talks to MapLibre.
//
//   view.ready(fn)           once the layers exist
//   view.stop(step, done)    a new stop: its towns, the earlier journeys in gray, the crosshair
//   view.draw(parts, tiny)   [{j, p, line, moving}] the journeys of this stop, as far as they are; tiny: dots in place of badges
//   view.rail(list)          [{line, state}] plan, built or open
//   view.sign(kind, a, b)    a label on the Belgrade–Novi Sad section: 'works' or 'open', two lines; no kind takes it away
//   view.protests(list)      [{place, p}] towns with a protest so far, as dots
//   view.winter(yes)         on the election map, name the towns of the first winter's protests
//   view.trains(list)        [{id, p, soko, say}] the trains on the line, as round badges
//   view.media(list, newest, pick)   a dot for each item seen; the newest as a picture
//   view.frame(step)         camera on the stop        view.hands(fn)  the reader moved the map
//   view.asked(fn)           a tap on the opening's globe
//   view.show(layer, on)  view.mode(mode, on)  view.base(name)
//   view.draft(points, color)  view.onTap(fn)          the form's own line; map taps
var COLORS = {walk:'#d7263d', bike:'#1f6fd1', run:'#d96a00'};
var ICONS = {   // Material Icons, Apache License 2.0
  walk:'M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7',
  bike:'M15.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5zm5.8-10l2.4-2.4.8.8c1.3 1.3 3 2.1 5.1 2.1V9c-1.5 0-2.7-.6-3.6-1.5l-1.9-1.9c-.5-.4-1-.6-1.6-.6s-1.1.2-1.4.6L7.8 8.4c-.4.4-.6.9-.6 1.4 0 .6.2 1.1.6 1.4L11 14v5h2v-6.2l-2.2-2.3zM19 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5z',
  train:'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  run:'M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1l-5.2 2.2v4.7h2v-3.4l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z'
};
function icon(mode){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[mode] + '"/></svg>'; }
// Cities the reader's language has its own name for; the data keeps the local one.
var EXONYMS = {
  en:{Beograd:'Belgrade', 'Beograd Centar':'Belgrade Centar', 'Novi Sad station':'Novi Sad', Wien:'Vienna', 'München':'Munich', Bruxelles:'Brussels'},
  sr:{'Novi Sad station':'Novi Sad', Budapest:'Budimpešta', Wien:'Beč', 'München':'Minhen', Bruxelles:'Brisel', Strasbourg:'Strazbur', Stuttgart:'Štutgart', Karlsruhe:'Karlsrue', Augsburg:'Augzburg',
    Linz:'Linc', Salzburg:'Salcburg', Graz:'Grac', 'Győr':'Đer', Luxembourg:'Luksemburg', 'Liège':'Lijež'}
};
function town(n){ return EXONYMS[LANG][n] || n; }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]; }); }

var view = (function(){
'use strict';
var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
var ANCHORS = ['Beograd', 'Novi Sad', 'Subotica', 'Niš', 'Budapest'];        // always named
var LAYERS = {journeys:['live-case', 'live'], past:['past'], rail:['rail-plan-case', 'rail-plan', 'rail-built-case', 'rail-built', 'rail-head', 'rail-open', 'rail-ties'], towns:['towns', 'town-dots'], media:['media'], votes:['veil', 'votes'], protests:['protests', 'protest-names']};
var PROTEST = '#7b2cbf';
var WORKS = '#ffc800', WORKS_EDGE = '#1d1d1f';                               // the railway being built: yellow and black, like a barrier
var VOTES = ['#ff4a5c', '#c3c8d0', '#7c8bff'], NIGHT = '#12141b', VEIL = .9, DOT_PX = 3.1, REACH = 7, COUNT_MS = 6000, COUNT_STEP_MS = 100;   // the chart colors, brighter for the dark map; DOT_PX at zoom 7, where tools/votes.py gives each dot 6.4 px
var SERBIA = [[18.82, Border.ours ? 41.85 : 42.23], [23.0, 46.19]], PULSE_MS = 900, LAND_ZOOM = 6.5, FAR_ZOOM = 4, GLOBE_SHARE = .84, CALL_SHARE = .92, CALL_PX = 10, SAID = .17;      // FAR_ZOOM: too wide to place a start by a tap
var PLACE_ZOOM = 10.5, ARRIVE_ZOOM = 11.5, FADED = 0.35, STATION_ZOOM = 15, MAX_ZOOM = 10.5, GLIDE_MS = 1800;
var LOCAL = ['coalesce', ['get', LANG === 'sr' ? 'name:sr-Latn' : 'name:en'], ['get', 'name:latin'], ['get', 'name']];      // place names, in the reader's language if the map has them
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
var ROUND = {'line-cap':'round', 'line-join':'round'};
function set(features){ return {type:'FeatureCollection', features:features}; }
function line(c, p){ return {type:'Feature', properties:p || {}, geometry:{type:'LineString', coordinates:c}}; }
function dot(c, p){ return {type:'Feature', properties:p || {}, geometry:{type:'Point', coordinates:c}}; }
function source(){ return {type:'geojson', data:set([])}; }
var voting = false, picked = -1, counting = null, showVote = function(){};
var byMode = ['match', ['get', 'mode'], 'walk', COLORS.walk, 'bike', COLORS.bike, COLORS.run];
function wide(a, b, c){ return ['interpolate', ['linear'], ['zoom'], 4, a, 8, b, 13, c]; }

var map = new maplibregl.Map({
  container:'map', pixelRatio:Math.min(window.devicePixelRatio || 1, 1.5), center:[20, 30], zoom:1.5, attributionControl:{compact:true},
  style:{version:8, projection:{type:'globe'}, glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources:{
      openmaptiles:Object.assign({attribution:'OpenFreeMap © OpenMapTiles, data © OpenStreetMap contributors · Routes: OSRM, FOSSGIS'}, BASEMAP.sources.openmaptiles), kosovo:BASEMAP.sources.kosovo,
      sat:{type:'raster', tiles:[ESRI], tileSize:256, maxzoom:19, attribution:'Imagery: Esri, Maxar, Earthstar Geographics'},
      votes:source(), protests:source(), beyond:source(), past:source(), live:source(), rail:source(), towns:source(), media:source(), draft:source(), ideas:source(), capitals:source()
    },
    layers:BASEMAP.layers.concat([
      {id:'sat', type:'raster', source:'sat', layout:{visibility:'none'}},
      {id:'beyond', type:'line', source:'beyond', layout:ROUND, paint:{'line-color':'#ffc800', 'line-width':wide(18, 26, 34), 'line-blur':6, 'line-opacity':.25, 'line-opacity-transition':{duration:PULSE_MS}}},
      {id:'past', type:'line', source:'past', layout:ROUND, paint:{'line-color':'#7d828a', 'line-width':wide(1, 1.8, 3), 'line-opacity':.65}},
      {id:'rail-plan-case', type:'line', source:'rail', filter:['==', ['get', 'state'], 'plan'], layout:ROUND, paint:{'line-color':'#fff', 'line-width':7, 'line-opacity':.85}},
      {id:'rail-plan', type:'line', source:'rail', filter:['==', ['get', 'state'], 'plan'], paint:{'line-color':WORKS_EDGE, 'line-width':3, 'line-dasharray':[2, 1.6]}},
      {id:'rail-built-case', type:'line', source:'rail', filter:['==', ['get', 'state'], 'built'], layout:ROUND, paint:{'line-color':WORKS_EDGE, 'line-width':wide(7, 10, 15)}},
      {id:'rail-built', type:'line', source:'rail', filter:['==', ['get', 'state'], 'built'], paint:{'line-color':WORKS, 'line-width':wide(4, 6, 10)}},
      {id:'rail-open', type:'line', source:'rail', filter:['==', ['get', 'state'], 'open'], paint:{'line-color':'#0a7d4b', 'line-width':wide(3, 5, 8)}},
      {id:'rail-ties', type:'line', source:'rail', filter:['==', ['get', 'state'], 'open'], paint:{'line-color':'#fff', 'line-width':wide(1, 1.8, 3), 'line-dasharray':[2, 2]}},
      {id:'rail-head', type:'circle', source:'rail', filter:['==', ['get', 'state'], 'head'], paint:{'circle-radius':wide(4, 9, 11), 'circle-color':WORKS, 'circle-stroke-color':WORKS_EDGE, 'circle-stroke-width':wide(2, 4, 4)}},
      {id:'live-case', type:'line', source:'live', layout:ROUND, paint:{'line-color':'#fff', 'line-width':wide(5, 7, 10)}},
      {id:'live', type:'line', source:'live', layout:ROUND, paint:{'line-color':byMode, 'line-width':wide(3, 4.5, 7)}},
      {id:'places', type:'symbol', source:'openmaptiles', 'source-layer':'place', minzoom:4, filter:['match', ['get', 'class'], ['city', 'town', 'village'], true, false], layout:{visibility:'none', 'text-field':LOCAL, 'text-font':['Noto Sans Regular'], 'text-size':13, 'symbol-sort-key':['get', 'rank']}, paint:{'text-color':'#333', 'text-halo-color':'#fff', 'text-halo-width':1.5}},
      {id:'ideas', type:'line', source:'ideas', filter:['==', ['geometry-type'], 'LineString'], layout:ROUND, paint:{'line-color':COLORS.walk, 'line-width':wide(2, 3, 5), 'line-opacity':.6}},
      ].concat(Capitals.layers(true), [
      {id:'draft', type:'line', source:'draft', filter:['==', ['geometry-type'], 'LineString'], layout:ROUND, paint:{'line-color':['get', 'color'], 'line-width':4, 'line-dasharray':[1, 1.6]}},
      {id:'draft-dots', type:'circle', source:'draft', filter:['==', ['geometry-type'], 'Point'], paint:{'circle-radius':7, 'circle-color':['get', 'color'], 'circle-stroke-color':'#fff', 'circle-stroke-width':2}},
      {id:'veil', type:'background', paint:{'background-color':NIGHT, 'background-opacity':0, 'background-opacity-transition':{duration:900}}},
      // The dots keep their distances at every zoom: their size doubles with each step, like the map's.
      {id:'votes', type:'circle', source:'votes', paint:{'circle-color':['match', ['get', 'c'], 0, VOTES[0], 2, VOTES[2], VOTES[1]], 'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 5, DOT_PX / 2.6, 7, DOT_PX, 12, DOT_PX * 32]}},
      {id:'protests', type:'circle', source:'protests', paint:{'circle-radius':wide(7, 11, 14), 'circle-color':PROTEST, 'circle-opacity':.85, 'circle-stroke-color':'#fff', 'circle-stroke-width':2}},
      {id:'town-dots', type:'circle', source:'towns', paint:{'circle-radius':['case', ['get', 'goal'], 6, 3.5], 'circle-color':'#fff', 'circle-stroke-color':'#1d1d1f', 'circle-stroke-width':2}},
      {id:'media', type:'circle', source:'media', paint:{'circle-radius':6, 'circle-color':['case', ['==', ['get', 'type'], 'yt'], '#1d1d1f', '#ffc800'], 'circle-stroke-color':'#fff', 'circle-stroke-width':2}},
      {id:'protest-names', type:'symbol', source:'protests', filter:['!', ['get', 'named']], layout:{'text-field':['get', 'name'], 'text-font':['Noto Sans Regular'], 'text-size':12,
        'text-variable-anchor':['top', 'bottom', 'left', 'right'], 'text-radial-offset':.9, 'text-justify':'auto', 'text-padding':2}, paint:{'text-color':'#1d1d1f', 'text-halo-color':'#fff', 'text-halo-width':2}},
      {id:'towns', type:'symbol', source:'towns', layout:{'text-field':['get', 'name'], 'text-font':['Noto Sans Bold'], 'text-size':['case', ['get', 'goal'], 16, 13],
        'symbol-sort-key':['get', 'rank'], 'text-variable-anchor':['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'], 'text-radial-offset':.9, 'text-justify':'auto', 'text-padding':4},
        paint:{'text-color':'#1d1d1f', 'text-halo-color':'#fff', 'text-halo-width':2}}
    ]))}
});
window.map = map;
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'bottom-right');
map.addControl(new maplibregl.GeolocateControl({fitBoundsOptions:{maxZoom:10}}), 'bottom-right');

var ready = false, waiting = [], off = {}, movers = {}, badges = {}, asked = 0, cross = null, shot = null, shotOf = null, dots = -1, pickMedia = function(){}, tap = null, handsFn = function(){}, resizedFn = function(){};
map.on('load', function(){
  map.getContainer().querySelector('.maplibregl-ctrl-attrib').classList.remove('maplibregl-compact-show');
  // MapLibre skips its first size check: panels that opened before it would leave the map stretched.
  new ResizeObserver(function(){ var c = map.getCanvas(), k = map.getContainer(); if(c.clientWidth !== k.clientWidth || c.clientHeight !== k.clientHeight){ map.resize(); } }).observe(map.getContainer());
  map.resize();
  ready = true;
  waiting.forEach(function(fn){ fn(); });
});
['dragstart', 'zoomstart', 'rotatestart'].forEach(function(e){ map.on(e, function(ev){ if(ev.originalEvent){ handsFn(); } }); });
map.on('click', function(ev){
  if(calling){ return askedFn(); }
  if(tap){
    var city = map.queryRenderedFeatures(ev.point, {layers:['capitals', 'capital-names']})[0];
    if(city){ return tap(Capitals.list[city.properties.n].p); }
    return tap([+ev.lngLat.lng.toFixed(5), +ev.lngLat.lat.toFixed(5)]);
  }
  var hit = !voting && map.queryRenderedFeatures(ev.point, {layers:['media']})[0];
  if(hit){ return pickMedia(hit.properties.n); }
  pickVote(ev.point);
});
map.on('mousemove', function(ev){ map.getCanvas().style.cursor = tap ? 'crosshair' : ready && map.queryRenderedFeatures(ev.point, {layers:['media']}).length ? 'pointer' : ''; });

map.on('mousemove', function(ev){ pickVote(ev.point); });
function pickVote(at){
  if(!voting){ return; }
  var f = map.queryRenderedFeatures([[at.x - REACH, at.y - REACH], [at.x + REACH, at.y + REACH]], {layers:['votes']})[0], p = f ? f.properties.p : -1;
  if(p === picked){ return; }
  picked = p;
  map.setPaintProperty('votes', 'circle-opacity', p < 0 ? 1 : ['case', ['==', ['get', 'p'], p], 1, .35]);
  showVote(p);
}
// The votes stand alone, like lights at night: the map goes dark, and routes, railway and markers step aside.
function quiet(on){
  map.setPaintProperty('veil', 'background-opacity', on ? VEIL : 0);
  ['towns', 'protest-names'].forEach(function(id){ map.setPaintProperty(id, 'text-opacity', on ? 0 : 1); });      // their names stand beside the dots: lay()
  map.setPaintProperty('past', 'line-opacity', on ? 0 : .65);
  ['rail-open', 'rail-ties'].forEach(function(id){ map.setPaintProperty(id, 'line-opacity', on ? 0 : 1); });
  ['media', 'town-dots'].forEach(function(id){ ['circle-opacity', 'circle-stroke-opacity'].forEach(function(k){ map.setPaintProperty(id, k, on ? 0 : 1); }); });
}
// The election's dots, only at its stop. They arrive in random order, like a count.
function votes(dots, fn){
  clearInterval(counting);
  showVote = fn; voting = !!dots; picked = -1;
  put('votes', (dots || []).map(function(d, n){ return dot([d[0], d[1]], {p:d[2], c:d[3], n:n}); }));
  document.body.classList.toggle('voting', voting);
  quiet(voting);
  if(dots){ cloud = dots.reduce(function(a, d){ return [[Math.min(a[0][0], d[0]), Math.max(a[0][1], d[1])], [Math.max(a[1][0], d[0]), Math.min(a[1][1], d[1])]]; }, [[180, -90], [-180, 90]]); }
  relay();
  map.setPaintProperty('votes', 'circle-opacity', 1);
  map.setFilter('votes', null);
  if(!dots || calm){ return; }
  var began = performance.now();
  function more(){
    var share = Math.min(1, (performance.now() - began) / COUNT_MS);
    map.setFilter('votes', share < 1 ? ['<', ['get', 'n'], share * dots.length] : null);
    if(share === 1){ clearInterval(counting); }
  }
  more();
  counting = setInterval(more, COUNT_STEP_MS);
}
// The line past the border: a slow glow and a label.
var glow = null, tag = null;
function beyond(on){
  clearInterval(glow); glow = null;
  if(tag){ tag.remove(); tag = null; }
  var hu = DATA.rail.filter(function(r){ return r.id === 'hu'; })[0], bright = false;
  put('beyond', on ? [line(hu.line)] : []);
  if(!on){ return; }
  tag = marker('beyond', '<b>' + L('Beyond the border') + '</b>' + L('Freight only. Passenger trains postponed.'), Trip.part(hu, .5).slice(-1)[0], 'left');
  if(calm){ return map.setPaintProperty('beyond', 'line-opacity', .6); }
  glow = setInterval(function(){ bright = !bright; map.setPaintProperty('beyond', 'line-opacity', bright ? .8 : .2); }, PULSE_MS);
}
// What state the first section is in, written beside it.
var board = null;
function sign(kind, a, b){
  if(board){ board.remove(); board = null; }
  if(!kind){ return; }
  var s = DATA.rail.filter(function(r){ return r.id === 'bg-ns'; })[0];
  board = marker('sign ' + kind, '<b>' + esc(a) + '</b>' + esc(b), Trip.part(s, .5).slice(-1)[0], 'left');
}
function put(id, features){ map.getSource(id).setData(set(features)); }
function marker(cls, html, p, anchor){
  var el = document.createElement('div');
  el.innerHTML = '<div class="' + cls + '">' + html + '</div>';     // MapLibre owns the outer element's transform
  return new maplibregl.Marker({element:el, anchor:anchor || 'center'}).setLngLat(p).addTo(map);
}

function stop(step, earlier){
  // Bold while the railway is the subject; faded behind a walk or ride.
  var bold = step.id === Votes.STOP ? 0 : step.js.length ? FADED : 1;
  ['rail-built-case', 'rail-built', 'rail-plan-case', 'rail-plan'].forEach(function(id){ map.setPaintProperty(id, 'line-opacity', bold); });
  ['circle-opacity', 'circle-stroke-opacity'].forEach(function(k){ map.setPaintProperty('rail-head', k, bold < 1 ? 0 : 1); });
  put('past', earlier.filter(function(j){ return !off[j.mode]; }).map(function(j){ return line(j.line); }));
  var seen = {}, list = [];
  function add(name, p, rank){ var n = town(name); if(!seen[n]){ seen[n] = 1; list.push(dot(p, {name:n, goal:rank === 0, rank:rank})); } }
  add(step.place, step.p, 0);
  if(step.all){ DATA.journeys.forEach(function(j){ var s = j.stops[j.stops.length - 1]; add(s.n, s.p, 1); }); }
  step.js.forEach(function(j){ add(j.stops[0].n, j.stops[0].p, 1); });
  if(step.place !== 'Novi Sad station' || step.js.length || step.kind === 'rail'){ ANCHORS.forEach(function(n){ add(n, DATA.places[n], 2); }); }
  step.js.forEach(function(j){ j.stops.forEach(function(s){ add(s.n, s.p, s.d ? 3 : s.g ? 5 : 4); }); });
  put('towns', list);
  if(cross){ cross.remove(); }
  if(step.all){ return; }                                        // no one place to point at
  cross = marker('cross', '<svg viewBox="0 0 96 96"><g fill="none" stroke="#e00" stroke-width="4"><circle cx="48" cy="48" r="30"/><path d="M48 2v30M48 64v30M2 48h30M64 48h30"/></g></svg>', step.p);
  var mine = cross;
  setTimeout(function(){ mine.remove(); }, 3600);
}
function draw(parts, tiny){
  parts = parts.filter(function(x){ return !off[x.j.mode]; });
  put('live', parts.filter(function(x){ return x.line.length > 1; }).map(function(x){ return line(x.line, {mode:x.j.mode}); }));
  var keep = {};
  parts.forEach(function(x){
    if(!x.moving || off.journeys){ return; }
    var id = x.j.id + (tiny ? ' tiny' : '');
    keep[id] = 1;
    if(!movers[id]){ movers[id] = marker('mover' + (tiny ? ' tiny' : ''), icon(x.j.mode), x.p); movers[id].getElement().firstChild.style.setProperty('--c', COLORS[x.j.mode]); }
    movers[id].setLngLat(x.p);
  });
  Object.keys(movers).forEach(function(id){ if(!keep[id]){ movers[id].remove(); delete movers[id]; } });
}
function protests(list){ put('protests', list.map(function(x){ return dot(x.p, {name:town(x.place), named:ANCHORS.indexOf(x.place) >= 0}); })); }
// The election map's names, beside the dots and tied to their towns. First the biggest cities, in white;
// then, when the narration recalls them, every town of the first winter's vigils and protests, in purple.
var NAME_PX = 13, NAME_SMALL_PX = 11, NAME_GAP = 1.3, CLOUD_PX = 14, EDGE_PX = 6;    // CLOUD_PX: from the outermost dot to the names
var names = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), winter = false, cloud = null, due = 0;
names.id = 'names';
map.getContainer().appendChild(names);
var TOWNS = DATA.protests.map(function(x){ return {name:town(x.place), p:x.p, big:ANCHORS.indexOf(x.place) >= 0}; });
function wideOf(px){ var g = document.createElement('canvas').getContext('2d'); g.font = '700 ' + px + 'px sans-serif'; return Math.max.apply(null, TOWNS.map(function(t){ return g.measureText(t.name).width; })); }
function lay(){
  due = 0;
  names.style.display = voting ? '' : 'none';
  if(!voting || !cloud){ return; }
  var c = map.getContainer(), w = c.clientWidth, h = c.clientHeight, box = c.getBoundingClientRect(), px = w < 700 ? NAME_SMALL_PX : NAME_PX, wide = wideOf(px) + EDGE_PX;
  var a = map.project(cloud[0]), b = map.project(cloud[1]), all = winter && !off.protests;
  function rect(sel){ var e = c.querySelector(sel), r = e && e.offsetHeight ? e.getBoundingClientRect() : null; return r && {top:r.top - box.top, foot:r.bottom - box.top}; }
  var hud = rect('#hud'), copy = rect('#shot'), ctrl = rect('.maplibregl-ctrl-bottom-right');
  var room = {left:Math.max(wide, a.x - CLOUD_PX), right:Math.min(w - wide, b.x + CLOUD_PX), gap:px * NAME_GAP,
    tops:{left:(hud ? hud.foot : 0) + px, right:px}, feet:{left:(copy ? copy.top : h) - px, right:(ctrl ? ctrl.top : h) - px}};
  var seen = TOWNS.map(function(t){ var q = map.project(t.p); return {t:t, x:q.x, y:q.y}; }).filter(function(q){ return q.x > 0 && q.x < w && q.y > 0 && q.y < h; });
  var lines = '', words = '';
  Names.place(seen, room).forEach(function(n){
    var t = seen[n.i].t, left = n.side === 'left', d = 'M' + (n.x + (left ? 3 : -3)).toFixed(1) + ' ' + n.y.toFixed(1) + 'L' + n.tx.toFixed(1) + ' ' + n.ty.toFixed(1);
    if(!all && (!t.big || off.towns)){ return; }
    lines += '<path class="halo" d="' + d + '"/><path d="' + d + '"/><circle cx="' + n.tx.toFixed(1) + '" cy="' + n.ty.toFixed(1) + '" r="2.6"/>';
    words += '<text x="' + n.x.toFixed(1) + '" y="' + n.y.toFixed(1) + '" text-anchor="' + (left ? 'end' : 'start') + '">' + esc(t.name) + '</text>';
  });
  names.setAttribute('class', all ? 'winter' : '');
  names.style.fontSize = px + 'px';
  names.innerHTML = lines + words;
}
function relay(){ if(!due){ due = requestAnimationFrame(lay); } }
map.on('move', relay);
map.on('resize', relay);
function trains(list){
  var keep = {};
  (off.rail ? [] : list).forEach(function(x){
    keep[x.id] = 1;
    if(!badges[x.id]){
      var m = badges[x.id] = marker('train' + (x.soko ? ' soko' : ''), icon('train') + '<span>' + esc(x.say) + '</span>', x.p), el = m.getElement();
      el.onclick = function(ev){ ev.stopPropagation(); asked = asked === x.id ? 0 : x.id; Object.keys(badges).forEach(function(id){ badges[id].getElement().classList.toggle('asked', +id === asked); }); };
      el.classList.toggle('asked', x.id === asked);
    }
    badges[x.id].setLngLat(x.p);
  });
  Object.keys(badges).forEach(function(id){ if(!keep[id]){ badges[id].remove(); delete badges[id]; } });
}
function media(list, newest, pick){
  pickMedia = pick;
  if(list.length !== dots){ dots = list.length; put('media', list.map(function(m){ return dot(m.p, {n:m.n, type:m.type}); })); }
  shotOf = newest;
  tie();
}
// A dashed line from the picture to the place it shows. It starts at the top picture of the media panel;
// where that panel is not beside the map (phones, or the panel hidden), at a small copy on the map.
//   beside()  {m, box}: the panel's top picture and its rectangle, or null when the panel is not beside the map
var beside = function(){ return null; }, LEAD_IN = 8;
var lead = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
lead.id = 'lead';
lead.innerHTML = '<line class="halo"/><line/><circle r="9"/>';
document.body.appendChild(lead);
function thumb(m){
  if(shot && shot.m === m){ return; }
  if(shot){ shot.remove(); shot = null; }
  if(!m){ return; }
  shot = document.createElement('div');
  shot.id = 'shot';
  shot.m = m;
  shot.innerHTML = '<button type="button" class="shot" aria-label="' + esc(m.cap) + '">' + (m.type === 'photo' ? '<img alt="" src="' + m.src + '">' : '<span class="v">' + esc(m.by) + '</span>') + '</button>';
  shot.onclick = function(){ pickMedia(m.n); };
  map.getContainer().appendChild(shot);
}
function tie(){
  var at = beside(), box = map.getContainer().getBoundingClientRect(), m = at ? at.m : shotOf, x = 0, y = 0;
  if(off.media){ m = null; }
  thumb(at ? null : m);
  if(shot && !shot.offsetHeight){ m = null; }                    // no room for it
  lead.style.display = m ? '' : 'none';
  if(!m){ return; }
  if(at){
    x = at.box.right - LEAD_IN;
    y = Math.max(box.top + LEAD_IN, Math.min(box.bottom - LEAD_IN, (at.box.top + at.box.bottom) / 2));
  } else {
    x = box.left + shot.offsetLeft + shot.offsetWidth;
    y = box.top + shot.offsetTop + 12;
  }
  // The drawing runs from the picture to the map's far edge; whatever leaves it is cut off.
  var left = Math.min(x, box.left), p = map.project(m.p);
  lead.style.left = left + 'px'; lead.style.top = box.top + 'px'; lead.style.width = (box.right - left) + 'px'; lead.style.height = box.height + 'px';
  p = {x:p.x + box.left - left, y:p.y};
  lead.querySelectorAll('line').forEach(function(l){
    l.setAttribute('x1', x - left); l.setAttribute('y1', y - box.top);
    l.setAttribute('x2', p.x); l.setAttribute('y2', p.y);
  });
  lead.lastChild.setAttribute('cx', p.x); lead.lastChild.setAttribute('cy', p.y);
}
map.on('move', tie);
map.on('resize', tie);
map.on('resize', function(){ resizedFn(); });
function frame(step, shot){
  halt();
  call(!!shot.world);
  if(shot.world){ return; }
  var pts = (shot.journeys || (shot.goal || shot.country ? [] : step.js)).concat(shot.rail || [], (shot.places || []).map(function(p){ return {line:[p]}; })).reduce(function(a, j){ return a.concat(j.line); }, []), box = map.getContainer(), small = box.clientWidth < 700;
  if(shot.country){ pts = SERBIA; }
  if(!pts.length && !shot.goal && step.kind === 'rail' && step.id !== 'reopen'){ pts = DATA.rail.reduce(function(a, s){ return step.rail[s.id] && (step.id !== 'open2' || s.id !== 'hu') && (step.id !== 'now' || s.id === 'bg-ns' || s.id === 'ns-su') ? a.concat(s.line) : a; }, []); }
  if(!pts.length){ return map.flyTo({center:step.p, zoom:step.place === 'Novi Sad station' ? STATION_ZOOM : shot.goal ? ARRIVE_ZOOM : PLACE_ZOOM, duration:calm ? 0 : GLIDE_MS, essential:true}); }
  var b = pts.reduce(function(b, p){ return b.extend(p); }, new maplibregl.LngLatBounds(pts[0], pts[0]));
  var h = box.clientHeight, w = box.clientWidth, hud = box.querySelector('#hud');   // only when it floats on the map
  var side = step.id === Votes.STOP ? wideOf(small ? NAME_SMALL_PX : NAME_PX) + EDGE_PX + CLOUD_PX : 0, said = step.intro && document.body.classList.contains('opening') ? h * SAID : 0;      // names beside the dots; the opening's line of text
  map.fitBounds(b, {padding:{top:said ? said : hud && hud.offsetHeight ? Math.min(hud.offsetHeight + 30, h * .36) : Math.min(50, h * .12), bottom:Math.min(50, h * .12), left:side || Math.min(small ? 24 : 70, w * .1), right:side || Math.min(small ? 50 : 130, w * .16)}, maxZoom:MAX_ZOOM, duration:calm ? 0 : GLIDE_MS, essential:true});
}
var unspin = null, unlabel = null, calling = false, askedFn = function(){};
// How wide the globe is, and how far below the middle: all of the map, or between the opening's words.
function wideGlobe(){
  var c = map.getContainer(), w = c.clientWidth, h = c.clientHeight, over = calling && c.querySelector('#call .big'), box, top, foot;
  if(!over || !over.offsetHeight){ return {wide:Math.min(w, h) * GLOBE_SHARE}; }
  box = c.getBoundingClientRect(); top = over.getBoundingClientRect().bottom - box.top + CALL_PX; foot = c.querySelector('#call .go').getBoundingClientRect().top - box.top - CALL_PX;
  return {wide:Math.min(w * CALL_SHARE, foot - top), dy:(top + foot - h) / 2};
}
// The closing scene's movements: their routes, and labels to press if pick is given.
function movements(yes, pick){
  if(unlabel){ unlabel(); unlabel = null; }
  put('ideas', yes ? [].concat.apply([], Globe.ideas.map(function(i){ return i.lines.map(function(l){ return line(l); }); })) : []);
  if(yes){ unlabel = Globe.labels(map, pick); }
}
// The opening's last view: from wherever the camera is, out to the turning globe.
function call(yes){
  if(calling === yes){ if(yes && !unspin){ unspin = Globe.spin(map, wideGlobe, true); } return; }
  calling = yes;
  movements(yes);
  ['towns', 'town-dots'].forEach(function(id){ map.setLayoutProperty(id, 'visibility', yes || off.towns ? 'none' : 'visible'); });
  if(yes){ unspin = Globe.spin(map, wideGlobe, true); }
}
function halt(){ if(unspin){ unspin(); unspin = null; map.setPadding({top:0, bottom:0, left:0, right:0}); } }
['mousedown', 'touchstart', 'wheel'].forEach(function(e){ map.on(e, halt); });
function fitLines(lines){
  var b = new maplibregl.LngLatBounds();
  lines.forEach(function(l){ l.forEach(function(p){ b.extend(p); }); });
  map.fitBounds(b, {padding:50, maxZoom:12, duration:calm ? 0 : GLIDE_MS, essential:true});
}
function show(layer, on){ off[layer] = !on; LAYERS[layer].forEach(function(id){ map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }); relay(); }
return {
  ready:function(fn){ if(ready){ fn(); } else { waiting.push(fn); } },
  stop:stop, draw:draw, protests:protests, winter:function(yes){ if(yes !== winter){ winter = yes; relay(); } }, trains:trains, votes:votes, beyond:beyond, sign:sign, media:media, tie:tie, beside:function(fn){ beside = fn; }, frame:frame, show:show,
  rail:function(list){ put('rail', list.map(function(x){ return line(x.line, {state:x.state}); }).concat(list.filter(function(x){ return x.growing; }).map(function(x){ return dot(x.line[x.line.length - 1], {state:'head'}); }))); },
  mode:function(m, on){ off[m] = !on; },
  base:function(n){ map.setLayoutProperty('sat', 'visibility', n === 'sat' ? 'visible' : 'none'); },
  resized:function(fn){ resizedFn = fn; },
  hands:function(fn){ handsFn = fn; },
  draft:function(pts, color){ put('draft', (pts.length > 1 ? [line(pts, {color:color})] : []).concat(pts.map(function(p){ return dot(p, {color:color}); }))); },
  onTap:function(fn){ tap = fn; },
  // Planning starts on the turning globe, with the closing scene's routes to learn from.
  plan:function(yes){
    halt(); calling = false;
    movements(yes, function(i){ halt(); fitLines(i.frame); });
    map.getSource('capitals').setData(Capitals.source(yes));
    map.setLayoutProperty('places', 'visibility', yes ? 'visible' : 'none');
    ['towns', 'town-dots'].forEach(function(id){ map.setLayoutProperty(id, 'visibility', yes || off.towns ? 'none' : 'visible'); });
  },
  turn:function(){ halt(); unspin = Globe.spin(map, wideGlobe); },
  halt:halt, asked:function(fn){ askedFn = fn; },
  near:function(){ return map.getZoom() >= FAR_ZOOM; },
  land:function(p){ halt(); map.flyTo({center:p, zoom:LAND_ZOOM, duration:calm ? 0 : GLIDE_MS, essential:true}); },
  zoomed:function(fn){ map.on('zoomend', fn); },
  go:function(p){ map.easeTo({center:p, zoom:Math.max(map.getZoom(), 8), duration:calm ? 0 : 600}); },
  size:function(){ map.resize(); }
};
})();
