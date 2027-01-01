"""Metro lines, stations, timetable and fares.

Source: the open BMRCL dataset by Vonter (ODbL), made from the timetable BMRCL
publishes and from OpenStreetMap. Tunnels and bridges come from OpenStreetMap.
"""
import csv, collections, json, math
import numpy as np
from scipy.spatial import cKDTree
from common import RAW, ROOT, osm, to_xz, undelta

G = f'{RAW}/gtfs/'
rows = lambda n: list(csv.DictReader(open(f'{G}{n}.txt')))
sec = lambda t: sum(int(v) * k for v, k in zip(t.split(':'), (3600, 60, 1)))

stops = {r['stop_id']: r for r in rows('stops')}
levels = {r['level_id']: int(r['level_index']) for r in rows('levels')}
kannada = {r['record_id']: r['translation'] for r in rows('translations') if r['table_name'] == 'stops' and r['language'] == 'kn'}
trips = {t['trip_id']: t for t in rows('trips')}
routes = {r['route_id']: r for r in rows('routes')}
parent = lambda s: stops[s]['parent_station'] or s

times = collections.defaultdict(list)
for r in rows('stop_times'):
    times[r['trip_id']].append(r)

patterns, index = [], {}
service = collections.defaultdict(lambda: collections.defaultdict(list))
for tid, st in times.items():
    st.sort(key=lambda r: int(r['stop_sequence']))
    t0 = sec(st[0]['departure_time'])
    key = (trips[tid]['route_id'], tuple((parent(r['stop_id']), sec(r['arrival_time']) - t0, sec(r['departure_time']) - t0) for r in st))
    if key not in index:
        index[key] = len(patterns)
        patterns.append(key)
    service[trips[tid]['service_id']][index[key]].append(t0)

level = collections.defaultdict(list)
exits = collections.defaultdict(list)
for s in stops.values():
    if s['platform_code'] and s['level_id']:
        level[s['parent_station']].append(levels[s['level_id']])
    if s['location_type'] == '2':
        exits[s['parent_station']].append([s['stop_name'], round(float(s['stop_lat']), 5), round(float(s['stop_lon']), 5)])

# The dataset puts KR Market above the road. It is under the ground, as OpenStreetMap has it.
level['KRMT'] = [-2]

LINES = {'PURPLE': '#8f3a9c', 'GREEN': '#00944a', 'YELLOW': '#f2c500', 'PINK': '#ec4b93'}
full = {}
for r in LINES:
    full[r] = max((p for p in patterns if p[0] == r), key=lambda p: len(p[1]))
# Name every line from its west or north end, so that direction 0 is the same for all.
order = {r: [s[0] for s in p[1]] for r, p in full.items()}
if order['PURPLE'][0] != 'CLGA' and stops[order['PURPLE'][0]]['stop_name'].startswith('White'):
    order['PURPLE'].reverse()
if stops[order['GREEN'][0]]['stop_name'] == 'Silk Institute':
    order['GREEN'].reverse()

