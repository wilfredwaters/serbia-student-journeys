"""Fail if any string the page shows has no Serbian in i18n-sr.js, or the Serbian tables miss a row.

    python3 tools/ci/strings.py
"""
import csv, html.parser, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CODE = ('app.js', 'add.js', 'plan.js', 'finale.js', 'map.js', 'trains.js', 'votes.js', 'capitals.js', 'intro.js')
SHARED = ('dock.js', 'tour.js')
SKIP = {'English', 'Srpski'}
LITERAL = r"'((?:[^'\\]|\\.)*)'"


class Page(html.parser.HTMLParser):
    """Collects fixed text, and the whole inside of data-l elements."""
    def __init__(self, keys):
        super().__init__()
        self.keys, self.quiet = keys, 0

    def handle_starttag(self, tag, attrs):
        self.quiet += tag in ('script', 'style')
        self.keys.update(v for k, v in attrs if k in ('title', 'aria-label', 'alt') and v)

    def handle_endtag(self, tag):
        self.quiet -= tag in ('script', 'style')

    def handle_data(self, data):
        if not self.quiet and data.strip():
            self.keys.add(data.strip())


def read(name):
    with open(ROOT / 'data' / name, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def main():
    keys = set()
    for name in CODE:
        keys.update(re.findall(r'\bL\(' + LITERAL, (ROOT / name).read_text()))
    for name in SHARED:
        for call in re.findall(r"\bT\(([^()]*)", (ROOT / name).read_text()):
            keys.update(re.findall(LITERAL, call))
    app = (ROOT / 'app.js').read_text()
    keys.update(re.findall(r"say:" + LITERAL, app))
    keys.update(re.findall(r"\[[^\[\]]*?, " + LITERAL + r"\]", re.search(r"#end \.pts'\)\.innerHTML = (.*?)\.map", app, re.S)[1]))
    keys.update(re.findall(r"\['\w+', " + LITERAL + r"\]", (ROOT / 'add.js').read_text()))
    page = (ROOT / 'index.html').read_text()
    whole = re.findall(r'<(\w+)[^>]*\bdata-l\b[^>]*>(.*?)</\1>', page, re.S)
    keys.update(x[1].strip() for x in whole)
    Page(keys).feed(re.sub(r'<(\w+)[^>]*\bdata-l\b[^>]*>.*?</\1>', '', page, flags=re.S))
    journeys = read('journeys.csv')
    keys.update(r[k] for r in journeys for k in ('goal', 'basis'))
    keys = {k for k in keys if re.search('[A-Za-z]{2}', k)} - SKIP
    out = subprocess.run(['node', '-e', "global.window={};require('./i18n-sr.js');process.stdout.write(JSON.stringify(window.SR))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    sr = json.loads(out)
    missing = sorted(keys - set(sr))
    for table, key in (('steps', 'id'), ('journeys', 'id'), ('media', 'src')):
        have = {r[key] for r in read(f'sr/{table}.csv') if all(r.values())}
        missing += [f'{table}: {r[key]}' for r in read(f'{table}.csv') if r[key] not in have]
    # {names} must survive translation
    missing += [f'placeholder: {k}' for k in sr if sorted(re.findall(r'\{\w+\}', k)) != sorted(re.findall(r'\{\w+\}', sr[k]))]
    print('\n'.join(missing) if missing else f'{len(keys)} strings, all translated')
    return bool(missing)


if __name__ == '__main__':
    sys.exit(main())
