// The way in from 30th Avenue NE, after street photos of July 2021: the Gilman Building beside the drive, the two name signs, the fence and the painted line.
import { Pen, groundAt, decal } from './kit.js';

const BLOCK = '#b3a78e', JOINT = '#a0957e', FRAME = '#e6e6e1', GLASS = '#26333d', at = (w, x, y, th) => new Pen(w, [x, y], [Math.cos(th), Math.sin(th)], [Math.sin(th), -Math.cos(th)]);
export const GILMAN = 220911632;

// A window of n panes side by side and m above each other, set into a white frame.
function window_(q, x0, x1, y0, y1, n, m = 1) { q.poly('glass', GLASS, [[x0, y0, .03], [x1, y0, .03], [x1, y1, .03], [x0, y1, .03]], [0, 0, 1]); const T = .035; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; q.box('paint', FRAME, x - T, x + T, y0 - T, y1 + T, 0, .07); } for (let i = 0; i <= m; i++) { const y = y0 + (y1 - y0) * i / m; q.box('paint', FRAME, x0, x1, y - T, y + T, 0, .07); } q.box('concrete', BLOCK, x0 - .1, x1 + .1, y0 - .14, y0 - .04, 0, .1); }
function text(q, w, h, a, y, f, n, draw, px = 512) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, c.width, c.height); decal(q, c, w, h, a, y, f, n); }

// Tan concrete block, a flat roof with a metal edge; the tower with the tall window stands out toward the street. fp runs counterclockwise.
export function gilman(w, fp, y, lo) {
  const near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z) < .3;
  fp.forEach((a, i) => {
    const c = fp[(i + 1) % fp.length], dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy); if (len < .05) return; const n = [dy / len, -dx / len], q = new Pen(w, a, [dx / len, dy / len], n), g = Math.max(groundAt(...q.xz(0, 0)), groundAt(...q.xz(len, 0)));
    q.poly('plaster', BLOCK, [[0, lo, 0], [len, lo, 0], [len, y, 0], [0, y, 0]], [0, 0, 1]); q.wall(0, 0, len, 0); const tower = near(a, 146.6, -85.36), wing = near(a, 138.48, -85.47), back = near(a, 143.25, -81.41), front = tower || wing || back, top = y + (tower || back ? .9 : 0);
    q.box('metal', '#8f9498', -.04, len + .04, top - .02, top + .14, -.2, .05);
    if (front) for (let h = g + .2; h < top - .1; h += .4) q.poly('plaster', JOINT, [[0, h, .006], [len, h, .006], [len, h + .022, .006], [0, h + .022, .006]], [0, 0, 1]);
    if (tower) { q.box('plaster', BLOCK, 0, len, y - .1, top, -5.1, 0); window_(q, .72, len - .72, g + 3.05, top - .55, 2, 2); text(q, 3.9, 1.3, len / 2, g + 2.15, .02, n, (x, W, H) => { x.fillStyle = '#5b2e28'; x.font = '700 58px Overpass,Arial,sans-serif'; x.fillText('UW', W / 2, H * .19); x.font = '700 43px Overpass,Arial,sans-serif'; x.fillText('Gilman Building', W / 2, H * .52); x.fillText('4725 30th Ave NE', W / 2, H * .84); }); }
    else if (wing) { window_(q, .85, 3.1, g + 3.85, g + 4.95, 3); window_(q, .75, 3.25, g + 1.15, g + 1.95, 3); q.box('paint', '#8f8770', 3.75, 4.35, g + 2.0, g + 2.16, 0, .015); text(q, .56, .14, 4.05, g + 2.08, .02, n, (x, W, H) => { x.fillStyle = '#211d18'; x.font = `700 ${H * .95}px Overpass,Arial,sans-serif`; x.fillText('4725', W / 2, H * .55); }, 256);
      // door in the corner under a green quarter-round awning
      const X0 = len - 1.5, X1 = len - .02, D = 1.35, Y0 = g + 2.3, R = 1.25; q.box('paint', '#8d8068', len - 1.15, len - .2, g, g + 2.1, 0, .05); q.box('paint', '#e8e8e6', len - .92, len - .44, g + .95, g + 1.65, .05, .06); q.box('paint', '#4b3a7c', len - .92, len - .44, g + 1.45, g + 1.65, .06, .064); q.box('paint', '#4b3a7c', len - .92, len - .44, g + 1.24, g + 1.32, .06, .064); q.box('concrete', '#a9a596', X0, X1, g - .1, g + .06, 0, D);
      const N = 10, P = k => { const t = k / N * Math.PI / 2; return [X1 - Math.sin(t) * (X1 - X0), Y0 + Math.cos(t) * R]; }; for (let k = 0; k < N; k++) { const A = P(k), B = P(k + 1); q.poly('paint', '#1f5a45', [[A[0], A[1], 0], [B[0], B[1], 0], [B[0], B[1], D], [A[0], A[1], D]], [-(A[1] - B[1]), A[0] - B[0], 0]); q.poly('paint', '#1f5a45', [[X1, Y0, D], [A[0], A[1], D], [B[0], B[1], D]], [0, 0, 1]); }
      q.box('paint', '#1f5a45', X0, X1, Y0 - .05, Y0, D - .02, D); text(q, 1.2, .5, (X0 + X1) / 2 + .1, Y0 + .3, D + .01, n, (x, W, H) => { x.fillStyle = '#e9e4d4'; x.font = '700 62px Georgia,serif'; x.fillText('GILMAN BLDG', W / 2, H * .3); x.font = '700 80px Georgia,serif'; x.fillText('4725', W / 2, H * .74); }); }
    else if (!back && len > 4) for (let f = 0; f < 2; f++) for (let k = 0, m = Math.floor(len / 4.2); k < m; k++) { const x = len * (k + .5) / m, b = g + 1.0 + f * 2.75; if (b + 1.2 < y) window_(q, x - 1, x + 1, b, b + 1.05, 3); }
  });
}

