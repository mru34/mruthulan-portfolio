# Turns the raw pictures from design/bake.mjs into small files the page can load: python design/bake.py <folder>
import sys, json, os, io
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageChops, ImageStat
src = os.path.abspath(sys.argv[1]); L = json.load(open(f'{src}/list.json')); os.chdir(Path(__file__).resolve().parent.parent); OUT = 'assets/studio/baked'; os.makedirs(OUT, exist_ok=True)
def one(f):
    im = Image.open(f'{src}/{f}.png'); clear = im.mode == 'RGBA' and im.getextrema()[3][0] < 255
    if not clear: im = im.convert('RGB')
    a = io.BytesIO(); im.save(a, 'WEBP', lossless=True, quality=80, method=4, exact=clear); best, how, err = a.getvalue(), 'exact', 0
    if len(best) > 90_000 and not clear: # photos and busy screens: so close to exact that the eye cannot tell
        for q in (92, 95, 97):
            z = io.BytesIO(); im.save(z, 'WEBP', quality=q, method=5, use_sharp_yuv=True); d = ImageChops.difference(im, Image.open(io.BytesIO(z.getvalue())).convert('RGB')); e = (sum(x * x for x in ImageStat.Stat(d).rms) / 3) ** 0.5
            if len(z.getvalue()) < len(best) * 0.75 and e < 2.2: best, how, err = z.getvalue(), f'q{q}', e; break
    open(f'{OUT}/{f}.webp', 'wb').write(best); return f, im.size, len(best), how, err
with ThreadPoolExecutor(4) as ex: R = list(ex.map(one, sorted({v[0] for v in L.values()})))
io.open('js/site/baked.js', 'w', encoding='utf8', newline='\n').write('// Written by design/bake.py: which finished picture belongs where\nexport const BAKED = ' + json.dumps({k: v[:2] for k, v in L.items()}, separators=(',', ':')) + ';\n')
for old in set(os.listdir(OUT)) - {r[0] + '.webp' for r in R}: os.remove(f'{OUT}/{old}')
R.sort(key=lambda r: -r[2]); print(len(R), 'files', round(sum(r[2] for r in R) / 1e6, 2), 'MB; biggest', [(r[1], r[2] // 1000, r[3], round(r[4], 1)) for r in R[:8]]); print('worst difference', max(round(r[4], 2) for r in R), 'of 255; exact:', sum(r[3] == 'exact' for r in R)); home = {v[0] for k, v in L.items() if k.startswith('home/')}; print('home needs', sum(r[2] for r in R if r[0] in home) // 1000, 'KB in', len(home), 'files')
