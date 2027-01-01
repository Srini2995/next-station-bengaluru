"""Every building in the city as one turned box. Runs on GitHub Actions.

Input: GeoJSON lines from osmium. Output: one packed file.
"""
import gzip, json, math, sys
import numpy as np

KX, KY = 111320 * math.cos(math.radians(12.9797)), 110648
out = []
for line in open(sys.argv[1]):
    line = line.strip().lstrip('\x1e')
    if not line:
        continue
    f = json.loads(line)
    g, t = f['geometry'], f['properties']
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
    for poly in polys:
        p = np.array(poly[0], float) * (KX, KY)
        if len(p) < 4:
            continue
        c0 = p.mean(0)
        p = p - c0
        x, y = p[:, 0], p[:, 1]
        area = abs((x[:-1] * y[1:] - x[1:] * y[:-1]).sum()) / 2
        if area < 9:
            continue
        e = np.diff(p, axis=0)
        ang = np.unique(np.round(np.arctan2(e[:, 1], e[:, 0]) % (math.pi / 2), 2))
        c, s = np.cos(ang), np.sin(ang)
        u = np.outer(x, c) + np.outer(y, s)
        v = -np.outer(x, s) + np.outer(y, c)
        w, d = np.ptp(u, axis=0), np.ptp(v, axis=0)
        k = int((w * d).argmin())
        mu, mv = (u[:, k].max() + u[:, k].min()) / 2, (v[:, k].max() + v[:, k].min()) / 2
        cx, cy = mu * c[k] - mv * s[k] + c0[0], mu * s[k] + mv * c[k] + c0[1]

        def number(key):
            try:
                return float(str(t.get(key, 0)).split()[0].replace('m', ''))
            except ValueError:
                return 0
        out.append((round(cy / KY * 1e6), round(cx / KX * 1e6), min(65535, round(w[k] * 10)), min(65535, round(d[k] * 10)), int(ang[k] / (math.pi / 2) * 255),
                    int(min(255, 255 * area / max(1e-6, w[k] * d[k]))), int(min(255, number('height'))), int(min(255, max(0, number('building:levels'))))))
a = np.array(out, dtype=[('y', '<i4'), ('x', '<i4'), ('w', '<u2'), ('d', '<u2'), ('a', 'u1'), ('f', 'u1'), ('h', 'u1'), ('l', 'u1')])
a = a[np.lexsort((a['x'], a['y'] // 2000))]
with open(sys.argv[2], 'wb') as f:
    f.write(gzip.compress(len(a).to_bytes(4, 'little') + b''.join(np.asarray(a[n]).tobytes() for n in a.dtype.names), 9))
print(len(a), 'buildings,', int((a['h'] > 0).sum() + ((a['h'] == 0) & (a['l'] > 0)).sum()), 'with a height or floors')
