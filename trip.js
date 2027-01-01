// The story's clock and geometry; nothing here touches the page.
//
//   play seconds --> stop + share of it --> date --> how far each journey is
//
//   Trip.total              length of the whole story, in seconds at 1x
//   Trip.at(t)              {i, f, date, u}: stop, share of it, the date, active hours since the stop began
//   Trip.start(i)           the second at which stop i begins
//   Trip.km(j, at)          km journey j has covered at that moment
//   Trip.spot(j, km)        {p, line}: the place that far along, and the line up to it
//   Trip.shot(at)           {key, journeys | rail | goal}: what the camera shows, from the shots column of data/steps.csv
//   Trip.built(section, d)  share of a railway section built by a date, 0 to 1
//
// People move from 09:00 to 18:00, so nights take no time in the story.
var Trip = (function(){
'use strict';
var DAY_MS = 864e5, H = DATA.dayH, MORNING = 9;
var WORDS_S = 2.9, READ_LEAST_S = 9, JOURNEY_LEAST_S = 16, PER_JOURNEY_S = 1, VOICE_LEAD_S = 0.8, VOICE_REST_S = 1.2;
var FINISH_S = 7;                                // a stop that opens on a railway section first shows it completed, then is read
var LEAD = 0.06, HOLD = 0.16;                    // shares of a stop before anyone sets off, and after all arrive
var R = 6371, RAD = Math.PI / 180;

// The stops, journeys and captions in the reader's language.
if(LANG === 'sr'){ [DATA.steps, DATA.journeys, DATA.media].forEach(function(list){ list.forEach(function(x){ Object.assign(x, x.sr.caption ? {cap:x.sr.caption} : x.sr); }); }); }

function day(s){ return Date.parse(s + 'T00:00:00Z'); }
function dist(a, b){
  var x = (b[0] - a[0]) * RAD * Math.cos((a[1] + b[1]) / 2 * RAD), y = (b[1] - a[1]) * RAD;
  return R * Math.hypot(x, y);
}
function along(line){
  var at = [0];
  for(var i = 1; i < line.length; i++){ at.push(at[i - 1] + dist(line[i - 1], line[i])); }
  return at;
}
function cut(line, at, share){
  var want = share * at[at.length - 1], lo = 0, hi = at.length - 1;
  while(hi - lo > 1){ var m = (lo + hi) >> 1; if(at[m] <= want){ lo = m; } else { hi = m; } }
  var s = at[hi] > at[lo] ? Math.min(1, (want - at[lo]) / (at[hi] - at[lo])) : 0;
  var p = [line[lo][0] + (line[hi][0] - line[lo][0]) * s, line[lo][1] + (line[hi][1] - line[lo][1]) * s];
  return {p:p, line:line.slice(0, lo + 1).concat([p])};
}

var byId = {};
DATA.journeys.forEach(function(j){ byId[j.id] = j; j.at = along(j.line); j.t0 = day(j.start); });
DATA.rail.forEach(function(s){
  if(s.line[0][1] > s.line[s.line.length - 1][1]){ s.line.reverse(); }   // from Belgrade north
  s.at = along(s.line); s.t0 = day(s.start); s.t1 = day(s.end);
});

var total = 0;
DATA.steps.forEach(function(s){
  s.js = s.journeys.map(function(id){ return byId[id]; });
  s.t0 = day(s.start); s.t1 = day(s.end);
  s.finish = s.shots.some(function(x){ return x[0] === 'finish'; }) ? FINISH_S : 0;
  s.voiceAt = s.finish + VOICE_LEAD_S;
  var read = s.finish + Math.max(READ_LEAST_S, s.text.split(/\s+/).length / WORDS_S);
  s.said = s.voice[LANG];                        // the narration's length; its stop is never shorter
  s.dur = Math.max(s.js.length ? Math.max(JOURNEY_LEAST_S, read) + PER_JOURNEY_S * s.js.length : read, s.said ? s.voiceAt + s.said + VOICE_REST_S : 0);
  s.from = total; total += s.dur;
  s.hours = (Math.round((s.t1 - s.t0) / DAY_MS) + 1) * H;
});

function at(t){
  t = Math.max(0, Math.min(total, t));
  var i = DATA.steps.length - 1;
  while(i > 0 && DATA.steps[i].from > t){ i--; }
  var s = DATA.steps[i], f = Math.min(1, (t - s.from) / s.dur), m = Math.max(0, Math.min(1, (f - LEAD) / (1 - LEAD - HOLD)));
  if(s.finish){ m = Math.max(0, Math.min(1, (t - s.from - 1) / (s.finish - 2))); }   // a second of stillness before and after
  if(!s.js.length){ return {i:i, f:f, u:0, date:s.t0 + m * (s.t1 - s.t0)}; }
  var u = m * s.hours, d = Math.min(s.hours / H - 1, Math.floor(u / H));
  return {i:i, f:f, u:u, date:s.t0 + d * DAY_MS + (MORNING + u - d * H) * 36e5};
}
function shot(a){
  var s = DATA.steps[a.i], n = s.shots.length - 1;
  if(n < 0){ return {key:s.id}; }
  while(n > 0 && a.f < (s.shots[n][0] === 'finish' ? s.finish / s.dur : s.shots[n][0])){ n--; }
  var ids = s.shots[n][1], out = {key:s.id + n};
  if(ids[0] === 'goal' || ids[0] === 'country'){ out[ids[0]] = true; return out; }
  out.journeys = ids[0] === 'all' ? s.js : ids.map(function(id){ return byId[id]; }).filter(Boolean);
  out.rail = DATA.rail.filter(function(r){ return ids.indexOf(r.id) >= 0; });
  return out;
}
function km(j, a){
  var s = DATA.steps[a.i];
  if(s.journeys.indexOf(j.id) < 0){ return j.t0 < s.t0 ? j.km : 0; }
  var h = a.u - (j.t0 - s.t0) / DAY_MS * H, k = j.anchors;
  if(h <= 0){ return 0; }
  for(var n = 1; n < k.length; n++){
    if(h < k[n][0]){ return k[n - 1][1] + (k[n][1] - k[n - 1][1]) * (h - k[n - 1][0]) / (k[n][0] - k[n - 1][0]); }
  }
  return j.km;
}
return {
  total:total, LEAD:LEAD, HOLD:HOLD, at:at, shot:shot, km:km, journey:byId, DAY_MS:DAY_MS,
  start:function(i){ return DATA.steps[i].from; },
  spot:function(j, k){ return cut(j.line, j.at, Math.min(1, k / j.km)); },
  part:function(s, share){ return cut(s.line, s.at, share).line; },
  built:function(s, d){ return Math.max(0, Math.min(1, (d - s.t0) / (s.t1 - s.t0))); },
  dist:dist
};
})();
