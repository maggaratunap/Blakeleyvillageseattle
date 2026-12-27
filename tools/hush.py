# Takes songbirds out of a recording: above `lo` hertz nothing may stand out from the steady air around it.
import numpy as np
def hush(s, R, lo, hi=16000, pct=50, k=1.5, bridge=None, N=2048):
    # pct, k: the steady level of each pitch is this percentile over time, and k times that is the most let through.
    # bridge: (f0, f1) where birds never pause, so the steady level is drawn as a line between those two pitches.
    H = N // 4; w = np.sqrt(np.hanning(N + 1)[:N]); out = np.zeros_like(s); f = np.fft.rfftfreq(N, 1 / R)
    for c in range(s.shape[1]):
        x = np.pad(s[:, c].astype('f8'), (N, 2 * N)); at = np.arange(0, len(x) - N, H); S = np.fft.rfft(x[at[:, None] + np.arange(N)] * w, axis=1); M = abs(S); q = np.percentile(M[4:-8], pct, axis=0); q = np.exp(np.convolve(np.pad(np.log(q + 1e-9), 4, 'edge'), np.ones(9) / 9, 'valid'))
        if bridge: a, b = np.searchsorted(f, bridge); line = np.exp(np.interp(np.log(f[a:b]), np.log([f[a], f[b]]), np.log([q[a], q[b]]))); q[a:b] = np.minimum(q[a:b], line)
        g = np.minimum(1, k * q / (M + 1e-12)); t = np.clip((f - lo * .85) / (lo * .15), 0, 1) * (f < hi); S *= g ** t; y = np.zeros(len(x))
        for i, p in zip(at, np.fft.irfft(S, N, axis=1) * w): y[i:i + N] += p / 2
        out[:, c] = y[N:N + len(s)]
    return out
