// The story's clock and geometry; nothing here touches the page.
//
//   play seconds --> stop + share of it --> date --> how far each journey is
//
//   Trip.total              length of the whole story, in seconds at 1x
//   Trip.at(t)              {i, f, part, date, u}: stop, share of it, its part, the date, active hours since the part began
//   Trip.start(i)           the second at which stop i begins
//   Trip.km(j, at)          km journey j has covered at that moment
//   Trip.spot(j, km)        {p, line}: the place that far along, and the line up to it
//   Trip.shot(at)           {key, journeys | rail | places | goal}: what the camera shows, from the shots column of data/steps.csv
//   m.at, m.day, m.n        when each picture of DATA.media appears (seconds), its date, its place in that order
//   Trip.measure(x)         x with the lengths Trip.part needs along x.line
//   Trip.built(section, d)  share of a railway section built by a date, 0 to 1
//
// A stop told in parts (the parts column) runs the calendar once for each: what happened "meanwhile" plays when it is told.
// The opening (INTRO) and the stop ALL run every journey again, all at once: those within Serbia arrive as its second shot begins, those abroad at the end,
// or in the opening as the globe appears.
// People move from 09:00 to 18:00, so nights take no time in the story.
var Trip = (function(){
'use strict';
var DAY_MS = 864e5, H = DATA.dayH, MORNING = 9;
var WORDS_S = 2.9, READ_LEAST_S = 9, JOURNEY_LEAST_S = 16, PER_JOURNEY_S = 1, VOICE_LEAD_S = 0.8, VOICE_REST_S = 1.2;
var SHOW_S = 2.6, TIE_KM = 1, AFTERNOON = 0.7;   // a picture's least time on show; part of the day it appears
var LEAD = 0.06, HOLD = 0.16;                    // shares of a stop before anyone sets off, and after all arrive
var INTRO = 'intro', INTRO_REST_S = 3;             // the opening, and its extra time at the end to press a button
var ALL = 'every', NORTH = 46.2, ALL_HOLD = 0.2;   // the closing stop; Serbia's northern edge; its share left after the last arrival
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
DATA.journeys.forEach(function(j){ byId[j.id] = j; j.at = along(j.line); j.t0 = day(j.start); j.abroad = j.line[j.line.length - 1][1] > NORTH; });
DATA.rail.forEach(function(s){
  if(s.line[0][1] > s.line[s.line.length - 1][1]){ s.line.reverse(); }   // from Belgrade north
  s.at = along(s.line); s.t0 = day(s.start); s.t1 = day(s.end);
});

var total = 0;
DATA.steps.forEach(function(s){
  s.js = s.journeys.map(function(id){ return byId[id]; });
  s.t0 = day(s.start); s.t1 = day(s.end); s.intro = s.id === INTRO; s.all = s.intro || s.id === ALL;
  var read = Math.max(READ_LEAST_S, s.text.split(/\s+/).length / WORDS_S);
  s.said = s.voice[LANG];                        // the narration's length; its stop is never shorter
  s.dur = Math.max(s.js.length ? Math.max(JOURNEY_LEAST_S, read) + PER_JOURNEY_S * s.js.length : read, s.said ? VOICE_LEAD_S + s.said + VOICE_REST_S : 0);
  if(s.intro){
    s.dur += INTRO_REST_S;
    var cue = DATA.intro[LANG];                  // the camera follows the voice, in either language
    [0, cue.border, cue.ask].forEach(function(c, n){ s.shots[n] = [n ? (VOICE_LEAD_S + c) / s.dur : 0, s.shots[n][1]]; });
  }
  s.from = total; total += s.dur;
  s.parts = s.parts.length ? s.parts : [{from:LEAD, to:1 - HOLD, start:s.start, end:s.end, ids:s.journeys}];
  s.parts.forEach(function(p){ p.t0 = day(p.start); p.hours = (Math.round((day(p.end) - p.t0) / DAY_MS) + 1) * H; });
});

// --- Media: each item appears at its date, kept inside its stop ------------------
// The part of a stop a picture belongs to: the one with a journey nearest to its place, the first if they tie.
function partFor(s, m){
  var best = s.parts[0], least = Infinity;
  s.parts.forEach(function(p){
    var d = Math.min.apply(null, p.ids.map(function(id){ return Math.min.apply(null, byId[id].line.map(function(c){ return dist(c, m.p); })); }));
    if(d < least - TIE_KM){ best = p; least = d; }
  });
  return best;
}
DATA.media.forEach(function(m){ m.day = m.date.length === 10 ? day(m.date) : 0; });
DATA.steps.forEach(function(s){
  var mine = DATA.media.filter(function(m){ return m.step === s.id; }), gap = Math.min(SHOW_S, s.dur * 0.85 / Math.max(1, mine.length));
  mine.forEach(function(m, k){
    var p = s.js.length ? partFor(s, m) : s.parts[0];
    var due = s.js.length ? ((m.day - p.t0) / DAY_MS + AFTERNOON) * H / p.hours : k / mine.length;
    m.due = Math.max(0, Math.min(1, due)) * (p.to - p.from) + p.from;
  });
  mine.sort(function(a, b){ return a.due - b.due; });
  mine.forEach(function(m, k){ m.at = Math.max(s.from + m.due * s.dur, k ? mine[k - 1].at + gap : 0); });
  // Late ones move back, so the last still has its time.
  for(var k = mine.length - 1, end = s.from + s.dur; k >= 0; k--){ mine[k].at = Math.min(mine[k].at, end - gap * (mine.length - k)); }
});
DATA.media.sort(function(a, b){ return a.at - b.at; }).forEach(function(m, n){ m.n = n; });

function at(t){
  t = Math.max(0, Math.min(total, t));
  var i = DATA.steps.length - 1;
  while(i > 0 && DATA.steps[i].from > t){ i--; }
  var s = DATA.steps[i], f = Math.min(1, (t - s.from) / s.dur), n = s.parts.length - 1, p, m;
  while(n > 0 && f < s.parts[n].from){ n--; }
  p = s.parts[n];
  m = Math.max(0, Math.min(1, (f - p.from) / (p.to - p.from)));
  if(!s.js.length && s.said){ m = Math.max(0, Math.min(1, (t - s.from - VOICE_LEAD_S) / s.said)); }   // what is being built is done on the last word
  if(!s.js.length){ return {i:i, f:f, u:0, date:s.t0 + m * (s.t1 - s.t0)}; }
  var u = m * p.hours, d = Math.min(p.hours / H - 1, Math.floor(u / H));
  return {i:i, f:f, part:n, u:u, date:p.t0 + d * DAY_MS + (MORNING + u - d * H) * 36e5};
}
function shot(a){
  var s = DATA.steps[a.i], n = s.shots.length - 1;
  if(n < 0){ return {key:s.id}; }
  while(n > 0 && a.f < s.shots[n][0]){ n--; }
  var ids = s.shots[n][1], out = {key:s.id + n};
  if(ids[0] === 'goal' || ids[0] === 'country' || ids[0] === 'world'){ out[ids[0]] = true; return out; }
  out.journeys = ids[0] === 'all' ? s.js : ids.map(function(id){ return byId[id]; }).filter(Boolean);
  out.places = ids.filter(function(id){ return id[0] === '@'; }).map(function(id){ return DATA.places[id.slice(1)]; });
  out.rail = DATA.rail.filter(function(r){ return ids.indexOf(r.id) >= 0; });
  return out;
}
function partOf(s, j){ return s.parts.findIndex(function(p){ return p.ids.indexOf(j.id) >= 0; }); }
function km(j, a){
  var s = DATA.steps[a.i];
  if(s.all){ return j.km * Math.max(0, Math.min(1, (a.f - LEAD) / ((j.abroad ? s.intro ? s.shots[2][0] : 1 - ALL_HOLD : s.shots[1][0]) - LEAD))); }
  if(s.journeys.indexOf(j.id) < 0){ return j.t0 < s.t0 ? j.km : 0; }
  var n = partOf(s, j), h = a.u - (j.t0 - s.parts[n].t0) / DAY_MS * H, k = j.anchors;
  if(n !== a.part){ return n < a.part ? j.km : 0; }
  if(h <= 0){ return 0; }
  for(n = 1; n < k.length; n++){
    if(h < k[n][0]){ return k[n - 1][1] + (k[n][1] - k[n - 1][1]) * (h - k[n - 1][0]) / (k[n][0] - k[n - 1][0]); }
  }
  return j.km;
}
return {
  total:total, LEAD:LEAD, HOLD:HOLD, VOICE_LEAD_S:VOICE_LEAD_S, at:at, shot:shot, km:km, partOf:partOf, journey:byId, DAY_MS:DAY_MS,
  start:function(i){ return DATA.steps[i].from; },
  spot:function(j, k){ return cut(j.line, j.at, Math.min(1, k / j.km)); },
  measure:function(x){ x.at = along(x.line); return x; },
  part:function(s, share){ return cut(s.line, s.at, share).line; },
  built:function(s, d){ return Math.max(0, Math.min(1, (d - s.t0) / (s.t1 - s.t0))); },
  dist:dist
};
})();
