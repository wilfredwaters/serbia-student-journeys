"""Voice each stop's text (data/steps.csv, data/sr/steps.csv) into audio/en/<id>.mp3 and audio/sr/<id>.mp3,
with macOS voices: Ava (Premium) for English, Lana (Croatian, the only South Slavic voice on macOS) for Serbian.
Writes each clip's length to data/narration_dur.csv for tools/build.py. Needs macOS `say` and `lame`.

The voice says what the panel shows; spoken() respells only what the voices get wrong.

    python3 tools/narrate.py            # every clip
    python3 tools/narrate.py walk1 kg   # only these stops
    python3 tools/narrate.py --en       # English only
"""
import csv, json, os, re, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE = {'en': 'Ava (Premium)', 'sr': 'Lana'}
WORKERS = 4
RATE = {'en': 175, 'sr': 170}   # words a minute: a little slower than the voices' default, for a map to be watched
SAY_FIX = {
    'en': [('protests', 'pro-tests'),   # unhyphenated, the t comes out as a d: 'prodests' (Wil)
           ('11:52', 'eleven fifty-two'), ('km/h', 'kilometers an hour'), (' km', ' kilometers'), ('48 m ', '48 meter '), ('%', ' percent'), ('9,800', 'ninety-eight hundred'), ('15 for 15', 'fifteen for fifteen'),
           ('Novi Sad–Subotica', 'Novi Sad to Subotica'), ('Belgrade–Novi Sad', 'Belgrade to Novi Sad'),
           ('Čortanovci', 'Chortanovtsi'), ('Radonjić', 'Radonyich'), ('Crnčević', 'Tsrnchevich'), ('Vukašin', 'Vookashin'), ('Vučić', 'Voochich'), ('Niš', 'Neesh'), ('Čačak', 'Chachak'),
           ('Mrčajevci', 'Mrchayevtsi'), ('Bačka Topola', 'Bachka Topola'), ('Kragujevac', 'Kragooyevats'), ('Kraljevo', 'Kralyevo'), ('Užice', 'Oozhitse'), ('Šabac', 'Shabats'), ('Vršac', 'Vrshats'),
           ('Valjevo', 'Valyevo'), ('Loznica', 'Loznitsa'), ('Zaječar', 'Zayechar'), ('Bujanovac', 'Booyanovats'), ('Vranje', 'Vranye'), ('Zrenjanin', 'Zrenyanin'), ('Subotica', 'Soobotitsa'), ('Bogatić', 'Bogatich'),
           ('Stepanovićevo', 'Stepanovichevo'), ('Zmajevo', 'Zmayevo'), ('Gornji Milanovac', 'Gornyi Milanovats'), ('Anja', 'Anya'), ('DW, citing', 'Deutsche Welle, citing'), ('Varadin', 'Varadeen'),
           ('Novi Sad', 'Nawvy sudd'), ('Pashinyan', 'Pahsheenyahn'), ('Gyumri', 'Gyoomree'), ('Dandi', 'Dahndee'), ('Mamdani', 'Mahmdahnee')],   # short o ('Novee' comes out 'nohvee', 'Novvy' 'nahvee'); sudd rhymes with mud, a capital S makes it 'sood'. After the pairs above that contain the name
    'sr': [('11:52', '11 i 52'), ('km/h', 'kilometara na sat'), (' km', ' kilometara'), ('%', ' odsto'), ('Novi Sad–Subotica', 'Novi Sad, Subotica'), ('Beograd–Novi Sad', 'Beograd, Novi Sad')],
}


ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = {2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety'}
DECADES = {'twenty': 'twenties', 'thirty': 'thirties', 'forty': 'forties', 'fifty': 'fifties', 'sixty': 'sixties', 'seventy': 'seventies', 'eighty': 'eighties', 'ninety': 'nineties'}


def two(n):
    return ONES[n] if n < 20 else TENS[n // 10] + ('-' + ONES[n % 10] if n % 10 else '')


def year_words(m):
    # English years as people say them: 1978 'nineteen seventy-eight', 2006 'two thousand six', 2026 'twenty twenty-six',
    # 1980s 'nineteen eighties' (the voice read years as plain numbers: 'one thousand nine hundred...', Wil).
    y, dec = int(m.group(1)), m.group(2)
    hi, lo = divmod(y, 100)
    if dec:
        return two(hi) + ' ' + DECADES.get(two(lo), two(lo) + 's')
    if hi == 20 and lo < 10:
        return 'two thousand' + (' ' + ONES[lo] if lo else '')
    return two(hi) + ' ' + ('hundred' if lo == 0 else ('oh ' + ONES[lo] if lo < 10 else two(lo)))


def spoken(lang, text):
    for a, b in SAY_FIX[lang]:
        text = text.replace(a, b)
    if lang == 'en':
        text = re.sub(r'(?<![\d,.])\b(1[89]\d\d|20\d\d)(s)?\b(?![,.]?\d)', year_words, text)
    return text


def clip(tmp, row, lang):
    """Voice one line; return its length in seconds."""
    os.makedirs(os.path.join(ROOT, 'audio', lang), exist_ok=True)
    wav, mp3 = os.path.join(tmp, lang + row['id'] + '.wav'), os.path.join(ROOT, 'audio', lang, row['id'] + '.mp3')
    subprocess.run(['say', '-v', VOICE[lang], '-r', str(RATE[lang]), '--data-format=LEI16@24000', '-o', wav, spoken(lang, row[lang])], check=True)
    with wave.open(wav) as w:
        length = '%.2f' % (w.getnframes() / w.getframerate())
    subprocess.run(['lame', '--quiet', '-m', 'm', '-b', '48', wav, mp3], check=True)
    return length


def line(row):
    return row['title'] + '. ' + row['text']


def main(only):
    def read(*path):
        with open(os.path.join(ROOT, 'data', *path), newline='', encoding='utf-8') as f:
            return list(csv.DictReader(f))
    serbian = {r['id']: r for r in read('sr', 'steps.csv')}
    rows = [{'id': r['id'], 'en': line(r), 'sr': line(serbian[r['id']])} for r in read('steps.csv')]
    with open(os.path.join(ROOT, 'data', 'finale.json'), encoding='utf-8') as f:
        rows.append({'id': 'finale', **json.load(f)['say']})       # the closing screen
    durf = os.path.join(ROOT, 'data', 'narration_dur.csv')
    dur = {}
    if os.path.exists(durf):
        for r in csv.DictReader(open(durf, newline='')):
            dur[(r['id'], r['lang'])] = r['s']
    jobs = [(r, lang) for r in rows if not only or r['id'] in only for lang in LANGS]
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(WORKERS) as pool:
        for (r, lang), s in zip(jobs, pool.map(lambda job: clip(tmp, *job), jobs)):
            dur[(r['id'], lang)] = s
            print(r['id'], lang, s)
    with open(durf, 'w', newline='') as f:
        wr = csv.writer(f)
        wr.writerow(['id', 'lang', 's'])
        for (i, lang), s in sorted(dur.items()):
            wr.writerow([i, lang, s])


if __name__ == '__main__':
    args = sys.argv[1:]
    LANGS = [a[2:] for a in args if a in ('--en', '--sr')] or ['en', 'sr']   # --en / --sr: one language only
    main(set(a for a in args if not a.startswith('--')))
