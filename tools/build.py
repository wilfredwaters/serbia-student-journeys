"""Build data.js from the tables in data/ and stamp index.html's file versions.

  python3 tools/build.py

Journeys move only by day, 09:00 to 18:00. A stop with a date is reached by the
end of that day; between two dated stops the pace is even. So each journey is a
line plus "anchors": [active hours since the start, km along the line].
"""
import csv, hashlib, json, math, re
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DAY_H = 9                                          # active hours in a day, 09:00 to 18:00
PACE_KM = {'walk': 25, 'bike': 90, 'run': 110}     # a day, only where no start date is reported
EARTH_KM = 6371.0088
SIMPLE_M = 40                                      # route points closer than this to the line are dropped
MODES = tuple(PACE_KM)
INTRO = 'intro'                                     # the opening, outside the calendar
KINDS = ('rail', 'event', 'walk', 'bike', 'run')
MEDIA = ('yt', 'photo')
ELECTORATE, TURNOUT = 6451292, 68.89
TRAINS = ('Soko', 'IR', 'REx', 'Re')
STATIONS = {'Beograd Centar': (20.45361, 44.79355), 'Petrovaradin': (19.88548, 45.23958), 'TPS Novi Sad': (19.80485, 45.27434), 'Subotica': (19.67130, 46.10130)}   # OpenStreetMap


def table(name):
    """Rows of data/<name>.csv; a row with too many or too few cells is refused."""
    with open(ROOT / 'data' / f'{name}.csv', encoding='utf-8', newline='') as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        if None in r or None in r.values():
            raise ValueError(f'{name}.csv: wrong number of cells in {r}')
    return rows


def serbian(name, key):
    """data/sr/<name>.csv by its key column: the Serbian of data/<name>.csv."""
    return {r[key]: {k: v for k, v in r.items() if k != key} for r in table(f'sr/{name}')}


def voices():
    """Length in seconds of each narration clip: {(stop, language): s}."""
    path = ROOT / 'data' / 'narration_dur.csv'
    return {(r['id'], r['lang']): float(r['s']) for r in table('narration_dur')} if path.exists() else {}


def clip_versions(stop):
    """A hash of each narration clip, so a browser never plays an older recording."""
    files = {lang: ROOT / 'audio' / lang / f'{stop}.mp3' for lang in ('en', 'sr')}
    return {lang: hashlib.md5(f.read_bytes()).hexdigest()[:8] if f.exists() else '' for lang, f in files.items()}


def shots(cell, known, places=()):
    """What the camera shows during a stop: '0:all;0.3:journey+journey;0.84:goal' as [[share of the stop, [ids]], ...].

    'all' is every journey of the stop, 'goal' its place, 'country' Serbia, 'world' the turning globe, a railway section its line,
    '@Čačak' a town to keep in view as well.
    """
    out, before = [], -1
    for part in filter(None, cell.split(';')):
        at, _, what = part.partition(':')
        ids = what.split('+')
        if set(ids) - set(known) - {'all', 'goal', 'country', 'world'} - {'@' + p for p in places}:
            raise ValueError(f'shots: unknown name in {part}')
        at = float(at)
        if not before < at < 1:
            raise ValueError(f'shots: out of order at {part}')
        before = at
        out.append([at, ids])
    if out and out[0][0] != 0:
        raise ValueError(f'shots: the first must start at 0: {cell}')
    return out


def parts(cell, ids, known):
    """A stop told in parts, each with its own run of the calendar: '0.06-0.57:2025-04-25..2025-05-12:journey+journey;...'
    as [{from, to, start, end, ids}]. Shares of the stop, in order; every journey in one part, within its dates.
    """
    out, before = [], 0
    for part in filter(None, cell.split(';')):
        share, days, who = part.split(':')
        (a, b), (start, end), who = map(float, share.split('-')), (date.fromisoformat(x) for x in days.split('..')), who.split('+')
        if not before <= a < b <= 1 or end < start:
            raise ValueError(f'parts: out of order at {part}')
        for x in who:
            if x in known and (known[x]['start'] < start.isoformat() or known[x]['end'] > end.isoformat()):
                raise ValueError(f'parts: {x} runs outside {part}')
        before = b
        out.append({'from': a, 'to': b, 'start': start.isoformat(), 'end': end.isoformat(), 'ids': who})
    if out and sorted(x for p in out for x in p['ids']) != sorted(ids):
        raise ValueError(f'parts: every journey once: {cell}')
    return out


