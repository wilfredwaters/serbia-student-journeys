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
We found no open feed of live positions.

**Trains.** `data/trains.csv` was entered once, by hand, from two public pages read on 1 January 2027. Departures: Srbijavoz's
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

- Votes, seats, turnout by list: RIK final report, 5 November 2026, from the English Wikipedia article's results table
  (read 2027-01-01). Checks: votes add up to 4,385,065 (4,441,636 ballots less 56,571 invalid); seats add up to 250.
- By municipality: the same article's table, citing RIK. Shares of all ballots cast. 167 drawn: Student List first in 90,
  United Serbia in 73, minority lists in 4. Results listed for places in Kosovo are not drawn.
- Boundaries: geoBoundaries SRB ADM2 (OpenStreetMap, ODbL); city municipalities of Belgrade, Niš, Požarevac and Užice
  from OpenStreetMap by Overpass (ODbL). `tools/votes.py` joins them.
