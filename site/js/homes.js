// Looks after the rooms. Every part of a building ("block") has a closed-up view for afar and real rooms that are built, furnished and lit as you come near.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { scan, CUTS, cutA, cutB } from './kit.js';
import { roomMaterials, furnitureMaterial, furnish, furnishing } from './rooms.js';
import { RoomLight } from './light.js';
import { LITE, TOUCH, weld, batches } from './lite.js';
import { FURN as MODELS } from './furn_index.js';
import { PICK } from './grab.js';
import { ballMaterial } from './balls.js';
import { HATCH } from './hall.js';
export const MIRROR = 3; // layer that the bathroom mirrors draw; 1 and 2 are the eyes of a headset
const BUILD = 46, NOW = 14, OPEN = 32, REAL = 8, DROP = 90, FURN = 24; // metres from the building; from REAL on, the rooms themselves are drawn, before that their pictures (peep.js)
export class Homes {
  constructor(world, model, mats) { this.model = model; this.mats = mats; this.base = roomMaterials(scan); this.base.furn = furnitureMaterial(); this.base.ball = ballMaterial(); this.taken = new Set(); this.hatch = HATCH; // what was carried off, and the kitchen shutter (grab.js)
    this.blocks = world.blocks; this.night = 0; this.tick = 0; this.reach = 1; this.real = REAL; this.addWalls = () => { };
    for (const b of this.blocks) { b.boxes = b.foot.map(([a0, a1, v0, v1]) => { const [x, z] = b.p.xz((a0 + a1) / 2, (v0 + v1) / 2); return { x, z, e: [b.p.e[0], -b.p.e[1]], a: (a1 - a0) / 2, v: (v1 - v0) / 2, top: b.top }; }); b.light = new RoomLight(b.key); b.open = false; b.ready = false; }
    this.boxes = this.blocks.flatMap(b => b.boxes); this.dry = [...this.blocks.flatMap(b => { const S = b.homes[0].S, top = Math.max(b.top, S?.under ? S.up + S.hi2 + .06 : -1e3); return b.boxes.map(q => ({ ...q, top })); }), ...world.roofed]; // where no branch may reach in
    for (const d of world.doors) { let near = 1e9; for (const b of this.blocks) { const k = this.dist(b, d.x, d.z); if (k < near) { near = k; d.block = b; } } for (const o of d.parts) d.block.shut.take(o); d.parts = null; }
    for (const b of this.blocks) { b.shut.mats = mats; model.add(b.shut.build()); } }
  dist(b, x, z) { let r = 1e9; for (const q of b.boxes) { const X = x - q.x, Z = z - q.z, a = Math.abs(X * q.e[0] + Z * q.e[1]) - q.a, v = Math.abs(-X * q.e[1] + Z * q.e[0]) - q.v; r = Math.min(r, Math.hypot(Math.max(0, a), Math.max(0, v))); } return r; }
  // A new hour or weather: s from air.js.
  setNow(id, s, season, hour) { RoomLight.now = { id, s, season, hour }; this.night = s.night > .5 ? 1 : 0; for (const b of this.blocks) if (b.lit) this.glow(b); }
  glow(b) { b.lit.lamp.emissiveIntensity = this.night ? 1.5 : 0; b.lit.lampOn.emissiveIntensity = this.night ? 1.5 : 1.1; if (!LITE && !TOUCH) b.light.load(); }
  // Builds the next room set of a block; true once all are there.
  build(b) { if (!b.lit) { b.lit = b.light.mats(this.base); b.lit.pane = this.mats.pane; b.group = new THREE.Group(); b.group.visible = false; this.model.add(b.group); b.rooms = []; this.glow(b); }
    const h = b.homes[b.rooms.length]; if (!h) return true; const out = { walls: [], floors: [] }, r = h.build(out), soles = this.soles(r.world); r.world.mats = b.lit; const G = r.world.build(); if (!h.solid) { h.solid = true; this.addWalls(out.walls); }
    const m = { G, c: h.c, items: r.items, lamps: r.lamps, tops: r.tops, soles, glass: [], furn: null }; r.items.forEach((it, j) => { it.id = `${b.key}|${b.rooms.length}|${j}`; it.out = this.taken.has(it.id); }); m.pick = r.items.filter(it => PICK[it[0]]).map(it => { const [k, x, y, z, a, s] = it, F = MODELS[k]; return { it, c: new THREE.Vector3(x, y + F[4] * s / 2, z), h: new THREE.Vector3(F[3], F[4], F[5]).multiplyScalar(s / 2), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a) }; });
    if (r.shutter) { const H = this.hatch; Object.assign(H, r.shutter(b.lit), { block: b, shown: -1 }); H.group.matrixAutoUpdate = false; b.group.add(H.group); }
    h.lamps = r.lamps; for (const q of r.mirrors) { if (LITE) { G.add(this.dull(b, q)); continue; } const k = new Reflector(new THREE.PlaneGeometry(q.w, q.h), { textureWidth: 512, textureHeight: 512, color: 0x868a8a, clipBias: .003 }); k.position.copy(q.p); k.rotation.y = Math.atan2(q.f.x, q.f.z); k.camera.layers.set(MIRROR); k.name = 'mirror'; k.visible = false; G.add(k); m.glass.push(k); } G.traverse(o => { if (o.name !== 'mirror') o.layers.enable(MIRROR); }); b.group.add(G); b.rooms.push(m); return b.rooms.length === b.homes.length; }
  // The floors of a room: level pieces of floor covering, for the sound of steps.
  soles(w) { const out = []; for (const b of w.b.values()) if (/^(carpet|patt|vinyl|stud|tile)$/.test(b.mat)) for (let i = 0; i < b.p.length; i += 9) if (b.n[i + 1] > .9) { const p = b.p; out.push([/carpet|patt/.test(b.mat) ? 'carpet' : 'floor', p[i], p[i + 2], p[i + 3], p[i + 5], p[i + 6], p[i + 8], p[i + 1]]); } return out; }
  sole(x, y, z) { let best = null, h = .3; for (const b of this.blocks) if (b.rooms && this.dist(b, x, z) < .3) for (const m of b.rooms) for (const [k, ax, az, bx, bz, cx, cz, Y] of m.soles) { const d = Math.abs(Y - y); if (d >= h) continue; const s = (bx - ax) * (z - az) - (bz - az) * (x - ax), t = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), u = (ax - cx) * (z - cz) - (az - cz) * (x - cx); if (s >= 0 && t >= 0 && u >= 0 || s <= 0 && t <= 0 && u <= 0) { h = d; best = k; } } return best; }
  // In a headset mirrors only shine: a true one would draw the room twice more.
  dull(b, q) { const g = new THREE.PlaneGeometry(q.w, q.h).toNonIndexed().rotateY(Math.atan2(q.f.x, q.f.z)).translate(q.p.x, q.p.y, q.p.z), a = g.attributes, m = new THREE.Mesh(weld({ p: a.position.array, n: a.normal.array, u: a.uv.array, c: new Array(a.position.count * 3).fill(.8) }), b.lit.metal); m.castShadow = false; m.receiveShadow = true; m.name = 'metal'; return m; }
  // For a headset: every room is built before you go in, and each building part becomes one mesh per material.
  async prepare(cull, tell) { let t = performance.now(), n = 0; const all = this.blocks.reduce((s, b) => s + b.homes.length, 0); for (const b of this.blocks) { for (let done = false; !done;) { done = this.build(b); tell(++n / all); if (performance.now() - t > 60) { await new Promise(r => setTimeout(r)); t = performance.now(); } } b.ready = true; cull.prepare(b);
      const own = new Map(); for (const m of b.rooms) { m.hold = []; for (const k of m.G.children) own.set(k, m); } b.batches = []; for (const [B, l] of batches([...own.keys()])) { b.batches.push(B); b.group.add(B.mesh); l.forEach((k, i) => own.get(k).hold.push(B.handles[i])); } for (const m of b.rooms) { b.group.remove(m.G); m.G = { children: m.hold }; } } }
  // For a phone: every room is built, and seen once by the graphics chip, while the page is still loading.
  async ahead(cull, tell) { let t = performance.now(), n = 0; const all = this.blocks.reduce((s, b) => s + b.homes.length, 0); for (const b of this.blocks) { for (let done = false; !done;) { done = this.build(b); tell(++n / all); if (performance.now() - t > 60) { await new Promise(r => setTimeout(r)); t = performance.now(); } } b.ready = true; cull.prepare(b); } }
  // Furniture is put together a little at a time as you come near, and taken away again.
  stock(b, m) { if (this.job) return; this.job = { b, m, it: furnishing(m.items, b.lit.furn) }; }
  work() { const j = this.job; if (!j) return; const t = performance.now(); let r; do r = j.it.next(); while (!r.done && performance.now() - t < 1.5); if (!r.done) return; j.m.furn = r.value; if (LITE) { r.value.matrixAutoUpdate = false; j.b.group.add(r.value); j.m.G.children.push(r.value); } else { r.value.layers.enable(MIRROR); j.m.G.add(r.value); } this.job = null; }
  clear(b, m) { if (LITE) { b.group.remove(m.furn); m.G.children.splice(m.G.children.indexOf(m.furn), 1); } else m.G.remove(m.furn); m.furn.geometry.dispose(); m.furn = null; }
  near(p, inside, gain) { let load = null, best = 1e9, want = null, close = 1e9; for (const b of this.blocks) { b.d = this.dist(b, p.x, p.z) + Math.max(0, p.y - b.top) * .7; if (b.d < BUILD && b.d < best && b.light.want !== RoomLight.now.id) { best = b.d; load = b; } if (b.d > DROP && b.light.data) { b.light.drop(); b.light.time = b.light.want = null; }
      const open = !!b.light.time && b.d < this.real + (b.open ? 1.5 : 0); if (open !== b.open) { b.open = open; b.group.visible = open; b.shut.group.visible = !open; } if (b.d < OPEN) b.light.gain(gain);
      for (const m of b.rooms) { if (b.d > OPEN && !m.furn) continue; const d = m.c.distanceTo(p); for (const g of m.glass) g.visible = inside && g.position.distanceTo(p) < 4.5; if (m.furn) { m.furn.visible = d < FURN * this.reach; if (d > OPEN + 8) this.clear(b, m); } else if (d < FURN && d < close) { close = d; want = [b, m]; } } }
    if (load && !(this.busy > performance.now())) { this.busy = performance.now() + 250; load.light.load(); } if (want) this.stock(...want); this.work(); if (this.tick % 10 === 1) this.cuts(p); }
  furnish(b, m) { m.furn = furnish(m.items, b.lit.furn); m.furn.layers.enable(MIRROR); m.G.add(m.furn); }
  drop(b) { if (this.hatch.block === b) this.hatch.group = null; b.group.traverse(o => { o.geometry?.dispose(); if (o.name === 'mirror') o.dispose(); }); this.model.remove(b.group); for (const [k, m] of Object.entries(b.lit)) if (k !== 'pane') m.dispose(); b.light.drop(); b.light = new RoomLight(b.key); b.group = b.lit = b.rooms = null; b.ready = b.open = false; b.shut.group.visible = true; }
  // Walls right in front of the walker must be there at once.
  need(x, z) { for (const b of this.blocks) if (!b.ready && this.dist(b, x, z) < NOW) { while (!this.build(b)); b.ready = true; } }
  update(p, inside, gain) { this.tick++; if (LITE || TOUCH) return this.near(p, inside, gain); let next = null, near = BUILD; for (const b of this.blocks) { b.d = this.dist(b, p.x, p.z) + Math.max(0, p.y - b.top) * .7; if (!b.ready && b.d < near) { near = b.d; next = b; } }
    if (next && this.tick % 5 === 0 && this.build(next)) next.ready = true;
    for (const b of this.blocks) { if (!b.lit) continue; if (b.d > DROP) { this.drop(b); continue; } const lit = b.ready && !!b.light.time, open = lit && b.d < this.real + (b.open ? 1.5 : 0); if (open !== b.open) { b.open = open; b.group.visible = open; b.shut.group.visible = !open; } if (!lit || b.d > OPEN * this.reach) continue; b.light.gain(gain);
      for (const m of b.rooms) { const d = m.c.distanceTo(p), f = d < FURN * this.reach; if (f && !m.furn) this.furnish(b, m); if (m.furn) m.furn.visible = f; for (const g of m.glass) g.visible = inside && g.position.distanceTo(p) < 4.5; } }
    if (this.tick % 10 === 1) this.cuts(p); }
  cuts(p) { { for (const q of this.dry) q.d = Math.hypot(q.x - p.x, q.z - p.z); this.dry.sort((a, b) => a.d - b.d); for (let i = 0; i < CUTS; i++) { const q = this.dry[i]; cutA.value[i].set(q.x, q.z, ...q.e); cutB.value[i].set(q.a, q.v, q.top, 0); } } }
  at(x, y, z) { for (const b of this.blocks) if (b.open && this.dist(b, x, z) < .4) { const v = b.light.at(x, y, z); if (v) return v; } return 0; }
  // For tests: everything near a point, built, furnished and lit.
  async settle(p, r = OPEN) { const l = this.blocks.filter(b => this.dist(b, p.x, p.z) < r); for (const b of l) { while (!this.build(b)); b.ready = true; b.light.load(); await b.light.wait; } this.tick = 0; return l.map(b => b.key); }
  all(furn) { for (const b of this.blocks) { while (!this.build(b)); b.ready = true; if (furn) for (const m of b.rooms) if (!m.furn) this.furnish(b, m); } }
}
