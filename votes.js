// The election stop: seats, votes and turnout in the panel, and who came first in each municipality on the map.
//
//   data/election.csv  --> DATA.election {lists:[{id, name, votes, seats}], electorate, turnout}
//   data/votes.geojson --> the map's fill, loaded when the stop is first shown
//
//   Votes.stop(id)   a stop is on show; the charts are drawn into #votes, which exists only at Votes.STOP
var Votes = (function(){
'use strict';
var STOP = 'vote', FILE = 'data/votes.geojson?v=' + DATA.election.version;
var ROWS = 8, INNER = 42, GAP = 11.5, DOT = 4.3, STEP_MS = 5;        // the half circle of seats
var E = DATA.election, by = {}, picked = null;
var valid = E.lists.reduce(function(a, x){ return a + x.votes; }, 0), all = E.lists.reduce(function(a, x){ return a + x.seats; }, 0);
E.lists.forEach(function(x){ x.say = LANG === 'sr' && x.sr ? x.sr : x.name; by[x.id] = x; });
var rest = E.lists.filter(function(x){ return x.id !== 'students' && x.id !== 'united'; });
function sum(key){ return rest.reduce(function(a, x){ return a + x[key]; }, 0); }
var GROUPS = [
  {id:'students', name:by.students.say, votes:by.students.votes, seats:by.students.seats},
  {id:'others', name:L('Minority lists'), votes:sum('votes'), seats:sum('seats')},
  {id:'united', name:by.united.say, votes:by.united.votes, seats:by.united.seats}
];

function pct(n){ return n.toLocaleString(LOCALE, {minimumFractionDigits:2, maximumFractionDigits:2}) + '%'; }
function whole(n){ return n.toLocaleString(LOCALE); }

// --- Seats: one dot each, filled from left to right ------------------------------------
function seats(){
  var spots = [], length = 0, r, n, left = all;
  for(r = 0; r < ROWS; r++){ length += INNER + r * GAP; }
  for(r = 0; r < ROWS; r++){
    var radius = INNER + r * GAP, here = r === ROWS - 1 ? left : Math.round(all * radius / length);
    left -= here;
    for(n = 0; n < here; n++){ spots.push({a:Math.PI * (1 - n / (here - 1)), r:radius}); }
  }
  spots.sort(function(a, b){ return b.a - a.a || a.r - b.r; });
  var edge = INNER + (ROWS - 1) * GAP + DOT + 1, k = 0;
  var dots = GROUPS.map(function(g){
    return '<g class="v-' + g.id + '"><title>' + esc(g.name) + ': ' + g.seats + '</title>' + spots.slice(k, k += g.seats).map(function(s, i){
      return '<circle cx="' + (edge + s.r * Math.cos(s.a)).toFixed(1) + '" cy="' + (edge - s.r * Math.sin(s.a)).toFixed(1) + '" r="' + DOT + '" style="animation-delay:' + (k - g.seats + i) * STEP_MS + 'ms"/>';
    }).join('') + '</g>';
  }).join('');
  return '<h3>' + L('Seats: {n} of {all}', {n:by.students.seats, all:all}) + '</h3>'
    + '<svg class="seats" viewBox="0 0 ' + 2 * edge + ' ' + (edge + DOT + 2) + '" role="img" aria-label="' + esc(GROUPS.map(function(g){ return g.name + ' ' + g.seats; }).join(', ')) + '">' + dots
    + '<text x="' + edge + '" y="' + (edge - 1) + '" text-anchor="middle">' + by.students.seats + '</text></svg>'
    + '<ul class="vkey">' + GROUPS.map(function(g){ return '<li><i class="v-' + g.id + '"></i>' + esc(g.name) + ' <b>' + g.seats + '</b></li>'; }).join('') + '</ul>'
    + '<p class="note">' + L('{n} seats make a majority.', {n:Math.floor(all / 2) + 1}) + '</p>';
}

// --- Votes: bars from one baseline, as shares of valid votes -----------------------------
function bars(){
  var list = [GROUPS[0], GROUPS[2], {id:'rest', name:L('{n} other lists', {n:rest.length}), votes:GROUPS[1].votes}], most = list[0].votes;
  return '<h3>' + L('Votes') + '</h3>' + list.map(function(g){
    return '<div class="vbar" title="' + esc(g.name) + ': ' + whole(g.votes) + '"><span>' + esc(g.name) + '</span><span class="t"><i class="v-' + g.id + '" style="width:' + (g.votes / most * 100).toFixed(1) + '%"></i></span><b>' + pct(g.votes / valid * 100) + '</b></div>';
  }).join('') + '<p class="note">' + L('Shares of {n} valid votes. Turnout: {share} of {all} registered voters.', {n:whole(valid), share:pct(E.turnout), all:whole(E.electorate)}) + '</p>';
}

// --- The map's key, and the municipality the reader points at -------------------------------
function key(){
  function ramp(id, name){ return '<li><span class="ramp r-' + id + '"><i></i><i></i><i></i></span>' + esc(name) + '</li>'; }
  return '<h3>' + L('On the map: who came first') + '</h3><ul class="vkey map">' + ramp('students', by.students.say) + ramp('united', by.united.say)
    + '<li><i class="v-others"></i>' + L('A minority list') + '</li></ul><p class="note">' + L('Darker means a bigger lead: under 10 points, 10 to 25, over 25.') + '</p><div id="vpick" aria-live="polite"></div>';
}
function show(p){
  var box = document.getElementById('vpick');
  picked = p;
  if(!box){ return; }
  if(!p){ box.innerHTML = '<p class="note">' + L('Point at or tap a municipality for its result.') + '</p>'; return; }
  box.innerHTML = '<b>' + esc(p.n.replace(', Belgrade', ', ' + town('Beograd'))) + '</b><br>' + esc(by.students.say) + ' ' + pct(p.s) + ' · ' + esc(by.united.say) + ' ' + pct(p.u)
    + (by[p.w] && p.w !== 'students' && p.w !== 'united' ? '<br>' + esc(by[p.w].say) + ' ' + pct(p.f) : '');
}

return {
  STOP:STOP,
  stop:function(id){
    var box = document.getElementById('votes'), on = id === STOP;
    view.votes(on ? FILE : null, show);
    if(box){ box.innerHTML = seats() + bars() + key(); show(picked); }
  }
};
})();
