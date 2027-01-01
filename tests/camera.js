// Every picture's place is inside what the camera shows when the picture appears, in both languages.
//
//     node tests/camera.js
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const MARGIN = .05;                              // degrees past the framed lines: the map's own padding shows more
const VIEW = {w:680, h:600}, WORLD_PX = 512;     // a small desktop map
const ZOOM = {station:15, arrive:11.5, place:10.5};   // as in map.js
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function box(s, shot){
  let pts = (shot.journeys || (shot.goal ? [] : s.js)).concat(shot.rail || []).reduce((a, j) => a.concat(j.line), []).concat(shot.places || []);
  if(!pts.length && !shot.goal && s.kind === 'rail' && s.id !== 'reopen'){ return null; }   // the railway, far wider than its pictures
  if(pts.length){
    const x = pts.map(p => p[0]), y = pts.map(p => p[1]);
    return [Math.min(...x) - MARGIN, Math.min(...y) - MARGIN, Math.max(...x) + MARGIN, Math.max(...y) + MARGIN];
  }
  const z = s.place === 'Novi Sad station' ? ZOOM.station : shot.goal ? ZOOM.arrive : ZOOM.place;
  const deg = 360 / WORLD_PX / 2 ** z, dx = VIEW.w / 2 * deg, dy = VIEW.h / 2 * deg * Math.cos(s.p[1] * Math.PI / 180);
  return [s.p[0] - dx, s.p[1] - dy, s.p[0] + dx, s.p[1] + dy];
}

let bad = 0, seen = 0;
for(const lang of ['en', 'sr']){
  const {DATA, Trip} = new Function('LANG', 'window', read('data.js') + 'var DATA = window.DATA;' + read('trip.js') + 'return {DATA:DATA, Trip:Trip};')(lang, {});
  for(const m of DATA.media){
    const a = Trip.at(m.at + .01), s = DATA.steps[a.i], shot = Trip.shot(a), b = shot.country ? null : box(s, shot);
    seen++;
    if(s.id !== m.step || b && (m.p[0] < b[0] || m.p[0] > b[2] || m.p[1] < b[1] || m.p[1] > b[3])){
      bad++;
      console.log(`${lang} stop ${a.i + 1} (${s.id}) at ${a.f.toFixed(2)}: off the map: ${m.date} ${m.cap}`);
    }
  }
}
console.log(`${seen} pictures, ${bad} off the map`);
process.exit(bad ? 1 : 0);