# Where the track is in a tunnel, on a bridge or on the ground.
pts, kind = [], []
for w in osm('rail'):
    if w['t'].get('railway') != 'subway' or w['t'].get('service'):
        continue
    k = -1 if w['t'].get('tunnel') else 1 if (w['t'].get('bridge') or int(float(w['t'].get('layer', 0) or 0)) > 0) else 0
    for g in w['g']:
        p = undelta(g)
        for a, b in zip(p, p[1:]):
            n = max(1, int(math.dist(a, b) // 12))
            for i in range(n):
                pts.append((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
                kind.append(k)
tree = cKDTree(np.array(pts))
kind = np.array(kind)

shapes = collections.defaultdict(list)
for r in rows('shapes'):
    shapes[r['shape_id']].append((int(r['shape_pt_sequence']), *to_xz(float(r['shape_pt_lat']), float(r['shape_pt_lon']))))

STEP = 15.0
HEIGHT = {3: 21.0, 2: 13.5, 1: 6.0, -2: -17.0}


def resample(p, step):
    p = np.array(p)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    keep = np.r_[True, np.diff(d) > 1e-6]
    p, d = p[keep], d[keep]
    n = int(round(d[-1] / step))
    at = np.linspace(0, d[-1], n + 1)
    return np.c_[np.interp(at, d, p[:, 0]), np.interp(at, d, p[:, 1])], d[-1]


def smooth(v, sigma):
    k = np.exp(-0.5 * (np.arange(-3 * sigma, 3 * sigma + 1) / sigma) ** 2)
    k /= k.sum()
    pad = len(k) // 2
    return np.convolve(np.pad(v, pad, mode='edge'), k, mode='valid')


lines = []
for r in LINES:
    sid = next(trips[t]['shape_id'] for t, st in times.items() if trips[t]['route_id'] == r and [parent(x['stop_id']) for x in st] in (order[r], order[r][::-1]) and len(st) == len(order[r]) and parent(st[0]['stop_id']) == order[r][0])
    raw = [(x, z) for _, x, z in sorted(shapes[sid])]
    p, length = resample(raw, STEP)
    ends = p[[0, -1]].copy()
    p = np.c_[smooth(p[:, 0], 2), smooth(p[:, 1], 2)]
    p[0], p[-1] = ends
    p, length = resample(p, STEP)
    step = length / (len(p) - 1)
    at, last = [], 0
    for s in order[r]:
        x, z = to_xz(float(stops[s]['stop_lat']), float(stops[s]['stop_lon']))
        d = np.hypot(p[last:, 0] - x, p[last:, 1] - z)
        i = last + int(d.argmin())
        at.append(i)
        last = i
    dist, near = tree.query(p)
    k = np.where(dist < 40, kind[near], 1)
    h = np.where(k < 0, -17.0, np.where(k > 0, 13.5, 1.0))
    for s, i in zip(order[r], at):
        target = HEIGHT[max(set(level[s]), key=level[s].count)] if level[s] else 13.5
        if stops[s]['stop_name'] == 'Baiyappanahalli':
            target = 1.0
        h[max(0, i - 14):i + 15] = target
    h = smooth(h, 9)
    lines.append({
        'id': r.lower(), 'name': f'{r.capitalize()} Line', 'color': LINES[r], 'km': round(length / 1000, 2), 'step': step,
        'stations': order[r], 'at': at,
        'x': [int(round(v * 10)) for v in np.diff(np.r_[0, p[:, 0]])], 'z': [int(round(v * 10)) for v in np.diff(np.r_[0, p[:, 1]])],
        'h': [int(round(v)) for v in h],
    })
    # rounding every step would drift, so keep the running total exact
    for key, col in (('x', 0), ('z', 1)):
        q = np.round(p[:, col] * 10).astype(int)
        lines[-1][key] = [int(v) for v in np.diff(np.r_[0, q])]
    print(r, f'{length/1000:.2f} km', len(p), 'points', 'underground', int((h < -8).sum() * step), 'm')

used = []
for l in lines:
    for s in l['stations']:
        if s not in used:
            used.append(s)
clean = lambda n: {'Nadaprabhu Kempegowda Station, Majestic': 'Majestic', 'Dr. B. R. Ambedkar Station, Vidhana Soudha': 'Vidhana Soudha', 'Sir M. Visvesvaraya Stn., Central College': 'Central College', 'Krantivira Sangolli Rayanna Railway Station': 'City Railway Station', 'Mahatma Gandhi Road': 'MG Road', 'Krishna Rajendra Market': 'KR Market', 'Rashtreeya Vidyalaya Road': 'RV Road', 'Sri Balagangadharanatha Swamiji Station, Hosahalli': 'Hosahalli', 'Infosys Foundation Konappana Agrahara': 'Konappana Agrahara', 'S.G. Palya (Suddagunte Palya)': 'SG Palya', 'N.S. Palya - J.P. Nagar 4th Phase': 'JP Nagar 4th Phase', 'Jaya Prakash Nagar': 'JP Nagar', 'Delta Electronics Bommasandra': 'Bommasandra', 'Biocon Hebbagodi': 'Hebbagodi', 'Pantharapalya - Nayandahalli': 'Nayandahalli', 'Bilekahalli-I.I.M.B': 'Bilekahalli', 'Mantri Square Sampige Road': 'Sampige Road', 'Whitefield (Kadugodi)': 'Whitefield'}.get(n, n)
stations = []
for s in used:
    lv = max(set(level[s]), key=level[s].count) if level[s] else 2
    name = stops[s]['stop_name']
    stations.append({'id': s, 'name': clean(name), 'full': name, 'kn': kannada.get(s, ''), 'lat': round(float(stops[s]['stop_lat']), 6), 'lon': round(float(stops[s]['stop_lon']), 6),
                     'lines': [l['id'] for l in lines if s in l['stations']],
                     'level': 'underground' if lv < 0 else 'ground' if name == 'Baiyappanahalli' else 'elevated', 'exits': sorted(exits[s])})

num = {s: i for i, s in enumerate(used)}
price = {r['fare_id']: int(float(r['price'])) for r in rows('fare_attributes')}
fare = {}
for r in rows('fare_rules'):
    fare[(r['origin_id'], r['destination_id'])] = price[r['fare_id']]
table = ''
for i, a in enumerate(used):
    for b in used[i + 1:]:
        f = fare.get((a, b)) or fare.get((b, a)) or 0
        table += str(f // 10)
print('fares missing', table.count('0'), 'of', len(table), 'max', max(table))

out = {
    'timetableDate': '2026-12-05',
    'lines': [{k: v for k, v in l.items()} for l in lines], 'stations': stations,
    'patterns': [{'line': p[0].lower(), 'stops': [num[s[0]] for s in p[1]], 'arr': [s[1] for s in p[1]], 'dep': [s[2] for s in p[1]]} for p in patterns],
    'services': {k: {str(i): (lambda v: [v[0]] + [b - a for a, b in zip(v, v[1:])])(sorted(t)) for i, t in v.items()} for k, v in service.items()},
    'dates': {r['date']: r['service_id'] for r in rows('calendar_dates') if r['exception_type'] == '1'},
    'fares': table,
}
geo = {l['id']: {k: l.pop(k) for k in ('step', 'at', 'x', 'z', 'h')} for l in out['lines']}
json.dump(out, open(f'{ROOT}/content/metro.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(geo, open(f'{ROOT}/public/data/tracks.json', 'w'), separators=(',', ':'))
import os
print(len(stations), 'stations', os.path.getsize(f'{ROOT}/content/metro.json'), os.path.getsize(f'{ROOT}/public/data/tracks.json'))
