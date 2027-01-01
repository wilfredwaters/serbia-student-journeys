"""Build data/votes.json: the vote of 25 October 2026 as dots, one per 2,000 votes, where people live.

    python3 tools/votes.py

Land does not vote, so nothing is shaded. Each municipality gets its dots at its populated places; then dots
that overlap push each other apart, so every vote takes the same room and a city swells to its share.

    votes per polling station --> votes per municipality --> dots per list (whole dots, national totals kept)
    population grid           --> a start for each dot   --> pushed apart --> sorted by list inside each place

Reads four downloads in raw/votes/ (not in the repository):
  rik_680072.csv            RIK's export "Parlamentarni 2026", by polling station: rik.parlament.gov.rs/export-results/680072/2
  kontur_RS_20261201.gpkg   Kontur Population, 400 m hexagons (CC BY 4.0), data.humdata.org
  m.json                    geoBoundaries SRB ADM2, simplified (OpenStreetMap, ODbL)
  gm.json                   Overpass: relations named "Градска општина ...", with geometry (OpenStreetMap, ODbL)

geoBoundaries draws Belgrade, Niš, Požarevac and Užice whole; their city municipalities come from gm.json.
"""
import csv, json, math, random, re, sqlite3, struct, unicodedata
from build import ROOT

RAW = ROOT / 'raw' / 'votes'
STUDENTS, UNITED = 'lista_3', 'lista_1'
DOT_VOTES = 2000
GAP = 6.4 / 512 / 2 ** 7                           # room for one dot, in world widths: 6.4 px at zoom 7
ROUNDS, PUSH, PULL = 900, 0.5, 0.004               # overlap solver: push apart, and a weak pull home
NOT_DRAWN = ('Косово', 'Заводи', 'Иностранство')   # no place on this map: Kosovo, prisons, abroad
SPLIT = {'belgrade', 'nis', 'pozarevac', 'uzice'}
CITY = {'Crveni Krst': 'Niš', 'Medijana': 'Niš', 'Niška Banja': 'Niš', 'Pantelej': 'Niš', 'Kostolac': '', 'Sevojno': '', 'Požarevac': '', 'Užice': ''}
SKIP = {'Vranje', 'Vranjska Banja'}                # drawn whole
NIS_LAT = 43.6                                     # two municipalities are called Palilula; south of this is Niš
LATIN = dict(zip('абвгдђежзијклљмнњопрстћуфхцчџш', 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split()))


def latin(text):
    out = ''.join(LATIN[c] if c in LATIN else LATIN[c.lower()].capitalize() if c.lower() in LATIN else c for c in text)
    return re.sub(r'^(Gradska opština|Opština|Grad) | \(.*\)$', '', out)


def plain(name):
    """'Inđija' and 'Indjija Municipality' as 'indjija'."""
    name = re.sub(r' (Municipal\S*|City)$', '', name).replace('đ', 'dj').replace('Đ', 'Dj').replace('-', ' ')
    return unicodedata.normalize('NFD', name).encode('ascii', 'ignore').decode().lower()


def results():
    """{municipality: {name, city, s, u, v}} and the votes that are not drawn."""
    out, away = {}, 0
    with open(RAW / 'rik_680072.csv', encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            valid = int(r['vazeci_glasovi'] or 0)
            if any(x in r['okrug_region'] for x in NOT_DRAWN):
                away += valid
                continue
            name = latin(r['opstina'])
            city = 'Beograd' if r['okrug_region'].startswith('Београдски') else 'Niš' if r['opstina'].startswith('Градска') and 'Нишавски' in r['okrug_region'] else ''
            m = out.setdefault((plain(name), city), {'name': name, 'city': city, 's': 0, 'u': 0, 'v': 0})
            m['s'] += int(r[STUDENTS] or 0)
            m['u'] += int(r[UNITED] or 0)
            m['v'] += valid
    return out, away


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


def shapes():
    """{(plain name, city): [rings]}; a point is inside when it crosses an odd number of edges."""
    out = {}
    for e in json.loads((RAW / 'gm.json').read_text())['elements']:
        name = e['tags']['name:sr-Latn'].replace('Gradska opština ', '')
        if name in SKIP:
            continue
        ways = [[(p['lon'], p['lat']) for p in m['geometry']] for m in e['members'] if m['type'] == 'way']
        city = CITY.get(name, CITY.get(name.title(), 'Beograd'))
        if name == 'Palilula' and ways[0][0][1] < NIS_LAT:
            city = 'Niš'
        out[plain(name), city] = rings(ways)
    for f in json.loads((RAW / 'm.json').read_text())['features']:
        key, g = plain(f['properties']['shapeName']), f['geometry']
        if key not in SPLIT:
            out[key, ''] = [r for p in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]) for r in p]
    return out


def inside(x, y, shape):
    hit = False
    for ring in shape:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                hit = not hit
    return hit


