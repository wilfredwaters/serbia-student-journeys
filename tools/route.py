"""Reconstruct each journey's path along real roads, through its named places.

Writes data/routes/<id>.json: {via, legs_km, line:[[lon,lat],...]}. A route is
fetched again only when its list of places changes. Uses the public OSRM
servers run by FOSSGIS (OpenStreetMap data), one request a second.

    python3 tools/route.py
"""
import csv, json, math, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'routes'
SERVER = 'https://routing.openstreetmap.de/routed-%s/route/v1/driving/%s?overview=full&geometries=geojson&steps=false'
PROFILE = {'walk': 'foot', 'run': 'foot', 'bike': 'bike'}
USER_AGENT = 'esj-maps/1.0 (static research map)'
PAUSE_S = 1.1

# Simplify lines to about 30 m: enough for a country map, far smaller files.
TOLERANCE_DEG = 0.0003


def simplify(pts, tol):
    """Douglas-Peucker, iterative, on [lon,lat] points."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy) or 1e-12
        far, at = 0, None
        for i in range(a + 1, b):
            x, y = pts[i]
            dist = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm
            if dist > far:
                far, at = dist, i
        if at is not None and far > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]


def fetch(profile, coords):
    url = SERVER % (profile, ';'.join('%s,%s' % (lon, lat) for lat, lon in coords))
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=120) as f:
        return json.load(f)


def main():
    OUT.mkdir(exist_ok=True)
    places = {r['name']: (float(r['lat']), float(r['lon'])) for r in csv.DictReader(open(ROOT / 'data' / 'places.csv', encoding='utf-8'))}
    failed = []
    for r in csv.DictReader(open(ROOT / 'data' / 'journeys.csv', encoding='utf-8')):
        via = [w.split('@')[0].lstrip('~').strip() for w in r['via'].split(';')]
        out = OUT / (r['id'] + '.json')
        if out.exists() and json.load(open(out))['via'] == via:
            continue
        try:
            res = fetch(PROFILE[r['mode']], [places[n] for n in via])
        except Exception as e:
            failed.append('%s (%s)' % (r['id'], e))
            continue
        finally:
            time.sleep(PAUSE_S)
        if res.get('code') != 'Ok':
            failed.append('%s (%s)' % (r['id'], res.get('code')))
            continue
        route = res['routes'][0]
        line = [[round(x, 5), round(y, 5)] for x, y in simplify(route['geometry']['coordinates'], TOLERANCE_DEG)]
        json.dump({'via': via, 'legs_km': [round(l['distance'] / 1000, 1) for l in route['legs']], 'line': line},
                  open(out, 'w'), separators=(',', ':'))
        print(r['id'], round(route['distance'] / 1000), 'km', len(line), 'points')
    if failed:
        sys.exit('failed: ' + '; '.join(failed))


if __name__ == '__main__':
    main()
