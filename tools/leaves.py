# Leaf sprays for the trees: every leaf is a small bent sheet with veins on a real twig, photographed from straight above by casting rays.
#   python3 leaves.py            -> site/tex/leaves_{c,n}.webp (4 x 4 cells) and site/tex/needles_{c,n}.webp (4 x 2 cells)
# Colours are near white, so each tree can be tinted. Nothing here comes from photographs.
import sys, cv2, numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
O = 'site/tex/'; C = 512; SS = 2; T = 384  # cell, rays per pixel side, size of one leaf picture
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---- leaf shapes: outline in units of the leaf's length, stalk at (0,0), tip near (0,1); veins as lines from the stalk
def mirror(half): h = np.array(half, float); return np.vstack([h, h[-2:0:-1] * [-1, 1]])
def teeth(P, n, d, seed=0):  # small saw teeth along an outline
    r = np.random.default_rng(seed); Q = []
    for a, b in zip(P, np.roll(P, -1, 0)):
        L = np.linalg.norm(b - a); m = max(1, int(L * n)); o = unit(np.array([b[1] - a[1], a[0] - b[0]])); s = np.sign((o * (a - [0, .45])).sum()) or 1
        for i in range(m): Q.append(a + (b - a) * i / m); Q.append(a + (b - a) * (i + .72) / m + o * s * d * r.uniform(.6, 1.2))
    return np.array(Q)
SWEET = mirror([[0, 0], [.10, -.015], [.30, -.16], [.52, -.24], [.40, .02], [.36, .13], [.56, .19], [.80, .36], [.50, .38], [.27, .40], [.17, .47], [.17, .66], [0, 1.0]])
MAPLE = mirror([[0, 0], [.12, .0], [.30, -.04], [.46, -.06], [.36, .08], [.27, .15], [.42, .22], [.56, .30], [.78, .50], [.60, .50], [.52, .55], [.38, .45], [.24, .40], [.13, .42], [.20, .58], [.30, .66], [.17, .72], [.13, .82], [0, 1.0]])
y = np.linspace(0, 1, 60)
def strip(w): return np.vstack([np.c_[w, y], np.c_[-w[-2:0:-1], y[-2:0:-1]]])
env = np.sin(np.pi * np.clip(y, 0, 1) ** .85) ** .75; OAK = strip(np.maximum(.012, env * (.235 + .15 * np.sin(y * 2 * np.pi * 3.55 - 1.2) * np.clip((1 - y) * 5, 0, 1)) * (.75 + .5 * y)) * np.clip((1 - y) * 6, 0, 1) ** .8)
ZEL = strip(.215 * np.sin(np.pi * y ** .72) ** .8 * (1 - .25 * y)); PLAIN = strip(.27 * np.sin(np.pi * y ** .8) ** .85)
def oakfix(P): P = P.copy(); P[:, 1] += .42 * np.abs(P[:, 0]) * (P[:, 1] < .9); return P
KIND = {'maple': (teeth(MAPLE, 14, .018), [(.78, .50), (.46, -.06), (0, 1)], 'fan'), 'sweet': (teeth(SWEET, 22, .008), [(.80, .36), (.52, -.24), (0, 1)], 'fan'),
        'oak': (oakfix(OAK), None, 'rib'), 'zelkova': (teeth(ZEL, 16, .014), None, 'rib'), 'plain': (PLAIN, None, 'rib')}
def picture(k):  # brightness of one leaf, seen flat: x -.9..9, y -.35..1.15
    P, tips, how = KIND[k]; m = np.ones((T, T), 'f4') * .80; Z = lambda p: (int((p[0] + .9) / 1.8 * T * 16), int((p[1] + .5) / 1.8 * T * 16))
    v = np.zeros((T, T), 'f4'); ln = lambda a, b, w, c: cv2.line(v, Z(a), Z(b), c, w, cv2.LINE_AA, 4)
    if how == 'fan':
        for t in tips:
            for s in ((1, -1) if t[0] else (1,)):
                t1 = np.array([t[0] * s, t[1]]); 
                for i in range(1, 8): q = t1 * i / 8.5; d = unit(t1); n = np.array([-d[1], d[0]]); L = .3 * np.linalg.norm(t1) * (1 - i / 9); [ln(q, q + (d * .8 + n * g) * L, 1, .45) for g in (1, -1)]
                ln((0, 0), t1 * .96, 3, 1.)
    else:
        n = 7 if k == 'oak' else 11
        for i in range(n):
            q = np.array([0, .06 + .86 * i / n])
            for s in (1, -1): ln(q, q + np.array([s * .34, .24 if k == 'oak' else .2]), 2, .6)
        ln((0, 0), (0, .97), 3, 1.)
    puff = cv2.GaussianBlur(v, (0, 0), 7); r = np.random.default_rng(5); n = cv2.GaussianBlur(r.normal(0, 1, (T, T)).astype('f4'), (0, 0), 9); n /= n.std()
    return np.clip(m - .10 * np.clip(puff * 3, 0, 1) + .22 * cv2.GaussianBlur(v, (0, 0), .8) + n * .03, 0, 1)
