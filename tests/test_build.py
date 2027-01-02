"""The build refuses bad rows and keeps people in the right place at the right time.

    python3 tests/test_build.py
"""
import json, sys, unittest
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build


def row(via, start='2025-01-01', end='2025-01-02', mode='walk'):
    return {'id': 'x', 'mode': mode, 'start': start, 'end': end, 'via': via}


class Anchors(unittest.TestCase):
    def test_night_stop_is_reached_by_the_end_of_its_day(self):
        _, guessed, got = build.anchors(row('A;B@2025-01-01;C@2025-01-02'), [30, 20])
        self.assertEqual(got, [[0, 0], [9, 30], [18, 50]])
        self.assertFalse(guessed)

    def test_last_stop_of_a_day_wins(self):
        self.assertEqual(build.anchors(row('A;B@2025-01-01;C@2025-01-01;D'), [10, 10, 10])[2], [[0, 0], [9, 20], [18, 30]])

    def test_missing_start_is_estimated(self):
        start, guessed, _ = build.anchors(row('A;B', start=''), [60])
        self.assertEqual((start, guessed), (date(2024, 12, 31), True))     # 60 km at 25 km a day: three days

    def test_stops_out_of_order_are_refused(self):
        with self.assertRaises(ValueError):
            build.anchors(row('A;B@2025-01-03;C@2025-01-02', end='2025-01-04'), [10, 10])


class Parts(unittest.TestCase):
    def test_sources_need_https(self):
        with self.assertRaises(ValueError):
            build.links('Paper|http://example.org')

    def test_every_source_of_a_row_is_kept(self):
        self.assertEqual(len(build.links('A|https://a.org;B|https://b.org')), 2)

    def test_shots_are_in_order_and_named(self):
        self.assertEqual(build.shots('0:a+b;0.5:a;0.8:goal', ['a', 'b']), [[0, ['a', 'b']], [0.5, ['a']], [0.8, ['goal']]])
        for bad in ('0:c', '0:a;0.5:b;0.4:a', '0.2:a'):
            with self.assertRaises(ValueError):
                build.shots(bad, ['a', 'b'])

    def test_simplify_keeps_the_ends(self):
        line = [[20, 45], [20.00001, 45.1], [20, 45.2]]
        self.assertEqual(build.simplify(line), [line[0], line[2]])


