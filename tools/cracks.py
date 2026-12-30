"""Damage of old asphalt as one repeating picture for site.js. Red: open cracks that wander and stop. Green: crazed areas, a net of small pieces.
Blue: cracks filled with tar. Drawn from the edges of random cells on a bent ground, so nothing here comes from a photo. python3 cracks.py [folder]"""
import sys, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
N, R = 1024, np.random.default_rng(31)
X, Y = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N)
f = np.hypot(np.fft.fftfreq(N, 1 / N)[:, None], np.fft.fftfreq(N, 1 / N)[None])
def noise(scale, rough=2.2):  # repeats at the border; mean 0, spread 1
    a = np.fft.fft2(R.normal(size=(N, N))) * np.where(f > 0, 1 / (scale ** 2 + f ** 2) ** (rough / 2), 0); a = np.fft.ifft2(a).real; return a / a.std()
def net(cells, bend, keep, width, fray=.5):
    P = R.random((cells, 2)); Q = np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); ident = np.tile(np.arange(cells), 9)
    x, y = X + noise(3, 3.6) * bend + noise(30, 3.) * bend * .07, Y + noise(3, 3.6) * bend + noise(30, 3.) * bend * .07
    d, i = cKDTree(Q).query(np.stack([x % 1, y % 1], -1), k=2); a, b = Q[i[..., 0]], Q[i[..., 1]]
    edge = (d[..., 1] ** 2 - d[..., 0] ** 2) / (2 * np.linalg.norm(a - b, axis=-1) + 1e-9)
    p, q = np.minimum(ident[i[..., 0]], ident[i[..., 1]]), np.maximum(ident[i[..., 0]], ident[i[..., 1]]); on = R.random((cells, cells))[p, q] < keep
    w = width * np.clip(1 + fray * noise(12), .15, 2.2) / N
    return np.where(on, np.clip(1.25 - edge / w, 0, 1), 0)
fade = lambda s, a, b: np.clip((noise(s) - a) / (b - a), 0, 1)
red = np.maximum(net(30, .022, .55, 1.9) * fade(3, -1.1, -.3), .75 * net(110, .012, .3, 1.3) * fade(4, -.1, .6))
green = np.maximum(net(900, .004, .93, 1.5), .5 * net(2600, .002, .6, 1.0))
blue = np.clip(net(11, .026, .5, 3.6, .25) * 1.6, 0, 1) * np.clip(1.02 + .1 * noise(30), .6, 1)
out = sys.argv[1] if len(sys.argv) > 1 else 'site/tex'
Image.fromarray((np.stack([red, green, blue], -1) * 255).round().astype(np.uint8)).save(f'{out}/cracks.webp', lossless=True, quality=100, method=6)
