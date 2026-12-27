# Trims, levels and packs the CC0 recordings from freesound.org into the few files the page plays:
#   day, night, rain, plane   seamless loops
#   steps.mp3                 STEPS footsteps for each surface, one every SLOT seconds, in the order of WALK
#   calls.mp3 + data/calls.js crow and gull calls, with where each begins and how long it lasts
# python3 sound2.py <folder with <id>.mp3>
import numpy as np, subprocess as sp, sys, json
from hush import hush
R = 44100; src = sys.argv[1]; STEPS, SLOT, LEAD = 8, .55, .05
def load(i, t0=0, L=None, af='anull', ch=1):
    a = ['ffmpeg', '-loglevel', 'error', '-ss', str(t0)] + (['-t', str(L)] if L else []) + ['-i', f'{src}/{i}.mp3', '-af', af, '-ac', str(ch), '-ar', str(R), '-f', 'f32le', '-']
    return np.frombuffer(sp.run(a, capture_output=True, check=True).stdout, 'f4').reshape(-1, ch).copy()
def save(name, s, rate):
    sp.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', str(s.shape[1]), '-i', '-', '-b:a', rate, '-map_metadata', '-1', f'site/sound/{name}.mp3'], input=s.astype('f4').tobytes(), check=True); print(name, round(len(s) / R, 1), 's', 'peak %.2f' % abs(s).max(), 'rms %.1f dB' % (20 * np.log10(np.sqrt((s ** 2).mean()))))
def level(s, lufs): # even loudness
    r = sp.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(R), '-ac', str(s.shape[1]), '-i', '-', '-af', f'loudnorm=I={lufs}:TP=-3:LRA=9', '-ar', str(R), '-f', 'f32le', '-'], input=s.astype('f4').tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(r, 'f4').reshape(-1, s.shape[1])
def loop(name, i, t0, L, af, lufs, rate, ch=2, quiet=None):
    X = 3 * R; s = load(i, t0, L + 3, af, ch); s = level(hush(s, R, **quiet) if quiet else s, lufs); n = min(L * R, len(s) - X); t = np.linspace(0, np.pi / 2, X)[:, None]; a = s[:n].copy(); a[:X] = s[:X] * np.sin(t) + s[n:n + X] * np.cos(t); save(name, np.r_[a, a[:int(.4 * R)]], rate)
# No songbirds (Lucky: it doesn't sound like that there); crows and gulls come from calls.mp3.
loop('day', 149936, 12, 57, 'highpass=f=120:poles=2', -34, '96k', quiet=dict(lo=1100, pct=10, k=1.8, bridge=(1700, 11000))); loop('night', 539817, 60, 45, 'highpass=f=80:poles=2', -28, '80k'); loop('rain', 573220, 20.6, 24, 'highpass=f=140:poles=2', -24, '96k', quiet=dict(lo=1700, pct=50, k=1.4)); loop('plane', 870469, 26, 42, 'highpass=f=45,lowpass=f=2600', -22, '56k', 1)

