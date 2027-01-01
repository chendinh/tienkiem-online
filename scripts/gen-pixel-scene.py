"""Nông Trại Tu Tiên: every pixel picture that is not a creature, drawn by rules, plus the battle effects shrunk from the art the game already has.

  pip install pillow numpy scipy
  python3 scripts/gen-pixel-scene.py

Out: public/art/pixel/{ground_*,things_*,hero,herbs,items,fx}.png and scene.json (where each thing lies in its sheet).
"""
import os, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART, OUT = os.path.join(ROOT, 'public/art'), os.path.join(ROOT, 'public/art/pixel')
os.makedirs(OUT, exist_ok=True)
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
INK = (34, 22, 46)
META = {}

# ---------- the looks: four seasons of the farm, five regions of the forest
LOOK = {
    #            grass: dark, mid, light, tuft          leaves, dark to light                                   second tree                                            flower
    'xuan':    (['#4f9a4c', '#63b255', '#7cc75f', '#3f8646'], ['#7a2f5c', '#b04a7c', '#de7ba3', '#f6a9c2', '#ffe0e8'], ['#1d4a3e', '#2c6b48', '#459150', '#6fb85a', '#a9dc70'], '#ffd0e0'),
    'ha':      (['#3f9145', '#52a84b', '#70c052', '#317a40'], ['#1c5138', '#2a7442', '#43994a', '#74bf52', '#b6e069'], ['#17423b', '#245f45', '#38834b', '#5da850', '#94cc5c'], '#ffe066'),
    'thu':     (['#b08a3c', '#c7a044', '#dcb852', '#96712f'], ['#7c2b24', '#b2442a', '#de6c2f', '#f39a3d', '#ffcf62'], ['#4f4a26', '#72682d', '#9a8a35', '#c2ab42', '#e6d063'], '#ff9a4a'),
    'dong':    (['#c3d6e6', '#d6e5f0', '#e8f2f8', '#a5bfd6'], ['#3c5670', '#5f7f9b', '#8fb0c6', '#c9dfeb', '#ffffff'], ['#1f4650', '#33636a', '#568a8c', '#a9cbd2', '#ffffff'], '#9fd4ff'),
    'thanhvan': (['#3a7a4e', '#478c55', '#5ca160', '#2d6544'], ['#173f3a', '#235a45', '#367a4c', '#58a055', '#93c866'], ['#143838', '#1e4f44', '#2f6e4c', '#4c9152', '#7cb65c'], '#d8f0a0'),
    'hannguyet': (['#2c4470', '#36527f', '#45669a', '#22365e'], ['#1a2450', '#28386f', '#3d5796', '#6a8cc8', '#b4d4f4'], ['#182a4c', '#22406a', '#33608a', '#5490b0', '#9ad4dc'], '#a8d8ff'),
    'xichviem': (['#6a3230', '#7c3d34', '#94503a', '#55262a'], ['#40161e', '#6e2222', '#a63a24', '#dc6a2c', '#ffb545'], ['#33161f', '#532224', '#7c3628', '#a8542e', '#d8843c'], '#ffb040'),
    'loivan':  (['#433563', '#514074', '#67528c', '#35294f'], ['#271a4c', '#40296f', '#643f9e', '#9468d0', '#d4aaff'], ['#20203f', '#31345e', '#4b5085', '#737bb4', '#abb8e6'], '#d8b0ff'),
    'thankhu': (['#9a8258', '#af9666', '#c6ae7a', '#806a48'], ['#5a4020', '#8a6428', '#bd9138', '#e6c258', '#fff2a8'], ['#3c4a40', '#56695a', '#788f74', '#a3b894', '#d4e2bc'], '#fff0a0'),
}

def rng(s): return np.random.default_rng(s)
def noise(r, h, w, s, wrap=True): 
    n = nd.gaussian_filter(r.random((h, w)), s, mode='wrap' if wrap else 'nearest'); return (n - n.min()) / (n.max() - n.min())
def blank(w, h): return np.zeros((h, w, 4), 'uint8')
def img(a): return Image.fromarray(a)
def rim(a, col=INK, soft=.25):
    """A one pixel line around a shape, tinted by the colour it touches. The picture must have a free pixel at its border."""
    m = a[..., 3] > 0; e = nd.binary_dilation(m) & ~m
    idx = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); near = a[idx[0], idx[1], :3].astype(float)
    a[e, :3] = near[e] * soft + np.array(col) * (1 - soft); a[e, 3] = 255
    return a

