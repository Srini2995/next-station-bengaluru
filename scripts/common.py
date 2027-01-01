"""Shared by the data scripts. Everything ends up in metres east (x) and south (z) of Vidhana Soudha."""
import json, math, gzip, os

RAW = os.environ.get('NSB_RAW', '/home/claude/data')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT0, LON0 = 12.9797, 77.5907
KY = 110648.0
KX = 111320.0 * math.cos(math.radians(LAT0))


def to_xz(lat, lon):
    return (lon - LON0) * KX, (LAT0 - lat) * KY


def to_latlon(x, z):
    return LAT0 - z / KY, LON0 + x / KX


def osm(name):
    return json.load(open(f'{RAW}/osm/{name}.json'))


def undelta(d):
    """Turns [lat, lon, dlat, dlon, ...] (1e-5 degrees) into metres."""
    out, a, b = [], 0, 0
    for i in range(0, len(d), 2):
        a += d[i]
        b += d[i + 1]
        out.append(to_xz(a / 1e5, b / 1e5))
    return out


def write_bin(name, data):
    path = f'{ROOT}/public/data/{name}'
    with open(path, 'wb') as f:
        f.write(gzip.compress(bytes(data), 9, mtime=0))
    print(f'{name}: {len(data):,} bytes, {os.path.getsize(path):,} compressed')


def pack(name, arrays, meta=None):
    """One gzip file: a JSON header, then the arrays one after the other."""
    import numpy as np
    head, body, at = {}, b'', 0
    for key, a in arrays.items():
        a = np.ascontiguousarray(a)
        pad = (-at) % a.dtype.itemsize
        body += b'\0' * pad
        at += pad
        head[key] = [a.dtype.str[1:], at, int(a.size)]
        raw = a.tobytes()
        body += raw
        at += len(raw)
    h = json.dumps({'arrays': head, 'meta': meta or {}}, ensure_ascii=False, separators=(',', ':')).encode()
    h += b' ' * ((-len(h) - 4) % 8)
    write_bin(name, len(h).to_bytes(4, 'little') + h + body)
