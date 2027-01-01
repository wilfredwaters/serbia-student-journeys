# Where this comes from, and what it can't tell you

**Journeys.** Each row of `data/journeys.csv` lists its sources: mostly N1, Vreme, Danas, 021.rs and RFE/RL, often
quoting plans the students published. The `basis` column says how much is known:

- *reported towns*: a report names them. *announced route*: a plan; we could not always confirm it was followed.
- *endpoints only*, *countries only*: the way between is our guess.
- A town marked `~` is our guess. Some dates of overnight stops were worked out from day counts in reports.
- `ja-np-2025` and `vs-bg-2025` have no reported start; it is estimated at 25 km a day.
- Several rows rest on search-engine summaries of an article rather than the article itself.
- `ns-np-bike-2025`: we start it on 8 April; one Vreme summary says 9 April.

**Routes.** Roads come from OSRM (FOSSGIS server) on OpenStreetMap data, © OpenStreetMap contributors, ODbL. They are
not GPS tracks. Distances can differ from reported ones: Strasbourg 1,477 km here against 1,300 reported.

**Movement.** Groups move 09:00–18:00 at an even pace between dated stops.

**Railway.** Geometry from OpenStreetMap; dates from Wikipedia, and for the Hungarian section Railway PRO and N1
(December 2026). The line grows evenly between start and end of work: that is a drawing, not a record of progress.
Belgrade–Novi Sad is drawn as complete on 3 September 2021, when stop 1 ends, so it arrives with the narration (Wil); the
section opened on 19 March 2022.
We found no open feed of live positions.

**Stops told in parts.** At stops 11 and 12 the calendar runs twice: first the ride to Strasbourg or the relay to Brussels, then
the walks and rides at home in the same days. So the date steps back when the narration says "Meanwhile" or "At home".

**Closing scene.** `data/walks.csv` holds the sources; `tools/walks.py` draws the lines along today's main roads (OSRM), with the
Mahi crossing straight, since Gandhi went by boat. Captions use the reported lengths, not the drawn ones. Mamdani walked the
length of Manhattan in a little over eight hours (Hell Gate), not the whole city in a day; his way down the island is our guess.
Country borders: Natural Earth 1:10m (public domain), thinned by `tools/countries.py`. They show control on the ground; India's
is disputed. Serbia's depends on the reader (`border.js`): in Serbian, or with the device's time zone set to Serbia's, Kosovo is inside it;
for others the line between them is dashed.

**Protest towns.** `data/protests.csv`: 31 towns Wikipedia's two timelines (November–December 2024, January–July 2025; read
1 January 2027) date a protest or blockade in, each at the first date usable there. Niš is at 15 December because the timeline
says "by mid-December". The timelines do not name every town, so the map says the list is not full.

At the election the narration recalls that map. The timelines record vigils or silences in some towns and protests in others, so the
text says "vigils and protests". It does not claim that the protests decided any one town's vote.

**The opening.** The first half minute replays all 38 journeys together, out of date order, as the last stop does.

**Capitals on the planner.** `data/capitals.csv`: the 61 countries scoring 8 or more for "State-embedded actors" in the sheet
`2025_dataset` of GI-TOC's https://ocindex.net/assets/downloads/global_oc_index.xlsx (SHA-256 `0bdfe894…7b55f5`; the site names no
license). Coordinates: Natural Earth 1:10m populated places. Exceptions: Ciudad de la Paz, capital of Equatorial Guinea by decree of
2 January 2026, placed from the coordinates on Wikipedia. Where a country has more than one seat we use the executive's: Pretoria. Sanaa is
Yemen's constitutional capital; its recognized government sits in Aden. Serbian names are ours.

**Trains.** The three at stop 3 (the Belgrade–Novi Sad opening) are an illustration, not a timetable. `data/trains.csv` was entered once, by hand, from two public pages read on 1 January 2027. Departures: Srbijavoz's
notice of the 2026/27 timetable (srbijavoz.rs/novi-red-voznje-srbijavoza-stupa-na-snagu/). Train numbers, times at Novi Sad or
Petrovaradin, and arrivals: vozovi.rs, a third-party site, for Monday 4 January 2027. We did not query Srbijavoz's planner, whose
terms bar automated collection. Only trains in both are shown (65). Left out: 8:25 from Belgrade and 6:25 and 19:10 from Subotica
(notice only); 740, 756, 758, 741, 757 and 2405 (vozovi.rs only, or ending at Zemun). Where the two differ by a minute, the notice wins.
Station positions: OpenStreetMap.

**Photos.** Wikimedia Commons, open licenses, credited in `data/media.csv`. **Videos.** YouTube embeds from the outlets'
channels. Each played in the app's kind of player on 1 January 2027.

**Serbian.** Translated by us, not yet read by a native speaker. The voice is macOS Lana, which is Croatian.

**Known gaps.** Kragujevac–Belgrade relay run and Zrenjanin–Vršac walk (February 2025), walks from Petrovac na Mlavi and
Jagodina (March 2025), Sombor–Subotica and the Novi Sad cyclists to Loznica (May 2025), a second Novi Pazar group (October 2025), high-school walks.
The students' own Instagram posts were not read directly.

Icons: Material Icons, Apache 2.0. Map: MapLibre GL JS; OpenFreeMap © OpenMapTiles; imagery Esri, Maxar, Earthstar Geographics.

## Election results (stop 18)

- Votes: RIK's own export "Parlamentarni 2026" by polling station, 8,392 rows, from
  https://www.rik.parlament.gov.rs/export-results/680072/2 (read 2027-01-01). Its sums match RIK's final report exactly:
  6,451,292 registered, 4,385,065 valid votes, Student List 2,354,417, United Serbia 1,731,323. Seats: RIK final report,
  5 November 2026, from the English Wikipedia article.
- Map: one dot per 2,000 votes, 2,133 dots, never a shaded area (Wil: land doesn't vote, people do). Started at populated
  hexagons (Kontur Population, 1 December 2026, CC BY 4.0), then pushed apart until none overlap. 121,414 votes cast abroad,
  in prisons and for places in Kosovo are not drawn.
- Municipality boundaries, for placing dots only: geoBoundaries SRB ADM2 and OpenStreetMap by Overpass (ODbL).
