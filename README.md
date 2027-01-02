# On Foot to Change: Serbia's student journeys, 2024–2026

**This app is AI-generated and could contain errors.** Check the sources it names before relying on it.
Corrections are welcome [@geospatialfm](https://x.com/geospatialfm).

An animated map of 38 walks, rides and runs by Serbia's students, from the Novi Sad station disaster
(1 November 2024) to the Student List's election win (25 October 2026), beside the building of the
Belgrade–Budapest railway. English and Serbian, with narration in both.

Open `index.html` through any web server, for example `python3 -m http.server`. There is no build step for the page.

## Change the data

| File | What it holds |
|---|---|
| `data/journeys.csv` | one row per journey; `via` is `Town@day;~Town`, where `@` marks a dated stop and `~` our guess |
| `border.js` | which border of Serbia a reader sees |
| `globe.js` | the turning globe with labels, for the closing question and the planner |
| `finale.js`, `data/finale.json`, `data/walks.csv` | the closing scene: four earlier walks beside Serbia's, with its narration; country borders in `data/countries.json` (`tools/countries.py`) |
| `plan.js` | the call to action: readers draw a movement of their own, then open it in a maps service or save it as GPX |
| `intro.js`, `data/intro.json` | the half-minute opening: its lines of text, and when each begins in its clip |
| `names.js` | where the election map's four city names go: beside the dots, on leader lines |
| `capitals.js`, `data/capitals.csv` | capitals of countries scoring 8 or more for state-embedded actors (Global Organized Crime Index 2025), on the planner |
| `data/protests.csv` | the first dated protest found for each town, 22 November 2024 to 26 January 2025 |
| `data/election.csv`, `data/votes.json` | election results by list, and as one dot per 2,000 votes (built by `tools/votes.py`) |
| `data/steps.csv` | the story's stops and texts; `shots` is what the camera shows: `share of the stop:journeys`, `all`, `goal`, `country` or railway sections, in order |
| `data/media.csv` | photos and videos, made by `tools/media.py` |
| `data/trains.csv` | the day's trains between Belgrade and Subotica, for the next-to-last stop; replace it when the timetable changes (December 2027) |
| `data/sr/` | the Serbian of the three tables above; `i18n-sr.js` has the page's own words |
| `data/places.csv`, `data/routes/`, `data/railway.json` | geocoded towns, computed routes, the railway |

After a change run, in order, what applies: `tools/geocode.py` (new towns), `tools/route.py` (new routes),
`tools/narrate.py <stop>` (changed story text; macOS only), then `tools/build.py`.
Check with `tools/ci/strings.py` and `tests/test_build.py`.

## Journeys sent in by the public

`add.js` collects one record: towns, days, group and a link. Readers copy it and send it in a
direct message on X (`X_NAME` in `add.js`). Setting `SUBMIT_URL` turns on a form service instead.
To accept one: check its link, remove anything that identifies a person, add a row to `data/journeys.csv`
with the basis `public submission`, add its Serbian, and rebuild.

Sources and limits: `PROVENANCE.md`.
