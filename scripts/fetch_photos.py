"""Downloads the place photos from Wikimedia Commons with their credits. Runs on GitHub Actions."""
import html, io, json, os, re, sys, time
import requests
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None
S = requests.Session()
S.headers['User-Agent'] = 'next-station-bengaluru/1.0 (https://github.com/Srini2995/next-station-bengaluru)'
out, credits = sys.argv[1], {}
os.makedirs(out, exist_ok=True)
strip = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()
for name, file in json.load(open('scripts/photos.json')).items():
    for attempt in range(5):
        try:
            r = S.get('https://commons.wikimedia.org/w/api.php', params={'action': 'query', 'format': 'json', 'titles': f'File:{file}', 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size', 'iiurlwidth': 1920}, timeout=60).json()
            info = next(iter(r['query']['pages'].values()))['imageinfo'][0]
            m = info['extmetadata']
            raw = S.get(info.get('thumburl') or info['url'], timeout=120)
            raw.raise_for_status()
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw.content))).convert('RGB')
            break
        except Exception as e:
            print(name, 'again:', repr(e)[:120])
            time.sleep(8 * (attempt + 1))
    else:
        print('FAILED', name)
        continue
    for w in (480, 960, 1600):
        if w > im.width and w != 480 and w / im.width > 1.25:
            continue
        k = im.resize((min(w, im.width), round(im.height * min(w, im.width) / im.width)), Image.LANCZOS)
        k.save(f'{out}/{name}-{w}.webp', quality=74, method=6)
        try:
            k.save(f'{out}/{name}-{w}.avif', quality=52, speed=3)
        except Exception as e:
            print('no avif', e)
    small = im.resize((1, 1), Image.BOX).getpixel((0, 0))
    credits[name] = {'file': file, 'page': info['descriptionurl'], 'by': strip(m.get('Artist', {}).get('value'))[:90], 'licence': m.get('LicenseShortName', {}).get('value'), 'licenceUrl': m.get('LicenseUrl', {}).get('value'), 'taken': strip(m.get('DateTimeOriginal', {}).get('value'))[:30], 'w': im.width, 'h': im.height, 'colour': '#%02x%02x%02x' % small, 'sizes': [w for w in (480, 960, 1600) if os.path.exists(f'{out}/{name}-{w}.webp')]}
    time.sleep(1.5)
json.dump(credits, open(f'{out}/credits.json', 'w'), ensure_ascii=False, indent=1)
print(len(credits), 'photos')
