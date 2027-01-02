"""The furniture of Nông Trại Tu Tiên: eight series of eight pieces, eight floors, five fences.
Run: python3 scripts/gen-pixel-decor.py   Out: public/art/pixel/decor.png (pieces), floor.png (16 x 16 tiles, 4 of each) and decor.json.
Every series shares six forms (table, stool, lamp, screen, pot, banner) in its own colours and with its own sign, and has two great pieces that only it has."""
import os, sys
_s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen-pixel-scene.py')).read(); exec(compile(_s[:_s.index('for k in LOOK: ground(k)')], 'gen-pixel-scene', 'exec'))   # the brushes of the scene script, without running it
W_, INK_ = (255, 255, 255), hx('#3a2440'); G = np.mgrid
def pal(s): return [hx(v) for v in s.split()]
def dot(a, x, y, c):
    if 0 <= int(y) < a.shape[0] and 0 <= int(x) < a.shape[1]: a[int(y), int(x)] = (*c, 255)
def ell(a, cx, cy, rx, ry, c, hi=None):
    yy, xx = G[0:a.shape[0], 0:a.shape[1]] + .5; d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2; a[d <= 1] = (*c, 255)
    if hi: a[((xx - cx + rx * .3) / (rx * .55)) ** 2 + ((yy - cy + ry * .35) / (ry * .5)) ** 2 <= 1] = (*hi, 255)
def line(a, x0, y0, x1, y1, c, w=1):
    n = int(max(abs(x1 - x0), abs(y1 - y0), 1))
    for i in range(n + 1): [dot(a, round(x0 + (x1 - x0) * i / n) + k, round(y0 + (y1 - y0) * i / n), c) for k in range(w)]
def ball(a, cx, cy, r, P): ell(a, cx, cy, r, r, P[1]); ell(a, cx - r * .12, cy - r * .12, r * .82, r * .82, P[2]); ell(a, cx - r * .32, cy - r * .36, r * .36, r * .3, P[3])
def bar(a, x0, y0, x1, y1, P):
    """A beam lit from above and the left. P: dark, plain, light, shine."""
    rect(a, x0, y0, x1, y1, P[1]); rect(a, x0, y0, x1, y0 + 1, P[3]); rect(a, x0, y0, x0 + 1, y1, P[2]); rect(a, x0, y1 - 1, x1, y1, P[0]); rect(a, x1 - 1, y0 + 1, x1, y1, P[0])
SIGN = {'truc': ["..g...g", ".gG..gG", "gG..gG.", "G.gG...", ".gG.g..", "gG.gG..", "..gG..."], 'nguyet': ["..ggg..", ".gg....", "gg.....", "gg.....", "gg....g", ".ggggg.", "..ggg.."], 'sen': ["...g...", ".g.g.g.", ".gGgGg.", "gGgGgGg", "gGGgGGg", ".gGGGg.", "..ggg.."], 'tuyet': ["...g...", ".g.g.g.", "..gGg..", "gggGggg", "..gGg..", ".g.g.g.", "...g..."],
        'hoa': ["...g...", "..gg...", ".ggg.g.", ".gGggg.", "ggGGgg.", "gGGGGg.", ".gGGg.."], 'kiem': ["......g", ".....gg", "....gg.", "g..gg..", ".ggg...", ".Ggg...", "G..g..."], 'tra': ["..g.g..", "..g.g..", ".......", "ggggg..", "gGGGggg", "gGGGg.g", ".ggg..."], 'cung': ["..ggg..", ".g...g.", "g..G..g", "g.GGG.g", "g..G..g", ".g...g.", "..ggg.."]}
# wood or stone (4), cloth (4), sign (2), leaf or glow (4)
TH = {'truc': ('#3c6428 #6c9c3c #a0c858 #dcf094', '#1f5a3c #37894a #66b85a #b4e27a', '#f4ffd0 #c4e47c', '#1f5a3c #37894a #66b85a #b4e27a'), 'nguyet': ('#2c3470 #4a5ca4 #7c94d4 #c4d8ff', '#1c2050 #343c84 #5460b4 #98a8ec', '#fff4c0 #e8cc78', '#4c68b8 #88b0ec #c4e0ff #ffffff'),
      'sen': ('#a04868 #d87898 #f8a8bc #ffdce4', '#24605c #38907c #68c09c #b4ecc8', '#ffe8ee #ff9cbc', '#c8547c #f48cac #ffc0d0 #fff0f4'), 'tuyet': ('#4878b0 #7cb0dc #b4dcf4 #f4fcff', '#5c84b8 #98c0e4 #d0e8f8 #ffffff', '#ffffff #a8d4f4', '#5c9cd8 #98d0f8 #d4f0ff #ffffff'),
      'hoa': ('#4c1c24 #7c2c30 #b04838 #f0885c', '#8c1c1c #c83820 #f47030 #ffc060', '#ffe080 #ff9438', '#c83018 #f8701c #ffb83c #fff0a0'), 'kiem': ('#3c4458 #646e88 #98a4bc #dce4f0', '#242c48 #3c4870 #5c6ca0 #98a8d4', '#e8f4ff #98c8f0', '#5c88b0 #98c8ec #d4f0ff #ffffff'),
      'tra': ('#5c3424 #8c5638 #c08a58 #ecc494', '#8c3c2c #c06440 #e89c60 #ffd49c', '#fff0d0 #ecb878', '#2c6b48 #459150 #6fb85a #c4e88c'), 'cung': ('#a07c30 #dcb450 #fce08c #fffbe0', '#8c94b0 #c0c8dc #e8ecf8 #ffffff', '#c8943c #fff0b0', '#48a890 #80d8b8 #c0f4dc #ffffff')}
