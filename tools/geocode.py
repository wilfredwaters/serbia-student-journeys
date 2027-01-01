"""Find coordinates for every place named in data/journeys.csv.

Adds missing places to data/places.csv (name,lat,lon,query,source) and never
changes rows already there, so hand corrections stay. Uses Nominatim with a
User-Agent and one request a second, as its usage policy asks.

    python3 tools/geocode.py
"""
import csv, json, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JOURNEYS = ROOT / 'data' / 'journeys.csv'
PLACES = ROOT / 'data' / 'places.csv'
FIELDS = ['name', 'lat', 'lon', 'query', 'source']
NOMINATIM = 'https://nominatim.openstreetmap.org/search'
USER_AGENT = 'esj-maps/1.0 (static research map)'
PAUSE_S = 1.1

# Places outside Serbia, with the country to search in.
ABROAD = {
    'Dunaújváros': 'Hungary', 'Budapest': 'Hungary', 'Győr': 'Hungary',
    'Bratislava': 'Slovakia', 'Wien': 'Austria', 'Emmersdorf an der Donau': 'Austria',
    'Linz': 'Austria', 'Salzburg': 'Austria', 'Graz': 'Austria',
    'München': 'Germany', 'Augsburg': 'Germany', 'Ulm': 'Germany',
    'Stuttgart': 'Germany', 'Karlsruhe': 'Germany', 'Strasbourg': 'France',
    'Zagreb': 'Croatia', 'Ljubljana': 'Slovenia', 'Luxembourg': 'Luxembourg',
    'Liège': 'Belgium', 'Bruxelles': 'Belgium',
}


# Names shared by several villages: the query that finds the one on the route.
QUERY = {
    'Sopot': 'Sopot, Beograd, Serbia', 'Prnjavor': 'Mačvanski Prnjavor, Serbia',
    'Rača': 'Rača, Šumadijski okrug, Serbia', 'Bošnjane': 'Bošnjane, Rača, Serbia',
    'Kovačevac': 'Kovačevac, Mladenovac, Serbia', 'Vučkovica': 'Vučkovica, Knić, Serbia',
    'Bresnica': 'Bresnica, Čačak, Serbia', 'Brezjak': 'Brezjak, Loznica, Serbia',
    'Slatina': 'Slatina, Čačak, Serbia',
}

def names():
    """Every place in the journeys, in first-seen order, without '~' or '@date'."""
    seen = []
    for r in csv.DictReader(open(JOURNEYS, encoding='utf-8')):
        for w in r['via'].split(';'):
            n = w.split('@')[0].lstrip('~').strip()
            if n and n not in seen:
                seen.append(n)
    return seen


def lookup(q):
    url = NOMINATIM + '?' + urllib.parse.urlencode({'q': q, 'format': 'json', 'limit': 1})
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as f:
        hits = json.load(f)
    return hits[0] if hits else None


def main():
    have = {}
    if PLACES.exists():
        have = {r['name']: r for r in csv.DictReader(open(PLACES, encoding='utf-8'))}
    new = [n for n in names() if n not in have]
    rows = list(have.values())
    missing = []
    for n in new:
        q = QUERY.get(n) or n + ', ' + ABROAD.get(n, 'Serbia')
        hit = lookup(q)
        time.sleep(PAUSE_S)
        if not hit:
            missing.append(n)
            continue
        rows.append({'name': n, 'lat': '%.5f' % float(hit['lat']), 'lon': '%.5f' % float(hit['lon']),
                     'query': q, 'source': 'Nominatim: ' + hit.get('display_name', '')[:80]})
        print('found', n, rows[-1]['lat'], rows[-1]['lon'])
    with open(PLACES, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    print(len(new) - len(missing), 'added;', len(rows), 'in all')
    if missing:
        sys.exit('not found: ' + ', '.join(missing))


if __name__ == '__main__':
    main()