# ---------- ground
def ground(name):
    g, leaf, leaf2, fl = LOOK[name]; G = [hx(c) for c in g]; r = rng(7)
    tiles = []
    base = noise(rng(3), 16, 16, 1.3)
    def grass(k):
        a = np.zeros((16, 16, 3), 'uint8'); a[:] = G[1]
        n = noise(rng(10 + k), 16, 16, 1.5); a[n > .8] = G[2] if k % 2 else G[1]; a[n < .17] = G[0] if k % 3 == 0 else G[1]
        rr = rng(40 + k)
        def tuft(x, y, c=3):
            for dx, dy in ((0, 0), (1, -1), (2, 0), (3, -1)): a[(y + dy) % 16, (x + dx) % 16] = G[c]
            a[(y - 2) % 16, (x + 1) % 16] = G[2]
        if k >= 1:
            for _ in range([0, 1, 2, 2, 3, 1][k]): tuft(rr.integers(1, 12), rr.integers(3, 14))
        if k == 3:
            for x, y in ((4, 5), (11, 10)):
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): a[y + dy, x + dx] = hx(fl)
                a[y, x] = (255, 244, 180); a[y + 2, x] = G[3]
        if k == 5:
            for x, y in ((5, 9), (10, 5)): a[y:y + 2, x:x + 3] = (172, 168, 176); a[y + 2, x:x + 3] = G[3]; a[y, x:x + 2] = (214, 212, 218)
        return a
    for k in range(6): tiles.append(grass(k))
    # terrains: for each, five tiles (alone, edges up and down, edges at the sides, inner corners, full); the game takes them by quarters
    snow = name == 'dong'
    def dist(case):
        yy, xx = np.mgrid[0:16, 0:16] + .5; dx, dy = np.minimum(xx, 16 - xx), np.minimum(yy, 16 - yy)
        if case == 0:
            R = 5.5; d = np.minimum(dx, dy); c = (dx < R) & (dy < R); d = np.where(c, R - np.hypot(R - dx, R - dy), d); return d
        if case == 1: return dy
        if case == 2: return dx
        if case == 3: return np.hypot(dx, dy) - .2
        return np.full((16, 16), 9.)
    def terrain(tex, edge, lip, inset):
        for case in range(5):
            a = np.zeros((16, 16, 4), 'uint8'); d = dist(case) - inset; ins = d > 0
            a[ins, :3] = tex[ins]; a[ins, 3] = 255
            e = ins & (d <= 1); a[e, :3] = edge
            yy = np.mgrid[0:16, 0:16][0]
            l = ins & (d > 1) & (d <= 2.2) & (yy < 8); a[l, :3] = lip
            tiles.append(a)
    def fill(c): a = np.zeros((16, 16, 3), 'uint8'); a[:] = c; return a
    dust = [hx(c) for c in {'dong': ['#b9b3b8', '#cfcad0', '#a19aa6'], 'hannguyet': ['#5a6488', '#6b769c', '#485070'], 'xichviem': ['#4c3a42', '#5e4a50', '#3c2c36'], 'loivan': ['#6c6488', '#80779c', '#575070'], 'thankhu': ['#d8cfae', '#e8e2c8', '#bdb28e']}.get(name, ['#d9b67c', '#e8cb94', '#c49d63'])]
    p = fill(dust[0]); n = noise(rng(21), 16, 16, 1.); p[n > .78] = dust[1]; p[n < .2] = dust[2]
    terrain(p, tuple(int(v * .78) for v in dust[2]), dust[2], .4)
    def soil(a, b, c, hi):
        t = fill(hx(a)); yy, xx = np.mgrid[0:16, 0:16]; w = (np.sin(xx * math.pi / 8 * 2) > .6).astype(int)
        row = (yy + w) % 4; t[row == 3] = hx(b); t[row == 0] = hx(hi); nn = noise(rng(5), 16, 16, .7); t[(nn > .86) & (row == 1)] = hx(c); return t
    terrain(soil('#9a6840', '#7a4c30', '#b88556', '#ae7a4c'), hx('#5f3a2a'), hx('#6f4630'), 1)
    terrain(soil('#6b4434', '#523027', '#845a42', '#7a5040'), hx('#40241f'), hx('#4a2b24'), 1)
    wat = {'dong': ['#8fc4e0', '#a9d6ec', '#78aed0'], 'xichviem': ['#e8581e', '#ff9a32', '#c03a1c'], 'hannguyet': ['#2f6ab4', '#4c8cd0', '#24549a'], 'loivan': ['#5a46b4', '#7d68d8', '#463694']}.get(name, ['#4a9fd8', '#68b8e6', '#3a88c4'])
    W = [hx(c) for c in wat]; w = fill(W[0]); yy, xx = np.mgrid[0:16, 0:16]
    s = np.sin(xx * math.pi / 4 + np.sin(yy * math.pi / 8) * 2.) + np.sin(yy * math.pi / 4); w[s > 1.45] = W[1]; w[s < -1.5] = W[2]
    terrain(w, tuple(int(v * .62) for v in G[0]), W[2], .3)
    sheet = blank(16 * 26, 16)
    for i, t in enumerate(tiles):
        sheet[:, i * 16:i * 16 + 16, :t.shape[2]] = t
        if t.shape[2] == 3: sheet[:, i * 16:i * 16 + 16, 3] = 255
    img(sheet).save(f'{OUT}/ground_{name}.png', optimize=True)

# ---------- trees and stones
def ramp(v, cols):
    k = np.clip((v * len(cols)).astype(int), 0, len(cols) - 1); return np.array(cols)[k]
def crown(w, h, balls, cols, seed, snow=False):
    """Leaves as lit balls with a leafy grain: light from the upper left, each ball casts a shade on the one behind."""
    yy, xx = np.mgrid[0:h, 0:w] + .5; lit = np.zeros((h, w)); m = np.zeros((h, w), bool); g = noise(rng(seed), h, w, .75, False)
    for bx, by, br in balls:
        d = np.hypot((xx - bx), (yy - by) * 1.1) + (g - .5) * 2.4; ins = d < br
        L = .62 - ((xx - bx) * .30 + (yy - by) * .62) / br * .62; L = np.where(d > br - 1.1, L - .2, L)
        lit[ins] = L[ins]; m |= ins
    t = np.clip(lit + (g - .5) * .62, 0, .999); a = blank(w, h); a[..., :3] = ramp(t, cols); a[..., 3] = m * 255
    if snow:
        top = m & ~np.roll(m, 2, 0); a[top, :3] = 255
    return a
def paste(a, b, x, y):
    h, w = b.shape[:2]; s = b[..., 3] > 0; v = a[y:y + h, x:x + w]; v[s[:v.shape[0], :v.shape[1]]] = b[:v.shape[0], :v.shape[1]][s[:v.shape[0], :v.shape[1]]]