class Data(unittest.TestCase):
    def setUp(self):
        text = (ROOT / 'data.js').read_text()
        self.d = json.loads(text[text.index('{'):text.rindex(';')])

    def test_no_one_walks_faster_than_people_can(self):
        most = {'walk': 7, 'bike': 20, 'run': 14}                        # km an hour over a 9-hour day
        for j in self.d['journeys']:
            for a, b in zip(j['anchors'], j['anchors'][1:]):
                self.assertLessEqual((b[1] - a[1]) / (b[0] - a[0]), most[j['mode']], (j['id'], a, b))

    def test_camera_visits_every_journey(self):
        for s in self.d['steps']:
            seen = {x for _, ids in s['shots'] for x in ids}
            if s['journeys'] and 'all' not in seen:
                self.assertEqual(set(s['journeys']) - seen, set(), s['id'])

    def test_converging_routes_are_shown_whole_as_they_arrive(self):
        ARRIVAL = .84                                               # 1 - HOLD in trip.js, as a share of the stop
        for s in self.d['steps']:
            if len(s['journeys']) < 4:
                continue
            at, after = [(x[0], s['shots'][n + 1:]) for n, x in enumerate(s['shots']) if x[1] == ['all']][-1]
            arrival = s['parts'][-1]['to'] if s['parts'] else ARRIVAL
            self.assertTrue(.5 < at <= arrival - .05, s['id'])
            self.assertTrue(not after or after[0][0] >= arrival + .03, s['id'])

    def test_parts_hold_every_journey_once_within_its_dates(self):
        known = {'a': {'start': '2025-05-05', 'end': '2025-05-08'}, 'b': {'start': '2025-05-01', 'end': '2025-05-12'}}
        good = '0.1-0.5:2025-05-01..2025-05-12:b;0.7-0.9:2025-05-05..2025-05-08:a'
        self.assertEqual([p['ids'] for p in build.parts(good, ['a', 'b'], known)], [['b'], ['a']])
        for bad in ('0.1-0.5:2025-05-01..2025-05-12:b', good.replace('0.7-', '0.4-'), good.replace('..2025-05-08', '..2025-05-07')):
            with self.assertRaises(ValueError):
                build.parts(bad, ['a', 'b'], known)

    def test_what_happened_at_home_is_shown_when_it_is_told(self):
        for s in self.d['steps']:
            for p in s['parts']:
                shown = [x for x in s['shots'] if x[0] <= p['from'] + .001][-1][1]
                if shown != ['all']:
                    self.assertEqual({x for x in shown if x[0] != '@'}, set(p['ids']), s['id'])

    def test_election_adds_up(self):
        lists = self.d['election']['lists']
        self.assertEqual(sum(x['seats'] for x in lists), 250)
        self.assertEqual(sum(x['votes'] for x in lists), 4441636 - 56571)   # RIK: ballots cast, less invalid ones
        self.assertEqual(round(lists[0]['votes'] / 4385065 * 100, 2), 53.69)

    def test_dots_stand_for_the_votes(self):
        v = json.loads((ROOT / 'data' / 'votes.json').read_text())
        total = {x['id']: x['votes'] for x in self.d['election']['lists']}
        self.assertEqual(sum(p['v'] for p in v['places']) + v['away'], sum(total.values()))
        self.assertAlmostEqual(sum(p['v'] for p in v['places']) / v['per'], len(v['dots']), delta=1.5)   # three lists, each rounded on its own
        for side, key in ((0, 's'), (2, 'u')):
            drawn = [0] * len(v['places'])
            for d in v['dots']:
                drawn[d[2]] += d[3] == side
            self.assertEqual(sum(drawn), round(sum(p[key] for p in v['places']) / v['per']))

    def test_map_is_zoomed_out_before_the_photo_from_cacak(self):
        step = next(s for s in self.d['steps'] if s['id'] == 'blockades')
        mine = [m for m in self.d['media'] if m['step'] == 'blockades']
        k = next(n for n, m in enumerate(mine) if 'Čačak' in m['cap'])
        LEAD, HOLD = .06, .16                                       # as in trip.js
        self.assertEqual(step['shots'][-1][1], ['country'])
        self.assertLess(step['shots'][-1][0], k / len(mine) * (1 - LEAD - HOLD) + LEAD)
        self.assertLessEqual({p['place'] for p in self.d['protests']}, set(self.d['places']))

    def test_capitals_are_those_the_narration_counts(self):
        caps, say = self.d['capitals'], json.loads((ROOT / 'data' / 'finale.json').read_text())['say']
        self.assertEqual(len({c['country']['en'] for c in caps}), len(caps))
        self.assertTrue(all(8 <= c['score'] <= 10 for c in caps))
        self.assertIn('Serbia', [c['country']['en'] for c in caps])
        self.assertIn(f'capitals of {len(caps)} countries', say['en'])
        self.assertIn(f'gradove {len(caps)} zemlje', say['sr'])

    def test_line_reaches_novi_sad_when_the_first_stop_ends(self):
        built = {r['id']: r['end'] for r in self.d['rail']}
        self.assertEqual(built['bg-ns'], next(s for s in self.d['steps'] if s['id'] == 'line')['end'])

    def test_every_stop_has_both_voices(self):
        for s in self.d['steps']:
            for lang in ('en', 'sr'):
                self.assertGreater(s['voice'][lang], 0, s['id'])
                self.assertTrue((ROOT / 'audio' / lang / f'{s["id"]}.mp3').exists(), s['id'])

    def test_trains_keep_to_the_line_and_to_possible_speeds(self):
        most = 200                                                       # km an hour: the line's limit
        for x in self.d['trains']['list']:
            for a, b in zip(x['at'], x['at'][1:]):
                self.assertLessEqual(abs(b[1] - a[1]) / (b[0] - a[0]) * 60, most, (x['n'], a, b))

    def test_stations_lie_in_order_on_the_line(self):
        rail = json.loads((ROOT / 'data' / 'railway.json').read_text())['sections']
        t = build.trains(rail)
        at = {n: build.along(t['line'], p) for n, p in build.STATIONS.items()}
        self.assertEqual(sorted(at, key=at.get), ['Beograd Centar', 'Petrovaradin', 'TPS Novi Sad', 'Subotica'])
        for n, p in build.STATIONS.items():
            self.assertLess(min(build.km(p, q) for q in t['line']), 1, n)

    def test_late_train_runs_past_midnight(self):
        self.assertEqual(build.clock('24:03') - build.clock('23:02'), 61)

    def test_closing_stop_counts_every_journey(self):
        js, text = self.d['journeys'], self.d['steps'][-1]['text']
        n = {m: sum(j['mode'] == m for j in js) for m in build.MODES}
        self.assertEqual((n['walk'], n['bike'], n['run'], round(sum(j['km'] for j in js), -2)), (31, 6, 1, 9800))
        self.assertIn('31 walks, 6 rides and one run, about 9,800 km', text)

    def test_opening_comes_first_and_counts_every_journey(self):
        first = self.d['steps'][0]
        self.assertEqual(first['id'], build.INTRO)
        self.assertIn(f'{len(self.d["journeys"])} walks, rides and runs, about 9,800 km', first['text'])
        self.assertEqual([x[1][0] for x in first['shots']], ['country', '@Bruxelles', 'world'])

    def test_every_photo_is_credited(self):
        for m in self.d['media']:
            self.assertTrue(m['by'] and m['lic'] and m['url'].startswith('https://'), m['src'])


class Notice(unittest.TestCase):
    """Every reader is told the app is AI-generated: on the map, first in the opening, and in the README."""
    def test_notice(self):
        self.assertIn('<script src="ai-note.js', (ROOT / 'index.html').read_text(encoding='utf-8'))
        self.assertIn('AI-generated', (ROOT / 'README.md').read_text(encoding='utf-8'))
        for path, words in (('steps.csv', 'This app is AI-generated'), ('sr/steps.csv', 'veštačka inteligencija')):
            self.assertIn(words, (ROOT / 'data' / path).read_text(encoding='utf-8').splitlines()[1])


if __name__ == '__main__':
    unittest.main()
