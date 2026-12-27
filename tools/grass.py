# Mown lawn seen from above, painted blade by blade: a 0.9 m square that repeats. Writes site/tex/grass_c.jpg (colour) and grass_n.jpg (slope).
import cv2, numpy as np
N, M, S = 1024, 2048, .9; r = np.random.default_rng(5); px = M / S
C = np.zeros((M, M, 3), np.uint8); C[:] = (16, 30, 30); Q = np.full((M, M, 3), (255, 128, 128), np.uint8)
thatch = cv2.resize(r.integers(0, 255, (256, 256), np.uint8), (M, M), interpolation=3)[..., None] / 255; C = (C * (.7 + .8 * thatch)).astype(np.uint8)
K = 46000
for i in range(K):
    up = i / K; dry = r.random() < .055 + .10 * (1 - up); a = r.random() * 6.283; L = r.uniform(.022, .05) * px * (1 - .35 * up); w = r.uniform(.0016, .0031) * px / 2; b = r.normal(0, .55); x, y = r.random(2) * M
    t = np.linspace(0, 1, 6); g = a + b * t; X = x + np.cumsum(np.cos(g)) * L / 6; Y = y + np.cumsum(np.sin(g)) * L / 6; W = w * np.sqrt(np.clip(1.05 - t, 0, 1)); nx, ny = -np.sin(g) * W, np.cos(g) * W
    e = (.34 + .80 * up ** 1.15) * r.uniform(.82, 1.18); col = np.array([72, 150, 150] if dry else [38 + r.uniform(-8, 12), 128 + r.uniform(-14, 14), 88 + r.uniform(-20, 26)]) * e
    P = np.vstack([np.c_[X + nx, Y + ny], np.c_[X - nx, Y - ny][::-1]]); H = np.vstack([np.c_[X, Y], np.c_[X - nx, Y - ny][::-1]]); s = np.sin(a) * .8; tilt = (int(225), int(128 + 70 * np.sin(a + b / 2) * r.uniform(.3, 1)), int(128 + 70 * np.cos(a + b / 2) * r.uniform(.3, 1)))
    for ox in (0, -M, M) if P[:, 0].min() < 0 or P[:, 0].max() > M else (0,):
        for oy in (0, -M, M) if P[:, 1].min() < 0 or P[:, 1].max() > M else (0,):
            o = (ox, oy); cv2.fillPoly(C, [np.int32((P + o) * 16)], tuple(map(float, np.clip(col, 0, 255))), cv2.LINE_AA, 4); cv2.fillPoly(C, [np.int32((H + o) * 16)], tuple(map(float, np.clip(col * .8, 0, 255))), cv2.LINE_AA, 4); cv2.fillPoly(Q, [np.int32((P + o) * 16)], tilt, cv2.LINE_AA, 4)
c = cv2.resize(C, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
low = cv2.GaussianBlur(np.tile(c, (3, 3, 1)), (0, 0), 90)[N:2 * N, N:2 * N]; c = np.clip(c * (c.mean((0, 1)) / low), 0, 255) # no blotches, so that the repeat does not show
cv2.imwrite('site/tex/grass_c.jpg', c, [1, 88]); cv2.imwrite('site/tex/grass_n.jpg', cv2.resize(Q, (N, N), interpolation=cv2.INTER_AREA), [1, 86]); print(c.mean((0, 1)), ((c / 255) ** 2.2).mean((0, 1)))
