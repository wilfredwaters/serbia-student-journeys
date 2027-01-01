"""Make data/media.csv and photos/ from the lists below.

  python3 tools/media.py

Photos: Wikimedia Commons, open licenses only; credits come from raw/meta/commons_meta.json.
Videos: YouTube, outlets and institutions only, as embeds; details from raw/meta/ytmeta.json.
"""
import csv, json, re, subprocess, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AGENT = {'User-Agent': 'esj-maps/1.0 (static research map)'}
PX = '900'
FIELDS = ['step', 'type', 'src', 'date', 'place', 'lat', 'lon', 'caption', 'by', 'license', 'url', 'w', 'h']

# step, Commons file, place, caption, date if the file's own is missing or vague
PHOTOS = [
    ('station', 'Novi Sad railway station construction - canopy.jpg', 'Novi Sad station', 'The canopy of Novi Sad station being built, about 1964', '1964'),
    ('collapse', 'Novi Sad railway station canopy collapse.jpg', 'Novi Sad station', 'The fallen canopy at Novi Sad station', '2024-11-01'),
    ('blockades', 'Studentski protest Slavija 22 12 2024 01.jpg', 'Beograd', '“Belgrade is the world again”: student protest at Slavija', ''),
    ('walk1', 'Studentski protest Novi Sad 2025-02-01 - 1.jpg', 'Novi Sad', 'On the Žeželj bridge in Novi Sad during the blockade', ''),
    ('walk1', 'Studentski protest Novi Sad 2025-02-01 - 3.jpg', 'Novi Sad', 'A tractor at the Žeželj bridge blockade', ''),
    ('walk1', 'Studentski protest Novi Sad 2025-02-01 - 7.jpg', 'Novi Sad', 'Protesters by the Žeželj bridge', ''),
    ('nis', 'Docek studenata Nis 2025-02-28 - 5.jpg', 'Niš', 'Fireworks as Niš welcomes the columns', ''),
    ('nis', 'Docek studenata Nis 2025-02-28 - 8.jpg', 'Niš', 'The welcome in Niš', ''),
    ('nis', 'Docek studenata Nis 2025-02-28 - 13.jpg', 'Niš', 'A medal at the welcome in Niš', ''),
    ('bg15', 'Docek studenata setaca iz Vrsca (Banatsko Novo Selo) - 1.jpg', 'Banatsko Novo Selo', 'Banatsko Novo Selo welcomes the walkers from Vršac', ''),
    ('bg15', 'Docek studenata setaca iz Vrsca (Banatsko Novo Selo) - 5.jpg', 'Banatsko Novo Selo', 'The Vršac column in Banatsko Novo Selo', ''),
    ('bg15', 'Belgrade 2025-03-14 The eve of the 15.03. protest - 04.jpg', 'Beograd', 'Belgrade welcomes the walkers on the eve of 15 March', ''),
    ('bg15', 'Belgrade 2025-03-14 The eve of the 15.03. protest - 05.jpg', 'Beograd', 'The crowd meeting the walkers in Belgrade', ''),
    ('stras', 'Tour de Strasbourg - Stuttgart - Pumpa.jpg', 'Stuttgart', 'A supporter in Stuttgart holds up a bicycle pump: “pump it” is a slogan of the protests', ''),
    ('open2', 'SV 410 006 - SOKO - Novi Beograd - 02.jpg', 'Beograd', 'A Soko train at Novi Beograd', ''),
    ('year', 'Novi Sad 2025-11-01 - 1.jpg', 'Novi Sad station', 'The commemoration at the station, one year on', ''),
    ('year', 'Novi Sad 2025-11-01 - 4.jpg', 'Novi Sad station', 'A banner at the first anniversary', ''),
]
# step, video, place, caption
VIDEOS = [
    ('blockades', 'X74WvbcI0sY', 'Novi Sad station', 'The people killed by the canopy: love, memory and pain (made in 2025)'),
    ('walk1', 'UoE_83anZNQ', 'Beograd', 'The first column leaves Belgrade for Novi Sad'),
    ('walk1', 'AN_ddHNcW3w', 'Novi Sad', 'Belgrade students arrive in Novi Sad'),
    ('kg', '-OpLU-JsfmQ', 'Niš', 'Niš welcomes its students back from Kragujevac'),
    ('nis', 'HEqEGbzOSp0', 'Niš', 'The welcome in Niš from the air'),
    ('bg15', '9RcNArwN-p8', 'Bačka Topola', 'Towns greet the Subotica students on the road'),
    ('bg15', 'r4vzWgJUvoY', 'Srbobran', 'Srbobran welcomes the Subotica column'),
    ('bg15', 'USxj_3SO7Bs', 'Novi Sad', 'Students march toward Belgrade'),
    ('bg15', 'e3gpuQjc6c8', 'Beograd', 'Thousands meet the walkers in Belgrade'),
    ('stras', 'WMGkjoa8VA0', 'Novi Sad', 'Students set off by bicycle for Strasbourg'),
    ('stras', 'phVxjNzRxIs', 'München', 'The cyclists reach Munich; walkers reach Novi Pazar'),
    ('stras', 'u4cRwxJ3clg', 'Strasbourg', 'Cyclists’ reactions in Strasbourg'),
    ('bru', '7BPZwW7R_2o', 'Novi Sad station', 'The relay to Brussels starts from the station'),
    ('bru', 'U6kYJ8dA2_o', 'Zagreb', 'The runners cross Croatia'),
    ('bru', 'sxSYz7-LtoQ', 'Bruxelles', 'The runners arrive in Brussels'),
    ('sever', 'jBWe9jYilT8', 'Bačka Topola', 'The columns from Novi Sad and Zrenjanin arrive in Bačka Topola'),
    ('sever', 'S7aXMxH7JIs', 'Subotica', 'The walkers arrive in Subotica'),
    ('sever', 'h4blyHCriK4', 'Subotica', 'The “North is calling” rally'),
    ('open2', 'IS1UGXzvEi8', 'Subotica', 'The first Soko leaves Subotica for Belgrade'),
    ('year', 'zH2WpRYoqes', 'Novi Pazar', '16 days for 16 victims: leaving Novi Pazar'),
    ('year', 'nw7hpgdHvYQ', 'Kraljevo', 'Kraljevo welcomes the Novi Pazar students'),
    ('year', 'DQV3L1N1LrU', 'Umka', 'The Novi Pazar column in Umka, near Belgrade'),
    ('year', 'A_PUPRcFeeM', 'Beograd', 'Thousands leave Belgrade on foot for Novi Sad'),
    ('year', 'BakjMYP2va4', 'Novi Sad', 'Novi Pazar’s students arrive after 16 days'),
    ('vid', 'NguVbYr7Nrs', 'Kragujevac', 'Students walk from Kragujevac to Kraljevo'),
    ('final', 'EEpUyfeEOt4', 'Novi Sad', 'The northern column leaves Novi Sad'),
    ('final', 'ULWSDCHqyoo', 'Zemun', 'The northern column reaches Zemun'),
    ('final', 'o9gppWMv330', 'Beograd', 'The columns arrive in Belgrade'),
    ('vote', '1RT4EKzvdO8', 'Beograd', 'Celebrations after the Student List’s win'),
    ('vote', '2dGw6Mupbk4', 'Beograd', 'The Student List: “a victory of courage over fear”'),
]


