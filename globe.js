// The spinning globe that asks "Where will you move?", with labels pointing at the movements of the closing scene.
//
//   Globe.ideas                   [{lines, frame, p, name, side}] their routes, what to frame, where the label points
//   Globe.labels(map, pick)       puts the labels on a map; returns a function that takes them away
//   Globe.spin(map, fit, ease)    turns the globe; fit() says how wide it should be and how far below the middle, in px, and may change:
//                                 the globe eases there. ease: start from the view on show. Returns a function that stops it
var Globe = (function(){
'use strict';
var DEG_S = 8, LAT = 22, FROM = 45, WORLD_PX = 512, EASE_MS = 450, STEP_MS = 100, FOCAL = 1.5;      // FOCAL: the camera's distance, in map heights              // FROM: the first meridian faced, so the turn soon shows all five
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
function spin(map, fit, ease){
  var was = performance.now(), going = true, c = map.getCenter(), at = null;
  map.stop();
  // Perspective hides a globe's rim: to show a disc of radius r, the globe itself has to be larger.
  function whole(wide){ var r = Math.max(1, wide) / 2, q = r * r / (FOCAL * map.getContainer().clientHeight); return 2 * (q + Math.sqrt(q * q + r * r)); }
  function aim(){ var f = fit(); return {lat:LAT, zoom:Math.log2(Math.PI * whole(f.wide) * Math.cos(LAT * Math.PI / 180) / WORLD_PX), dy:f.dy || 0}; }
  at = ease && !calm ? {lon:c.lng, lat:c.lat, zoom:map.getZoom(), dy:0} : Object.assign(aim(), {lon:ease ? c.lng : FROM});
  function put(){ map.jumpTo({center:[(at.lon + 540) % 360 - 180, at.lat], zoom:at.zoom, padding:{top:Math.max(0, 2 * at.dy), bottom:Math.max(0, -2 * at.dy), left:0, right:0}}); }
  function turn(now){
    if(!going){ return; }
    var gone = Math.min(STEP_MS, now - was), to = aim(), k = calm ? 1 : 1 - Math.exp(-gone / EASE_MS), moved = !calm;
    was = now;
    ['lat', 'zoom', 'dy'].forEach(function(x){ var d = (to[x] - at[x]) * k; if(Math.abs(d) > 1e-4){ at[x] += d; moved = true; } });
    if(!calm){ at.lon -= gone / 1000 * DEG_S; }
    if(moved){ put(); }
    requestAnimationFrame(turn);
  }
  put();
  requestAnimationFrame(turn);
  return function(){ going = false; };
}
return {ideas:ideas, labels:labels, spin:spin};
})();
