// The next-to-last stop's trains, where the published timetable puts them. Not live positions.
//
//   data/trains.csv --> [minute, km] of each train --> a badge on the line
//
//   Trains.stop(id, play)  a stop is on show; the trains run only at Trains.STOP
//   Trains.opening(id, s)  trains run up and down the first section at the stop where it opens, s seconds into it
//   Trains.now()           go to the present time in Serbia, if a train is running
//
// "Now" follows the clock in Belgrade. "Whole day" runs the timetable fast, again and again.
var Trains = (function(){
'use strict';
var STOP = 'now', DAY = 1440, FIRST = 240, DAY_S = 75, FAST_MS = 50, SLOW_MS = 1000;      // FIRST: the fast day starts at 04:00
var OPENING = 'open1', FIRST_SECTION = 'bg-ns', SHUTTLES = 3, RIDE_S = 9;      // an illustration: how many trains, and seconds from end to end
var T = DATA.trains, line = {line:T.line, at:[0], km:0};
T.line.forEach(function(p, n){ if(n){ line.at.push(line.at[n - 1] + Trip.dist(T.line[n - 1], p)); } });
line.km = line.at[line.at.length - 1];
var hud = document.getElementById('hud'), bar = document.getElementById('tr'), on = false, mode = 'now', began = 0, timer = null, listed = null;
var clockOf = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Belgrade', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});

function two(n){ return (n < 10 ? '0' : '') + n; }
function hhmm(m){ m = Math.floor(m) % DAY; return two(Math.floor(m / 60)) + ':' + two(m % 60); }
function minuteNow(){ var p = clockOf.format(new Date()).split(':'); return +p[0] * 60 + +p[1] + p[2] / 60; }
function minute(){
  if(mode === 'day'){ return FIRST + (performance.now() - began) / 1000 % DAY_S / DAY_S * DAY; }
  return minuteNow();
}
// Kilometers from Belgrade at a minute of the day, or null when the train is not running.
function km(x, m){
  var k = x.at;
  if(m < k[0][0]){ m += DAY; }                                   // a train from yesterday, still on its way after midnight
  if(m < k[0][0] || m > k[k.length - 1][0]){ return null; }
  for(var n = 1; m > k[n][0]; n++){}
  return k[n - 1][1] + (k[n][1] - k[n - 1][1]) * (m - k[n - 1][0]) / (k[n][0] - k[n - 1][0]);
}
function say(x){ return x.type + ' ' + x.n + ': ' + town(x.from) + ' ' + hhmm(x.at[0][0]) + ' → ' + town(x.to) + ' ' + hhmm(x.at[x.at.length - 1][0]); }
function next(m){
  return T.list.map(function(x){ return x.at[0][0]; }).sort(function(a, b){ return (a - m + DAY) % DAY - (b - m + DAY) % DAY; })[0];
}
function paint(){
  var m = minute(), out = [];
  T.list.forEach(function(x){ var k = km(x, m % DAY); if(k !== null){ out.push({x:x, id:x.n, soko:x.type === 'Soko', say:say(x), p:Trip.spot(line, k).p}); } });
  view.trains(out);
  hud.querySelector('.date').textContent = hhmm(m);
  hud.querySelector('.sums').textContent = (out.length ? L('Trains on the line: {n}.', {n:out.length}) : L('No trains now. The next leaves at {time}.', {time:hhmm(next(m % DAY))})) + ' ' + L('By timetable, not live.');
  var key = out.map(function(o){ return o.id; }).join(), box = document.getElementById('trains');
  if(!box || key === listed && box.firstChild){ return; }
  listed = key;
  box.innerHTML = '<h3>' + L('On the line') + '</h3><ul>' + (out.map(function(o){ return '<li' + (o.soko ? ' class="soko"' : '') + '>' + esc(o.say) + '</li>'; }).join('') || '<li>' + L('No trains') + '</li>') + '</ul>';
}
function set(to){
  mode = to; began = performance.now();
  bar.querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.tr === to)); });
  clearInterval(timer);
  timer = setInterval(paint, to === 'day' ? FAST_MS : SLOW_MS);
  paint();
}
// The present time, or the fast day while no train is running (at night).
function best(){ var m = minuteNow(); return T.list.some(function(x){ return km(x, m) !== null; }) ? 'now' : 'day'; }
bar.addEventListener('click', function(ev){ var b = ev.target.closest('button'); if(b){ set(b.dataset.tr); } });

var section = DATA.rail.filter(function(r){ return r.id === FIRST_SECTION; })[0], shuttling = false;
// Evenly spaced trains, there and back. No 2022 timetable is at hand, so the badge says it is an illustration.
function opening(id, s){
  if(id !== OPENING){
    if(shuttling && !on){ view.trains([]); }
    shuttling = false;
    return;
  }
  shuttling = true;
  var out = [];
  for(var n = 0; n < SHUTTLES; n++){
    var lap = (s / RIDE_S + 2 * n / SHUTTLES) % 2;
    out.push({id:n + 1, soko:true, say:L('Illustration, not a timetable'), p:Trip.part(section, lap > 1 ? 2 - lap : lap).slice(-1)[0]});
  }
  view.trains(out);
}

return {
  STOP:STOP, opening:opening,
  now:function(){ if(on){ set(best()); } },
  stop:function(id, play){
    var was = on;
    on = id === STOP;
    bar.hidden = !on;
    if(!on){ if(was){ clearInterval(timer); view.trains([]); } return; }
    if(!was || play && mode === 'now'){ set(play ? 'day' : best()); } else { paint(); }
  }
};
})();
