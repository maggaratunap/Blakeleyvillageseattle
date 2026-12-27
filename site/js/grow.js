// Deciduous trees grown from rules: a trunk, spreading limbs, branches and real twigs, no photo cards for the wood.
import * as THREE from 'three';
import { V, rnd, range } from './kit.js';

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
const NEAR = [[9, 8, 6, 3, 2], [12, 8, 5, 3, 3]], FAR = [[6, 5, 3, 2, 2], [6, 4, 3, 3, 3]]; // steps and sides per level
export class Tubes {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.ix = []; }
  add(P, R, sides, shade) { // rings along a bent line, normals pointing out from it
    const at = this.p.length / 3, T = V(0, 0, 0), A = V(0, 0, 0), B = V(0, 0, 0); let v = 0;
    const ref = Math.abs(P[1].clone().sub(P[0]).normalize().y) > .9 ? V(1, 0, 0) : V(0, 1, 0), rep = Math.max(1, Math.round(R[0] * 6.283 / .5));
    for (let i = 0; i < P.length; i++) { T.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); A.crossVectors(ref, T).normalize(); B.crossVectors(T, A); if (i) v += P[i].distanceTo(P[i - 1]);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 6.2832, x = Math.cos(a), y = Math.sin(a), nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y; this.p.push(P[i].x + nx * R[i], P[i].y + ny * R[i], P[i].z + nz * R[i]); this.n.push(nx, ny, nz); this.u.push(k / sides * rep, v * 1.1); this.c.push(shade, shade, shade); this.r.push(R[i]); } }
    const w = sides + 1; for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < sides; k++) { const a = at + i * w + k; this.ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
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
export function grow(kind, fine = 4) { // fine: deepest level that is drawn
  const K = KINDS[kind], [SEG, SIDES] = fine > 3 ? NEAR : FAR, wood = new Tubes(), twig = new Tubes(), hair = new Ribbons(), woodLow = new Tubes(), twigLow = new Ribbons(), woodFar = new Tubes(), twigFar = new Ribbons(), few = l => l.filter((_, i) => i === l.length - 1 || i % 3 === 0), tips = [], shoots = [], boughs = [], UP = V(0, 1, 0);
  const branch = (P0, D0, L, R, lv) => {
    const n = SEG[lv], P = [P0.clone()], rr = [R], D = D0.clone(), dirs = [D0.clone()], low = lv === 0 ? .42 : .22;
    for (let i = 1; i <= n; i++) { const b = K.bend[lv]; D.x += range(-b, b); D.y += range(-b, b) * .7 + K.up[lv] * (lv === 1 ? i / n * 2 : 1); D.z += range(-b, b); D.normalize(); P.push(P[i - 1].clone().addScaledVector(D, L / n)); dirs.push(D.clone()); rr.push(Math.max(.0036, R * (1 - (1 - low) * i / n))); }
    if (lv === 0) { rr[0] *= 1.5; P.splice(1, 0, P[0].clone().lerp(P[1], .3)); rr.splice(1, 0, R * 1.08); dirs.splice(1, 0, dirs[0]); } // root flare
    (lv >= fine ? hair : lv < 3 ? wood : twig).add(P, rr, SIDES[lv], lv < 2 ? 1 : lv === 2 ? .95 : .85); if (fine > 3 && lv < 3) woodLow.add(P, rr, FAR[1][lv], lv < 2 ? 1 : .95); if (fine > 3 && lv === 3) twigLow.add(P, rr, true); if (lv < 3) woodFar.add(few(P), few(rr), 3, lv < 2 ? 1 : .95); else if (lv < fine) twigFar.add(few(P), few(rr), true); // simpler shapes for far trees
    if (lv === 2 || lv === 3) tips.push([P.at(-1).x, P.at(-1).y, P.at(-1).z]); if (lv === 2) for (const i of [1, SEG[2] - 2]) tips.push(P[i].toArray());
    if (lv >= fine) { shoots.push([P[0], P.at(-1).clone().sub(P[0]).normalize(), L]); return; } if (lv === fine - 1) boughs.push([P, dirs]);
    const m = P.length - 1, at = t => { const x = t * m, i = Math.min(m - 1, x | 0); return [P[i].clone().lerp(P[i + 1], x - i), dirs[i + 1], rr[i] + (rr[i + 1] - rr[i]) * (x - i)]; }, c = Math.round(K.n[lv] * (fine < 4 && lv === 2 ? 2 : 1)); let turn = rnd() * 6.28;
    const kid = (t, ang, l, rk) => { const [q, d, r] = at(t), s = V(d.z, .001, -d.x).normalize().applyAxisAngle(d, turn); if (lv > 0 && s.y < 0 && rnd() > K.under) s.y *= -.6; if (K.flat && lv) s.y *= K.flat; const e = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(s, Math.sin(ang)).normalize(); branch(q, e, l, Math.min(r * rk, (K.cone && kind !== 'pine' ? K.slim || .034 : .046) * l + .003), lv + 1); };
    for (let i = 0; i < c; i++) { const t = K.from[lv] + (.97 - K.from[lv]) * (i + range(.1, .9)) / c; turn += 2.4 + range(-.4, .4); const taper = K.cone && lv === 0 ? 1.12 - .85 * K.cone * t : lv === 0 ? 1.05 - .2 * t : 1.12 - .62 * t; kid(t, K.ang[lv] * range(.8, 1.15) * (lv === 0 && !K.cone ? 1.1 - .45 * t : 1), L * K.len[lv] * taper * range(.8, 1.15), lv ? .62 : .6); }
    if (lv === 0) for (let i = 0; i < K.lead; i++) { turn += 6.283 / K.lead; kid(.995, K.lead > 1 ? (K.rise || .43) * range(.72, 1.28) : .1, L * K.len[0] * (K.cone ? .3 : .92), .8); }
  };
  branch(V(0, 0, 0), V(range(-.03, .03), 1, range(-.03, .03)).normalize(), K.trunk, K.R, 0);
  const g = wood.geo(), f = twig.p.length ? twig.geo() : null, hr = hair.geo(), box = new THREE.Box3().setFromBufferAttribute(hr.attributes.position), h = box.max.y, rs = tips.map(t => Math.hypot(t[0], t[2])).sort((a, b) => a - b), r = rs[Math.floor(rs.length * .93)]; g.computeBoundingSphere(); f?.computeBoundingSphere(); hr.computeBoundingSphere();
  hr.userData.low = [[.5, 37, 74], [.25, 74, 147], [.13, 147, 250], [.075, 250, 500], [.04, 500, 1e9]].map(([f, from, to]) => ({ geo: hair.share(hr, f), from, to })); g.userData.low = [{ geo: woodFar.geo(), from: 147, to: 1e9 }]; if (fine > 3) { g.userData.low.unshift({ geo: woodLow.geo(), from: 30, to: 147 }); f.userData.low = [{ geo: twigLow.geo(), from: 30, to: 147, ribbon: 1, tint: .85 }, { geo: twigFar.geo(), from: 147, to: 1e9, ribbon: 1, tint: .85 }]; }
  for (const q of new Set([g, f, hr, ...[g, f].flatMap(q => q?.userData.low?.map(l => l.geo) || [])])) if (q) inside(q, h, r);
  return { wood: g, twigs: f, hair: hr, tips, shoots, boughs, h, r };
}
