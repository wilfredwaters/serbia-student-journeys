"""Reconstruct the four earlier walks of the closing screen along today's roads.

    data/walks.csv --> OSRM, by the main roads marchers used ('car') or on foot --> data/walks.json {id: {line}}

The roads are today's; the marchers' own way differed in places. '~' before a place: reached
in a straight line (Gandhi crossed the Mahi by boat).

    python3 tools/walks.py
"""
import csv, json, math, time
from pathlib import Path

from route import PAUSE_S, fetch, simplify

ROOT = Path(__file__).resolve().parent.parent
POINTS = 400          # enough for a panel a few hundred pixels tall


def length(pts):
    return sum(math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1])), b[1] - a[1]) * 111.2 for a, b in zip(pts, pts[1:]))


def main():
    out = {}
    for r in csv.DictReader(open(ROOT / 'data' / 'walks.csv', encoding='utf-8')):
        pts = []
        for stretch in r['via'].split(';~'):
            at = [tuple(map(float, x.split('@')[1].split(','))) for x in stretch.split(';')]
            pts += fetch(r['roads'], at)['routes'][0]['geometry']['coordinates']
            time.sleep(PAUSE_S)
        span = max(max(c) - min(c) for c in zip(*pts))
        line = simplify(pts, span / POINTS)
        out[r['id']] = {'line': [[round(x, 5), round(y, 5)] for x, y in line]}
        print(r['id'], round(length(pts)), 'km', len(line), 'points')
    (ROOT / 'data' / 'walks.json').write_text(json.dumps(out, separators=(',', ':')))


if __name__ == '__main__':
    main()
