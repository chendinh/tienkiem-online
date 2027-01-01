"""Nông Trại Tu Tiên: turns the creature paintings (public/art/monsters) into small pixel sprites that move.

  pip install onnxruntime pillow numpy scipy
  python3 scripts/gen-pixel-beasts.py <isnet-general-use.onnx> [id ...]

The model (github.com/danielgatis/rembg, release v0.0.0) only cuts the creature out of its background. The cut pictures are kept in <tmp>/beastcut.
Each sheet is one row of 8 frames: idle 0-1, walk 2-5, wind-up 6, strike 7, the creature always looking right. Width, height, ground line and way of moving go to public/art/pixel/beasts.json.
"""
import sys, os, re, json, glob, math, tempfile
import numpy as np
from PIL import Image, ImageEnhance
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART, OUT = os.path.join(ROOT, 'public/art/monsters'), os.path.join(ROOT, 'public/art/pixel/beasts')
CUT = os.environ.get('BEASTCUT', os.path.join(tempfile.gettempdir(), 'beastcut'))

LEFT = set('dienthu su khuyen thaothiet kiemngu kinh thuyduong thiem kimhau kimtam yet tuocduong cua'.split())     # painted looking left
KIND = {}
for k, ids in {
    'fly': 'bang phuong diep chuon doi thiem',
    'wave': 'giao xa kimlong trucxa dangmang chuclong loiman thienloi haima muc',          # the body sways row by row
    'swim': 'kinh kiemngu koi sa',                                                          # the tail beats, column by column
    'crawl': 'kimchu chuam cua yet',
    'hop': 'tho coc hoaque tuocduong ung hao kimo gaduong duong tatphuong uyenuong kimhau kimtam chi chuidat thiencay',
}.items():
    for i in ids.split(): KIND[i] = k
BAD_MUT = set('diep kimchu thietbao tenle bachtrach coc thiem kimhau thiencay sa kimtam chuidat tuocduong'.split())  # the cut took a rock or lost the body: recolour the plain one

def cut(path, sess):
    os.makedirs(CUT, exist_ok=True)
    f = os.path.join(CUT, os.path.basename(path)[:-4] + '.png')
    if not os.path.exists(f):
        im = Image.open(path).convert('RGB')
        a = np.asarray(im.resize((1024, 1024), Image.BILINEAR), np.float32) / 255 - .5
        m = sess().run(None, {sess().get_inputs()[0].name: a.transpose(2, 0, 1)[None]})[0][0, 0]
        m = (m - m.min()) / (m.max() - m.min())
        im.putalpha(Image.fromarray((m * 255).astype('uint8')).resize(im.size, Image.BILINEAR))
        im.resize((480, 480), Image.LANCZOS).save(f)
    return Image.open(f).convert('RGBA')

def body(im, thr=150):
    a = np.array(im); m = a[..., 3] > thr
    m = nd.binary_opening(m, iterations=1)
    lab, n = nd.label(m, np.ones((3, 3)))
    if n:
        size = nd.sum(m, lab, range(1, n + 1)); big = size.max()
        m = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > big * .12])
    a[..., 3] = np.where(m, 255, 0)
    ys, xs = np.where(m)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def side(cm):   # the longer side in pixels: a cicada is small, a dragon fills a third of the phone
    return int(round(np.interp(math.log(cm), [math.log(6), math.log(40), math.log(150), math.log(300), math.log(1000)], [20, 27, 36, 45, 62])))

def shrink(a, px):
    h, w = a.shape[:2]; k = px / max(h, w); W, H = max(6, round(w * k)), max(6, round(h * k))
    al = a[..., 3:].astype(np.float32) / 255; pre = np.concatenate([a[..., :3] * al, al * 255], 2)
    ch = [np.asarray(Image.fromarray(pre[..., i].astype(np.float32), 'F').resize((W, H), Image.BOX)) for i in range(4)]
    A = ch[3] / 255; rgb = np.stack(ch[:3], 2) / np.maximum(A, 1e-3)[..., None]
    return np.clip(rgb, 0, 255), A > .42

def punch(rgb, mask):
    """Dark, misty paintings read as mud when they are 30 pixels wide: stretch the light, add colour, sharpen."""
    lum = rgb @ [.3, .59, .11]; v = lum[mask]; lo, hi = np.percentile(v, 4), np.percentile(v, 97)
    t = np.clip((lum - lo) / max(hi - lo, 20), 0, 1) ** .82; goal = (30 + t * 218) * .78 + np.clip(lum * 1.15, 0, 250) * .22 + (np.median(v) - 100) * .28
    out = rgb * (goal / np.maximum(lum, 6))[..., None]
    g = out.mean(2, keepdims=True); out = g + (out - g) * 1.3
    im = Image.fromarray(np.clip(out, 0, 255).astype('uint8'))
    return np.asarray(ImageEnhance.Sharpness(im).enhance(1.6)).astype(float)

