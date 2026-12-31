// The hotel west of building E: four floors under a steep strip of shingles, gray-brown bays with gables, dark blue-gray walls between them and red panels beside the bays.
// Walls, roof heights and the places of the gables are measured in the 2021 scan; colours and windows follow a Street View picture of the southeast corner and repeat along the rest.
import { BASE, Pen, groundAt, pick, range } from './kit.js';
export const HOTEL = 220911653;
const TAUPE = '#7b746d', DARK = '#373a42', RED = '#b8242a', TRIM = '#e4e3de', ROOF = '#8d8478', FASCIA = '#d9d7d0', FL = 2.72, EAVE = 24.5 - BASE, up = v => v - BASE;

// White sliding window with a grille for the air conditioner below it.
function win(q, x, y, f, W = 1.5, H = 1.25, grille = true) { q.box('paint', TRIM, x - W / 2 - .07, x + W / 2 + .07, y - .07, y + H + .07, f, f + .045); q.poly('glass', pick(['#37444a', '#46525a', '#2f3b42']), [[x - W / 2, y, f + .05], [x + W / 2, y, f + .05], [x + W / 2, y + H, f + .05], [x - W / 2, y + H, f + .05]], [0, 0, 1]); q.box('paint', TRIM, x - .025, x + .025, y, y + H, f + .045, f + .07);
  if (grille) { q.box('paint', '#6a6661', x - .53, x + .53, y - .5, y - .12, f, f + .03); for (let k = 0; k < 5; k++) q.box('paint', '#4c4a47', x - .5, x + .5, y - .47 + k * .068, y - .445 + k * .068, f + .03, f + .042); } }
