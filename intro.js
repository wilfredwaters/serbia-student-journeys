// The opening, for people with little time (Wil, 2027-01-01): every journey at once, the call to action, then an invitation to stay.
//
//   narration --> Serbia --> over the border --> the turning globe: "Where will you move?" --> "keep watching" --> stop 1
//
// The map has the whole window while it plays; a line of text follows the voice, for those without sound.
// Cues, in data/intro.json: the seconds of the clip at which each line begins.
//   Intro.show(seconds)   the line for that moment of the clip; null takes it away
//   Intro.on(fn)          fn('plan' | 'story') when a button is pressed
var Intro = (function(){
'use strict';
var C = DATA.intro[LANG], then = function(){};
var LINES = [
  [0, L('This app is AI-generated and could contain errors')],
  [C.start, L('{n} walks, rides and runs by Serbia’s students', {n:DATA.journeys.length})],
  [C.cause, L('After a station canopy fell and killed 16 people')],
  [C.border, L('Over the border, to Strasbourg and Brussels')],
  [C.won, L('Then their list won the election')],
  [C.ask, L('Where will you move?')]
];
var el = document.createElement('div'), now = -1;
el.id = 'call'; el.hidden = true;
el.innerHTML = '<p class="big" aria-hidden="true"></p><div class="foot"><button type="button" class="go" data-intro="plan">' + L('Map your movement') + '</button><div class="more"><p>' + L('Want to know the full story? Keep watching.') + '</p><button type="button" data-intro="story">' + L('Start the story now') + ' ›</button></div></div>';
document.getElementById('map').appendChild(el);
el.addEventListener('click', function(ev){ var b = ev.target.closest('button'); if(b){ ev.stopPropagation(); then(b.dataset.intro); } });
return {
  show:function(s){
    el.hidden = s === null;
    if(el.hidden){ now = -1; return; }
    var n = LINES.length - 1;
    while(n > 0 && s < LINES[n][0]){ n--; }
    el.classList.toggle('ask', s >= C.ask);
    el.classList.toggle('stay', s >= C.more);
    if(n === now){ return; }
    now = n;
    var p = el.firstChild;
    p.textContent = LINES[n][1];
    p.classList.remove('in'); void p.offsetWidth; p.classList.add('in');       // fades in again with each line
  },
  on:function(fn){ then = fn; }
};
})();
