# Writes what carseen.py kept as plain lists for carlod.mjs.
#   python3 carpack.py a.npz b.npz ...
import sys, json
import numpy as np
CLEAR = ('Body_Glass', 'Lens_Clear', 'Lens_Red', 'Lens_Amber', 'Lens_Smoked')
for f in sys.argv[1:]:
    z, s, b = np.load(f), np.load(f[:-4] + '.seen.npz'), f[:-4]; k = s['hits'].sum(1) > 2; mats = json.loads(str(z['mats'])); P, N, M = z['P'][k], z['N'][k].copy(), z['M'][k]; N[s['flip'][k]] *= -1
    clear = np.isin(M, [i for i, q in enumerate(mats) if q in CLEAR]); inside = (s['out'][k] <= 2) & ~clear
    P.astype('f4').tofile(b + '.p'); N.astype('f4').tofile(b + '.n'); M.astype('u1').tofile(b + '.m'); inside.astype('u1').tofile(b + '.i'); json.dump({'mats': mats}, open(b + '.json', 'w'))
