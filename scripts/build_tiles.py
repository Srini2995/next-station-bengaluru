"""Cuts the city into 2 km squares of buildings and trees, and paints the map seen from far above.

Buildings, parks, roads and single trees are real (OpenStreetMap, ODbL). Where a
building has no height on the map, it is estimated from its size. Street trees are
placed by rule along real streets, because nobody has mapped them all.
"""
import glob, gzip, json, math, os, pickle
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import Polygon
from common import KX, KY, LAT0, LON0, RAW, ROOT, osm, pack, to_xz, undelta

rng = np.random.default_rng(1537)
SIZE = 2048

raw = gzip.decompress(open(f'{RAW}/raw/buildings.bin.gz', 'rb').read())
n = int.from_bytes(raw[:4], 'little')
B, at = {}, 4
for k, t in (('y', '<i4'), ('x', '<i4'), ('w', '<u2'), ('d', '<u2'), ('a', 'u1'), ('f', 'u1'), ('h', 'u1'), ('l', 'u1')):
    a = np.frombuffer(raw, t, n, at)
    B[k] = a.astype(float)
    at += a.nbytes
x = (B['x'] / 1e6 - LON0) * KX
z = (LAT0 - B['y'] / 1e6) * KY
w, d, fill = B['w'] / 10, B['d'] / 10, B['f'] / 255
ang = B['a'] / 255 * math.pi / 2  # anticlockwise from east
area = w * d * fill
# An L-shaped house is not its whole rectangle. Pull the box in so that it covers the right area.
k = np.sqrt(np.clip(fill, 0.45, 1))
w, d = w * k, d * k
core = np.hypot(x, z - 800) / 1000
r = rng.random(n)
floors = np.select([area < 45, area < 130, area < 320, area < 900, area < 2500], [1 + (r > .7), 2 + (r > .45) + (r > .9), 3 + (r > .4) + (r > .85), 3 + np.floor(r * 3), 4 + np.floor(r * 4)], 3 + np.floor(r * 4))
shed = (area > 900) & (fill > .9) & (core > 9) & (r < .6)
guess = np.where(shed, 7 + r * 4, floors * 3.2 + .6)
known = np.where(B['h'] > 2, B['h'], np.where(B['l'] > 0, B['l'] * 3.3 + .6, 0))
height = np.clip(np.where(known > 0, known, guess), 2.6, 254)
print(f'{n:,} buildings, {(known > 0).sum():,} with a known height; built area {area.sum() / 1e6:.1f} km2')

# Drawn by hand in the site, so the plain box has to go: x, z, radius.
HAND = json.load(open(f'{ROOT}/content/landmarks.json'))
keep = np.ones(n, bool)
def corners(cx, cz, a, b, turn):
    c, s = math.cos(turn), math.sin(turn)
    return Polygon([(cx + u * c + v * s, cz - u * s + v * c) for u, v in ((-a / 2, -b / 2), (a / 2, -b / 2), (a / 2, b / 2), (-a / 2, b / 2))])


for m in HAND:
    for cx, cz, rad in m.get('clear', []):
        keep &= np.hypot(x - cx, z - cz) > rad
    (mx, mz), me = m['at'], corners(*m['at'], *m['size'], math.radians(m['turn']))
    for i in np.where(keep & (np.hypot(x - mx, z - mz) < max(m['size']) / 2 + np.hypot(w, d) / 2))[0]:
        if corners(x[i], z[i], w[i], d[i], ang[i]).intersection(me).area > 40:
            keep[i] = False
print('taken out for landmarks:', int((~keep).sum()))
# Stations below the ground are on the map as buildings. Stations above it are drawn by the site itself.
stops = np.array([to_xz(s['lat'], s['lon']) for s in json.load(open(f'{ROOT}/content/metro.json'))['stations']]) if 'lat' in json.load(open(f'{ROOT}/content/metro.json'))['stations'][0] else np.array([s['at'] for s in json.load(open(f'{ROOT}/content/metro.json'))['stations']])
gone = 0
for la0, lo0, la1, lo1, kind, below in json.load(open(f'{RAW}/osm/notbuilt.json')):
    (ax, az), (bx_, bz_) = to_xz(la1, lo0), to_xz(la0, lo1)
    cx, cz = (ax + bx_) / 2, (az + bz_) / 2
    if not below and not (kind == 1 and np.hypot(stops[:, 0] - cx, stops[:, 1] - cz).min() < 110):
        continue
    hit = keep & (np.hypot(x - cx, z - cz) < 9 + .06 * math.hypot(bx_ - ax, bz_ - az)) & (np.hypot(B['w'], B['d']) / 10 > .55 * math.hypot(bx_ - ax, bz_ - az))
    gone += int(hit.sum()); keep &= ~hit
