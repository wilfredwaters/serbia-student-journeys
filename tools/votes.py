"""Build data/votes.geojson and data/votes.csv: who came first in each municipality on 25 October 2026.

    python3 tools/votes.py

Reads three downloads in raw/votes/ (not in the repository):
  election.wiki  wikitext of en.wikipedia.org "2026 Serbian parliamentary election" (RIK's table by municipality)
  m.json         geoBoundaries SRB ADM2, simplified (OpenStreetMap, ODbL)
  gm.json        Overpass: relations named "Градска општина ...", with geometry (OpenStreetMap, ODbL)

geoBoundaries draws Belgrade, Niš, Požarevac and Užice whole; the results split them into city
municipalities, so those come from gm.json. Results listed for places in Kosovo are not drawn.
"""
import csv, json, re, unicodedata
from build import ROOT, simplify

RAW = ROOT / 'raw' / 'votes'
UNITED, STUDENTS = 0, 2                            # columns of the results table
OTHERS = {4: 'vmsz', 9: 'sda', 16: 'alb'}          # Vojvodina Hungarians, SDA Sandžaka, Albanian Coalition
SPLIT = {'belgrade', 'nis', 'pozarevac', 'uzice'}
CITY = {'Crveni Krst': 'Niš', 'Medijana': 'Niš', 'Niška Banja': 'Niš', 'Pantelej': 'Niš', 'Kostolac': '', 'Sevojno': '', 'Požarevac': '', 'Užice': ''}
SKIP = {'Vranje', 'Vranjska Banja'}                # one result for both: drawn whole
NIS_LAT = 43.6                                     # two municipalities are called Palilula; south of this is Niš
PLACES = 3                                         # decimals of a degree, about 100 m
SIMPLE_M = 120


def plain(name):
    """'Inđija' and 'Indjija Municipality' as 'indjija'."""
    name = re.sub(r' (Municipal\S*|City)$', '', name).replace('đ', 'dj').replace('Đ', 'Dj').replace('-', ' ')
    return unicodedata.normalize('NFD', name).encode('ascii', 'ignore').decode().lower()


def results():
    """{municipality: [share of each list]} from the wikitext table."""
    text = (RAW / 'election.wiki').read_text(encoding='utf-8')
    text = text[text.index('=== Results by municipality ==='):text.index('=== Maps ===')]
    out = {}
    for part in re.split(r'\n\|-\n', text)[2:]:
        cells = [re.sub(r"<ref.*|'{2,}", '', c[1:]) for c in part.split('\n') if c.startswith('|') and c != '|}']
        name = re.sub(r'.*\[\[(?:[^|\]]*\|)?([^\]]*)\]\].*', r'\1', cells[0]).split('| ')[-1].strip()
        out[name] = [float(re.sub('^[–-]?$', '0', c.split('|')[-1].strip())) for c in cells[1:]]
    return out


def rings(ways):
    """Join ways end to end into closed rings."""
    todo, out = [w for w in ways if len(w) > 1], []
    while todo:
        ring = todo.pop()
        while ring[0] != ring[-1]:
            k = next(i for i, w in enumerate(todo) if ring[-1] in (w[0], w[-1]))
            w = todo.pop(k)
            ring = ring + (w if w[0] == ring[-1] else w[::-1])[1:]
        out.append(ring)
    return out


def city_parts():
    """{name as in the results: geometry} of the city municipalities."""
    out = {}
    for e in json.loads((RAW / 'gm.json').read_text())['elements']:
        name = e['tags']['name:sr-Latn'].replace('Gradska opština ', '')
        name = {'Stari grad': 'Stari Grad', 'Savski venac': 'Savski Venac'}.get(name, name)
        if name in SKIP:
            continue
        ways = [(m['role'], [(p['lon'], p['lat']) for p in m['geometry']]) for m in e['members'] if m['type'] == 'way']
        city = CITY.get(name, 'Belgrade')
        if name == 'Palilula' and ways[0][1][0][1] < NIS_LAT:
            city = 'Niš'
        label = f'{name}, {city}' if city and name not in ('Sopot', 'Zemun') else name
        # Each way is simplified on its own, so neighbors keep the same border.
        outer = rings([simplify(w, SIMPLE_M) for role, w in ways if role != 'inner'])
        out[label] = {'type': 'MultiPolygon', 'coordinates': [[r] for r in outer if len(r) > 3]}
    return out


def rounded(c):
    return [round(x, PLACES) for x in c] if isinstance(c[0], float) else [rounded(x) for x in c]


def main():
    votes, shapes = results(), city_parts()
    by_plain = {plain(n): n for n in votes}
    for f in json.loads((RAW / 'm.json').read_text())['features']:
        key = plain(f['properties']['shapeName'])
        if key not in SPLIT:
            shapes[by_plain[key]] = f['geometry']
    rows, features = [], []
    for name in sorted(shapes):
        v = votes[name]
        best = max(range(len(v)), key=v.__getitem__)
        first = {UNITED: 'united', STUDENTS: 'students', **OTHERS}[best]
        lead = round(v[best] - sorted(v)[-2], 2)
        rows.append([name, v[STUDENTS], v[UNITED], first, v[best], lead])
        features.append({'type': 'Feature', 'properties': {'n': name, 's': v[STUDENTS], 'u': v[UNITED], 'w': first, 'f': v[best], 'd': lead},
                         'geometry': {'type': shapes[name]['type'], 'coordinates': rounded(shapes[name]['coordinates'])}})
    with open(ROOT / 'data' / 'votes.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['municipality', 'students', 'united', 'first', 'first_share', 'lead'])
        w.writerows(rows)
    (ROOT / 'data' / 'votes.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    count = {}
    for r in rows:
        count[r[3]] = count.get(r[3], 0) + 1
    print(len(rows), 'municipalities;', count, (ROOT / 'data' / 'votes.geojson').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