def people():
    """[(lon, lat, people)] of the population grid."""
    half, out = math.pi * 6378137, []
    for geom, n in sqlite3.connect(RAW / 'kontur_RS_20261201.gpkg').execute('SELECT geom, population FROM population ORDER BY h3'):
        x1, x2, y1, y2 = struct.unpack_from('<4d', geom, 8)                       # the GeoPackage header's envelope
        x, y = (x1 + x2) / 2, (y1 + y2) / 2
        out.append((x / half * 180, math.degrees(2 * math.atan(math.exp(y / half * math.pi)) - math.pi / 2), n))
    return out


def world(lon, lat):
    return lon / 360 + .5, .5 - math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) / 2 / math.pi


def lonlat(x, y):
    return round((x - .5) * 360, 4), round(math.degrees(2 * math.atan(math.exp((.5 - y) * 2 * math.pi)) - math.pi / 2), 4)


def whole(rows, key):
    """Whole dots per municipality, by largest remainder, so that the national total is right."""
    exact = [r[key] / DOT_VOTES for r in rows]
    out = [int(x) for x in exact]
    order = sorted(range(len(rows)), key=lambda i: out[i] - exact[i])
    for i in order[:round(sum(exact)) - sum(out)]:
        out[i] += 1
    return out


def spread(home):
    """Push overlapping dots apart until each has its own room."""
    at = [list(p) for p in home]
    for n in range(ROUNDS):
        cells = {}
        for i, (x, y) in enumerate(at):
            cells.setdefault((int(x / GAP), int(y / GAP)), []).append(i)
        for (cx, cy), mine in cells.items():
            near = [j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for j in cells.get((cx + dx, cy + dy), ())]
            for i in mine:
                for j in near:
                    if j <= i:
                        continue
                    dx, dy = at[j][0] - at[i][0], at[j][1] - at[i][1]
                    d = math.hypot(dx, dy)
                    if d < GAP:
                        push = (GAP - d) * PUSH / (d or 1)
                        at[i][0] -= dx * push; at[i][1] -= dy * push
                        at[j][0] += dx * push; at[j][1] += dy * push
        if n < ROUNDS * .7:                        # the last rounds only push, so nothing is left overlapping
            for p, h in zip(at, home):
                p[0] += (h[0] - p[0]) * PULL; p[1] += (h[1] - p[1]) * PULL
    return at


def main():
    random.seed(1)
    votes, away = results()
    shape = shapes()
    if set(votes) != set(shape):
        raise ValueError(f'no match: {set(votes) ^ set(shape)}')
    keys = sorted(votes)
    rows = [votes[k] for k in keys]
    for r in rows:
        r['o'] = r['v'] - r['s'] - r['u']
    live = {k: [] for k in keys}
    box = {k: (min(x for r in shape[k] for x, _ in r), min(y for r in shape[k] for _, y in r), max(x for r in shape[k] for x, _ in r), max(y for r in shape[k] for _, y in r)) for k in keys}
    for lon, lat, n in people():
        for k in keys:
            b = box[k]
            if b[0] <= lon <= b[2] and b[1] <= lat <= b[3] and inside(lon, lat, shape[k]):
                live[k].append((lon, lat, n))
                break
    counts = list(zip(whole(rows, 's'), whole(rows, 'o'), whole(rows, 'u')))
    home, place = [], []
    for i, k in enumerate(keys):
        cells = live[k]
        for lon, lat, _ in random.choices(cells, [c[2] for c in cells], k=sum(counts[i])):
            x, y = world(lon, lat)
            home.append((x + random.uniform(-.1, .1) * GAP, y + random.uniform(-.1, .1) * GAP))
            place.append(i)
    at = spread(home)
    # Inside each place, students to the left and United Serbia to the right, as in the seat chart.
    group = {}
    for d, i in enumerate(place):
        group.setdefault(rows[i]['city'] or keys[i], []).append(d)
    side = [None] * len(at)
    for dots in group.values():
        dots.sort(key=lambda d: at[d][0])
        each = [sum(counts[i][c] for i in {place[d] for d in dots}) for c in range(3)]
        for d, c in zip(dots, [0] * each[0] + [1] * each[1] + [2] * each[2]):
            side[d] = c
    order = list(range(len(at)))
    random.shuffle(order)                          # the order in which they appear
    out = {'per': DOT_VOTES, 'away': away,
           'places': [{'n': r['name'], 'c': r['city'], 's': r['s'], 'u': r['u'], 'v': r['v']} for r in rows],
           'dots': [[*lonlat(*at[d]), place[d], side[d]] for d in order]}
    (ROOT / 'data' / 'votes.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    near = min(math.dist(a, b) for n, a in enumerate(at) for b in at[n + 1:n + 400]) / GAP
    print(len(rows), 'places,', len(at), 'dots', [side.count(c) for c in range(3)], f'; not drawn: {away:,} votes; closest sampled pair {near:.2f} of a dot\'s room;', (ROOT / 'data' / 'votes.json').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
