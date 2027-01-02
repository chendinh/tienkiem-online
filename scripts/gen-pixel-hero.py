"""Nông Trại Tu Tiên: the little cultivators, drawn by rules. 32 x 40 a pose, feet on row 38.

  python3 scripts/gen-pixel-hero.py

Shapes are drawn eight times too big and cut to whole pixels, each with its own dark edge, a lit side and a shaded side; faces are placed pixel by pixel.
A sheet has 16 columns and 4 rows. Rows: front, back, right side, special. Columns: idle 0-3, walk 4-9, work 10-13, cast 14-15.
Special row: meditate 0-3, hold up 4, hurt 5, cheer 6-7.
"""
import os, math
import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public/art/pixel')
W, H, S = 32, 40, 8
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)])
INK = '#2b1a33'

def poly(pts):
    im = Image.new('L', (W * S, H * S)); ImageDraw.Draw(im).polygon([(x * S, y * S) for x, y in pts], fill=255); return np.asarray(im.resize((W, H), Image.BOX)) > 127
def ell(cx, cy, rx, ry):
    im = Image.new('L', (W * S, H * S)); ImageDraw.Draw(im).ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=255); return np.asarray(im.resize((W, H), Image.BOX)) > 127
def curve(pts, w0, w1, n=14):
    """A strand: a smooth line through the points, w0 wide at the root and w1 at the tip."""
    m = np.zeros((H, W), bool); P = np.array(pts, float); k = len(P) - 1
    for i in range(n * k + 1):
        t = i / n; j = min(int(t), k - 1); u = t - j; a, b = P[j], P[j + 1]; p0 = P[j - 1] if j else a; p3 = P[j + 2] if j + 2 <= k else b
        q = .5 * ((2 * a) + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3); r = w0 + (w1 - w0) * i / (n * k); m |= ell(q[0], q[1], max(r, .55), max(r, .55))
    return m
sh = lambda m, dx, dy: np.roll(np.roll(m, dy, 0), dx, 1)
edge = lambda m: m & ~(sh(m, 1, 0) & sh(m, -1, 0) & sh(m, 0, 1) & sh(m, 0, -1))

class Pic:
    def __init__(s): s.a = np.zeros((H, W, 4), 'uint8')
    def put(s, m, ramp, line=True, lit=True):
        """ramp: edge, shade, base, light"""
        c = [hx(v) for v in ramp]; s.a[m, :3] = c[2]; s.a[m, 3] = 255; e = edge(m) if line else np.zeros_like(m); inn = m & ~e
        if lit: s.a[inn & ~sh(inn, 1, 1), :3] = c[3]; s.a[inn & ~sh(inn, -1, -1) & sh(inn, 1, 1), :3] = c[1]
        s.a[e, :3] = c[0]
    def dot(s, c, *xy):
        for x, y in xy:
            if 0 <= x < W and 0 <= y < H: s.a[y, x] = (*hx(c), 255)
    def done(s):
        m = s.a[..., 3] > 0; o = (sh(m, 1, 0) | sh(m, -1, 0) | sh(m, 0, 1) | sh(m, 0, -1)) & ~m; o[0] = o[-1] = False; o[:, 0] &= ~m[:, -1]
        s.a[o, :3] = hx(INK); s.a[o, 3] = 255; return s.a