def photo(step, name, place, caption, day, meta):
    m = meta['File:' + name]
    out = 'photos/' + re.sub(r'[^a-z0-9]+', '-', name[:-4].lower()).strip('-') + '.jpg'
    raw = ROOT / 'raw/commons' / re.sub(r'[^\w.-]+', '_', name)
    if not raw.exists():
        req = urllib.request.Request(m['url'].split('?')[0], headers=AGENT)
        raw.write_bytes(urllib.request.urlopen(req, timeout=30).read())
        time.sleep(1)
    subprocess.run(['sips', '-Z', PX, '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', str(raw), '--out', str(ROOT / out)], check=True, capture_output=True)
    size = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', str(ROOT / out)], capture_output=True, text=True).stdout
    w, h = re.findall(r': (\d+)', size)
    return [step, 'photo', out, day or m['date'][:10], place, m.get('lat') or '', m.get('lon') or '', caption,
            re.sub('<[^>]+>', '', re.sub('<span.*', '', m['artist'])).strip(), m['license'], m['page'], w, h]


def main():
    meta = json.loads((ROOT / 'raw/meta/commons_meta.json').read_text())
    tube = json.loads((ROOT / 'raw/meta/ytmeta.json').read_text())
    with open(ROOT / 'data/steps.csv', encoding='utf-8', newline='') as f:
        order = [r['id'] for r in csv.DictReader(f)]
    rows = [photo(*p, meta) for p in PHOTOS]
    rows += [[s, 'yt', v, tube[v]['date'], place, '', '', cap, tube[v]['by'], 'YouTube embed', 'https://www.youtube.com/watch?v=' + v, '', '']
             for s, v, place, cap in VIDEOS]
    rows.sort(key=lambda r: (order.index(r[0]), r[3]))
    with open(ROOT / 'data/media.csv', 'w', encoding='utf-8', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows([FIELDS] + rows)
    print(len(rows), 'media')


if __name__ == '__main__':
    main()
