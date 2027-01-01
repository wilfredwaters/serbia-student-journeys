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
No live trains: we found no open feed, and Srbijavoz bars automated collection of its timetable.

**Photos.** Wikimedia Commons, open licenses, credited in `data/media.csv`. **Videos.** YouTube embeds from the outlets'
channels. Each played in the app's kind of player on 1 January 2027.

**Serbian.** Translated by us, not yet read by a native speaker. The voice is macOS Lana, which is Croatian.

**Known gaps.** Kragujevac–Belgrade relay run and Zrenjanin–Vršac walk (February 2025), walks from Petrovac na Mlavi and
Jagodina (March 2025), Sombor–Subotica and the Novi Sad cyclists to Loznica (May 2025), a second Novi Pazar group (October 2025), high-school walks.
The students' own Instagram posts were not read directly.

Icons: Material Icons, Apache 2.0. Map: MapLibre GL JS; OpenFreeMap © OpenMapTiles; imagery Esri, Maxar, Earthstar Geographics.