env = lambda s, w=.01: np.sqrt(np.convolve(s ** 2, np.ones(int(w * R)) / int(w * R), 'same'))
# surface: recording, from, to, filter, loudness
WALK = {'concrete': (244310, 6, 38, 'highpass=f=170,afftdn=nr=14:nf=-42', 1), 'asphalt': (877222, 12, 74, 'highpass=f=200,afftdn=nr=16:nf=-45', .95), 'grass': (764531, 0, 15, 'highpass=f=130,afftdn=nr=8:nf=-45', .8), 'bark': (154849, 5, 40, 'highpass=f=220,afftdn=nr=14:nf=-40', .9), 'deck': (399309, 0, 27, 'highpass=f=60', 1.1), 'stairs': (51151, 0, 7, 'highpass=f=60', 1.1), 'carpet': (732573, 1.5, 17.5, 'highpass=f=70,afftdn=nr=10:nf=-50', .55), 'floor': (170506, .5, 22, 'highpass=f=80,afftdn=nr=8:nf=-50', .8), 'snow': (263490, 0, 15, 'highpass=f=120', .85)}
out = []; w = int(SLOT * R)
for name, (i, a, b, af, gain) in WALK.items():
    s = load(i, a, b - a, af)[:, 0]; e = env(s, .02); e[:int(.06 * R)] = 0; hop = 220; E = e[::hop]; dt = hop / R; got = []; left = E.copy(); floor = np.percentile(E, 20)
    while len(got) < 60 and left.max() > floor * 2.5: # loudest first, then what lies well apart from it
        k = int(left.argmax()); got.append(k); left[max(0, k - int(.33 / dt)):k + int(.33 / dt)] = 0
    got = [k for k in got if .3 < k * dt < len(s) / R - .6]; lev = np.array([E[k] for k in got]); mid = np.median(lev[:max(8, len(lev) // 2)])
    def start(k): # back to where the step begins
        j = k; q = floor + (E[k] - floor) * .12
        while j > k - int(.16 / dt) and E[j] > q: j -= 1
        return j
    def score(k): j = start(k); before = E[max(0, j - int(.12 / dt)):j].mean() if j > 2 else 1; after = E[k + int(.36 / dt):k + int(.46 / dt)].mean(); return (before + after) / E[k] + abs(np.log(E[k] / mid)) * .5
    best = sorted(sorted(got, key=score)[:STEPS]); assert len(best) == STEPS, (name, len(best))
    for k in best:
        t = int(start(k) * hop - .012 * R); p = s[t:t + int(.44 * R)].copy(); n = len(p); p[:int(.008 * R)] *= np.linspace(0, 1, int(.008 * R)); f = int(.16 * R); p[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
        p *= gain * .10 / np.sort(env(p, .03))[-int(.09 * R):].mean(); m = abs(p).max(); p = np.tanh(p / .8) * .8 if m > .7 else p; z = np.zeros(w, 'f4'); z[int(LEAD * R):int(LEAD * R) + n] = p; out.append(z)
    print(name, 'found', len(got), 'best', [round(k * dt + a, 1) for k in best], 'clean %.2f' % np.mean([score(k) for k in best]))
save('steps', np.concatenate(out)[:, None], '96k')
# 616975 has another bird whistling at 9 kHz
CALLS = {'crow': [(182090, .42, .95), (182090, 1.18, 1.86), (182090, 2.0, 2.75), (182090, 3.3, 4.3), (616975, .7, 1.95), (616975, 6.3, 8.1), (616975, 14.6, 16.4), (616975, 22.5, 23.8), (708181, .7, 1.25), (708181, 1.5, 3.0)], 'gull': [(744592, 1.35, 2.45), (744592, 2.7, 3.8), (744592, 3.9, 6.0), (744592, 6.0, 8.6), (744592, 8.4, 11.9), (637813, 0, 3.05), (637813, 3.2, 5.85), (637813, 7.4, 9.7)]}
out = [np.zeros(int(.1 * R), 'f4')]; at = .1; table = {}
for k, l in CALLS.items():
    table[k] = []
    for i, a, b in l:
        p = load(i, a, b - a, 'highpass=f=260,afftdn=nr=10:nf=-40' + (',lowpass=f=6000,lowpass=f=6000,lowpass=f=6500' if i == 616975 else ''))[:, 0]; n = len(p); p[:int(.02 * R)] *= np.linspace(0, 1, int(.02 * R)); f = min(int(.12 * R), n // 3); p[-f:] *= np.linspace(1, 0, f) ** 1.5; p *= .16 / np.sort(env(p, .05))[-int(.25 * R):].mean(); p = np.tanh(p / .9) * .9; table[k].append([round(at, 3), round(n / R, 3)]); out += [p, np.zeros(int(.15 * R), 'f4')]; at += n / R + .15
save('calls', np.concatenate(out)[:, None], '80k')
open('site/data/calls.js', 'w').write('// Written by sound2.py: where each call begins in sound/calls.mp3 and how long it lasts; the footsteps in sound/steps.mp3.\nexport const CALLS = ' + json.dumps(table) + ', STEPS = ' + json.dumps({'n': STEPS, 'slot': SLOT, 'lead': LEAD, 'order': list(WALK)}) + ';\n')
