// The About tab: what the map shows, how it was made, and its limits.
document.getElementById('about').innerHTML = (LANG === 'sr' ? [
  '<h2>Šta je ovo</h2>',
  '<p>Posle pada nadstrešnice na stanici u Novom Sadu 1. novembra 2024. grupe studenata pešačile su, vozile bicikle i trčale od mesta do mesta da pozovu ljude na skupove, a dva puta su prešle Evropu. Ova mapa prikazuje putovanja koja smo mogli da potvrdimo, po datumima.</p>',
  '<h2>Koliko je pouzdano?</h2>',
  '<ul><li>Svako putovanje ima bar jedan objavljen izvor, naveden uz njega. Većina su vesti; mnoge prenose trase koje su studenti objavili.</li>',
  '<li>Objavljena trasa je plan. Nismo uvek mogli da potvrdimo da je ispoštovana.</li>',
  '<li>Putevi između mesta su izračunati (OSRM, podaci OpenStreetMap). To nisu GPS zapisi.</li>',
  '<li>Mesta u kurzivu su naša pretpostavka o putu između mesta pomenutih u izvorima.</li>',
  '<li>Grupe se kreću od 9 do 18 časova, ravnomerno između mesta sa poznatim danom. Neki od tih dana izvedeni su iz izveštaja tipa „treći dan“.</li>',
  '<li>Za neka putovanja dan polaska nije objavljen. Procenjen je i označen.</li>',
  '<li>Spisak nije potpun. Preko „+ Dodaj“ nam javite šta nedostaje.</li>',
  '<li>Srpski tekst je naš. Naraciju na srpskom čita hrvatski računarski glas, najbliži koji je bio dostupan.</li></ul>',
  '<h2>Pruga</h2>',
  '<p>Pruga je nacrtana prema podacima OpenStreetMap. Raste ravnomerno između objavljenog početka i kraja radova na svakoj deonici; niko nije objavio napredak po kilometrima. Vozova uživo nema: srpske železnice ne objavljuju otvorene podatke o položaju vozova i zabranjuju automatsko prikupljanje reda vožnje.</p>',
  '<h2>Zasluge</h2>',
  '<p>Fotografije: Wikimedia Commons, sa autorom ispod svake. Snimci: sa YouTube kanala samih medija. Podloga: OpenFreeMap © OpenMapTiles, podaci © OpenStreetMap; snimci iz vazduha Esri, Maxar, Earthstar Geographics. Pretraga mesta: Nominatim. Ikone: Material Icons (Apache 2.0). Izrađeno pomoću MapLibre GL JS.</p>'
] : [
  '<h2>What this is</h2>',
  '<p>After a canopy fell at Novi Sad station on 1 November 2024, groups of Serbian students walked, cycled and ran between towns to call people to rallies, and twice crossed Europe. This map replays the journeys we could confirm, in date order.</p>',
  '<h2>How sure is it?</h2>',
  '<ul><li>Each journey has at least one published source, listed with it. Most are news reports; many of those quote routes the students announced.</li>',
  '<li>An announced route is a plan. We could not always confirm that it was followed.</li>',
  '<li>The roads between towns are computed (OSRM on OpenStreetMap). They are not GPS tracks.</li>',
  '<li>Towns in italics are our guess at the way between reported towns.</li>',
  '<li>Groups move from 09:00 to 18:00 at an even pace between the towns with a known day. Some of those days were worked out from “day three” style reports.</li>',
  '<li>Some journeys have no reported start date. Theirs is estimated and marked.</li>',
  '<li>The list is not complete. Use “+ Add” to tell us about one that is missing.</li><li>The Serbian text is ours; quotes from sources are translated. The Serbian narration uses a Croatian computer voice, the closest one available.</li></ul>',
  '<h2>The railway</h2>',
  '<p>The line is drawn from OpenStreetMap. It grows evenly between the reported start and end of work on each section; nobody published progress by the kilometer. There are no live trains: Serbian Railways publishes no open feed of train positions and bars automated collection of its timetable.</p>',
  '<h2>Credits</h2>',
  '<p>Photos: Wikimedia Commons, credited under each one. Videos: embedded from the outlets\' own YouTube channels. Background: OpenFreeMap © OpenMapTiles, data © OpenStreetMap contributors; imagery Esri, Maxar, Earthstar Geographics. Place search: Nominatim. Icons: Material Icons (Apache 2.0). Built with MapLibre GL JS.</p>'
]).join('');
