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
META = {}; SIZE = {}

# ---------- the looks: four seasons of the farm, five regions of the forest
LOOK = {
    #            grass: dark, mid, light, tuft          leaves, dark to light                                   second tree                                            flower
    'xuan':    (['#4c9c58', '#69ba5f', '#8bd06a', '#3a8650'], ['#a84e7e', '#cf7098', '#ec98b4', '#fabccd', '#ffe8ee'], ['#1d4a3e', '#2c6b48', '#459150', '#6fb85a', '#a9dc70'], '#ffd0e0'),
    'ha':      (['#3c9150', '#54ab50', '#78c658', '#2e7a48'], ['#1c5138', '#2a7442', '#43994a', '#74bf52', '#b6e069'], ['#17423b', '#245f45', '#38834b', '#5da850', '#94cc5c'], '#ffe066'),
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
def foliage(w, h, blobs, cols, seed, r=(3., 4.6), dens=1.):
    """Leaves as many small lit clumps laid from the back to the front, so a crown has depth and a broken edge. cols: six tones, dark to light."""
    a = blank(w, h); R = rng(seed); yy, xx = np.mgrid[0:h, 0:w] + .5; C = np.array(cols); cl = []
    for bx, by, rx, ry in blobs:
        for _ in range(int(rx * ry * .62 * dens)):
            t, q = R.random() * math.tau, math.sqrt(R.random()); x, y = bx + math.cos(t) * q * rx, by + math.sin(t) * q * ry; cl.append((x, y, R.uniform(*r)))
    x0, x1 = min(b[0] - b[2] for b in blobs), max(b[0] + b[2] for b in blobs); y0, y1 = min(b[1] - b[3] for b in blobs), max(b[1] + b[3] for b in blobs)
    lum = lambda x, y: 1 - ((x - x0) / (x1 - x0) * .32 + (y - y0) / (y1 - y0) * .78)
    for bx, by, rx, ry in blobs: a[((xx - bx) / rx) ** 2 + ((yy - by) / ry) ** 2 < 1] = (*cols[0], 255)
    for x, y, rr in sorted(cl, key=lambda c: lum(c[0], c[1]) + R.random() * .24):
        d = np.hypot(xx - x, (yy - y) * 1.15); k = int(np.clip(round(lum(x, y) * 4.9 + R.uniform(-.5, .4)), 1, 4)); m = d < rr
        a[m, :3] = C[k]; a[m, 3] = 255; lo = m & ((xx - x) * .5 + (yy - y) > rr * .42); a[lo, :3] = C[k - 1]; hi = np.hypot(xx - x + rr * .34, yy - y + rr * .4) < rr * .42; a[hi & m, :3] = C[min(5, k + 1)]
    return a
def six(c):
    """A sixth, deeper tone under the five of a palette."""
    d = tuple(int(v * .68 + o) for v, o in zip(c[0], (4, 2, 14))); return [d, *c]
def bole(a, pts, w0, w1, dark=0):
    """A trunk or branch through the points, round, lit from the left."""
    P = np.array(pts, float); yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] + .5; n = 60
    for i in range(n + 1):
        t = i / n * (len(P) - 1); j = min(int(t), len(P) - 2); c = P[j] + (P[j + 1] - P[j]) * (t - j); w = w0 + (w1 - w0) * i / n; d = np.hypot(xx - c[0], yy - c[1]); m = d < w; u = (xx - c[0]) / max(w, .6)
        for k, lo, hi in ((3, -2, -.45), (2, -.45, .1), (1, .1, .55), (0, .55, 2)): a[m & (u >= lo) & (u < hi)] = (*BARK[max(0, k - dark)], 255)
