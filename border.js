// Serbia's border, by reader (Wil, 2027-01-01).
//
//   in Serbian, or from Serbia  -->  Kosovo inside Serbia's border, no line between them
//   everyone else               -->  a dashed line between them: disputed
//
// "From Serbia" is the device's time zone: no location is asked for and nothing is sent. Kosovo has no time zone of its own
// and shares Serbia's, so a browser set to Albanian, or to Kosovo as its region, counts as outside Serbia.
var Border = (function(){
'use strict';
var ZONE = 'Europe/Belgrade', ELSEWHERE = /^sq\b|-XK$/i, NAMED_ZOOM = 5;      // NAMED_ZOOM: from here on the tiles say whose border a line is
function serbian(lang, zone, tongues){
  return lang === 'sr' || zone === ZONE && !tongues.some(function(t){ return ELSEWHERE.test(t); });
}
var asked = new URLSearchParams(location.search).get('border');               // ?border=serbian or ?border=disputed, to preview either
var ours = asked ? asked === 'serbian' : serbian(LANG, Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.languages || [navigator.language || '']);

// The background map draws the line solid: take it out, and draw it dashed unless it is not to be shown.
function side(l, r){ return ['all', ['==', ['get', 'adm0_l'], l], ['==', ['get', 'adm0_r'], r]]; }
function dress(base, line){
  var pair = ['any', side('XKK', 'SRB'), side('SRB', 'XKK')], at = base.layers.findIndex(function(l){ return l.id === 'boundary_2'; }), solid = base.layers[at];
  var look = {'line-color':'hsl(0,0%,45%)', 'line-dasharray':[2, 2], 'line-width':solid.paint['line-width']};
  solid.filter = ['all', solid.filter, ['!', pair]];
  base.sources.kosovo = {type:'geojson', data:{type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:line}}};
  var add = [{id:'kosovo-cover', type:'line', source:'kosovo', maxzoom:NAMED_ZOOM, paint:{'line-color':'rgb(242,243,240)', 'line-width':4}}];
  if(!ours){
    add.push({id:'kosovo-wide', type:'line', source:'kosovo', maxzoom:NAMED_ZOOM, paint:look});
    add.push({id:'kosovo-line', type:'line', source:'openmaptiles', 'source-layer':'boundary', minzoom:NAMED_ZOOM, filter:['all', ['==', ['get', 'admin_level'], 2], pair], paint:look});
  }
  base.layers.splice.apply(base.layers, [at + 1, 0].concat(add));
}
return {serbian:serbian, ours:ours, dress:dress};
})();
Border.dress(BASEMAP, DATA.finale.countries.SRB.dashed[0]);
