// "Add a journey": the public's own walk, ride or run, drawn on the map as they enter it.
//
//   towns (typed or tapped) --> dashed line on the map --> one record --> Wil reviews it --> data/journeys.csv
//
// Nothing is sent or stored by this page until SUBMIT_URL is set; until then the reader
// copies the record and sends it to Wil in a direct message on X. Nothing appears on the map for others without review.
// Names of people are never asked for: walkers could face reprisals.
var AddForm = (function(){
'use strict';
var SUBMIT_URL = '';                       // where the form posts, once Wil has chosen a service
var X_NAME = '@geospatialfm', X_URL = 'https://x.com/geospatialfm';
var FIRST_DAY = '2024-11-01', MIN_STOPS = 2, MAX_STOPS = 40, CLOSE_KM = 4;
var MODES = [['walk', 'On foot'], ['bike', 'By bicycle'], ['run', 'Running']];
var box = document.getElementById('add'), stops = [], on = false;
function $(s){ return box.querySelector(s); }

box.innerHTML = '<h2>' + L('Add a journey we missed') + '</h2>'
  + '<p class="note">' + L('Did your group walk, ride or run? Tap the towns on the map in order, or type them.') + '</p>'
  + '<p class="warn">' + L('Do not name anyone or give contact details, and do not add a journey that could put someone at risk. Every entry is checked before it goes on the map, marked as sent in by the public.') + '</p>'
  + '<form novalidate><label for="a-mode">' + L('How?') + '</label><select id="a-mode">' + MODES.map(function(m){ return '<option value="' + m[0] + '">' + L(m[1]) + '</option>'; }).join('') + '</select>'
  + '<label for="a-town">' + L('Towns, in order') + '</label><input id="a-town" list="a-towns" autocomplete="off" placeholder="' + L('Type a town and press Enter, or tap the map') + '"><datalist id="a-towns"></datalist>'
  + '<ol></ol><p class="note sum"></p>'
  + '<div class="two"><div><label for="a-start">' + L('First day') + '</label><input id="a-start" type="date" min="' + FIRST_DAY + '"></div><div><label for="a-end">' + L('Last day') + '</label><input id="a-end" type="date" min="' + FIRST_DAY + '"></div></div>'
  + '<label for="a-who">' + L('Who, as a group?') + '</label><input id="a-who" maxlength="120" placeholder="' + L('About 40 students from Užice') + '">'
  + '<label for="a-goal">' + L('Going where, for what?') + '</label><input id="a-goal" maxlength="160">'
  + '<label for="a-link">' + L('A link that shows it: news story, public post or video') + '</label><input id="a-link" type="url" placeholder="https://">'
  + '<p class="err" role="alert"></p><div class="acts"></div></form>';
$('.acts').innerHTML = (SUBMIT_URL ? '<button type="submit" class="go">' + L('Send for review') + '</button>' : '')
  + '<button type="button" data-do="copy">' + L('Copy') + '</button><button type="button" data-do="save">' + L('Save as a file') + '</button><button type="button" data-do="clear">' + L('Clear') + '</button>';
if(!SUBMIT_URL){ $('.acts').insertAdjacentHTML('afterend', '<p class="send">' + L('To send it, press Copy, then paste it in a direct message to us on X.') + ' <a href="' + X_URL + '" target="_blank" rel="noopener">' + L('Message {who} on X', {who:X_NAME}) + '</a></p><p class="note">' + L('We will see the account you write from. Use one that is safe for you, and send a direct message, not a public post.') + '</p>'); }
$('#a-towns').innerHTML = Object.keys(DATA.places).sort().map(function(n){ return '<option value="' + esc(n) + '">'; }).join('');

function say(s){ $('.err').textContent = s || ''; }
function nearest(p){
  var best = null, far = CLOSE_KM;
  Object.keys(DATA.places).forEach(function(n){ var d = Trip.dist(p, DATA.places[n]); if(d < far){ far = d; best = n; } });
  return best;
}
function push(name, p){
  if(stops.length >= MAX_STOPS){ return say(L('That is the most towns one journey can have.')); }
  stops.push({name:name, p:p, day:''});
  say(); show();
}
function show(){
  var km = 0;
  $('ol').innerHTML = stops.map(function(s, n){
    if(n){ km += Trip.dist(stops[n - 1].p, s.p); }
    return '<li><b>' + (n + 1) + '</b><input data-n="' + n + '" data-k="name" maxlength="60" value="' + esc(s.name) + '" aria-label="' + L('Town {n}', {n:n + 1}) + '" placeholder="' + L('Name this place') + '">'
      + '<input data-n="' + n + '" data-k="day" type="date" min="' + FIRST_DAY + '" value="' + s.day + '" aria-label="' + L('Day there, if known') + '" title="' + L('Day there, if known') + '"><button type="button" data-drop="' + n + '" aria-label="' + L('Remove') + '">×</button></li>';
  }).join('');
  $('.sum').textContent = stops.length > 1 ? L('About {km} km in straight lines. Roads are added when the entry is reviewed.', {km:Math.round(km)}) : '';
  view.draft(on ? stops.map(function(s){ return s.p; }) : [], COLORS[$('#a-mode').value]);
}
function typed(){
  var q = $('#a-town').value.trim(), names = Object.keys(DATA.places);
  if(!q){ return; }
  var hit = names.filter(function(n){ return SEARCH.fold(n).t === SEARCH.fold(q).t || town(n).toLowerCase() === q.toLowerCase(); })[0];
  if(!hit){ return say(L('{town} is not in our list. Tap it on the map instead, then name it.', {town:q})); }
  $('#a-town').value = '';
  push(town(hit), DATA.places[hit]);
  view.go(DATA.places[hit]);
}
function record(){
  return {mode:$('#a-mode').value, start:$('#a-start').value, end:$('#a-end').value, people:$('#a-who').value.trim(), goal:$('#a-goal').value.trim(), link:$('#a-link').value.trim(),
    stops:stops.map(function(s){ return {name:s.name.trim(), lon:s.p[0], lat:s.p[1], day:s.day}; })};
}
function problem(r){
  if(r.stops.length < MIN_STOPS){ return L('Add at least two towns.'); }
  if(r.stops.some(function(s){ return !s.name; })){ return L('Name every place on the route.'); }
  if(!r.start || !r.end){ return L('Give the first and the last day.'); }
  if(r.start < FIRST_DAY || r.end < r.start){ return L('Check the dates: the last day must not be before the first, and none before 1 November 2024.'); }
  if(r.stops.some(function(s){ return s.day && (s.day < r.start || s.day > r.end); })){ return L('A town has a day outside the journey.'); }
  if(!/^https:\/\/[^\s.]+\.\S+$/.test(r.link)){ return L('Add a link that starts with https://, so the journey can be checked.'); }
  return '';
}
function good(){ var r = record(), p = problem(r); say(p); return p ? null : r; }

box.addEventListener('input', function(ev){ var n = ev.target.dataset.n; if(n !== undefined){ stops[n][ev.target.dataset.k] = ev.target.value; } });
$('#a-mode').addEventListener('change', show);
$('#a-town').addEventListener('keydown', function(ev){ if(ev.key === 'Enter'){ ev.preventDefault(); typed(); } });
$('#a-town').addEventListener('change', typed);
box.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b){ return; }
  if(b.dataset.drop !== undefined){ stops.splice(+b.dataset.drop, 1); return show(); }
  if(b.dataset.do === 'clear'){ stops = []; $('form').reset(); say(); return show(); }
  if(b.dataset.do !== 'copy' && b.dataset.do !== 'save'){ return; }
  var r = good(), text = r && JSON.stringify(r, null, 1);
  if(!r){ return; }
  if(b.dataset.do === 'copy'){
    return navigator.clipboard.writeText(text).then(function(){ say(SUBMIT_URL ? L('Copied.') : L('Copied. Now paste it in a direct message to {who} on X.', {who:X_NAME})); }, function(){ say(L('The browser blocked copying. Save it as a file instead.')); });
  }
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type:'application/json'}));
  a.download = 'journey.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('form').addEventListener('submit', function(ev){
  ev.preventDefault();
  var r = SUBMIT_URL && good();
  if(!r){ return; }
  fetch(SUBMIT_URL, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(r)})
    .then(function(x){ if(!x.ok){ throw new Error(x.status); } stops = []; $('form').reset(); show(); say(L('Sent. Thank you. It will be checked before it appears.')); })
    .catch(function(){ say(L('It could not be sent. Your entry is still here: try again, or save it as a file.')); });
});

return {
  // The form is open: map taps add towns.
  open:function(yes){
    on = yes;
    view.onTap(yes ? function(p){ var n = nearest(p); push(n ? town(n) : '', n ? DATA.places[n] : p); } : null);
    view.ready(show);
  }
};
})();