SKIN = ['#c97b5e', '#f0b592', '#ffdcc0', '#ffeedd']
ROBES = {   # robe, lining and sash, ornament
    'm': [(['#6d93b8', '#b3d0e6', '#e6f3fb', '#ffffff'], ['#1f5f78', '#2d8499', '#47adb8', '#8fe0dc'], '#f4c95a'), (['#1e4a3c', '#2f7357', '#4a9c72', '#86cc92'], ['#a8803a', '#d9b050', '#f6dc86', '#fff4c8'], '#fff0b0'),
          (['#5a1f30', '#96303c', '#cf4a48', '#f28a68'], ['#2b2238', '#443650', '#64506e', '#8f7898'], '#f4c95a'), (['#2a2350', '#43397c', '#6558ac', '#9a8ee0'], ['#8a94b8', '#bcc6e2', '#e6ecfa', '#ffffff'], '#a8ecff')],
    'f': [(['#c0668c', '#f2a3bf', '#ffd6e3', '#fff3f6'], ['#a83a68', '#d95a88', '#f58cae', '#ffc0d4'], '#f4c95a'), (['#5a9aa0', '#9cd4d0', '#d4f4ec', '#ffffff'], ['#2f7488', '#48a0ac', '#78cccc', '#b8f0e6'], '#ffb8cc'),
          (['#6a4a9c', '#a084d4', '#d2bdf4', '#f3eaff'], ['#4a3480', '#6b50ac', '#9478d4', '#c4acf4'], '#ffe08a'), (['#a84a2c', '#e07840', '#ffae64', '#ffdc9c'], ['#8a2438', '#bc3848', '#e45a5c', '#ff9a88'], '#fff0b0')],
}
HAIR = {'m': ['#1f1730', '#33264a', '#4b3a68', '#7a66a0'], 'f': ['#3c1e30', '#5e3044', '#864a5c', '#c07f86'], 's': ['#6e6a78', '#9a96a6', '#c8c5d0', '#eeeef4'],
        'w': ['#8c9cb8', '#bccadf', '#e6eef8', '#ffffff'], 'r': ['#4a1c18', '#7c3424', '#b45838', '#e8946a'], 'b': ['#16223e', '#243a66', '#3c5c94', '#7098cc'], 'g': ['#6a4a1c', '#a87c34', '#e0b45c', '#fbe6a4'], 'p': ['#2e1c50', '#4c3080', '#7450b4', '#b090e4'], 'k': ['#14101e', '#24203a', '#3a3458', '#6a6494'], 'n': ['#3a2018', '#5c3628', '#885440', '#b98468']}
TAU = math.tau