def rect(a, x0, y0, x1, y1, c): a[y0:y1, x0:x1] = (*c, 255)
BARK = [hx('#4a2c2a'), hx('#6b4234'), hx('#8d5c40'), hx('#b17f54')]
def trunk(a, cx, y0, y1, w):
    for y in range(y0, y1):
        k = (y - y0) / max(1, y1 - y0); ww = w + (2 if k > .8 else 1 if k > .6 else 0); 
        for x in range(cx - ww // 2, cx - ww // 2 + ww):
            t = (x - cx + ww / 2) / ww; a[y, x] = (*BARK[2 if t < .3 else 1 if t < .7 else 0], 255)
def things(name):
    g, leaf, leaf2, fl = LOOK[name]; L1, L2 = [hx(c) for c in leaf], [hx(c) for c in leaf2]; snow = name == 'dong'; P = {}
    a = blank(40, 46); trunk(a, 20, 28, 44, 5); paste(a, crown(40, 46, [(20, 11, 9), (10, 19, 8.5), (30, 19, 8.5), (15, 26, 8), (26, 26, 8), (20, 18, 10)], L1, 1, snow), 0, 0); P['tree'] = rim(a)
    a = blank(30, 48); trunk(a, 15, 38, 46, 4)
    yy, xx = np.mgrid[0:48, 0:30] + .5; gr = noise(rng(9), 48, 30, .8, False); m = np.zeros((48, 30), bool); lit = np.zeros((48, 30))
    for y0, hh, ww in ((24, 18, 13), (14, 16, 10.5), (3, 16, 8)):
        k = (yy - y0) / hh; jag = (np.floor(xx) % 4 < 2) * 1.6; ins = (k > 0) & (yy + jag < y0 + hh) & (np.abs(xx - 15) < ww * np.clip(k, 0, 1) ** .8 + .4)
        v = .72 - (xx - 15) / ww * .26 - k * .38 + (gr - .5) * .5; lit[ins] = v[ins]; m |= ins
    c = blank(30, 48); c[..., :3] = ramp(np.clip(lit, 0, .999), L2); c[..., 3] = m * 255
    if snow: c[m & ~np.roll(m, 2, 0), :3] = 255
    paste(a, c, 0, 0); P['pine'] = rim(a)
    a = blank(22, 18); paste(a, crown(22, 18, [(7, 10, 5.5), (15, 10, 5.5), (11, 7, 5.5)], L2, 4, snow), 0, 0); 
    for x, y in ((6, 7), (14, 6), (11, 12), (17, 11)):
        if a[y, x, 3]: a[y, x, :3] = hx(fl); a[y, x - 1, :3] = hx(fl)
    P['bush'] = rim(a)
    # bamboo
    a = blank(24, 48); B = [L2[1], L2[3], L2[4]]
    for x, y0 in ((6, 8), (11, 2), (16, 6)):
        for y in range(y0, 46):
            a[y, x] = (*B[2], 255); a[y, x + 1] = (*B[1], 255); a[y, x + 2] = (*B[0], 255)
            if (y + x) % 7 == 0: a[y, x:x + 3] = (*L2[0], 255)
    rr = rng(12)
    for _ in range(17):
        x, y = rr.integers(2, 20), rr.integers(4, 30); s = 1 if rr.random() > .5 else -1
        for k in range(5):
            xx_, yy_ = x + s * k, y + k // 2
            if 1 <= xx_ < 23: a[yy_, xx_] = (*L2[2 + (k < 2)], 255); 
            if 1 <= xx_ < 23 and k in (1, 2): a[yy_ + 1, xx_] = (*L2[1], 255)
    P['bamboo'] = rim(a)
    S = [hx('#4c4a5e'), hx('#6c6a80'), hx('#9290a4'), hx('#bcbac8'), hx('#e6e4ec')]
    if name == 'xichviem': S = [hx('#33222c'), hx('#50353c'), hx('#73504c'), hx('#a0705a'), hx('#ff9a42')]
    if name == 'loivan': S = [hx('#2c2450'), hx('#453a78'), hx('#6a5ca8'), hx('#a08ee0'), hx('#e8d8ff')]
    if name == 'hannguyet': S = [hx('#24345c'), hx('#3a5284'), hx('#5c7cb0'), hx('#90b4dc'), hx('#dcf0ff')]
    def rock(w, h, seed, balls):
        b = crown(w, h, balls, S, seed, snow); return rim(b)
    P['rock'] = rock(18, 16, 31, [(6, 9, 5), (12, 10, 4.5), (9, 7, 4.5)]); P['boulder'] = rock(32, 28, 33, [(10, 17, 8.5), (22, 18, 8), (16, 11, 8.5), (16, 19, 8)])
    a = blank(18, 16); yy, xx = np.mgrid[0:16, 0:18] + .5
    e = ((xx - 9) / 6) ** 2 + ((yy - 6) / 3.6) ** 2; rect(a, 3, 6, 15, 12, BARK[1]); a[12, 4:14] = (*BARK[0], 255); a[12, 2:4] = a[12, 14:16] = (*BARK[1], 255)
    for x in (5, 8, 12): a[8:12, x] = (*BARK[0], 255)
    a[e < 1] = (*hx('#d6a873'), 255); a[(e < .62) & (e > .36)] = (*hx('#b17f54'), 255); a[e < .1] = (*hx('#b17f54'), 255); P['stump'] = rim(a)
    a = blank(16, 14); rr = rng(3)
    for x, h_, s in ((3, 6, -1), (5, 9, 0), (8, 11, 0), (10, 8, 1), (12, 6, 1)):
        for k in range(h_): a[12 - k, int(np.clip(x + s * (k // 3), 1, 14))] = (*L2[1 + (k > 2) + (k > h_ - 3)], 255)
    P['weed'] = rim(a)
    pack('things_' + name, P)
def pack(name, P, W=240):
    x = y = mh = 0; pos = {}
    for k, a in P.items():
        h, w = a.shape[:2]
        if x + w > W: x = 0; y += mh; mh = 0
        pos[k] = [x, y, w, h]; x += w; mh = max(mh, h)
    s = blank(W, y + mh)
    for k, a in P.items(): x, y, w, h = pos[k]; s[y:y + h, x:x + w] = a
    img(s).save(f'{OUT}/{name}.png', optimize=True); META[name.split('_')[0]] = pos

# ---------- buildings
def roof(a, cx, y0, h, half, lift, cols, step=4):
    """A hall roof: narrow ridge, wide eaves that turn up at both ends, round tiles in columns."""
    for x in range(cx - half, cx + half):
        u = abs(x + .5 - cx) / half; up = lift * u ** 3; top = y0 + max(0, (u - .62) / .38) ** 1.3 * h * .8; bot = y0 + h - up
        top = min(top - up * .5, bot - 2)
        for y in range(int(round(top)), int(round(bot))):
            k = (y - y0) / h; t = (x - cx) % step; c = 2 if t == 1 else 1 if t in (0, 2) else 0
            if (y - y0) % 5 == 4 and c: c -= 1
            if k < .25 and c < 2 and t != 3: c += 1
            a[y, x] = (*cols[c + 1 if c < 3 else 3], 255)
        b = int(round(bot)); a[b - 1, x] = (*cols[4], 255); a[b, x] = (*cols[0], 255)
    rect(a, cx - int(half * .62), y0 - 2, cx + int(half * .62), y0 + 1, cols[4]); rect(a, cx - int(half * .62), y0, cx + int(half * .62), y0 + 1, cols[1])
    for s in (-1, 1):
        x = cx + s * int(half * .62) - (1 if s < 0 else 0); a[y0 - 4:y0, x] = (*cols[4], 255); a[y0 - 5, x + s] = (*cols[4], 255)
def build():
    P = {}; TEAL = [hx(c) for c in ('#1a2f48', '#234a63', '#2f6a80', '#4b93a0', '#e9c46a')]; RED = [hx(c) for c in ('#3f1524', '#7a2230', '#a8343a', '#d25b4a', '#f2c860')]
    WALL, SH, WOOD, WD = hx('#f4e7cd'), hx('#d9c3a0'), hx('#8a4a34'), hx('#5c2d2a')
    def hall():
        a = blank(84, 78); cx = 42
        rect(a, 10, 66, 74, 74, hx('#a9a5b4')); rect(a, 10, 66, 74, 68, hx('#d3d0da')); rect(a, 10, 72, 74, 74, hx('#7e7a90'))
        for x in range(14, 74, 10): rect(a, x, 68, x + 1, 74, hx('#8d899c'))
        rect(a, 14, 38, 70, 66, WALL); rect(a, 14, 38, 70, 43, SH); rect(a, 14, 62, 70, 66, hx('#b98d62'))
        for x in (14, 31, 50, 67): rect(a, x, 38, x + 3, 66, WOOD); rect(a, x, 38, x + 1, 66, hx('#b0654a')); rect(a, x + 2, 38, x + 3, 66, WD)
        rect(a, 34, 46, 50, 66, WD); rect(a, 35, 47, 41, 66, hx('#a8603f')); rect(a, 43, 47, 49, 66, hx('#a8603f'))
        for x in (35, 43):
            rect(a, x + 1, 49, x + 5, 56, hx('#ffe9a8')); rect(a, x + 3, 49, x + 4, 56, hx('#a8603f')); rect(a, x + 1, 52, x + 5, 53, hx('#a8603f'))
        rect(a, 40, 58, 41, 60, hx('#f2c860')); rect(a, 43, 58, 44, 60, hx('#f2c860'))
        yy, xx = np.mgrid[0:78, 0:84] + .5
        for wx in (24, 60):
            d = np.hypot(xx - wx, yy - 52); a[d < 6.3] = (*WD, 255); a[d < 5.2] = (*hx('#ffe08a'), 255); a[(d < 5.2) & ((np.abs(xx - wx) % 3.2 < 1) | (np.abs(yy - 52) % 4 < 1))] = (*hx('#c08a4a'), 255)
        rect(a, 34, 68, 50, 76, hx('#c6c2d0')); rect(a, 34, 70, 50, 71, hx('#8d899c')); rect(a, 34, 73, 50, 74, hx('#8d899c'))
        roof(a, cx, 16, 24, 40, 6, TEAL); rect(a, 26, 42, 58, 45, hx('#c8503f'))
        for x in (30, 54): a[43:50, x] = (*hx('#7a2230'), 255); yy0 = 46; rect(a, x - 2, yy0, x + 3, yy0 + 5, hx('#e8483c')); rect(a, x - 1, yy0 + 1, x + 1, yy0 + 4, hx('#ffb054')); a[yy0 + 5:yy0 + 8, x] = (*hx('#f2c860'), 255)
        roof(a, cx, 5, 12, 20, 4, TEAL); return rim(a)
    P['house'] = hall()
    a = blank(60, 62)
    for x in (10, 45):
        rect(a, x, 22, x + 5, 58, hx('#c23f3a')); rect(a, x, 22, x + 1, 58, hx('#ec6c55')); rect(a, x + 4, 22, x + 5, 58, hx('#7a2230')); rect(a, x - 2, 54, x + 7, 60, hx('#a9a5b4')); rect(a, x - 2, 54, x + 7, 55, hx('#dcd9e2'))
    rect(a, 7, 22, 53, 26, hx('#2f6a80')); rect(a, 7, 22, 53, 23, hx('#e9c46a')); rect(a, 10, 29, 50, 31, hx('#a8343a'))
    rect(a, 23, 21, 37, 30, hx('#2a1b3c')); rect(a, 24, 22, 36, 29, hx('#3a2a5c')); 
    for x, y in ((28, 23), (29, 23), (30, 23), (31, 23), (27, 24), (32, 24), (27, 25), (32, 25), (27, 26), (32, 26), (28, 27), (29, 27), (30, 27), (31, 27)): a[y, x] = (*hx('#f2c860'), 255)
    roof(a, 30, 8, 14, 27, 6, TEAL); P['gate'] = rim(a)
    a = blank(46, 44); rect(a, 4, 16, 7, 42, WOOD); rect(a, 39, 16, 42, 42, WOOD); rect(a, 4, 28, 42, 31, hx('#c98f5c')); rect(a, 4, 31, 42, 41, hx('#9a5f3e')); rect(a, 4, 40, 42, 42, WD)
    for x in range(8, 40, 6): rect(a, x, 32, x + 1, 40, hx('#7a4630'))
    for x in range(1, 45):
        s = (x // 5) % 2; b = 17 + (2 if x % 5 in (1, 2, 3) else 1)
        for y in range(5, b): a[y, x] = (*(hx('#e8554a') if s else hx('#fbeed2')), 255) if y < b - 3 else (*(hx('#b83a3c') if s else hx('#dcc7a0')), 255)
    rect(a, 2, 3, 44, 5, hx('#8a4a34'))
    for x, c in ((10, '#63b255'), (16, '#ff8a5c'), (22, '#a46ce0'), (29, '#ffd35e'), (35, '#5ab4ff')): rect(a, x, 24, x + 4, 28, hx(c)); rect(a, x, 24, x + 2, 25, (255, 255, 255))
    P['stall'] = rim(a)
    a = blank(24, 20); rect(a, 2, 7, 22, 18, hx('#a8663f')); rect(a, 2, 3, 22, 8, hx('#c98450')); rect(a, 2, 3, 22, 4, hx('#e8ad72')); rect(a, 2, 16, 22, 18, hx('#7a4630'))
    for x in (4, 18): rect(a, x, 3, x + 2, 18, hx('#f2c860'))
    rect(a, 10, 6, 14, 11, hx('#f2c860')); rect(a, 11, 8, 13, 10, WD); rect(a, 2, 8, 22, 9, WD); P['chest'] = rim(a)
    a = blank(16, 26); rect(a, 6, 11, 10, 21, hx('#8a87a0')); rect(a, 6, 11, 7, 21, hx('#b9b6c6')); rect(a, 3, 21, 13, 24, hx('#8a87a0')); rect(a, 3, 21, 13, 22, hx('#c8c5d2')); rect(a, 4, 6, 12, 12, hx('#6d6a82')); rect(a, 5, 7, 11, 11, hx('#ffdf80')); rect(a, 2, 4, 14, 6, hx('#a9a6b8')); rect(a, 4, 2, 12, 4, hx('#c8c5d2')); rect(a, 7, 1, 9, 2, hx('#c8c5d2')); P['lantern'] = rim(a)
    a = blank(16, 16); rect(a, 6, 2, 10, 14, hx('#b07a4e')); rect(a, 6, 2, 7, 14, hx('#d39f6c')); rect(a, 9, 2, 10, 14, hx('#7e5236')); P['post'] = rim(a)
    a = blank(16, 16); rect(a, 0, 5, 16, 7, hx('#c08a5a')); rect(a, 0, 7, 16, 8, hx('#7e5236')); rect(a, 0, 10, 16, 12, hx('#c08a5a')); rect(a, 0, 12, 16, 13, hx('#7e5236')); P['rail'] = a
    a = blank(30, 14); rect(a, 2, 4, 28, 12, hx('#8a5638')); rect(a, 2, 4, 28, 5, hx('#c08a5a')); rect(a, 4, 5, 26, 8, hx('#7cc75f')); rect(a, 6, 5, 9, 6, hx('#b6e069')); rect(a, 15, 6, 19, 7, hx('#b6e069')); P['trough'] = rim(a)
    a = blank(18, 12); yy, xx = np.mgrid[0:12, 0:18] + .5; e = ((xx - 9) / 7.4) ** 2 + ((yy - 6) / 4.2) ** 2; a[e < 1] = (*hx('#3f9a5c'), 255); a[(e < .55) & (yy < 6)] = (*hx('#63bb6c'), 255); a[(xx > 9) & (np.abs(yy - 6) < .6) & (e < 1)] = 0; P['pad'] = rim(a, hx('#1d5a58'))
    a = blank(18, 14); F = [hx('#e86a9a'), hx('#ff9cc0'), hx('#ffd6e4')]
    for cx, c in ((4, 0), (14, 0), (6, 1), (12, 1), (9, 2)):
        d = ((np.mgrid[0:14, 0:18][1] + .5 - cx) / 2.6) ** 2 + ((np.mgrid[0:14, 0:18][0] + .5 - 7) / 4.6) ** 2; a[d < 1] = (*F[c], 255)
    rect(a, 8, 5, 10, 7, hx('#ffe27a')); P['lotus'] = rim(a)
    a = blank(20, 20); rect(a, 8, 9, 11, 18, hx('#8a5638')); rect(a, 2, 3, 18, 11, hx('#c98f5c')); rect(a, 2, 3, 18, 4, hx('#e8b580')); rect(a, 2, 10, 18, 11, hx('#8a5638')); rect(a, 5, 6, 15, 7, WD); rect(a, 5, 8, 12, 9, WD); P['sign'] = rim(a)
    a = blank(28, 26); C = [hx('#3a7ad0'), hx('#62b0f0'), hx('#a8e4ff'), hx('#ffffff')]
    for cx, top, w in ((8, 9, 4), (20, 11, 4), (14, 2, 5)):
        for y in range(top, 24):
            k = min(1, (y - top + 1) / 5); hw = w * k
            for x in range(int(cx - hw), int(cx + hw) + 1): a[y, x] = (*C[3 if x < cx - hw * .5 and y < 14 else 2 if x < cx else 1 if x < cx + hw * .6 else 0], 255)
    P['crystal'] = rim(a); pack('build', P)

# ---------- the people: 16 x 24, three sides, four poses (stand, left foot, right foot, swing)
HEAD = {
'd': ["......orro......", ".....ohhHo......", "....oohhhhoo....", "...ohHHhhhhho...", "..ohHHhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhshhshhho..", "..ohhssssssSho..", "..ohsessssesho..", "..ohsessssesho..", "...osspsspSSo...", "....osssssso...."],
'u': ["......orro......", ".....ohhHo......", "....orrrrroo....", "...ohHHhhhhho...", "..ohHHhhhhhhho..", "..ohHhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "...ohhhhhhhho...", "...oohhhhhhoo...", "....oohhhhoo...."],
'r': [".....orro.......", "....ohhHo.......", "...oohhhhooo....", "..ohHHhhhhhho...", "..ohHhhhhhhhho..", ".ohhhhhhhhhhho..", ".ohhhhhhhshhso..", ".ohhhhsssssssso.", ".ohhhssssesseo..", "..ohhsSssesseo..", "...ohssssspso...", "...oossssssoo..."]}
BODY = {
'd': (["...oowcssCwoo...", "..oWwwwccwwwWo..", "..oWowwccwwoWo..", "..ososbbbbsoso..", "...oowwwwwwoo...", "....oWwwwwWo....", "....oWWwwWWo...."],
      [["....okko.okko..."[:16], "................"], ["....okko.owWo...", ".....oo.......oo"[:12] + "...."], ["....oWwo.okko...", ".........oo....."]]),
'u': (["...oowwwwwwoo...", "..oWwwwwwwwwWo..", "..oWowwwwwwoWo..", "..osoobbbboo so.".replace(' ', ''), "...oowwwwwwoo...", "....oWwwwwWo....", "....oWWwwWWo...."],
      [["....okko.okko...", "................"], ["....okko.owWo...", ".....oo........."], ["....oWwo.okko...", ".........oo....."]]),
'r': (["....oowwcco.....", "....oWwwwco.....", "....owWWwwo.....", "....obosbbo.....", "....owwoowo.....", "....oWwwwwwo....", "...oWWWwwwwo...."],
      [["....okkkokko....", "................"], ["...okko.okko....", "...oo....ookk..."[:9] + "......."], ["....oWokkkoo....", ".....ookk......."]]),
}
SWING = {
'd': ["...oowcssCwoo...", "..oWwwwccwwwWo..", "..ossoowwoosso..", "...oossoossoo...", "....obbssbbo....", "....oWwssWwo....", "....oWWwwWWo...."],
'u': ["..ososwwwwsoso..", "..oWwwwwwwwwWo..", "...ooWwwwwWoo...", "....obbbbbbo....", "....owwwwwwo....", "....oWwwwwWo....", "....oWWwwWWo...."],
'r': ["....oowwcco.....", "....oWwwwwooooo.", "....owwwwwwwsso.", "....obbbbboooo..", "....owwwwwo.....", "....oWwwwwwo....", "...oWWWwwwwo...."]}
def person(pal, long=False, hat=False):
    frames = []
    for d in 'dur':
        for pose in range(4):
            head = list(HEAD[d]); body, legs = BODY[d]; body = list(SWING[d] if pose == 3 else body); lg = legs[pose % 3]
            bob = 1 if pose in (1, 2) else 0
            rows = head + body; a = blank(18, 26)
            def put(rs, y0):
                for y, r in enumerate(rs):
                    for x, ch in enumerate((r + '.' * 16)[:16]):
                        if ch != '.' and 0 <= y0 + y < 26: a[y0 + y, x + 1] = (*pal.get(ch, INK), 255)
            put(lg, 22); put(rows, 3 - bob)
            if pose in (1, 2): put([body[-1]], 21)
            if long:   # hair that falls past the shoulders
                hh, H2 = (*pal['h'], 255), (*pal['H'], 255); o = (*INK, 255); y = 14 - bob
                if d == 'd':
                    for s in (3, 14): a[y - 2:y + 4, s] = hh; a[y + 4, s] = o
                    for s in (2, 15): a[y - 2:y + 4, s] = o
                elif d == 'u':
                    a[y:y + 5, 5:13] = hh; a[y:y + 4, 6] = H2; a[y + 5, 6:12] = o; a[y:y + 5, 4] = a[y:y + 5, 13] = o
                else:
                    a[y:y + 5, 3:6] = hh; a[y:y + 3, 4] = H2; a[y + 5, 3:6] = o; a[y:y + 5, 2] = o
            if hat:
                S1, S2, S3 = (*hx('#f0d08a'), 255), (*hx('#cfa35c'), 255), (*hx('#a87c40'), 255); y = 6 - bob
                a[0:y + 1] = 0
                for k, (x0, x1) in enumerate(((7, 11), (6, 12), (4, 14), (2, 16), (0, 18))): a[y - 3 + k, x0:x1] = S1 if k < 2 else S2; a[y - 3 + k, x0:x0 + 2] = S1; a[y - 3 + k, x1 - 1] = S3
                a[y + 2, 1:17] = S3
            frames.append(a)
    return np.concatenate(frames, 1)
def heroes():
    K = lambda **k: {c: hx(v) for c, v in k.items()}
    boy = K(o='#22162e', h='#33263f', H='#5c4a72', r='#e8483c', s='#ffdcb8', S='#eab48c', e='#2a1b3c', p='#f4a68c', w='#eaf4fb', W='#a9c8de', c='#4aa6a8', C='#4aa6a8', b='#2f6f8a', k='#3c2a3c')
    girl = {**boy, **K(h='#4a2838', H='#7c4a5c', r='#ffb0cc', w='#ffe6ee', W='#eda3bd', c='#d85a8a', C='#d85a8a', b='#a8406e', p='#ff9a9a')}
    sell = {**boy, **K(h='#5a5260', H='#8a8292', w='#e0b25c', W='#b07f3a', c='#7a3a2a', C='#7a3a2a', b='#7a3a2a')}
    img(np.concatenate([person(boy), person(girl, long=True), person(sell, hat=True)], 0)).save(f'{OUT}/hero.png', optimize=True)

# ---------- spirit herbs: four stages each (seed, sprout, leaves, ripe), 16 x 24, standing on the lower edge
HERBS = ['thanhlinh', 'camlo', 'xichviem', 'kimlien', 'linhchi', 'nhansam', 'tuyetlien', 'bangtam', 'tuvan', 'uminh']
def herbs():
    LE = [hx('#1f5a3c'), hx('#37894a'), hx('#66b85a'), hx('#b4e27a')]; cells = []
    def line(a, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1): a[round(y0 + (y1 - y0) * i / n), round(x0 + (x1 - x0) * i / n)] = (*c, 255)
    def ell(a, cx, cy, rx, ry, c, hi=None):
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] + .5; d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2; a[d <= 1] = (*c, 255)
        if hi: a[(((xx - cx + rx * .3) / (rx * .55)) ** 2 + ((yy - cy + ry * .35) / (ry * .5)) ** 2) <= 1] = (*hi, 255)
    def leaf(a, x, y, s, n=5, c=LE):
        for k in range(n): yy = y - int(round(math.sin(k / n * 2.4) * 2.4)); a[yy, x + s * k] = (*c[2], 255); a[yy + 1, x + s * k] = (*c[1], 255)
        a[y - int(round(math.sin(.48) * 2.4)), x + s] = (*c[3], 255)
    for hid in HERBS:
        T = {'tuyetlien': [hx('#2c6a80'), hx('#4c9ab0'), hx('#86cad4'), hx('#d8f6f4')], 'bangtam': [hx('#2a5fa0'), hx('#4a90d0'), hx('#8cc8f0'), hx('#e4f8ff')], 'tuvan': [hx('#3c2a6a'), hx('#6444a0'), hx('#9468d0'), hx('#d0a8f8')], 'uminh': [hx('#1e2450'), hx('#34407c'), hx('#5668b0'), hx('#98a8e8')]}.get(hid, LE)
        for st in range(4):
            a = blank(18, 26)
            if st == 0:
                for x, y in ((5, 21), (9, 19), (12, 22)): ell(a, x, y, 1.6, 1.3, hx('#e8cf98'))
            elif st == 1: line(a, 9, 22, 9, 18, T[1]); leaf(a, 9, 18, 1, 4, T); leaf(a, 8, 18, -1, 4, T)
            elif st == 2: line(a, 9, 23, 9, 13, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T); leaf(a, 9, 15, 1, 5, T); leaf(a, 8, 15, -1, 5, T)
            else:
                if hid == 'thanhlinh':
                    for x, h, s in ((9, 19, 0), (7, 15, -1), (11, 16, 1), (5, 11, -1), (13, 11, 1)):
                        for k in range(h): xx = x + s * (k * k // 70 if s else 0); a[23 - k, int(np.clip(xx, 1, 16))] = (*T[1 + (k > 5) + (k > h - 5)], 255); a[23 - k, int(np.clip(xx + 1, 1, 16))] = (*T[0 + (k > 5) + (k > h - 5)], 255)
                    for x, y in ((9, 4), (5, 9), (13, 8)): ell(a, x, y, 1.6, 1.6, hx('#d8fff0'))
                elif hid == 'camlo':
                    line(a, 9, 23, 9, 12, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T)
                    for k in range(6): an = k * math.pi / 3 + .3; ell(a, 9 + math.cos(an) * 3.8, 8 + math.sin(an) * 3.8, 2.4, 2.4, hx('#ff9a5c'), hx('#ffd0a0'))
                    ell(a, 9, 8, 2.3, 2.3, hx('#ffe878'), hx('#fff8d0'))
                elif hid == 'xichviem':
                    ell(a, 9, 15, 7, 7, T[1], T[2]); ell(a, 6, 18, 4.5, 4.5, T[0], T[1]); line(a, 9, 23, 9, 20, hx('#6b4234'))
                    for x, y in ((5, 12), (11, 10), (13, 16), (7, 18), (9, 14)): ell(a, x, y, 2., 2., hx('#e8402c'), hx('#ffc080'))
                elif hid == 'kimlien':
                    leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T); line(a, 9, 22, 9, 15, T[1])
                    for x, c in ((3.5, '#d88a1c'), (14.5, '#d88a1c'), (6, '#f2b632'), (12, '#f2b632'), (9, '#ffe27a')): ell(a, x, 11, 2.8, 5.6, hx(c))
                    ell(a, 9, 10, 1.4, 3, hx('#fffbe0'))
                elif hid == 'linhchi':
                    for x, y, r in ((9, 10, 6.6), (4.5, 17, 3.6), (13.5, 18, 3.4)):
                        line(a, int(x), int(y), int(x), 23, hx('#a8663f')); line(a, int(x) + 1, int(y), int(x) + 1, 23, hx('#7a4630')); ell(a, x, y, r, r * .55, hx('#8e2a2c')); ell(a, x, y - 1, r * .88, r * .42, hx('#d2503c'), hx('#ffb07a')); 
                elif hid == 'nhansam':
                    ell(a, 9, 19, 3.6, 4, hx('#e2b06c'), hx('#fbe0a8')); line(a, 7, 22, 4, 24, hx('#c48c4c')); line(a, 11, 22, 14, 24, hx('#c48c4c')); line(a, 9, 15, 9, 10, T[1]); leaf(a, 9, 11, 1, 6, T); leaf(a, 8, 11, -1, 6, T); ell(a, 9, 5, 3.2, 2.6, hx('#d8343c'), hx('#ff9a8c')); a[18, 8] = a[18, 10] = (*hx('#5c3420'), 255)
                elif hid == 'tuyetlien':
                    leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T)
                    for k in range(8): an = k * math.pi / 4; ell(a, 9 + math.cos(an) * 4.6, 12 + math.sin(an) * 4., 2.6, 2.6, hx('#b8d8f4'))
                    for k in range(6): an = k * math.pi / 3 + .4; ell(a, 9 + math.cos(an) * 2.6, 11 + math.sin(an) * 2.4, 2.2, 2.2, hx('#ffffff'))
                    ell(a, 9, 11, 1.6, 1.6, hx('#ffe98a'))
                elif hid == 'bangtam':
                    for x, top, w in ((9, 3, 2.6), (4, 11, 2), (14, 9, 2.1)):
                        for y in range(top, 24):
                            hw = w * min(1, (y - top + 1) / 4)
                            for xx in range(int(round(x - hw)), int(round(x + hw)) + 1): a[y, int(np.clip(xx, 1, 16))] = (*T[3 if xx < x - hw * .4 else 2 if xx <= x else 1], 255)
                elif hid == 'tuvan':
                    line(a, 9, 23, 9, 6, T[1]); line(a, 9, 16, 4, 10, T[1]); line(a, 9, 14, 14, 9, T[1])
                    for x, y in ((9, 4), (9, 8), (4, 8), (14, 7), (6, 13), (12, 13)): ell(a, x, y, 2.6, 2.4, hx('#9a58e0'), hx('#e6c0ff'))
                else:
                    line(a, 9, 23, 9, 13, T[1]); leaf(a, 9, 21, 1, 7, T); leaf(a, 8, 21, -1, 7, T)
                    for k in range(7): an = -math.pi + k * math.pi / 6; ell(a, 9 + math.cos(an) * 4.4, 11 + math.sin(an) * 5, 2., 2.8, hx('#4636a8') if k % 2 else hx('#6a5ce0'))
                    ell(a, 9, 10, 2.4, 3, hx('#7ae8ff'), hx('#ffffff'))
            cells.append(rim(a))
    img(np.concatenate([np.concatenate(cells[i * 4:i * 4 + 4], 1) for i in range(len(HERBS))], 0)).save(f'{OUT}/herbs.png', optimize=True); META['herbs'] = HERBS

# ---------- items: 20 x 20 icons, one default picture for each kind
def items():
    I = {}
    yy, xx = np.mgrid[0:20, 0:20] + .5
    for k, (d, m, l, w) in {'kim': ('#a8802a', '#e9c84a', '#fff0a0', '#ffffff'), 'moc': ('#1f6a44', '#43b268', '#a4ec9c', '#f0ffe8'), 'thuy': ('#1f5aa8', '#4aa0f0', '#a4dcff', '#ffffff'), 'hoa': ('#a02a1c', '#f05a2c', '#ffb060', '#fff4c8'),
                            'tho': ('#6a4426', '#b07c46', '#e2b880', '#fff0d4'), 'loi': ('#4a2a98', '#8a5cf0', '#ccb0ff', '#ffffff'), 'am': ('#1c1e50', '#4648a8', '#8c90f0', '#e0e4ff'), 'duong': ('#c87a1c', '#ffc040', '#fff0a0', '#ffffff')}.items():
        a = blank(20, 20); body_ = (np.abs(xx - 10) < 6) & (np.abs(xx - 10) * .9 + np.abs(yy - 10) < 8.2); a[body_] = (*hx(m), 255); a[body_ & (xx < 8)] = (*hx(l), 255); a[body_ & (xx > 12.5)] = (*hx(d), 255)
        a[body_ & (yy < 7.5) & (np.abs(xx - 10) < 7.5 - yy * .2) & (xx + yy < 15)] = (*hx(w), 255); a[body_ & (yy > 14)] = (*hx(d), 255); I[k] = rim(a)
    for k, (c, e, t) in {'phu0': ('#ffe08a', '#d8a63c', '#d8403c'), 'phu1': ('#bfe4ff', '#6aa4dc', '#2c4ca0'), 'phu2': ('#ffb0a0', '#e0503c', '#7a1c2c')}.items():
        a = blank(20, 20); rect(a, 5, 2, 15, 18, hx(c)); rect(a, 14, 2, 15, 18, hx(e)); rect(a, 5, 17, 15, 18, hx(e)); rect(a, 5, 2, 15, 4, hx(e))
        for x, y in ((9, 5), (10, 5), (7, 7), (8, 7), (9, 7), (10, 7), (11, 7), (12, 7), (9, 8), (8, 9), (11, 9), (7, 10), (8, 10), (9, 10), (10, 10), (11, 10), (12, 10), (10, 11), (9, 12), (8, 13), (9, 13), (10, 13), (11, 13), (11, 14), (9, 15), (10, 15)): a[y, x] = (*hx(t), 255)
        I[k] = rim(a)
    a = blank(20, 20); c = np.hypot(xx - 10, yy - 10); a[c < 6.6] = (*hx('#d8343c'), 255); a[(c < 6.6) & (xx + yy > 23.5)] = (*hx('#8e1c34'), 255); a[(c < 6.6) & (xx + yy < 16)] = (*hx('#ff7a70'), 255); a[np.hypot(xx - 7.5, yy - 7.5) < 1.5] = (255, 255, 255, 255); a[(np.abs(c - 4) < .5) & (xx + yy > 18)] = (*hx('#f2c860'), 255); I['dan'] = rim(a)
    WO, WH, ST, SH, SD = hx('#a8663f'), hx('#d39f6c'), hx('#c8d4e0'), hx('#ffffff'), hx('#7e8ca4')
    def diag(a, x0, y0, n, c1, c2):
        for k in range(n): a[y0 - k, x0 + k] = (*c1, 255); a[y0 - k, x0 + k + 1] = (*c2, 255)
    a = blank(20, 20); diag(a, 3, 17, 12, WH, WO); 
    for k in range(7): a[3 + k, 11 + k:14 + k] = (*ST, 255); a[3 + k, 13 + k] = (*SD, 255)
    a[3, 11] = (*SH, 255); I['cuoc'] = rim(a)
    a = blank(20, 20); rect(a, 5, 8, 14, 17, hx('#4a93c8')); rect(a, 5, 8, 7, 17, hx('#8cc8ec')); rect(a, 12, 8, 14, 17, hx('#2f6a9a')); rect(a, 5, 8, 14, 9, hx('#c4e6f8'))
    for k in range(5): a[13 - k, 14 + min(k, 3)] = (*hx('#4a93c8'), 255); a[14 - k, 14 + min(k, 3)] = (*hx('#2f6a9a'), 255)
    rect(a, 16, 7, 19, 9, hx('#8cc8ec')); rect(a, 6, 4, 13, 5, WO); rect(a, 6, 4, 7, 8, WO); rect(a, 12, 4, 13, 8, WO); I['binh'] = rim(a)
    a = blank(20, 20); diag(a, 6, 13, 10, SH, ST); 
    for k in range(9): a[14 - k, 7 + k + (k > 0)] = (*SD, 255)
    for k in range(5): a[11 + k, 3 + k] = (*hx('#f2c860'), 255); a[11 + k, 4 + k] = (*hx('#c8922e'), 255)
    diag(a, 2, 17, 3, hx('#a8343a'), hx('#7a2230')); I['kiem'] = rim(a)
    a = blank(20, 20); yy, xx = np.mgrid[0:20, 0:20] + .5
    b = ((xx - 10) / 6.4) ** 2 + ((yy - 12.5) / 5.6) ** 2; a[b < 1] = (*hx('#c99a62'), 255); a[(b < 1) & (xx < 8)] = (*hx('#e8c48c'), 255); a[(b < 1) & (xx > 13.5)] = (*hx('#9a6c40'), 255); rect(a, 7, 4, 13, 7, hx('#e8c48c')); rect(a, 6, 7, 14, 8, hx('#d8483c')); rect(a, 9, 11, 11, 15, hx('#4f9a4c')); rect(a, 8, 11, 12, 12, hx('#7cc75f')); I['hat'] = rim(a)
    a = blank(20, 20); c = np.hypot(xx - 10, yy - 10); a[c < 7] = (*hx('#f2b632'), 255); a[(c < 7) & (xx + yy > 24)] = (*hx('#c07e1c'), 255); a[(c < 7) & (xx + yy < 15)] = (*hx('#ffe48a'), 255); rect(a, 8, 8, 12, 12, hx('#8a5414')); I['vang'] = rim(a)
    a = blank(20, 20); 
    for y0, x0 in ((11, 2), (11, 10), (5, 6)):
        rect(a, x0, y0, x0 + 8, y0 + 6, WO); rect(a, x0, y0, x0 + 8, y0 + 1, WH); rect(a, x0, y0 + 5, x0 + 8, y0 + 6, hx('#7a4630')); rect(a, x0, y0 + 1, x0 + 3, y0 + 5, hx('#ecc594')); rect(a, x0 + 1, y0 + 2, x0 + 2, y0 + 4, WO)
    I['go'] = rim(a)
    a = blank(20, 20); paste(a, crown(20, 20, [(7, 12, 5.5), (13, 12, 5), (10, 8, 5)], [hx(v) for v in ('#4c4a5e', '#6c6a80', '#9290a4', '#bcbac8', '#e6e4ec')], 8), 0, 0); I['da'] = rim(a)
    a = blank(20, 20); H_ = ["..rr...rr..", ".rRRr.rrrr.", "rRRrrrrrrrr", "rRrrrrrrrrr", "rrrrrrrrrrd", ".rrrrrrrrd.", "..rrrrrrd..", "...rrrrd...", "....rrd....", ".....d....."]
    for y, r in enumerate(H_):
        for x, ch in enumerate(r):
            if ch != '.': a[5 + y, 4 + x] = (*{'r': hx('#f0506a'), 'R': hx('#ffc0c8'), 'd': hx('#b02a4c')}[ch], 255)
    I['tim'] = rim(a); k = list(I); img(np.concatenate([I[i] for i in k], 1)).save(f'{OUT}/items.png', optimize=True); META['items'] = k

# ---------- battle effects: the white-on-black pictures of the game, 48 x 48, five steps of light. The game gives them their colours
def fx():
    names = sorted(f[:-5] for f in os.listdir(f'{ART}/fx') if f.endswith('.webp')); cells = []
    for n in names:
        im = Image.open(f'{ART}/fx/{n}.webp').convert('RGB'); a = np.asarray(im).astype(float).max(2); S = max(a.shape); sq = np.zeros((S, S)); y, x = (S - a.shape[0]) // 2, (S - a.shape[1]) // 2; sq[y:y + a.shape[0], x:x + a.shape[1]] = a
        s = np.asarray(Image.fromarray(sq.astype('float32')).resize((48, 48), Image.BOX)); s = np.clip(s / max(np.percentile(s, 99.3), 30), 0, 1) ** .8; lv = np.digitize(s, [.2, .36, .55, .78]); cells.append((lv * 60).astype('uint8'))
    Image.fromarray(np.concatenate(cells, 1)).save(f'{OUT}/fx.png', optimize=True); META['fx'] = names

for k in LOOK: ground(k); things(k)
build(); heroes(); herbs(); items(); fx()
json.dump(META, open(f'{OUT}/scene.json', 'w'), separators=(',', ':'))
