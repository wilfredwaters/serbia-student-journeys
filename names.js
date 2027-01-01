// Where the election map's city names go: beside the dots, never on them, each tied to its city by a thin line (Wil).
//
//   Names.place(towns, dots, room) --> [{i, x, y, left, over}]
//     towns  [{x, y, w}] in px, w: the name's width       dots  [{x, y}]
//     room   {w, h, tall: a line of text, gap: from the dots to the name, edge: least px to the map's edge, taken: [{left, right, top, foot}]}
//   A name stands level with its city, past the outermost dot on the nearer side that has room.
//   over: neither side has room, as when the reader zooms in; the name then stands on its city, without a line.
var Names = (function(){
'use strict';
function hits(a, b){ return a.left < b.right && a.right > b.left && a.top < b.foot && a.foot > b.top; }
return {
  place:function(towns, dots, room){
    var taken = room.taken.slice();
    return towns.map(function(t, i){
      var level = dots.filter(function(d){ return Math.abs(d.y - t.y) < room.tall && d.x > 0 && d.x < room.w; }).map(function(d){ return d.x; }).concat(t.x);
      var ends = [{x:Math.min.apply(null, level) - room.gap, left:true}, {x:Math.max.apply(null, level) + room.gap, left:false}];
      ends.forEach(function(e){
        e.box = {left:e.left ? e.x - t.w : e.x, right:e.left ? e.x : e.x + t.w, top:t.y - room.tall / 2, foot:t.y + room.tall / 2};
        e.fits = e.box.left >= room.edge && e.box.right <= room.w - room.edge && !taken.some(function(b){ return hits(e.box, b); });
      });
      var best = ends.filter(function(e){ return e.fits; }).sort(function(a, b){ return Math.abs(a.x - t.x) - Math.abs(b.x - t.x); })[0];
      if(!best){ return {i:i, x:t.x, y:t.y, left:false, over:true}; }
      taken.push(best.box);
      return {i:i, x:best.x, y:t.y, left:best.left, over:false};
    });
  }
};
})();