def sign(a, k, x, y, S):
    for j, r in enumerate(SIGN[k]):
        for i, c in enumerate(r):
            if c != '.': dot(a, x + i, y + j, S[0 if c == 'g' else 1])
def table(k, B, C, S, L):
    a = blank(38, 30); [(bar(a, x, 12, x + 4, 27, B)) for x in (5, 29)]; rect(a, 8, 12, 30, 18, B[0]); bar(a, 2, 8, 36, 14, B); rect(a, 3, 9, 35, 11, B[2]); rect(a, 13, 7, 25, 19, C[1]); rect(a, 13, 7, 14, 19, C[2]); rect(a, 24, 8, 25, 19, C[0]); rect(a, 13, 19, 25, 20, S[1]); sign(a, k, 15, 11, S)
    if k == 'truc': [rect(a, x, 8, x + 1, 14, B[0]) for x in (8, 29)]
    if k == 'tuyet': [line(a, x, 14, x, 16 + x % 3, B[3]) for x in range(4, 34, 4)]
    ell(a, 7, 6, 2.6, 2, W_); ell(a, 31, 5.4, 3, 2.4, L[1], L[3]); rect(a, 30, 2, 32, 4, L[2]); return a
def stool(k, B, C, S, L): a = blank(20, 22); [bar(a, x, 9, x + 3, 19, B) for x in (4, 13)]; rect(a, 6, 13, 14, 15, B[0]); ell(a, 10, 9, 8, 3.6, B[0]); ell(a, 10, 7.6, 8, 3.6, C[1]); ell(a, 10, 7, 6.6, 2.6, C[2], C[3]); dot(a, 10, 7, S[0]); dot(a, 9, 7, S[1]); dot(a, 11, 7, S[1]); return a
def lampp(k, B, C, S, L):
    a = blank(22, 46); bar(a, 9, 20, 13, 42, B); ell(a, 11, 42, 7, 2.6, B[0]); ell(a, 11, 41, 6, 2, B[2]); gl = ['#ffb040', '#ffe080', '#fffbe0'] if k not in ('nguyet', 'tuyet', 'kiem') else ['#70b0f0', '#c0e4ff', '#ffffff']; g = [hx(c) for c in gl]
    if k in ('nguyet', 'cung'): ball(a, 11, 12, 8, [g[0], g[0], g[1], g[2]]); [dot(a, x, y, S[1]) for x, y in ((4, 6), (18, 7), (17, 18))]; rect(a, 7, 19, 15, 21, B[3])
    elif k == 'sen': [ell(a, 11 + q * 4, 15 - abs(q) * 1, 3, 6, L[1 if q % 2 else 2]) for q in (-2, 2, -1, 1, 0)]; ell(a, 11, 10, 2.4, 3.4, g[1], g[2])
    elif k == 'hoa': bar(a, 5, 14, 17, 20, B); [ell(a, 11, 14 - y, r, r * 1.3, c) for y, r, c in ((0, 5.4, L[0]), (2, 4.2, L[1]), (3, 2.8, L[2]), (4, 1.6, L[3]))]; line(a, 11, 7, 12, 3, L[1])
    elif k == 'tuyet': [line(a, 11, 20, 11 + q * 6, 4 + abs(q) * 5, L[1 if q else 3], 2) for q in (-1, 1, 0)]; ell(a, 11, 12, 3.6, 4.6, g[1], g[2])
    else: bar(a, 4, 5, 18, 20, B); rect(a, 6, 7, 16, 18, g[1]); rect(a, 6, 7, 16, 9, g[2]); rect(a, 6, 16, 16, 18, g[0]); sign(a, k, 8, 9, [B[0], g[0]]); ell(a, 11, 4, 9, 2.6, B[1], B[3]); rect(a, 10, 0, 12, 3, B[2])
    return a