def things(name):
    g, leaf, leaf2, fl = LOOK[name]; L1, L2 = six([hx(c) for c in leaf]), six([hx(c) for c in leaf2]); G = [hx(c) for c in g]; snow = name == 'dong'; P = {}
    def cap(a, n=2):
        if snow: m = a[..., 3] > 0; a[m & ~np.roll(m, n, 0), :3] = (255, 255, 255); a[m & ~np.roll(m, n + 1, 0) & np.roll(m, n, 0), :3] = (222, 236, 248)
        return a
    # a broad tree
    a = blank(60, 72); bole(a, [(30, 70), (29, 56), (30, 40)], 5, 3.4); bole(a, [(30, 69), (23, 71)], 2.4, 1); bole(a, [(31, 69), (38, 71)], 2.4, 1); bole(a, [(30, 52), (18, 42)], 2, 1.2); bole(a, [(30, 50), (43, 40)], 2, 1.2)
    paste(a, cap(foliage(60, 72, [(17, 33, 13, 11), (43, 33, 13, 11), (30, 40, 15, 9), (30, 21, 18, 15), (20, 20, 11, 10), (41, 21, 11, 10)], L1, 1)), 0, 0); P['tree'] = rim(a)
    a = blank(46, 54); bole(a, [(23, 52), (23, 34)], 3.4, 2.4); paste(a, cap(foliage(46, 54, [(23, 20, 15, 14), (14, 28, 10, 8), (32, 28, 10, 8)], L1, 5)), 0, 0); P['tree2'] = rim(a)
    # a pine in tiers
    a = blank(46, 80); bole(a, [(23, 78), (23, 60)], 3.6, 3); yy, xx = np.mgrid[0:80, 0:46] + .5
    for k, (y0, hh, ww) in enumerate(((44, 27, 20), (31, 24, 17), (18, 22, 13.5), (4, 22, 9.5))):
        gr = noise(rng(30 + k), 80, 46, .8, False); u = (yy - y0) / hh; rag = np.sin(xx * 1.55 + k * 2) * 1.5 + np.abs(xx - 23) / ww * -3.2; m = (u > 0) & (yy < y0 + hh + rag) & (np.abs(xx - 23) < ww * np.clip(u, 0, 1) ** .8 + .7)
        v = 1.02 - u * .78 - (xx - 23) / ww * .2 + (gr - .5) * .62; t = np.clip((v * 6).astype(int), 0, 5); c = blank(46, 80); c[..., :3] = np.array(L2)[t]; c[..., 3] = m * 255; und = m & ~np.roll(m, -3, 0); c[und, :3] = L2[0]; paste(a, cap(c), 0, 0)
    P['pine'] = rim(a)
    # bamboo
    a = blank(40, 74); rr = rng(12)
    for x, y0, b in ((9, 14, .6), (15, 4, -.5), (21, 10, .5), (27, 2, .9), (32, 18, .4)):
        for y in range(y0, 73):
            X = int(x + b * 3 * (1 - (y - y0) / 70) ** 2); n = (y + x * 3) % 11
            a[y, X] = (*L2[5 if n else 2], 255); a[y, X + 1] = (*L2[4 if n else 1], 255); a[y, X + 2] = (*L2[2 if n else 1], 255); 
            if n == 1: a[y, X:X + 3] = (*L2[5], 255)
    for _ in range(46):
        x, y, s = rr.integers(5, 34), rr.integers(3, 44), rr.choice([-1, 1]); k0 = rr.integers(2, 6)
        for k in range(6):
            X, Y = x + s * k, y + k * k // 9
            if 1 <= X < 39: a[Y, X] = (*L2[min(5, k0)], 255)
            if 1 <= X < 39 and 1 <= k <= 3: a[Y + 1, X] = (*L2[k0 - 1], 255)
    P['bamboo'] = rim(cap(a, 1) if snow else a)
    a = blank(30, 24); paste(a, cap(foliage(30, 24, [(9, 14, 7, 7), (21, 14, 7, 7), (15, 10, 8, 7)], L2, 4, (2.4, 3.4))), 0, 0); R = rng(8)
    for _ in range(7):
        x, y = R.integers(5, 25), R.integers(5, 18)
        if a[y, x, 3]: a[y, x] = a[y, x + 1] = a[y + 1, x] = (*hx(fl), 255); a[y, x] = (255, 255, 255, 255)
    P['bush'] = rim(a)
    # low things: flowers, ferns, reeds, mushrooms
    def heads(seed, cs, n=6):
        a = blank(28, 18); R = rng(seed)
        for i in range(n):
            x, y = 4 + i * 20 // max(1, n - 1) + R.integers(-1, 2), R.integers(4, 9); c = hx(cs[i % len(cs)])
            for k in range(y, 16): a[k, x] = (*L2[2], 255)
            a[14, x + 1] = a[13, x - 1] = (*L2[4], 255)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)): a[y + dy, x + dx] = (*c, 255)
            a[y - 1, x - 1] = (*tuple(min(255, v + 40) for v in c), 255); a[y, x] = (255, 240, 160, 255)
        return rim(a, soft=.45)
    P['flowers'] = heads(2, {'dong': ['#9fd4ff', '#ffffff'], 'thu': ['#ff9a4a', '#ffd860', '#e0584a']}.get(name, ['#ff8fb4', '#ffffff', '#ffd860', '#b898ff'])); P['flowers2'] = heads(5, {'dong': ['#ffffff', '#c8b8ff'], 'thu': ['#ffd860', '#c85a8a']}.get(name, ['#8fb8ff', '#ffffff', '#ff9ac0']), 5)
    a = blank(20, 16)
    for s in (-1, 1):
        for q in range(3):
            for k in range(8): x, y = 10 + s * int(k * (.5 + q * .3)), 14 - int(math.sin(k / 8 * 2.3) * (9 - q * 2.4)); a[y, int(np.clip(x, 1, 18))] = (*L2[2 + q], 255); a[min(14, y + 1), int(np.clip(x, 1, 18))] = (*L2[1 + q], 255)
    P['fern'] = rim(a, soft=.4)
    a = blank(16, 12); 
    for x, h_, s in ((4, 6, -1), (6, 8, 0), (8, 9, 0), (10, 7, 0), (12, 5, 1)):
        for k in range(h_): a[10 - k, int(np.clip(x + s * (k // 3), 1, 14))] = (*(G[3] if k < 2 else G[0] if k < 4 else G[2]), 255)
    P['tuft'] = a
    a = blank(18, 36); 
    for x, y0 in ((4, 10), (8, 3), (12, 8), (15, 14)):
        for y in range(y0, 35): a[y, x] = (*L2[3 if y % 7 else 2], 255)
        for y in range(y0, y0 + 7): a[y, x:x + 2] = (*hx('#8a5638'), 255); a[y0, x] = (*hx('#c08a5a'), 255)
    P['reed'] = rim(a)
    # stones
    S = {'xichviem': ['#2a1a24', '#45303a', '#674a4a', '#8f6a5c', '#c0907a'], 'loivan': ['#241e44', '#3a3268', '#584e94', '#8478c4', '#c4baf0'], 'hannguyet': ['#1f2d50', '#324874', '#50709e', '#80a4cc', '#c8e4f8'], 'thankhu': ['#5a4a38', '#84705a', '#ae9a78', '#d4c4a0', '#f4ecd0']}.get(name, ['#454258', '#64627a', '#8a889c', '#b4b2c0', '#e0dee6']); S = [hx(c) for c in S]
    def rock(w, h, seed, parts):
        a = blank(w, h); yy, xx = np.mgrid[0:h, 0:w] + .5; gr = noise(rng(seed), h, w, 1.1, False)
        for x0, x1, top, bot, lean in parts:
            cx = (x0 + x1) / 2; hw = (x1 - x0) / 2; u = np.clip((yy - top) / (bot - top), 0, 1); e = hw * np.clip(u * 2.6, 0, 1) ** .55 * (1 - .1 * (u > .9)); X = xx - cx - lean * (1 - u); m = (yy >= top) & (yy <= bot) & (np.abs(X) < e + (gr - .5) * 2)
            f = X / hw; v = np.where(f + (u - .3) * .35 < -.12, .78, np.where(f < .38, .5, .22)) + (gr - .5) * .3 - u * .16 + (yy < top + 2.5) * .25; a[m, :3] = np.array(S)[np.clip((v * 5).astype(int), 0, 4)[m]]; a[m, 3] = 255
        m = a[..., 3] > 0
        if name in ('xuan', 'ha', 'thanhvan', 'thu'):
            mo = m & ~np.roll(m, 3, 0) & (gr > .42); a[mo, :3] = L2[3]; mo2 = m & ~np.roll(m, 1, 0) & (gr > .42); a[mo2, :3] = L2[4]
        return rim(cap(a))
    P['rock'] = rock(20, 17, 31, [(9, 18, 6, 15, 0), (2, 13, 3, 16, 1)]); P['boulder'] = rock(40, 36, 33, [(20, 38, 12, 33, -1), (2, 20, 15, 34, 1), (9, 30, 2, 34, 0)])
    a = blank(20, 18); rect(a, 4, 7, 16, 14, BARK[1]); rect(a, 4, 7, 6, 14, BARK[2]); rect(a, 13, 7, 16, 14, BARK[0]); rect(a, 2, 13, 6, 15, BARK[1]); rect(a, 14, 13, 18, 15, BARK[0]); yy, xx = np.mgrid[0:18, 0:20] + .5
    e = ((xx - 10) / 6.6) ** 2 + ((yy - 7) / 3.6) ** 2; a[e < 1] = (*hx('#e0b47e'), 255); a[(e < .66) & (e > .4)] = (*hx('#b98553'), 255); a[e < .12] = (*hx('#b98553'), 255); P['stump'] = rim(a)
    a = blank(18, 16); 
    for x, h_, s in ((3, 7, -1), (5, 10, 0), (7, 8, -1), (9, 12, 0), (11, 9, 1), (13, 10, 0), (14, 6, 1)):
        for k in range(h_): a[14 - k, int(np.clip(x + s * (k // 3), 1, 16))] = (*L2[1 + (k > 2) + (k > 5) + (k > h_ - 3)], 255)
    P['weed'] = rim(a, soft=.35)
    # the old peach tree of the farm
    a = blank(112, 118); bole(a, [(54, 115), (48, 96), (57, 80), (54, 62)], 9, 6); bole(a, [(50, 112), (36, 117)], 4, 1.4); bole(a, [(58, 112), (74, 117)], 4, 1.4); bole(a, [(54, 84), (32, 70), (20, 56)], 4, 2); bole(a, [(56, 78), (78, 66), (92, 54)], 4, 2); bole(a, [(56, 66), (66, 48)], 4, 2)
    paste(a, cap(foliage(112, 118, [(24, 52, 20, 13), (88, 50, 20, 13), (56, 58, 24, 11), (38, 34, 24, 18), (74, 32, 24, 18), (56, 22, 24, 17)], L1, 21, (3.6, 5.6), .8)), 0, 0); P['giant'] = rim(a)
    # a pillar of the sky terraces, with a dragon's coil
    a = blank(24, 56); rect(a, 5, 10, 19, 50, S[2]); rect(a, 5, 10, 8, 50, S[3]); rect(a, 8, 10, 9, 50, S[4]); rect(a, 15, 10, 19, 50, S[1]); rect(a, 2, 48, 22, 54, S[2]); rect(a, 2, 48, 22, 49, S[4]); rect(a, 2, 53, 22, 54, S[0]); rect(a, 3, 3, 21, 10, S[3]); rect(a, 3, 3, 21, 4, S[4]); rect(a, 3, 8, 21, 10, S[1])
    for y in range(13, 46):
        x = 12 + math.sin(y / 5.2) * 5.4; c = hx('#f2c860') if math.cos(y / 5.2) > -.2 else S[0]
        for k in (-1, 0, 1): 
            if 5 <= int(x + k) < 19: a[y, int(x + k)] = (*c, 255)
        if y % 4 == 0 and 5 <= int(x + 2) < 19 and math.cos(y / 5.2) > -.2: a[y, int(x + 2)] = (*hx('#fff2b0'), 255)
    P['pillar'] = rim(a); pack('things_' + name, P, 256)
def pack(name, P, W=240):
    x = y = mh = 0; pos = {}
    for k, a in P.items():
        h, w = a.shape[:2]
        if x + w > W: x = 0; y += mh; mh = 0
        pos[k] = [x, y, w, h]; x += w; mh = max(mh, h)
    s = blank(W, y + mh); SIZE[name.split('_')[0]] = [W, y + mh]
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
    P = {}; TEAL = [hx(c) for c in ('#16283f', '#1f4560', '#2e6c86', '#57a5ae', '#f2cf70')]; WALL, SH, WOOD, WD, WL = hx('#fbeed6'), hx('#e0c9a6'), hx('#98523a'), hx('#5c2d2a'), hx('#c67c54')
    ST = [hx(c) for c in ('#6c6a82', '#918fa6', '#b9b7c8', '#dddbe6')]
    def post(a, x, y0, y1, w=5, c=(hx('#d8664e'), hx('#b43e3c'), hx('#7a2230'))): rect(a, x, y0, x + w, y1, c[1]); rect(a, x, y0, x + 1, y1, c[0]); rect(a, x + 1, y0, x + 2, y1, tuple(min(255, v + 34) for v in c[0])); rect(a, x + w - 2, y0, x + w, y1, c[2])
    def steps(a, x0, x1, y0, n=3):
        for k in range(n): rect(a, x0 - k, y0 + k * 4, x1 + k, y0 + k * 4 + 4, ST[1]); rect(a, x0 - k, y0 + k * 4, x1 + k, y0 + k * 4 + 2, ST[3]); rect(a, x0 - k, y0 + k * 4 + 3, x1 + k, y0 + k * 4 + 4, ST[0])
    def lamp(a, x, y): rect(a, x, y - 4, x + 1, y, WD); rect(a, x - 3, y, x + 4, y + 8, hx('#e8483c')); rect(a, x - 2, y + 1, x + 1, y + 7, hx('#ff9a54')); rect(a, x - 1, y + 2, x + 1, y + 5, hx('#ffe08a')); rect(a, x - 2, y - 1, x + 3, y, hx('#f2c860')); rect(a, x - 2, y + 8, x + 3, y + 9, hx('#f2c860')); rect(a, x, y + 9, x + 1, y + 13, hx('#f2c860'))
    def pot(a, x, y, c):
        rect(a, x, y, x + 9, y + 7, hx('#3f7c9a')); rect(a, x, y, x + 9, y + 1, hx('#8cc8dc')); rect(a, x + 1, y + 1, x + 3, y + 6, hx('#64a6c0')); f = foliage(15, 14, [(7.5, 8, 5, 4.6)], six([hx(v) for v in ('#1d4a3e', '#2c6b48', '#459150', '#6fb85a', '#a9dc70')]), x, (1.8, 2.6)); paste(a, f, x - 3, y - 11)
        for dx, dy in ((1, -7), (5, -9), (7, -5), (3, -4)): a[y + dy, x + dx] = (*hx(c), 255); a[y + dy, x + dx + 1] = (255, 244, 230, 255)
    a = blank(146, 136); cx = 73
    rect(a, 12, 116, 134, 128, ST[1]); rect(a, 12, 116, 134, 118, ST[3]); rect(a, 12, 126, 134, 128, ST[0])
    for r_, y in enumerate((118, 122)):
        for x in range(14 + r_ * 6, 134, 12): rect(a, x, y, x + 1, y + 4, ST[0]); rect(a, x + 1, y, x + 2, y + 4, ST[2])
    rect(a, 20, 66, 126, 116, WALL); rect(a, 20, 66, 126, 74, SH); rect(a, 20, 106, 126, 116, hx('#c69a6c')); rect(a, 20, 106, 126, 107, hx('#8a5638')); 
    for x in range(22, 126, 6): rect(a, x, 108, x + 1, 116, hx('#a87a50'))
    for x in (18, 49, 92, 123): post(a, x, 66, 116)
    rect(a, 56, 74, 90, 116, WD); 
    for x in (58, 74):
        rect(a, x, 76, x + 14, 116, hx('#b5694a')); rect(a, x, 76, x + 1, 116, WL); rect(a, x + 2, 79, x + 12, 97, hx('#ffeeb8')); rect(a, x + 2, 79, x + 12, 82, hx('#fff8de')); rect(a, x + 2, 101, x + 12, 113, hx('#96503a')); rect(a, x + 2, 101, x + 12, 102, hx('#7a3c30'))
        for k in range(x + 5, x + 12, 3): rect(a, k, 79, k + 1, 97, hx('#a8603f'))
        for k in (85, 91): rect(a, x + 2, k, x + 12, k + 1, hx('#a8603f'))
    for x in (70, 75): rect(a, x, 98, x + 1, 101, hx('#f2c860'))
    yy, xx = np.mgrid[0:136, 0:146] + .5
    for wx in (36, 110):
        d = np.hypot(xx - wx, yy - 89); a[d < 11.4] = (*WD, 255); a[d < 10.2] = (*WL, 255); a[d < 9] = (*hx('#ffe59a'), 255); a[(d < 9) & (yy < 86)] = (*hx('#fff2c4'), 255); q = (np.abs(xx - wx) < .6) | (np.abs(yy - 89) < .6) | (np.abs(np.abs(xx - wx) + np.abs(yy - 89) - 6) < .7); a[(d < 9) & q] = (*hx('#a8603f'), 255)
    rect(a, 52, 69, 94, 74, hx('#c8503f')); rect(a, 52, 69, 94, 70, hx('#f08a6a')); rect(a, 60, 62, 86, 72, hx('#2a1b3c')); rect(a, 61, 63, 85, 71, hx('#3f2f6a'))
    for k in range(4): rect(a, 64 + k * 5, 65, 67 + k * 5, 69, hx('#f2c860'))
    roof(a, cx, 30, 38, 70, 11, TEAL, 5)
    # the small upper storey
    rect(a, 48, 20, 98, 32, WALL); rect(a, 48, 20, 98, 24, SH)
    for x in (48, 62, 80, 94): rect(a, x, 20, x + 4, 32, WOOD); rect(a, x, 20, x + 1, 32, WL)
    for x in (53, 67, 85): rect(a, x, 25, x + 8, 31, hx('#ffe59a')); rect(a, x + 2, 25, x + 3, 31, WOOD); rect(a, x + 5, 25, x + 6, 31, WOOD)
    roof(a, cx, 6, 18, 38, 7, TEAL, 5); lamp(a, 51, 76); lamp(a, 95, 76); steps(a, 58, 88, 122); pot(a, 22, 112, '#ff8fb4'); pot(a, 40, 113, '#ffd860'); pot(a, 99, 113, '#b898ff'); pot(a, 115, 112, '#ff8fb4'); P['house'] = rim(a)
    # the gate to the sky terraces
    a = blank(92, 96)
    for x in (16, 68): post(a, x, 34, 86, 8); rect(a, x - 3, 82, x + 11, 93, ST[1]); rect(a, x - 3, 82, x + 11, 84, ST[3]); rect(a, x - 3, 91, x + 11, 93, ST[0])
    rect(a, 10, 34, 82, 41, hx('#2e6c86')); rect(a, 10, 34, 82, 36, hx('#57a5ae')); rect(a, 10, 40, 82, 41, hx('#f2c860')); rect(a, 16, 46, 76, 50, hx('#b43e3c')); rect(a, 16, 46, 76, 47, hx('#f08a6a'))
    for x in range(14, 80, 9): rect(a, x, 37, x + 4, 39, hx('#f2c860'))
    rect(a, 34, 33, 58, 47, WD); rect(a, 35, 34, 57, 46, hx('#3f2f6a')); rect(a, 35, 34, 57, 35, hx('#f2c860')); rect(a, 35, 45, 57, 46, hx('#f2c860'))
    yy, xx = np.mgrid[0:96, 0:92] + .5; d = np.hypot(xx - 46, yy - 40); a[(d < 4.2) & (d > 2.4)] = (*hx('#ffe27a'), 255); roof(a, 46, 9, 24, 42, 10, TEAL, 5); lamp(a, 27, 52); lamp(a, 64, 52); P['gate'] = rim(a)
    # the waterside pavilion
    a = blank(84, 92); rect(a, 8, 76, 76, 88, hx('#b5794e')); rect(a, 8, 76, 76, 78, hx('#e0a878')); rect(a, 8, 86, 76, 88, hx('#7a4630'))
    for x in range(12, 76, 8): rect(a, x, 78, x + 1, 86, hx('#8a5638'))
    for x in (26, 54): post(a, x, 42, 70, 4, (hx('#a8483c'), hx('#8a2e30'), hx('#5c1c28')))
    rect(a, 12, 58, 72, 60, hx('#e0a878')); rect(a, 12, 66, 72, 68, hx('#c08a5a'))
    for x in range(15, 72, 5): rect(a, x, 60, x + 1, 68, hx('#a8704a'))
    for x in (11, 68): post(a, x, 40, 78)
    roof(a, 42, 16, 28, 40, 11, TEAL, 5); roof(a, 42, 6, 12, 16, 5, TEAL, 5); rect(a, 41, 0, 43, 6, hx('#f2c860')); P['pavilion'] = rim(a)
    # the cliff with its waterfall (the falling water is drawn by the game between x 84 and x 116)
    a = blank(200, 92); r = rng(5); yy, xx = np.mgrid[0:92, 0:200] + .5; col = nd.gaussian_filter1d(r.random(200), 2.2, mode='wrap'); col = (col - col.min()) / (col.max() - col.min()); n = noise(rng(6), 92, 200, 1.2, False); RK = [hx(c) for c in ('#3c3850', '#565270', '#767290', '#9c98b0', '#c8c4d4')]
    st = np.abs(np.sin(xx * .19 + np.floor(yy / 15) * 2.1)) ; v = .2 + col[xx.astype(int)] * .36 + st * .2 + (n - .5) * .4 - (yy % 15 < 2) * .2 + (yy % 15 > 12) * .12 - (yy > 80) * .16; bot = 88 - (np.sin(xx * .11) * 2); m = (yy > 14 + n * 4) & (yy < bot) & (xx > 2 + n * 3) & (xx < 198 - n * 3); a[m, :3] = np.array(RK)[np.clip((v * 5).astype(int), 0, 4)[m]]; a[m, 3] = 255
    w = (xx > 84) & (xx < 116) & (yy > 10) & m; a[w, :3] = hx('#3a88c4'); GR = [hx(c) for c in ('#3a8650', '#4c9c58', '#69ba5f', '#8bd06a', '#b4e880')]
    f = foliage(200, 92, [(x, 11 + (x * 7 % 5), 9, 8) for x in range(8, 84, 11)] + [(x, 11 + (x * 7 % 5), 9, 8) for x in range(124, 196, 11)], six(GR), 9, (2.6, 4)); paste(a, f, 0, 0)
    for x in list(range(6, 82, 9)) + list(range(120, 196, 9)):
        for k in range(r.integers(4, 18)): a[18 + k, min(197, x + (k // 6) % 2)] = (*GR[1 + (k % 3 == 0)], 255)
    P['cliff'] = rim(a)
    a = blank(44, 62); 
    for y in range(3, 58): rect(a, 4, y, 40, y + 1, hx('#c48c5c') if y % 6 else hx('#7a4630')); rect(a, 4, y, 5, y + 1, hx('#e8b884')); rect(a, 38, y, 40, y + 1, hx('#9a6440'))
    for y in range(3, 58, 6): rect(a, 4, y + 1, 40, y + 2, hx('#e0ac78'))
    for x in (2, 39):
        for y in (2, 28, 52): rect(a, x, y, x + 4, y + 8, hx('#a8663f')); rect(a, x, y, x + 1, y + 8, hx('#d89a68')); rect(a, x, y, x + 4, y + 1, hx('#ecc090'))
    P['dock'] = rim(a)
    a = blank(74, 72); 
    for x in (6, 62): post(a, x, 24, 68, 5, (hx('#c98f5c'), hx('#a8663f'), hx('#6b4234')))
    rect(a, 12, 30, 62, 46, hx('#6b3a30')); rect(a, 12, 30, 62, 31, hx('#4a2428')); 
    for k, (x, c) in enumerate(((15, '#6fb85a'), (23, '#ff8a5c'), (31, '#a46ce0'), (39, '#ffd35e'), (47, '#5ab4ff'), (55, '#ff8fb4'))): rect(a, x, 36, x + 6, 44, hx('#e8dcc4')); rect(a, x, 36, x + 6, 37, hx('#fffaf0')); rect(a, x + 1, 38, x + 5, 42, hx(c)); rect(a, x + 1, 34, x + 5, 36, hx('#8a5638'))
    rect(a, 5, 46, 69, 50, hx('#e0a878')); rect(a, 5, 46, 69, 47, hx('#f8d0a0')); rect(a, 6, 50, 68, 67, hx('#b5794e')); rect(a, 6, 64, 68, 67, hx('#7a4630'))
    for x in range(10, 68, 8): rect(a, x, 51, x + 1, 64, hx('#8a5638'))
    for x in range(1, 73):
        q = (x - 1) // 9 % 2; b = 24 + (3 if (x - 1) % 9 in (2, 3, 4, 5, 6) else 1 if (x - 1) % 9 in (1, 7) else 0)
        for y in range(6, b): a[y, x] = (*((hx('#ec6a58') if y < 12 else hx('#d84c48') if y < b - 3 else hx('#a83038')) if q else (hx('#fffaf0') if y < 12 else hx('#f6e4c8') if y < b - 3 else hx('#d4b88c'))), 255)
    rect(a, 2, 3, 72, 6, hx('#98523a')); rect(a, 2, 3, 72, 4, hx('#d08a60')); lamp(a, 11, 30); P['stall'] = rim(a)
    a = blank(32, 28); rect(a, 3, 11, 29, 25, hx('#a8663f')); rect(a, 3, 4, 29, 12, hx('#cf8a54')); rect(a, 3, 4, 29, 6, hx('#f0b880')); rect(a, 3, 23, 29, 25, hx('#6b4234')); rect(a, 3, 11, 29, 12, hx('#5c2d2a'))
    for y in (15, 19): rect(a, 3, y, 29, y + 1, hx('#8a5032'))
    for x in (5, 24): rect(a, x, 4, x + 3, 25, hx('#e8b040')); rect(a, x, 4, x + 1, 25, hx('#fff0a8'))
    rect(a, 13, 8, 19, 16, hx('#e8b040')); rect(a, 13, 8, 19, 9, hx('#fff0a8')); rect(a, 15, 11, 17, 14, hx('#5c2d2a')); P['chest'] = rim(a)
    a = blank(20, 38); rect(a, 7, 17, 13, 31, ST[1]); rect(a, 7, 17, 9, 31, ST[3]); rect(a, 12, 17, 13, 31, ST[0]); rect(a, 4, 31, 16, 36, ST[1]); rect(a, 4, 31, 16, 33, ST[3]); rect(a, 4, 15, 16, 18, ST[2]); rect(a, 5, 9, 15, 15, ST[0]); rect(a, 6, 9, 14, 15, hx('#ffcf5c')); rect(a, 7, 10, 12, 14, hx('#fff2b0')); rect(a, 9, 9, 10, 15, ST[0]); rect(a, 2, 7, 18, 9, ST[1]); rect(a, 3, 5, 17, 7, ST[3]); rect(a, 6, 3, 14, 5, ST[2]); rect(a, 9, 1, 11, 3, ST[3]); P['lantern'] = rim(a)
    a = blank(12, 24); rect(a, 3, 3, 9, 22, hx('#a8704a')); rect(a, 3, 3, 5, 22, hx('#d8a474')); rect(a, 7, 3, 9, 22, hx('#7a4a34')); rect(a, 3, 2, 9, 4, hx('#ecc496')); P['post'] = rim(a)
    a = blank(16, 24)
    for y in (8, 15): rect(a, 0, y, 16, y + 3, hx('#c08a5a')); rect(a, 0, y, 16, y + 1, hx('#e8ba88')); rect(a, 0, y + 3, 16, y + 4, hx('#6b4234'))
    P['rail'] = a
    a = blank(42, 22); rect(a, 3, 8, 39, 19, hx('#9a6040')); rect(a, 3, 8, 39, 9, hx('#d8a070')); rect(a, 3, 17, 39, 19, hx('#6b4234')); paste(a, foliage(42, 22, [(12, 8, 8, 4), (28, 8, 9, 4)], six([hx(v) for v in ('#3a8650', '#4c9c58', '#69ba5f', '#8bd06a', '#c4ec90')]), 3, (1.8, 2.8)), 0, 0); P['trough'] = rim(a)
    yy, xx = np.mgrid[0:16, 0:24] + .5; a = blank(24, 16); e = ((xx - 12) / 10) ** 2 + ((yy - 8) / 5.8) ** 2; a[e < 1] = (*hx('#3a9460'), 255); a[(e < .7) & (yy < 9)] = (*hx('#5cb870'), 255); a[(e < .2) & (yy < 7)] = (*hx('#92dc8c'), 255); a[(xx > 12) & (np.abs(yy - 8) < 1 + (xx - 12) * .14) & (e < 1)] = 0; P['pad'] = rim(a, hx('#1d5a68'))
    a = blank(24, 20); F = [hx('#d85a90'), hx('#f586ae'), hx('#ffb4cc'), hx('#ffe2ec')]
    for px, py, rx, ry, c in ((4, 12, 3.4, 4, 0), (20, 12, 3.4, 4, 0), (7, 10, 3.6, 6, 1), (17, 10, 3.6, 6, 1), (10, 9, 3.4, 7, 2), (14, 9, 3.4, 7, 2), (12, 10, 2.8, 6.6, 3)): yy, xx = np.mgrid[0:20, 0:24] + .5; a[((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2 < 1] = (*F[c], 255)
    rect(a, 11, 8, 13, 11, hx('#ffe27a')); P['lotus'] = rim(a)
    a = blank(28, 30); rect(a, 12, 15, 16, 28, hx('#8a5638')); rect(a, 12, 15, 13, 28, hx('#c08a5a')); rect(a, 3, 4, 25, 17, hx('#c98f5c')); rect(a, 3, 4, 25, 6, hx('#f0c090')); rect(a, 3, 15, 25, 17, hx('#8a5638')); rect(a, 7, 8, 21, 9, WD); rect(a, 7, 11, 17, 12, WD); P['sign'] = rim(a)
    C = [hx(c) for c in ('#2c5cb4', '#4c94e4', '#90d4ff', '#e8fbff')]; a = blank(36, 38)
    for px, top, w, lean in ((9, 14, 4.4, -2), (27, 16, 4.4, 2), (18, 3, 6, 0)):
        for y in range(top, 36):
            u = (y - top) / (36 - top); hw = w * min(1, u * 4 + .15); X = px + lean * (1 - u)
            for x in range(int(X - hw), int(X + hw) + 1): t = (x - X) / hw; a[y, x] = (*C[3 if t < -.45 and u < .6 else 2 if t < 0 else 1 if t < .55 else 0], 255)
    P['crystal'] = rim(a)
    a = blank(34, 40); BR = [hx(c) for c in ('#5c3a24', '#8f6230', '#c8943e', '#f6d676')]; yy, xx = np.mgrid[0:40, 0:34] + .5; d = ((xx - 17) / 12) ** 2 + ((yy - 24) / 8.6) ** 2; a[d < 1] = (*BR[1], 255); a[(d < 1) & (xx < 17)] = (*BR[2], 255); a[(d < .7) & (xx < 12)] = (*BR[3], 255); rect(a, 5, 15, 29, 18, BR[2]); rect(a, 5, 15, 29, 16, BR[3]); rect(a, 3, 10, 6, 17, BR[1]); rect(a, 28, 10, 31, 17, BR[1]); rect(a, 8, 32, 12, 38, BR[1]); rect(a, 22, 32, 26, 38, BR[0]); rect(a, 9, 13, 25, 15, hx('#7a7488'))
    for x in (13, 17, 21): rect(a, x, 4, x + 1, 13, hx('#d84c48')); a[4, x] = (*hx('#ffe08a'), 255)
    P['urn'] = rim(a)
    yy, xx = np.mgrid[0:40, 0:36] + .5; PK = six([hx(v) for v in ('#a84e7e', '#cf7098', '#ec98b4', '#fabccd', '#ffe8ee')]); GN = six([hx(v) for v in ('#1d4a3e', '#2c6b48', '#459150', '#6fb85a', '#a9dc70')])
    a = blank(36, 40); rect(a, 6, 28, 30, 36, hx('#3f7c9a')); rect(a, 6, 28, 30, 30, hx('#8cc8dc')); rect(a, 6, 34, 30, 36, hx('#2c5a78')); rect(a, 9, 36, 12, 38, hx('#2c5a78')); rect(a, 24, 36, 27, 38, hx('#2c5a78')); rect(a, 13, 31, 23, 33, hx('#e8f4f8')); bole(a, [(17, 29), (13, 23), (21, 17), (16, 11)], 2.4, 1.2); paste(a, foliage(36, 40, [(11, 20, 7, 4), (25, 15, 7, 4.4), (15, 9, 8, 5)], GN, 41, (2, 3)), 0, 0); P['bonsai'] = rim(a)
    a = blank(44, 34); rect(a, 6, 17, 38, 21, hx('#c98f5c')); rect(a, 6, 17, 38, 18, hx('#f0c090')); rect(a, 6, 21, 38, 23, hx('#7a4630')); rect(a, 9, 23, 12, 31, hx('#8a5638')); rect(a, 32, 23, 35, 31, hx('#6b4234'))
    yy, xx = np.mgrid[0:34, 0:44] + .5; q = np.hypot((xx - 20) / 1.25, yy - 12); a[q < 5] = (*hx('#e8eef4'), 255); a[(q < 5) & (xx < 18)] = (255, 255, 255, 255); a[(q < 5) & (xx > 23)] = (*hx('#9cb4cc'), 255); rect(a, 18, 5, 22, 7, hx('#4a93c8')); rect(a, 17, 11, 23, 13, hx('#4a93c8')); rect(a, 26, 10, 30, 12, hx('#e8eef4')); 
    for x in (10, 31): rect(a, x, 13, x + 5, 17, hx('#ffffff')); rect(a, x, 13, x + 5, 14, hx('#8ad08a')); rect(a, x + 4, 14, x + 5, 17, hx('#9cb4cc'))
    P['tea'] = rim(a)
    a = blank(36, 30); yy, xx = np.mgrid[0:30, 0:36] + .5; d = ((xx - 18) / 15) ** 2 + ((yy - 17) / 10.5) ** 2; a[(d < 1) & (yy > 9)] = (*hx('#4a7ca8'), 255); a[(d < 1) & (yy > 9) & (xx < 11)] = (*hx('#8cbcdc'), 255); a[(d < 1) & (yy > 9) & (xx > 26)] = (*hx('#2f5a84'), 255); rect(a, 9, 17, 27, 19, hx('#dcecf8'))
    e = ((xx - 18) / 14) ** 2 + ((yy - 9) / 5.4) ** 2; a[e < 1] = (*hx('#b8d8ec'), 255); a[(((xx - 18) / 12) ** 2 + ((yy - 9) / 4) ** 2) < 1] = (*hx('#3a88c4'), 255); rect(a, 11, 8, 17, 10, hx('#ff7a3c')); rect(a, 9, 7, 11, 11, hx('#ffb070')); rect(a, 15, 8, 17, 9, hx('#fff4e4')); rect(a, 22, 9, 26, 11, hx('#ffc84c')); rect(a, 22, 6, 25, 7, hx('#e8fbff')); P['koi'] = rim(a)
    a = blank(40, 48); rect(a, 5, 10, 8, 46, hx('#a8663f')); rect(a, 5, 10, 6, 46, hx('#d89a68')); rect(a, 32, 10, 35, 46, hx('#a8663f')); rect(a, 32, 10, 33, 46, hx('#d89a68')); rect(a, 2, 7, 38, 11, hx('#8a5638')); rect(a, 2, 7, 38, 8, hx('#d89a68')); rect(a, 4, 4, 36, 7, hx('#2e6c86')); rect(a, 4, 4, 36, 5, hx('#57a5ae'))
    for x, y, c in ((11, 15, '#8ce0d8'), (18, 19, '#ffc0d4'), (25, 14, '#ffe08a')): rect(a, x + 2, 11, x + 3, y, hx('#5c2d2a')); rect(a, x, y, x + 5, y + 5, hx(c)); rect(a, x, y, x + 2, y + 3, (255, 255, 255)); rect(a, x + 2, y + 5, x + 3, y + 9, hx('#5c2d2a')); rect(a, x + 1, y + 9, x + 4, y + 15, hx('#fbeed2')); rect(a, x + 2, y + 11, x + 3, y + 13, hx('#c8503f'))
    P['chime'] = rim(a)
    a = blank(64, 66); yy, xx = np.mgrid[0:66, 0:64] + .5
    for x in (9, 51): rect(a, x, 24, x + 4, 64, hx('#e8dcc4')); rect(a, x + 3, 24, x + 4, 64, hx('#b8a080'))
    bl = []
    for k in range(13): t = math.pi * k / 12; bl.append((32 - math.cos(t) * 21, 26 - math.sin(t) * 17, 5.4, 4.6))
    bl += [(11, 34, 4.5, 6), (53, 34, 4.5, 6), (11, 46, 3.6, 5), (53, 46, 3.6, 5)]; paste(a, foliage(64, 66, bl, GN, 51, (2, 3.2)), 0, 0); R = rng(52)
    for _ in range(46):
        x, y, *_r = bl[R.integers(0, len(bl))]; x, y = int(x + R.integers(-4, 5)), int(y + R.integers(-4, 4)); c = [hx('#ff8fb4'), hx('#ffffff'), hx('#ffc0d8')][R.integers(0, 3)]; a[y:y + 2, x:x + 2] = (*c, 255); a[y, x] = (255, 244, 200, 255)
    P['arch'] = rim(a)
    a = blank(38, 34); yy, xx = np.mgrid[0:34, 0:38] + .5; J = [hx(v) for v in ('#2c6a5c', '#4a9a84', '#7cc8ac', '#c4f0dc')]
    for px, py, rx, ry in ((19, 20, 14, 8.5), (19, 13, 10, 6.5), (11, 8, 3.6, 3.8), (27, 8, 3.6, 3.8)):
        d = ((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2; u = (xx - px) / rx * .5 + (yy - py) / ry; m = d < 1; a[m] = (*J[1], 255); a[m & (u < -.25)] = (*J[2], 255); a[m & (u < -.8)] = (*J[3], 255); a[m & (u > .5)] = (*J[0], 255)
    for x in (10, 26): rect(a, x, 7, x + 3, 10, hx('#f2c860')); rect(a, x + 1, 8, x + 2, 10, INK)
    rect(a, 12, 17, 26, 18, J[0]); q = np.hypot(xx - 19, yy - 20); a[q < 3.4] = (*hx('#f2b632'), 255); a[(q < 3.4) & (xx < 18)] = (*hx('#fff0a0'), 255); rect(a, 18, 19, 20, 21, hx('#8a5414')); rect(a, 5, 28, 33, 32, hx('#8a889c')); rect(a, 5, 28, 33, 29, hx('#d4d2e0')); P['toad'] = rim(a); pack('build', P, 256)

# ---------- the sky terraces: five regions, each a floor of carved stone afloat over clouds
TERR = {   # stone dark to light, line of inlay, sky from the top down, far hills near to far, cloud
    'thanhvan': (['#4e6a62', '#7a9a86', '#9cb89c', '#c2d6b4'], '#e8c870', ['#4aa0b4', '#7cc4c0', '#b4e2cc', '#e8f6dc'], ['#3c8a84', '#6cb0a4', '#9ccfbe'], ['#ffffff', '#d4efe4', '#a4d4cc']),
    'hannguyet': (['#283a64', '#43598a', '#5c76a8', '#8caad4'], '#a8e4ff', ['#0e1638', '#1a2a5c', '#2c4a88', '#5c84bc'], ['#182a58', '#28427c', '#3c5c9c'], ['#8cb0dc', '#5c80b8', '#3c5c98']),
    'xichviem': (['#3c2630', '#5e3e42', '#7c5650', '#a87c68'], '#ffb040', ['#3a1028', '#7c2030', '#c84830', '#ffa450'], ['#4c1428', '#7c2830', '#b04838'], ['#ffc488', '#e87c50', '#a83c38']),
    'loivan': (['#2e2654', '#4c407c', '#685aa0', '#9c8cd0'], '#e0b8ff', ['#140e34', '#2c1e60', '#543a98', '#9468c8'], ['#1e1648', '#342670', '#543c98'], ['#b098e4', '#7860b8', '#4c3c8c']),
    'thankhu': (['#8c7048', '#bca070', '#d8c08c', '#f4e4b8'], '#c85a3c', ['#c88838', '#ecb858', '#fce098', '#fff6d4'], ['#b8884c', '#d8ac68', '#ecca8c'], ['#ffffff', '#fff0cc', '#f0d49c']),
}
def dither(vals, cols, r=None):
    """A field of 0..1 in the given colours, the steps between them broken by an ordered pattern."""
    B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47; h, w = vals.shape; t = vals * (len(cols) - 1) + np.tile(B, (h // 4 + 1, w // 4 + 1))[:h, :w] * .8
    return np.array(cols)[np.clip(np.round(t).astype(int), 0, len(cols) - 1)].astype('uint8')
def mix(cs, n):
    c = np.array(cs, float); t = np.linspace(0, len(c) - 1, n); i = np.minimum(t.astype(int), len(c) - 2); return [tuple(np.round(c[k] + (c[k + 1] - c[k]) * (u - k)).astype(int)) for k, u in zip(i, t)]
def puff(w, h, cols, seed):
    R = rng(seed); a = blank(w, h); yy, xx = np.mgrid[0:h, 0:w] + .5; B = [(w * .5 + (k - 2.5) * w * .15 + R.uniform(-3, 3), h * .66 - R.uniform(0, h * .2) * (1 - abs(k - 2.5) / 3.4), h * R.uniform(.2, .32) * (1.25 - abs(k - 2.5) / 4)) for k in range(6)]; lit = np.zeros((h, w)) - 9
    for x, y, r_ in B: d = np.hypot(xx - x, yy - y); m = (d < r_) & (yy < h * .8); lit[m] = np.maximum(lit[m], (1 - (yy - y + r_) / (2 * r_) - (xx - x) / r_ * .12)[m])
    m = lit > -5; a[m, :3] = np.array(cols)[np.where(lit > .5, 0, np.where(lit > .2, 1, 2))[m]]; a[m, 3] = 255; return a
def terraces():
    for key, (stone, line, sky, hills, cloud) in TERR.items():
        S, LN = [hx(c) for c in stone], hx(line); r = rng(44); W_, H_ = 240, 480; yy, xx = np.mgrid[0:H_, 0:W_]; im = dither(yy / (H_ - 1), mix([hx(c) for c in sky], 9))
        if key in ('hannguyet', 'loivan'):
            for _ in range(90): x, y = r.integers(0, W_), int(r.random() ** 1.6 * 300); im[y, x] = (255, 255, 255) if r.random() < .5 else hx(cloud[0])
        if key == 'hannguyet': d = np.hypot(xx - 168, yy - 92); im[d < 40] = hx('#3a5a9c'); im[d < 34] = hx('#e8f4ff'); im[(d < 34) & (np.hypot(xx - 158, yy - 84) > 33)] = hx('#b8d4f0'); im[(d < 34) & ((np.hypot(xx - 160, yy - 84) < 6) | (np.hypot(xx - 178, yy - 104) < 8) | (np.hypot(xx - 176, yy - 78) < 4))] = hx('#cfe4f8')
        if key in ('thanhvan', 'thankhu', 'xichviem'): d = np.hypot(xx - 64, yy - 104); im[d < 30] = mix([hx(sky[2]), hx(sky[3])], 3)[1]; im[d < 24] = hx(sky[3]); im[d < 19] = (255, 252, 236) if key != 'xichviem' else hx('#ffe08a')
        for k in (2, 1, 0):   # peaks like standing stones, further ones paler
            c = np.array(hx(hills[k])); lt = np.clip(c + 22, 0, 255); R = rng(70 + k); base = 300 + (2 - k) * 62
            for _ in range(7 - k): 
                px, w_, hh = R.uniform(-10, W_ + 10), R.uniform(16, 34) + (2 - k) * 5, R.uniform(70, 150); u = (yy - (base - hh)) / hh; e = w_ * np.clip(u, 0, 1) ** .45 * (.95 + .05 * np.sin(yy * .3 + px)); m = (u > 0) & (np.abs(xx - px) < e); im[m] = c; im[m & (xx - px < -e * .25) & (np.sin(yy * .3 + xx * .5) > -.3)] = lt
            f = (yy - base + 26) / 90 + .24 * np.sin(xx * .05 + k * 2) + .12 * np.sin(xx * .13 + k); m = f > .3; im[m] = dither(np.clip((f - .3) * 1.2, 0, 1), [tuple(c), *[hx(v) for v in cloud[::-1]]])[m]
        Image.fromarray(im).quantize(48, Image.MEDIANCUT, dither=0).save(f'{OUT}/sky_{key}.png', optimize=True)
        # floor: 0-4 slabs, 5 cracked slab; 6 rim of the near edge, 7-8 the rock under it (16 x 32 each)
        T = []
        for k in range(6):
            a = np.zeros((32, 16, 4), 'uint8'); n = noise(rng(80 + k), 16, 16, 1.4); b = np.zeros((16, 16, 3), 'uint8'); b[:] = S[2] if k % 2 else tuple((np.array(S[2]) * .55 + np.array(S[1]) * .45).astype(int)); b[n > .84] = S[2]; b[n < .1] = S[1]; b[0, :] = b[:, 0] = tuple((np.array(S[3]) * .5 + np.array(S[2]) * .5).astype(int)); b[15, :] = b[:, 15] = S[1]
            if k == 4: 
                for q in range(4, 12): b[4, q] = b[11, q] = b[q, 4] = b[q, 11] = LN
                b[7:9, 7:9] = LN
            if k == 5: 
                for q, (x, y) in enumerate(((3, 4), (4, 5), (5, 5), (6, 6), (7, 8), (8, 9), (10, 9), (11, 10), (7, 10), (6, 11))): b[y, x] = S[0]
            a[:16, :, :3] = b; a[:16, :, 3] = 255; T.append(a)
        a = np.zeros((32, 16, 4), 'uint8'); a[:10, :, :3] = S[1]; a[:2, :, :3] = S[3]; a[2:3, :, :3] = S[2]; a[4:7, 3:13, :3] = S[0]; a[5, 4:12, :3] = LN; a[8:10, :, :3] = S[0]; a[:10, :, 3] = 255; T.append(a)
        for k in range(2):
            a = np.zeros((32, 16, 4), 'uint8'); n = noise(rng(90 + k), 32, 16, 1.5); yy2, xx2 = np.mgrid[0:32, 0:16]; ln = 14 + 9 * nd.gaussian_filter1d(rng(95 + k).random(16), 1.2, mode='wrap') * 2; m = yy2 < ln + 6 * np.sin(xx2 * math.pi / 8 + k * 2); v = .7 - yy2 / 34 + (n - .5) * .7; a[m, :3] = np.array([tuple((np.array(S[0]) * .6).astype(int)), S[0], S[1]])[np.clip((v * 3).astype(int), 0, 2)[m]]; a[m, 3] = 255; T.append(a)
        sh = np.concatenate(T, 1); med = blank(80, 80); yy, xx = np.mgrid[0:80, 0:80] + .5; d = np.hypot(xx - 40, yy - 40); an = np.arctan2(yy - 40, xx - 40)   # the great seal set in the middle of the floor
        for lo, hi, c in ((36.5, 38.5, LN), (33, 34, S[1]), (22, 23.4, LN), (10, 11, LN)): med[(d >= lo) & (d < hi)] = (*c, 255)
        q = (d > 24) & (d < 32) & (np.abs(np.sin(an * 4)) < .32) & ((d.astype(int) % 3) < 2); med[q] = (*LN, 255); ty = (d < 9.4); med[ty] = (*S[3], 255); med[ty & ((xx > 40) ^ (np.hypot(xx - 40, yy - 35.3) < 4.7) ^ (np.hypot(xx - 40, yy - 44.7) < 4.7))] = (*S[0], 255); med[(d > 12) & (d < 21) & (np.abs(np.sin(an * 2)) < .12)] = (*LN, 255)
        out = blank(16 * 9 + 80, 80); out[:32, :144] = sh; out[:, 144:] = med; img(out).save(f'{OUT}/floor_{key}.png', optimize=True)
        cl = blank(200, 44); paste(cl, puff(96, 44, [hx(c) for c in cloud], 3), 0, 0); paste(cl, puff(64, 30, [hx(c) for c in cloud], 8), 98, 8); paste(cl, puff(36, 18, [hx(c) for c in cloud], 12), 163, 16); img(cl).save(f'{OUT}/cloud_{key}.png', optimize=True)

# ---------- small lives: butterflies, koi, sparrows, cranes
def lives():
    s = blank(160, 100)
    for i, (a_, b_) in enumerate((('#ffb0d0', '#e0609c'), ('#fff0a0', '#e0a030'), ('#a8d8ff', '#4c80d8'), ('#ffffff', '#b8a8e8'))):
        for f, r in enumerate(([".aa...aa.", "aaaa.aaaa", "abba.abba", ".aa.k.aa.", "..b.k.b..", ".bb.k.bb.", "....k...."], ["...a.a...", "..aa.aa..", "..ab.ba..", "...akа...".replace('а', 'a'), "...bkb...", "...bkb...", "....k...."])):
            for y, row in enumerate(r):
                for x, c in enumerate(row):
                    if c != '.': s[y + i * 9, x + f * 10] = (*hx({'a': a_, 'b': b_, 'k': '#3a2440'}[c]), 255)
    yy, xx = np.mgrid[0:100, 0:160] + .5
    for i, (b, sp) in enumerate((('#ff7a3c', '#fff4e4'), ('#fff4ec', '#f0503c'), ('#ffc84c', '#fff8dc'), ('#3c3a5c', '#e88a4c'))):
        for f in range(4):   # koi seen from above, heading right
            ox, oy = 24 + f * 22, 2 + i * 13
            for k in range(18):
                u = k / 17; y = oy + 5 + math.sin(f * math.pi / 2 + u * 4) * (1 - u) * 2.2; w = (.6 + 2.6 * math.sin(min(1, u * 1.15) * math.pi * .93) ** .7) if k > 3 else 2.2 - abs(k - 1) * .7; m = (np.abs(xx - ox - k - .5) < .6) & (np.abs(yy - y) < w); s[m] = (*hx(sp if k in (6, 7, 8, 12, 13) and (k + i) % 9 != 3 and abs(0) == 0 and not (k == 8 and i % 2) else b), 255)
            s[oy + 3, ox + 15] = s[oy + 7, ox + 15] = (*INK, 255); s[oy + 1, ox + 10] = s[oy + 9, ox + 10] = (*hx(b), 255)
    for f in range(3):
        r = ["....kkk....", "...kbbbk...", "..kbbbebk..", "kkbbbbbbykk", "kwwbbbbbk..", ".kwwccck...", "..kkccck...", "....o.o...."] if f == 0 else ["...........", "....kkkk...", "..kkbbbbk..", "kkbbbbebbk.", "kwwbbbbbyyk", ".kwwcccck..", "..kkkkkk...", "....o.o...."] if f == 1 else [".kk....kk..", "kwwk..kwwk.", ".kwwkkwwk..", "..kbbbbbek.", "...kbbbbbyk", "....kcck...", ".....kk....", "..........."]
        for y, row in enumerate(r):
            for x, c in enumerate(row):
                if c != '.': s[40 + y, x + f * 12] = (*hx({'k': '#3a2a3c', 'b': '#a8704a', 'e': '#1a1020', 'y': '#f2b632', 'w': '#7a4a34', 'c': '#f4e0c0', 'o': '#c87838'}[c]), 255)
    for f, w in enumerate((-9, -3, 6, 1)):   # a crane in flight, heading right
        im = Image.new('RGBA', (40, 34)); d = ImageDraw.Draw(im); K, Wt, G, R_ = (44, 36, 60, 255), (255, 255, 255, 255), (206, 218, 234, 255), (226, 64, 64, 255)
        d.line([(2, 19), (9, 18)], fill=K, width=2); d.polygon([(17, 15), (22, 15), (15, 15 + w * 1.5), (9, 14 + w * 1.6)], fill=G); d.polygon([(8, 17), (14, 14), (24, 14), (26, 17), (18, 20)], fill=Wt); d.line([(25, 15), (30, 12), (34, 13)], fill=Wt, width=2); d.point([(34, 11), (35, 11)], fill=R_); d.line([(35, 13), (38, 14)], fill=(240, 180, 60, 255)); d.line([(29, 14), (31, 12)], fill=K)
        d.polygon([(14, 16), (23, 16), (19, 16 + w * 1.5), (12, 15 + w * 1.7)], fill=Wt); d.line([(12, 15 + w * 1.7), (19, 16 + w * 1.5)], fill=K, width=2); paste(s, np.asarray(im).copy() if f else np.asarray(im).copy(), f * 40, 60)
    img(s).save(f'{OUT}/lives.png', optimize=True)

# ---------- what flies in a fight: swords (30 x 11, pointing right) and the orbs of the creatures (14 x 14)
def shots():
    s = blank(30 * 5, 11 + 14)
    for i, (d, m, l, w, g) in enumerate((('#3c6c9c', '#8cc4e4', '#d4f0ff', '#ffffff', '#f2c860'), ('#a82c1c', '#ff7a30', '#ffd070', '#fffbe0', '#7a2230'), ('#2c5cb4', '#64b8f4', '#c8f0ff', '#ffffff', '#a8e4ff'), ('#5c2cb0', '#a878ff', '#e4ccff', '#ffffff', '#ffe27a'), ('#9a6a1c', '#f2c84a', '#fff0a0', '#ffffff', '#d8403c'))):
        a = blank(30, 11); rect(a, 8, 4, 25, 7, hx(m)); rect(a, 8, 4, 25, 5, hx(l)); rect(a, 8, 5, 26, 6, hx(w)); rect(a, 25, 5, 28, 6, hx(l)); rect(a, 8, 6, 24, 7, hx(d)); rect(a, 6, 2, 8, 9, hx(g)); rect(a, 2, 4, 6, 7, hx('#7a2c3c')); rect(a, 2, 4, 6, 5, hx('#c85a5a')); rect(a, 1, 4, 2, 7, hx(g)); paste(s, rim(a), i * 30, 0)
    yy, xx = np.mgrid[0:14, 0:14] + .5; d = np.hypot(xx - 7, yy - 7); big = blank(14 * 8, 14)
    for i, (k, m, l) in enumerate((('#8a5a14', '#f2b632', '#fff0a0'), ('#1f6a44', '#4cc878', '#d4ffc0'), ('#1f4ea8', '#4aa4f8', '#d8f4ff'), ('#a01c1c', '#ff5a2c', '#ffe08a'), ('#5c3a20', '#c08048', '#ffdca8'), ('#4a1ea0', '#a060ff', '#f0dcff'), ('#1c1a5c', '#5a54e0', '#d0d0ff'), ('#b8621c', '#ffc040', '#ffffe0'))):
        a = blank(14, 14); a[d < 6.4] = (*hx(k), 255); a[d < 5.3] = (*hx(m), 255); a[np.hypot(xx - 6, yy - 6) < 3] = (*hx(l), 255); a[np.hypot(xx - 5.5, yy - 5.5) < 1.6] = (255, 255, 255, 255); big[:, i * 14:i * 14 + 14] = a
    s[11:25, :112] = big; img(s).save(f'{OUT}/shots.png', optimize=True)

SKILLS = ['song', 'phan', 'tan', 'hau', 'xuyen', 'doi', 'lien', 'hoa', 'bang', 'loi', 'vong', 'tran', 'cong', 'toc', 'bao', 'mau', 'hut', 'than', 'giap', 'thu']
def skills():
    """28 x 28 icons for what a cultivator learns on the way up."""
    sw = Image.open(f'{OUT}/shots.png').convert('RGBA'); cells = []
    def sword(a, x, y, ang, k=0, z=1.):
        im = sw.crop((k * 30, 0, k * 30 + 30, 11)).rotate(ang, Image.NEAREST, expand=True); im = im.resize((max(1, int(im.width * z)), max(1, int(im.height * z))), Image.NEAREST); A = Image.fromarray(a); A.alpha_composite(im, (max(0, int(x - im.width / 2)), max(0, int(y - im.height / 2)))); return np.array(A)
    def glyph(n, c, z=26):
        g = Image.open(f'{OUT}/fx.png'); i = META['fx'].index(n); q = np.asarray(g.crop((i * 48, 0, i * 48 + 48, 48)).convert('L').resize((z, z), Image.BOX)).astype(int); a = blank(28, 28); o = (28 - z) // 2; cs = [hx(v) for v in c]; b = a[o:o + z, o:o + z]
        for lo, v in ((50, cs[0]), (105, cs[1]), (160, cs[2]), (210, (255, 255, 255))): b[q >= lo] = (*v, 255)
        return a
    FIRE, ICE, BOLT, GOLD, JADE, ROSE, STEEL = ('#8e1c1c', '#ff6a2c', '#ffd070'), ('#1f4ea8', '#5ab4ff', '#d8f4ff'), ('#4a1ea0', '#a060ff', '#ecd4ff'), ('#8a5a14', '#f2b632', '#fff0a0'), ('#1f6a44', '#4cc878', '#d4ffc0'), ('#8a1c44', '#f0506a', '#ffc0c8'), ('#3c5c84', '#8cc4e4', '#e4f8ff')
    for k in SKILLS:
        a = blank(28, 28)
        if k == 'song': a = sword(a, 11, 17, 45); a = sword(a, 17, 11, 45)
        elif k == 'phan': a = sword(a, 9, 14, 90); a = sword(a, 19, 14, 90)
        elif k == 'tan': a = sword(a, 7, 14, 120, z=.9); a = sword(a, 21, 14, 60, z=.9); a = sword(a, 14, 12, 90)
        elif k == 'hau': a = sword(a, 9, 13, 90); a = sword(a, 19, 15, -90)
        elif k == 'xuyen': a = glyph('shock_ring', STEEL, 20); a = sword(a, 14, 14, 45)
        elif k == 'doi':
            rect(a, 22, 2, 26, 26, hx('#8a889c')); rect(a, 22, 2, 23, 26, hx('#d4d2e0')); a = sword(a, 12, 8, -35, z=.85); a = sword(a, 12, 20, 215, z=.85)
        elif k == 'lien': a = glyph('orb', ROSE, 14); b = glyph('orb', ROSE, 14); a = np.roll(a, (-7, 7), (0, 1)); b = np.roll(b, (7, -7), (0, 1)); paste(a, b, 0, 0); a = sword(a, 14, 14, 45, z=.8)
        elif k in ('hoa', 'bang', 'loi'): a = glyph({'hoa': 'fire_swirl', 'bang': 'ice', 'loi': 'burst_star'}[k], {'hoa': FIRE, 'bang': ICE, 'loi': BOLT}[k], 28); a = sword(a, 14, 14, 45, {'hoa': 1, 'bang': 2, 'loi': 3}[k])
        elif k == 'vong': a = glyph('shock_ring', GOLD, 24); a = sword(a, 14, 5, 180, 4, .72); a = sword(a, 14, 23, 0, 4, .72)
        elif k == 'tran': a = glyph('rune', GOLD, 26); a = sword(a, 7, 12, -90, 4, .8); a = sword(a, 14, 15, -90, 4, .8); a = sword(a, 21, 12, -90, 4, .8)
        elif k == 'cong': a = glyph('burst_star', GOLD, 28); a = sword(a, 14, 14, 45, 4)
        elif k == 'toc': a = glyph('swirl', STEEL, 28); a = sword(a, 14, 14, 45)
        elif k == 'bao': a = glyph('slash_x', ROSE, 28)
        elif k in ('mau', 'hut'):
            q = Image.open(f'{OUT}/items.png').convert('RGBA'); i = META['items'].index('tim'); h_ = q.crop((i * 20, 0, i * 20 + 20, 20)); A = Image.fromarray(glyph('heal', JADE, 28) if k == 'hut' else a); A.alpha_composite(h_ if k == 'hut' else h_.resize((26, 26), Image.NEAREST), (4, 4) if k == 'hut' else (1, 1)); a = np.array(A)
        elif k == 'than': a = glyph('phoenix', JADE, 28)
        elif k == 'giap': a = glyph('shield', GOLD, 28)
        elif k == 'thu': a = glyph('dragon', JADE, 28)
        cells.append(a)
    img(np.concatenate(cells, 1)).save(f'{OUT}/skills.png', optimize=True); META['skills'] = SKILLS

# ---------- spirit herbs: four stages each (seed, sprout, leaves, ripe), 16 x 24, standing on the lower edge
HERBS = ['thanhlinh', 'camlo', 'xichviem', 'kimlien', 'linhchi', 'nhansam', 'tuyetlien', 'bangtam', 'tuvan', 'uminh']
# what comes of crossing: id, leaf tones, flower tones (deep, plain, light, heart), shape
LF = {'g': ['#1f5a3c', '#37894a', '#66b85a', '#b4e27a'], 't': ['#1a5a5c', '#2c8a80', '#5cc0a4', '#b4f0d0'], 'b': ['#2a4a8c', '#4478bc', '#7cb0e4', '#d0ecff'], 'v': ['#3c2a6a', '#6444a0', '#9468d0', '#d0a8f8'], 'r': ['#5a2430', '#8c3c3c', '#c06450', '#f0a078'], 'n': ['#1e2450', '#34407c', '#5668b0', '#98a8e8'], 'y': ['#5c5420', '#8c8430', '#c0b848', '#f0ec94']}
# the five elements as colours (deep, plain, light); a kind of two shows their blend, kinds of more show each of theirs
ELC = {'K': ('#b07a1c', '#f4cc50', '#fff4b8'), 'M': ('#1f7a46', '#54c46c', '#c0f4a4'), 'T': ('#2458b4', '#4a98f0', '#b8e2ff'), 'H': ('#a8241c', '#f04c34', '#ffb090'), 'O': ('#7a4a1e', '#c8843c', '#f4d09c')}
TWO = {'KM': ('#6c9420', '#b4e050', '#f0ffb0'), 'KT': ('#3c9cb0', '#90e4ec', '#f0ffff'), 'KH': ('#c04c14', '#ff9a38', '#ffe48c'), 'KO': ('#a8742c', '#f0c47c', '#fff6dc'), 'MT': ('#12786c', '#2cc4a4', '#b0ffe4'), 'MH': ('#b43058', '#f47c94', '#ffd4d8'), 'MO': ('#5c6418', '#a4ac40', '#e4ec94'), 'TH': ('#5c2cb0', '#a064f4', '#e4c8ff'), 'TO': ('#5058a0', '#98a0e0', '#e4e8ff'), 'HO': ('#701c38', '#c03c5c', '#ff9cac')}
def tones(el):
    if len(el) == 1: d, m, l = ELC[el]; return [hx(d), hx(m), hx(l), hx('#fff2a0')]
    if len(el) == 2: d, m, l = TWO[el]; return [hx(d), hx(m), hx(l), hx(ELC[el[0]][2])]
    e = [c for c in 'HTOMK' if c in el]; return [hx(ELC[e[0]][1]), hx(ELC[e[1]][1]), hx(ELC[e[-1]][2]), hx(ELC[e[2]][2])]
MIX = [('phonglinh', 't', 'T', 'bells'), ('nguyetquang', 't', 'KT', 'moon'), ('hoalan', 'g', 'MH', 'orchid'), ('nhatquy', 'g', 'KM', 'sun'), ('mieuthao', 'g', 'MO', 'tail'), ('ngocnhan', 'g', 'KMHO', 'man'), ('bangdiep', 'b', 'KMT', 'wings'), ('suongti', 'b', 'MT', 'mist'), ('hodiep', 'v', 'TH', 'wings'), ('bingan', 'r', 'MTH', 'spider'), ('vanmien', 'g', 'TO', 'cotton'), ('baoviem', 'r', 'MHO', 'bombs'), ('longnhan', 'y', 'KHO', 'eyes'), ('kimchung', 'g', 'KO', 'bells'), ('danglung', 'r', 'KH', 'lamps'), ('tinhdau', 'n', 'KTHO', 'stars'), ('huyetchi', 'r', 'HO', 'caps'), ('daquang', 'n', 'MTO', 'caps'), ('longtu', 'g', 'KMO', 'beard'), ('bangtinh', 'b', 'KMTO', 'crystal'), ('tuyetho', 'b', 'KTO', 'tail'), ('amduong', 'n', 'MTHO', 'yinyang'), ('thatsac', 'g', 'KMTH', 'rainbow'), ('nhatnguyet', 't', 'KTH', 'sunmoon'), ('bangviem', 'v', 'THO', 'twin'), ('xuanthu', 'g', 'KMH', 'fruit'), ('tiensam', 'y', 'KMTHO', 'king'), ('phuongvu', 'r', 'KMTHO', 'phoenix'), ('nganha', 'n', 'KMTHO', 'galaxy'), ('longhon', 't', 'KMTHO', 'dragon'), ('honnguyen', 'v', 'KMTHO', 'origin')]
def bloom(a, kind, T, C, ell, line, leaf):
    """The ripe form of a crossed herb, in an 18 x 26 cell."""
    D, M, L, H_ = C; dot = lambda x, y, c: a.__setitem__((int(y), int(x)), (*c, 255)); W = hx('#ffffff'); K = hx('#2c1c34')
    def stem(top=12, lv=1): line(a, 9, 23, 9, top, T[1]); [(leaf(a, 9, 21 - k * 5, 1, 6 - k, T), leaf(a, 8, 21 - k * 5, -1, 6 - k, T)) for k in range(lv)]
    def petals(cx, cy, n, r, pr, c, c2=None, off=0., sq=1.): [ell(a, cx + math.cos(off + k * math.tau / n) * r, cy + math.sin(off + k * math.tau / n) * r * sq, pr, pr, c if k % 2 == 0 or c2 is None else c2) for k in range(n)]
    if kind == 'bells':
        line(a, 9, 23, 9, 7, T[1]); line(a, 9, 7, 4, 5, T[1]); line(a, 9, 6, 14, 4, T[1]); leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T)
        for x, y in ((4, 7), (14, 6), (9, 10)): ell(a, x, y + 2, 2.2, 2.6, M, L); rect(a, x - 3, y + 4, x + 3, y + 5, D); rect(a, x - 2, y + 4, x + 1, y + 5, M); dot(x, y + 6, H_); dot(x - 1, y + 1, W)
    elif kind == 'moon': stem(13, 2); ell(a, 9, 8, 5.6, 5.6, M, L); ell(a, 11.4, 6.6, 4., 4., T[0]); ell(a, 11.6, 6.4, 1.3, 1.3, W); dot(5, 7, W); dot(15, 12, L); dot(3, 14, L)
    elif kind == 'orchid': line(a, 9, 23, 10, 14, T[1]); line(a, 10, 14, 6, 5, T[1]); leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T); [(ell(a, x, y, 3, 1.8, D), ell(a, x, y - 1.4, 1.5, 2.2, M), ell(a, x, y + .6, 1.3, 1.3, L), dot(x, y, H_)) for x, y in ((11, 14), (7, 9.5), (11, 6), (5, 4))]
    elif kind == 'sun': stem(14, 2); petals(9, 8, 12, 5.2, 1.8, M, D); petals(9, 8, 12, 3.9, 1.6, L, M, .2); ell(a, 9, 8, 3.1, 3.1, hx('#7a4220'), hx('#a86838')); dot(8, 8, K); dot(10, 8, K); dot(9, 10, hx('#ffb0a0'))
    elif kind == 'tail':
        leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T)
        for k in range(18): x = 9 + math.sin(k * .22) * 3.4; w = 1.4 + 2.5 * math.sin(min(1, k / 17) * 2.5); ell(a, x, 22 - k, w, 1.5, M if k < 13 else L); dot(x - w * .5, 22 - k, L); dot(min(16, x + w * .6), 22 - k, D)
        for k in (4, 8, 12): x = 9 + math.sin(k * .22) * 3.4; [dot(np.clip(x + j, 1, 16), 22 - k - (abs(j) < 2), D if kind == 'x' else D) for j in range(-3, 4)]
        x = 9 + math.sin(18 * .22) * 3.4; ell(a, x, 4, 2.2, 2, H_); [dot(np.clip(x + q, 1, 16), yy_, L) for q, yy_ in ((-3, 8), (-4, 12), (3, 9), (4, 14))]
    elif kind in ('man', 'king'):
        line(a, 6, 21, 3, 17, M); line(a, 12, 21, 15, 17, M); ell(a, 9, 20, 3.6, 4, M, L); ell(a, 9, 14, 3.8, 3.5, M, L); dot(7, 14, K); dot(10, 14, K); dot(6, 16, hx('#ff9c9c')); dot(11, 16, hx('#ff9c9c')); rect(a, 6, 23, 8, 25, D); rect(a, 10, 23, 12, 25, D); line(a, 9, 11, 9, 8, T[1]); leaf(a, 9, 9, 1, 5, T); leaf(a, 8, 9, -1, 5, T)
        if kind == 'king': rect(a, 5, 9, 13, 11, hx('#f2c030')); [rect(a, x, 7, x + 2, 9, hx('#ffe890')) for x in (5, 8, 11)]; ell(a, 9, 4, 2.6, 2.4, H_, hx('#ff9a8c')); ell(a, 5, 5, 1.4, 1.4, H_); ell(a, 13, 5, 1.4, 1.4, H_)
        else: ell(a, 9, 5, 1.8, 1.8, W)
    elif kind == 'wings': stem(13, 2); [(ell(a, 9 + q * 4, 7, 3.6, 3.4, M, L), ell(a, 9 + q * 3, 12, 2.6, 2.4, D, M), dot(9 + q * 5, 7, W)) for q in (-1, 1)]; rect(a, 8, 5, 10, 14, T[0]); dot(7, 3, T[0]); dot(11, 3, T[0]); dot(8, 4, T[0]); dot(10, 4, T[0]); dot(9, 9, H_)
    elif kind == 'mist':
        for x, t, q in ((9, 3, 0), (6, 7, -1), (12, 6, 1), (3, 12, -1), (15, 11, 1)):
            for k in range(23 - t): xx = x + q * (k * k // 90) * -1; dot(np.clip(xx, 1, 16), t + k, [L, M, D, T[2], T[1]][min(4, k // 5)])
            ell(a, x, t + 1, 1.4, 1.4, W)
    elif kind == 'spider':
        line(a, 9, 23, 9, 9, T[1])
        for k in range(8): an = math.pi + k * math.pi / 7; [dot(np.clip(9 + math.cos(an) * u * 7.6, 1, 16), np.clip(10 + math.sin(an) * u * 7 + u * u * 2.5, 1, 22), M if u < .8 else L) for u in np.arange(.1, 1.02, .07)]
        petals(9, 9, 6, 2.6, 1.6, D, M); ell(a, 9, 9, 1.5, 1.5, L); [dot(x, y, H_) for x, y in ((6, 4), (12, 4), (9, 3))]
    elif kind == 'cotton': line(a, 9, 23, 9, 12, hx('#8a5a3c')); line(a, 9, 16, 4, 11, hx('#8a5a3c')); line(a, 9, 15, 14, 10, hx('#8a5a3c')); leaf(a, 9, 22, 1, 6, T); leaf(a, 8, 22, -1, 6, T); [(ell(a, x, y + 1, 3.3, 2.7, D), ell(a, x, y, 3.3, 2.7, M, W)) for x, y in ((4, 10), (14, 9), (9, 6))]
    elif kind == 'bombs': ell(a, 9, 17, 6.6, 5.6, T[1], T[2]); [(ell(a, x, y, 2.9, 2.9, D), ell(a, x - .3, y - .3, 2.4, 2.4, M, L), dot(x, y - 3, K), dot(x + 1, y - 4, H_)) for x, y in ((5, 11), (13, 12), (9, 16), (9, 8))]
    elif kind == 'eyes': line(a, 9, 23, 9, 6, hx('#8a5a3c')); line(a, 9, 14, 4, 9, hx('#8a5a3c')); line(a, 9, 12, 14, 8, hx('#8a5a3c')); [leaf(a, x, y, q, 5, T) for x, y, q in ((9, 22, 1), (8, 22, -1), (9, 6, 1), (8, 6, -1))]; [(ell(a, x, y, 3, 3, M, L), ell(a, x, y, 1.4, 2, H_), dot(x, y, K)) for x, y in ((4, 11), (14, 11), (9, 15), (9, 8))]
    elif kind == 'lamps': line(a, 9, 23, 9, 3, T[1]); line(a, 9, 4, 4, 6, T[1]); line(a, 9, 5, 14, 8, T[1]); leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T); [(ell(a, x, y, 2.9, 3.5, D), ell(a, x, y, 2, 3, M), ell(a, x, y + .4, 1.2, 1.9, H_), dot(x, y - 4, T[0])) for x, y in ((4, 11), (14, 13), (9, 15))]
    elif kind == 'stars':
        line(a, 9, 23, 9, 8, T[1]); line(a, 9, 15, 5, 11, T[1]); line(a, 9, 13, 13, 10, T[1]); leaf(a, 9, 21, 1, 6, T); leaf(a, 8, 21, -1, 6, T)
        for x, y, q in ((9, 6, 4), (4, 11, 2), (14, 9, 2)): line(a, x - q, y, x + q, y, M); line(a, x, y - q, x, y + q, M); ell(a, x, y, q * .5 + .2, q * .5 + .2, L); dot(x, y, H_)
    elif kind == 'caps': [(line(a, int(x), int(y), int(x), 23, L), line(a, int(x) + 1, int(y), int(x) + 1, 23, M), ell(a, x, y, q, q * .62, D), ell(a, x, y - 1, q * .88, q * .46, M, L), dot(x - q * .4, y - 1, H_), dot(x + q * .4, y, H_), dot(x, y - 2, H_)) for x, y, q in ((9, 9, 6.4), (4.5, 17, 3.5), (13.5, 16, 3.7))]; rect(a, 8, 13, 9, 14, K); rect(a, 11, 13, 12, 14, K)
    elif kind == 'beard':
        leaf(a, 9, 23, 1, 6, T); leaf(a, 8, 23, -1, 6, T); line(a, 9, 23, 9, 8, T[1])
        for q, c in ((1, D), (.78, M), (.5, L), (-1, D), (-.78, M), (-.5, L)):
            for u in np.arange(0, 1.01, .04): dot(np.clip(9 + q * 7.4 * u, 1, 16), np.clip(7 - math.sin(u * 2.1) * 3.4 * (1.5 - abs(q) * .6) + u * u * 13 * abs(q), 2, 23), c)
            ell(a, np.clip(9 + q * 7.4, 2, 16), np.clip(7 - math.sin(2.1) * 3.4 * (1.5 - abs(q) * .6) + 13 * abs(q), 3, 22), 1.3, 1.3, H_, hx('#ffc0a8'))
        ell(a, 9, 7, 2.2, 1.8, L, W)
    elif kind == 'crystal':
        leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T)
        for k in range(5): an = -math.pi + k * math.pi / 4; n = 8 if k in (0, 4) else 9; [dot(np.clip(9 + math.cos(an) * u + j * .8, 1, 16), np.clip(13 + math.sin(an) * u, 1, 23), (L if j < 0 else M if j == 0 else D) if u < n - 2 else W) for u in np.arange(1, n, .6) for j in (-1, 0, 1)]
        line(a, 9, 23, 9, 15, T[1]); line(a, 10, 23, 10, 16, T[0]); ell(a, 9.5, 13.5, 2.6, 2.6, M, W)
    elif kind == 'yinyang':
        leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T); line(a, 9, 23, 9, 15, T[1]); [ell(a, 9 + math.cos(an) * 5, 11 + math.sin(an) * 5, 2.3, 3, c) for an, c in ((-2.9, D), (-2.3, D), (-1.9, M), (-1.2, hx('#c8c0e8')), (-.8, L), (-.2, L))]; ell(a, 9, 10, 4, 4, L); a[6:14, 9:13][((np.mgrid[6:14, 9:13][1] + .5 - 9) ** 2 + (np.mgrid[6:14, 9:13][0] + .5 - 10) ** 2) < 16] = (*D, 255); ell(a, 9, 8, 2, 2, L); ell(a, 9, 12, 2, 2, D); dot(9, 8, D); dot(9, 12, L)
    elif kind == 'rainbow': stem(14, 2); [ell(a, 9 + math.cos(k * math.tau / 7 - 1.5) * 4.6, 8 + math.sin(k * math.tau / 7 - 1.5) * 4.6, 2.3, 2.3, hx(c)) for k, c in enumerate(('#f04858', '#ff9c3c', '#ffe04c', '#64d070', '#50c0f0', '#5c78f0', '#b868f0'))]; ell(a, 9, 8, 2.3, 2.3, W); dot(9, 8, hx('#ffd84c'))
    elif kind == 'sunmoon': leaf(a, 9, 22, 1, 8, T); leaf(a, 8, 22, -1, 8, T); line(a, 9, 22, 9, 15, T[1]); [ell(a, x, 12 - abs(x - 9) * -.25, 2.5, 5, c) for x, c in ((3.5, D), (14.5, hx('#5c8cd8')), (6, M), (12, L), (9, W))]; ell(a, 6, 6, 2.6, 2.6, M, W); ell(a, 12.6, 5.6, 2.6, 2.6, L); ell(a, 13.8, 4.8, 1.9, 1.9, T[0])
    elif kind == 'twin': leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T); line(a, 9, 22, 9, 14, T[1]); [ell(a, 9 + math.cos(an) * 5, 11 + math.sin(an) * 5.4, 2.1, 3, (D if an < -2.2 else M) if an < -1.57 else (hx('#3c7cd0') if an > -.9 else L)) for an in (-3, -2.5, -2, -1.15, -.65, -.14)]; ell(a, 7.6, 10, 1.7, 2.8, hx('#ffe070')); ell(a, 10.6, 10, 1.7, 2.8, W)
    elif kind == 'fruit': line(a, 9, 23, 9, 6, hx('#8a5a3c')); line(a, 9, 13, 4, 9, hx('#8a5a3c')); line(a, 9, 11, 14, 8, hx('#8a5a3c')); [ell(a, x, y, 2.4, 2, c) for x, y, c in ((3, 7, L), (7, 4, L), (5, 5, hx('#ffd0e0')), (11, 4, D), (15, 7, M), (13, 5, M))]; ell(a, 5, 13, 3, 3, L, W); ell(a, 13, 13, 3, 3, M, H_); leaf(a, 9, 22, 1, 5, T); leaf(a, 8, 22, -1, 5, T)
    elif kind == 'phoenix':
        leaf(a, 9, 23, 1, 5, T); leaf(a, 8, 23, -1, 5, T)
        for an, n in ((-2.7, 9), (-2.15, 12), (-1.57, 14), (-1., 12), (-.45, 9)): X, Y = 9 + math.cos(an) * n * .62, 19 + math.sin(an) * n; line(a, 9, 20, int(round(X)), int(round(Y)), D); ell(a, X, Y, 1.9, 2.5, M, L); dot(np.clip(X, 1, 16), np.clip(Y, 1, 24), H_)
        ell(a, 9, 18, 2.4, 3.2, M, L)
    elif kind == 'galaxy':
        line(a, 9, 23, 9, 15, T[1]); leaf(a, 9, 21, 1, 6, T); leaf(a, 8, 21, -1, 6, T)
        for q in (0, math.pi):
            for u in np.arange(0, 1, .03): an = u * 4.6 + q; ell(a, 9 + math.cos(an) * u * 7, 9 + math.sin(an) * u * 5, 1.5 - u * .7, 1.3 - u * .5, L if u < .4 else M if u < .75 else D)
        ell(a, 9, 9, 1.9, 1.7, W); [dot(x, y, W) for x, y in ((3, 4), (15, 13), (14, 3), (4, 14))]
    elif kind == 'dragon':
        line(a, 9, 23, 9, 16, T[1]); leaf(a, 9, 23, 1, 6, T); leaf(a, 8, 23, -1, 6, T); [line(a, int(9 + math.cos(an) * 4), int(11 + math.sin(an) * 4), int(9 + math.cos(an) * 7.4), int(10 + math.sin(an) * 8), M if k % 2 else D) for k, an in enumerate((-3.1, -2.6, -2.1, -1.57, -1., -.5, 0))]; ell(a, 9, 12, 5, 5.2, M, L); ell(a, 9, 13, 2.2, 3, H_, W); rect(a, 9, 11, 10, 16, K); dot(5, 3, H_); dot(13, 3, H_)
    else:
        leaf(a, 9, 23, 1, 8, T); leaf(a, 8, 23, -1, 8, T); R7 = ['#ff7c8c', '#ffb868', '#fff08c', '#8cf0a0', '#80dcff', '#a098ff', '#f09cff']; [ell(a, 9 + math.cos(-math.pi + k * math.pi / 6) * 5.4, 14 + math.sin(-math.pi + k * math.pi / 6) * 6.4, 2.2, 3.1, hx(R7[k])) for k in range(7)]; [ell(a, 9 + math.cos(-math.pi + .25 + k * math.pi / 5.4) * 3, 14 + math.sin(-math.pi + .25 + k * math.pi / 5.4) * 4, 1.8, 2.6, M if k % 2 else W) for k in range(5)]; ell(a, 9, 12, 2, 2.4, H_, W); ell(a, 9, 4, 1.8, 1.8, W); dot(5, 4, hx('#ffe890')); dot(13, 4, hx('#ffe890')); dot(9, 1, hx('#ffe890'))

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
            elif st == 2: line(a, 9, 23, 9, 13, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T); leaf(a, 9, 15, 1, 5, T); leaf(a, 8, 15, -1, 5, T); B_ = {'thanhlinh': '#d8fff0', 'camlo': '#f04c34', 'xichviem': '#e8402c', 'kimlien': '#f2b632', 'linhchi': '#c8843c', 'nhansam': '#d8343c', 'tuyetlien': '#f4cc50', 'bangtam': '#e4f8ff', 'tuvan': '#9a58e0', 'uminh': '#7ae8ff'}[hid]; ell(a, 9, 11, 1.8, 2.2, hx(B_))
            else:
                if hid == 'thanhlinh':
                    for x, h, s in ((9, 19, 0), (7, 15, -1), (11, 16, 1), (5, 11, -1), (13, 11, 1)):
                        for k in range(h): xx = x + s * (k * k // 70 if s else 0); a[23 - k, int(np.clip(xx, 1, 16))] = (*T[1 + (k > 5) + (k > h - 5)], 255); a[23 - k, int(np.clip(xx + 1, 1, 16))] = (*T[0 + (k > 5) + (k > h - 5)], 255)
                    for x, y in ((9, 4), (5, 9), (13, 8)): ell(a, x, y, 1.6, 1.6, hx('#d8fff0'))
                elif hid == 'camlo':
                    line(a, 9, 23, 9, 12, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T)
                    for k in range(6): an = k * math.pi / 3 + .3; ell(a, 9 + math.cos(an) * 3.8, 8 + math.sin(an) * 3.8, 2.4, 2.4, hx('#f04c34'), hx('#ff9c84'))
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
                        line(a, int(x), int(y), int(x), 23, hx('#a8663f')); line(a, int(x) + 1, int(y), int(x) + 1, 23, hx('#7a4630')); ell(a, x, y, r, r * .55, hx('#7a4a1e')); ell(a, x, y - 1, r * .88, r * .42, hx('#c8843c'), hx('#f4d09c')); 
                elif hid == 'nhansam':
                    ell(a, 9, 19, 3.6, 4, hx('#e2b06c'), hx('#fbe0a8')); line(a, 7, 22, 4, 24, hx('#c48c4c')); line(a, 11, 22, 14, 24, hx('#c48c4c')); line(a, 9, 15, 9, 10, T[1]); leaf(a, 9, 11, 1, 6, T); leaf(a, 8, 11, -1, 6, T); ell(a, 9, 5, 3.2, 2.6, hx('#d8343c'), hx('#ff9a8c')); a[18, 8] = a[18, 10] = (*hx('#5c3420'), 255)
                elif hid == 'tuyetlien':
                    leaf(a, 9, 22, 1, 7, T); leaf(a, 8, 22, -1, 7, T)
                    for k in range(8): an = k * math.pi / 4; ell(a, 9 + math.cos(an) * 4.6, 12 + math.sin(an) * 4., 2.6, 2.6, hx('#f4cc50'))
                    for k in range(6): an = k * math.pi / 3 + .4; ell(a, 9 + math.cos(an) * 2.6, 11 + math.sin(an) * 2.4, 2.2, 2.2, hx('#fff4c0'))
                    ell(a, 9, 11, 1.6, 1.6, hx('#e8962c'))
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
    for hid, lf, cs, kind in MIX:
        T = [hx(v) for v in LF[lf]]; C = [hx(v) for v in {'tiensam': '#c0904c #f4d490 #fff6d4 #d8343c', 'phuongvu': '#c02828 #ff7c2c #ffd854 #48d0c0', 'nganha': '#2c2c84 #6c6ce4 #ccd4ff #ffffff', 'longhon': '#146c50 #34c48c #b4ffd0 #ffe060', 'honnguyen': '#7c48d8 #ffb8f0 #ffffff #ffe890'}[hid].split()] if len(cs) == 5 else tones(cs)
        for st in range(4):
            a = blank(18, 26)
            if st == 0: [ell(a, x, y, 1.7, 1.4, C[1]) for x, y in ((5, 21), (9, 19), (12, 22))]; a[18, 9] = (*C[2], 255)
            elif st == 1: line(a, 9, 22, 9, 18, T[1]); leaf(a, 9, 18, 1, 4, T); leaf(a, 8, 18, -1, 4, T); a[16, 9] = (*C[1], 255)
            elif st == 2: line(a, 9, 23, 9, 13, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T); leaf(a, 9, 15, 1, 5, T); leaf(a, 8, 15, -1, 5, T); ell(a, 9, 10.5, 2.3, 2.8, C[1], C[2])
            else: bloom(a, kind, T, C, ell, line, leaf)
            a[0] = a[-1] = 0; a[:, 0] = a[:, -1] = 0; cells.append(rim(a))
    ALL = HERBS + [m[0] for m in MIX]; img(np.concatenate([np.concatenate(cells[i * 4:i * 4 + 4], 1) for i in range(len(ALL))], 0)).save(f'{OUT}/herbs.png', optimize=True); META['herbs'] = ALL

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
    I['tim'] = rim(a); I.update(zip(FINDS, finds())); k = list(I); img(np.concatenate([I[i] for i in k], 1)).save(f'{OUT}/items.png', optimize=True); META['items'] = k

# ---------- battle effects: the white-on-black pictures of the game, 48 x 48, five steps of light. The game gives them their colours
def fx():
    names = sorted(f[:-5] for f in os.listdir(f'{ART}/fx') if f.endswith('.webp')); cells = []
    for n in names:
        im = Image.open(f'{ART}/fx/{n}.webp').convert('RGB'); a = np.asarray(im).astype(float).max(2); S = max(a.shape); sq = np.zeros((S, S)); y, x = (S - a.shape[0]) // 2, (S - a.shape[1]) // 2; sq[y:y + a.shape[0], x:x + a.shape[1]] = a
        s = np.asarray(Image.fromarray(sq.astype('float32')).resize((48, 48), Image.BOX)); s = np.clip(s / max(np.percentile(s, 99.3), 30), 0, 1) ** .8; lv = np.digitize(s, [.2, .36, .55, .78]); cells.append((lv * 60).astype('uint8'))
    Image.fromarray(np.concatenate(cells, 1)).save(f'{OUT}/fx.png', optimize=True); META['fx'] = names


# ---------- the wide world: the cloud sea, the edges of the islands, towns and wonders
def sea():
    """256 x 256, seamless: heaps of cloud in rows, each lit from above, over a deep blue."""
    N = 256; R = rng(301); a = np.zeros((N, N, 3), 'uint8'); C = [hx(v) for v in ('#5f9bd6', '#7fb4e4', '#a3cdf0', '#c8e3f8', '#e6f3fd', '#ffffff')]
    yy, xx = np.mgrid[0:N, 0:N] + .5; base = noise(rng(302), N, N, 22); a[:] = dither(np.clip(base * .9, 0, 1), C[:3]); puffs = []
    for _ in range(34):
        cx, cy, w = R.uniform(0, N), R.uniform(0, N), R.uniform(18, 44)
        if base[int(cy) % N, int(cx) % N] < .36: continue
        for k in range(int(w / 3.4)): u = R.uniform(-1, 1); puffs.append((cx + u * w, cy - (1 - u * u) * R.uniform(0, 9), R.uniform(5, 11) * (1.1 - abs(u) * .55), cy))
    for x, y, r_, cy in sorted(puffs, key=lambda p: p[3] * 1000 + p[1]):
        dx = (xx - x + N / 2) % N - N / 2; dy = (yy - y + N / 2) % N - N / 2; d = np.hypot(dx, dy); m = (d < r_) & (dy < r_ * .62); v = (dy / r_) * .8 + dx / r_ * .22; a[m] = np.array(C)[np.where(v < -.42, 5, np.where(v < .02, 4, np.where(v < .36, 3, 2)))[m]]
    img(a).save(f'{OUT}/sea.png', optimize=True)

ROCK = {'xuan': ['#4a3c48', '#6a5660', '#8c7678', '#b09a90'], 'ha': ['#4a3c48', '#6a5660', '#8c7678', '#b09a90'], 'thu': ['#4c3638', '#72504a', '#987060', '#bc947a'], 'dong': ['#44587a', '#6480a4', '#8eaccc', '#c4dcee'], 'thanhvan': ['#33424c', '#4c6068', '#6c8484', '#94aca0'], 'hannguyet': ['#1c2850', '#2c3e70', '#425c94', '#6484bc'], 'xichviem': ['#281820', '#44282e', '#643a3a', '#8c5448'], 'loivan': ['#261e4a', '#3c3068', '#584a90', '#8070bc'], 'thankhu': ['#6a5238', '#927450', '#b8986c', '#dcc298']}
def edges(name):
    """Where land stops. 0-3: the torn rock hanging under an island (16 x 48); then a wall of rock in courses (top, middle, foot, two of each) and two steps."""
    K = [hx(c) for c in ROCK[name]]; G = [hx(c) for c in LOOK[name][0]]; s = blank(16 * 17, 48)
    for v in range(4):
        r = rng(400 + v); n = noise(r, 48, 16, 1.3, False); col = nd.gaussian_filter1d(rng(410 + v).random(16), 1.1, mode='wrap'); col = (col - col.min()) / (np.ptp(col) + .01); yy, xx = np.mgrid[0:48, 0:16]; end = 26 + col * 20; m = yy < end[xx]
        t = .86 - yy / 56 + (col[xx] - .5) * .34 + (n - .5) * .5 - ((yy % 11) < 2) * .16; a = blank(16, 48); a[m, :3] = np.array(K)[np.clip((t * 4).astype(int), 0, 3)[m]]; a[m, 3] = 255; g = yy < 3 + (n * 5); a[g & m, :3] = G[3]; a[(yy < 2), :3] = G[0]; low = m & (yy > end[xx] - 5); a[low, :3] = K[0]; s[:, v * 16:v * 16 + 16] = a
    for j in range(3):
        for v in range(2):
            n = noise(rng(430 + v), 16, 16, 1.1); yy, xx = np.mgrid[0:16, 0:16]; t = .62 - j * .1 + (n - .5) * .6 + np.sin((xx + v * 5) * math.pi / 4) * .13 - ((yy % 8) == 7) * .22 + ((yy % 8) == 0) * .14; a = blank(16, 16); a[..., :3] = np.array(K)[np.clip((t * 4).astype(int), 0, 3)]; a[..., 3] = 255
            if j == 0: g = yy < 2 + n * 5; a[g, :3] = G[3]; a[yy < 2, :3] = G[2]
            if j == 2: a[yy > 13, :3] = K[0]
            x = 64 + (j * 2 + v) * 16; s[:16, x:x + 16] = a
    a = blank(16, 16); ST = [hx(c) for c in ('#77758c', '#a5a3b4', '#cfcdd9', '#eceaf2')]
    for y in range(16): a[y, :, :3] = ST[3] if y % 4 == 0 else ST[2] if y % 4 == 1 else ST[1] if y % 4 == 2 else ST[0]
    a[..., 3] = 255; s[:16, 160:176] = a; b = a.copy(); b[:, :2, :3] = ST[0]; s[:16, 176:192] = b
    PV = [hx(c) for c in {'xichviem': ('#3c2a34', '#5c4048', '#785860', '#947078'), 'loivan': ('#3e345c', '#5c5080', '#7868a0', '#9c8cc0'), 'thankhu': ('#a88c60', '#d8c090', '#f0dcb0', '#fff4d8'), 'hannguyet': ('#3a4c80', '#5870a8', '#7890c8', '#a0b8e8'), 'dong': ('#8ca4c4', '#b4c8e0', '#d4e2f0', '#f4faff'), 'thanhvan': ('#68807c', '#94aaa0', '#b4c8b8', '#d8e4d0')}.get(name, ('#9a8a86', '#c4b4a4', '#dccfbc', '#efe6d4'))]   # paving: big worn flags
    for v in range(4):
        n = noise(rng(470 + v), 16, 16, 1.4); yy, xx = np.mgrid[0:16, 0:16]; cut = 8 if v % 2 == 0 else 5; seam = (yy % 8 == 7) | ((yy < 8) & (xx == cut)) | ((yy >= 8) & (xx == (cut + 7) % 16)); t = .62 + (n - .5) * .36; a = blank(16, 16); a[..., :3] = np.array(PV)[np.clip((t * 4).astype(int), 1, 3)]; a[seam, :3] = PV[1]; a[(yy % 8 == 0) & ~seam, :3] = PV[3]; a[..., 3] = 255; s[:16, 192 + v * 16:208 + v * 16] = a
    a = blank(16, 16); yy, xx = np.mgrid[0:16, 0:16]; a[..., :3] = np.array([hx('#c98f5c'), hx('#b5794e')])[(yy // 4) % 2]; a[yy % 4 == 0, :3] = hx('#e0ac78'); a[yy % 4 == 3, :3] = hx('#7a4630'); a[..., 3] = 255; s[:16, 256:272] = a; img(s).save(f'{OUT}/edge_{name}.png', optimize=True)

def world():
    P = {}; pal = lambda *c: [hx(v) for v in c]
    TEAL, RED, GRN, VIO, GLD, SNW = pal('#16283f', '#1f4560', '#2e6c86', '#57a5ae', '#f2cf70'), pal('#3a1424', '#6e2230', '#a63a3c', '#d86a50', '#f2cf70'), pal('#173a36', '#235a48', '#37805a', '#66b074', '#f2cf70'), pal('#221a48', '#3a2c70', '#57459c', '#8c78cc', '#e8d0ff'), pal('#5a3614', '#8f5c1c', '#cc9430', '#f2cc60', '#fff2b0'), pal('#3a5680', '#6488b0', '#a8cce4', '#e6f4fc', '#ffffff')
    WALL, SH, WOOD, WD, WL = hx('#fbeed6'), hx('#e0c9a6'), hx('#98523a'), hx('#5c2d2a'), hx('#c67c54'); ST = pal('#6c6a82', '#918fa6', '#b9b7c8', '#dddbe6')
    def post(a, x, y0, y1, w=4, c=('#d8664e', '#b43e3c', '#7a2230')): c = [hx(v) for v in c]; rect(a, x, y0, x + w, y1, c[1]); rect(a, x, y0, x + 1, y1, c[0]); rect(a, x + w - 1, y0, x + w, y1, c[2])
    def lamp(a, x, y, c='#e8483c'): rect(a, x - 3, y, x + 4, y + 8, hx(c)); rect(a, x - 2, y + 1, x + 1, y + 7, hx('#ff9a54')); rect(a, x - 1, y + 2, x + 1, y + 5, hx('#ffe08a')); rect(a, x - 2, y - 1, x + 3, y, hx('#f2c860')); rect(a, x - 2, y + 8, x + 3, y + 9, hx('#f2c860')); rect(a, x, y + 9, x + 1, y + 12, hx('#f2c860'))
    def window(a, x, y, w, h, lit='#ffe59a'):
        rect(a, x, y, x + w, y + h, WD); rect(a, x + 1, y + 1, x + w - 1, y + h - 1, hx(lit)); rect(a, x + 1, y + 1, x + w - 1, y + 3, hx('#fff6d4'))
        for k in range(x + 3, x + w - 1, 4): rect(a, k, y + 1, k + 1, y + h - 1, WOOD)
        rect(a, x + 1, y + h // 2, x + w - 1, y + h // 2 + 1, WOOD)
    def base(a, x0, x1, y0, y1): rect(a, x0, y0, x1, y1, ST[1]); rect(a, x0, y0, x1, y0 + 2, ST[3]); rect(a, x0, y1 - 2, x1, y1, ST[0]); [rect(a, x, y0 + 2, x + 1, y1 - 2, ST[0]) for x in range(x0 + 6, x1, 11)]
    def shop(rf, flag, seed):
        a = blank(104, 104); cx = 52; base(a, 10, 94, 92, 101); rect(a, 16, 48, 88, 92, WALL); rect(a, 16, 48, 88, 54, SH); rect(a, 16, 84, 88, 92, hx('#b98a60'))
        for x in (14, 36, 64, 86): post(a, x, 48, 92)
        rect(a, 41, 56, 63, 92, hx('#3a2430')); rect(a, 42, 57, 62, 74, hx('#5a3a3c')); rect(a, 41, 74, 63, 80, hx('#c98f5c')); rect(a, 41, 74, 63, 75, hx('#f0c090')); rect(a, 41, 80, 63, 92, hx('#9a5f3e')); r = rng(seed)
        for k in range(5): c = ['#ff8a5c', '#8ce07a', '#a8e4ff', '#ffd35e', '#e6a0ff'][(k + seed) % 5]; rect(a, 43 + k * 4, 70, 46 + k * 4, 74, hx(c)); rect(a, 43 + k * 4, 70, 44 + k * 4, 71, (255, 255, 255)); c2 = ['#e0a860', '#c86a6a', '#6aa8c8'][int(r.integers(0, 3))]; rect(a, 43 + k * 4, 61, 46 + k * 4, 65, hx(c2))
        window(a, 20, 60, 14, 18); window(a, 70, 60, 14, 18)
        for k in range(8): c = hx(flag) if k % 2 == 0 else hx('#fff4dc'); rect(a, 36 + k * 4, 52, 40 + k * 4, 59 + (k % 2), c)
        roof(a, cx, 20, 30, 49, 9, rf, 4); rect(a, 34, 30, 70, 42, WD); rect(a, 35, 31, 69, 41, hx('#2c1c3c')); [rect(a, 39 + k * 8, 33, 44 + k * 8, 39, hx('#f2c860')) for k in range(4)]; [rect(a, 40 + k * 8, 35, 43 + k * 8, 36, hx('#2c1c3c')) for k in range(4)]; lamp(a, 18, 54); lamp(a, 86, 54)
        rect(a, 95, 44, 97, 96, WOOD); rect(a, 88, 46, 101, 48, WOOD); rect(a, 90, 48, 100, 76, hx(flag)); rect(a, 90, 48, 92, 76, tuple(min(255, v + 40) for v in hx(flag))); d = np.hypot(np.mgrid[0:104, 0:104][1] + .5 - 95, np.mgrid[0:104, 0:104][0] + .5 - 60); a[d < 3.6] = (*hx('#fff4dc'), 255); return rim(a)
    P['shop1'], P['shop2'], P['shop3'] = shop(RED, '#d84c48', 1), shop(GRN, '#3a9a68', 2), shop(VIO, '#6a58c0', 3)
    # the tea house, two floors with an open gallery
    a = blank(152, 146); base(a, 10, 142, 132, 143); rect(a, 18, 88, 134, 132, WALL); rect(a, 18, 88, 134, 95, SH); rect(a, 18, 122, 134, 132, hx('#b98a60'))
    for x in (16, 44, 72, 100, 130): post(a, x, 88, 132, 5)
    window(a, 24, 98, 18, 20); window(a, 110, 98, 18, 20); rect(a, 52, 96, 98, 132, hx('#33202c')); rect(a, 54, 98, 74, 132, hx('#a8603f')); rect(a, 77, 98, 97, 132, hx('#a8603f')); rect(a, 56, 101, 72, 118, hx('#ffeeb8')); rect(a, 79, 101, 95, 118, hx('#ffeeb8')); [rect(a, x, 101, x + 1, 118, hx('#a8603f')) for x in (60, 64, 68, 83, 87, 91)]
    roof(a, 76, 62, 30, 72, 11, GLD, 4); rect(a, 34, 36, 118, 64, WALL); rect(a, 34, 36, 118, 41, SH)
    for x in (32, 54, 95, 117): post(a, x, 36, 64)
    window(a, 40, 44, 12, 14); window(a, 100, 44, 12, 14); window(a, 62, 42, 30, 16); rect(a, 30, 58, 122, 60, hx('#e0a878')); rect(a, 30, 64, 122, 66, hx('#a8704a')); [rect(a, x, 60, x + 1, 64, hx('#a8704a')) for x in range(32, 122, 5)]; roof(a, 76, 8, 30, 54, 10, GLD, 4)
    for x in (22, 48, 103, 129): lamp(a, x, 90)
    P['tea_house'] = rim(a)
    # a pagoda of seven floors
    a = blank(100, 216); base(a, 12, 88, 200, 213); y = 200
    for k in range(6):
        w = 30 - k * 3; h = 18; rect(a, 50 - w, y - h, 50 + w, y, hx('#c8503f') if k % 2 else hx('#d86a50')); rect(a, 50 - w, y - h, 50 + w, y - h + 4, hx('#93302f'))
        for x in (50 - w, 50 - 6 - 4, 50 + 6, 50 + w - 4): post(a, x, y - h, y)
        rect(a, 45, y - h + 5, 55, y, hx('#ffe59a')); rect(a, 49, y - h + 5, 50, y, WOOD); window(a, 50 - w + 6, y - h + 6, max(6, w - 18), 9) if w > 22 else None; window(a, 50 + 12, y - h + 6, max(6, w - 18), 9) if w > 22 else None
        roof(a, 50, y - h - 15, 17, w + 15, 7, TEAL, 4); y -= 31
    rect(a, 48, y - 2, 52, y + 14, hx('#f2c860')); rect(a, 46, y + 4, 54, y + 6, hx('#fff0a8')); rect(a, 47, y - 1, 53, y + 1, hx('#fff0a8')); P['pagoda'] = rim(a)
    # the great hall of the mountain city
    a = blank(224, 172); base(a, 6, 218, 150, 169); [rect(a, 88 - k * 2, 150 + k * 5, 136 + k * 2, 155 + k * 5, ST[3] if k % 2 == 0 else ST[2]) for k in range(4)]; [rect(a, 88 - k * 2, 154 + k * 5, 136 + k * 2, 155 + k * 5, ST[0]) for k in range(4)]; rect(a, 22, 98, 202, 150, WALL); rect(a, 22, 98, 202, 107, hx('#3a6a8c')); rect(a, 22, 105, 202, 107, hx('#f2c860')); rect(a, 22, 140, 202, 150, hx('#b98a60'))
    for x in (20, 50, 80, 139, 169, 198): post(a, x, 98, 150, 6)
    for x in (29, 59, 148, 177): window(a, x, 114, 18, 24)
    rect(a, 90, 108, 136, 150, WD); [(rect(a, x, 110, x + 20, 150, hx('#c8503f')), [rect(a, x + 3 + i * 5, 114 + j * 6, x + 5 + i * 5, 116 + j * 6, hx('#f2c860')) for i in range(4) for j in range(6)]) for x in (92, 114)]
    roof(a, 112, 60, 42, 108, 14, TEAL, 5); rect(a, 52, 42, 172, 64, WALL); rect(a, 52, 42, 172, 47, hx('#3a6a8c')); [post(a, x, 42, 64) for x in (50, 76, 102, 118, 144, 170)]; [window(a, x, 49, 16, 12) for x in (57, 83, 125, 151)]; rect(a, 96, 52, 128, 70, WD); rect(a, 97, 53, 127, 69, hx('#2c1c3c')); [rect(a, 101 + k * 8, 57, 106 + k * 8, 65, hx('#f2c860')) for k in range(3)]; roof(a, 112, 10, 36, 78, 13, TEAL, 5)
    for x in (40, 70, 154, 184): lamp(a, x, 102)
    P['palace'] = rim(a)
    # the broken court of the immortals: gold roof, white stone
    a = blank(168, 140); base(a, 6, 162, 120, 137); 
    for x in (20, 48, 110, 138): rect(a, x, 62, x + 11, 120, hx('#f0e8d4')); rect(a, x, 62, x + 3, 120, (255, 255, 255)); rect(a, x + 8, 62, x + 11, 120, hx('#bca888')); rect(a, x - 2, 60, x + 13, 65, hx('#f2c860')); rect(a, x - 2, 115, x + 13, 120, hx('#d8c8a4'))
    rect(a, 62, 70, 106, 120, hx('#3a2a5c')); d = np.hypot(np.mgrid[0:140, 0:168][1] + .5 - 84, np.mgrid[0:140, 0:168][0] + .5 - 92); a[d < 20] = (*hx('#f2c860'), 255); a[d < 18] = (*hx('#8ce0ff'), 255); a[d < 13] = (*hx('#d4f6ff'), 255); a[d < 7] = (255, 255, 255, 255); roof(a, 84, 30, 34, 80, 13, GLD, 5); roof(a, 84, 8, 24, 44, 9, GLD, 5); P['court'] = rim(a)
    # a wide street gate
    a = blank(132, 112)
    for x in (18, 46, 78, 106): post(a, x, 44, 104, 8); rect(a, x - 3, 98, x + 11, 109, ST[1]); rect(a, x - 3, 98, x + 11, 100, ST[3])
    rect(a, 14, 48, 118, 56, hx('#2e6c86')); rect(a, 14, 48, 118, 50, hx('#57a5ae')); rect(a, 14, 62, 118, 66, hx('#b43e3c')); rect(a, 44, 40, 88, 60, WD); rect(a, 46, 42, 86, 58, hx('#2c1c3c')); [rect(a, 50 + k * 12, 46, 57 + k * 12, 54, hx('#f2c860')) for k in range(3)]; roof(a, 32, 26, 20, 30, 7, RED, 4); roof(a, 100, 26, 20, 30, 7, RED, 4); roof(a, 66, 10, 24, 38, 9, RED, 4); lamp(a, 36, 68); lamp(a, 97, 68); P['archway'] = rim(a)
    # lanterns on a line
    a = blank(112, 66); post(a, 4, 8, 63, 4, ('#c98f5c', '#a8663f', '#6b4234')); post(a, 104, 8, 63, 4, ('#c98f5c', '#a8663f', '#6b4234'))
    for x in range(8, 105): a[int(11 + math.sin((x - 8) / 96 * math.pi) * 10), x] = (*WD, 255)
    for k, x in enumerate((20, 38, 56, 74, 92)): y = int(11 + math.sin((x - 8) / 96 * math.pi) * 10); lamp(a, x, y + 2, ['#e8483c', '#f2a030', '#e8483c', '#6a9ae0', '#e8483c'][k])
    P['lights'] = rim(a)
    # the bell
    a = blank(84, 104); base(a, 8, 76, 90, 101); [post(a, x, 42, 90, 5) for x in (14, 65)]; rect(a, 14, 44, 70, 48, WOOD); BR = pal('#5c3a24', '#8f6230', '#c8943e', '#f6d676'); yy, xx = np.mgrid[0:104, 0:84] + .5; m = (yy > 50) & (yy < 82) & (np.abs(xx - 42) < 9 + np.clip((yy - 50) / 32, 0, 1) ** .6 * 6); a[m] = (*BR[1], 255); a[m & (xx < 42)] = (*BR[2], 255); a[m & (xx < 34)] = (*BR[3], 255); [rect(a, 28, y, 57, y + 1, BR[0]) for y in (60, 74)]; rect(a, 40, 46, 44, 51, BR[0]); roof(a, 42, 14, 30, 38, 10, GRN, 4); P['bell'] = rim(a)
    # well, boat of the sky, hut in the snow
    a = blank(44, 52); [rect(a, x, 12, x + 3, 40, WOOD) for x in (6, 35)]; rect(a, 4, 8, 40, 13, hx('#2e6c86')); rect(a, 4, 8, 40, 10, hx('#57a5ae')); rect(a, 20, 13, 21, 28, hx('#d8b080')); yy, xx = np.mgrid[0:52, 0:44] + .5; e = ((xx - 22) / 16) ** 2 + ((yy - 36) / 7) ** 2; rect(a, 6, 36, 38, 47, ST[1]); rect(a, 6, 36, 12, 47, ST[2]); rect(a, 32, 36, 38, 47, ST[0]); a[e < 1] = (*ST[3], 255); a[e < .62] = (*hx('#24506e'), 255); a[((xx - 22) / 16) ** 2 + ((yy - 47) / 4) ** 2 < 1] = (*ST[0], 255); P['well'] = rim(a)
    a = blank(168, 128); yy, xx = np.mgrid[0:128, 0:168] + .5; H = pal('#4a2428', '#7a4034', '#a8603f', '#d89a68'); u = (xx - 84) / 76; top = 86 - 16 * np.abs(u) ** 2.4; bot = 120 - 26 * np.abs(u) ** 2.2; m = (np.abs(u) < 1) & (yy > top) & (yy < bot); a[m] = (*H[1], 255); a[m & ((yy - top) < 5)] = (*H[3], 255); a[m & ((yy - top) > 5) & (((yy + np.abs(u) * 10).astype(int) % 7) < 1)] = (*H[0], 255); a[m & ((yy - top) > 5) & ((yy - top) < 12)] = (*H[2], 255); a[m & ((yy - top) > 11) & ((yy - top) < 13)] = (*hx('#f2c860'), 255)
    rect(a, 58, 62, 110, 84, WALL); [post(a, x, 62, 86) for x in (56, 82, 108)]; window(a, 63, 67, 16, 12); window(a, 89, 67, 16, 12); roof(a, 84, 44, 22, 38, 8, RED, 4); rect(a, 82, 4, 85, 46, WOOD)
    for (sx, sy, w, h) in ((84, 8, 44, 34),):
        for y in range(h): ww = int(w * (.55 + .45 * math.sin(y / h * math.pi * .8 + .5))); rect(a, sx + 2, sy + y, sx + 2 + ww, sy + y + 1, hx('#fff4dc') if y % 9 else hx('#c8a878')); rect(a, sx + ww - 3, sy + y, sx + 2 + ww, sy + y + 1, hx('#dcc49c'))
    for y in range(26): ww = int(26 * math.sin(y / 26 * math.pi * .9 + .2)); rect(a, 80 - ww, 14 + y, 80, 15 + y, hx('#f8e4c0') if y % 8 else hx('#c8a878'))
    lamp(a, 14, 62); lamp(a, 154, 62); P['skyship'] = rim(a)
    a = blank(108, 104); base(a, 10, 98, 92, 101); rect(a, 18, 54, 90, 92, hx('#b07a54')); [rect(a, 18, y, 90, y + 1, hx('#7a4a38')) for y in range(58, 92, 6)]; [post(a, x, 54, 92, 5, ('#d89a68', '#a8663f', '#6b4234')) for x in (16, 87)]; rect(a, 44, 62, 64, 92, WD); rect(a, 46, 64, 62, 92, hx('#8a4a34')); window(a, 23, 64, 16, 14); window(a, 69, 64, 16, 14); roof(a, 54, 16, 42, 50, 8, SNW, 6); P['hut'] = rim(a)
    # swords of the old war, left standing
    def blade(w, h, tone, tilt, seed):
        a = blank(w, h); cx = w / 2; T_ = pal(*tone); n = noise(rng(seed), h, w, 1.1, False)
        for y in range(2, h - 2):
            o = tilt * (1 - y / h); k = y / h
            if k < .2: hw = 2.4 if k > .03 else 3.4; c = WD if (y // 3) % 2 else WOOD
            elif k < .27: hw = w * .42; c = hx('#c8943e')
            else: hw = w * .2; c = None
            for x in range(int(cx + o - hw), int(cx + o + hw) + 1):
                if 0 < x < w - 1: t = (x - cx - o) / hw; cc = c if c is not None else (T_[3] if t < -.35 else T_[2] if t < .1 else T_[1]) if n[y, x] > .2 else T_[0]; a[y, x] = (*cc, 255)
        for x in range(2, w - 2):
            hh = int(4 + 4 * math.sin(x / w * math.pi) + n[5, x] * 3); rect(a, x, h - 2 - hh, x + 1, h - 2, T_[0] if x % 3 else T_[1])
        return rim(a)
    P['sword1'] = blade(34, 104, ('#3c3468', '#6a60a0', '#a49ad0', '#e0d8ff'), 5, 61); P['sword2'] = blade(50, 146, ('#2c3c60', '#50709c', '#8cb4d8', '#e4f6ff'), -6, 62); P['sword3'] = blade(26, 72, ('#4a3440', '#7c5c64', '#b0929a', '#e8d4d4'), 4, 63)
    # a stele with an old story, and chests
    a = blank(30, 44); rect(a, 5, 8, 25, 36, ST[1]); rect(a, 5, 8, 8, 36, ST[3]); rect(a, 22, 8, 25, 36, ST[0]); rect(a, 7, 4, 23, 8, ST[2]); rect(a, 9, 2, 21, 4, ST[3]); [rect(a, 11, y, 20, y + 1, hx('#3c5a78')) for y in range(12, 30, 4)]; [rect(a, 11, y, 14, y + 1, hx('#f2c860')) for y in (12, 20)]; rect(a, 2, 36, 28, 41, ST[1]); rect(a, 2, 36, 28, 37, ST[3]); P['stele'] = rim(a)
    for nm, op in (('box', 0), ('box_open', 1)):
        a = blank(32, 32); rect(a, 4, 16, 28, 29, hx('#8a3a34')); rect(a, 4, 16, 28, 17, hx('#d86a50')); rect(a, 4, 27, 28, 29, hx('#5c1c28')); [rect(a, x, 16, x + 3, 29, hx('#f2c860')) for x in (6, 23)]
        if op: rect(a, 4, 12, 28, 16, hx('#3a1424')); rect(a, 6, 13, 26, 16, hx('#ffe59a')); rect(a, 4, 3, 28, 11, hx('#a63a3c')); rect(a, 4, 3, 28, 5, hx('#d86a50')); [rect(a, x, 3, x + 3, 11, hx('#f2c860')) for x in (6, 23)]
        else: rect(a, 4, 9, 28, 17, hx('#a63a3c')); rect(a, 4, 9, 28, 11, hx('#e88a68')); [rect(a, x, 9, x + 3, 17, hx('#f2c860')) for x in (6, 23)]; rect(a, 13, 13, 19, 20, hx('#f2c860')); rect(a, 15, 15, 17, 18, WD)
        P[nm] = rim(a)
    # the moon shrine: a round gate holding its own moon
    a = blank(92, 104); yy, xx = np.mgrid[0:104, 0:92] + .5; base(a, 6, 86, 90, 101); d = np.hypot(xx - 46, yy - 52); m = (d < 39) & (yy < 91); a[m] = (*ST[2], 255); a[m & (d > 36)] = (*ST[3], 255); a[m & (d < 31)] = (*hx('#243a7c'), 255); a[m & (d < 29)] = (*hx('#3a5cac'), 255); a[m & (d < 22)] = (*hx('#f4fbff'), 255); a[m & (np.hypot(xx - 53, yy - 47) < 18)] = (*hx('#3a5cac'), 255); [a.__setitem__((slice(y, y + 2), slice(x, x + 2)), (255, 255, 255, 255)) for x, y in ((60, 36), (66, 54), (54, 66), (58, 48))]; a[m & (d > 31) & (np.abs(np.sin(np.arctan2(yy - 52, xx - 46) * 6)) < .2)] = (*hx('#8cb8f0'), 255); P['moon_gate'] = rim(a)
    # a mountain of fire
    a = blank(200, 138); yy, xx = np.mgrid[0:138, 0:200] + .5; n = noise(rng(71), 138, 200, 2.2, False); K = pal('#281820', '#44282e', '#643a3a', '#8c5448', '#b07058'); u = np.clip((yy - 14) / 120, 0, 1); hw = 24 + 72 * u ** .8 + (n - .5) * 8; m = (yy > 14 + np.abs(xx - 100) * .1) & (np.abs(xx - 100) < hw) & (yy < 134); t = .62 - (xx - 100) / hw * .34 + (n - .5) * .7 - u * .12; a[m] = np.concatenate([np.array(K), np.full((5, 1), 255)], 1)[np.clip((t * 5).astype(int), 0, 4)[m]]; cr = ((xx - 100) / 22) ** 2 + ((yy - 20) / 7) ** 2; a[cr < 1.25] = (*K[0], 255); a[cr < .8] = (*hx('#ff7a2c'), 255); a[cr < .4] = (*hx('#ffd060'), 255)
    for x0, s_, l in ((92, -.16, 100), (108, .2, 82), (100, .03, 112)):
        for k in range(l): x = int(x0 + s_ * k + math.sin(k * .2 + x0) * 3); w_ = 1 + (k < l * .6); a[22 + k, x - w_:x + w_ + 1] = (*hx('#ff6a24' if k % 9 else '#ffc050'), 255); a[22 + k, x] = (*hx('#ffb040'), 255)
    P['volcano'] = rim(a)
    # Côn, the great fish that swims under the clouds
    a = blank(230, 104); yy, xx = np.mgrid[0:104, 0:230] + .5; Q = pal('#243a74', '#34549c', '#4c78c4', '#7cacec', '#c8e4ff'); u = (xx - 20) / 176; h_ = np.where((u > 0) & (u < 1), 30 * np.sin(np.clip(u, 0, 1) ** .62 * math.pi) ** .72, 0); cy = 52 + np.sin(u * 3) * 4; m = (np.abs(yy - cy) < h_); v = (yy - cy) / np.maximum(h_, 1); a[m] = (*Q[2], 255); a[m & (v < -.35)] = (*Q[3], 255); a[m & (v < -.74)] = (*Q[4], 255); a[m & (v > .3)] = (*Q[1], 255); be = m & (v > .5) & (u > .45); a[be] = (*hx('#dcecfc'), 255); a[be & ((xx.astype(int) % 6) < 1)] = (*hx('#9cbce4'), 255)
    for s_ in (-1, 1):
        f = (xx > 2) & (xx < 34) & (np.abs(yy - (52 + s_ * (34 - xx) * .78)) < 2 + (34 - xx) * .2) & (xx > 4); a[f] = (*Q[2 if s_ < 0 else 1], 255)
    fin = (np.abs(xx - 120 + (yy - 66) * .9) < 13 - (yy - 66) * .32) & (yy > 66) & (yy < 98); a[fin] = (*Q[1], 255); a[fin & ((xx.astype(int) + yy.astype(int)) % 7 < 1)] = (*Q[3], 255); rect(a, 172, 46, 177, 51, INK); rect(a, 173, 47, 175, 49, (255, 255, 255)); R = rng(75)
    for _ in range(46): x, y = R.integers(30, 180), R.integers(28, 62); 
    for k in range(40):
        x, y = int(R.integers(30, 180)), int(R.integers(26, 60))
        if m[y, x] and v[y, x] < .2: a[y:y + 2, x:x + 2] = (*Q[4], 255)
    P['kun'] = rim(a)
    # stalls of the street market
    for nm, c1, goods in (('stall2', '#4a9a84', ('#8cc8f0', '#c8d8e8', '#ff9a7a')), ('stall3', '#6a58c0', ('#ffd35e', '#ff8fb4', '#a8e4ff')), ('stall4', '#e09030', ('#ff8a5c', '#e8402c', '#8ce07a'))):
        a = blank(66, 66); [post(a, x, 22, 62, 4, ('#c98f5c', '#a8663f', '#6b4234')) for x in (5, 57)]; rect(a, 5, 42, 61, 46, hx('#e0a878')); rect(a, 5, 42, 61, 43, hx('#f8d0a0')); rect(a, 6, 46, 60, 61, hx('#b5794e')); rect(a, 6, 58, 60, 61, hx('#7a4630')); 
        for k in range(8): x = 9 + k * 6; c = hx(goods[k % 3]); d = np.hypot(np.mgrid[0:66, 0:66][1] + .5 - x - 2, np.mgrid[0:66, 0:66][0] + .5 - 39); a[d < 3.4] = (*c, 255); a[int(37), x + 1] = (255, 255, 255, 255)
        for x in range(1, 65):
            q = (x - 1) // 8 % 2; b = 22 + (3 if (x - 1) % 8 in (2, 3, 4, 5) else 1)
            for y in range(5, b): a[y, x] = (*(tuple(min(255, int(v * (1.14 if y < 10 else 1 if y < b - 3 else .8))) for v in hx(c1)) if q else (hx('#fffaf0') if y < 10 else hx('#f6e4c8') if y < b - 3 else hx('#d4b88c'))), 255)
        rect(a, 2, 3, 64, 5, hx('#98523a')); P[nm] = rim(a)
    # the World Tree, from a seedling to the one that touches the sky. Leaves of jade and gold, and lights in them
    JADE = [hx(v) for v in ('#10404a', '#17606a', '#258a80', '#4cba94', '#94e4a8', '#e0ffd0')]; gold = ['#ffe27a', '#fff8d0', '#ffb04a']
    def fruit(a, n, seed, top, bot):
        R = rng(seed); ys, xs = np.nonzero(a[..., 3] > 0); ok = [(x, y) for x, y in zip(xs, ys) if top < y < bot]
        for k in range(n): x, y = ok[int(R.integers(0, len(ok)))]; d = np.hypot(np.mgrid[0:a.shape[0], 0:a.shape[1]][1] - x, np.mgrid[0:a.shape[0], 0:a.shape[1]][0] - y); a[(d < 2.9) & (a[..., 3] > 0)] = (*hx('#c8862a'), 255); a[d < 2.1] = (*hx(gold[k % 3]), 255); a[y - 1, x - 1] = (255, 255, 255, 255)
    a = blank(28, 30); yy, xx = np.mgrid[0:30, 0:28] + .5; e = ((xx - 14) / 10) ** 2 + ((yy - 25) / 3.4) ** 2; a[e < 1] = (*hx('#7a4f34'), 255); a[(e < .7) & (yy < 25)] = (*hx('#a8754c'), 255); rect(a, 13, 12, 15, 25, JADE[3]); rect(a, 13, 12, 14, 25, JADE[4]); [a.__setitem__((((xx - 14 - q * 4.6) / 4.6) ** 2 + ((yy - 10 + q * 1) / 2.8) ** 2) < 1, (*c, 255)) for q, c in ((-1, JADE[4]), (1, JADE[3]))]; a[8:10, 8:11] = (*JADE[5], 255); rect(a, 13, 5, 15, 9, hx('#ffe27a')); rect(a, 13, 4, 14, 6, (255, 255, 255)); P['wt0'] = rim(a)
    a = blank(54, 66); bole(a, [(27, 63), (26, 48), (28, 34)], 3.4, 2); paste(a, foliage(54, 66, [(27, 22, 19, 15), (16, 30, 11, 9), (38, 30, 11, 9)], JADE, 501), 0, 0); fruit(a, 4, 1, 12, 40); P['wt1'] = rim(a)
    a = blank(104, 112); bole(a, [(50, 109), (54, 84), (50, 58)], 8, 5); bole(a, [(53, 76), (70, 60)], 3.6, 2); bole(a, [(52, 72), (34, 56)], 3.6, 2); bole(a, [(44, 110), (36, 110)], 3, 1); bole(a, [(56, 110), (68, 110)], 3, 1); paste(a, foliage(104, 112, [(52, 32, 32, 24), (28, 50, 24, 17), (76, 50, 24, 17), (52, 52, 30, 14)], JADE, 502), 0, 0); fruit(a, 10, 2, 14, 64); P['wt2'] = rim(a)
    def great(w, h, seed, scale, n, house):
        a = blank(w, h); cx = w // 2; k = scale; bole(a, [(cx - 4 * k, h - 3), (cx + 5 * k, h - 34 * k), (cx - 2 * k, h - 74 * k)], 15 * k, 9 * k); [bole(a, [(cx + q * 8 * k, h - 10 * k), (cx + q * 26 * k, h - 4), (cx + q * 36 * k, h - 3)], 5 * k, 2) for q in (-1, 1)]; [bole(a, [(cx, h - 52 * k), (cx + q * 24 * k, h - 74 * k), (cx + q * 42 * k, h - 84 * k)], 6 * k, 3) for q in (-1, 1)]; ty = h - 62 * k
        crown = [(cx, ty - 62 * k, 44 * k, 30 * k), (cx - 38 * k, ty - 36 * k, 34 * k, 24 * k), (cx + 38 * k, ty - 36 * k, 34 * k, 24 * k), (cx, ty - 28 * k, 46 * k, 22 * k), (cx - 54 * k, ty - 12 * k, 20 * k, 13 * k), (cx + 54 * k, ty - 12 * k, 20 * k, 13 * k)]; paste(a, foliage(w, h, crown, JADE, seed, (3.6, 5.6), .8), 0, 0); fruit(a, n, seed, 20, int(ty)); a[a[..., 3] > 0, 3] = 255; a = rim(a)
        if house:
            x, y = cx - 24, int(h - 66 * k); rect(a, x - 6, y + 24, x + 54, y + 28, WOOD); rect(a, x - 6, y + 24, x + 54, y + 25, hx('#f0c090')); rect(a, x - 6, y + 28, x + 54, y + 30, WD); rect(a, x, y, x + 48, y + 24, WALL); rect(a, x, y, x + 48, y + 4, SH); [post(a, q, y, y + 24) for q in (x - 1, x + 20, x + 45)]; window(a, x + 5, y + 7, 13, 12); rect(a, x + 27, y + 5, x + 41, y + 24, WD); rect(a, x + 28, y + 6, x + 40, y + 24, hx('#c98f5c')); rect(a, x + 29, y + 8, x + 39, y + 16, hx('#ffe59a')); roof(a, x + 24, y - 22, 16, 32, 7, RED, 4); lamp(a, x - 2, y + 30); lamp(a, x + 50, y + 30)
            for j in range(y + 30, h - 6, 5): rect(a, cx + 11, j, cx + 21, j + 1, hx('#d8a878')); rect(a, cx + 11, j, cx + 12, j + 5, WD); rect(a, cx + 20, j, cx + 21, j + 5, WD)
        return a
    P['wt3'] = great(164, 168, 503, 1., 16, False); P['wt4'] = great(210, 214, 504, 1.28, 24, True); P['wt5'] = great(250, 252, 505, 1.52, 46, True)
    pack('world', P, 512)

MOUNTS = ['kiem', 'may', 'holo', 'sen', 'hac', 'but', 'rong', 'kimdiep']
def mounts():
    """What one rides over the clouds: for each a side view (60 x 28, heading right) and an end view (36 x 28)."""
    S_ = blank(96, 28 * len(MOUNTS)); pal = lambda *c: [hx(v) for v in c]
    for i, k in enumerate(MOUNTS):
        a, b = blank(60, 28), blank(36, 28); ya, xa = np.mgrid[0:28, 0:60] + .5; yb, xb = np.mgrid[0:28, 0:36] + .5
        if k == 'kiem':
            C = pal('#3c6c9c', '#8cc4e4', '#d4f0ff', '#ffffff'); rect(a, 18, 12, 52, 17, C[1]); rect(a, 18, 12, 52, 14, C[2]); rect(a, 18, 13, 55, 14, C[3]); rect(a, 52, 12, 56, 16, C[2]); rect(a, 18, 16, 50, 17, C[0]); rect(a, 14, 8, 18, 21, hx('#f2c860')); rect(a, 5, 12, 14, 17, hx('#7a2c3c')); rect(a, 5, 12, 14, 14, hx('#c85a5a')); rect(a, 2, 11, 5, 18, hx('#f2c860'))
            rect(b, 15, 2, 21, 26, C[1]); rect(b, 15, 2, 17, 26, C[2]); rect(b, 17, 1, 19, 27, C[3]); rect(b, 20, 2, 21, 26, C[0]); rect(b, 10, 20, 26, 23, hx('#f2c860'))
        elif k == 'may':
            for t, (w, h) in ((a, (60, 28)), (b, (36, 28))): q = puff(w, 26, pal('#ffffff', '#ffe9b8', '#f2c078'), 21); paste(t, q, 0, 1)
        elif k == 'holo':
            C = pal('#8a4a14', '#d8862c', '#f8b84c', '#ffe8a0')
            for px, rx, ry in ((19, 14, 9.5), (40, 9, 6.6)): d = ((xa - px) / rx) ** 2 + ((ya - 15) / ry) ** 2; a[d < 1] = (*C[1], 255); a[(d < 1) & (ya < 14)] = (*C[2], 255); a[(d < .7) & (ya < 10)] = (*C[3], 255)
            rect(a, 48, 13, 54, 17, hx('#6b4234')); rect(a, 29, 9, 32, 21, hx('#d8403c')); d = ((xb - 18) / 12) ** 2 + ((yb - 15) / 10) ** 2; b[d < 1] = (*C[1], 255); b[(d < 1) & (yb < 14)] = (*C[2], 255); b[(d < .6) & (yb < 10)] = (*C[3], 255)
        elif k == 'sen':
            for t, x_, y_, rx in ((a, xa, ya, 27), (b, xb, yb, 16)): cx = 30 if rx == 27 else 18; d = ((x_ - cx) / rx) ** 2 + ((y_ - 15) / 8) ** 2; t[d < 1] = (*hx('#2c8458'), 255); t[(d < .84) & (y_ < 17)] = (*hx('#4cb474'), 255); t[(d < .5) & (y_ < 15)] = (*hx('#84dc94'), 255); q = np.arctan2(y_ - 15, (x_ - cx) / 2); t[(d < .9) & (np.abs(np.sin(q * 4)) < .12)] = (*hx('#c4f4b4'), 255)
            rect(a, 50, 6, 54, 13, hx('#ff9cc0')); rect(a, 51, 5, 53, 8, hx('#ffe2ec'))
        elif k == 'hac':
            W_ = pal('#8ca4c0', '#c8d8e8', '#f4f8ff', '#ffffff'); im = Image.new('RGBA', (60, 28)); d = ImageDraw.Draw(im); d.polygon([(6, 20), (24, 12), (44, 12), (36, 20), (20, 23)], fill=(*W_[2], 255)); d.polygon([(24, 12), (30, 3), (38, 12)], fill=(*W_[1], 255)); d.polygon([(20, 14), (10, 5), (30, 13)], fill=(*W_[3], 255)); d.polygon([(42, 13), (54, 5), (47, 16)], fill=(*W_[2], 255)); d.polygon([(52, 6), (58, 9), (53, 9)], fill=(*hx('#e8483c'), 255)); d.line([(20, 23), (36, 20), (44, 12)], fill=(*W_[0], 255)); a = np.array(im); im = Image.new('RGBA', (36, 28)); d = ImageDraw.Draw(im); d.polygon([(2, 9), (18, 15), (34, 9), (18, 22)], fill=(*W_[2], 255)); d.polygon([(2, 9), (18, 15), (18, 22)], fill=(*W_[3], 255)); d.polygon([(15, 12), (18, 3), (21, 12)], fill=(*W_[1], 255)); b = np.array(im)
        elif k == 'kimdiep':
            G_ = pal('#a8641c', '#e8a42c', '#ffd85c', '#fff8c8')
            for t, x_, y_, rx, cx in ((a, xa, ya, 26, 29), (b, xb, yb, 15, 18)): d = np.abs(x_ - cx) / rx; top = 11 - 4 * d ** 3; bot = 20 - 8 * d ** 2.2; m = (d < 1) & (y_ > top) & (y_ < bot); t[m] = (*G_[1], 255); t[m & (y_ < top + 3)] = (*G_[2], 255); t[m & (y_ < top + 1.2)] = (*G_[3], 255); t[m & (y_ > bot - 2.4)] = (*G_[0], 255); t[m & (np.abs(y_ - top - 4.5) < .6)] = (*G_[3], 255); t[m & ((x_ + y_).astype(int) % 7 == 0) & (y_ > top + 4)] = (*G_[2], 255)
            rect(a, 1, 6, 5, 9, G_[2]); rect(a, 1, 3, 3, 7, G_[3])
        elif k == 'but':
            rect(a, 4, 12, 38, 17, hx('#a8663f')); rect(a, 4, 12, 38, 14, hx('#e0ac78')); rect(a, 2, 11, 6, 18, hx('#f2c860')); rect(a, 36, 10, 41, 19, hx('#2f6a80')); d = ((xa - 47) / 9) ** 2 + ((ya - 14.5) / (5.6 - (xa - 40) * .2)) ** 2; m = (d < 1) & (xa > 40); a[m] = (*hx('#f4ead8'), 255); a[m & (xa > 47)] = (*hx('#3a3050'), 255); a[m & (xa > 47) & (ya < 13)] = (*hx('#6a5c88'), 255); rect(b, 15, 2, 21, 22, hx('#a8663f')); rect(b, 15, 2, 17, 22, hx('#e0ac78')); rect(b, 13, 20, 23, 26, hx('#3a3050'))
        else:
            C = pal('#1c6a5c', '#34a488', '#7ce4bc', '#e4fff0')
            for x in range(4, 46): y = 15 + math.sin(x * .24) * 4.4; w = 1.5 + 3.4 * math.sin(min(1, x / 46) * 2.4); [a.__setitem__((int(y + q), x), (*C[3 if q < -w * .5 else 2 if q < 0 else 1 if q < w * .6 else 0], 255)) for q in np.arange(-w, w, 1) if 1 <= y + q < 27]
            rect(a, 44, 8, 55, 16, C[1]); rect(a, 44, 8, 55, 10, C[2]); rect(a, 53, 12, 58, 16, C[2]); rect(a, 50, 10, 52, 12, INK); rect(a, 42, 4, 48, 6, hx('#f2c860')); rect(a, 40, 3, 43, 5, hx('#f2c860')); rect(a, 44, 16, 50, 19, hx('#ffd35e')); d = ((xb - 18) / 9) ** 2 + ((yb - 14) / 9) ** 2; b[d < 1] = (*C[1], 255); b[(d < 1) & (yb < 12)] = (*C[2], 255); rect(b, 10, 2, 13, 8, hx('#f2c860')); rect(b, 23, 2, 26, 8, hx('#f2c860')); rect(b, 13, 13, 15, 15, INK); rect(b, 21, 13, 23, 15, INK)
        S_[i * 28:i * 28 + 28, :60] = rim(a); S_[i * 28:i * 28 + 28, 60:96] = rim(b)
    img(S_).save(f'{OUT}/mounts.png', optimize=True); META['mounts'] = MOUNTS

FINDS = ['mang', 'laphong', 'tra', 'daobang', 'hoangoc', 'nguyetchau', 'kiemtuy', 'tiendao', 'tienngoc']
def finds():
    """One treasure for each far land, 20 x 20."""
    I = []; yy, xx = np.mgrid[0:20, 0:20] + .5
    def new(): return blank(20, 20)
    a = new(); [rect(a, 10 - w, y, 10 + w, y + 1, hx(c)) for y, w, c in ((3, 1, '#a4e07a'), (4, 1, '#a4e07a'), (5, 2, '#8cc860'), (6, 2, '#c8a060'), (7, 3, '#a8804c'), (8, 3, '#e0c080'), (9, 4, '#c8a060'), (10, 4, '#a8804c'), (11, 4, '#e0c080'), (12, 5, '#c8a060'), (13, 5, '#a8804c'), (14, 5, '#e0c080'), (15, 5, '#c8a060'), (16, 4, '#8a6438'))]; I.append(rim(a))
    a = new(); [a.__setitem__((slice(y, y + 1), slice(x0, x1)), (*hx(c), 255)) for y, x0, x1, c in ((3, 9, 11, '#ff9a3c'), (4, 9, 11, '#ff9a3c'), (5, 8, 12, '#f06a2c'), (6, 3, 5, '#ff9a3c'), (6, 8, 12, '#f06a2c'), (6, 15, 17, '#ff9a3c'), (7, 3, 17, '#f06a2c'), (8, 4, 16, '#e0502c'), (9, 5, 15, '#e0502c'), (10, 3, 17, '#d8402c'), (11, 5, 15, '#c8342c'), (12, 7, 13, '#c8342c'), (13, 9, 11, '#8a3428'), (14, 9, 11, '#8a3428'), (15, 10, 12, '#8a3428'), (16, 11, 13, '#8a3428'))]; a[4:13, 10] = (*hx('#ffd08a'), 255); I.append(rim(a))
    a = new(); [[a.__setitem__((int(y0 - math.sin(k / 8 * 2.6) * 4), x0 + s * k), (*hx('#8cd46c' if q else '#3f9145'), 255)) or a.__setitem__((int(y0 + 1 - math.sin(k / 8 * 2.6) * 4), x0 + s * k), (*hx('#63b255'), 255)) for k in range(7)] for x0, y0, s, q in ((10, 15, 1, 1), (9, 15, -1, 1), (10, 11, 1, 0), (9, 11, -1, 0), (10, 8, 1, 1), (9, 8, -1, 1))]; rect(a, 9, 6, 11, 18, hx('#1f5a3c')); I.append(rim(a))
    def gem(d, m, l, w): a = new(); q = np.abs(xx - 10) * 1.15 + np.abs(yy - 10) * .82; a[q < 7] = (*hx(m), 255); a[(q < 7) & (xx < 10)] = (*hx(l), 255); a[(q < 7) & (xx < 10) & (yy < 9)] = (*hx(w), 255); a[(q < 7) & (xx > 11) & (yy > 10)] = (*hx(d), 255); return a
    I.append(rim(gem('#3c7cc4', '#8cd0f8', '#d4f4ff', '#ffffff'))); I.append(rim(gem('#8e1c1c', '#f0502c', '#ff9a4c', '#ffe89a')))
    a = new(); d = np.hypot(xx - 10, yy - 10); a[d < 7] = (*hx('#a8c8f0'), 255); a[(d < 7) & (xx + yy < 20)] = (*hx('#e4f2ff'), 255); a[np.hypot(xx - 7.6, yy - 7.6) < 2.2] = (255, 255, 255, 255); a[(d < 7) & (xx + yy > 25)] = (*hx('#7090cc'), 255); I.append(rim(a))
    a = new(); [a.__setitem__((slice(17 - k, 18 - k), slice(3 + k, 6 + k)), (*hx('#c4b4ff' if k % 3 else '#ffffff'), 255)) for k in range(12)]; a[14:16, 3:9] = (*hx('#c8943e'), 255); I.append(rim(a))
    a = new(); q = ((xx - 10) / 7) ** 2 + ((yy - 11) / 6.4) ** 2; a[q < 1] = (*hx('#ff9ab0'), 255); a[(q < 1) & (xx < 9)] = (*hx('#ffd0c8'), 255); a[(q < 1) & (yy > 14)] = (*hx('#e8607c'), 255); a[(q < 1) & (np.abs(xx - 10.5) < .6) & (yy < 14)] = (*hx('#e8607c'), 255); rect(a, 9, 2, 11, 6, hx('#6b4234')); rect(a, 11, 3, 16, 5, hx('#63b255')); rect(a, 5, 4, 9, 6, hx('#63b255')); I.append(rim(a))
    a = gem('#c08a2c', '#ffe08a', '#fff6cc', '#ffffff'); a[9:11, 7:13] = (*hx('#ffffff'), 255); I.append(rim(a)); return I

for k in LOOK: ground(k); things(k); edges(k)
build(); terraces(); lives(); herbs(); items(); fx(); shots(); skills(); sea(); world(); mounts(); META['size'] = SIZE
json.dump(META, open(f'{OUT}/scene.json', 'w'), separators=(',', ':'))
