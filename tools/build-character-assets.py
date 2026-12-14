"""Extract the supplied character views into transparent, aligned game sprites."""
from pathlib import Path
import base64
import io
import json
import re
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'characters'
OUT.mkdir(parents=True, exist_ok=True)
CELL = (450, 460)
SOURCES = {
    'helmet': {
        'front': ('微信图片_20261214120438_74_86.jpg', (40, 12, 930, 1350)),
        'side': ('微信图片_20261214120438_73_86.jpg', (45, 70, 770, 730)),
        'back': ('微信图片_20261214120437_72_86.jpg', (125, 430, 1130, 2335)),
    },
    'bee': {
        'front': ('微信图片_20261214120439_75_86.jpg', (12, 145, 615, 850)),
        'side': ('微信图片_20261214120439_75_86.jpg', (650, 145, 1110, 850)),
        'back': ('微信图片_20261214120439_75_86.jpg', (1125, 145, 1745, 850)),
    },
    'orange': {
        'front': ('微信图片_20261214125825_77_86.jpg', (30, 205, 310, 620)),
        'side': ('微信图片_20261214125825_77_86.jpg', (315, 205, 575, 620)),
        'back': ('微信图片_20261214125825_77_86.jpg', (585, 205, 865, 620)),
    },
}

def cutout(image):
    image.thumbnail((950, 1300), Image.Resampling.LANCZOS)
    rgb = np.asarray(image.convert('RGB')).copy()
    h, w = rgb.shape[:2]
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    neutral = rgb.max(axis=2).astype(float) - rgb.min(axis=2)
    bright = rgb.min(axis=2)
    mask[(bright > 222) & (neutral < 20)] = cv2.GC_PR_BGD
    mask[(bright > 245) & (neutral < 10)] = cv2.GC_BGD
    mask[:3, :] = mask[-3:, :] = cv2.GC_BGD
    mask[:, :3] = mask[:, -3:] = cv2.GC_BGD
    # Keep the object interior anchored while the graph cut resolves soft edges.
    core = ((bright < 180) | (neutral > 50)).astype(np.uint8)
    core = cv2.erode(core, np.ones((5, 5), np.uint8))
    core[:int(h * .06), :] = 0
    core[int(h * .96):, :] = 0
    mask[core > 0] = cv2.GC_FGD
    cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None,
                np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64),
                4, cv2.GC_INIT_WITH_MASK)
    binary = np.isin(mask, [cv2.GC_FGD, cv2.GC_PR_FGD]).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(binary, 8)
    if count < 2:
        raise ValueError('No foreground detected')
    largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    binary = (labels == largest).astype(np.uint8)
    binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # One-pixel feather keeps the original fur and equipment edges smooth.
    alpha = cv2.GaussianBlur(binary.astype(np.float32), (3, 3), .55)
    rgba = np.dstack([rgb, np.clip(alpha * 255, 0, 255).astype(np.uint8)])
    result = Image.fromarray(rgba)
    return result.crop(result.getbbox())

def aligned(sprite):
    scale = min(410 / sprite.width, 418 / sprite.height)
    sprite = sprite.resize((round(sprite.width * scale), round(sprite.height * scale)), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', CELL)
    canvas.alpha_composite(sprite, ((CELL[0] - sprite.width) // 2, 450 - sprite.height))
    return canvas

previews = []
manifest = {'canvas': list(CELL), 'anchor': [225, 450], 'roles': {}}
for role, views in SOURCES.items():
    folder = OUT / role
    folder.mkdir(exist_ok=True)
    manifest['roles'][role] = {}
    for view, (filename, rect) in views.items():
        image = Image.open(ROOT / filename).convert('RGB').crop(rect)
        sprite = aligned(cutout(image))
        target = folder / (view + '.webp')
        sprite.save(target, 'WEBP', quality=92, alpha_quality=100, method=6)
        manifest['roles'][role][view] = {'file': target.relative_to(ROOT).as_posix(), 'bytes': target.stat().st_size}
        previews.append((role + ' / ' + view, sprite))
        print(role + '/' + view + ' bytes=' + str(target.stat().st_size), flush=True)

source = (ROOT / 'index.html').read_text(encoding='utf-8')
encoded = re.search(r'id="sp-front-base"[^>]*src="data:image/[^;]+;base64,([^"]+)"', source).group(1)
frog = Image.open(io.BytesIO(base64.b64decode(encoded))).convert('RGBA')
frog.thumbnail((144, 148), Image.Resampling.LANCZOS)
frog.save(OUT / 'frog-thumb.webp', 'WEBP', quality=90, method=6)

preview = Image.new('RGB', (900, 1020), '#172029')
draw = ImageDraw.Draw(preview)
for idx, (label, sprite) in enumerate(previews):
    x, y = (idx % 3) * 300, (idx // 3) * 340
    thumb = sprite.resize((280, 286), Image.Resampling.LANCZOS)
    preview.paste(thumb, (x + 10, y + 35), thumb)
    draw.text((x + 18, y + 12), label, fill='#e6cfa3')
preview_path = Path.home() / '.codex' / 'tmp' / 'mochi-character-previews.jpg'
preview.save(preview_path, quality=92)
for role, views in manifest['roles'].items():
    for view in ('top', 'bottom'):
        target = OUT / role / (view + '.webp')
        if target.exists():
            views[view] = {'file': target.relative_to(ROOT).as_posix(), 'bytes': target.stat().st_size}
(OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
print('Preview: ' + str(preview_path))