PIC = {k: picture(k) for k in KIND}

def sheet(k, r):  # one leaf as triangles (flat coordinates kept for the picture), bent and folded a little
    P, _, how = KIND[k]; n = len(P)
    if how == 'fan': rings = np.array([.0, .3, .6, .85, 1.]); c = np.array([0, .12]); q = c + (P - c) * rings[1:, None, None]; F = np.vstack([[c], q.reshape(-1, 2)]); tri = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [t for g in range(3) for i in range(n) for a, b, e, f in [(1 + g * n + i, 1 + g * n + (i + 1) % n, 1 + (g + 1) * n + i, 1 + (g + 1) * n + (i + 1) % n)] for t in ((a, e, f), (a, f, b))]
    else:
        # across the leaf from rim to rim, through the midrib
        R = P[:n // 2 + 1]; Lf = np.vstack([P[:1], P[:n // 2 - 1:-1]]); m = 40; pick = lambda A: A[np.linspace(0, len(A) - 1, m).round().astype(int)]; R, Lf = pick(R), pick(Lf); cols = [Lf, Lf * [.5, 1], (R + Lf) / 2 * [0, 1], R * [.5, 1], R]; F = np.stack(cols, 1).reshape(-1, 2); tri = [t for i in range(m - 1) for j in range(4) for a in [i * 5 + j] for t in ((a, a + 1, a + 6), (a, a + 6, a + 5))]
    x, y = F.T; curl, fold, tw = r.uniform(.05, .45), r.uniform(-.05, .45), r.uniform(-.35, .35); a, b = r.uniform(4, 8), r.uniform(0, 6)
    z = -curl * y * y * .6 - fold * np.abs(x) * .7 + tw * x * y + .025 * np.sin(x * a * 2 + b) * np.abs(x) / .3 + .02 * np.sin(y * a + b) - .25 * x * x
    return np.c_[x, y, z], F, np.array(tri)
def frame(d, up, roll):  # leaf axes: y along d, z near up
    d = unit(np.array(d, float)); x = unit(np.cross(d, up)); z = np.cross(x, d); c, s = np.cos(roll), np.sin(roll); return np.stack([x * c + z * s, d, z * c - x * s])

class Scene:
    def __init__(s): s.V = []; s.F = []; s.U = []; s.A = []; s.K = []; s.n = 0
    def add(s, V, F, tri, tone, kind): s.V.append(V); s.F.append(tri + s.n); s.U.append(F); s.A.append(np.tile(tone, (len(tri), 1))); s.K.append(np.full(len(tri), kind)); s.n += len(V)
    def rod(s, a, b, r0, r1, tone, sides=5):
        d = unit(b - a); x = unit(np.cross(d, [.3, .2, .93])); y = np.cross(d, x); t = np.arange(sides) / sides * 6.2832; ring = np.cos(t)[:, None] * x + np.sin(t)[:, None] * y; V = np.vstack([a + ring * r0, b + ring * r1]); i = np.arange(sides); j = (i + 1) % sides; s.add(V, np.zeros((2 * sides, 2)), np.vstack([np.c_[i, j, i + sides], np.c_[j, j + sides, i + sides]]), tone, -1)
    def shoot(s, seed, ao=20, reach=.25):  # the cell spans x -.5...5, y 0..1; returns colour, alpha, normal
        V = np.vstack(s.V).astype('f4'); F = np.vstack(s.F); U = np.vstack(s.U); A = np.vstack(s.A); K = np.concatenate(s.K); sc = rs.EmbreeScene(); TriangleMesh(sc, V[F]); N = C * SS
        gx, gy = np.meshgrid((np.arange(N) + .5) / N - .5, 1 - (np.arange(N) + .5) / N); o = np.c_[gx.ravel(), gy.ravel(), np.full(N * N, 5.)].astype('f4'); d = np.tile(np.array([0, 0, -1], 'f4'), (N * N, 1)); h = np.asarray(sc.run(o, d, query='INTERSECT')); hit = h >= 0; f = h[hit]; p2 = o[hit][:, :2]
        a, b, c = (V[F[f, i]] for i in range(3)); e1, e2 = b - a, c - a; n = np.cross(e1, e2); den = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; q = p2 - a[:, :2]; u = (q[:, 0] * e2[:, 1] - q[:, 1] * e2[:, 0]) / den; v = (e1[:, 0] * q[:, 1] - e1[:, 1] * q[:, 0]) / den
        VN = np.zeros_like(V); G = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(VN, F[:, i], G) for i in range(3)]; VN = unit(VN); W = np.c_[1 - u - v, u, v].clip(0, 1); nn = unit((VN[F[f]] * W[..., None]).sum(1)); back = nn[:, 2] < 0; nn[back] *= -1; P = a + e1 * u[:, None] + e2 * v[:, None]; uv = (U[F[f]] * W[..., None]).sum(1)
        val = np.ones(len(f), 'f4')
        for i, k in enumerate(KIND):
            m = K[f] == i
            if m.any(): ix, iy = ((uv[m, 0] + .9) / 1.8 * T).astype(int).clip(0, T - 1), ((uv[m, 1] + .5) / 1.8 * T).astype(int).clip(0, T - 1); val[m] = PIC[k][iy, ix]
        r = np.random.default_rng(seed); occ = np.zeros(len(f), 'f4')
        for i in range(ao): D = unit(r.normal(0, 1, (len(f), 3))); D[:, 2] = np.abs(D[:, 2]); D = unit(D + nn * .7); occ += np.asarray(sc.run((P + nn * .002).astype('f4'), D.astype('f4'), query='OCCLUDED')) >= 0
        occ = 1 - occ / ao; col = A[f] * (val * (.42 + .58 * occ))[:, None]; col[back & (K[f] >= 0)] = col[back & (K[f] >= 0)] * .86 + .12 * np.array([.95, 1., .92]); rgb = np.zeros((N * N, 3), 'f4'); al = np.zeros(N * N, 'f4'); no = np.zeros((N * N, 3), 'f4'); rgb[hit] = col; al[hit] = 1; no[hit] = nn; sh = lambda x: x.reshape(N, N, -1); w = cv2.resize(al.reshape(N, N), (C, C), interpolation=cv2.INTER_AREA); div = lambda x: cv2.resize(sh(x), (C, C), interpolation=cv2.INTER_AREA) / np.maximum(w, 1e-3)[..., None]
        return div(rgb), w, unit(div(no))
