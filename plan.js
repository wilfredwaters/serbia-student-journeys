// "Map your movement": where the reader ends. They tap a route of their own, anywhere in the world.
//
//   turning globe --> tap a region --> the map there
//   map taps --> dashed line --> distance, days at the students' pace, a journey about as long
//            --> text to copy, a link into a maps service, or a GPX file
//
// Nothing is sent or stored unless the reader opens a maps service: a plan to protest can put its author at risk.
var Plan = (function(){
'use strict';
var MODES = [['walk', 'On foot'], ['bike', 'By bicycle']], CLOSE_KM = 4, MAX_STOPS = 40, DAY_MS = 864e5, ALIKE = 0.25;   // ALIKE: how near in length a journey must be to be named
// Where a plan can go on. Each takes places as [lon, lat]; most: how many it takes between start and end.
//   0 between: the service's link has room for a start and an end only
var MAPS = [
  {name:'Google Maps', most:9, url:function(a, by){ return 'https://www.google.com/maps/dir/?api=1&origin=' + ll(a[0]) + '&destination=' + ll(last(a)) + (a.length > 2 ? '&waypoints=' + encodeURIComponent(a.slice(1, -1).map(ll).join('|')) : '') + '&travelmode=' + (by === 'bike' ? 'bicycling' : 'walking'); }},
  {name:'Apple Maps', most:MAX_STOPS, url:function(a, by){ return 'https://maps.apple.com/directions?source=' + ll(a[0]) + a.slice(1, -1).map(function(p){ return '&waypoint=' + ll(p); }).join('') + '&destination=' + ll(last(a)) + '&mode=' + (by === 'bike' ? 'cycling' : 'walking'); }},
  {name:'Yandex Maps', most:MAX_STOPS, url:function(a, by){ return 'https://yandex.com/maps/?rtext=' + a.map(ll).join('~') + '&rtt=' + (by === 'bike' ? 'bc' : 'pd'); }},
  {name:'Baidu Maps', most:0, url:function(a){ return 'https://api.map.baidu.com/direction?origin=latlng:' + ll(a[0]) + '%7Cname:A&destination=latlng:' + ll(a[1]) + '%7Cname:B&mode=walking&region=%E5%85%A8%E5%9B%BD&output=html&coord_type=wgs84&src=webapp.esj.maps'; }},
  {name:'Amap', most:0, url:function(a, by){ return 'https://uri.amap.com/navigation?from=' + lngLat(a[0]) + ',A&to=' + lngLat(a[1]) + ',B&mode=' + (by === 'bike' ? 'ride' : 'walk') + '&coordinate=wgs84&src=esj-maps&callnative=0'; }},
  {name:'Bing Maps', most:MAX_STOPS, url:function(a){ return 'https://bing.com/maps/default.aspx?rtp=' + a.map(function(p){ return 'pos.' + ll(p).replace(',', '_'); }).join('~') + '&mode=W'; }},
  {name:'HERE WeGo', most:MAX_STOPS, url:function(a, by){ return 'https://share.here.com/r/' + a.map(ll).join('/') + '?m=' + (by === 'bike' ? 'b' : 'w'); }},
  {name:'OpenStreetMap', most:0, url:function(a, by){ return 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_' + (by === 'bike' ? 'bike' : 'foot') + '&route=' + a.map(ll).join(';'); }}
];
var DIGITS = 5;
function ll(p){ return p[1].toFixed(DIGITS) + ',' + p[0].toFixed(DIGITS); }
function lngLat(p){ return p[0].toFixed(DIGITS) + ',' + p[1].toFixed(DIGITS); }
function last(a){ return a[a.length - 1]; }
// Start, end, and at most n places between them, evenly picked.
function fit(a, n){
  if(a.length - 2 <= n){ return a; }
  var out = [a[0]];
  for(var k = 1; k <= n; k++){ out.push(a[Math.round(k * (a.length - 1) / (n + 1))]); }
  return out.concat([last(a)]);
}
var box = document.getElementById('plan'), stops = [], on = false;
var DRAFT = '#1d1d1f';       // the reader's own route is black; the movements they saw are red
var hint = document.createElement('div');
hint.id = 'hint'; hint.hidden = true;
hint.innerHTML = '<b>' + L('Where will you move?') + '</b><span>' + L('Tap a region to zoom in, then tap where you start.') + '</span> <span class="more">' + L('In red: the movements from this story. Tap one to see its route.') + '</span> <span class="cap">' + L('In green: capitals of countries scoring 8 or more out of 10 for state-embedded actors, Global Organized Crime Index 2025.') + '</span>';
document.getElementById('map').appendChild(hint);
function $(s){ return box.querySelector(s); }

box.innerHTML = '<h2>' + L('Map your movement') + '</h2>'
  + '<p>' + L('Where will you move across the map to bring about change? Tap the map where you start, then each place on the way.') + '</p>'
  + '<form novalidate><label for="p-mode">' + L('How?') + '</label><select id="p-mode">' + MODES.map(function(m){ return '<option value="' + m[0] + '">' + L(m[1]) + '</option>'; }).join('') + '</select>'
  + '<ol></ol><p class="sum" aria-live="polite"></p>'
  + '<label for="p-goal">' + L('What change are you moving for?') + '</label><input id="p-goal" maxlength="160">'
  + '<p class="err" role="alert"></p><div class="acts"><button type="button" class="go" data-do="copy">' + L('Copy my plan') + '</button><button type="button" data-do="world">' + L('Turn the globe') + '</button><button type="button" data-do="clear">' + L('Clear') + '</button></div></form>'
  + '<div class="on" hidden><h3>' + L('Take it further in') + '</h3><div class="maps"></div><p class="note left"></p><p class="note">' + L('A maps service sees the places you send it. The GPX file works in Organic Maps, OsmAnd, Komoot and most GPS devices, without telling anyone.') + '</p></div>'
  + Capitals.key()
  + '<p class="warn">' + L('Your plan stays on this page unless you send it somewhere. Before you share it, think about who could use it to find you.') + '</p>';

// The turning globe. A tap on it zooms in; closer, taps add places.
function world(){ view.ready(function(){ view.turn(); hinted(); }); }
function hinted(){ hint.hidden = !on || view.near(); }
view.zoomed(hinted);
function tapped(p){ if(view.near()){ add(p); } else { view.land(p); } }
function say(s){ $('.err').textContent = s || ''; }
function mode(){ return $('#p-mode').value; }
function length(){ return stops.reduce(function(a, s, n){ return n ? a + Trip.dist(stops[n - 1].p, s.p) : 0; }, 0); }
// The middle one of the students' speeds, in km a day.
function pace(m){
  var all = DATA.journeys.filter(function(j){ return j.mode === m; }).map(function(j){ return j.km / ((Date.parse(j.end) - Date.parse(j.start)) / DAY_MS + 1); }).sort(function(a, b){ return a - b; });
  return all[Math.floor(all.length / 2)];
}
function alike(km){
  var j = DATA.journeys.slice().sort(function(a, b){ return Math.abs(a.km - km) - Math.abs(b.km - km); })[0];
  return Math.abs(j.km - km) <= km * ALIKE ? j : null;
}
function sum(){
  var km = length(), days = Math.ceil(km / pace(mode())), j = alike(km), by = mode() === 'bike';
  if(stops.length < 2){ return ''; }
  return L('{km} km in a straight line; roads are longer.', {km:Math.round(km)}) + ' '
    + (days < 2 ? L('Within a day at the pace of the students on this map.') : by ? L('At least {n} days by bicycle, at the pace of the students on this map.', {n:days}) : L('At least {n} days on foot, at the pace of the students on this map.', {n:days}))
    + (j ? ' ' + L('About as far as {from} to {to}.', {from:town(j.stops[0].n), to:town(j.stops[j.stops.length - 1].n)}) : '');
}
function show(){
  $('ol').innerHTML = stops.map(function(s, n){
    return '<li><b>' + (n + 1) + '</b><input data-n="' + n + '" maxlength="60" value="' + esc(s.name) + '" aria-label="' + L('Town {n}', {n:n + 1}) + '" placeholder="' + L('Name this place') + '"><button type="button" data-drop="' + n + '" aria-label="' + L('Remove') + '">×</button></li>';
  }).join('');
  $('.sum').textContent = sum();
  handOff();
  if(on){ view.draft(stops.map(function(s){ return s.p; }), DRAFT); }
}
function handOff(){
  var at = stops.map(function(s){ return s.p; }), short = MAPS.filter(function(m){ return at.length - 2 > m.most; });
  $('.on').hidden = at.length < 2;
  if(at.length < 2){ return; }
  $('.maps').innerHTML = MAPS.map(function(m){ return '<a href="' + esc(m.url(fit(at, m.most), mode())) + '" target="_blank" rel="noopener noreferrer">' + m.name + '</a>'; }).join('') + '<button type="button" data-do="gpx">' + L('GPX file') + '</button>';
  $('.left').textContent = short.length ? L('These leave out some places in between: {names}.', {names:short.map(function(m){ return m.name; }).join(', ')}) : '';
}
function gpx(){
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="On Foot to Change" xmlns="http://www.topografix.com/GPX/1/1"><rte>' + stops.map(function(s, n){
    return '<rtept lat="' + s.p[1].toFixed(DIGITS) + '" lon="' + s.p[0].toFixed(DIGITS) + '"><name>' + esc(s.name.trim() || L('Town {n}', {n:n + 1})) + '</name></rtept>'; }).join('') + '</rte></gpx>\n';
}
function add(p){
  var best = '', far = CLOSE_KM;
  if(stops.length >= MAX_STOPS){ return say(L('That is the most towns one journey can have.')); }
  Object.keys(DATA.places).forEach(function(n){ var d = Trip.dist(p, DATA.places[n]); if(d < far){ far = d; best = n; } });
  var capital = best ? null : Capitals.near(p, CLOSE_KM);
  stops.push({name:best ? town(best) : capital ? capital.name : '', p:best ? DATA.places[best] : capital ? capital.p : p});
  say(); show();
}
function text(){
  var goal = $('#p-goal').value.trim();
  return (mode() === 'bike' ? L('By bicycle') : L('On foot')) + ': ' + stops.map(function(s, n){ return s.name.trim() || L('Town {n}', {n:n + 1}); }).join(' → ') + '. '
    + (goal ? L('For: {goal}', {goal:goal}) + '. ' : '') + sum() + '\n' + location.origin + location.pathname;
}

box.addEventListener('input', function(ev){ var n = ev.target.dataset.n; if(n !== undefined){ stops[n].name = ev.target.value; } });
$('#p-mode').addEventListener('change', show);
$('form').addEventListener('submit', function(ev){ ev.preventDefault(); });
box.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b){ return; }
  if(b.dataset.drop !== undefined){ stops.splice(+b.dataset.drop, 1); return show(); }
  if(b.dataset.capital !== undefined){ return view.land(Capitals.list[b.dataset.capital].p); }
  if(b.dataset.do === 'world'){ return world(); }
  if(b.dataset.do === 'clear'){ stops = []; $('form').reset(); say(); return show(); }
  if(stops.length < 2){ return say(L('Tap at least two places on the map.')); }
  if(b.dataset.do === 'gpx'){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([gpx()], {type:'application/gpx+xml'}));
    a.download = 'movement.gpx';
    a.click();
    return URL.revokeObjectURL(a.href);
  }
  navigator.clipboard.writeText(text()).then(function(){ say(L('Copied.')); }, function(){ say(L('The browser blocked copying.')); });
});

return {
  // The planner is open: map taps add places. Call after AddForm.open, which lets go of the map.
  open:function(yes){
    if(!yes && on){ view.ready(function(){ view.plan(false); }); }
    if(yes && !on){ view.ready(function(){ view.plan(true); }); }
    on = yes;
    document.body.classList.toggle('planning', yes);
    if(!yes){ hint.hidden = true; return; }
    view.onTap(tapped);
    view.ready(show);
  },
  world:world
};
})();
