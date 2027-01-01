"""Ground height, lakes, parks, railway and the road network.

Sources: OpenStreetMap (ODbL) and the Terrain Tiles open dataset.
"""
import collections, json, math
import numpy as np
import mapbox_earcut as earcut
from scipy.ndimage import gaussian_filter
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from shapely.validation import make_valid
from common import RAW, KX, KY, LAT0, LON0, osm, pack, to_xz, undelta

# --- height -----------------------------------------------------------------
t = json.load(open(f'{RAW}/osm/terrain.json'))
d = np.array(t['d'], dtype=np.int64).reshape(t['rows'], t['cols'])
h = d.copy()
h[1:, 0] = np.cumsum(d[:, 0])[1:]
h = np.cumsum(h, axis=1) / t['scale']
# The satellite height includes roofs and treetops. Smooth it where the land is flat, keep it where it is steep.
soft = gaussian_filter(h, 3.2)
gy, gx = np.gradient(gaussian_filter(h, 2.5))
steep = np.clip((np.hypot(gx, gy) - 3.0) / 6.0, 0, 1)
steep = gaussian_filter(steep, 2)
h = soft * (1 - steep) + gaussian_filter(h, 0.7) * steep
q = np.round(h * 2).astype(np.int64)  # half a metre
q = q[::-1]  # north first
p = q.copy()
p[:, 1:] -= q[:, :-1]
p[1:, 0] = q[1:, 0] - q[:-1, 0]
x0, z0 = to_xz(t['la1'], t['lo0'])
x1, z1 = to_xz(t['la0'], t['lo1'])
first = int(p[0, 0])
p[0, 0] = 0
assert abs(p).max() < 32767
pack('terrain.bin', {'d': p.astype('<i2')}, {'rows': t['rows'], 'cols': t['cols'], 'x0': round(x0, 2), 'z0': round(z0, 2), 'x1': round(x1, 2), 'z1': round(z1, 2), 'first': first, 'scale': 2})


def height(x, z):
    u = np.clip((np.asarray(x) - x0) / (x1 - x0) * (t['cols'] - 1), 0, t['cols'] - 1.001)
    v = np.clip((np.asarray(z) - z0) / (z1 - z0) * (t['rows'] - 1), 0, t['rows'] - 1.001)
    a, b = u.astype(int), v.astype(int)
    fu, fv = u - a, v - b
    H = q / 2
    return (H[b, a] * (1 - fu) + H[b, a + 1] * fu) * (1 - fv) + (H[b + 1, a] * (1 - fu) + H[b + 1, a + 1] * fu) * fv


for n, la, lo in [('Vidhana Soudha', 12.9797, 77.5907), ('Nandi Hills', 13.3702, 77.6835), ('Airport', 13.1989, 77.7068), ('Lalbagh', 12.9507, 77.5848)]:
    x, z = to_xz(la, lo)
    print(n, round(float(height(x, z)), 1))

# --- lakes and parks ----------------------------------------------------------
def areas(layer, smallest):
    out = []
    for f in osm(layer):
        rings = [undelta(g) for g in f['g']]
        loose = [r for r in rings if r[0] != r[-1]]
        rings = [r for r in rings if r[0] == r[-1] and len(r) > 3]
        # Big lakes come as pieces of shoreline. Join the ends.
        while loose:
            r = loose.pop(0)
            moved = True
            while moved and r[0] != r[-1]:
                moved = False
                for o in loose:
                    for s in (o, o[::-1]):
                        if s[0] == r[-1]:
                            r = r + s[1:]
                            loose.remove(o)
                            moved = True
                            break
                    if moved:
                        break
            # A shore that still has a gap is left out: closing it would invent a lake.
            if len(r) > 3 and math.dist(r[0], r[-1]) < 60:
                rings.append(r if r[0] == r[-1] else r + [r[0]])
        for r in rings:
            g = Polygon(r)
            if not g.is_valid:
                g = make_valid(g)
            for s in getattr(g, 'geoms', [g]):
                if s.geom_type == 'Polygon' and s.area >= smallest:
                    out.append((f.get('t', f.get('n')), s, f))
    return out


