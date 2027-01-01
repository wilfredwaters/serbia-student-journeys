// The spinning globe that asks "Where will you move?", with labels pointing at the movements of the closing scene.
//
//   Globe.ideas                   [{lines, frame, p, name, side}] their routes, what to frame, where the label points
//   Globe.labels(map, pick)       puts the labels on a map; returns a function that takes them away
//   Globe.spin(map, share)        centers the globe, as wide as this share of the map, and turns it; returns a function that stops it
var Globe = (function(){
'use strict';
var DEG_S = 8, LAT = 22, FROM = 45, WORLD_PX = 512;              // FROM: the first meridian faced, so the turn soon shows all five
var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
var ideas = DATA.finale.walks.map(function(w){
  var all = DATA.journeys.map(function(j){ return j.line; });
  return {lines:w.line ? [w.line] : all, frame:w.line ? [w.line] : DATA.journeys.filter(function(j){ return !j.abroad; }).map(function(j){ return j.line; }),
    p:w.line ? w.line[0] : DATA.places.Beograd, name:w.tag[LANG], side:w.tag.side};
});
function labels(map, pick){
  var list = ideas.map(function(i){
    var el = document.createElement(pick ? 'button' : 'span'), left = i.side === 'left';
    el.className = 'idea ' + i.side;
    el.innerHTML = '<span>' + esc(i.name) + '</span>';
    if(pick){ el.type = 'button'; el.onclick = function(ev){ ev.stopPropagation(); pick(i); }; }
    return new maplibregl.Marker({element:el, anchor:left ? 'right' : 'left', opacityWhenCovered:'0'}).setLngLat(i.p).addTo(map);
  });
  return function(){ list.forEach(function(m){ m.remove(); }); };
}
function spin(map, share){
  var box = map.getContainer(), wide = Math.min(box.clientWidth, box.clientHeight) * share, was = performance.now(), lon = FROM, going = true;
  map.stop();
  map.jumpTo({center:[lon, LAT], zoom:Math.log2(Math.PI * wide * Math.cos(LAT * Math.PI / 180) / WORLD_PX), padding:{top:0, bottom:0, left:0, right:0}});
  function turn(now){
    if(!going){ return; }
    lon -= Math.min(100, now - was) / 1000 * DEG_S;
    was = now;
    map.setCenter([(lon + 540) % 360 - 180, LAT]);
    requestAnimationFrame(turn);
  }
  if(!calm){ requestAnimationFrame(turn); }
  return function(){ going = false; };
}
return {ideas:ideas, labels:labels, spin:spin};
})();