export function entry(w) {
  // white bars of the crossing over 30th Avenue, where the scan sees them
  { const p = new Pen(w, [0, 0], [1, 0], [0, 1]), y = (a, f) => groundAt(a, -f) + .025; for (let k = 0; k < 8; k++) { const x = 154.2 + k * 1.5, z = -79 - k * .93; p.poly('paint', '#d8d6cc', [[x - .3, y(x - .3, z - 1.4), z - 1.4], [x + .3, y(x + .3, z - 1.4), z - 1.4], [x + .3, y(x + .3, z + 1.4), z + 1.4], [x - .3, y(x - .3, z + 1.4), z + 1.4]], [0, 1, 0]); } }
  // purple name sign on a steel post at the corner of the drive, and a striped marker pole
  { const s = at(w, 149.2, -97.35, Math.PI + .5), g = groundAt(...s.xz(0, 0)), n = s.f; s.rod('metal', '#a3a7a8', [0, g - .3, 0], [0, g + 3.0, 0], .035, 10); s.box('paint', '#33256a', -.62, .62, g + 1.98, g + 2.95, .035, .06); text(s, 1.2, .94, 0, g + 2.465, .066, n, (x, W, H) => { x.fillStyle = '#3b2c7e'; x.fillRect(0, 0, W, H); x.fillStyle = '#e8b64a'; x.font = '900 170px Georgia,serif'; x.fillText('W', W / 2, H * .27); x.fillStyle = '#f0eef4'; x.font = '700 57px Overpass,Arial,sans-serif'; x.fillText('BLAKELEY VILLAGE', W / 2, H * .56); x.fillText('APARTMENTS', W / 2, H * .72); x.font = '700 32px Overpass,Arial,sans-serif'; x.fillText('4747 30TH AVENUE N.E.', W / 2, H * .89); }); w.posts.push([149.2, 97.35, .12]);
    const m = at(w, 147.4, -97.5, 0), h = groundAt(...m.xz(0, 0)); for (let k = 0; k < 8; k++) m.rod('paint', k % 2 ? '#c23a34' : '#eceae4', [k * .008, h + k * .3 - (k ? 0 : .2), 0], [k * .008 + .008, h + k * .3 + .3, 0], .04, 10); w.posts.push([147.4, 97.5, .1]); }
  // timber name sign along the drive
  { const s = at(w, 128.6, -97.0, Math.PI - .12), g = groundAt(...s.xz(0, 0)), n = s.f, T = '#9a8f7c'; for (const x of [-.95, .95]) { s.box('timber', T, x - .06, x + .06, g - .3, g + 1.38, -.06, .06); w.posts.push([...s.xz(x, 0), .12]); } s.box('timber', T, -1.05, 1.05, g + 1.3, g + 1.37, -.07, .07); s.box('paint', '#c9c5b4', -.89, .89, g + .78, g + 1.29, -.02, .02);
    for (const k of [1, -1]) text(s, 1.74, .48, 0, g + 1.035, k * .026, [n[0] * k, n[1] * k], (x, W, H) => { x.fillStyle = '#3a2f66'; x.font = '900 118px Georgia,serif'; x.fillText('W', W * .13, H * .5); x.fillStyle = '#4b4740'; x.textAlign = 'left'; x.font = '700 36px Overpass,Arial,sans-serif'; x.fillText('BLAKELEY VILLAGE', W * .27, H * .3); x.fillText('APARTMENTS', W * .27, H * .62); x.font = '700 20px Overpass,Arial,sans-serif'; x.fillText('4747 30th Ave. N.E.', W * .27, H * .87); }); }
  // black picket fence between the drive's verge and the lower walk
  { const s = at(w, 126, -98.05, 0), C = '#1c1d1f', L = 17.6, y = a => groundAt(...s.xz(a, 0)); for (let a = 0; a < L; a += 2.2) { const g0 = y(a), g1 = y(a + 2.2); for (const h of [.14, .86]) s.rod('paint', C, [a, g0 + h, 0], [a + 2.2, g1 + h, 0], .016, 5); s.rod('paint', C, [a, g0 - .2, 0], [a, g0 + 1.02, 0], .025, 6); for (let k = 1; k < 16; k++) { const u = k / 16, g = g0 + (g1 - g0) * u; s.rod('paint', C, [a + 2.2 * u, g + .06, 0], [a + 2.2 * u, g + .97, 0], .0075, 3); } w.wall(...s.xz(a, 0), ...s.xz(a + 2.2, 0)); } }
}
