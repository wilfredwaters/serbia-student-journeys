"""Build the Belgrade–Budapest line from OSM ways and cut it into its build stages.

Input: raw/railways.json (Overpass `out geom` of OSM relations 9299833, line 105
Belgrade–Novi Sad–Subotica, and 240977, line 150 Budapest–Kelebia, and 7826011, line 101 Belgrade–Stara Pazova–Šid).
Output: data/railway.json {sections:[{id, line:[[lon,lat],...]}]}.

    python3 tools/railway.py
"""
import heapq, json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'raw' / 'railways.json'
OUT = ROOT / 'data' / 'railway.json'

# Stations that bound the stages, north to south: (id, lat, lon).
STOPS = [
    ('budapest', 47.50033, 19.08399),   # Budapest-Keleti
    ('border', 46.16910, 19.59440),     # Kelebia / Kelebija state border
    ('subotica', 46.09835, 19.66117),   # Subotica station
    ('novisad', 45.26510, 19.82952),    # Novi Sad station
    ('beograd', 44.80904, 20.45397),    # Beograd Centar (Prokop)
]
# Section ids, each between two consecutive STOPS.
SECTIONS = ['hu', 'su-border', 'ns-su', 'bg-ns']
TOLERANCE_DEG = 0.0002
JOIN_KM = 0.2


def dist(a, b):
    """Kilometers between (lat, lon) points."""
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def graph():
    """Points as nodes, joined along each way (rounded so ways meet at shared nodes)."""
    g, ends = {}, []
    for w in json.load(open(SRC))['elements']:
        pts = [(round(p['lat'], 6), round(p['lon'], 6)) for p in w.get('geometry', [])]
        for a, b in zip(pts, pts[1:]):
            d = dist(a, b)
            g.setdefault(a, []).append((b, d))
            g.setdefault(b, []).append((a, d))
        ends.append(pts[0])
        ends.append(pts[-1])

    # Ways that meet without a shared node (the border, gaps in tagging): join ends within reach.
    nodes = list(g)
    for e in ends:
        for n in nodes:
            d = dist(e, n)
            if 0 < d < JOIN_KM:
                g[e].append((n, d))
                g[n].append((e, d))
    return g


def path(g, a, b):
    """Dijkstra from node a to node b."""
    best, prev, todo = {a: 0}, {}, [(0, a)]
    while todo:
        d, n = heapq.heappop(todo)
        if n == b:
            break
        if d > best[n]:
            continue
        for m, w in g[n]:
            if d + w < best.get(m, 1e18):
                best[m], prev[m] = d + w, n
                heapq.heappush(todo, (d + w, m))
    out = [b]
    while out[-1] != a:
        out.append(prev[out[-1]])
    return out[::-1], best[b]


def main():
    from route import simplify
    g = graph()
    near = lambda lat, lon: min(g, key=lambda n: dist(n, (lat, lon)))
    nodes = [near(lat, lon) for _, lat, lon in STOPS]
    sections = []
    for sid, a, b in zip(SECTIONS, nodes, nodes[1:]):
        pts, km = path(g, a, b)
        line = [[round(lon, 5), round(lat, 5)] for lat, lon in pts]
        sections.append({'id': sid, 'km': round(km, 1), 'line': simplify(line, TOLERANCE_DEG)})
        print(sid, round(km, 1), 'km', len(sections[-1]['line']), 'points')
    json.dump({'sections': sections}, open(OUT, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