def quant(rgb, mask, n=14):
    px = rgb[mask].astype('uint8')[None]
    q = Image.fromarray(px).quantize(n, Image.MEDIANCUT, kmeans=3, dither=0)
    out = rgb.copy().astype('uint8'); out[mask] = np.asarray(q.convert('RGB'))[0]
    return out

def outline(rgb, mask):
    """One pixel around the body, a deep shade of the colour next to it."""
    h, w = mask.shape; R = np.zeros((h + 2, w + 2, 4), 'uint8'); R[1:-1, 1:-1, :3] = rgb; R[1:-1, 1:-1, 3] = mask * 255
    m = R[..., 3] > 0; edge = nd.binary_dilation(m) & ~m
    idx = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    near = R[idx[0], idx[1], :3].astype(float)
    R[edge, :3] = (near[edge] * .22 + np.array([22, 12, 34]) * .78).astype('uint8'); R[edge, 3] = 255
    return R

def warp(a, fx, fy, pad):
    """Every output pixel asks where it came from, in whole pixels: no blur, no new colours."""
    h, w = a.shape[:2]; H, W = h + pad * 2, w + pad * 2
    yy, xx = np.mgrid[0:H, 0:W]; y, x = yy - pad, xx - pad
    sx, sy = x - np.round(fx(x, y)).astype(int), y - np.round(fy(x, y)).astype(int)
    ok = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h); out = np.zeros((H, W, 4), 'uint8')
    out[ok] = a[sy[ok], sx[ok]]
    return out

def frames(rgb, mask, kind):
    h, w = mask.shape; a = np.dstack([rgb, mask * 255]).astype('uint8'); P = max(4, round(w * .12))
    Z = lambda x, y: x * 0.
    big = max(1, round(h / 26)); out = []
    def add(fx=Z, fy=Z): out.append(warp(a, fx, fy, P))
    u, v = (lambda x: x / w), (lambda y: y / h)                                  # 0..1, left to right, top to bottom
    breathe = lambda x, y: np.where(v(y) < .62, 1., 0.)
    tau = math.pi * 2
    lean = lambda k: (lambda x, y: k * (1 - np.clip(v(y), 0, 1)) ** 1.2)
    if kind == 'fly':
        cols = mask.sum(0); cx = (np.arange(w) * cols).sum() / cols.sum() / w
        flap = lambda p: (lambda x, y: -math.sin(p) * big * 3.2 * np.clip(np.abs(u(x) - cx) * 2 - .12, 0, 1) * np.clip(1.25 - v(y), 0, 1) + math.sin(p) * big * .9)
        for p in (0, tau / 2): add(fy=flap(p + .7))
        for i in range(4): add(fy=flap(i * tau / 4 + .4))
        add(lean(-big * 2), flap(1.6)); add(lean(big * 3), flap(-1.6))
    elif kind == 'wave':
        sway = lambda p, k=1.: (lambda x, y: math.copysign(1, 1) * big * 1.35 * k * np.sin(v(y) * tau * 1.1 + p))
        lift = lambda p: (lambda x, y: big * .8 * np.sin(u(x) * tau + p))
        for p in (0, tau / 2): add(sway(p, .6))
        for i in range(4): add(sway(i * tau / 4), lift(i * tau / 4))
        add(lambda x, y: lean(-big * 3)(x, y)); add(lambda x, y: lean(big * 5)(x, y))
    elif kind == 'swim':
        tail = lambda p, k=1.: (lambda x, y: big * 2.2 * k * np.clip(1 - u(x), 0, 1) ** 1.3 * np.sin(p + u(x) * 3) + big * .6 * math.sin(p))
        for p in (0, tau / 2): add(fy=tail(p, .6))
        for i in range(4): add(fy=tail(i * tau / 4, 1.2))
        add(lambda x, y: -big * 2. + 0 * x, tail(1)); add(lambda x, y: big * 3. + 0 * x, tail(3))
    elif kind == 'crawl':
        leg = lambda p: (lambda x, y: big * 1.5 * np.sin(p + np.floor(u(x) * 6) * math.pi) * np.clip((v(y) - .5) * 2.2, 0, 1))
        hop = lambda p: (lambda x, y: np.where(v(y) > .55, big * 1.1 * np.minimum(0, np.cos(p + np.floor(u(x) * 6) * math.pi)), big * .6 * math.sin(2 * p)))
        add(); add(fy=breathe)
        for i in range(4): add(leg(i * tau / 4), hop(i * tau / 4))
        add(lean(-big * 2), lambda x, y: np.where(v(y) < .6, big * 1., 0)); add(lean(big * 4))
    elif kind == 'hop':
        squash = lambda k: (lambda x, y: k * np.clip(1 - v(y), 0, 1))
        add(); add(fy=breathe)
        add(fy=squash(big * 2)); add(lean(big), lambda x, y: -big * 2. - 0 * x); add(lean(big), lambda x, y: -big * 3. - 0 * x); add(fy=squash(big))
        add(lean(-big * 2), squash(big * 2)); add(lean(big * 4), squash(-big * 1.))
    else:
        # four legs: near the ground each quarter of the body is one leg; opposite legs go together. The head nods, the tail swings.
        rows = np.where(mask.any(1))[0]; hip = .64
        xs = np.where(mask[int(h * .86):].any(0))[0]; x0, x1 = xs.min(), xs.max() + 1
        lg = lambda x: np.clip(np.floor((x - x0) / (x1 - x0) * 4), 0, 3)
        phase = np.array([0, math.pi, math.pi * .75, math.pi * 1.75])
        ph = lambda x, p: p + phase[lg(x).astype(int)]
        legx = lambda p: (lambda x, y: big * 2.1 * np.sin(ph(x, p)) * np.clip((v(y) - hip) / (1 - hip), 0, 1))
        def legy(p):
            bob = round(big * .7 * (1 if math.sin(2 * p + .4) > 0 else 0))
            def f(x, y):
                up = -big * 1.3 * np.clip(np.cos(ph(x, p)), 0, 1) * np.clip((v(y) - hip) / (1 - hip), 0, 1)
                nod = np.where(u(x) > .74, big * .8 * math.sin(p), 0) + np.where(u(x) < .16, big * 1. * math.sin(p + 1), 0)
                return np.where(v(y) > hip, up, bob + nod)
            return f
        add(); add(fy=breathe)
        for i in range(4): add(legx(i * tau / 4 + .5), legy(i * tau / 4 + .5))
        add(lean(-big * 2.4), lambda x, y: np.where(v(y) < .6, big * 1.2, 0)); add(lean(big * 4.2), lambda x, y: np.where(u(x) > .6, -big * .5, 0))
    return out

