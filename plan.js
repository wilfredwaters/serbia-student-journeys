// "Map your movement": where the reader ends. They tap a route of their own, anywhere in the world.
//
//   map taps --> dashed line --> distance, days at the students' pace, a journey about as long --> text to copy
//
// Nothing is sent or stored: a plan to protest can put its author at risk.
var Plan = (function(){
'use strict';
var MODES = [['walk', 'On foot'], ['bike', 'By bicycle']], CLOSE_KM = 4, MAX_STOPS = 40, DAY_MS = 864e5, ALIKE = 0.25;   // ALIKE: how near in length a journey must be to be named
var box = document.getElementById('plan'), stops = [], on = false;
function $(s){ return box.querySelector(s); }

box.innerHTML = '<h2>' + L('Map your movement') + '</h2>'
  + '<p>' + L('Where will you move across the map to bring about change? Tap the map where you start, then each place on the way.') + '</p>'
  + '<form novalidate><label for="p-mode">' + L('How?') + '</label><select id="p-mode">' + MODES.map(function(m){ return '<option value="' + m[0] + '">' + L(m[1]) + '</option>'; }).join('') + '</select>'
  + '<ol></ol><p class="sum" aria-live="polite"></p>'
  + '<label for="p-goal">' + L('What change are you moving for?') + '</label><input id="p-goal" maxlength="160">'
  + '<p class="err" role="alert"></p><div class="acts"><button type="button" class="go" data-do="copy">' + L('Copy my plan') + '</button><button type="button" data-do="clear">' + L('Clear') + '</button></div></form>'
  + '<p class="warn">' + L('Your plan stays on this page: nothing is sent or saved. Before you share it, think about who could use it to find you.') + '</p>';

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
  if(on){ view.draft(stops.map(function(s){ return s.p; }), COLORS[mode()]); }
}
function add(p){
  var best = '', far = CLOSE_KM;
  if(stops.length >= MAX_STOPS){ return say(L('That is the most towns one journey can have.')); }
  Object.keys(DATA.places).forEach(function(n){ var d = Trip.dist(p, DATA.places[n]); if(d < far){ far = d; best = n; } });
  stops.push({name:best ? town(best) : '', p:best ? DATA.places[best] : p});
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
  if(b.dataset.do === 'clear'){ stops = []; $('form').reset(); say(); return show(); }
  if(stops.length < 2){ return say(L('Tap at least two places on the map.')); }
  navigator.clipboard.writeText(text()).then(function(){ say(L('Copied.')); }, function(){ say(L('The browser blocked copying.')); });
});

return {
  // The planner is open: map taps add places. Call after AddForm.open, which lets go of the map.
  open:function(yes){
    on = yes;
    if(yes){ view.onTap(add); view.ready(show); }
  }
};
})();
