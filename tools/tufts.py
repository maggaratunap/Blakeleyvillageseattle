# Pictures of the small plants on the ground, seen from the side: blades and leaves are bent sheets, photographed by casting rays like the leaf sprays (leaves.py).
#   python3 tufts.py -> site/tex/tufts_{c,n}.webp, 4 x 2 cells: mown lawn, mown lawn, long grass, long grass in seed / clover, dandelion, a fern frond from above, dry leaves and stalks
# Colours are near white (lawn) so that the page can tint them like the ground they stand on. Nothing here comes from photographs.
import cv2, numpy as np
from leaves import Scene, sheet, frame, unit, fill, KIND, twigline
O = 'site/tex/'
def blade(s, r, foot, a, L, w, bend, tone, z=0., tip=.15, fold=.25, n=7):
    # a: lean in the picture plane; bend: how far the tip hangs over
    P = [np.array([foot, .0, z])]; g = a
    for i in range(n): g += bend / n * (i + 1) / n * 2; P.append(P[-1] + np.array([np.sin(g), np.cos(g), r.normal(0, .05)]) * L / n)
    P = np.array(P); P[:, 0] = np.clip(P[:, 0], -.488, .488); P[:, 1] = np.clip(P[:, 1], 0, .985); D = unit(np.gradient(P, axis=0)); t = np.linspace(0, 1, n + 1); W = w * np.minimum(1, (1 - t) * (1.6 + tip) + tip * .3) * (.75 + .5 * np.sin(np.pi * np.minimum(1, t * 1.3))); face = r.uniform(-1.1, 1.1); X = unit(np.cross(D, [np.sin(face), 0, np.cos(face)])); Z = np.cross(X, D); V = np.vstack([P - X * W[:, None], P + Z * (fold * W)[:, None], P + X * W[:, None]]); m = n + 1; F = np.array([t_ for i in range(n) for j in (0, 1) for q in [j * m + i] for t_ in ((q, q + m, q + 1), (q + 1, q + m, q + m + 1))])
    s.add(V, np.zeros((len(V), 2)), F, tone, -1); return P
G = lambda r, lo=.62, hi=1.05: r.uniform(lo, hi) * np.array([.95 + r.normal(0, .05), 1., .82 + r.normal(0, .06)])
STRAW = np.array([1.25, 1.02, .62])
def lawn(seed):
    r = np.random.default_rng(seed); s = Scene()
    for i in range(190):
        x = r.uniform(-.44, .44); h = (.62 - .9 * abs(x) ** 2.2) * r.uniform(.45, 1.25); blade(s, r, x, r.normal(0, .28), h, r.uniform(.0055, .0105), r.normal(0, .7), G(r) * (STRAW if r.random() < .10 else 1), r.uniform(-.25, .25))
    return s
def tall(seed, seeds):
    r = np.random.default_rng(seed); s = Scene()
    for i in range(105):
        x = r.normal(0, .11); a = x * 1.7 + r.normal(0, .18); blade(s, r, np.clip(x, -.25, .25), a, r.uniform(.45, 1.) * (1.05 if i > 25 else .5), r.uniform(.005, .0095), np.sign(a) * r.uniform(.2, 1.5), G(r) * (STRAW if r.random() < .16 else 1), r.uniform(-.2, .2), n=9)
    for i in range(seeds):
        P = twigline(r, r.normal(0, .16), r.uniform(.78, .93), 9) + [r.normal(0, .06), 0, .1]; [s.rod(a, b, .0028, .0024, STRAW * .8, 4) for a, b in zip(P, P[1:])]
        for j in range(26): q = P[-1] + (P[-3] - P[-1]) * j / 26; d = unit(np.array([r.normal(0, .5), .9, r.normal(0, .5)])); s.rod(q, q + d * .034 * (1 - .4 * abs(j / 13 - 1)), .0042, .001, STRAW * r.uniform(.6, .9), 4)
    return s
def clover(seed):
    r = np.random.default_rng(seed); s = Scene(); k = list(KIND).index('plain')
    for i in range(46):
        x = r.uniform(-.42, .42); h = (.40 - .8 * x * x) * r.uniform(.45, 1.2); top = np.array([np.clip(x + r.normal(0, .05), -.40, .40), h, r.uniform(-.25, .25)]); s.rod(np.array([x * .8, 0, top[2]]), top, .0035, .0028, G(r) * .8, 4); up = unit(np.array([r.normal(0, .3), .75, r.uniform(.5, 1.1)])); a0 = r.uniform(0, 2); tone = G(r, .75, 1.02) * [.9, 1, .95]
        for j in range(3): a = a0 + j * 2.094; e1 = unit(np.cross(up, [1, 0, .1])); e2 = np.cross(up, e1); X, F, tri = sheet('plain', r); s.add(X * [1.7, 1, 1] * .085 @ frame(e1 * np.cos(a) + e2 * np.sin(a), up, 0) + top, F, tri, tone, k)
    for i in range(3):
        x = r.uniform(-.3, .3); q = np.array([x, r.uniform(.42, .55), .3]); s.rod(np.array([x, 0, .3]), q, .004, .0035, G(r) * .8, 4)
        for e in unit(r.normal(0, 1, (110, 3)) + [0, .5, 0]): s.rod(q, q + e * .034, .006, .003, np.array([1.5, 1.42, 1.38]) * r.uniform(.8, 1), 3)
    return s