// One straight wall from a to b (building on the left hand), `parts`: [from, to, kind] along it.
function side(w, a, b, parts, col0 = DARK) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), q = new Pen(w, a, [dx / L, dy / L], [dy / L, -dx / L]), lo = Math.min(groundAt(a[0], -a[1]), groundAt(b[0], -b[1])) - .5, g = Math.max(groundAt(a[0], -a[1]), groundAt(b[0], -b[1])), y = k => EAVE - .35 - (4 - k) * FL;
  w.wall(a[0], -a[1], b[0], -b[1]); const wall = (c, x0, x1, f, y1 = EAVE) => q.poly('siding', c, [[x0, lo, f], [x1, lo, f], [x1, y1, f], [x0, y1, f]], [0, 0, 1]);
  wall(col0, 0, L, 0); q.box('concrete', '#8f8b83', 0, L, lo, Math.max(lo + .3, y(0) + .05), 0, .04);
  for (const [x0, x1, kind] of parts) { const m = (x0 + x1) / 2, wd = x1 - x0;
    if (kind === 'bay') { const D = .62, top = up(26.1); // stands out from the wall, with a gable on top
      wall(TAUPE, x0, x1, D); for (const [x, s] of [[x0, -1], [x1, 1]]) { q.poly('siding', TAUPE, [[x, lo, 0], [x, lo, D], [x, EAVE, D], [x, EAVE, 0]], [s, 0, 0]); q.box('paint', TRIM, x - .06, x + .06, y(0), EAVE, D - .06, D + .03); }
      q.poly('siding', TAUPE, [[x0, EAVE, D], [x1, EAVE, D], [m, top - .12, D]], [0, 0, 1]); for (const s of [-1, 1]) { const e = m + s * (wd / 2 + .4); q.poly('shingle', ROOF, [[e, EAVE - .2, D + .4], [m, top, D + .4], [m, top, -3], [e, EAVE - .2, -3]], [s, 1.2, 0]); q.poly('paint', FASCIA, [[e, EAVE - .42, D + .4], [m, top - .22, D + .4], [m, top, D + .4], [e, EAVE - .2, D + .4]], [0, 0, 1]); q.poly('paint', '#a8a69f', [[e, EAVE - .24, D + .39], [m, top - .05, D + .39], [m, top - .05, D], [e, EAVE - .24, D]], [0, -1, 0]); }
      { const n = 8, X = [], y0 = EAVE + .05, r = .5; for (let k = 0; k <= n; k++) { const t = Math.PI * k / n; X.push([m + Math.cos(t) * r, y0 + Math.sin(t) * r]); } q.poly('paint', TRIM, X.map(([x, v]) => [m + (x - m) * 1.16, y0 - .07 + (v - y0) * 1.2 + (v > y0 ? .03 : 0), D + .03]), [0, 0, 1]); q.poly('glass', '#46525a', X.map(([x, v]) => [x, v, D + .05]), [0, 0, 1]); }
      for (let k = 0; k < 4; k++) { for (const s of [-1, 1]) win(q, m + s * wd * .235, y(k) + .95, D); if (k) q.box('paint', '#8d867e', x0, x1, y(k) - .06, y(k) + .06, D, D + .03); } w.wall(...q.xz(x0, D), ...q.xz(x1, D));
    } else if (kind === 'red') { for (let k = 0; k < 4; k++) { const v = Math.max(y(k), g + .15); q.box('paint', RED, x0, x1, v, y(k + 1) - .12, 0, .06); q.box('paint', '#8f1d22', x0 - .02, x1 + .02, y(k + 1) - .12, y(k + 1), 0, .2); if (wd > 1.7) win(q, m, y(k) + .95, .06, 1.1, 1.2, false); } for (const x of [x0, x1]) q.box('paint', TRIM, x - .05, x + .05, y(0), EAVE, 0, .1);
    } else if (kind === 'taupe') { wall(TAUPE, x0, x1, .03); for (let k = 1; k < 4; k++) q.box('paint', '#8d867e', x0, x1, y(k) - .06, y(k) + .06, .03, .06); const n = Math.max(1, Math.floor(wd / 3.2)); for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) win(q, x0 + wd * (j + .5) / n, y(k) + 1.0, .03, 1.1, 1.1);
    } else if (kind === 'win') for (let k = 0; k < 4; k++) win(q, m, y(k) + .95, 0);
  }
  for (const x of [0, L]) q.box('paint', '#4a4d56', x - .05, x + .05, y(0), EAVE, -.05, .05);
}
// Roof strip along an outline: from the eave up to a ridge 3 m in, then down to the flat roof.
function strip(w, l) {
  const p = new Pen(w, [0, 0], [1, 0], [0, 1]), n = l.length, off = d => l.map((c, i) => { const a = l[(i + n - 1) % n], b = l[(i + 1) % n], u = (s, t) => { const L = Math.hypot(t[0] - s[0], t[1] - s[1]); return [(t[0] - s[0]) / L, (t[1] - s[1]) / L]; }, A = u(a, c), B = u(c, b), N = [-A[1] - B[1], A[0] + B[0]], k = 1 + A[0] * B[0] + A[1] * B[1]; return [c[0] + N[0] / k * d, c[1] + N[1] / k * d]; });
  const E = off(-.5), R = off(2.6), I = off(3.1), at = (q, y) => [q[0], y, q[1]];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = [l[j][1] - l[i][1], l[i][0] - l[j][0]], o = Math.hypot(...N), v = [N[0] / o, N[1] / o];
    p.poly('shingle', ROOF, [at(E[i], EAVE), at(E[j], EAVE), at(R[j], up(26.1)), at(R[i], up(26.1))], [v[0], 2, v[1]]); p.poly('siding', '#8b857d', [at(R[i], up(26.1)), at(R[j], up(26.1)), at(I[j], up(24.7)), at(I[i], up(24.7))], [-v[0], .3, -v[1]]);
    p.poly('paint', FASCIA, [at(E[i], EAVE - .22), at(E[j], EAVE - .22), at(E[j], EAVE), at(E[i], EAVE)], [v[0], 0, v[1]]); p.poly('paint', '#a8a69f', [at(E[i], EAVE - .22), at(E[j], EAVE - .22), at(l[j], EAVE - .22), at(l[i], EAVE - .22)], [0, -1, 0]); }
}
export function hotel(w) {
  const p = new Pen(w, [0, 0], [1, 0], [0, 1]), F = [[-201, 56.6], [-136.5, 56.6], [-136.5, 60.8], [-85.6, 60.8], [-85.6, 69], [-86.6, 69], [-86.6, 77.2], [-103, 77.2], [-103, 78.2], [-190, 78.2]]; // counterclockwise
  const M = F.map(q => [...q]); M[0] = [-190, 56.6]; const bays = (L, c, half = 2.75) => c.flatMap(x => [[x - half, x + half, 'bay'], [x + half + .15, x + half + 1.3, 'red'], ...(x - half - 1.45 > 0 ? [[x - half - 1.3, x - half - .15, 'red']] : [])]).filter(q => q[1] < L - .1);
  const gaps = (L, l) => { const s = [...l].sort((a, b) => a[0] - b[0]), out = []; let x = 0; for (const q of [...s, [L, L]]) { for (let k = 0, n = Math.floor((q[0] - x) / 3.1); k < n; k++) { const m = x + (q[0] - x) * (k + .5) / n; out.push([m - .8, m + .8, 'win']); } x = Math.max(x, q[1]); } return [...l, ...out]; };
  const run = (i, c, first) => { const a = M[i], b = M[(i + 1) % M.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); side(w, a, b, first || gaps(L, bays(L, c)), i > 5 && i < 9 ? DARK : DARK); };
  run(0, [14.2, 28.8, 44]); run(1, [], []); run(2, [10, 25, 43.5]); run(3, [], [[5.6, 7, 'win'], [1.3, 3, 'win']]); run(4, [], []); run(5, [], [[0, 8.2, 'taupe']]); run(6, [13.4]); run(7, [], []); run(8, [12.5, 27.5, 43, 58, 73.5]); run(9, [], [[2, 9, 'taupe'], [12, 19, 'taupe']]);
  strip(w, M); const top = up(24.7); for (const [x0, x1, y0, y1] of [[-187, -133.6, 59.6, 75.2], [-133.6, -88.7, 63.8, 74.3]]) p.poly('concrete', '#9d9b94', [[x0, top, y0], [x1, top, y0], [x1, top, y1], [x0, top, y1]], [0, 1, 0]);
  p.box('siding', TAUPE, -109, -104, top - .2, up(26), 64, 67); p.rod('metal', '#9aa0a2', [-136, top, 69.5], [-136, up(29.5), 69.5], .04, 8); for (const [x, y, h] of [[-120, 69, 1.3], [-97, 69, 1.1], [-152, 68, 1.4], [-170, 70, 3.8], [-148, 70.5, 3.8]]) p.box('metal', '#a9adac', x - 1.1, x + 1.1, top, top + h, y - .8, y + .8);
  // lower wings on the west and the north
  for (const [x0, x1, y0, y1, h] of [[-201, -190, 56.6, 69.5, 21.9], [-190, -166, 78.2, 86.2, 19.3]]) { const h1 = up(h), lo = up(13); for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), q = new Pen(w, a, [(b[0] - a[0]) / L, (b[1] - a[1]) / L], [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]); q.poly('siding', TAUPE, [[0, lo, 0], [L, lo, 0], [L, h1, 0], [0, h1, 0]], [0, 0, 1]); w.wall(...q.xz(0, 0), ...q.xz(L, 0)); const g = groundAt(...q.xz(L / 2, 0)); for (let v = g + 1; v < h1 - 1.6; v += FL) for (let x = 1.8; x < L - 1.2; x += 3.2) win(q, x, v, 0); q.box('paint', FASCIA, -.2, L + .2, h1 - .3, h1 + .1, 0, .2); } p.poly('concrete', '#9d9b94', [[x0, h1, y0], [x1, h1, y0], [x1, h1, y1], [x0, h1, y1]], [0, 1, 0]); }
  // tall thin lamp in the hotel's lot
  { const g = groundAt(-80, -66); p.rod('metal', '#6d7174', [-80, g - .2, 66], [-80, g + 8.6, 66], .055, 10); p.box('metal', '#5a5e61', -80.1, -79.3, g + 8.55, g + 8.68, 65.88, 66.12); w.posts.push([-80, -66, .12]); }
}