def screen(k, B, C, S, L):
    a = blank(54, 48)
    for i in range(3):
        x = 2 + i * 17; y = 4 if i == 1 else 7; bar(a, x, y, x + 16, 45 - (i != 1) * 2, B); rect(a, x + 2, y + 2, x + 14, 36, C[3] if k != 'nguyet' else C[0]); rect(a, x + 2, y + 2, x + 14, y + 12, C[2] if k != 'nguyet' else C[1]); rect(a, x + 2, 38, x + 14, 42, B[0]); rect(a, x + 2, 38, x + 14, 39, B[2])
        R = rng(700 + i + len(k)); hz_ = [int(28 + 5 * math.sin((x + u) * .22 + 1) + 2 * math.sin(u * .9)) for u in range(12)]; [rect(a, x + 2 + u, hz_[u], x + 3 + u, 36, L[0] if u % 5 else L[1]) for u in range(12)]
        if i == 1: sign(a, k, x + 5, y + 7, [S[1], S[0]] if k in ('cung', 'nguyet') else [C[0], C[1]])
        else: ell(a, x + 8, y + 9, 3, 3, W_ if k != 'hoa' else L[2]); dot(a, x + 4 + i * 2, y + 18, C[0]); dot(a, x + 5 + i * 2, y + 17, C[0]); dot(a, x + 6 + i * 2, y + 18, C[0])
    return a
def plantpot(k, B, C, S, L):
    a = blank(28, 44); cx = 14
    if k == 'truc':
        for x, top in ((8, 9), (13, 3), (18, 7)): rect(a, x, top, x + 3, 32, L[1]); rect(a, x, top, x + 1, 32, L[2]); rect(a, x + 2, top, x + 3, 32, L[0]); [rect(a, x, y, x + 3, y + 1, L[3]) for y in range(top + 4, 32, 6)]
        for x, y, q in ((7, 10, -1), (21, 9, 1), (12, 5, -1), (17, 4, 1), (6, 17, -1), (22, 16, 1), (11, 12, -1), (23, 21, 1)): line(a, x, y, x + q * 5, y + 3, L[2], 2); line(a, x, y + 1, x + q * 4, y + 5, L[1], 1); dot(a, x + q * 5, y + 3, L[3])
    elif k in ('sen', 'nguyet'): [line(a, cx, 32, cx + q * 7, 15 + abs(q) * 3, hx('#37894a')) for q in (-1, 0, 1)]; [[ell(a, cx + q * 8 + math.cos(an) * 3.4, 12 + abs(q) * 5 + math.sin(an) * 2.6, 2.4, 2.8, L[1 + j % 2]) for j, an in enumerate(np.arange(0, 6.2, 1.05))] and ell(a, cx + q * 8, 12 + abs(q) * 5, 2, 2, S[0]) for q in (-1, 1, 0)]; [ell(a, cx + q * 7, 28, 5, 2.2, hx('#66b85a')) for q in (-1, 1)]
    elif k == 'tuyet': [[rect(a, cx + d + j, int(32 - h + abs(j) * 3), cx + d + j + 1, 32, L[2 if j < 0 else 3 if j == 0 else 1]) for j in range(-2, 3)] for d, h in ((-7, 14), (7, 17), (0, 27), (-4, 20))]
    elif k == 'hoa': paste(a, foliage(28, 34, [(14, 16, 10, 10), (8, 20, 6, 6), (20, 20, 6, 6)], [hx(v) for v in ('#5c1c1c', '#8c2820', '#c84420', '#f07c2c', '#ffb848', '#fff0a0')], 51, (2, 3)), 0, 0)
    elif k == 'kiem': [(line(a, cx + q * 5, 32, cx + q * 8, 6 + abs(q) * 5, L[1], 2), dot(a, cx + q * 8, 5 + abs(q) * 5, L[3]), line(a, cx + q * 5 + 1, 30, cx + q * 8 + 1, 8 + abs(q) * 5, L[3])) for q in (-1, 0, 1)]
    elif k == 'tra': bole(a, [(14, 33), (11, 26), (16, 19), (12, 13)], 2.2, 1.3); [paste(a, foliage(28, 44, [b], [hx('#173a2c'), *L[:2], L[2], L[3], hx('#e4f8b4')], 60 + i, (1.8, 2.6)), 0, 0) for i, b in enumerate(((11, 9, 7.5, 4.6), (20, 16, 6, 3.6), (7, 20, 5, 3.2)))]
    else: [(line(a, cx, 32, cx + q * 8, 14 + abs(q) * 4, B[1], 2), ball(a, cx + q * 8, 12 + abs(q) * 4, 4, [B[0], L[0], L[1], L[3]])) for q in (-1, 1, 0)]; ell(a, 9, 26, 4, 2, L[1]); ell(a, 19, 26, 4, 2, L[1])
    bar(a, 6, 31, 22, 41, B); ell(a, 14, 31, 9, 2.4, B[2]); ell(a, 14, 31, 7, 1.5, hx('#5a3a2c')); rect(a, 8, 41, 20, 42, B[0]); [dot(a, x, 36, S[0]) for x in range(9, 20, 3)]; return a
