// Capitals of the countries that score 8 or more out of 10 for state-embedded actors: Global Organized Crime Index 2025.
// They mark the maps where readers plan a movement of their own.
//
//   data/capitals.csv --> DATA.capitals --> Capitals.layers(names)   dots, and names with scores if asked; over Capitals.source(on)
//                                       --> Capitals.near(p, km)     the capital within so many km of a place
//                                       --> Capitals.key()           the panel's words and list
var Capitals = (function(){
'use strict';
var INK = '#006d77', SITE = 'https://ocindex.net/', list = DATA.capitals;
list.forEach(function(c){ c.name = c.capital[LANG]; c.land = c.country[LANG]; c.say = c.score.toLocaleString(LOCALE); });
function source(on){
  return {type:'FeatureCollection', features:on ? list.map(function(c, n){ return {type:'Feature', properties:{n:n, name:c.name + ' ' + c.say, score:c.score}, geometry:{type:'Point', coordinates:c.p}}; }) : []};
}
function layers(names){
  return [{id:'capitals', type:'circle', source:'capitals', paint:{'circle-radius':['interpolate', ['linear'], ['zoom'], 0, 3, 3, 5, 8, 8], 'circle-color':INK, 'circle-stroke-color':'#fff', 'circle-stroke-width':1.5}}].concat(!names ? [] :
    {id:'capital-names', type:'symbol', source:'capitals', layout:{'text-field':['get', 'name'], 'text-font':['Noto Sans Bold'], 'text-size':12, 'symbol-sort-key':['-', 0, ['get', 'score']],
      'text-variable-anchor':['top', 'bottom', 'left', 'right'], 'text-radial-offset':.7, 'text-justify':'auto', 'text-padding':3}, paint:{'text-color':INK, 'text-halo-color':'#fff', 'text-halo-width':2}});
}
function key(){
  return '<details class="caps"><summary><i></i>' + L('Capitals of {n} countries where crime sits inside the state', {n:list.length}) + '</summary><p class="note">'
    + L('Each scored 8 or more out of 10 for state-embedded actors: criminals who are part of the state or work from inside it. The number beside each capital is that score.') + ' <a href="' + SITE + '" target="_blank" rel="noopener">' + L('Global Organized Crime Index 2025') + '</a>. '
    + L('Serbia scored 8 in 2021, 2023 and 2025, all before the election of October 2026; there is no newer score. In many of these countries, protest is dangerous.') + '</p><ul>'
    + list.map(function(c, n){ return {c:c, n:n}; }).sort(function(a, b){ return b.c.score - a.c.score || a.c.land.localeCompare(b.c.land, LOCALE); }).map(function(x){
      return '<li><button type="button" data-capital="' + x.n + '"><b>' + x.c.say + '</b> ' + esc(x.c.name) + '<small>' + esc(x.c.land) + '</small></button></li>'; }).join('') + '</ul></details>';
}
return {
  list:list, source:source, layers:layers, key:key,
  near:function(p, km){ return list.filter(function(c){ return Trip.dist(p, c.p) < km; })[0]; }
};
})();
