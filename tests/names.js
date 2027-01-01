// The election map's town names: none overlap, no two leader lines cross, all inside the map.
//
//     node tests/names.js
'use strict';
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const {DATA, Names} = new Function('window', read('data.js') + 'var DATA = window.DATA;' + read('names.js') + 'return {DATA:DATA, Names:Names};')({});
const WEST = 18.8, EAST = 23, SOUTH = 42.2, NORTH = 46.2, LEAST_PX = 10, TILT = Math.cos(44 * Math.PI / 180);
const VIEWS = [{w:690, h:645, gap:17}, {w:1100, h:800, gap:17}, {w:390, h:405, gap:13}, {w:800, h:300, gap:17}];
let bad = 0;
for(const v of VIEWS){
  const k = Math.min((v.w * .54) / ((EAST - WEST) * TILT), v.h * .86 / (NORTH - SOUTH)), wide = (EAST - WEST) * TILT * k, x0 = (v.w - wide) / 2;
  const towns = DATA.protests.map(t => ({x:x0 + (t.p[0] - WEST) * TILT * k, y:v.h * .07 + (NORTH - t.p[1]) * k}));
  const room = {left:x0 - 10, right:x0 + wide + 10, tops:{left:65, right:10}, feet:{left:v.h - 15, right:v.h - 15}, gap:v.gap};
  const out = Names.place(towns, room);
  let close = 0, cross = 0, off = 0;
  out.forEach((a, n) => {
    off += a.y < room.tops[a.side] - 1 || a.y > room.feet[a.side] + 1;
    out.slice(n + 1).forEach(b => { if(a.side === b.side){ close += Math.abs(a.y - b.y) < LEAST_PX; } cross += a.side === b.side && Names.crosses(a, b); });
  });
  console.log(`${v.w}x${v.h}: ${out.length} names, ${close} too close, ${cross} crossings, ${off} off the map`);
  bad += out.length !== DATA.protests.length || close + cross + off > 0;
}
process.exit(bad ? 1 : 0);