print('stations taken out:', gone)

lands = pickle.load(open(f'{RAW}/areas.pkl', 'rb'))

# --- the far map: how built-up and how green every 64 m square is --------------
t = json.load(open(f'{RAW}/osm/terrain.json'))
fx0, fz0 = to_xz(t['la1'], t['lo0'])
fx1, fz1 = to_xz(t['la0'], t['lo1'])
CELL = 64
FW, FH = int((fx1 - fx0) / CELL), int((fz1 - fz0) / CELL)
built = np.zeros((FH, FW))
np.add.at(built, (np.clip(((z - fz0) / CELL).astype(int), 0, FH - 1), np.clip(((x - fx0) / CELL).astype(int), 0, FW - 1)), area)
built = np.clip(built / CELL ** 2 * 1.6, 0, 1)
im = Image.new('L', (FW * 4, FH * 4))
dr = ImageDraw.Draw(im)
for _, p in lands['forest'] + lands['green']:
    dr.polygon([((a - fx0) / CELL * 4, (b - fz0) / CELL * 4) for a, b in p.exterior.coords], fill=255)
for _, p in lands['water']:
    dr.polygon([((a - fx0) / CELL * 4, (b - fz0) / CELL * 4) for a, b in p.exterior.coords], fill=0)
green = np.asarray(im.resize((FW, FH), Image.BOX))
pack('far.bin', {'b': np.round(built * 31).astype('u1'), 'g': np.round(green / 255 * 15).astype('u1')}, {'w': FW, 'h': FH, 'x0': fx0, 'z0': fz0, 'x1': fx0 + FW * CELL, 'z1': fz0 + FH * CELL})

# --- trees --------------------------------------------------------------------
TX, TZ, TS, TK = [], [], [], []
GREEN, RAIN, PINK, JACARANDA, GULMOHAR, COPPER, PALM, GOLD = range(8)
STREET = ([GREEN, RAIN, PINK, JACARANDA, GULMOHAR, COPPER, GOLD], [.42, .2, .11, .06, .09, .08, .04])
PARK = ([GREEN, RAIN, PINK, JACARANDA, GULMOHAR, COPPER, PALM, GOLD], [.56, .16, .08, .05, .05, .04, .04, .02])
WILD = ([GREEN, RAIN], [.9, .1])


def plant(px, pz, mix, size=(.7, 1.25)):
    m = len(px)
    if m:
        TX.append(np.asarray(px)); TZ.append(np.asarray(pz))
        TS.append(rng.uniform(*size, m)); TK.append(rng.choice(mix[0], m, p=mix[1]))


for e in osm('trees'):
    if len(e) == 2:
        a, b = to_xz(e[0] / 1e5, e[1] / 1e5)
        plant([a], [b], STREET)
    else:
        p = np.array(undelta(e)); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        q = np.arange(0, s[-1], 9)
        plant(np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1]), STREET)
for tag, p in lands['green']:
    a = p.area
    name = (tag or {}).get('name', '')
    wood = (tag or {}).get('natural') == 'wood' or (tag or {}).get('landuse') == 'forest' or (tag or {}).get('leisure') == 'nature_reserve'
    golf = (tag or {}).get('leisure') == 'golf_course'
    field = (tag or {}).get('landuse') == 'recreation_ground'
    each = 1500 if a > 4e6 or field else 700 if golf else 260 if wood else 115 if ('Lal' in name or 'Cubbon' in name) else 190
    if a > 4e6 and np.hypot(p.centroid.x, p.centroid.y) > 30000:
        each = 3000
    m = int(min(a / each, 22000))
    x0, z0, x1, z1 = p.bounds
    from shapely import contains_xy
    got = 0
    while got < m:
        q = np.c_[rng.uniform(x0, x1, m * 3), rng.uniform(z0, z1, m * 3)]
        q = q[contains_xy(p, q[:, 0], q[:, 1])][:m - got]
        if not len(q):
            break
        plant(q[:, 0], q[:, 1], WILD if wood else PARK, (.8, 1.5) if not wood else (.6, 1.1))
        got += len(q)
