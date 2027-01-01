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
            elif st == 2: line(a, 9, 23, 9, 13, T[1]); leaf(a, 9, 20, 1, 6, T); leaf(a, 8, 20, -1, 6, T); leaf(a, 9, 15, 1, 5, T); leaf(a, 8, 15, -1, 5, T); B_ = {'thanhlinh': '#d8fff0', 'camlo': '#ff9a5c', 'xichviem': '#e8402c', 'kimlien': '#f2b632', 'linhchi': '#d2503c', 'nhansam': '#d8343c', 'tuyetlien': '#ffffff', 'bangtam': '#e4f8ff', 'tuvan': '#9a58e0', 'uminh': '#7ae8ff'}[hid]; ell(a, 9, 11, 1.8, 2.2, hx(B_))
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
build(); terraces(); lives(); herbs(); items(); fx(); shots(); skills(); META['size'] = SIZE
json.dump(META, open(f'{OUT}/scene.json', 'w'), separators=(',', ':'))
