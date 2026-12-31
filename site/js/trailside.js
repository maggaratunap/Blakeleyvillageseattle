// West edge of the village: the ramp up to the Burke-Gilman Trail with its pipe rails and timber wall, the red hedge, the swing beside it and the ivy and brambles on the banks.
// The lines of the walks, the ramp and the hedge are from the 2021 scan; rails, wall and plants follow Street View pictures of 2021 and 2025.
import { Pen, BASE, V, groundAt, rnd, range, pick, reseed } from './kit.js';

const RUST = ['#5b4740', '#54423c', '#614d44'], W = w => new Pen(w, [0, 0], [1, 0], [0, 1]);
// Rounds the corners of a line of points [x, y].
const round = (p, n = 2) => { for (; n--;) p = [p[0], ...p.slice(1).flatMap((b, i) => { const a = p[i]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; }), p.at(-1)]; return p; };
const steps = (p, d) => { const out = [p[0]]; let left = d; for (let i = 0; i + 1 < p.length; i++) { let [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = left; for (; s < L; s += d) out.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); left = s - L; } if (Math.hypot(out.at(-1)[0] - p.at(-1)[0], out.at(-1)[1] - p.at(-1)[1]) > .3) out.push(p.at(-1)); return out; };
// Two brown pipes on posts along a line; the ends turn down into a post.
function rail(w, line, gap = 2.3) {
  const p = W(w), l = round(line), g = q => groundAt(q[0], -q[1]), fine = steps(l, .55), H = [.94, .52], y = fine.map(g).map((v, i, a) => (a[Math.max(0, i - 2)] + v * 2 + a[Math.min(a.length - 1, i + 2)]) / 4), at = (i, h) => [fine[i][0], y[i] + h, fine[i][1]];
  for (let i = 0; i + 1 < fine.length; i++) { for (const h of H) p.rod('paint', RUST[(i >> 2) % 3], at(i, h), at(i + 1, h), .026, 8); w.wall(fine[i][0], -fine[i][1], fine[i + 1][0], -fine[i + 1][1]); }
  const n = Math.max(1, Math.round((fine.length - 1) * .55 / gap)); for (let k = 0; k <= n; k++) { const i = Math.round(k / n * (fine.length - 1)); p.rod('paint', RUST[k % 3], at(i, -.35), at(i, .94), .026, 8); }
}
export const OUTER = [[-56.6, 76.1], [-54, 76.65], [-49, 77.2], [-44.5, 77.75], [-41.5, 78.3], [-40.3, 79.4], [-40.1, 80.8], [-41, 82.3], [-42.2, 83.1]], INNER = [[-45.6, 79.95], [-43.7, 80.05], [-43.15, 80.45], [-43.6, 80.95], [-46.3, 81.95], [-50.2, 83.9], [-55.3, 87.8], [-58.6, 91.6], [-60.3, 95.2]];
const TIMBER = [[-42.2, 83.15], [-44.2, 83.75], [-46.5, 84.55], [-48.9, 85.55], [-50.9, 86.6]];
function ramp(w) {
  rail(w, OUTER); rail(w, INNER); reseed(431);
  // timber wall: a post every 1.8 m, planks behind, lower toward its upper end
  const p = W(w), l = steps(round(TIMBER, 1), 1.75), C = ['#6d6a55', '#77735c', '#625f4d', '#7d7a66'];
  for (let i = 0; i < l.length; i++) { const [x, y] = l[i], g = groundAt(x, -y), k = i / (l.length - 1), h = .98 - .38 * k, b = l[Math.min(l.length - 1, i + 1)], a = l[Math.max(0, i - 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q = new Pen(w, [x, y], u, [u[1], -u[0]]); // f points up the bank
    q.box('timber', pick(C), -.075, .075, g - .4, g + h + .1, -.16, -.01); q.poly('timber', '#8a8672', [[-.075, g + h + .1, -.16], [.075, g + h + .1, -.16], [.075, g + h + .17, -.01], [-.075, g + h + .17, -.01]], [0, 1, 0]);
    if (i + 1 < l.length) { const M = Math.hypot(b[0] - x, b[1] - y), r = new Pen(w, [x, y], [(b[0] - x) / M, (b[1] - y) / M], [(b[1] - y) / M, -(b[0] - x) / M]), g1 = groundAt(b[0], -b[1]), n = Math.ceil((h + .1) / .19); for (let c = 0; c < n; c++) { const y0 = -.12 + c * .19, y1 = Math.min(h - .02, y0 + .182); if (y1 > y0 + .03) for (const [f, N] of [[0, -1], [.05, 1]]) r.poly('timber', C[(c * 3 + i) % 4], [[-.02, g + y0, f], [M + .02, g1 + y0, f], [M + .02, g1 + y1, f], [-.02, g + y1, f]], [0, 0, N], i * 3.7); if (c === n - 1) r.poly('timber', '#8a8672', [[-.02, g + y1, 0], [M, g1 + y1, 0], [M, g1 + y1, .05], [-.02, g + y1, .05]], [0, 1, 0]); }
      w.wall(x, -y, b[0], -b[1]); } }
}
// Plants placed by hand: [x, y, width, height, kind (0 broad leaves, 1 small leaves), colours by season or one list, height above the ground].
export const GREEN = [];
export function trailside(w) {
  ramp(w); reseed(887);
  const IVY = ['#3f5a34', '#47633a', '#38522f', '#4f6b3e'], VINE = ['#5d7a40', '#6a8648', '#56733c', '#718c4d'], put = (x, y, r, h, k, c, up) => GREEN.push([x, y, r, h, k, c, up]);
  // ivy between the two legs, outside the turn and below the lower leg
  const inside = (l, x, y) => { let q = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) q = !q; return q; };
  for (const [area, n, col, r0, r1, h0, h1] of [[[[-56.5, 78.4], [-45.8, 79.6], [-47.5, 81.2], [-51, 83.1], [-56, 86.7], [-59.5, 90], [-60, 84]], 95, IVY, .5, .8, .22, .42], [[[-41.5, 77.5], [-39.6, 79], [-39.5, 81.6], [-41.3, 83.2], [-39, 83.6], [-37, 81], [-37.6, 77.5]], 34, IVY, .5, .8, .22, .4], [[[-56, 75.7], [-48, 76.4], [-42, 77.3], [-42.5, 76.3], [-50, 75.3], [-56, 74.9]], 16, IVY, .4, .65, .16, .28],
    [[[-42.5, 83.7], [-46.8, 85.3], [-51, 87.2], [-56, 91.2], [-58, 95], [-55, 94.4], [-49, 90.2], [-42.5, 87]], 46, VINE, .65, 1.05, .5, .95]]) { const xs = area.map(q => q[0]), ys = area.map(q => q[1]); for (let k = 0, t = 0; k < n && t < 3000; t++) { const x = range(Math.min(...xs), Math.max(...xs)), y = range(Math.min(...ys), Math.max(...ys)); if (!inside(area, x, y)) continue; put(x, y, range(r0, r1), range(h0, h1), 1, col); k++; } }
  // the long hedge toward the hotel's lot: red tips in spring, dark green with a touch of bronze later
  const DARK = ['#4a5a34', '#53623a', '#445431'], TIP = { spring: ['#a4483a', '#b0553f', '#8f3f36', '#7d5a3a'], summer: ['#7d7a3c', '#8a7440', '#6b7a3e'], autumn: ['#7a5a38', '#6b6a3a', '#845238'], winter: ['#6a5a3c', '#5b5f3a', '#7a4a38'] };
  for (let y = 38.6; y < 85; y += .92) for (const s of [0, 1]) { const x = -66.45 + s * 1.35 + range(-.12, .12), Y = y + s * .46 + range(-.1, .1), h = 2.75 + .32 * Math.sin(y * .33) + range(-.12, .12); put(x, Y, range(.98, 1.14), h, 0, DARK); put(x + range(-.15, .15), Y, range(.75, .95), .6, 0, TIP, h + .02); if (s && rnd() < .5) put(x + .38, Y + range(-.3, .3), .5, .5, 0, TIP, h * range(.72, .95)); }
  for (const s of [[-65.75, 38.2, -65.75, 85.2]]) w.wall(s[0] - .7, -s[1], s[2] - .7, -s[3]), w.wall(s[0] + .7, -s[1], s[2] + .7, -s[3]), w.wall(s[0] - .7, -s[1], s[0] + .7, -s[1]), w.wall(s[0] - .7, -s[3], s[0] + .7, -s[3]);
  // a white-flowering shrub at the west end of building D
  put(-51.4, 57.6, 1.25, 2.6, 1, { spring: ['#e9ece0'], summer: ['#6f8748'], autumn: ['#8a8a48'], winter: ['#66763f'] });
}
// True where the scan's own shrubs are replaced by the lists above.
export const cleared = (x, y) => x < -62.8 && x > -68.6 && y > 36 && y < 86.5 || x > -61 && x < -38 && y > 74.6 && y < 96 || x > 28 && x < 118 && y < -95.6 && y > -103;
// Lawn right up to the wall on the side of building D that faces the trail: no beds there in the pictures.
const LINE = [[-46.5, 70], [-46, 64], [-7, 50.5], [-3.6, 51.9], [-1.5, 57], [-10, 66], [-27, 76]];
export const bare = (x, y) => { let q = false; for (let i = 0, j = LINE.length - 1; i < LINE.length; j = i++) { const [a, b] = [LINE[i], LINE[j]]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) q = !q; } return q; };
