// Who sees which border of Serbia.
//
//     node tests/border.js
'use strict';
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'border.js'), 'utf8').split('Border.dress(BASEMAP')[0];
const {serbian} = new Function('LANG', 'navigator', 'location', code + 'return Border;')('en', {languages:['en-US']}, {search:''});
const CASES = [
  ['sr', 'America/New_York', ['en-US'], true],
  ['en', 'Europe/Belgrade', ['en-US'], true],
  ['en', 'Europe/Belgrade', ['sr-RS', 'en'], true],
  ['en', 'Europe/Belgrade', ['sq', 'en'], false],
  ['en', 'Europe/Belgrade', ['en-XK'], false],
  ['en', 'Europe/Zagreb', ['hr'], false],
  ['en', 'America/New_York', ['en-US'], false]
];
const bad = CASES.filter(c => serbian(c[0], c[1], c[2]) !== c[3]);
bad.forEach(c => console.log('wrong border for', c.slice(0, 3).join(' / ')));
console.log(`${CASES.length} readers, ${bad.length} wrong`);
process.exit(bad.length ? 1 : 0);
