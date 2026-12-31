// Leaves and needles of the trees: sprays of real leaf shapes (tools/leaves.py) set on the twigs that grow.js made, shaded as one crown with lit clumps and a dark inside.
import * as THREE from 'three';
import { V, rnd, range } from './kit.js';
import { LITE } from './lite.js';
import { Tubes, Ribbons, FOOT, WIDE, DARK, footOf, roots } from './grow.js';

const { min, max, abs, exp, sqrt, floor, cos, sin } = Math, UP = V(0, 1, 0);
// Where each kind sits in the pictures: three close sprays and one of a larger piece of branch, all standing on their stalk.
const LEAF = (row, l = [0, 1, 2]) => ({ cols: 4, rows: 4, near: l.map(c => [c, row]), far: [[3, row]] }), NEEDLE = col => ({ cols: 4, rows: 2, near: [[col, 0], [col, 1]], far: [[col, 0], [col, 1]] });
export const SPRAY = { maple: LEAF(0), sweetgum: LEAF(1), oak: LEAF(2), zelkova: LEAF(3, [0, 1]), garden: { ...LEAF(3, [2]) }, spruce: NEEDLE(0), fir: NEEDLE(1), cedar: NEEDLE(2), pine: NEEDLE(3) };

// How thick the crown is around a point: counts of sprays on a coarse grid, smoothed. Its slope gives every clump its own round light side.
class Cloud {
  constructor(at, cell) { const b = new THREE.Box3(); for (const s of at) b.expandByPoint(s.p); b.expandByScalar(cell * 2.5); this.o = b.min; this.c = cell; const n = this.n = ['x', 'y', 'z'].map(k => Math.ceil((b.max[k] - b.min[k]) / cell) + 1); let g = new Float32Array(n[0] * n[1] * n[2]); for (const s of at) { const q = this.id(s.p); g[q] += s.w || 1; }
    const st = [1, n[0], n[0] * n[1]]; for (let k = 0; k < 2; k++) for (const s of st) { const h = new Float32Array(g.length); for (let i = s; i < g.length - s; i++) h[i] = g[i] * .5 + (g[i - s] + g[i + s]) * .25; g = h; } this.g = g; let m = 0, c = 0; for (const v of g) if (v > .05) { m += v; c++; } this.mean = m / c; this.st = st; }
  id(p) { const n = this.n, f = (v, o, m) => max(1, min(m - 2, Math.round((v - o) / this.c))); return f(p.x, this.o.x, n[0]) + n[0] * (f(p.y, this.o.y, n[1]) + n[1] * f(p.z, this.o.z, n[2])); }
  slope(p, out) { const i = this.id(p), g = this.g, s = this.st; return out.set(g[i - s[0]] - g[i + s[0]], g[i - s[1]] - g[i + s[1]], g[i - s[2]] - g[i + s[2]]).divideScalar(this.mean); }
  through(p, d, steps) { const q = p.clone(); let s = 0; for (let i = 0; i < steps; i++) { q.addScaledVector(d, this.c * 1.1); if (q.x < this.o.x || q.y < this.o.y || q.z < this.o.z || q.x > this.o.x + this.n[0] * this.c || q.y > this.o.y + this.n[1] * this.c || q.z > this.o.z + this.n[2] * this.c) break; s += this.g[this.id(q)]; } return s / this.mean; } }