# Big forests are painted on the far map. Real trees stand only around the zoo, where people come to look.
for _, p in lands['forest']:
    cx, cz = to_xz(12.8003, 77.5775)
    q = rng.uniform(-2300, 2300, (36000, 2)) + (cx, cz)
    q = q[(np.hypot(q[:, 0] - cx, q[:, 1] - cz) < 2300) & contains_xy(p, q[:, 0], q[:, 1])]
    plant(q[:, 0], q[:, 1], WILD, (.6, 1.1))
LEAFY = [(-2100, -2700, 1500), (-2300, 4300, 1500), (-700, 5900, 1700), (5600, 700, 1500), (200, -2600, 1500), (-300, 600, 1400), (1400, 2000, 1100)]


def avenue(pts, half):
    p = np.array(pts, float)
    seg = np.diff(p, axis=0); L = np.hypot(seg[:, 0], seg[:, 1])
    s = np.r_[0, np.cumsum(L)]
    if s[-1] < 30:
        return
    for side in (-1, 1):
        q = np.arange(rng.uniform(6, 18), s[-1] - 8, 15.0)
        q = q + rng.uniform(-3, 3, len(q))
        i = np.clip(np.searchsorted(s, q) - 1, 0, len(L) - 1)
        nx, nz = -seg[i, 1] / np.maximum(L[i], 1e-6), seg[i, 0] / np.maximum(L[i], 1e-6)
        px = np.interp(q, s, p[:, 0]) + nx * side * (half + 2.2); pz = np.interp(q, s, p[:, 1]) + nz * side * (half + 2.2)
        chance = np.full(len(q), .34)
        for cx, cz, rad in LEAFY:
            chance = np.where(np.hypot(px - cx, pz - cz) < rad, .78, chance)
        ok = (rng.random(len(q)) < chance) & (np.hypot(px, pz - 800) < 13000)
        plant(px[ok], pz[ok], STREET, (.65, 1.2))


WIDTH = [7, 7, 6, 5, 4, 4, 4, 4, 4, 4]
road_lines = []
for q in osm('roads')['roads']:
    la = np.cumsum(q[7::2]); lo = np.cumsum(q[8::2])
    pts = [to_xz(a / 1e5, b / 1e5) for a, b in zip(la, lo)]
    road_lines.append((pts, WIDTH[q[0]]))
    if q[0] in (2, 3, 4) and not q[4] and not q[5]:
        avenue(pts, WIDTH[q[0]])
for s in osm('streets'):
    pts = undelta(s)
    road_lines.append((pts, 3))
    avenue(pts, 3)
for r in json.load(open(f'{RAW}/osm/islands.json')):
    p = np.array([to_xz(a / 1e5, b / 1e5) for a, b in r])
    c, span = p.mean(0), np.ptp(p, axis=0).max() / 2
    m = int(min(60, span * span / 60)) + 1
    a, q = rng.uniform(0, 2 * math.pi, m), np.sqrt(rng.random(m)) * span * .7
    plant(c[0] + np.cos(a) * q, c[1] + np.sin(a) * q, WILD, (.6, 1))
TX, TZ, TS, TK = map(np.concatenate, (TX, TZ, TS, TK))
print(f'{len(TX):,} trees before clearing')

# --- squares --------------------------------------------------------------------
W_ = lambda v: np.clip(np.round(np.log2(np.maximum(v, 1)) * 28), 0, 255).astype('u1')
out = f'{ROOT}/public/data/t'
os.makedirs(out, exist_ok=True)
for f in glob.glob(out + '/*.bin'):
    os.remove(f)
bi, bj = np.floor(x / SIZE).astype(int), np.floor(z / SIZE).astype(int)
ti, tj = np.floor(TX / SIZE).astype(int), np.floor(TZ / SIZE).astype(int)
lines_in = {}
for pts, half in road_lines:
    p = np.array(pts)
    for key in {(int(a), int(b)) for a, b in np.floor(p / SIZE)}:
        lines_in.setdefault(key, []).append((p, half))