def fill(x, w):  # colours run on under the clear parts, so that small copies get no dark rims
    k = (w > .35).astype('f4')[..., None]; f = x * k; done = k.copy()
    for s in (5, 15, 45, 151, 401): q = cv2.blur(k, (s, s)).reshape(C, C, 1); f = np.where(done > 0, f, cv2.blur(x * k, (s, s)) / np.maximum(q, 1e-3)); done = np.maximum(done, q > .003)
    return np.where(done > 0, f, (x * k).sum((0, 1)) / k.sum())

def twigline(r, a, L, n=9, sag=.0, wob=.08):
    p = np.array([0, 0, 0.]); out = [p]; 
    for i in range(n): a += r.normal(0, wob); p = p + np.array([np.sin(a), np.cos(a), -sag * i / n]) * L / n; out.append(p)
    return np.array(out)
def spray(kind, seed, size, far=False, step=.085, whorl=1, hang=0., stalk=.5, wide=1.2, droop=.25, side=None):
    """A twig with side shoots; leaves of the given size (share of the cell) stand on stalks along it."""
    r = np.random.default_rng(seed); s = Scene(); ki = list(KIND).index(kind); bark = np.array([.62, .52, .42]); shoots = [(twigline(r, r.normal(0, .06), .70 if not far else .74), 1.)]
    main = shoots[0][0]; n = side or (6 if not far else 11)
    for i in range(n):
        j = 1 + (len(main) - 3) * (i + .3) / n; q = main[int(j)]; sg = 1 if i % 2 else -1; l = twigline(r, sg * r.uniform(.5, wide), (.36 if not far else .44) * (1 - .45 * i / n) * r.uniform(.85, 1.15)); shoots.append((l + q, .7))
        if far and i < 7: k = l[5] + q; shoots.append((twigline(r, sg * r.uniform(-.2, .6), .22) + k, .6))
    for P, th in shoots:
        for a, b in zip(P, P[1:]): s.rod(a, b, .006 * th * (.55 if far else 1), .005 * th * (.55 if far else 1), bark)
        L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); m = max(2, int(L / step)); t0 = .12 if th == 1. else .2
        for i in range(m):
            t = (t0 + (1 - t0) * (i + .6) / m) * (len(P) - 1); j = min(len(P) - 2, int(t)); q = P[j] + (P[j + 1] - P[j]) * (t - j); d = unit(P[j + 1] - P[j]); last = i == m - 1
            for g in ((1, -1) if whorl == 2 else ((1,) if i % 2 else (-1,))) + ((0,) if last else ()):
                side = np.array([d[1], -d[0], 0]) * g; e = unit(d * r.uniform(.35, .9) + side * r.uniform(.7, 1.1) + np.array([0, -hang, r.uniform(-.15, .45)])); z = size * r.uniform(.68, 1.12) * (1.05 - .25 * (t / (len(P) - 1)) ** 3); pet = z * stalk * r.uniform(.7, 1.2); tip = q + e * pet
                X, F, tri = sheet(kind, r); ax = unit(e * .8 + np.array([0, -hang * .8, -droop * r.uniform(0, 1.6)]) + r.normal(0, .16, 3)); M = frame(ax, unit(np.array([0, 0, 1.]) + r.normal(0, .33, 3)), r.normal(0, .3)); young = np.clip((t / (len(P) - 1) - .7) * 1.2, 0, .3); tone = r.uniform(.80, 1.02) * np.array([.94 + r.normal(0, .02) + young * .2, 1. + young * .1, .84 + r.normal(0, .02) - young * .3]); W_ = X * z @ M + tip; keep = np.abs(W_[:, 0]).max() < .492 and W_[:, 1].min() > .008 and W_[:, 1].max() < .992; s.add(W_, F, tri, tone, ki) if keep else None; s.rod(q, tip, .0022, .0018, np.array([.78, .72, .5]), 3) if keep and pet > .01 else None
    if kind == 'sweet' and not far:  # the hanging seed balls
        for i in range(2):
            q = shoots[r.integers(1, 4)][0][4] + r.normal(0, .02, 3); e = q + [r.normal(0, .02), -.12, -.05]; s.rod(q, e, .002, .002, np.array([.7, .7, .45]), 3); t = r.normal(0, 1, (90, 3)); t = unit(t); 
            for k in t: s.rod(e, e + k * .026, .005, .0015, np.array([.62, .72, .40]), 3)
    return s
