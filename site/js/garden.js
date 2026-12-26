// The residents' garden (P-Patch) on the lawn north of building G. Its outline is the raised edge seen in the 2021 scan; what stands in it follows two photos.
import * as THREE from 'three';
import { Pen, V, groundAt, rnd, range, pick, reseed, foliage } from './kit.js';

const O = [-25.7, -.5], T = -.05, L = 12.4, D = 4.7, H = .15; // north-west corner, turn, length, depth, height of the edge

// One leaf, 1 long, folded along its middle and drooping at the tip. w = half width; lobes pull the outline in and out.
function leaf(w, droop, lobes = 0) {
  const p = [], n = [], u = [], c = [], N = 7, W = t => w * Math.pow(Math.sin(Math.PI * Math.min(1, .06 + t * .94)), .7) * (1.25 - .7 * t) * (1 - lobes * (.5 + .5 * Math.cos(t * 19))), q = (t, s) => [s * W(t), -droop * t * t + Math.abs(s) * W(t) * .38, t];
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = i / N, b = (i + 1) / N; for (const [t, k] of [[a, 0], [b, 0], [b, s], [a, 0], [b, s], [a, s]]) { p.push(...q(t, k)); n.push(-s * .3, 1, droop * t); u.push(0, 0); const v = k ? 1 : .8; c.push(v, v, v); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}

export function garden(w, group) {
  reseed(147); const p = new Pen(w, O, [Math.cos(T), Math.sin(T)], [-Math.sin(T), Math.cos(T)]), g = (a, f) => groundAt(...p.xz(a, f));
  const wave = (a, f) => .5 + .25 * Math.sin(a * 2.3 + f * 1.1 + Math.sin(f * 2.9)) + .25 * Math.sin(a * 5.1 - f * 3.7 + Math.cos(a * 1.7)), tep = [6.5, -2.75];
  const soil = (a, f) => { const e = Math.min(a, L - a, -f, D + f); return g(a, f) + .02 + .07 * Math.min(1, e / .35) + .05 * wave(a, f) + .025 * Math.sin(a * 13 + f * 9) * Math.sin(f * 15 - a * 4) + .06 * Math.exp(-((a - tep[0]) ** 2 + (f - tep[1]) ** 2) / 1.1); };

  // dug soil, darker where it is damp, with old mulch in patches
  const S = .13, na = Math.round(L / S), nf = Math.round(D / S), at = (i, j) => [L * i / na, -D * j / nf], pt = (a, f) => p.P(a, soil(a, f), f), nr = (a, f) => { const e = .06; return pt(a, f - e).sub(pt(a, f + e)).cross(pt(a + e, f).sub(pt(a - e, f))).normalize(); };
  for (let i = 0; i < na; i++) for (let j = 0; j < nf; j++) {
    const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j)], P = [], N = [], U = []; for (const [a, f] of q) { const v = pt(a, f), n = nr(a, f); if (n.y < 0) n.negate(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(a * 1.3, f * 1.3); }
    const k = wave(q[0][0] * .8 + 3, q[0][1] * .9) + range(-.12, .12); w.add('soil', k > .72 ? '#8d7a63' : k > .4 ? '#74604d' : '#5a483a', P, N, U);
  }
  // pale edge of long timbers, butted end to end
  const beam = (a0, f0, a1, f1) => { const l = Math.hypot(a1 - a0, f1 - f0), n = Math.max(1, Math.round(l / 2.4)); for (let i = 0; i < n; i++) {
    const s = [a0 + (a1 - a0) * (i + .004) / n, f0 + (f1 - f0) * (i + .004) / n], e = [a0 + (a1 - a0) * (i + .996) / n, f0 + (f1 - f0) * (i + .996) / n], ox = -(f1 - f0) / l * .055, oy = (a1 - a0) / l * .055, hs = g(...s) + H + range(-.012, .012), he = g(...e) + H + range(-.012, .012), col = pick(['#b7ad99', '#aaa08d', '#bdb4a2']);
    const A = [s[0] - ox, s[1] - oy], B = [e[0] - ox, e[1] - oy], C = [e[0] + ox, e[1] + oy], Q = [s[0] + ox, s[1] + oy], lo = .3; p.poly('concrete', col, [[A[0], hs, A[1]], [B[0], he, B[1]], [C[0], he, C[1]], [Q[0], hs, Q[1]]], [0, 1, 0]);
    for (const [u, v, hu, hv, o] of [[A, B, hs, he, [-ox, 0, -oy]], [Q, C, hs, he, [ox, 0, oy]], [A, Q, hs, hs, [s[0] - e[0], 0, s[1] - e[1]]], [B, C, he, he, [e[0] - s[0], 0, e[1] - s[1]]]]) p.poly('concrete', col, [[u[0], hu - lo, u[1]], [v[0], hv - lo, v[1]], [v[0], hv, v[1]], [u[0], hu, u[1]]], o); } };
  beam(0, 0, L, 0); beam(0, -D, L, -D); beam(0, -.06, 0, -D + .06); beam(L, -.06, L, -D + .06);

  // bean teepee: bamboo poles crossed and tied near the top, with sticks tied across
  const BAM = ['#c2a468', '#b08f55', '#cdb27a', '#a98a5a', '#b99a63'], top = g(...tep) + 2.35, foot = []; for (let i = 0; i < 8; i++) { const t = i / 8 * 6.283 + range(-.1, .1), R = range(.86, 1.02), a = tep[0] + Math.cos(t) * R, f = tep[1] + Math.sin(t) * R, y = soil(a, f), k = range(1.2, 1.32), col = pick(BAM), X = u => [a + (tep[0] + Math.cos(t) * .03 - a) * u, y - .1 + (top - y + .1) * u, f + (tep[1] + Math.sin(t) * .03 - f) * u]; foot.push(X); p.rod('paint', col, X(0), X(k), range(.012, .017), 7); for (let u = .1; u < k; u += range(.1, .14)) p.rod('paint', '#8d7142', X(u - .003), X(u + .003), .0185, 7); }
  for (let k = 0; k < 7; k++) p.rod('paint', '#4a3f33', [tep[0] - .06, top - .05 + k * .014, tep[1] - .05 + (k % 3) * .02], [tep[0] + .06, top - .045 + k * .014, tep[1] + .05 - (k % 2) * .03], .006, 4);
  for (const [i, j, u, v] of [[0, 1, .2, .23], [1, 2, .24, .21], [2, 3, .2, .22], [4, 5, .22, .2], [6, 7, .23, .2], [0, 1, .42, .4], [1, 2, .4, .43], [3, 4, .41, .4], [5, 6, .42, .44]]) { const A = foot[i](u), B = foot[j](v), d = A.map((x, k) => (B[k] - x) * .12); p.rod('paint', pick(['#7b6547', '#8d774f', '#6b573f']), A.map((x, k) => x - d[k]), B.map((x, k) => x + d[k]), .0085, 5); }
  w.posts.push([...p.xz(...tep), .8]);

  // plants, leaf by leaf
  const kinds = { bean: leaf(.42, .35), big: leaf(.5, .3, .16), long: leaf(.09, .5), petal: leaf(.24, .3), curl: leaf(.3, .45, .3) }, sets = { bean: [], big: [], long: [], petal: [], curl: [] }, UP = V(0, 1, 0);
  const put = (k, at, yaw, pitch, size, col) => sets[k].push([at, new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -pitch)), size, col]);
  const stem = (a, f, y, h, dx, df, col = '#6f8a45', r = .005) => p.rod('paint', col, [a, y, f], [a + dx, y + h, f + df], r, 4);
  const bean = (a, f, s) => { const y = soil(a, f), n = Math.round(15 * s); for (let i = 0; i < n; i++) { const t = i * 2.4, k = Math.sqrt((i + .5) / n), R = .3 * s * k, h = (.42 - .2 * k * k) * s * range(.8, 1.15), x = Math.cos(t) * R, z = Math.sin(t) * R; stem(a, f, y - .02, h, x, z); for (const o of [-1.15, 0, 1.15]) put('bean', p.P(a + x, y + h, f + z), t * -1 + 1.57 + T + o + range(-.2, .2), range(-.35, .25), .13 * range(.8, 1.2), pick(['#5d8c38', '#6f9d42', '#4f7d33', '#7fac4c'])); } };
  const squash = (a, f, s) => { const y = soil(a, f); for (let i = 0; i < 13; i++) { const t = i * 2.4, R = range(.12, .55) * s, h = range(.16, .32) * s, x = Math.cos(t) * R, z = Math.sin(t) * R; stem(a, f, y, h, x, z, '#8aa05a', .007); put('big', p.P(a + x, y + h, f + z), range(0, 6.28), range(-.15, .2), .25 * range(.75, 1.15) * s, pick(['#4f7a37', '#5c8a3e', '#6b9646'])); } for (let i = 0; i < 3; i++) { const t = range(0, 6.28), x = Math.cos(t) * .28, z = Math.sin(t) * .28; for (let k = 0; k < 5; k++) put('petal', p.P(a + x, y + .2, f + z), k * 1.257, .9, .09, '#eab52a'); } };
  const kale = (a, f, s) => { const y = soil(a, f), col = pick([['#5f7f6a', '#6d8d74'], ['#557a4a', '#648a55']]); for (let i = 0; i < 14; i++) put('curl', p.P(a, y + .02 + i * .012 * s, f), i * 2.4, .25 + i * .07, (.3 - i * .011) * s, pick(col)); };
  const weed = (a, f) => { const y = soil(a, f), s = range(.35, 1.15), k = pick(['bean', 'long', 'long', 'curl']), c = pick(['#6b8f3f', '#7a9a48', '#587a34', '#8ba656']); for (let i = 0; i < 9; i++) put(k, p.P(a + range(-.05, .05), y + range(0, .05), f + range(-.05, .05)), i * 2.4 + range(-.5, .5), range(-.1, 1), .09 * s * range(.7, 1.2), c); };
  const staked = (a, f) => { const y = soil(a, f), h = range(.8, 1.15); p.rod('paint', pick(BAM), [a + .04, y - .1, f], [a + .05, y + h + .25, f + .02], .011, 6); stem(a, f, y, h, .03, 0, '#66803f', .009); for (let i = 0; i < 26; i++) { const u = (i + 1) / 26; put('curl', p.P(a + .03 * u, y + h * u, f), i * 2.4, range(-.1, .5), .24 * (1.1 - .6 * u) * range(.8, 1.15), pick(['#4f7a35', '#5e8a3e', '#456d30'])); } };
  const bloom = (a, f) => { const y = soil(a, f); for (let i = 0; i < 6; i++) { const t = range(0, 6.28), h = range(.4, .65), x = Math.cos(t) * .12, z = Math.sin(t) * .12; stem(a, f, y, h, x, z); for (let k = 0; k < 6; k++) put('petal', p.P(a + x, y + h - k * .012, f + z), k * 1.05, .7, .035, '#f0cf2e'); put('petal', p.P(a + x * .5, y + h * .5, f + z * .5), t, .4, .14, '#6f9444'); } };
  for (const [a, f, s] of [[7.35, -1.75, 1.15], [6.35, -1.55, 1.3], [5.5, -2.0, 1.05], [5.35, -3.05, 1], [7.6, -2.9, 1.1], [6.1, -3.85, .95], [7.1, -3.75, 1.05], [4.55, -1.3, .9], [8.35, -1.35, 1]]) bean(a, f, s);
  for (const [a, f, s] of [[3.55, -1.15, 1.1], [2.35, -2.0, 1.2], [3.3, -3.0, 1]]) squash(a, f, s);
  for (let i = 0; i < 6; i++) { kale(.75 + (i % 2) * .5, -.7 - i * .62, range(.8, 1.1)); } for (let i = 0; i < 5; i++) staked(11.65, -.7 - i * .78);
  bloom(9.35, -.95); bloom(9.7, -1.25); bloom(1.75, -3.9); for (let i = 0; i < 9; i++) kale(10.7, -.55 - i * .44, range(.42, .6)); for (let i = 0; i < 170; i++) { const a = range(.2, L - .2), f = range(-D + .15, -.15), y = soil(a, f), c = pick(['#7f9a48', '#6f8f3e', '#9aa658']); for (let k = 0; k < 6; k++) put('long', p.P(a + range(-.03, .03), y - .01, f + range(-.03, .03)), range(0, 6.28), range(.7, 1.4), range(.08, .2), c); }
  for (let i = 0; i < 210; i++) { const a = range(.25, L - .25), f = range(-D + .2, -.2); if (Math.abs(a - 10.7) > .25) weed(a, f); }

  // cut stems lying round the teepee, flat stepping stones, a string between two pegs, a length of white pipe
  for (let i = 0; i < 190; i++) { const t = range(0, 6.28), R = Math.sqrt(rnd()) * 1.7, a = tep[0] + .3 + Math.cos(t) * R, f = Math.max(-D + .3, Math.min(-.3, tep[1] + Math.sin(t) * R * .9)), h = range(0, 6.28), l = range(.1, .3), b = [a + Math.cos(h) * l, f + Math.sin(h) * l]; if (b[1] > -.2 || b[1] < -D + .2) continue; p.rod('paint', pick(['#b39c6c', '#9c8659', '#8a7a55', '#7f8a4e']), [a, soil(a, f) + .015, f], [b[0], soil(...b) + range(.015, .05), b[1]], .0045, 3); }
  for (const [a, f, r] of [[9.0, -2.3, .3], [9.55, -2.75, .26], [10.05, -2.3, .24], [9.15, -3.15, .28], [9.75, -3.5, .3], [8.6, -3.9, .24], [4.4, -4.1, .27], [3.85, -4.0, .22]]) { const y = soil(a, f) + .045, n = 8, R = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283, q = r * range(.78, 1.1); return [a + Math.cos(t) * q * 1.15, f + Math.sin(t) * q * .85]; }), c = pick(['#9a968c', '#a7a297', '#8c8a83']); p.poly('concrete', c, R.map(v => [v[0], y, v[1]]), [0, 1, 0]); R.forEach((v, i) => { const e = R[(i + 1) % n]; p.poly('concrete', c, [[v[0], y - .1, v[1]], [e[0], y - .1, e[1]], [e[0], y, e[1]], [v[0], y, v[1]]], [v[0] + e[0] - 2 * a, 0, v[1] + e[1] - 2 * f]); }); }
  { const A = [8.4, -.75], B = [11.1, -4.2], y = q => soil(...q); for (const q of [A, B]) p.rod('paint', '#a3824f', [q[0], y(q) - .1, q[1]], [q[0], y(q) + .34, q[1]], .014, 6); p.rod('paint', '#d9c23a', [A[0], y(A) + .29, A[1]], [B[0], y(B) + .29, B[1]], .004, 4); }
  p.rod('paint', '#e6e4dc', [7.9, soil(7.9, -4.25) + .06, -4.25], [8.5, soil(8.5, -4.1) + .06, -4.1], .06, 14);

  // cedar planter with a small shrub, on the lawn between the garden and the stair
  { const a = 8.0, f = -D - .75, y = g(a, f) - .02, s = .29, C = ['#a5602f', '#b06a36', '#9a5729']; for (let k = 0; k < 4; k++) for (const [x0, x1, z0, z1] of [[-s, s, s - .02, s], [-s, s, -s, -s + .02], [s - .02, s, -s, s], [-s, -s + .02, -s, s]]) p.box('paint', C[k % 3], a + x0, a + x1, y + .05 + k * .115, y + .158 + k * .115, f + z0, f + z1); for (const x of [-1, 1]) for (const z of [-1, 1]) p.box('paint', '#8f4f25', a + x * (s + .005) - .03, a + x * (s + .005) + .03, y, y + .54, f + z * (s + .005) - .03, f + z * (s + .005) + .03);
    p.poly('soil', '#4a3a2e', [[a - s, y + .45, f - s], [a + s, y + .45, f - s], [a + s, y + .45, f + s], [a - s, y + .45, f + s]], [0, 1, 0]); for (let i = 0; i < 150; i++) { const t = i * 2.4, u = (i + .5) / 150, R = .27 * Math.sin(Math.PI * (.12 + .85 * u)), P = p.P(a + Math.cos(t) * R, y + .5 + u * .48, f + Math.sin(t) * R); put('bean', P, 1.57 - t, .5, .085 * range(.8, 1.2), pick(['#4a7031', '#5a823b', '#6b9345'])); } w.posts.push([...p.xz(a, f), .42]); }

  const mat = foliage(null, 0); for (const k in sets) { const l = sets[k], m = new THREE.InstancedMesh(kinds[k], mat, l.length), s = V(0, 0, 0); l.forEach((o, i) => { m.setMatrixAt(i, new THREE.Matrix4().compose(o[0], o[1], s.set(o[2], o[2], o[2]))); m.setColorAt(i, new THREE.Color(o[3])); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'garden'; group.add(m); }
}
