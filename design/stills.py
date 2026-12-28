"""The photographs of design/stills.mjs, trimmed and made small: assets/studio/still/*.webp, and design/stills.json
with where each one goes (in units of the 3D world, from the point the camera looks at) and the room's colours."""
import base64
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'tmp/stills', ROOT / 'assets/studio/still'
OUT.mkdir(parents=True, exist_ok=True)
found, total = {}, 0
for name, size in sorted(json.loads((SRC / 'size.json').read_text()).items()):
    key, shape = name.rsplit('-', 1)
    im = Image.open(SRC / f'{name}.png').convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 3 else 0).getbbox()
    im = im.crop(box)
    im.save(OUT / f'{name}.webp', quality=80, alpha_quality=85, method=6)
    px = size['PX']
    sky = io.BytesIO()
    Image.open(SRC / f'{name}-sky.png').convert('RGB').resize((32, 18) if shape == 'wide' else (16, 31), Image.LANCZOS).save(sky, 'WEBP', quality=92, method=6)
    found.setdefault(key, {})[shape] = {'x': round(box[0] / px - size['W'] / 2, 3), 'y': round(box[1] / px - size['H'] / 2, 3), 'w': round(im.width / px, 3), 'size': im.size,
                                        **({'room': [round(n, 3) for n in size['room']]} if size['room'] else {}),
                                        'sky': 'data:image/webp;base64,' + base64.b64encode(sky.getvalue()).decode()}
    total += (OUT / f'{name}.webp').stat().st_size
    print(f"{name:24}{im.width} x {im.height}, {(OUT / f'{name}.webp').stat().st_size // 1024} KB")
print('together', total // 1024, 'KB')
(ROOT / 'design/stills.json').write_text(json.dumps(found, indent=1) + '\n', encoding='utf-8', newline='\n')
