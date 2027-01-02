// The AI notice (Wil, 2027-01-02): every app says it is AI-generated, wherever the reader is in it.
// The same file in every GIS for Equity app; change one, copy to all.
//
//   map          |  a strip of its own under the map, above every layer, with no way to close it
//   [ notice ]   |  while a full-screen box or the tutorial is open: at the foot of the screen, the box ends above it
//   timeline     |  the same words open the splash screen and the About text
//
// Put the tag right after the map's element. All settings are optional:
//   data-map     what gives up the strip's height on a desktop        (#map; "none": the strip is in the page's flow)
//   data-foot    the height of what lies under the map, in CSS        (var(--panelH))
//   data-left, data-right   the strip's sides, in CSS                 (the docked panels' edges)
//   data-phone   widest phone layout, in px                           (700)
//   data-fixed   "phone": the page itself scrolls on phones, so the strip is pinned to the foot of the screen
//   data-splash, data-about   where the longer notice goes: under that element's first heading
//   data-made    what AI made, for About: text or code, translation, voice
//   data-over    more full-screen boxes, as selectors
(function(){
'use strict';
var X = '<bdi><a href="https://x.com/geospatialfm" target="_blank" rel="noopener">@geospatialfm</a></bdi>';
var CHECK_MS = 150;            // how often to look for a box opening or closing
var TEXT_PX = 15, TEXT_LEAST_PX = 11;      // between wide side panels the strip's text shrinks this far, then the strip widens
var FULL_SHARE = 0.5;          // a fixed box over this share of the window counts as full-screen
var BOXES = '#about,#intro,#splash,#end,#endBox,#big,.recfull,.finfull,dialog[open]';
var TOUR = '#tour-say';
var WORDS = {
  en:{note:'This app is AI-generated and could contain errors.', fix:'Corrections are welcome', check:'Check the sources it names before relying on it.',
    text:'AI wrote the code and the explanatory text.', code:'AI wrote the code.', translation:'AI translated the text.', voice:'A computer voice reads the narration.'},
  sr:{note:'Napravila veštačka inteligencija; moguće su greške.', fix:'Ispravke su dobrodošle:', check:'Proverite navedene izvore pre nego što se na nju oslonite.',
    long:'Ovu aplikaciju je napravila veštačka inteligencija i može da sadrži greške.',
    text:'Veštačka inteligencija je napisala kod i objašnjenja.', code:'Veštačka inteligencija je napisala kod.', translation:'Veštačka inteligencija je prevela tekst.', voice:'Naraciju čita računarski glas.'},
  ar:{note:'أُنشئ هذا التطبيق بالذكاء الاصطناعي، وقد يحتوي على أخطاء.', fix:'نرحّب بالتصويبات:', check:'راجع المصادر المذكورة فيه قبل الاعتماد عليه.',
    text:'كتب الذكاء الاصطناعي الشيفرة والنصوص التوضيحية.', code:'كتب الذكاء الاصطناعي الشيفرة.', translation:'وترجم الذكاء الاصطناعي النص.', voice:'ويقرأ السردَ صوتٌ حاسوبي.'},
  km:{note:'កម្មវិធីនេះបង្កើតដោយបញ្ញាសិប្បនិម្មិត (AI) ហើយអាចមានកំហុស។', fix:'សូមស្វាគមន៍ការកែតម្រូវ៖', check:'សូមពិនិត្យប្រភពដែលបានបញ្ជាក់ មុននឹងពឹងផ្អែកលើវា។',
    text:'AI បានសរសេរកូដ និងអត្ថបទពន្យល់។', code:'AI បានសរសេរកូដ។', translation:'AI បានបកប្រែអត្ថបទ។', voice:'សំឡេងកុំព្យូទ័រអានការនិទាន។'}
};
var tag = document.currentScript, set = tag.dataset;
// The planner opens inside DeKalb's page, which already shows the strip.
try { if(window.parent !== window && window.parent.document.getElementById('aiNote')){ return; } } catch(e){ /* framed by another site: show it */ }

var flow = set.map === 'none', foot = set.foot || 'var(--panelH)', phone = +(set.phone || 700), pinned = set.fixed === 'phone';
var css = document.createElement('style');
css.textContent = ':root{--aiH:26px}'
  + '#aiNote{position:' + (flow ? 'relative' : 'absolute') + ';left:' + (set.left || 'var(--dock-left-at,0px)') + ';right:' + (set.right || 'var(--dock-right-at,0px)') + ';bottom:' + foot + ';'
  + 'flex:none;height:var(--aiH);box-sizing:border-box;margin:0;border:0;z-index:10000;pointer-events:none;background:#ffd400;color:#111;'
  + 'font:700 15px/var(--aiH) -apple-system,"Segoe UI",Arial,sans-serif;text-align:center;white-space:nowrap;padding:0 8px}'
  + (flow ? '#aiNote{left:auto;right:auto;bottom:auto}' : '@media (min-width:' + (phone + 1) + 'px){' + (set.map || '#map') + '{bottom:calc(' + foot + ' + var(--aiH))!important}}')
  + '#aiNote a,.aiSay a{color:#0b3d91!important;text-decoration:underline;pointer-events:auto}'
  + '.aiSay{background:#ffd400!important;color:#111!important;border-radius:8px;padding:8px 12px!important;margin:8px 0 12px!important;font-weight:700;font-size:14.5px;line-height:1.4;pointer-events:auto}'
  // Phones: two lines, the notice and then where to send corrections.
  + '@media (max-width:' + phone + 'px){:root{--aiH:40px}#aiNote{position:relative;left:auto;right:auto;bottom:auto;width:100%;min-width:0!important;font-size:13px!important;line-height:18px;padding:2px 6px}#aiNote span{display:block}'
  + (pinned ? '#aiNote{position:fixed;left:0;right:0;bottom:0}body{padding-bottom:var(--aiH)}' : '') + '}'
  + '#aiNote.foot{position:fixed!important;left:0!important;right:0!important;bottom:0!important;top:auto!important;width:auto!important}'
  // #aiRank matches nothing: it lends the rule an id's rank, above the apps' own #box rules.
  + 'html body.aiFoot :is(#aiRank,.aiClear){bottom:var(--aiH)!important}'
  + '#tour-say{padding-bottom:30px!important}'                  // a card at the screen's foot keeps its buttons above the strip
  + '.dock-pill{bottom:calc(' + foot + ' + var(--aiH) + 6px)!important}';
document.head.appendChild(css);

var note = document.createElement('div'), shown = null, cleared = [], need = 0;
note.id = 'aiNote';
note.setAttribute('role', 'note');
tag.parentNode.insertBefore(note, tag);

function words(){ return WORDS[(window.LANG || document.documentElement.lang || 'en').slice(0, 2)] || WORDS.en; }

function say(){
  var w = words();
  if(w === shown){ return; }
  shown = w; need = 0;
  note.dir = w === WORDS.ar ? 'rtl' : 'ltr';
  note.innerHTML = '<span>' + w.note + '</span> <span>' + w.fix + ' ' + X + '.</span>';
}

// The longer notice, under the first heading of the splash screen or About; put back if the app redraws that text.
function tell(where, made){
  var el = where && document.querySelector(where);
  if(!el){ return; }
  var heading = /^H\d$/.test(el.tagName) ? el : el.querySelector('h1,h2'), box = heading ? heading.parentNode : el;
  if(box.querySelector(':scope > .aiSay')){ return; }
  var w = words(), p = document.createElement('p');
  p.className = 'aiSay';
  p.innerHTML = [w.long || w.note].concat(made.map(function(k){ return w[k]; }), w.check, w.fix + ' ' + X + '.').join(' ');
  box.insertBefore(p, heading ? heading.nextSibling : box.firstChild);
}

// One line, as large as the space between the side panels allows. Phones have two lines and a fixed size.
function fit(){
  if(innerWidth <= phone){ return; }
  if(!need){
    var pen = document.createElement('canvas').getContext('2d');
    pen.font = getComputedStyle(note).font.replace(/[\d.]+px/, TEXT_PX + 'px');
    need = Math.ceil(pen.measureText(note.textContent).width) + 2 * 8 + 4;
    note.style.minWidth = Math.ceil(need * TEXT_LEAST_PX / TEXT_PX) + 'px';
  }
  var px = Math.max(TEXT_LEAST_PX, Math.min(TEXT_PX, TEXT_PX * note.clientWidth / need)).toFixed(1) + 'px';
  if(note.style.fontSize !== px){ note.style.fontSize = px; }
}

function visible(el){ return !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'; }

function full(el){
  if(!visible(el)){ return false; }
  if(el.matches('dialog')){ return true; }
  var r = el.getBoundingClientRect();
  return getComputedStyle(el).position === 'fixed' && r.width * r.height > FULL_SHARE * innerWidth * innerHeight;
}

// A modal dialog lies in the browser's top layer, above any z-index: the strip joins it there, last, so on top.
function topLayer(on){
  if(!note.showPopover || on === note.hasAttribute('popover')){ return; }
  if(!on){ note.hidePopover(); note.removeAttribute('popover'); return; }
  note.setAttribute('popover', 'manual');
  note.showPopover();
}

function place(){
  say();
  tell(set.splash, []);
  tell(set.about, (set.made || 'text').split(','));
  var boxes = [].filter.call(document.querySelectorAll(BOXES + (set.over ? ',' + set.over : '')), full);
  var atFoot = boxes.length > 0 || [].some.call(document.querySelectorAll(TOUR), visible);
  note.classList.toggle('foot', atFoot);
  document.body.classList.toggle('aiFoot', atFoot);
  // Boxes that fill the window by their edges end above the strip; one drawn to size (.finfull, .recfull) measures it itself.
  var clear = boxes.filter(function(el){ return !el.matches('dialog,.finfull,.recfull'); });
  cleared.forEach(function(el){ if(clear.indexOf(el) < 0){ el.classList.remove('aiClear'); } });
  clear.forEach(function(el){ el.classList.add('aiClear'); });
  cleared = clear;
  fit();
  topLayer(boxes.some(function(el){ return el.matches('dialog:modal'); }));
}
say();
document.addEventListener('DOMContentLoaded', place);
setInterval(place, CHECK_MS);
})();