def banner(k, B, C, S, L):
    a = blank(26, 56); bar(a, 3, 4, 6, 53, B); bar(a, 2, 5, 24, 8, B); ball(a, 4.5, 3, 2.4, B); rect(a, 8, 8, 23, 40, C[1]); rect(a, 8, 8, 10, 40, C[2]); rect(a, 21, 8, 23, 40, C[0]); rect(a, 9, 10, 22, 11, S[1]); rect(a, 9, 35, 22, 36, S[1]); sign(a, k, 12, 17, S); [rect(a, x, 40, x + 2, 42 + (i % 2) * 3, C[1 if i % 2 else 2]) for i, x in enumerate(range(8, 23, 3))]; rect(a, 1, 52, 9, 54, B[0]); return a
def petals(a, cx, cy, n, rx, ry, w, h, cs, off=0): [ell(a, cx + math.cos(off + i * math.tau / n) * rx, cy + math.sin(off + i * math.tau / n) * ry, w, h, cs[i % len(cs)]) for i in sorted(range(n), key=lambda i: math.sin(off + i * math.tau / n))]
def great(k, B, C, S, L):
    """The two pieces a series is known by."""
    ST = pal('#6c6a82 #918fa6 #b9b7c8 #ecebf4'); WT = pal('#2c6ca4 #4c9cd4 #8cd0f4 #ffffff'); GD = pal('#a07020 #dca838 #fcdc78 #fffbd8')
    if k == 'truc':
        a = blank(66, 46); [bar(a, x, 6, x + 5, 42, B) for x in (3, 57)]; [[rect(a, x, y, x + 5, y + 1, B[3]) for y in range(12, 42, 8)] for x in (3, 57)]; [[dot(a, x, 16 + int(math.sin((x - 8) / 49 * math.pi) * 12) + j, [C[3], C[2], C[1], C[1], C[0], C[0]][j] if x % 4 else C[0]) for j in range(6)] for x in range(8, 57)]; ell(a, 18, 20, 6, 3, W_); ell(a, 18, 19.4, 5, 2, S[0]); [ell(a, x + q * 4, 6 + i, 4, 1.5, L[1 + i % 2]) for x in (5, 59) for i, q in enumerate((1, -1, 1))]; one = a
        a = blank(64, 66); bar(a, 10, 40, 15, 62, B); bar(a, 49, 40, 54, 62, B); yy, xx = G[0:66, 0:64] + .5; d = np.hypot(xx - 32, yy - 32); an = np.arctan2(yy - 32, xx - 32); a[(d < 27) & (d > 23)] = (*B[1], 255); a[(d < 26) & (d > 25)] = (*B[3], 255); a[(d < 14) & (d > 11)] = (*B[1], 255); a[(d < 25) & (np.abs(np.sin(an * 4)) < 2.6 / np.maximum(d, 3))] = (*B[2], 255); [rect(a, int(32 + math.cos(t) * 27) - 3, int(32 + math.sin(t) * 27) - 3, int(32 + math.cos(t) * 27) + 3, int(32 + math.sin(t) * 27) + 3, B[0 if j % 2 else 1]) for j, t in enumerate(np.arange(0, 6.28, .785))]; ball(a, 32, 32, 5, B); ell(a, 32, 60, 28, 5, WT[1]); ell(a, 30, 59, 22, 3, WT[2]); [rect(a, 52 + j, 20 + j, 53 + j, 58, WT[2 + j % 2]) for j in range(4)]; return one, a
    if k == 'nguyet':
        a = blank(68, 66); yy, xx = G[0:66, 0:68] + .5; d = np.hypot(xx - 34, yy - 32); m = (d < 31) & (d > 23) & (yy < 62); a[m] = (*B[1], 255); a[(d < 30) & (d > 28.6) & (yy < 60)] = (*B[3], 255); a[(d < 24.4) & (d > 23) & (yy < 62)] = (*B[0], 255); a[m & (np.abs(np.sin(np.arctan2(yy - 32, xx - 34) * 8)) < .14)] = (*B[2], 255); bar(a, 2, 56, 18, 63, ST); bar(a, 50, 56, 66, 63, ST); ball(a, 34, 4, 4, [S[1], S[1], S[0], W_]); [dot(a, x, y, S[0]) for x, y in ((8, 20), (60, 22), (14, 8), (54, 8))]; one = a
        a = blank(68, 40); ell(a, 34, 22, 32, 16, ST[0]); ell(a, 34, 20.5, 32, 16, ST[2]); ell(a, 34, 20, 27, 12.5, hx('#1c2c6c')); ell(a, 34, 21, 26, 11, hx('#2c449c')); ell(a, 40, 20, 8, 5, S[1]); ell(a, 40, 19.6, 7, 4.2, S[0]); [rect(a, x, y, x + w, y + 1, L[2]) for x, y, w in ((16, 16, 7), (20, 25, 9), (46, 27, 6), (28, 13, 5), (35, 20, 9))]; [(ell(a, x, y, 4, 2, hx('#37894a')), ell(a, x + 1, y - 2, 2, 1.8, L[1], W_)) for x, y in ((15, 21), (52, 16))]; return one, a
    if k == 'sen':
        a = blank(52, 40); ell(a, 26, 32, 20, 6, hx('#24605c')); ell(a, 26, 31, 19, 5, hx('#38907c')); petals(a, 26, 22, 12, 19, 7, 5, 8, [B[1], B[2]]); ell(a, 26, 19, 17, 6, C[2]); ell(a, 26, 18.4, 14, 4.4, S[0]); ell(a, 26, 18.4, 7, 2, S[1]); one = a
        a = blank(78, 84); rect(a, 10, 70, 68, 80, ST[1]); rect(a, 10, 70, 68, 72, ST[3]); rect(a, 10, 78, 68, 80, ST[0]); [bar(a, x, 36, x + 5, 70, B) for x in (13, 31, 42, 60)]; rect(a, 14, 60, 64, 62, B[2]); [rect(a, x, 62, x + 1, 70, B[1]) for x in range(20, 62, 5) if not 30 < x < 47]; roof(a, 39, 16, 20, 36, 9, [B[0], C[0], C[1], C[2], S[0]], 4); petals(a, 39, 13, 7, 7, 3, 3, 5, [B[1], B[2]]); ball(a, 39, 7, 3, GD); return one, a
    if k == 'tuyet':
        a = blank(48, 62); SN = [B[1], hx('#c4dcf0'), hx('#eef8ff'), W_]; ell(a, 24, 58, 19, 3, B[1]); ball(a, 24, 47, 13, SN); ball(a, 24, 28, 9.5, SN); rect(a, 15, 34, 33, 38, hx('#d8483c')); rect(a, 15, 34, 33, 35, hx('#ff8468')); rect(a, 29, 37, 33, 46, hx('#d8483c')); rect(a, 29, 44, 33, 46, hx('#ff8468')); rect(a, 19, 26, 21, 29, INK_); rect(a, 27, 26, 29, 29, INK_); line(a, 24, 30, 28, 31, hx('#ff9a3c'), 2); dot(a, 18, 31, hx('#ffb4c0')); dot(a, 30, 31, hx('#ffb4c0'))
        for q in range(9): rect(a, 24 - 3 - q * 2, 12 + q, 24 + 3 + q * 2, 13 + q, hx(['#fff0b0', '#ecc460', '#d8a440'][q % 3]))
        rect(a, 5, 21, 43, 22, hx('#a8742c')); line(a, 11, 44, 3, 36, BARK[1], 2); line(a, 37, 44, 45, 34, BARK[1], 2); [rect(a, 23, y, 25, y + 2, B[0]) for y in (42, 48)]; one = a
        a = blank(60, 56); ell(a, 30, 44, 27, 10, B[0]); ell(a, 30, 42.5, 27, 10, B[2]); ell(a, 30, 42, 22, 7, WT[1]); ell(a, 30, 41, 18, 5, WT[2]); bar(a, 27, 22, 33, 42, B); ell(a, 30, 24, 14, 4.4, B[1]); ell(a, 30, 23, 13, 3.6, WT[2], W_); bar(a, 28, 10, 32, 23, B); ell(a, 30, 10, 6, 2.4, B[2]); [line(a, 30 + q * 12, 24, 30 + q * 15, 41, WT[3 if abs(q) == 1 else 2]) for q in (-1, -.6, .6, 1)]; [line(a, 30 + q * 2, 9, 30 + q * 6, 3, W_) for q in (-1, 0, 1)]; [line(a, x, 50, x, 53, B[3]) for x in range(8, 54, 5)]; return one, a
    if k == 'hoa':
        a = blank(52, 66); [line(a, 26 + q * 12, 48, 26 + q * 17, 62, GD[1], 4) for q in (-1, 1)]; bar(a, 24, 50, 28, 63, GD); ell(a, 26, 40, 20, 14, B[0]); ell(a, 26, 38.5, 20, 13.5, GD[1]); ell(a, 22, 34, 13, 8, GD[2], GD[3]); rect(a, 8, 27, 44, 31, GD[2]); rect(a, 8, 30, 44, 31, GD[0]); ell(a, 26, 42, 7, 6, INK_); ell(a, 26, 43, 5.4, 4.6, L[1]); ell(a, 26, 44, 3, 3, L[3]); ell(a, 26, 24, 14, 5, GD[1], GD[3]); ball(a, 26, 17, 4, [C[0], C[1], C[2], C[3]]); [line(a, 26 + q * 19, 34, 26 + q * 23, 24, GD[1], 3) for q in (-1, 1)]; [ell(a, x, y, r, r * .8, hx('#ffd8c0')) for x, y, r in ((30, 9, 3), (25, 5, 2.4))]; one = a
        a = blank(64, 66); bar(a, 20, 54, 44, 62, B); [[line(a, 32, 40, 32 + q * (12 + j * 4), 10 + j * 8, L[(j + 1) % 3], 3) for j in range(5)] for q in (-1, 1)]; ell(a, 32, 38, 8, 12, L[0]); ell(a, 30.5, 36, 6, 9, L[1], L[2]); ell(a, 33, 23, 5, 5, L[1], L[2]); line(a, 37, 23, 42, 25, GD[2], 2); dot(a, 35, 22, INK_); [line(a, 32, 19, 32 + q * 5, 9, L[2], 2) for q in (-1, 0, 1)]; [line(a, 32, 46, 32 + q * 7, 58 - abs(q) * 2, L[1 + abs(q) % 2], 3) for q in (-2, -1, 1, 2)]; [ell(a, 32 + q * 14, 54, 2, 2, L[3]) for q in (-1, 1)]; return one, a
    if k == 'kiem':
        a = blank(56, 46); bar(a, 4, 30, 52, 34, B); bar(a, 4, 16, 52, 19, B); [bar(a, x, 10, x + 4, 43, B) for x in (4, 48)]
        for i, c in enumerate((pal('#3c6c9c #8cc4e4 #e4f8ff #ffffff'), pal('#8c2c2c #e07c5c #ffd0b0 #ffffff'), pal('#2c7c5c #7cdcac #e0fff0 #ffffff'), pal('#5c3c9c #b48cec #f0e0ff #ffffff'))): x = 13 + i * 9; rect(a, x, 12, x + 4, 40, c[1]); rect(a, x, 12, x + 2, 40, c[2]); rect(a, x - 1, 10, x + 5, 12, GD[2]); rect(a, x + 1, 3, x + 3, 10, c[0]); rect(a, x + 1, 1, x + 3, 3, GD[1]); rect(a, x + 1, 40, x + 3, 42, c[2])
        one = a; a = blank(48, 76); paste(a, rim(crown(48, 76, [(16, 64, 11), (32, 65, 11), (24, 60, 11)], [hx(v) for v in ('#4c4a5e', '#6c6a80', '#9290a4', '#bcbac8', '#e6e4ec')], 8)), 0, 0); D = pal('#3c6c9c #7cb4dc #d4f0ff #ffffff'); rect(a, 19, 20, 29, 58, D[1]); rect(a, 19, 20, 23, 58, D[2]); rect(a, 23, 20, 24, 58, D[3]); rect(a, 28, 20, 29, 58, D[0]); bar(a, 13, 16, 35, 21, GD); bar(a, 21, 5, 27, 16, C); ball(a, 24, 4, 3.4, GD); [line(a, 20, y, 27, y + 2, D[0]) for y in (30, 42)]; [ell(a, x, 56 + x % 3, 3, 2, hx('#66b85a')) for x in (13, 20, 30, 36)]; return one, a
    if k == 'tra':
        a = blank(60, 56); yy, xx = G[0:56, 0:60] + .5; [(ell(a, x, 47, 7.5, 7.5, B[0]), ell(a, x, 47, 5, 5, B[2]), ell(a, x, 47, 1.8, 1.8, B[0])) for x in (16, 44)]; bar(a, 6, 28, 54, 42, B); rect(a, 9, 32, 51, 33, B[2]); sign(a, k, 26, 33, S); [bar(a, x, 12, x + 3, 28, B) for x in (7, 50)]; [rect(a, 3 + j * 7, 4, 10 + j * 7, 13 + j % 2, C[1] if j % 2 else S[0]) for j in range(8)]; rect(a, 3, 3, 59, 5, B[1]); ell(a, 18, 24, 5, 4, C[1], C[3]); rect(a, 17, 18, 19, 21, C[2]); line(a, 23, 23, 26, 20, C[1], 2); [ell(a, x, 26, 2.6, 2, W_) for x in (30, 37, 44)]; [dot(a, 18 + (j % 3), 16 - j, W_) for j in range(5)]; one = a
        a = blank(62, 64); [line(a, 8 + q, 62, 14 + q, 6, B[1]) for q in range(3)]; [line(a, 54 + q, 62, 48 + q, 6, B[1]) for q in range(3)]; bar(a, 8, 4, 56, 9, B); [line(a, x, 9, x, 40, hx('#d8b080')) for x in (20, 42)]; bar(a, 16, 40, 46, 45, B); rect(a, 17, 37, 45, 41, C[2]); rect(a, 17, 37, 45, 38, C[3]); rect(a, 18, 26, 44, 29, B[2]); [rect(a, x, 29, x + 1, 38, B[1]) for x in range(20, 44, 5)]; R = rng(91); [(ell(a, x, 5 + y, 3.6, 2.2, L[1 + i % 2]), dot(a, x + 1, 6 + y, hx('#ff9cbc') if i % 2 else hx('#fff0a0')), dot(a, x, 6 + y, hx('#ffc0d4'))) for i, (x, y) in enumerate(((8, 0), (15, 1), (23, -1), (31, 1), (39, 0), (47, 1), (54, 0), (11, 7), (51, 8), (20, 12), (42, 16)))]; return one, a
    a = blank(58, 64); ell(a, 29, 58, 27, 5, C[0]); bar(a, 6, 48, 52, 58, C); rect(a, 8, 52, 50, 54, S[0]); ell(a, 29, 24, 21, 21, B[0]); ell(a, 29, 23, 20, 20, B[1]); ell(a, 29, 24, 15, 15, L[0]); ell(a, 29, 23, 13, 13, L[1], L[2]); [ell(a, 29 + math.cos(t) * 20, 23 + math.sin(t) * 20, 2.6, 2.6, B[2], B[3]) for t in np.arange(-3.1, .1, .52)]; rect(a, 12, 38, 46, 49, C[1]); rect(a, 12, 38, 46, 41, C[3]); [(bar(a, x, 32, x + 6, 49, B), ball(a, x + 3, 31, 3.6, B)) for x in (8, 44)]; sign(a, 'cung', 26, 15, [B[2], B[3]]); one = a
    a = blank(60, 112); rect(a, 6, 100, 54, 108, C[1]); rect(a, 6, 100, 54, 102, C[3]); rect(a, 6, 106, 54, 108, C[0]); y = 100
    for i, w in enumerate((20, 16, 12)): rect(a, 30 - w, y - 16, 30 + w, y, C[2]); rect(a, 30 - w, y - 16, 30 + w, y - 13, L[0]); [bar(a, x, y - 16, x + 4, y, B) for x in (30 - w, 26 + w)]; ell(a, 30, y - 6, 5, 6, INK_); ell(a, 30, y - 5.4, 4, 5, hx('#ffe59a')); rect(a, 25, y - 1, 35, y, C[2]); roof(a, 30, y - 28, 14, w + 9, 6, [L[0], hx('#2c7c6c'), L[0], L[1], B[2]], 4); y -= 28
    line(a, 30, y - 12, 30, y + 2, B[2], 2); ball(a, 31, y - 11, 3.6, B); return one, a