def draw(sex, robe, view, kind, i, seller=False, hair=None, beard=False):
    """One pose. view d, u or r; kind idle, walk, work, cast, sit, lift, hurt, cheer; i the frame."""
    R, L, ORN = robe; HR = HAIR[hair or ('s' if seller else sex)]; p = Pic(); f = sex == 'f'
    ph = i / 6 * TAU if kind == 'walk' else i / 4 * TAU; walk = kind == 'walk'; st = math.sin(ph) if walk else 0
    bob = -round(abs(math.cos(ph)) * 1.2) + 1 if walk else (1 if i in (1, 2) and kind in ('idle', 'sit') else 0)
    sway = math.sin(ph + .8) * (1.5 if walk else 1.) ; lag = math.sin(ph - .5) * (1.6 if walk else .9)
    lean = {'work': [-.6, -1.2, 1.6, 1.3], 'cast': [-.3, .6]}.get(kind, [0] * 8)[i % 4 if kind == 'work' else i % 2 if kind == 'cast' else 0]
    dy = bob + (1 if kind == 'work' and i >= 2 else 0) + (5 if kind == 'sit' else 0) - (2 if kind == 'cheer' and i % 2 else 0); cx = 16 + (lean if view == 'r' else 0); hy = 14.3 + dy; by = 23 + dy; foot = 38 - (2 if kind == 'cheer' and i % 2 else 0)
    hxx = cx + (.8 if view == 'r' else 0)
    SH = ['#2a1c30', '#3d2b40', '#574058', '#7c6078']
    # ---- what hangs behind
    def tails(x0, y0, side):
        if f and view != 'u':
            for s in ((-1, 1) if view == 'd' else (-1,)):
                x = x0 + s * 7.6 if view == 'd' else x0 - 6; p.put(curve([(x, hy + 3), (x + s * 1.2 + sway * .5, hy + 10), (x + s * .4 + lag, hy + 15.5)], 2.3, 1), HR)
        if not f and view == 'r': p.put(curve([(x0 - 3.5, y0 + 1), (x0 - 9.5, y0 + 5 + lag * .4), (x0 - 11 - abs(st) * 1.2, y0 + 12 + lag), (x0 - 10 + lag, y0 + 17 + lag)], 2.4, .8), HR)
        if view != 'u':
            r = ['#8a2434', '#c43a44', '#ec6058', '#ffa488'] if not f else L; s = -1 if view == 'r' else 1
            for q in ((s,) if view == 'r' else (-1, 1)): p.put(curve([(x0 + q * 2.5, y0 + 1), (x0 + q * 5.6, y0 - .8 + sway * .4), (x0 + q * 8.2 + lag * .5, y0 + 1.6 + lag * .8)] if not f and view == 'd' else [(x0 + q * (2.5 if not f else 7.5), y0), (x0 + q * 8.6, y0 + 2.5 + sway * .6), (x0 + q * 10.5 + lag * .6, y0 + 7 + lag)], 1.05, .6), r, line=False)
    if view != 'u': tails(hxx, hy - 9.2 if not f else hy - 7, 0)
    # ---- feet
    if kind != 'sit':
        if view == 'r':
            for k, s in ((1, -1), (0, 1)):
                fx = cx + s * st * 4.2 + (0 if walk else s * 1.6); up = max(0, math.cos(ph) * s) * 1.8 if walk else 0; p.put(ell(fx + .8, foot - 1.5 - up, 2.5, 1.7), SH); p.put(poly([(fx - 1.5, 33), (fx + 1.5, 33), (fx + 1.4, foot - 1.8 - up), (fx - 1.4, foot - 1.8 - up)]), L if not f else SKIN, line=False)
        else:
            for s in (-1, 1): up = max(0, st * s) * 2.2; p.put(ell(cx + s * 2.9, foot - 1.5 - up, 2.1, 1.8), SH)
    # ---- robe
    top = by - 1.5
    if kind == 'sit':
        p.put(ell(16, 35, 10.5, 3.6), R); p.put(ell(10.4, 35.4, 4.4, 2.5), R); p.put(ell(21.6, 35.4, 4.4, 2.5), R); p.put(poly([(12, top), (20, top), (21.5, 34), (10.5, 34)]), R)
        if view == 'd': p.put(poly([(14, top), (18, top), (16.6, top + 5), (15.4, top + 5)]), L, line=False); p.put(poly([(11, 31.2), (21, 31.2), (21.2, 33), (10.8, 33)]), L)
    elif view == 'r':
        sw = st * 1.5; p.put(poly([(cx - 3.6, top), (cx + 3.4, top), (cx + 4.6, by + 6), (cx + 5.8 + max(0, sw), 35.4), (cx - 6.2 + min(0, sw) - abs(st), 35.4 - abs(st) * .6), (cx - 4.4, by + 6)]), R)
        p.put(poly([(cx + 1.4, top), (cx + 3.4, top), (cx + 4, by + 5), (cx + 2.6, by + 5)]), L, line=False); p.put(poly([(cx - 4.4, by + 5), (cx + 4.5, by + 5), (cx + 4.7, by + 7.2), (cx - 4.6, by + 7.2)]), L)
        p.put(curve([(cx - 1, by + 7), (cx - 2.2 + lag * .4, by + 10), (cx - 2 + lag, by + 12)], .9, .6), L, line=False)
        for x in range(int(cx - 5), int(cx + 6)): p.dot(L[2], *([(x, 34)] if p.a[34, x, 3] and p.a[35, x, 3] else []))
    else:
        sw = sway * .6 if walk else 0; p.put(poly([(cx - 4.6, top), (cx + 4.6, top), (cx + 5.2, by + 6), (cx + 7.4 + sw, 35.6), (cx - 7.4 + sw, 35.6), (cx - 5.2, by + 6)]), R)
        for x in (-3, 3): p.dot(R[1], *[(int(cx + x + (x > 0) * -1 + (y > 32) * (1 if x > 0 else -1)), y) for y in range(int(by + 8), 35)])
        for x in range(8, 24):
            if p.a[34, x, 3] and p.a[35, x, 3]: p.dot(L[2], (x, 34))
        if view == 'd':
            p.put(poly([(cx - 3, top), (cx + 3, top), (cx + .9, by + 5), (cx - .9, by + 5)]), L, line=False, lit=False); p.dot(L[3], (15, int(top) + 2), (16, int(top) + 2)); p.dot(SKIN[1], (15, int(top)), (16, int(top)), (15, int(top) + 1), (16, int(top) + 1))
        p.put(poly([(cx - 5.2, by + 4.8), (cx + 5.2, by + 4.8), (cx + 5.4, by + 7.3), (cx - 5.4, by + 7.3)]), L)
        if view == 'd': p.dot(ORN, (15, int(by + 5)), (16, int(by + 5)), (15, int(by + 6)), (16, int(by + 6))); p.put(curve([(18.5, by + 7), (19 + lag * .4, by + 10), (19 + lag * .7, by + 12)], .8, .55), L, line=False)
        else: p.put(curve([(15, by + 6), (13.4 + lag * .5, by + 10), (13 + lag, by + 12.5)], .9, .6), L, line=False); p.put(curve([(17, by + 6), (18.6 + lag * .5, by + 10), (19 + lag, by + 12.5)], .9, .6), L, line=False)
    # ---- arms: a sleeve that widens to the cuff, and a small hand
    def arm(sx, sy, hx_, hy_, w=2.7):
        d = np.array([hx_ - sx, hy_ - sy]); n = d / max(.1, np.hypot(*d)); q = np.array([-n[1], n[0]]); a, b = np.array([sx, sy]), np.array([hx_, hy_])
        p.put(ell(hx_ + n[0] * 1.1, hy_ + n[1] * 1.1, 1.5, 1.5), SKIN, lit=False); p.put(poly([a + q * 1.9, b + q * w, b - q * w, a - q * 1.9]) | ell(sx, sy, 1.9, 1.9), R)
        for t in np.linspace(-w * .6, w * .6, 5): c = b + q * t - n * .6; p.dot(L[2], (int(c[0]), int(c[1])))
    ay = by + .6
    if view == 'r':
        sg = math.sin(ph) if walk else 0
        pose = {'work': [(cx + 2, by - 3), (cx - 1.5, by - 6), (cx + 8.5, by + 4.5), (cx + 8, by + 6)], 'cast': [(cx + 4.5, by + 2), (cx + 9.5, by + 1)], 'lift': [(cx + 3, by - 9)] * 4, 'cheer': [(cx + 4, by - 8)] * 4, 'hurt': [(cx - 5, by + 1)] * 8}.get(kind)
        front = pose[i % len(pose)] if pose else (cx + .6 - sg * 4, by + 7.4 - abs(sg) * .8); armf = lambda: arm(cx - .2, ay + .6, *front)
    elif kind == 'sit': armf = lambda: (arm(11.6, ay, 14, by + 7, 2.3), arm(20.4, ay, 18, by + 7, 2.3))
    else:
        g = math.sin(ph) * 1.6 if walk else 0; u = view == 'u'
        P = {'work': [((-6.5, 4), (9, -2)), ((-7, 4), (9.6, -7.5)), ((-1.6, 5), (2.4, 5)), ((-1.6, 6), (2.4, 6.5))], 'cast': [((-6, 4), (2, 1)), ((-7, 5), (1, -1.5))], 'lift': [((-9.6, -9.5), (9.6, -9.5))], 'cheer': [((-10, -4), (10, -4)), ((-10, -7), (10, -7))], 'hurt': [((-9.5, 2), (9.5, 2))]}.get(kind)
        a, b = P[i % len(P)] if P else ((-7.6, 7 + g), (7.6, 7 - g)); armf = lambda: (arm(cx - 4.9, ay, cx + a[0], by + a[1]), arm(cx + 4.9, ay, cx + b[0], by + b[1]))
    late = view == 'd' or view == 'r' and kind != 'cheer'
    high = kind in ('lift', 'cheer') or kind == 'work' and i < 2
    if not high or view == 'u': armf()
    # ---- head
    if view == 'u':
        if f: p.put(poly([(cx - 8.8, hy), (cx + 8.8, hy), (cx + 8 + lag * .4, hy + 9), (cx + 5.6 + lag * .6, hy + 15), (cx + lag * .7, hy + 17.4), (cx - 5.6 + lag * .6, hy + 15), (cx - 8 + lag * .4, hy + 9)]), HR)
        p.put(ell(cx, hy, 9.8, 8.9), HR, line=False) if f else p.put(ell(cx, hy, 9.8, 8.9), HR)
        if f: p.dot(HR[1], *[(int(cx + k + lag * .2 * (y / 8)), int(hy + 4 + y)) for k in (-4, 0, 3) for y in range(0, 10)])
        else: p.put(curve([(cx, hy - 8), (cx + lag * .5, hy), (cx + lag, hy + 9), (cx + lag * 1.5, hy + 14)], 3.1, 1.1), HR)
        p.dot(HR[3], *[(int(cx - 6 + k), int(hy - 4 - (k in (1, 2, 3)))) for k in range(5)])
    else:
        sx = .9 if view == 'r' else 0
        p.put(ell(hxx - sx * 1.2, hy - .2, 9.9, 8.8), HR)                                   # the hair behind the face
        p.put(ell(hxx + sx, hy + 1.6, 8.3 if view == 'd' else 7.9, 7.1), SKIN, line=False, lit=False)
        fy = int(round(hy)); blink = kind == 'sit' or kind == 'idle' and i == 3 and False; X = int(round(hxx))
        EYE = '#2a1838'; IR = '#3f78a8' if not f else '#a8486c'
        def eye(x, w=2):
            if blink or kind in ('cheer',): p.dot(EYE, (x - 1, fy + 3), (x, fy + 4), (x + 1, fy + 4), (x + 2, fy + 3)) if blink else p.dot(EYE, (x - 1, fy + 4), (x, fy + 3), (x + 1, fy + 3), (x + 2, fy + 4)); return
            if kind == 'hurt': p.dot(EYE, (x - 1, fy + 2), (x, fy + 3), (x + 1, fy + 3), (x - 1, fy + 4)) if x < 16 else p.dot(EYE, (x + 2, fy + 2), (x + 1, fy + 3), (x, fy + 3), (x + 2, fy + 4)); return
            for k in range(w): p.dot(EYE, (x + k, fy + 1), (x + k, fy + 2), (x + k, fy + 3)); p.dot(IR, (x + k, fy + 4))
            p.dot('#ffffff', (x, fy + 2)); p.dot(IR if not f else '#d87c9c', (x + w - 1, fy + 4))
            if f: p.dot(EYE, (x - 1 if x < 16 and view == 'd' else x + w, fy + 2))
        if view == 'd':
            eye(X - 5); eye(X + 3); p.dot('#ffab9c', (X - 7, fy + 5), (X - 6, fy + 5), (X + 5, fy + 5), (X + 6, fy + 5)); p.dot('#c2605a', (X - 1, fy + 6), (X, fy + 6))
            if kind in ('cheer', 'lift'): p.dot('#c2605a', (X - 2, fy + 5), (X + 1, fy + 5))
            # fringe: locks that fall from the parting, and one long lock at each side
            locks = [[(-9.6, -1), (-8.8, -5), (-2, -8.6), (.6, -7.5), (-1.6, -2.6), (-3.6, -.6), (-4, -2.4), (-6.2, .6), (-6.8, -1.2), (-8.4, 3.2)], [(9.6, -1), (8.8, -5), (2, -8.6), (-.8, -7.6), (1.2, -3.8), (3.4, -.8), (4, -2.6), (6.2, .5), (6.9, -1.2), (8.4, 3.2)]]
            for l in locks: p.put(poly([(hxx + x, hy + y) for x, y in l]), HR, line=False)
            p.put(poly([(hxx + x, hy + y) for x, y in [(-3.4, -8), (3.8, -8), (3.2, -3.6), (1.2, -.6), (.2, -2.6), (-1.4, -1), (-3, -3.4)]]), HR, line=False)
            for s in (-1, 1): p.put(curve([(hxx + s * 8.6, hy - 1), (hxx + s * 9., hy + 4), (hxx + s * 8.2 + lag * .25, hy + (8.5 if not f else 7))], 1.35, .6), HR, line=False)
            p.dot(HR[3], *[(X - 7 + k, fy - 5 - (1 if 1 <= k <= 3 else 0)) for k in range(5)]); p.dot(HR[3], (X + 3, fy - 6), (X + 4, fy - 6), (X + 5, fy - 5))
        else:
            eye(X + 3); p.dot(SKIN[1], (X + 8, fy + 4)); p.dot('#ffab9c', (X + 2, fy + 5), (X + 1, fy + 5), (X + 6, fy + 5)); p.dot('#c2605a', (X + 6, fy + 6))
            p.put(poly([(hxx + x, hy + y) for x, y in [(-9.8, 0), (-8, -7), (0, -9), (6.8, -7), (9.6, -2), (9, .4), (7.4, -2), (5.6, 0), (4.6, -2.4), (2, .6), (1, -1.6), (-.6, 3), (-2, 6.8), (-5.4, 7.6), (-8.6, 5.5)]]), HR, line=False)
            p.put(curve([(hxx - .8, hy), (hxx - .6, hy + 4), (hxx - 1.4 + lag * .3, hy + 8)], 1.3, .6), HR, line=False); p.dot(HR[3], *[(X - 4 + k, fy - 6 - (1 if 1 <= k <= 4 else 0)) for k in range(7)])
            p.dot(SKIN[2], (X - 3, fy + 3), (X - 2, fy + 3), (X - 2, fy + 4)) if False else None
    if beard and view == 'd':
        B = HAIR['w']; p.put(poly([(hxx - 4.6, hy + 6.2), (hxx + 4.6, hy + 6.2), (hxx + 3.4, hy + 11.5), (hxx + lag * .4, hy + 15.5), (hxx - 3.4, hy + 11.5)]), B, line=False); p.dot(B[1], (15, int(hy + 9)), (16, int(hy + 12)), (14, int(hy + 11))); p.dot('#c2605a', (15, int(hy + 6)), (16, int(hy + 6))); p.dot(B[2], *[(int(hxx + k), int(hy)) for k in (-6, -5, -4, 3, 4, 5)])
    # ---- the knot of hair and what holds it
    G = ['#a8702a', '#e0a23c', '#f8d468', '#fff4b8']
    if seller:
        y = hy - 3.4; St = ['#8a6030', '#c89a50', '#ecc87c', '#fbe6ae']; p.put(poly([(hxx - 13.5, y + 2.2), (hxx - 8, y - 2), (hxx - 2, y - 7.5), (hxx + 2, y - 7.5), (hxx + 8, y - 2), (hxx + 13.5, y + 2.2), (hxx + 7, y + 3.6), (hxx - 7, y + 3.6)]), St)
        for k in range(-10, 11, 4): p.dot(St[1], (int(hxx + k), int(y + 1)), (int(hxx + k * .7), int(y - 2)))
    elif f:
        for s in ((-1, 1) if view != 'r' else (-1, .35)):
            bx, yy = hxx + s * 7, hy - 7.6; p.put(ell(bx, yy, 3.5, 3.3), HR); p.dot(HR[3], (int(bx - 1.4), int(yy - 1.5)), (int(bx - .4), int(yy - 2)))
            p.dot(L[2], *[(int(bx - s * 1.6 + k), int(yy + 2.6)) for k in (-1, 0, 1)]); p.dot(ORN, (int(bx - s * 1.6), int(yy + 2)))
        if view == 'd': p.dot('#ffffff', (X + 6, fy - 4), (X + 7, fy - 5), (X + 8, fy - 4), (X + 7, fy - 3)); p.dot(ORN, (X + 7, fy - 4))
    else:
        bx = hxx - (2.6 if view == 'r' else 0); p.put(ell(bx, hy - 10.2, 3.5, 3), HR); p.dot(HR[3], (int(bx - 2), int(hy - 11)), (int(bx - 1), int(hy - 12))); p.put(poly([(bx - 3, hy - 8.8), (bx + 3, hy - 8.8), (bx + 2.4, hy - 6.8), (bx - 2.4, hy - 6.8)]), G); p.dot('#8ff0e4', (int(bx), int(hy - 8)))
    if high and view != 'u': armf()
    return p.done()