def mesh(polys, cut):
    V, I, n = [], [], 0
    for s in polys:
        s = s.simplify(1.5)
        r = np.array(s.exterior.coords)[:-1]
        if len(r) < 3:
            continue
        # Extra points on long edges, so that big shapes follow the ground.
        pts = []
        for a, b in zip(r, np.roll(r, -1, axis=0)):
            k = max(1, int(np.hypot(*(b - a)) // cut))
            pts += [a + (b - a) * i / k for i in range(k)]
        ends = [len(pts)]
        for hole in s.interiors:
            pts += [np.array(c) for c in np.array(hole.coords)[:-1]]
            ends.append(len(pts))
        r = np.array(pts)
        tri = earcut.triangulate_float64(r, np.array(ends, dtype=np.uint32))
        V.append(r)
        I.append(tri.astype(np.int64) + n)
        n += len(r)
    V = np.concatenate(V)
    I = np.concatenate(I)
    return np.round(V).astype('<i4'), I.astype('<u4')


water = areas('water', 1200)
# Islands are cut out of the lakes.
islands = [Polygon([to_xz(a / 1e5, b / 1e5) for a, b in r]).buffer(0) for r in json.load(open(f'{RAW}/osm/islands.json')) if len(r) > 3]
cut = []
for tag, s, f in water:
    inside = [i for i in islands if i.intersects(s)]
    for i in inside:
        s = s.difference(i)
    cut += [(tag, g, f) for g in getattr(s, 'geoms', [s]) if g.geom_type == 'Polygon' and g.area > 1200]
water = cut
print(len(islands), 'islands')
green = areas('green', 1500)
forest = [g for g in green if g[1].area >= 4e7]
green = [g for g in green if g[1].area < 4e7]
print('forests:', [(g[0].get('name') if isinstance(g[0], dict) else g[0], round(g[1].area / 1e6)) for g in forest])
wv, wi = mesh([s for _, s, _ in water], 400)
gv, gi = mesh([s for _, s, _ in green], 250)
print(len(water), 'lakes', len(wv), 'points;', len(green), 'parks', len(gv), 'points')


def split(a):
    """x then z, each as steps from the last value: packs far smaller."""
    return np.diff(np.r_[0, a[:, 0]]).astype('<i4'), np.diff(np.r_[0, a[:, 1]]).astype('<i4')


wx, wz = split(wv)
gx_, gz_ = split(gv)
# The airport's aprons, and its taxiways as wide paths.
paved = []
for kind, name, width, line, outer in json.load(open(f'{RAW}/osm/airport.json')):
    for ring in ([line] if line else outer):
        pts = [to_xz(a / 1e5, b / 1e5) for a, b in ring]
        if kind == 'apron' and len(pts) > 3:
            paved.append(Polygon(pts).buffer(0))
        elif kind == 'taxiway' and len(pts) > 1:
            paved.append(LineString(pts).buffer(12, cap_style=2))
paved = unary_union(paved).simplify(1.5)
av, ai = mesh([p for p in getattr(paved, 'geoms', [paved]) if p.area > 400], 220)
print('apron', len(av), 'points')
ax, az = split(av)
pack('land.bin', {'ax': ax, 'az': az, 'ai': np.diff(np.r_[0, ai.astype(np.int64)]).astype('<i4'), 'wx': wx, 'wz': wz, 'wi': np.diff(np.r_[0, wi.astype(np.int64)]).astype('<i4'), 'gx': gx_, 'gz': gz_, 'gi': np.diff(np.r_[0, gi.astype(np.int64)]).astype('<i4')})
import pickle
pickle.dump({'water': [(n, s) for n, s, _ in water], 'green': [(n, s) for n, s, _ in green], 'forest': [(n, s) for n, s, _ in forest]}, open(f'{RAW}/areas.pkl', 'wb'))

# --- railway ------------------------------------------------------------------
RX, RZ, RN = [], [], []
for w in osm('rail'):
    tag = w['t']
    if tag.get('railway') != 'rail' or tag.get('service'):
        continue
    for g in w['g']:
        p_ = np.round(np.array(undelta(g)) * 2).astype(int)
        RN.append(len(p_))
        RX.append(p_[:, 0]); RZ.append(p_[:, 1])

# --- roads --------------------------------------------------------------------
R = osm('roads')
names = ['']  + R['names']
use = collections.Counter()
ways = []
for w in R['roads']:
    cls, name, oneway, lanes, bridge, tunnel, layer = w[:7]
    la = np.cumsum(w[7::2]); lo = np.cumsum(w[8::2])
    pts = list(zip(la.tolist(), lo.tolist()))
    for p_ in pts:
        use[p_] += 1
    use[pts[0]] += 1; use[pts[-1]] += 1
    ways.append((cls, name, oneway, lanes, bridge, tunnel, layer, pts))
node, NX, NZ = {}, [], []


def nid(p_):
    if p_ not in node:
        x, z = to_xz(p_[0] / 1e5, p_[1] / 1e5)
        node[p_] = len(node)
        NX.append(int(round(x * 2))); NZ.append(int(round(z * 2)))
    return node[p_]


E = collections.defaultdict(list)
PX, PZ = [], []
for cls, name, oneway, lanes, bridge, tunnel, layer, pts in ways:
    if oneway == 2:
        pts = pts[::-1]
    s = 0
    for i in range(1, len(pts)):
        if use[pts[i]] > 1 or i == len(pts) - 1:
            seg = pts[s:i + 1]
            a, b = nid(seg[0]), nid(seg[-1])
            xz = np.round(np.array([to_xz(p_[0] / 1e5, p_[1] / 1e5) for p_ in seg]) * 2).astype(int)
            E['a'].append(a); E['b'].append(b); E['c'].append(cls); E['n'].append(name)
            E['f'].append((1 if oneway else 0) | (2 if bridge else 0) | (4 if tunnel else 0) | (max(0, min(3, layer)) << 3))
            E['l'].append(min(9, lanes)); E['k'].append(len(seg) - 2)
            dd = np.diff(xz, axis=0)[:-1]
            PX += dd[:, 0].tolist(); PZ += dd[:, 1].tolist()
            s = i
print(len(NX), 'junctions', len(E['a']), 'stretches of road')
assert max(map(abs, PX + PZ)) < 32767 and max(E['k']) < 256
used = sorted({n for n in E['n']})
rename = {n: i for i, n in enumerate(used)}
pack('roads.bin', {
    'nx': np.diff(np.r_[0, NX]).astype('<i4'), 'nz': np.diff(np.r_[0, NZ]).astype('<i4'),
    'a': np.diff(np.r_[0, E['a']]).astype('<i4'), 'b': (np.array(E['b']) - np.array(E['a'])).astype('<i4'),
    'n': np.array([rename[n] for n in E['n']], '<u2'), 'px': np.array(PX, '<i2'), 'pz': np.array(PZ, '<i2'),
    'c': np.array(E['c'], 'u1'), 'f': np.array(E['f'], 'u1'), 'l': np.array(E['l'], 'u1'), 'k': np.array(E['k'], 'u1'),
}, {'names': [names[n] for n in used]})

# --- small streets in the old city, and the railway -----------------------------
SX, SZ, SN = [], [], []
for s in osm('streets'):
    p_ = np.round(np.array(undelta(s)) * 2).astype(int)
    SN.append(len(p_)); SX.append(p_[:, 0]); SZ.append(p_[:, 1])
SX, SZ, RX, RZ = (np.diff(np.r_[0, np.concatenate(v)]).astype('<i4') for v in (SX, SZ, RX, RZ))
pack('lines.bin', {'sx': SX, 'sz': SZ, 'sn': np.array(SN, '<u2'), 'rx': RX, 'rz': RZ, 'rn': np.array(RN, '<u2')})