def crown(w, h, bl, cols, seed): R = rng(seed); return foliage(w, h, [(x, y, r, r) for x, y, r in bl], (list(cols) + [cols[-1]] * 6)[:6], seed, (2, 3.2))
FORM = [('ban', table), ('ghe', stool), ('den', lampp), ('binh', screen), ('chau', plantpot), ('co', banner)]; P = {}
for k, t in TH.items():
    B, C, S, L = (pal(v) for v in t)
    for n, f in FORM: P[f'{k}_{n}'] = rim(f(k, B, C, S, L))
    for i, a in enumerate(great(k, B, C, S, L)): P[f'{k}_lon{i + 1}'] = rim(a)
# fences: a post, a length to the right, a length down (16 x 22 each, foot at the bottom)
FENCE = {'truc': '#3c6428 #6c9c3c #a0c858 #dcf094', 'go': '#5c3424 #8c5638 #c08a58 #ecc494', 'da': '#6c6a82 #918fa6 #b9b7c8 #ecebf4', 'son': '#7a2230 #b43e3c #d8664e #f2c860', 'ngoc': '#48a890 #a8dcc8 #e0f8ec #ffffff'}
for k, c in FENCE.items():
    c = pal(c); p = blank(18, 24); q = blank(18, 24); d = blank(18, 24); bar(p, 6, 6, 12, 23, c); ball(p, 9, 5, 3, c) if k != 'truc' else [rect(p, 6, y, 12, y + 1, c[3]) for y in (10, 16)]
    if k == 'da': [bar(q, 1 + x, 11, 7 + x, 20, c) for x in (0, 6, 12)][:0]; bar(q, 0, 11, 18, 20, c); [rect(q, x, 12, x + 1, 19, c[0]) for x in (6, 12)]
    elif k in ('son', 'ngoc'): bar(q, 0, 10, 18, 13, c); bar(q, 0, 18, 18, 21, c); [rect(q, x, 13, x + 2, 18, c[1]) for x in (3, 8, 13)]
    else: bar(q, 0, 10, 18, 13, c); bar(q, 0, 17, 18, 20, c)
    bar(d, 7, 0, 11, 20, c); P[f'rao_{k}'] = rim(p); P[f'rao_{k}_r'] = q; P[f'rao_{k}_d'] = d