def needles(kind, seed):
    r = np.random.default_rng(seed); s = Scene(); wood = np.array([.50, .40, .32]); g0 = np.array([.52, .70, .46]) if kind != 'spruce' else np.array([.50, .66, .50])
    def tuft(P, dens, ln, ang, fwd, flat, th=.0027):
        L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); m = int(L * dens)
        for i in range(m):
            t = (i + r.random()) / m * (len(P) - 1) * .999; j = int(t); q = P[j] + (P[j + 1] - P[j]) * (t - j); d = unit(P[j + 1] - P[j]); a = r.uniform(0, 6.283); x = unit(np.cross(d, [0, 0, 1.])); y_ = np.cross(d, x); o = x * np.cos(a) + y_ * np.sin(a) * flat; e = unit(unit(o) * np.sin(ang) + d * np.cos(ang) * fwd + r.normal(0, .08, 3)); l = ln * r.uniform(.75, 1.1) * (1 - .3 * (t / (len(P) - 1)) ** 4); tone = g0 * r.uniform(.78, 1.12) * np.array([1 + .25 * (t / len(P)) ** 2, 1., .92]); s.rod(q, q + e * l, th, th * .5, tone, 3)
    if kind == 'cedar':  # flat fans of tiny scales, hanging
        def fan(p, a, L, d):
            P = p + twigline(r, a, L, 5, 0, .05) + np.array([0, 0, r.normal(0, .02)]); w = (.0066, .0066, .0064)[d]; tone = g0 * r.uniform(.85, 1.18) * [1.05, 1.02, .8]
            for i, (u, v) in enumerate(zip(P, P[1:])): s.rod(u, v, w, w * (.95 if i < 4 else .4), wood if d == 0 and i < 2 else tone * r.uniform(.9, 1.08), 5)
            if d < 2:
                n = 17 if d == 0 else 9
                for i in range(n): t = .10 + .88 * i / n; j = t * 5; q = P[int(j)] + (P[int(j) + 1] - P[int(j)]) * (j % 1); fan(q, a + (1 if i % 2 else -1) * r.uniform(.6, .85), L * (.52 if d == 0 else .36) * (1 - .62 * t) * r.uniform(.85, 1.1), d + 1)
        fan(np.zeros(3), 0, .80, 0); 
        [fan(np.array([0, .04 + .03 * i, -.03 * i]), k, L, d) for i, (k, L, d) in enumerate(((-.32, .72, 0), (.34, .70, 0), (-.75, .48, 0), (.78, .46, 0), (0, .62, 0)))]
    elif kind == 'pine':  # long needles in brushes at the shoot ends
        P = twigline(r, 0, .62, 8); ends = [P]; [s.rod(a, b, .010, .008, wood) for a, b in zip(P, P[1:])]
        for i in range(9): sg = 1 if i % 2 else -1; q = P[min(7, 1 + int(i * .75))]; l = q + twigline(r, sg * r.uniform(.6, 1.), .36 * (1 - .06 * i) * r.uniform(.8, 1.1), 6); ends.append(l); [s.rod(a, b, .007, .006, wood) for a, b in zip(l, l[1:])]
        for l in ends: tuft(l[-4 if l is P else -5:], 900, .17, .85, 1.1, .9, .0026)
    else:  # spruce and fir: short needles all along the twigs, side twigs in one plane
        P = twigline(r, 0, .88, 9); k = .045 if kind == 'spruce' else .062; ang = 1.0 if kind == 'spruce' else 1.15; [s.rod(a, b, .009, .006, wood) for a, b in zip(P, P[1:])]; tuft(P, 560, k, ang, 1, .7)
        for i in range(20):
            sg = 1 if i % 2 else -1; t = .3 + 7.6 * i / 20; q = P[int(t)] + (P[int(t) + 1] - P[int(t)]) * (t % 1); L = .52 * (1 - .049 * i) * r.uniform(.75, 1.05); l = q + twigline(r, sg * r.uniform(.75, 1.05), L, 6, r.uniform(-.1, .3)); [s.rod(a, b, .005, .004, wood) for a, b in zip(l, l[1:])]; tuft(l, 560, k, ang, 1, .7)
            if L > .24:
                for j in (1, 2, 3, 4): m = l[j] + twigline(r, sg * .9 + (1 if j % 2 else -1) * .8, L * .42 * (1 - .13 * j), 4); tuft(m, 520, k, ang, 1, .7)
    return s
