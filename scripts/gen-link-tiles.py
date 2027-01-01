"""Nối Linh Thú: cuts the creature paintings (public/art/monsters) out of their mist and lays them on one sheet for the tiles.

  pip install onnxruntime pillow numpy scipy
  python3 scripts/gen-link-tiles.py <isnet-general-use.onnx>

The model (github.com/danielgatis/rembg, release v0.0.0) only cuts; the cut pictures are kept in <tmp>/linkcut.
Out: public/art/link/beasts.webp, COLS cells a row of CELL px, in the order of SPECIES (lib/content.ts). lib/link.ts (SHEET) says the same numbers.
"""
import sys, os, re, math, tempfile
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART, OUT = os.path.join(ROOT, 'public/art/monsters'), os.path.join(ROOT, 'public/art/link')
CUT = os.path.join(tempfile.gettempdir(), 'linkcut')
COLS, CELL, SIDE = 9, 144, 134
# a part of the painting (x0, y0, x1, y1 in hundredths) for a creature whose whole body is too small
CROP = {}
src = open(os.path.join(ROOT, 'lib/content.ts'), encoding='utf8').read()
IDS = re.findall(r"^  \{ id: '(\w+)', name: '[^']+', el:", src[src.index('export const SPECIES:'):src.index('const BASE_CM')], re.M)

_s = None
def sess():
    global _s
    if _s is None:
        import onnxruntime as ort
        _s = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
    return _s

def cut(i):
    os.makedirs(CUT, exist_ok=True); f = os.path.join(CUT, i + '.png')
    if not os.path.exists(f):
        im = Image.open(os.path.join(ART, i + '.jpg')).convert('RGB')
        a = np.asarray(im.resize((1024, 1024), Image.BILINEAR), np.float32) / 255 - .5
        m = sess().run(None, {sess().get_inputs()[0].name: a.transpose(2, 0, 1)[None]})[0][0, 0]
        m = (m - m.min()) / (m.max() - m.min())
        im.putalpha(Image.fromarray((m * 255).astype('uint8')).resize(im.size, Image.BILINEAR)); im.save(f)
    return Image.open(f).convert('RGBA')

def tile(i):
    im = cut(i); W, H = im.size
    if i in CROP:
        x0, y0, x1, y1 = CROP[i]; im = im.crop((W * x0 // 100, H * y0 // 100, W * x1 // 100, H * y1 // 100))
    a = np.array(im); m = a[..., 3] > 110
    lab, n = nd.label(m, np.ones((3, 3)))
    size = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [k + 1 for k, s in enumerate(size) if s > size.max() * .06])
    a[..., 3] = np.where(nd.binary_dilation(m, iterations=6), a[..., 3], 0)
    ys, xs = np.where(m); im = Image.fromarray(a).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    # the paintings are dark and misty: a tile 40 px wide needs more light and colour
    rgb = np.asarray(im.convert('RGB')).astype(float); al = np.asarray(im.getchannel('A'))
    lum = rgb @ [.3, .59, .11]; v = lum[al > 128]; lo, hi = np.percentile(v, 3), np.percentile(v, 97)
    t = np.clip((lum - lo) / max(hi - lo, 30), 0, 1) ** .72; goal = .7 * (34 + t * 212) + .3 * np.clip(lum * 1.2, 0, 255)
    out = rgb * np.minimum(goal / np.maximum(lum, 8), 3.2)[..., None]; g = out.mean(2, keepdims=True); out = g + (out - g) * 1.28
    im = Image.fromarray(np.clip(out, 0, 255).astype('uint8')); im.putalpha(Image.fromarray(al))
    k = SIDE / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    im = ImageEnhance.Sharpness(im).enhance(1.35)
    cell = Image.new('RGBA', (CELL, CELL)); cell.alpha_composite(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
    return cell

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    sheet = Image.new('RGBA', (COLS * CELL, math.ceil(len(IDS) / COLS) * CELL))
    for n, i in enumerate(IDS): sheet.paste(tile(i), (n % COLS * CELL, n // COLS * CELL))
    sheet.save(os.path.join(OUT, 'beasts.webp'), quality=84, alpha_quality=90, method=6)
    print(len(IDS), sheet.size, os.path.getsize(os.path.join(OUT, 'beasts.webp')) // 1024, 'KB')