a = blank(34, 52); ell(a, 17, 13, 13, 12, hx('#d8483c')); ell(a, 17, 12.4, 13, 11.6, hx('#f4705c')); [ell(a, 17, 12.4, w, 11.6, c) for w, c in ((8.6, hx('#ff9a78')), (4, hx('#ffc8a0')))]; rect(a, 11, 23, 23, 26, hx('#f2c860')); [line(a, 17 + q * 5, 26, 17 + q * 8, 35, hx('#a8742c')) for q in (-1, 1)]; GB = pal('#2c5c8c #4c94c8 #84c8ec #e4f8ff'); bar(a, 7, 35, 27, 49, GB); rect(a, 15, 35, 19, 49, hx('#ffd35e')); rect(a, 7, 40, 27, 42, hx('#ffd35e')); [ell(a, 17 + q * 4, 33.6, 3.4, 2.2, hx('#ffe9a0')) for q in (-1, 1)]; P['qua'] = rim(a)
for n in ('hop', 'hop_mo'):
    a = blank(40, 40); GB = pal('#5c2c78 #8c4cb0 #b880dc #ecd0ff'); bar(a, 5, 18, 35, 37, GB); rect(a, 17, 18, 23, 37, hx('#ffd35e')); rect(a, 17, 18, 18, 37, hx('#fff6c0'))
    if n == 'hop': bar(a, 3, 12, 37, 20, GB); rect(a, 17, 12, 23, 20, hx('#ffd35e')); [ell(a, 20 + q * 5, 9, 4.6, 3.4, hx('#ffd35e'), hx('#fff6c0')) for q in (-1, 1)]; ell(a, 20, 10, 2.2, 2.2, hx('#c8943c')); sign(a, 'cung', 8, 23, [GB[3], GB[3]])
    else: rect(a, 7, 16, 33, 21, hx('#3a1c50')); ell(a, 20, 16, 11, 3, hx('#fff6c0')); [line(a, 20 + q * 5, 14, 20 + q * 9, 3, hx('#ffe27a'), 2) for q in (-1, 0, 1)]
    P[n] = rim(a)