def recolour(rgb):
    """A Dị Biến look for a creature whose own painting could not be cut: night blue in the dark, violet and cyan in the light."""
    l = (rgb @ [.3, .59, .11])[..., None] / 255; y = np.linspace(0, 1, rgb.shape[0])[:, None, None]
    a, b, c = np.array([26, 20, 66.]), np.array([122, 84, 232.]), np.array([120, 240, 250.]); hi = b * (1 - y) + np.array([40, 170, 230.]) * y
    return np.where(l < .5, a + (hi - a) * l * 2, hi + (c - hi) * (l - .5) * 2)

def main():
    args = sys.argv[1:]; model = args[0] if args else ''; only = args[1:]; ses = []
    def sess():
        if not ses:
            import onnxruntime as ort; ses.append(ort.InferenceSession(model, providers=['CPUExecutionProvider']))
        return ses[0]
    src = open(os.path.join(ROOT, 'lib/content.ts'), encoding='utf8').read()
    cms = {m[0]: int(m[1]) for m in re.findall(r"\{ id: '(\w+)', name: '[^']+', el: \[[^\]]+\], cm: (\d+)", src)}
    os.makedirs(OUT, exist_ok=True); jf = OUT + '.json'; meta = json.load(open(jf)) if os.path.exists(jf) else {}
    for sp, cm in cms.items():
        if only and sp not in only: continue
        for mut in (False, True):
            use = mut and sp not in BAD_MUT; name = sp + ('_mut' if mut else '')
            a = body(cut(os.path.join(ART, sp + ('_mut' if use else '') + '.jpg'), sess), 185 if sp in ('chuclong', 'gaduong', 'thuy') else 150)
            if sp in LEFT: a = a[:, ::-1]
            rgb, mask = shrink(a, side(cm)); rgb = punch(rgb, mask)
            if mut and not use: rgb = recolour(rgb)
            rgb = quant(rgb, mask)
            fr = frames(rgb, mask, KIND.get(sp, 'walk'))
            fr = [outline(f[..., :3], f[..., 3] > 0) for f in fr]
            any_ = np.any([f[..., 3] > 0 for f in fr], 0); ys, xs = np.where(any_); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            foot = np.where((fr[0][..., 3] > 0).any(1))[0].max() + 1 - y0                       # where the standing creature touches the ground
            sheet = np.concatenate([f[y0:y1, x0:x1] for f in fr], 1)
            Image.fromarray(sheet).quantize(32, Image.FASTOCTREE, dither=0).save(os.path.join(OUT, name + '.png'), optimize=True)
            meta[name] = [int(x1 - x0), int(y1 - y0), int(foot), KIND.get(sp, 'walk')]
    json.dump(meta, open(jf, 'w'), separators=(',', ':'), sort_keys=True)

main()