def dandelion(seed):
    r = np.random.default_rng(seed); s = Scene(); k = list(KIND).index('oak')
    for i in range(20):
        a = r.uniform(-1.35, 1.35); X, F, tri = sheet('oak', r); d = unit(np.array([np.sin(a), np.cos(a) * r.uniform(.5, 1.) + .1, r.uniform(-.3, .6)])); L = r.uniform(.26, .42); W = X * [.62, 1, 1] * L @ frame(d, unit(np.array([0, .8, .8]) + r.normal(0, .2, 3)), r.normal(0, .3)) + [r.normal(0, .02), .01, 0]; W[:, 1] = np.maximum(W[:, 1], .002); s.add(W, F, tri, G(r, .75, 1.05), k)
    for i in range(3):
        P = twigline(r, r.normal(0, .25), r.uniform(.42, .62), 7); [s.rod(a, b, .0055, .005, G(r) * [1.15, 1, .8], 5) for a, b in zip(P, P[1:])]; q = P[-1]
        for e in unit(r.normal(0, 1, (170, 3)) * [1, .55, 1] + [0, .25, .1]): s.rod(q, q + e * r.uniform(.03, .058), .0045, .003, np.array([1.62, 1.50, .14]) * r.uniform(.75, 1), 3)
    return s
def frond(seed):  # sword fern: a straight rib with narrow leaflets on both sides, seen from above
    r = np.random.default_rng(seed); s = Scene(); k = list(KIND).index('zelkova'); P = twigline(r, 0, .97, 12, wob=.012); [s.rod(a, b, .006 * (1 - i / 14), .006 * (1 - (i + 1) / 14), np.array([.75, .62, .40]), 5) for i, (a, b) in enumerate(zip(P, P[1:]))]; n = 46
    for i in range(n):
        t = .07 + .92 * i / n; q = P[int(t * 12)] + (P[min(12, int(t * 12) + 1)] - P[int(t * 12)]) * (t * 12 % 1); L = .215 * np.sin(np.pi * min(1, t * .78 + .22)) ** .7 * (1 - .25 * t) * r.uniform(.92, 1.05) + .012
        for g in (1, -1): X, F, tri = sheet('zelkova', r); s.add(X * [.42, 1, .5] * L @ frame(unit(np.array([g, .34 + .5 * t, -.12])), [0, 0, 1.], g * r.uniform(0, .35)) + q, F, tri, G(r, .78, 1.) * [.9, 1, .95], k)
    return s
def dry(seed):  # fallen leaves, twigs and needles on the ground, seen from above
    r = np.random.default_rng(seed); s = Scene(); at = lambda m=.42: np.array([r.uniform(-m, m), .5 + r.uniform(-m, m), 0])
    for i in range(34): k = ('oak', 'sweet', 'maple', 'plain', 'zelkova')[i % 5]; X, F, tri = sheet(k, r); L = r.uniform(.12, .19) * (.75 if k in ('sweet', 'maple') else 1); g = r.uniform(0, 6.283); W = X * L @ frame(unit(np.array([np.cos(g), np.sin(g), r.normal(0, .12)])), unit(np.array([r.normal(0, .25), r.normal(0, .25), 1])), r.normal(0, .3)) + at(.36) + [0, 0, r.uniform(0, .05)]; s.add(W, F, tri, np.array([1.04, .80, .50]) * r.uniform(.45, 1.05) * [1, r.uniform(.85, 1.15), 1], list(KIND).index(k))
    for i in range(13): g = r.uniform(0, 6.283); P = twigline(r, g, r.uniform(.12, .4), 6, 0, .16) + at(.3); P[:, 0] = P[:, 0].clip(-.48, .48); P[:, 1] = P[:, 1].clip(.02, .98); [s.rod(a, b, .0045, .0035, np.array([.72, .55, .42]), 4) for a, b in zip(P, P[1:])]
    for i in range(90): q = at(.46); g = r.uniform(0, 6.283); s.rod(q, q + np.array([np.cos(g), np.sin(g), 0]) * r.uniform(.03, .07), .0022, .0016, STRAW * r.uniform(.45, .8), 3)
    return s
if __name__ == '__main__':
    col, nor = [], []
    for i, row in enumerate([[lawn(1), lawn(2), tall(3, 0), tall(4, 5)], [clover(5), dandelion(6), frond(7), dry(8)]]):
        cs, ns = [], []
        for j, s in enumerate(row): c, a, n = s.shoot(i * 7 + j + 3); print(i, j, 'covered %.2f' % (a > .5).mean(), 'mean', (c * a[..., None]).sum((0, 1)) / a.sum(), flush=True); cs.append(np.dstack([fill(c, a)[..., ::-1], a])); ns.append(np.where(a[..., None] > .3, n, [0, 0, 1])[..., ::-1])
        col.append(np.hstack(cs)); nor.append(np.hstack(ns))
    f = lambda a, k: cv2.resize((a * 255).clip(0, 255).astype('u1'), None, fx=k, fy=k, interpolation=cv2.INTER_AREA); col = np.vstack(col); col[..., :3] *= .62
    cv2.imwrite(O + 'tufts_c.webp', f(col, 1), [cv2.IMWRITE_WEBP_QUALITY, 86]); cv2.imwrite(O + 'tufts_n.webp', f(np.vstack(nor) * .5 + .5, .5), [cv2.IMWRITE_WEBP_QUALITY, 86]); m = col[..., 3:] > .5; cv2.imwrite('/tmp/f/tufts.jpg', f((col[..., :3] * m + (~m) * np.array([.9, .84, .78])), .75))