META.clear(); SIZE.clear(); pack('decor', P, 512)
# floors, seamless, four of each
FL = []
def floor(k):
    for v in range(4):
        r = rng(810 + v + sum(map(ord, k))); n = noise(r, 16, 16, 1.2); yy, xx = G[0:16, 0:16]; a = blank(16, 16); a[..., 3] = 255
        def put(c, t): a[..., :3] = np.array(c)[np.clip((t * 4).astype(int), 0, 3)]
        if k == 'soi':
            a[..., 3] = 0
            for x, y, w in ((4, 4, 3.4), (11, 5, 3.6), (5, 11, 3.6), (12, 12, 3.2), (8, 8, 2)): q = blank(16, 16); ell(q, x + (v % 2), y, w, w * .8, hx('#918fa6'), hx('#dddbe6')); m = q[..., 3] > 0; a[m] = q[m]
        elif k == 'gach': put(pal('#3c5c74 #5484a0 #74a8c0 #a0d0dc'), .5 + (n - .5) * .5); a[(yy % 8 == 7) | ((yy < 8) & (xx == 7)) | ((yy >= 8) & (xx == 15)), :3] = hx('#2c465c'); a[yy % 8 == 0, :3] = hx('#90c0d0')
        elif k == 'van': put(pal('#8c5638 #a8703f #c98f5c #dca878'), .55 + (n - .5) * .5); a[yy % 4 == 3, :3] = hx('#7a4630'); a[yy % 4 == 0, :3] = hx('#dcae80'); a[(yy // 4 % 2 == 0) & (xx == 3 + v * 3), :3] = hx('#7a4630')
        elif k == 'hoa': a[..., 3] = 0; [[a.__setitem__((int(y) % 16, int(x) % 16), (*c, 255)), a.__setitem__((int(y) % 16, (int(x) + 1) % 16), (*c, 255))] for x, y, c in ((r.integers(0, 16), r.integers(0, 16), hx(['#ffb8cc', '#ffd8e4', '#f48cac'][i % 3])) for i in range(30))]
        elif k == 'reu': put(pal('#2f6a3c #3f8a48 #58a850 #84c864'), .5 + (n - .5) * 1.2)
        elif k == 'bang': put(pal('#8cc4ec #b0dcf8 #d0eefc #ffffff'), .5 + (n - .5) * .8); [a.__setitem__(((3 + i + v) % 16, (4 + i) % 16), (255, 255, 255, 255)) for i in range(7)]; a[yy == 15, :3] = hx('#98ccf0'); a[xx == 15, :3] = hx('#98ccf0')
        elif k == 'ngoc': put(pal('#d0d4e4 #e8ecf6 #f6f8fc #ffffff'), .5 + (n - .5) * .7); a[(yy == 15) | (xx == 15), :3] = hx('#c8a050'); a[(yy == 0) | (xx == 0), :3] = hx('#fff0b0')
        else: put(pal('#c07c1c #e0a030 #f4c850 #ffe890'), .5 + (n - .5) * 1.3); a[n < .2, 3] = 0
        FL.append(a)
FLOORS = ['soi', 'gach', 'van', 'hoa', 'reu', 'bang', 'ngoc', 'vang']; [floor(k) for k in FLOORS]; img(np.concatenate([np.concatenate(FL[i * 4:i * 4 + 4], 1) for i in range(len(FLOORS))], 0)).save(f'{OUT}/floor.png', optimize=True)
json.dump({'decor': META['decor'], 'size': SIZE['decor'], 'floors': FLOORS}, open(f'{OUT}/decor.json', 'w'), separators=(',', ':'))