def sheet(sex, robe, seller=False):
    rows = [np.concatenate([draw(sex, robe, v, k, i, seller) for k, n in (('idle', 4), ('walk', 6), ('work', 4), ('cast', 2)) for i in range(n)], 1) for v in 'dur']
    sp = [draw(sex, robe, 'd', 'sit', i, seller) for i in range(4)] + [draw(sex, robe, 'd', 'lift', 0, seller), draw(sex, robe, 'd', 'hurt', 0, seller)] + [draw(sex, robe, 'd', 'cheer', i, seller) for i in range(2)]
    return np.concatenate(rows + [np.concatenate(sp + [np.zeros((H, W, 4), 'uint8')] * (16 - len(sp)), 1)], 0)

os.makedirs(OUT, exist_ok=True)
for sex in 'mf':
    for k, robe in enumerate(ROBES[sex]): Image.fromarray(sheet(sex, robe)).quantize(64, Image.FASTOCTREE, dither=0).save(f'{OUT}/hero_{sex}{k}.png', optimize=True)
Image.fromarray(sheet('m', (['#8a5a2c', '#c08a44', '#e6b868', '#fbe0a0'], ['#5c2d2a', '#8a4a34', '#b06a48', '#d8986c'], '#f4c95a'), True)).save(f'{OUT}/seller.png', optimize=True)

