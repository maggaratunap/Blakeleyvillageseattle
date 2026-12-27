# Keeps only the triangles of a car that can be seen from outside, looking through the windows too, and marks what lies behind glass.
#   python3 carseen.py a.npz b.npz ...
import sys, json
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
CLEAR = {'Body_Glass', 'Lens_Clear', 'Lens_Red', 'Lens_Amber', 'Lens_Smoked'}
def dirs(n=140):
    i = np.arange(n) + .5; y = -.06 + 1.06 * i / n; a = i * 2.399963; r = np.sqrt(np.maximum(0, 1 - y * y)); return np.c_[r * np.cos(a), y, r * np.sin(a)].astype(np.float32)
D = dirs(); B = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [5, 5, 1], [1, 5, 5], [5, 1, 5]], float); B /= B.sum(1, keepdims=True)
for f in sys.argv[1:]:
    z = np.load(f); P, N, M = z['P'], z['N'], z['M']; mats = json.loads(str(z['mats'])); clear = np.isin(M, [i for i, k in enumerate(mats) if k in CLEAR])
    G = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(G, axis=1); G /= area[:, None] + 1e-20; flip = (G * N.mean(1)).sum(1) < 0
    def cast(tris, who):
        sc = rs.EmbreeScene(); TriangleMesh(sc, tris.astype(np.float32)); hits = np.zeros((len(who), 2), int)
        for d in D:
            s = (G[who] * d).sum(1)
            for b in B:
                o = (P[who] * b[None, :, None]).sum(1) + d * 1e-3; free = np.asarray(sc.run(o.astype(np.float32), np.tile(d, (len(o), 1)).astype(np.float32), query='OCCLUDED')) == -1
                hits[:, 0] += free & (s > .02); hits[:, 1] += free & (s < -.02)
        return hits
    who = np.where(area > 1e-9)[0]; h = cast(P[~clear], who); h2 = cast(P, who[~clear[who]]); hits = np.zeros((len(P), 2), int); hits[who] = h; out = np.zeros(len(P), int); out[who[~clear[who]]] = h2.sum(1)
    n = hits.sum(1); print(f.split('/')[-1][:-4], 'all', len(P), 'seen', [(n > k).sum() for k in (0, 2, 5, 10)], 'outside', (out > 0).sum(), 'normal against winding', (flip & (n > 0)).sum())
    np.savez(f[:-4] + '.seen.npz', hits=hits, out=out, flip=flip)