// at: { p: foot of the stalk, d: its direction, z: size, up: which way the spray faces }. Returns four corners and two triangles per spray.
function sheets(at, kind, which, cloud, mid, deep) { const S = SPRAY[kind], P = [], N = [], U = [], C = [], I = [], x = V(0, 0, 0), n = V(0, 0, 0), s = V(0, 0, 0), q = V(0, 0, 0), pad = .004;
  for (const [i, a] of at.entries()) { x.crossVectors(a.d, a.up).normalize(); q.copy(a.p).addScaledVector(a.d, a.z * .5); cloud.slope(q, s); const out = q.clone().sub(mid); out.y *= .7; out.normalize(); n.copy(s).multiplyScalar(.9).addScaledVector(out, .75).addScaledVector(UP, .4).normalize();
    const thick = cloud.through(q, n, 5) + .5 * cloud.through(q, UP, 4), k = .52 + .48 * exp(-thick * deep), fresh = max(0, k - .7) * .45, tone = k * range(.9, 1.1), [cx, cy] = S[which][i % S[which].length], u0 = cx / S.cols + pad, u1 = (cx + 1) / S.cols - pad, v0 = 1 - (cy + 1) / S.rows + pad, v1 = 1 - cy / S.rows - pad, flip = rnd() < .5, b = P.length / 3;
    for (const [e, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { q.copy(a.p).addScaledVector(x, e * a.z / 2).addScaledVector(a.d, f * a.z); P.push(q.x, q.y, q.z); q.copy(n).addScaledVector(x, e * .22).addScaledVector(a.d, (f - .5) * .3).normalize(); N.push(q.x, q.y, q.z); U.push((e > 0) !== flip ? u1 : u0, f ? v1 : v0); const t = tone * (.86 + .14 * f); C.push(t * (1 + fresh), t * (1 + fresh * .4), t * (1 - fresh)); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, l, z] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, z)); g.setIndex(I); return g; }

// near: sprays on every fine twig; mid: larger pieces on the branches; far ones are fewer and larger still.
function dress(near, mid, kind, h, o) { if (o.plain) mid = near; const cloud = new Cloud(near, o.cell || .55), c = V(0, h * .5, 0), deep = o.deep || .11, big = (l, keep, z) => l.filter((_, i) => i % keep === 0).map(a => ({ ...a, z: a.z * z })); const M = sheets(o.plain ? near : mid, kind, 'far', cloud, c, deep), [k1, z1, k2, z2] = o.thin || [2, 1.36, 5, 2.0], far = sheets(big(mid, k1, z1), kind, 'far', cloud, c, deep), dot = sheets(big(mid, k2, z2), kind, 'far', cloud, c, deep), full = LITE || o.plain ? M : sheets(near, kind, 'near', cloud, c, deep);
  full.userData.low = [...LITE || o.plain ? [] : [{ geo: M, from: 37, to: 74 }], { geo: far, from: 74, to: 147 }, { geo: dot, from: 147, to: 1e9 }]; return full; }

// Leaves for a tree from grow(): t.shoots are its finest twigs, t.boughs the ones before them.
export function leaves(t, kind, o) { const aim = (d, droop) => { const e = d.clone().add(V(range(-.55, .55), range(-.35, .45) - droop, range(-.55, .55))).normalize(); return e; }, face = () => V(range(-1.2, 1.2), .8, range(-1.2, 1.2)).normalize(), near = [], mid = [];
  for (const [p, d, L] of t.shoots) for (const f of o.on || [.1, .55]) { const e = aim(d, o.droop || .1); near.push({ p: p.clone().addScaledVector(d, L * f), d: e, z: o.size * range(.8, 1.2), up: face() }); }
  // On a headset fewer and larger pieces; elsewhere more and smaller ones, so that no spray passes for a giant leaf from afar.
  const more = !LITE && kind !== 'pine', small = more ? .74 : 1; for (const [P, D] of t.boughs) for (const f of o.big || (more ? [.2, .45, .7, .95] : [.3, .75])) { const i = min(P.length - 1, Math.round(f * (P.length - 1))), e = aim(D[i], o.droop || .1); mid.push({ p: P[i].clone(), d: e, z: o.far * small * range(.8, 1.2), up: face() }); }
  return dress(near, mid, kind, t.h, more ? { thin: [2, 1.28, 4, 1.65], ...o } : o); }

// Conifers: a straight stem with rings of boughs, each bent the way its kind bends, and sprays along both sides of every bough.
const FIRS = { // height, crown radius, first bough, spacing, boughs a ring, bend (rise, sag, lift), side sprays: angle, hang; spray size
  spruce: { h: 20, r: 4.4, y0: 1.2, gap: .46, m: 5, bend: [.02, -.62, .42], side: .95, hang: .75, z: .98, top: .86, col: '#7d8f86' },
  fir: { h: 20, r: 3.9, y0: 2.4, gap: .50, m: 5, bend: [.22, -.46, .30], side: .9, hang: .35, z: 1.02, top: .8 },
  cedar: { h: 20, r: 3.7, y0: 1.7, gap: .40, m: 5, bend: [.30, -1.15, .62], side: .62, hang: 1.9, z: 1.0, top: .74 } };
export function conifer(kind) { const F = FIRS[kind], wood = new Tubes(), woodFar = new Tubes(), limbs = new Ribbons(), near = [], mid = [], stem = [], R = []; let x = 0, z = 0; const n = 14, at = y => { const t = min(n - .001, y / F.h * n), i = floor(t); return stem[i].clone().lerp(stem[i + 1], t - i); };
  for (let i = 0; i <= n; i++) { stem.push(V(x, F.h * i / n, z)); x += range(-.05, .05); z += range(-.05, .05); R.push(.30 * Math.pow(1 - i / n, .9) + .012); } { const { feet, flare } = footOf(.8), r = R[0], P = [...FOOT.map(y => stem[0].clone().setY(y)), ...stem.slice(1)]; wood.add(P, [...WIDE.map(v => v * r), ...R.slice(1)], 14, [...DARK, ...R.slice(1).fill(1)], (i, a) => flare(P[i].y, a)); roots(wood, stem[0], r, feet); } woodFar.add([stem[0], stem[n]], [R[0], .02], 4, 1);
  let turn = 0; for (let y = F.y0, k = 0; y < F.h - .25; y += F.gap * range(.8, 1.2) * (1 - .45 * y / F.h), k++) { const t = y / F.h, prof = Math.pow(1 - t, F.top) * (1 - .35 * exp(-(y - F.y0) * .7)), m = t > .93 ? 3 : F.m; turn += 1.3;
    for (let i = 0; i < m; i++) { const L = max(.35, F.r * 1.12 * prof * range(.62, 1.12)), a = turn + i / m * 6.283 + range(-.35, .35), d = V(cos(a), 0, sin(a)), o = at(y + range(-.18, .18)), [b1, b2, b3] = F.bend, young = t * t * .55, pos = s => o.clone().addScaledVector(d, L * s * (1 - .08 * s)).add(V(0, L * ((b1 + young) * s + b2 * (1 - .5 * t) * s * s + b3 * s * s * s), 0)), P = [0, .25, .5, .75, 1].map(pos); limbs.add(P, [.035, .028, .02, .013, .006].map(v => v * (.4 + L * .22)), true);
      const c = max(2, Math.round(L / .34)), W = V(-d.z, 0, d.x);
      for (let j = 0; j < c; j++) { const s = (j + .35 + range(0, .4)) / c, q = pos(s), T = pos(min(1, s + .08)).sub(pos(max(0, s - .08))).normalize(), sg = j % 2 ? 1 : -1, last = j === c - 1, e = last ? T.clone() : T.clone().multiplyScalar(cos(F.side)).addScaledVector(W, sg * sin(F.side)).add(V(0, -F.hang * range(.4, 1.1) * (1 - .5 * t), 0)).normalize(), size = F.z * (1.12 - .42 * s) * (.62 + .38 * min(1, L / 2)) * range(.85, 1.15), up = UP.clone().addScaledVector(W, sg * range(-.1, .6)).addScaledVector(d, range(-.2, .3)).normalize(); near.push({ p: q, d: e, z: size, up }); if (s < .9 && rnd() < .5) near.push({ p: q.clone(), d: T.clone().multiplyScalar(cos(F.side)).addScaledVector(W, -sg * sin(F.side)).add(V(0, -F.hang * range(.5, 1.2), 0)).normalize(), z: size * .85, up }); }
      for (const [s, sg] of L > 1.4 ? [[.22, 1], [.42, -1], [.62, 1]] : [[.3, 0]]) { const q = pos(s), T = pos(min(1, s + .2)).sub(q).normalize().addScaledVector(W, sg * .55).add(V(0, -F.hang * .45, 0)).normalize(); mid.push({ p: q, d: T, z: max(.9, L * .62), up: UP.clone().addScaledVector(W, sg * .4).normalize() }); } } }
  for (let i = 0; i < 5; i++) { const s = { p: V(stem[n].x, F.h - 1.05 + i * .14, stem[n].z), d: V(range(-.25, .25), 1, range(-.25, .25)).normalize(), z: .8 - i * .06, up: V(cos(i * 2.2), .1, sin(i * 2.2)) }; near.push(s); if (i < 2) mid.push({ ...s, z: 1.1 }); }
  const g = wood.geo(), hair = limbs.geo(); g.userData.low = [{ geo: woodFar.geo(), from: 74, to: 1e9 }]; hair.userData.end = 74; g.computeBoundingSphere(); hair.computeBoundingSphere(); return { R: .3, wood: g, twigs: null, hair, leaves: dress(near, mid, kind, F.h, { cell: .6, deep: .2 }), h: F.h, r: F.r, mat: 'needle' }; }

// A shrub of about 1 m radius: shoots that lean outwards from its foot, thick at the skin.
export function bush(kind, n, size) { const near = []; for (let i = 0; i < n; i++) { const y = (i + .5) / n, a = i * 2.39996 + range(-.25, .25), r = sqrt(max(0, 1 - ((y - .34) / .68) ** 2)) * range(.45, .84) * (1 + .15 * sin(a * 3 + y * 5)), p = V(cos(a) * r, y * .74, sin(a) * r), d = V(p.x, (p.y - .1) * 1.1 + .35, p.z).normalize().add(V(range(-.4, .4), range(-.3, .4), range(-.4, .4))).normalize(); near.push({ p, d, z: size * range(.75, 1.25), up: V(range(-1, 1), range(.2, 1), range(-1, 1)).addScaledVector(d, -.2).normalize() }); }
  const cloud = new Cloud(near, .24), mid = V(0, .2, 0), big = (k, z) => near.filter((_, i) => i % k === 0).map(a => ({ ...a, z: a.z * z })), g = sheets(LITE ? big(2, 1.3) : near, kind, 'near', cloud, mid, .13); g.userData.low = [{ geo: sheets(big(3, 1.55), kind, 'near', cloud, mid, .13), from: 37, to: 147 }, { geo: sheets(big(7, 2.2), kind, 'near', cloud, mid, .13), from: 147, to: 1e9 }]; return g; }
