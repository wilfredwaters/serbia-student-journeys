// Where the election map's town names go: in two columns beside the dots, never on them, each tied to its town by a thin line (Wil).
//
//   Names.place(towns, room) --> [{i, side, x, y, tx, ty}]
//     towns  [{x, y}] in px       room  {left, right: where the columns' inner edges are; tops, feet: {left, right}; gap: least px between names}
//   The western half goes left, the eastern half right. Each name sits as near its town's height as the others allow;
//   two names whose lines cross trade places, until none do.
var Names = (function(){
'use strict';
function crosses(a, b){
  function side(p, q, r){ return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); }
  var p = {x:a.x, y:a.y}, q = {x:a.tx, y:a.ty}, r = {x:b.x, y:b.y}, s = {x:b.tx, y:b.ty};
  return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
}
function column(list, side, room){
  var top = room.tops[side], foot = room.feet[side], gap = Math.min(room.gap, (foot - top) / Math.max(1, list.length - 1)), swapped = true, y = -Infinity, n, m;
  list.sort(function(a, b){ return a.ty - b.ty; });
  list.forEach(function(t){ y = t.y = Math.max(top, t.ty, y + gap); t.x = room[side]; t.side = side; });
  for(n = list.length - 1, y = foot + gap; n >= 0; n--){ y = list[n].y = Math.min(list[n].y, y - gap); }
  // Each trade shortens the two lines together, so this ends.
  while(swapped){
    swapped = false;
    for(n = 0; n < list.length; n++){
      for(m = n + 1; m < list.length; m++){
        if(crosses(list[n], list[m])){ y = list[n].y; list[n].y = list[m].y; list[m].y = y; swapped = true; }
      }
    }
  }
  return list;
}
return {
  crosses:crosses,
  place:function(towns, room){
    var all = towns.map(function(t, i){ return {i:i, tx:t.x, ty:t.y}; }).sort(function(a, b){ return a.tx - b.tx; }), half = Math.ceil(all.length / 2);
    return column(all.slice(0, half), 'left', room).concat(column(all.slice(half), 'right', room));
  }
};
})();