def links(cell):
    """'Name|url;Name|url' as [[name, url], ...]."""
    out = [x.split('|', 1) for x in cell.split(';') if x.strip()]
    for x in out:
        if len(x) != 2 or not x[1].startswith('https://'):
            raise ValueError(f'bad source: {x}')
    return out


def km(a, b):
    """Great-circle distance between two [lon, lat] points."""
    x1, y1, x2, y2 = map(math.radians, (*a, *b))
    h = math.sin((y2 - y1) / 2) ** 2 + math.cos(y1) * math.cos(y2) * math.sin((x2 - x1) / 2) ** 2
    return 2 * EARTH_KM * math.asin(math.sqrt(h))


def simplify(line, tol_m=SIMPLE_M):
    """Douglas-Peucker on a local flat plane, without recursion."""
    if len(line) < 3:
        return line
    kx = 111320 * math.cos(math.radians(line[0][1]))
    pts = [(x * kx, y * 110540) for x, y in line]
    keep, todo = {0, len(line) - 1}, [(0, len(line) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        size = math.hypot(dx, dy)
        far, at = 0, None
        for i in range(a + 1, b):
            px, py = pts[i][0] - ax, pts[i][1] - ay
            d = abs(px * dy - py * dx) / size if size else math.hypot(px, py)
            if d > far:
                far, at = d, i
        if far > tol_m:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [line[i] for i in sorted(keep)]


def stops(via):
    """'~Town@2025-01-30;...' as [(town, guessed, date or None), ...]."""
    out = []
    for part in via.split(';'):
        name, _, day = part.strip().partition('@')
        out.append((name.lstrip('~'), name.startswith('~'), date.fromisoformat(day) if day else None))
    return out


def anchors(row, legs):
    """The start day and [[active hours, km], ...] of a journey."""
    st, end = stops(row['via']), date.fromisoformat(row['end'])
    at = [0]
    for leg in legs:
        at.append(at[-1] + leg)
    guessed = not row['start']
    dated = [(d, k) for (_, _, d), k in zip(st, at) if d and k > 0]
    dated = [x for x in dated if x[0] != end] + [(end, at[-1])]
    last = {d: k for d, k in dated}                # several stops on one day: the last one ends it
    if guessed:
        first, k = min(last.items())
        start = first - timedelta(days=math.ceil(k / PACE_KM[row['mode']]) - 1)
    else:
        start = date.fromisoformat(row['start'])
    out = [[0, 0]] + [[((d - start).days + 1) * DAY_H, round(k, 1)] for d, k in sorted(last.items())]
    for a, b in zip(out, out[1:]):
        if b[0] <= a[0] or b[1] <= a[1]:
            raise ValueError(f'{row["id"]}: stops out of order at {b}')
    return start, guessed, out


def journeys(places):
    out, sr = [], serbian('journeys', 'id')
    for r in table('journeys'):
        if r['mode'] not in MODES:
            raise ValueError(f'{r["id"]}: unknown mode {r["mode"]}')
        route = json.loads((ROOT / 'data' / 'routes' / f'{r["id"]}.json').read_text())
        st = stops(r['via'])
        if [s[0] for s in st] != route['via']:
            raise ValueError(f'{r["id"]}: the route was built for other towns; run tools/route.py')
        start, guessed, anch = anchors(r, route['legs_km'])
        line = simplify(route['line'])
        at = [0]
        for leg in route['legs_km']:
            at.append(at[-1] + leg)
        out.append({
            'id': r['id'], 'mode': r['mode'], 'title': r['title'], 'people': r['people'], 'goal': r['goal'],
            'start': start.isoformat(), 'end': r['end'], 'guessed': guessed, 'basis': r['basis'],
            'km': round(at[-1]), 'anchors': anch, 'line': [[round(x, 4), round(y, 4)] for x, y in line],
            'stops': [{'n': n, 'g': g, 'd': d.isoformat() if d else '', 'km': round(k, 1), 'p': places[n]}
                      for (n, g, d), k in zip(st, at)],
            'src': links(r['sources']), 'sr': sr[r['id']],
        })
    return out


def steps(known, places):
    out, before, used = [], '', set()
    sr, said = serbian('steps', 'id'), voices()
    for r in table('steps'):
        ids = [x for x in r['journeys'].split(';') if x]
        for x in ids:
            if x not in known:
                raise ValueError(f'{r["id"]}: unknown journey {x}')
            if known[x]['start'] < r['start'] or known[x]['end'] > r['end']:
                raise ValueError(f'{r["id"]}: {x} runs outside the stop ({known[x]["start"]} to {known[x]["end"]})')
        if r['kind'] not in KINDS or r['start'] <= before and r['id'] != INTRO or r['end'] < r['start']:
            raise ValueError(f'{r["id"]}: bad kind or dates')
        before, rail = before if r['id'] == INTRO else r['end'], dict(x.split(':') for x in r['rail'].split(';') if x)
        used.update(ids)
        out.append({'id': r['id'], 'start': r['start'], 'end': r['end'], 'kind': r['kind'], 'title': r['title'],
                    'place': r['place'], 'p': places[r['place']], 'journeys': ids,
                    'rail': rail, 'text': r['text'], 'shots': shots(r['shots'], ids + list(rail), places), 'parts': parts(r['parts'], ids, known), 'src': links(r['sources']),
                    'sr': sr[r['id']], 'voice': {lang: said.get((r['id'], lang), 0) for lang in ('en', 'sr')}, 'clip': clip_versions(r['id'])})
    if used != set(known):
        raise ValueError(f'journeys in no stop: {set(known) - used}')
    return out


def media(ids, places):
    out, sr = [], serbian('media', 'src')
    for r in table('media'):
        if r['step'] not in ids or r['type'] not in MEDIA:
            raise ValueError(f'media: {r}')
        if r['type'] == 'photo' and not (ROOT / r['src']).exists():
            raise ValueError(f'media: no file {r["src"]}')
        p = [float(r['lon']), float(r['lat'])] if r['lon'] else places[r['place']]
        out.append({'step': r['step'], 'type': r['type'], 'src': r['src'], 'date': r['date'], 'place': r['place'], 'p': p,
                    'cap': r['caption'], 'by': r['by'], 'lic': r['license'], 'url': r['url'], 'w': int(r['w'] or 0), 'h': int(r['h'] or 0), 'sr': sr[r['src']]})
    return out


def clock(cell):
    """'07:28' as minutes after midnight; '24:03' is 00:03 the next day."""
    h, m = map(int, cell.split(':'))
    return h * 60 + m


def along(line, p):
    """Kilometers from the start of a line to the point on it nearest to p."""
    best, gone = (math.inf, 0), 0
    for a, b in zip(line, line[1:]):
        kx = math.cos(math.radians(a[1]))
        dx, dy = (b[0] - a[0]) * kx, b[1] - a[1]
        size = dx * dx + dy * dy
        s = max(0, min(1, (((p[0] - a[0]) * kx) * dx + (p[1] - a[1]) * dy) / size)) if size else 0
        q = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]
        best = min(best, (km(p, q), gone + km(a, q)))
        gone += km(a, b)
    return best[1]


def trains(rail):
    """The day's trains on the Belgrade-Subotica line: {line, list}, each with [[minute, km along the line], ...]."""
    part = {s['id']: s['line'] for s in rail}
    line = part['bg-ns'][::-1] + part['ns-su'][::-1][1:]                # Belgrade first
    at = {name: round(along(line, p), 1) for name, p in STATIONS.items()}
    out = []
    for r in table('trains'):
        calls = [(r['from'], r['dep']), (r['via'], r['via_time']), (r['to'], r['arr'])]
        times = [[clock(t), at[n]] for n, t in calls if n]
        if any(b[0] <= a[0] for a, b in zip(times, times[1:])) or r['type'] not in TRAINS:
            raise ValueError(f'train {r["number"]}: bad times or type')
        out.append({'n': int(r['number']), 'type': r['type'], 'from': r['from'], 'to': r['to'], 'dep': r['dep'], 'arr': r['arr'], 'at': times})
    return {'line': line, 'list': out}


def election():
    """The lists with their votes and seats, and the turnout (RIK's final report, 5 November 2026)."""
    lists = [{'id': r['id'], 'name': r['name'], 'sr': r['sr'], 'votes': int(r['votes']), 'seats': int(r['seats'])} for r in table('election')]
    return {'lists': lists, 'electorate': ELECTORATE, 'turnout': TURNOUT, 'version': hashlib.md5((ROOT / 'data' / 'votes.json').read_bytes()).hexdigest()[:8]}


def stamp():
    """Put each local file's hash in index.html, so browsers never mix versions."""
    page = ROOT / 'index.html'
    html = page.read_text()
    def tag(m):
        return f'{m[1]}?v={hashlib.md5((ROOT / m[1]).read_bytes()).hexdigest()[:8]}"'
    page.write_text(re.sub(r'(?<=")([\w-]+\.(?:js|css))(?:\?v=\w+)?"', tag, html))


def protests(places):
    """The first protest found for each town, in date order."""
    out = [{'date': date.fromisoformat(r['date']).isoformat(), 'place': r['place'], 'p': places[r['place']]} for r in table('protests')]
    if [x['date'] for x in out] != sorted(x['date'] for x in out) or len({x['place'] for x in out}) != len(out):
        raise ValueError('protests: out of date order, or a town twice')
    return out


def intro():
    """When each line of the opening begins, in seconds of its clip, per language."""
    out = json.loads((ROOT / 'data' / 'intro.json').read_text())
    for lang, c in out.items():
        at = [c[k] for k in ('start', 'cause', 'border', 'won', 'ask', 'more')]
        if at != sorted(at) or at[0] <= 0 or at[-1] >= voices()[(INTRO, lang)]:
            raise ValueError(f'intro: cues out of order in {lang}')
    return out


def capitals():
    """Countries scoring 8 or more for state-embedded actors, by their capitals."""
    return [{'country': {'en': r['country'], 'sr': r['country_sr']}, 'capital': {'en': r['capital'], 'sr': r['capital_sr']}, 'p': [float(r['lon']), float(r['lat'])], 'score': float(r['score'])} for r in table('capitals')]


def finale():
    """The closing scene: its words, when each walk is told, and the walks' lines."""
    f = json.loads((ROOT / 'data' / 'finale.json').read_text(encoding='utf-8'))
    lines, src = json.loads((ROOT / 'data' / 'walks.json').read_text()), {r['id']: r for r in table('walks')}
    for lang, cues in f['cues'].items():
        flat = [x for c in cues[:-2] for x in c] + cues[-2:]
        if flat != sorted(flat) or len(cues) != len(f['walks']) + 2 or flat[-1] > voices()[('finale', lang)]:
            raise ValueError(f'finale: cues out of order in {lang}')
    for w in f['walks']:
        if w['id'] in lines:
            w.update(line=lines[w['id']]['line'], country=src[w['id']]['country'], src=links(src[w['id']]['source']))
    return {'cues': f['cues'], 'countries': json.loads((ROOT / 'data' / 'countries.json').read_text()), 'walks': f['walks'], 'clip': clip_versions('finale')}


def main():
    places = {r['name']: [round(float(r['lon']), 5), round(float(r['lat']), 5)] for r in table('places')}
    js = journeys(places)
    known = {j['id']: j for j in js}
    st = steps(known, places)
    rail = json.loads((ROOT / 'data' / 'railway.json').read_text())['sections']
    works = {r['id']: r for r in table('railway_works')}
    for s in rail:
        w = works[s['id']]
        s.update(name=w['name'], start=w['start'], end=w['end'], line=[[round(x, 4), round(y, 4)] for x, y in simplify(s['line'])])
    data = {'trains': trains(rail), 'steps': st, 'journeys': js, 'rail': rail, 'media': media({s['id'] for s in st}, places), 'places': places, 'election': election(), 'protests': protests(places), 'finale': finale(), 'capitals': capitals(), 'intro': intro(), 'dayH': DAY_H}
    (ROOT / 'data.js').write_text('// Built by tools/build.py; edit data/ instead.\nwindow.DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    stamp()
    print(f'{len(st)} stops, {len(js)} journeys, {sum(j["km"] for j in js):,} km, {len(data["media"])} media, data.js {(ROOT / "data.js").stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
