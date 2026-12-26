// Looks after the rooms. Every part of a building ("block") has a closed-up view for afar and real rooms that are built, furnished and lit as you come near.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { scan, CUTS, cutA, cutB } from './kit.js';
import { roomMaterials, furnitureMaterial, furnish } from './rooms.js';
import { RoomLight } from './light.js';
export const MIRROR = 3; // layer that the bathroom mirrors draw; 1 and 2 are the eyes of a headset
const BUILD = 46, NOW = 14, OPEN = 32, SHUT = 35, DROP = 90, FURN = 24; // metres from the building
export class Homes {
  constructor(world, model, mats) { this.model = model; this.mats = mats; this.base = roomMaterials(scan); this.base.furn = furnitureMaterial(); this.blocks = world.blocks; this.night = 0; this.tick = 0; this.reach = 1; this.addWalls = () => { };
    for (const b of this.blocks) { b.boxes = b.foot.map(([a0, a1, v0, v1]) => { const [x, z] = b.p.xz((a0 + a1) / 2, (v0 + v1) / 2); return { x, z, e: [b.p.e[0], -b.p.e[1]], a: (a1 - a0) / 2, v: (v1 - v0) / 2, top: b.top }; }); b.light = new RoomLight(b.key); b.open = false; b.ready = false; }
    this.boxes = this.blocks.flatMap(b => b.boxes);
    for (const d of world.doors) { let near = 1e9; for (const b of this.blocks) { const k = this.dist(b, d.x, d.z); if (k < near) { near = k; d.block = b; } } for (const o of d.parts) d.block.shut.take(o); d.parts = null; }
    for (const b of this.blocks) { b.shut.mats = mats; model.add(b.shut.build()); } }
  dist(b, x, z) { let r = 1e9; for (const q of b.boxes) { const X = x - q.x, Z = z - q.z, a = Math.abs(X * q.e[0] + Z * q.e[1]) - q.a, v = Math.abs(-X * q.e[1] + Z * q.e[0]) - q.v; r = Math.min(r, Math.hypot(Math.max(0, a), Math.max(0, v))); } return r; }
  // A new hour or weather: s from air.js.
  setNow(id, s, season, hour) { RoomLight.now = { id, s, season, hour }; this.night = s.night > .5 ? 1 : 0; for (const b of this.blocks) if (b.lit) this.glow(b); }
  glow(b) { b.lit.lamp.emissiveIntensity = this.night ? 1.5 : 0; b.lit.lampOn.emissiveIntensity = this.night ? 1.5 : 1.1; b.light.load(); }
  // Builds the next room set of a block; true once all are there.
  build(b) { if (!b.lit) { b.lit = b.light.mats(this.base); b.lit.pane = this.mats.pane; b.group = new THREE.Group(); b.group.visible = false; this.model.add(b.group); b.rooms = []; this.glow(b); }
    const h = b.homes[b.rooms.length]; if (!h) return true; const out = { walls: [], floors: [] }, r = h.build(out); r.world.mats = b.lit; const G = r.world.build(); if (!h.solid) { h.solid = true; this.addWalls(out.walls); }
    const m = { G, c: h.c, items: r.items, lamps: r.lamps, glass: [], furn: null }; h.lamps = r.lamps; for (const q of r.mirrors) { const k = new Reflector(new THREE.PlaneGeometry(q.w, q.h), { textureWidth: 512, textureHeight: 512, color: 0x868a8a, clipBias: .003 }); k.position.copy(q.p); k.rotation.y = Math.atan2(q.f.x, q.f.z); k.camera.layers.set(MIRROR); k.name = 'mirror'; k.visible = false; G.add(k); m.glass.push(k); } G.traverse(o => { if (o.name !== 'mirror') o.layers.enable(MIRROR); }); b.group.add(G); b.rooms.push(m); return b.rooms.length === b.homes.length; }
  furnish(b, m) { m.furn = furnish(m.items, b.lit.furn); m.furn.layers.enable(MIRROR); m.G.add(m.furn); }
  drop(b) { b.group.traverse(o => { o.geometry?.dispose(); if (o.name === 'mirror') o.dispose(); }); this.model.remove(b.group); for (const [k, m] of Object.entries(b.lit)) if (k !== 'pane') m.dispose(); b.light.drop(); b.light = new RoomLight(b.key); b.group = b.lit = b.rooms = null; b.ready = b.open = false; b.shut.group.visible = true; }
  // Walls right in front of the walker must be there at once.
  need(x, z) { for (const b of this.blocks) if (!b.ready && this.dist(b, x, z) < NOW) { while (!this.build(b)); b.ready = true; } }
  update(p, inside, gain) { this.tick++; let next = null, near = BUILD; for (const b of this.blocks) { b.d = this.dist(b, p.x, p.z) + Math.max(0, p.y - b.top) * .7; if (!b.ready && b.d < near) { near = b.d; next = b; } }
    if (next && this.tick % 5 === 0 && this.build(next)) next.ready = true;
    for (const b of this.blocks) { if (!b.lit) continue; if (b.d > DROP) { this.drop(b); continue; } const open = b.ready && !!b.light.time && b.d < (b.open ? SHUT : OPEN) * this.reach; if (open !== b.open) { b.open = open; b.group.visible = open; b.shut.group.visible = !open; } if (!open) continue; b.light.gain(gain);
      for (const m of b.rooms) { const d = m.c.distanceTo(p), f = d < FURN * this.reach; if (f && !m.furn) this.furnish(b, m); if (m.furn) m.furn.visible = f; for (const g of m.glass) g.visible = inside && g.position.distanceTo(p) < 4.5; } }
    if (this.tick % 10 === 1) { for (const q of this.boxes) q.d = Math.hypot(q.x - p.x, q.z - p.z); this.boxes.sort((a, b) => a.d - b.d); for (let i = 0; i < CUTS; i++) { const q = this.boxes[i]; cutA.value[i].set(q.x, q.z, ...q.e); cutB.value[i].set(q.a, q.v, q.top, 0); } } }
  at(x, y, z) { for (const b of this.blocks) if (b.open && this.dist(b, x, z) < .4) { const v = b.light.at(x, y, z); if (v) return v; } return 0; }
  // For tests: everything near a point, built, furnished and lit.
  async settle(p, r = OPEN) { const l = this.blocks.filter(b => this.dist(b, p.x, p.z) < r); for (const b of l) { while (!this.build(b)); b.ready = true; b.light.load(); await b.light.wait; } this.tick = 0; return l.map(b => b.key); }
  all(furn) { for (const b of this.blocks) { while (!this.build(b)); b.ready = true; if (furn) for (const m of b.rooms) if (!m.furn) this.furnish(b, m); } }
}
