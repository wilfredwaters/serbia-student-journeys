// The election map's city names: each beside the dots, none on a dot or another name, all inside the map.
//
//     node tests/names.js
'use strict';
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const {DATA, Names} = new Function('window', read('data.js') + 'var DATA = window.DATA;' + read('names.js') + 'return {DATA:DATA, Names:Names};')({});
const CITIES = ['Beograd', 'Novi Sad', 'Subotica', 'Niš'], LETTER = .62;      // LETTER: a letter's width, as a share of the text size
const WEST = 18.82, EAST = 23, SOUTH = 41.85, NORTH = 46.19, TILT = Math.cos(44 * Math.PI / 180);
const VIEWS = [{w:690, h:645, px:15}, {w:1100, h:800, px:15}, {w:390, h:405, px:13}, {w:360, h:330, px:13}, {w:800, h:300, px:15}];
const votes = JSON.parse(read('data/votes.json')).dots;
let bad = 0;
for(const v of VIEWS){
  const k = Math.min(v.w * (v.w < 700 ? .81 : .74) / ((EAST - WEST) * TILT), v.h * .76 / (NORTH - SOUTH)), x0 = (v.w - (EAST - WEST) * TILT * k) / 2;
  const at = p => ({x:x0 + (p[0] - WEST) * TILT * k, y:v.h * .12 + (NORTH - p[1]) * k});
  const towns = CITIES.map(n => Object.assign(at(DATA.places[n]), {w:n.length * v.px * LETTER})), dots = votes.map(at);
  const room = {w:v.w, h:v.h, tall:v.px * 1.3, gap:10, edge:4, taken:[]}, out = Names.place(towns, dots, room);
  const box = a => ({l:a.left ? a.x - towns[a.i].w : a.x, r:a.left ? a.x : a.x + towns[a.i].w, y:a.y});
  const over = out.filter(a => a.over).length;
  let on = 0, close = 0, off = 0;
  out.map(box).forEach((a, n, all) => {
    on += dots.filter(d => d.x > a.l && d.x < a.r && Math.abs(d.y - a.y) < v.px / 2).length;
    off += a.l < 0 || a.r > v.w || a.y < 0 || a.y > v.h;
    all.slice(n + 1).forEach(b => { close += a.l < b.r && a.r > b.l && Math.abs(a.y - b.y) < v.px; });
  });
  console.log(`${v.w}x${v.h}: ${out.length} names, ${over} without room, ${on} dots covered, ${close} overlaps, ${off} off the map`);
  bad += out.length !== CITIES.length || over + on + close + off > 0;
}
process.exit(bad ? 1 : 0);
