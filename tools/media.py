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
    ('open1', 'SV 410 006 - SOKO - Novi Beograd - 02.jpg', 'Beograd', 'A Soko train at Novi Beograd', ''),
    ('year', 'Novi Sad 2025-11-01 - 1.jpg', 'Novi Sad station', 'The commemoration at the station, one year on', ''),
    ('year', 'Novi Sad 2025-11-01 - 4.jpg', 'Novi Sad station', 'A banner at the first anniversary', ''),
    ('line', 'Novi Sad, nádraží, trať směrem na Subotici.jpg', 'Novi Sad station', 'The old line from Novi Sad toward Subotica, 2011', ''),
    ('line', '3 flirta NS.jpg', 'Novi Sad station', 'Trains at Novi Sad station before the works, 2015', ''),
    ('line', 'Interior of Novi Sad railway station.jpg', 'Novi Sad station', 'The hall of Novi Sad station, 2016', ''),
    ('station', 'Novi Sad railway station 2021.jpg', 'Novi Sad station', 'The station in July 2021, before its rebuilding', ''),
    ('station', 'Novi Sad railway station, interior 2021.jpg', 'Novi Sad station', 'The empty hall, July 2021', ''),
    ('reopen', 'Novi Sad railway station (2024).jpg', 'Novi Sad station', 'Inside the rebuilt station, three months before the canopy fell', ''),
    ('blockades', 'Krvave su vam ruke.jpg', 'Beograd', '“Your hands are bloody”: the red hand became the sign of the protests', ''),
    ('blockades', 'Protest Trg Slavija 22. dec VOA.jpg', 'Beograd', 'Slavija square, 22 December 2024', ''),
    ('blockades', 'Belgrade protests December 22 2024 - 8.jpg', 'Beograd', '“Blood is not washed off hands with promises”', ''),
    ('blockades', 'New Year protest in Belgrade 2025.jpg', 'Beograd', 'New Year’s Eve protest in Belgrade', ''),
    ('blockades', 'Belgrade protests 2025-01-24 - 6.jpg', 'Beograd', 'The day of the general strike, 24 January 2025', ''),
    ('blockades', 'Protests in Serbia regarding the fall of a concrete canopy (54296458373).jpg', 'Čačak', 'Čačak: “Change the country, or we change countries”', ''),
    ('blockades', 'Studentski protest Autokomanda 2025-01-28 - 08.jpg', 'Beograd', 'Autokomanda blockade: “Even 100% of popular support does not give the right to break the constitution”', ''),
    ('walk1', 'Studenti biciklisti Stara Pazova.webm', 'Stara Pazova', 'Students cycling from Belgrade to Novi Sad pass through Stara Pazova (still from a video)', ''),
    ('walk1', 'Protest on the bridges in Cacak (54321132237).jpg', 'Čačak', 'The same day, people in Čačak blocked its two main bridges', ''),
    ('walk1', 'Studentski protest Novi Sad 2025-02-01 - 6.jpg', 'Novi Sad', 'The bridge blockade in Novi Sad', ''),
    ('walk1', 'Studentski protest Novi Sad 2025-02-01 - 13.jpg', 'Novi Sad', '“Students will free the world”: a banner on the Freedom Bridge', ''),
    ('kg', 'Protest walk in Čačak (54322024976).jpg', 'Čačak', 'A protest walk in Čačak between the student marches', ''),
    ('kg', 'Kikinda protest 2025-02-03 - 02.jpg', 'Kikinda', 'A sign in Kikinda mentions a grandmother who came out to protest', ''),
    ('kg', 'Javni cas Pancevo 2025-02-04 - 3.jpg', 'Pančevo', 'A public lecture in Pančevo', ''),
    ('nis', 'Docek studenata Nis 2025-02-28 - 12.jpg', 'Niš', 'The university building in Niš on the night of the welcome', ''),
    ('nis', 'Docek studenata Nis 2025-02-28 - 4.jpg', 'Niš', 'A rose for the walkers', ''),
    ('nis', 'Gde se maješ Niš 2025-03-01 - 20.jpg', 'Niš', 'The rally in Niš, 1 March 2025', ''),
    ('nis', 'Studentski protest Nis 2025-03-01 - 30.jpg', 'Niš', 'The crowd in the center of Niš', ''),
    ('bg15', 'Docek studenata setaca iz Vrsca (Banatsko Novo Selo) - 3.jpg', 'Banatsko Novo Selo', 'Tractors greet the walkers from Vršac', ''),
    ('bg15', 'Belgrade 2025-03-14 The eve of the 15.03. protest - 09.jpg', 'Beograd', 'Damaged tractors around the pro-government camp, in the night before the rally', ''),
    ('bru', 'P066557-361518 Visit of Marta Kos, European Commissioner, to Serbia.jpg', 'Novi Sad station', 'EU commissioner Marta Kos lays 16 white roses at the station', '2025-04-30'),
    ('bru', '11. 2025 May 10 Pancevo (1) Protests Laslovarga.jpg', 'Pančevo', 'A street protest in Pančevo while the runners crossed Europe', ''),
    ('open2', 'Budapest-Belgrade-Taksony-ready.jpg', 'Taksony', 'The Hungarian section: Taksony station, finished but not yet open', ''),
    ('open2', 'Budapest-Belgrade-2-tracks-DunaharasztiA.jpg', 'Dunaharaszti', 'The new double track at Dunaharaszti, near Budapest', ''),
    ('open2', 'Budapest-Belgrade--Kiskunhalas-Baja-track.jpg', 'Kiskunhalas', 'New track at Kiskunhalas, southern Hungary', ''),
    ('year', 'Novi Sad 2025-11-01 - 2.jpg', 'Novi Sad station', 'Wreaths for the 16 victims', ''),
    ('year', 'Novi Sad 2025-11-01 - 3.jpg', 'Novi Sad station', 'Walkers carry a black banner to the commemoration', ''),
    ('final', 'Studentska lista, skup ispred rektorata.jpg', 'Beograd', 'Student List supporters outside the University of Belgrade, a month earlier', ''),
    ('final', 'Student List, Stara Pazova, 20 October 2026 01.jpg', 'Stara Pazova', 'Stara Pazova welcomes the walkers from Novi Sad at their overnight stop', ''),
    ('final', 'Student List, Stara Pazova, 20 October 2026 03.jpg', 'Stara Pazova', 'Flares for the walkers in Stara Pazova', ''),
    ('final', '2026-10-22 Studenti pobedjuju Vukov spomenik.jpg', 'Beograd', '“Students win”: a banner at the Vuk Karadžić monument', ''),
    ('final', '2026-10-22 Student List pre-election gathering banner.jpg', 'Beograd', 'A banner at the last rally of the campaign', ''),
    ('now', 'Novi Sad railway station (April 2026).jpg', 'Novi Sad station', 'Novi Sad station, without its canopy, April 2026', '2026-04-22'),
]
# Coordinates for files that carry none and whose place is not in data/places.csv.
AT = {'Kikinda': (45.8297, 20.4653), 'Taksony': (47.3306, 19.0700), 'Dunaharaszti': (47.3550, 19.0850), 'Kiskunhalas': (46.4340, 19.4850)}
# Files whose author field holds a request in place of a name.
BY = {'Novi Sad, nádraží, trať směrem na Subotici.jpg': 'Aktron', 'Novi Sad railway station (2024).jpg': 'Sadko, Wikipedia'}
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
    out = 'photos/' + re.sub(r'[^a-z0-9]+', '-', name.rsplit('.', 1)[0].lower()).strip('-') + '.jpg'
    raw = ROOT / 'raw/commons' / re.sub(r'[^\w.-]+', '_', name.replace('.webm', '.jpg'))   # a video is used as a still
    if not raw.exists():
        req = urllib.request.Request(m['url'].split('?')[0], headers=AGENT)
        raw.write_bytes(urllib.request.urlopen(req, timeout=30).read())
        time.sleep(1)
    subprocess.run(['sips', '-Z', PX, '-s', 'format', 'jpeg', '-s', 'formatOptions', '72', str(raw), '--out', str(ROOT / out)], check=True, capture_output=True)
    size = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', str(ROOT / out)], capture_output=True, text=True).stdout
    w, h = re.findall(r': (\d+)', size)
    return [step, 'photo', out, day or m['date'][:10], place, m.get('lat') or AT.get(place, ('', ''))[0], m.get('lon') or AT.get(place, ('', ''))[1], caption,
            BY.get(name) or re.sub('<[^>]+>', '', re.sub('<span.*', '', m['artist'])).strip(), m['license'], m['page'], w, h]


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
