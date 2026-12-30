// Deciduous trees grown from rules: a trunk, spreading limbs, branches and real twigs, no photo cards for the wood.
import * as THREE from 'three';
import { V, rnd, range } from './kit.js';
import { LITE } from './lite.js';

// How a kind of tree branches, level by level. Lengths are fractions of the parent.
const KINDS = {
  // silver maple: a short trunk that parts into several tall stems, arching out at the top
  maple: { trunk: 2.6, R: .32, lead: 4, n: [2, 8, 7, 6], from: [.7, .22, .14, .1], ang: [.62, .78, .75, .7], len: [4.3, .40, .5, .46], up: [.02, .03, .045, .02, -.01], bend: [.05, .08, .14, .2, .24], under: .55, rise: .30 },
  // red oak: a trunk that stays whole to mid crown, long level limbs
  oak: { trunk: 8.2, R: .25, lead: 3, n: [11, 6, 6, 5], from: [.3, .2, .14, .1], ang: [1.12, .75, .75, .7], len: [.80, .55, .5, .5], up: [.01, .045, .04, .03, .01], bend: [.04, .10, .15, .2, .24], under: .55 },
  // sweetgum: one leader to the top, limbs shorter upwards
  sweetgum: { trunk: 16.5, R: .20, lead: 1, n: [22, 6, 5, 4], from: [.19, .2, .15, .1], ang: [.98, .75, .7, .7], len: [.44, .44, .5, .5], up: [.015, .085, .07, .03, .01], bend: [.02, .08, .13, .18, .22], under: .55, cone: 1 },
  // zelkova: parts low down into many stems that spread like a vase, with hanging ends
  zelkova: { trunk: 1.9, R: .27, lead: 5, n: [2, 8, 7, 6], from: [.7, .2, .14, .1], ang: [.75, .72, .72, .7], len: [4.3, .42, .5, .5], up: [.02, .012, -.01, -.06, -.12], bend: [.05, .07, .13, .18, .2], under: .5, rise: .5 },
  // small garden tree with leaves in level layers
  garden: { trunk: 1.6, R: .10, lead: 3, n: [4, 7, 6, 5], from: [.5, .2, .14, .1], ang: [.95, .72, .7, .7], len: [1.75, .6, .52, .5], up: [.02, .012, .0, .0, -.01], bend: [.08, .11, .14, .18, .22], under: .15, flat: .55 },
  // pine: a leaning, bent stem with a few level limbs, needles only at the ends
  pine: { trunk: 11.5, R: .24, lead: 2, n: [15, 6, 4], from: [.34, .3, .3], ang: [1.2, .7, .6], len: [.40, .46, .5], up: [.03, .035, .07, .09], bend: [.10, .13, .16, .2], under: .2, cone: .55 },
  // Lombardy poplar: a column of steep branches
  poplar: { trunk: 10, R: .17, lead: 1, n: [44, 6, 6, 3], from: [.06, .15, .1, .1], ang: [.42, .4, .45, .5], len: [.26, .5, .5, .5], up: [.01, .1, .08, .05, .03], bend: [.015, .06, .08, .12, .16], under: .6, cone: .5, slim: .017 },
};
const NEAR = LITE ? [[8, 8, 5, 3, 2], [12, 7, 4, 3, 3]] : [[10, 11, 9, 5, 2], [18, 9, 6, 3, 3]], OLD = [9, 8, 6, 3, 2], FAR = [[6, 5, 3, 2, 2], [6, 4, 3, 3, 3]]; // steps and sides per level
export class Tubes {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.ix = []; }
  // shape(ring, angle): how far the skin stands out there; the normals then follow the shape
  add(P, R, sides, shade, shape) { // rings along a bent line, normals pointing out from it
    const at = this.p.length / 3, T = V(0, 0, 0), A = V(0, 0, 0), B = V(0, 0, 0); let v = 0;
    const ref = Math.abs(P[1].clone().sub(P[0]).normalize().y) > .9 ? V(1, 0, 0) : V(0, 1, 0), rep = Math.max(1, Math.round(R[0] * 6.283 / .5));
    for (let i = 0; i < P.length; i++) { T.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); A.crossVectors(ref, T).normalize(); B.crossVectors(T, A); if (i) v += P[i].distanceTo(P[i - 1]);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 6.2832, x = Math.cos(a), y = Math.sin(a), nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y; this.p.push(P[i].x + nx * R[i], P[i].y + ny * R[i], P[i].z + nz * R[i]); this.n.push(nx, ny, nz); this.u.push(k / sides * rep, v * 1.1); { const s = Array.isArray(shade) ? shade[i] : shade; this.c.push(s, s, s); } this.r.push(R[i]); } }
    const w = sides + 1; if (shape) { const g = (i, k) => (at + i * w + k) * 3, X = this.p, N = this.n; for (let i = 0; i < P.length; i++) for (let k = 0; k <= sides; k++) { const f = shape(i, k % sides / sides * 6.2832), q = g(i, k); for (let j = 0; j < 3; j++) X[q + j] = P[i].getComponent(j) + (X[q + j] - P[i].getComponent(j)) * f; }
      for (let i = 0; i < P.length; i++) for (let k = 0; k <= sides; k++) { const a = g(i, (k + 1) % sides), b = g(i, (k - 1 + sides) % sides), c = g(Math.min(P.length - 1, i + 1), k), d = g(Math.max(0, i - 1), k), q = g(i, k); A.set(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2]); B.set(X[c] - X[d], X[c + 1] - X[d + 1], X[c + 2] - X[d + 2]); T.crossVectors(A, B).normalize(); if (T.x * N[q] + T.y * N[q + 1] + T.z * N[q + 2] < 0) T.negate(); N[q] = T.x; N[q + 1] = T.y; N[q + 2] = T.z; } }
     for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < sides; k++) { const a = at + i * w + k; this.ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3], ['thick', this.r, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.ix); return g; }
}
// The finest twigs are flat ribbons that the shader turns to face the viewer: 2 triangles a step.
export class Ribbons {
  constructor() { this.p = []; this.n = []; this.s = []; this.r = []; this.ix = []; this.k = []; this.rows = []; }
  add(P, R, all) { const rank = all === true ? -1 : (this.rows.length * .618034) % 1, from = this.ix.length; const at = this.p.length / 3; for (let i = 0; i < P.length; i++) { const T = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); for (const s of [-1, 1]) { this.p.push(P[i].x, P[i].y, P[i].z); this.n.push(T.x, T.y, T.z); this.s.push(s); this.r.push(R[i]); this.k.push(rank); } } for (let i = 0; i + 1 < P.length; i++) { const a = at + i * 2; this.ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.rows.push([rank, from, this.ix.length]); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['side', this.s, 1], ['thick', this.r, 1], ['rank', this.k, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setAttribute('dim', new THREE.Float32BufferAttribute(new Float32Array(this.r.length).fill(1), 1)); this.rows.sort((a, b) => a[0] - b[0]); g.setIndex(this.rows.flatMap(([, a, b]) => this.ix.slice(a, b))); return g; }
  // The same twigs with only the first share of them drawn; the shader lets the others fade out with distance.
  share(g, f) { const s = new THREE.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(g.index); let n = 0; for (const [r, a, b] of this.rows) if (r <= f) n += b - a; s.setDrawRange(0, n); return s; }
}
// Wood deep inside a crown sees less sky than wood at its edge. Worked out once per kind of tree, for limbs and twigs alike.
function inside(g, h, r) { const p = g.attributes.position, c = g.attributes.color, d = g.attributes.dim; for (let i = 0; i < p.count; i++) { const y = p.getY(i), q = Math.hypot(p.getX(i) / r, (y - h * .56) / (h * .48), p.getZ(i) / r), low = Math.min(1, Math.max(0, (y / h - .1) / .25)), k = 1 - .36 * low * (1 - Math.min(1, q) ** 2); if (d) d.setX(i, k); else c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
// The foot of a trunk: ridges that run out into the roots, and the roots themselves, which dive under the ground.
export const FOOT = [-.55, .02, .1, .24, .5], WIDE = [1.15, 1.12, 1.1, 1.06, 1.02], DARK = [.7, .72, .86, .96, 1];
export function footOf(k = 1) { const phase = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], feet = Array.from({ length: 5 }, (_, i) => (i + range(-.3, .3)) * 1.2566 + phase[0]);
  return { feet, flare: (y, a) => { let l = 0; for (const f of feet) l += Math.max(0, Math.cos(a - f)) ** 7; const g = Math.exp(-Math.max(0, y + .02) / .26) * k; return 1 + g * (.22 + .95 * l) + .05 * Math.sin(a * 3 + phase[1] + y * .7) + .035 * Math.sin(a * 5 + phase[2] - y * 1.1); } }; }
export function roots(wood, P0, R, feet) { for (const f of feet) { const l = R * range(1.9, 3.2), o = V(Math.cos(f), 0, Math.sin(f)), q = V(-o.z, 0, o.x).multiplyScalar(range(-.35, .35)), W = [.75, 1.25, 1.8, 2.5, 3.3].map((s, i) => P0.clone().addScaledVector(o, R * .7 + (s - .75) / 2.55 * l).addScaledVector(q, R * i * .5).add(V(0, [.13, .06, .015, -.05, -.2][i] * Math.min(1.3, R / .22), 0))); wood.add(W, [.52, .42, .32, .22, .1].map(v => v * R), 7, [.8, .78, .76, .74, .7], (i, a) => 1 + .12 * Math.sin(a * 2 + i)); } }
export function grow(kind, fine = 4) { // fine: deepest level that is drawn
  const K = KINDS[kind], close = fine > 3 || kind === 'pine', [SEG, SIDES] = close ? NEAR : FAR, wood = new Tubes(), twig = new Tubes(), hair = new Ribbons(), woodLow = new Tubes(), twigLow = new Ribbons(), woodFar = new Tubes(), twigFar = new Ribbons(), few = l => l.filter((_, i) => i === l.length - 1 || i % (LITE ? 5 : 3) === 0), tips = [], shoots = [], boughs = [], UP = V(0, 1, 0);
  // Dp: the way the parent runs there. A child leaves along it, thick at the collar, and only then turns its own way, so that no joint shows.
  const foot = footOf(), { feet, flare } = foot;
  const branch = (P0, D0, L, R, lv, Dp, Rp = R, lead) => {
    const n = SEG[lv], P = [P0.clone()], rr = [R], D = (Dp && lv < 4 ? Dp.clone().lerp(D0, lv < 3 ? .3 : .6).normalize() : D0.clone()), dirs = [D.clone()], low = lv === 0 ? (K.lead > 1 && !K.cone ? .86 : .42) : .22, k = (close ? OLD[lv] : n) / n, bend = K.bend[lv] * Math.sqrt(k), tone = lv < 2 ? 1 : lv === 2 ? .95 : .85, shade = [tone];
    // short steps through the collar, then even ones; every joint of a branch turns it a little to the other side
    const cuts = [0]; if (Dp && lv && lv < 3) { for (const c of close ? (lead ? [2.2, 4, 6] : LITE ? [1.3, 4] : [1.3, 2.8, 5]) : [2.5]) if (c * R < L * .25) cuts.push(c * R); } const c0 = cuts.at(-1), m0 = cuts.length - 1; for (let i = 1; i <= n; i++) cuts.push(c0 + (L - c0) * i / n); const zig = V(range(-1, 1), range(-.4, .4), range(-1, 1)).normalize().multiplyScalar(lv ? .09 : 0);
    for (let i = 1; i < cuts.length; i++) { const t = cuts[i] / L; if (i <= m0) D.lerp(D0, .5).normalize(); else { if (i === m0 + 1 && Dp) D.lerp(D0, .75); D.x += range(-bend, bend) + zig.x * (i % 2 ? 1 : -1); D.y += range(-bend, bend) * .7 + zig.y * (i % 2 ? 1 : -1) + K.up[lv] * k * (lv === 1 ? t * 2 : 1); D.z += range(-bend, bend) + zig.z * (i % 2 ? 1 : -1); D.normalize(); } P.push(P[i - 1].clone().addScaledVector(D, cuts[i] - cuts[i - 1])); dirs.push(D.clone()); rr.push(Math.max(.0036, R * (1 - (1 - low) * t))); shade.push(tone); }
    if (lead) [.62, .82, .95].forEach((v, i) => { rr[i] *= v; shade[i] = [.8, .85, .93][i]; }); // a stem of the crown comes out of the trunk little by little
    else if (Dp && lv && lv < 4) { const c = Math.min(Rp * .92, R * 1.55); rr[0] = c; shade[0] = tone * .62; for (let i = 1; i <= m0; i++) { rr[i] *= 1 + (c / R - 1) * Math.exp(-i * 1.1); shade[i] = tone * (i === 1 ? .8 : .93); } }
    if (lv === 0) { P.splice(0, 1, P0.clone().addScaledVector(UP, -.55), P0.clone().addScaledVector(UP, .02), P0.clone().addScaledVector(UP, .1), P0.clone().addScaledVector(UP, .24), P0.clone().addScaledVector(UP, .5)); rr.splice(0, 1, R * 1.15, R * 1.12, R * 1.1, R * 1.06, R * 1.02); dirs.splice(0, 1, ...Array(5).fill(dirs[0])); shade.splice(0, 1, .7, .72, .86, .96, 1); while (P[5].y < .8) { for (const l of [P, rr, dirs, shade]) l.splice(5, 1); } // the foot goes on below the ground, where it slopes away
      if (K.lead > 1 && !K.cone) { rr.push(rr.at(-1) * .72, .012); P.push(P.at(-1).clone().addScaledVector(D, R * .45), P.at(-1).clone().addScaledVector(D, R * .75)); dirs.push(D.clone(), D.clone()); shade.push(.7, .6); } }
    const wave = [rnd() * 6.28, rnd() * 6.28], skin = lv === 0 ? (i, a) => flare(P[i].y, a) : lv < 3 ? (i, a) => 1 + .07 * Math.sin(a * 2 + wave[0] + i * .9) + .05 * Math.sin(a * 3 + wave[1] - i * 1.7) : null, thin = l => few(l);
    (lv >= fine ? hair : lv < 3 ? wood : twig).add(P, rr, SIDES[lv], lv >= fine ? shade[0] : shade, lv >= fine ? false : skin); if (close && lv < 3) { const f = lv && P.length > 6 ? l => l.filter((_, i) => i < 2 || i === l.length - 1 || i % 2 === 0) : l => l; woodLow.add(f(P), f(rr), FAR[1][lv], f(shade), lv ? null : skin); }; if (close && lv === 3) twigLow.add(P, rr, true); if (lv < 3) woodFar.add(thin(P), thin(rr), 3, tone); else if (lv < fine) twigFar.add(few(P), few(rr), true); // simpler shapes for far trees
    if (lv === 0 && close) roots(wood, P0, R, feet);
    if (lv === 2 || lv === 3) tips.push([P.at(-1).x, P.at(-1).y, P.at(-1).z]); if (lv === 2) for (const i of [1, SEG[2] - 2]) tips.push(P[i].toArray());
    if (lv >= fine) { shoots.push([P[0], P.at(-1).clone().sub(P[0]).normalize(), L]); return; } if (lv === fine - 1) boughs.push([P, dirs]);
    const m = P.length - 1 - (lv === 0 && K.lead > 1 && !K.cone ? 2 : 0), far = [lv ? 0 : -.55]; for (let i = 1; i <= m; i++) far.push(far[i - 1] + P[i].distanceTo(P[i - 1])); const at = t => { const x = t * far[m]; let i = 0; while (i < m - 1 && far[i + 1] < x) i++; const f = Math.max(0, Math.min(1, (x - far[i]) / (far[i + 1] - far[i]))); return [P[i].clone().lerp(P[i + 1], f), dirs[i + 1], rr[i] + (rr[i + 1] - rr[i]) * f]; }, c = Math.round(K.n[lv] * (fine < 4 && lv === 2 ? 2 : 1)); let turn = rnd() * 6.28;
    const kid = (t, ang, l, rk, lead) => { const [q, d, r] = at(t), s = V(d.z, .001, -d.x).normalize().applyAxisAngle(d, turn); if (lv > 0 && s.y < 0 && rnd() > K.under) s.y *= -.6; if (K.flat && lv) s.y *= K.flat; const e = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(s, Math.sin(ang)).normalize(); const R1 = Math.min(r * rk, (K.cone && kind !== 'pine' ? K.slim || .034 : .046) * l + .003); if (lead) q.addScaledVector(V(s.x, 0, s.z).normalize(), r * .40); else if (lv < 3) q.addScaledVector(d, -Math.min(r * .8, R1 * 1.5)); branch(q, e, l, R1, lv + 1, d, r, lead); };
    for (let i = 0; i < c; i++) { const t = K.from[lv] + (.97 - K.from[lv]) * (i + range(.1, .9)) / c; turn += 2.4 + range(-.4, .4); const taper = K.cone && lv === 0 ? 1.12 - .85 * K.cone * t : lv === 0 ? 1.05 - .2 * t : 1.12 - .62 * t; kid(t, K.ang[lv] * range(.8, 1.15) * (lv === 0 && !K.cone ? 1.1 - .45 * t : 1), L * K.len[lv] * taper * range(.8, 1.15), lv ? .62 : .6); }
    if (lv === 0) for (let i = 0; i < K.lead; i++) { turn += 6.283 / K.lead; kid(K.lead > 1 && !K.cone ? range(.56, .74) : .995, K.lead > 1 ? (K.rise || .43) * range(.72, 1.28) : .1, L * K.len[0] * (K.cone ? .3 : .92), K.lead > 1 && !K.cone ? 1.06 / Math.sqrt(K.lead) + .06 : .8, K.lead > 1 && !K.cone); }
  };
  branch(V(0, 0, 0), V(range(-.03, .03), 1, range(-.03, .03)).normalize(), K.trunk, K.R, 0);
  const g = wood.geo(), f = twig.p.length ? twig.geo() : null, hr = hair.geo(), box = new THREE.Box3().setFromBufferAttribute(hr.attributes.position), h = box.max.y, rs = tips.map(t => Math.hypot(t[0], t[2])).sort((a, b) => a - b), r = rs[Math.floor(rs.length * .93)]; g.computeBoundingSphere(); f?.computeBoundingSphere(); hr.computeBoundingSphere();
  hr.userData.low = [[.5, 37, 74], [.25, 74, 147], [.13, 147, 250], [.075, 250, 500], [.04, 500, 1e9]].map(([f, from, to]) => ({ geo: hair.share(hr, f), from, to })); g.userData.low = [{ geo: woodFar.geo(), from: 147, to: 1e9 }]; if (close) g.userData.low.unshift({ geo: woodLow.geo(), from: 30, to: 147 }); if (fine > 3) { f.userData.low = [{ geo: twigLow.geo(), from: 30, to: 147, ribbon: 1, tint: .85 }, { geo: twigFar.geo(), from: 147, to: 1e9, ribbon: 1, tint: .85 }]; }
  for (const q of new Set([g, f, hr, ...[g, f].flatMap(q => q?.userData.low?.map(l => l.geo) || [])])) if (q) inside(q, h, r);
  return { R: K.R, wood: g, twigs: f, hair: hr, tips, shoots, boughs, h, r };
}