if __name__ == '__main__':
    only = sys.argv[1:]; grid = [[spray('maple', 1, .155, whorl=2, step=.058), spray('maple', 2, .155, whorl=2, step=.058), spray('maple', 3, .145, whorl=2, step=.054), spray('maple', 4, .080, True, whorl=2, step=.028)],
        [spray('sweet', 5, .145, step=.034, stalk=.65, droop=.5), spray('sweet', 6, .145, step=.034, stalk=.65, droop=.5), spray('sweet', 7, .135, step=.032, stalk=.65, droop=.5), spray('sweet', 8, .072, True, step=.016, stalk=.6)],
        [spray('oak', 9, .185, step=.031, stalk=.15), spray('oak', 10, .185, step=.031, stalk=.15), spray('oak', 11, .17, step=.027, stalk=.15), spray('oak', 12, .090, True, step=.0145, stalk=.15)],
        [spray('zelkova', 13, .125, step=.0125, stalk=.06, wide=.9), spray('zelkova', 14, .125, step=.0125, stalk=.06, wide=.9), spray('plain', 15, .13, step=.019, stalk=.15), spray('zelkova', 16, .070, True, step=.008, stalk=.06)]]
    ever = [[needles(k, 20 + i) for i, k in enumerate(('spruce', 'fir', 'cedar', 'pine'))], [needles(k, 30 + i) for i, k in enumerate(('spruce', 'fir', 'cedar', 'pine'))]]
    for name, G in (('leaves', grid), ('needles', ever)):
        if only and name not in only: continue
        col, nor = [], []
        for i, row in enumerate(G):
            cs, ns = [], []
            for j, s in enumerate(row): c, a, n = s.shoot(i * 7 + j); print(name, i, j, 'covered %.2f' % (a > .5).mean(), flush=True); cs.append(np.dstack([fill(c, a)[..., ::-1], a])); ns.append(np.where(a[..., None] > .3, n, [0, 0, 1])[..., ::-1])
            col.append(np.hstack(cs)); nor.append(np.hstack(ns))
        col = (np.vstack(col) * 255).clip(0, 255).astype('u1'); nor = ((np.vstack(nor) * .5 + .5) * 255).clip(0, 255).astype('u1'); cv2.imwrite(O + name + '_c.webp', col, [cv2.IMWRITE_WEBP_QUALITY, 88]); cv2.imwrite(O + name + '_n.webp', cv2.resize(nor, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 88])
        m = col[..., 3:] > 128; cv2.imwrite('/tmp/%s.jpg' % name, (col[..., :3] * m + (~m) * np.array([235, 215, 200])).astype('u1'))