# the people of the cloud sea, a row each: idle 0-3, cheer 4-5, side idle 6
def R_(*c): return list(c)
FOLK = [('m', (R_('#8a5a14', '#c8902c', '#f0c04c', '#ffe89a'), R_('#5a1f30', '#96303c', '#cf4a48', '#f28a68'), '#8ff0e4'), 'k', 0, 0), ('f', (R_('#8a2438', '#bc3848', '#e45a5c', '#ff9a88'), R_('#a8803a', '#d9b050', '#f6dc86', '#fff4c8'), '#fff0b0'), 'n', 0, 0), ('m', (R_('#4a5a3c', '#6c8458', '#94ac78', '#c0d0a0'), R_('#5c3a24', '#8a5a3c', '#b8845c', '#e0b48c'), '#f4c95a'), 'w', 1, 0),
        ('f', (R_('#c86a1c', '#f0943c', '#ffbc64', '#ffe0a0'), R_('#a83a68', '#d95a88', '#f58cae', '#ffc0d4'), '#ffffff'), 'r', 0, 0), ('m', (R_('#2c4a5c', '#44708a', '#6898b0', '#a0c8d8'), R_('#5c3a24', '#8a5a3c', '#b8845c', '#e0b48c'), '#f4c95a'), 's', 0, 1), ('m', (R_('#5a7a8c', '#94b4c4', '#d4e6ec', '#ffffff'), R_('#1e4a3c', '#2f7357', '#4a9c72', '#86cc92'), '#f4c95a'), 'w', 1, 0),
        ('f', (R_('#2a4a80', '#4470b4', '#6c9cdc', '#acd0f8'), R_('#8a94b8', '#bcc6e2', '#e6ecfa', '#ffffff'), '#f4c95a'), 'b', 0, 0), ('m', (R_('#4a2a20', '#784432', '#a8644a', '#d89470'), R_('#2b2238', '#443650', '#64506e', '#8f7898'), '#f2a030'), 'r', 0, 0), ('f', (R_('#2c6a44', '#4a9a60', '#7cc884', '#bcecb0'), R_('#a8803a', '#d9b050', '#f6dc86', '#fff4c8'), '#ffffff'), 'k', 0, 0),
        ('f', (R_('#7ca4cc', '#b4d4ee', '#e4f4ff', '#ffffff'), R_('#4a78b0', '#78a8dc', '#b0d4f6', '#e0f2ff'), '#a8ecff'), 'w', 0, 0), ('m', (R_('#6a1c1c', '#a8342c', '#dc5a34', '#ff9a50'), R_('#3a1c20', '#5c2c2c', '#844040', '#b06458'), '#ffd060'), 'w', 1, 0), ('f', (R_('#342c70', '#5448a4', '#7c70d4', '#b8b0f8'), R_('#8a94b8', '#bcc6e2', '#e6ecfa', '#ffffff'), '#ffffff'), 'p', 0, 0),
        ('m', (R_('#1e1c2c', '#343048', '#504a6c', '#807a9c'), R_('#5a1f30', '#96303c', '#cf4a48', '#f28a68'), '#c8d4e0'), 'k', 0, 0), ('f', (R_('#d0648c', '#f498b4', '#ffc8d6', '#fff0f4'), R_('#2c6a44', '#4a9a60', '#7cc884', '#bcecb0'), '#fff0b0'), 'r', 0, 0), ('m', (R_('#b08c44', '#e4c878', '#fff0c0', '#ffffff'), R_('#8a5a14', '#c8902c', '#f0c04c', '#ffe89a'), '#8ff0e4'), 'g', 0, 0)]
Image.fromarray(np.concatenate([np.concatenate([draw(x, rb, 'd', 'idle', i, bool(hat), hr, bool(bd)) for i in range(4)] + [draw(x, rb, 'd', 'cheer', i, bool(hat), hr, bool(bd)) for i in range(2)] + [draw(x, rb, 'r', 'idle', 0, bool(hat), hr, False)], 1) for x, rb, hr, bd, hat in FOLK], 0)).save(f'{OUT}/folk.png', optimize=True)