water_in = {}
for _, p in lands['water']:
    a, b, c, e = p.bounds
    for i in range(int(a // SIZE), int(c // SIZE) + 1):
        for j in range(int(b // SIZE), int(e // SIZE) + 1):
            water_in.setdefault((i, j), []).append(p)
index, total, trees = {}, 0, 0
import io, contextlib
byb = {}
for q, key in enumerate(zip(bi.tolist(), bj.tolist())):
    byb.setdefault(key, []).append(q)
byt = {}
for q, key in enumerate(zip(ti.tolist(), tj.tolist())):
    byt.setdefault(key, []).append(q)
with contextlib.redirect_stdout(io.StringIO()):
    for key in sorted(set(byb) | set(byt)):
        i, j = key
        b = np.array(byb.get(key, []), int)
        g = np.array(byt.get(key, []), int)
        ox, oz = i * SIZE, j * SIZE
        if len(g):
            S = SIZE // 4
            im = Image.new('L', (S, S)); dr = ImageDraw.Draw(im)
            for q in b:
                c, s = math.cos(ang[q]), -math.sin(ang[q])
                hw, hd = w[q] / 2 + 1, d[q] / 2 + 1
                dr.polygon([((x[q] - ox + u * c - v * s) / 4, (z[q] - oz + u * s + v * c) / 4) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))], fill=1)
            for p, half in lines_in.get(key, []):
                dr.line([((a - ox) / 4, (c - oz) / 4) for a, c in p], fill=1, width=max(1, round(half / 2)))
            for p in water_in.get(key, []):
                dr.polygon([((a - ox) / 4, (c - oz) / 4) for a, c in p.exterior.coords], fill=1)
            m = np.asarray(im)
            g = g[m[np.clip(((TZ[g] - oz) / 4).astype(int), 0, S - 1), np.clip(((TX[g] - ox) / 4).astype(int), 0, S - 1)] == 0]
        b = b[keep[b]]
        if len(b) < 3 and len(g) < 12:
            continue
        # neighbours next to each other, so the file packs well
        b = b[np.lexsort((x[b], np.floor(z[b] / 64)))]
        g = g[np.lexsort((TX[g], np.floor(TZ[g] / 64)))] if len(g) else g
        q16 = lambda v, o: np.clip(np.round((v - o) * 32), 0, 65535).astype('<u2')
        two = lambda v: np.r_[(v & 255).astype('u1'), (v >> 8).astype('u1')]
        pack(f't/{i}_{j}.bin', {
            'bx': two(q16(x[b], ox)), 'bz': two(q16(z[b], oz)), 'bw': W_(w[b]), 'bd': W_(d[b]), 'ba': np.round(ang[b] / (math.pi / 2) * 255).astype('u1'), 'bh': np.round(height[b]).astype('u1'),
            'tx': two(q16(TX[g], ox)) if len(g) else np.zeros(0, 'u1'), 'tz': two(q16(TZ[g], oz)) if len(g) else np.zeros(0, 'u1'), 'ts': np.round(TS[g] * 100).astype('u1') if len(g) else np.zeros(0, 'u1'), 'tk': TK[g].astype('u1') if len(g) else np.zeros(0, 'u1'),
        })
        index[f'{i}_{j}'] = [len(b), len(g)]
        total += len(b); trees += len(g)

# --- the biggest buildings, for the view from far away ---------------------------
score = area * np.sqrt(height)
far = np.argsort(-score)[:52000]
far = far[keep[far]]
far = far[np.lexsort((x[far], np.floor(z[far] / 512)))]
pack('big.bin', {'x': np.diff(np.r_[0, np.round(x[far]).astype(int)]).astype('<i2'), 'z': np.diff(np.r_[0, np.round(z[far]).astype(int)]).astype('<i2'), 'w': W_(w[far]), 'd': W_(d[far]), 'a': np.round(ang[far] / (math.pi / 2) * 255).astype('u1'), 'h': np.round(height[far]).astype('u1')})
json.dump({'size': SIZE, 'buildings': total, 'trees': trees, 'tiles': index}, open(f'{ROOT}/public/data/tiles.json', 'w'), separators=(',', ':'))
size = sum(os.path.getsize(f) for f in glob.glob(out + '/*.bin'))
print(f'{len(index)} squares, {total:,} buildings, {trees:,} trees, {size / 1e6:.2f} MB; biggest', max((os.path.getsize(f) for f in glob.glob(out + '/*.bin'))) // 1000, 'KB')
