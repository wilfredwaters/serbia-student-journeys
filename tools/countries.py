"""Outline the countries of the closing scene's walks.

    Natural Earth 1:10m countries (GeoJSON, downloaded by hand) --> data/countries.json {code: {name, lines, box}}

box frames the landmass the walk was on: for the United States, the lower 48.

    python3 tools/countries.py ne_10m_admin_0_countries.geojson
"""
import csv, json, sys
from pathlib import Path

from route import simplify

ROOT = Path(__file__).resolve().parent.parent
DETAIL = 500         # the longest side of a country, in the smallest steps drawn
SMALLEST = 0.02      # islands under this share of the country's height and width are left out


def size(ring):
    return [max(c) - min(c) for c in zip(*ring)]


def outline(ring, step):
    half = len(ring) // 2           # a closed ring starts where it ends: thin its halves apart
    return simplify(ring[:half + 1], step)[:-1] + simplify(ring[half:], step)


def main(path):
    rows = list(csv.DictReader(open(ROOT / 'data' / 'walks.csv', encoding='utf-8')))
    walks, out = json.loads((ROOT / 'data' / 'walks.json').read_text()), {}
    shapes = {f['properties']['ADM0_A3']: f for f in json.load(open(path, encoding='utf-8'))['features']}
    for r in rows:
        f, (x, y) = shapes[r['country']], walks[r['id']]['line'][0]
        g = f['geometry']['coordinates']
        rings = [p[0] for p in (g if f['geometry']['type'] == 'MultiPolygon' else [g])]
        main_land = min((q for q in rings if min(p[0] for p in q) <= x <= max(p[0] for p in q) and min(p[1] for p in q) <= y <= max(p[1] for p in q)), key=lambda q: -len(q))
        step = max(size(main_land)) / DETAIL
        keep = [q for q in rings if max(size(q)) > SMALLEST * max(size(main_land))]
        xs, ys = zip(*main_land)
        out[r['country']] = {'lines': [[[round(a, 3), round(b, 3)] for a, b in outline(q, step)] for q in keep],
                             'box': [[round(min(xs), 2), round(min(ys), 2)], [round(max(xs), 2), round(max(ys), 2)]]}
        print(r['country'], len(keep), 'outlines', sum(map(len, out[r['country']]['lines'])), 'points', out[r['country']]['box'])
    (ROOT / 'data' / 'countries.json').write_text(json.dumps(out, separators=(',', ':')))


if __name__ == '__main__':
    main(sys.argv[1])
