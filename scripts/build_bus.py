"""The BMTC bus network, every trip of the day, and a few rides in full.

Source: the open BMTC dataset by Vonter (ODbL), 28 December 2026.
Thousands of routes share the same roads, so the roads are stored once and each
route is stored as the turns it takes.
"""
import collections, json, sys
import numpy as np, pandas as pd
from common import RAW, ROOT, pack, to_xz

sys.setrecursionlimit(10000)
S = pd.read_pickle(f'{RAW}/shapes.pkl')
T = pd.read_pickle(f'{RAW}/trips.pkl')
shapes = {k: list(dict.fromkeys(zip(g.a.tolist(), g.o.tolist()))) if False else [p for i, p in enumerate(zip(g.a.tolist(), g.o.tolist())) if i == 0 or p != (g.a.iat[i - 1], g.o.iat[i - 1])] for k, g in S.groupby('shape_id', observed=True)}
daily = T[T.friday == 1].groupby('shape_id').size().to_dict()
weight = collections.Counter()
near = collections.defaultdict(set)
ends = set()
for sid, p in shapes.items():
    n = daily.get(sid, 0)
    ends.add(p[0]); ends.add(p[-1])
    for a, b in zip(p, p[1:]):
        weight[(a, b) if a < b else (b, a)] += n
        near[a].add(b); near[b].add(a)
    for a, b in zip(p, p[2:]):  # a U-turn in the middle of a road
        if a == b:
            ends.add(p[p.index(a) + 1])
junction = {p for p in near if len(near[p]) != 2 or p in ends}
print(len(near), 'points', len(junction), 'junctions')

xz = lambda p: to_xz(p[0] / 1e5, p[1] / 1e5)


def simplify(pts, tol):
    pts = np.array(pts)
    keep = np.zeros(len(pts), bool); keep[[0, -1]] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        v = pts[b] - pts[a]; L = (v ** 2).sum()
        w = pts[a + 1:b] - pts[a]
        t = np.clip(w @ v / L, 0, 1)[:, None] if L else np.zeros((len(w), 1))
        d = ((w - t * v) ** 2).sum(1)
        i = int(d.argmax())
        if d[i] > tol * tol:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return pts[keep]


chain_of, chains, done = {}, [], set()
for j in sorted(junction):
    for nxt in sorted(near[j]):
        if (j, nxt) in done:
            continue
        path = [j, nxt]
        while path[-1] not in junction:
            o = [q for q in near[path[-1]] if q != path[-2]]
            path.append(o[0])
        done.add((j, nxt)); done.add((path[-1], path[-2]))
        i = len(chains)
        for a, b in zip(path, path[1:]):
            chain_of[(a, b)] = (i, 0); chain_of.setdefault((b, a), (i, 1))
        w = max(weight[(a, b) if a < b else (b, a)] for a, b in zip(path, path[1:]))
        chains.append((path[0], path[-1], simplify([xz(p) for p in path], 5.0), w))
jid = {p: i for i, p in enumerate(sorted(junction))}
out = collections.defaultdict(list)  # the ways out of every junction
for i, (a, b, _, _) in enumerate(chains):
    out[jid[a]].append(i * 2)
    out[jid[b]].append(i * 2 + 1)
print(len(chains), 'roads', sum(len(c[2]) for c in chains), 'points')

order = sorted(shapes)
turns, counts, first = [], [], []
for sid in order:
    p = shapes[sid]
    codes, last = [], None
    for a, b in zip(p, p[1:]):
        i, back = chain_of[(a, b)]
        c = chains[i]
        if c[0] == c[1] or a in junction:
            start = a if a in junction else None
            code = i * 2 + back
            if start is not None:
                codes.append(out[jid[start]].index(code) if code in out[jid[start]] else 0)
                if last is None:
                    first.append(jid[start])
                last = code
    turns += codes; counts.append(len(codes))
assert len(first) == len(order), (len(first), len(order))

# trips, in order of route then start time
T['si'] = T.shape_id.map({s: i for i, s in enumerate(order)})
days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
T['mask'] = sum(T[d].astype(int) * 2**i for i, d in enumerate(days))
T = T.sort_values(['si', 's'])
start = (T.s // 60).to_numpy()
same = np.r_[False, T.si.to_numpy()[1:] == T.si.to_numpy()[:-1]]
ds = np.where(same, np.diff(np.r_[0, start]), start)
dur = np.clip(np.round(T.d / 60), 1, 65535).astype(int)
R = pd.read_csv(f'{RAW}/bmtc/routes.txt')[['route_id', 'route_short_name']].set_index('route_id').route_short_name.to_dict()
info = T.groupby('si').agg(r=('route_id', 'first'), h=('trip_headsign', 'first'))
label = [str(R.get(info.r.get(i), '')) for i in range(len(order))]
head = [str(info.h.get(i, '')) for i in range(len(order))]
heads = sorted(set(head)); hi = {h: i for i, h in enumerate(heads)}

pts = np.concatenate([np.round(c[2] * 2).astype(int) for c in chains])
J = np.array([xz(p) for p in sorted(junction)])
pack('bus.bin', {
    'x': np.diff(np.r_[0, pts[:, 0]]).astype('<i4'), 'z': np.diff(np.r_[0, pts[:, 1]]).astype('<i4'),
    'a': np.diff(np.r_[0, [jid[c[0]] for c in chains]]).astype('<i4'), 'b': np.array([jid[c[1]] - jid[c[0]] for c in chains], '<i4'),
    'w': np.array([min(65535, c[3]) for c in chains], '<u2'), 'k': np.array([len(c[2]) for c in chains], '<u2'),
}, {'junctions': len(junction)})
pack('trips.bin', {
    'f': np.array(first, '<u4'), 'n': np.array(counts, '<u2'), 't': np.array(turns, 'u1'),
    'c': np.bincount(T.si, minlength=len(order)).astype('<u2'), 's': ds.astype('<u2'), 'd': dur.to_numpy().astype('<u2'), 'm': T['mask'].to_numpy().astype('u1'), 'h': np.array([hi[h] for h in head], '<u2'),
}, {'label': label, 'heads': heads, 'date': '2026-12-28'})

# How many are out at every quarter of an hour, so that the page can say it without loading the trips.
c = {}
for i, d in enumerate(days):
    day = T[T[d] == 1]
    c[d[:3]] = [int(((day.s <= m * 60) & (day.s + day.d > m * 60)).sum()) for m in range(0, 1440, 15)]
json.dump({'routes': int(pd.read_csv(f'{RAW}/bmtc/routes.txt').route_short_name.nunique()), 'stops': int(pd.read_csv(f'{RAW}/bmtc/stops.txt').stop_name.nunique()), 'trips': int((T.friday == 1).sum()), 'out': c}, open(f'{ROOT}/content/bus.json', 'w'), separators=(',', ':'))
print(open(f'{ROOT}/content/bus.json').read()[:300])
