// What you see through a window from outside. Close by and indoors the rooms are really there. From further off each window shows one small picture
// of its own room, taken once through that window with the distance of everything in it, so that the room still shifts as you walk past.
// The pictures are taken one at a time, nearest first, and again when the hour, the weather or the furniture changes.
import * as THREE from 'three';
import { LITE } from './lite.js';
import { PEEP } from './kit.js';
import { RoomLight } from './light.js';
const LAYER = 4, REACH = 32, EDGE = .9, TAN = EDGE / Math.sqrt(1 - EDGE * EDGE), NEAR = .15, FAR = 25, TOP = 4;
export class Peep {
  constructor({ renderer, scene, sun, homes, doors, touch }) { const N = this.N = LITE ? 64 : touch ? 64 : 96, S = LITE || touch ? 256 : 384, F = S * (LITE ? 1.5 : 2); Object.assign(this, { renderer, scene, homes, doors, on: true, every: LITE ? 4 : touch ? 2 : 1, wins: [], taken: 0, wait: [], tick: 0, bare: [] });
    for (const b of homes.blocks) for (const h of b.holes || []) { const [x, z] = h.p.xz((h.a0 + h.a1) / 2, h.f), n = [h.p.f[0] * h.dir, -h.p.f[1] * h.dir], id = this.wins.length; this.wins.push({ id, b, home: h.home, x, y: (h.y0 + h.y1) / 2, z, n, w: (h.a1 - h.a0) / 2, h: (h.y1 - h.y0) / 2, slot: -1, stamp: '', fade: 0 }); }
    for (const b of homes.blocks) { const mine = this.wins.filter(w => w.b === b); for (const m of b.shut.group.children) if (m.name === 'glass') this.mark(m.geometry, mine); }
    // row 0: middle of the window and its picture; row 1: how far the picture has faded in
    this.data = new Float32Array(this.wins.length * 8).fill(-1); PEEP.peepD.value = this.table = new THREE.DataTexture(this.data, this.wins.length, 2, THREE.RGBAFormat, THREE.FloatType); this.wins.forEach((w, i) => { this.data.set([w.x, w.y, w.z, -1], i * 4); this.data[(this.wins.length + i) * 4] = 0; }); this.table.needsUpdate = true;
    this.book = new THREE.WebGLArrayRenderTarget(S, S, N, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); PEEP.peepT.value = this.book.texture; this.slots = Array(N).fill(null);
    this.film = new THREE.WebGLRenderTarget(F, F, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(F, F, THREE.UnsignedIntType) });
    this.cam = new THREE.PerspectiveCamera(Math.atan(TAN) * 360 / Math.PI, 1, NEAR, FAR); this.cam.layers.set(LAYER); sun.layers.enable(LAYER);
    // The middle of the picture gets the most room. Alpha keeps the distance from the wall, finer up close.
    this.print = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { c: { value: this.film.texture }, d: { value: this.film.depthTexture }, e: { value: 1 } }, vertexShader: 'out vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `in vec2 q; out vec4 o; uniform sampler2D c, d; uniform float e; void main(){ vec2 s=q*${EDGE}, u=s/sqrt(1.-s*s)/${TAN.toFixed(5)}*.5+.5; float z=${(NEAR * FAR).toFixed(3)}/(${FAR.toFixed(1)}-texture(d,u).r*${(FAR - NEAR).toFixed(3)}); o=vec4(sqrt(clamp(texture(c,u).rgb*e/${TOP.toFixed(1)},0.,1.)),log(z/${NEAR})/${Math.log(FAR / NEAR).toFixed(5)}); }` });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, this.print); m.frustumCulled = false; this.press = new THREE.Scene(); this.press.add(m); this.flat = new THREE.Camera(); }
  // Tells every pane which window it belongs to.
  mark(g, wins) { const P = g.attributes.position, U = g.attributes.uv, ix = g.index, n = ix ? ix.count : P.count; for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k), c = [0, 1, 2].map(k => (P.getComponent(v[0], k) + P.getComponent(v[1], k) + P.getComponent(v[2], k)) / 3); const w = wins.find(w => { const X = c[0] - w.x, Z = c[2] - w.z; return Math.abs(X * w.n[0] + Z * w.n[1]) < .12 && Math.abs(X * w.n[1] - Z * w.n[0]) < w.w + .02 && Math.abs(c[1] - w.y) < w.h + .02; }); for (const k of v) U.setX(k, w ? 1000 + w.id : 0); } U.needsUpdate = true; }
  ready(w) { const { b } = w, m = b.rooms?.[w.home]; return m && b.light.time === RoomLight.now.id && !b.open ? m : null; }
  // Which windows are in reach of the eye and still lack an up-to-date picture.
  look(e) { const l = []; for (const w of this.wins) { if (w.b.d > REACH + 4 || !this.ready(w)) continue; const X = e.x - w.x, Z = e.z - w.z; if (X * w.n[0] + Z * w.n[1] < .1) continue; w.far = Math.hypot(X, Z, e.y - w.y); if (w.far < REACH + 6) l.push(w); } l.sort((a, b) => a.far - b.far); l.length = Math.min(l.length, this.N); this.near = new Set(l); this.wait = l.filter(w => w.slot < 0 || w.stamp !== this.stamp(w)); }
  stamp(w) { return RoomLight.now.id + (w.b.rooms[w.home].furn ? '+' : ''); }
  // One step per picture on screen. `gain`: how bright the rooms are set for an eye outdoors.
  step(e, dt, gain, sky) { if (!this.on) return; if (this.tick++ % 12 === 0) this.look(e); if (this.tick % this.every === 0 && this.wait.length && !this.renderer.shadowMap.needsUpdate) this.take(this.wait.shift(), gain, sky);
    let moved = false; for (const w of this.slots) if (w && w.fade < 1) { w.fade = Math.min(1, w.fade + (dt === .01 ? 1 : dt * 3)); this.data[(this.wins.length + w.id) * 4] = w.fade; moved = true; } if (moved) this.table.needsUpdate = true; PEEP.peepE.value = this.renderer.toneMappingExposure; }
  // For tests and for the start: all pictures at once.
  fill(e, gain, sky) { this.look(e); for (const w of this.wait.splice(0)) this.take(w, gain, sky); this.step(e, .01, gain, sky); }
  // Has the shaders for these pictures ready before they are needed. more: a mesh for every material that is not in the scene yet.
  warm(more) { const { renderer: R, cam } = this, l = [...this.homes.blocks.flatMap(b => b.batches ? b.batches.map(B => B.mesh) : b.rooms.flatMap(r => r.G.children.filter(o => o.isMesh && o.name !== 'mirror'))), ...this.doors.flatMap(d => d.meshes), ...more], cull = l.map(m => m.frustumCulled); for (const m of l) { m.layers.enable(LAYER); m.frustumCulled = false; } R.setRenderTarget(this.film); R.render(this.scene, cam); R.setRenderTarget(this.book, 0); R.render(this.press, this.flat); R.setRenderTarget(null); l.forEach((m, i) => { m.frustumCulled = cull[i]; if (!LITE) m.layers.disable(LAYER); }); for (const d of this.doors) for (const m of d.meshes) m.layers.disable(LAYER); }
  room() { let k = this.slots.indexOf(null); if (k < 0) { let far = -1; this.slots.forEach((w, i) => { if (!this.near?.has(w) && (w.far || 0) > far) { far = w.far || 0; k = i; } }); if (k < 0) return -1; const w = this.slots[k]; w.slot = -1; w.fade = 0; w.stamp = ''; this.data[w.id * 4 + 3] = -1; this.data[(this.wins.length + w.id) * 4] = 0; } return k; }
  take(w, gain, sky) { const m = this.ready(w); if (!m) return; if (w.slot < 0) { const k = this.room(); if (k < 0) return; this.slots[w.slot = k] = w; }
    const { b } = w, { renderer: R, cam } = this, leaves = this.doors.filter(d => d.block === b), rest = [], furn = m.furn?.visible; b.light.gain(gain); b.group.visible = true; if (m.furn) m.furn.visible = true;
    if (b.batches) { for (const B of b.batches) B.mesh.layers.enable(LAYER); for (const r of b.rooms) if (r !== m) for (const o of r.G.children) o.isMesh ? 0 : o.layers.disable(); } for (const o of m.G.children) if (o.name !== 'mirror') o.layers.enable(LAYER); for (const d of leaves) { d.g.visible = true; for (const o of d.meshes) o.layers.enable(LAYER); } if (b.batches) for (const B of b.batches) B.flush(w);
    cam.position.set(w.x, w.y, w.z); cam.lookAt(w.x - w.n[0], w.y, w.z - w.n[1]); cam.updateMatrixWorld();
    const xr = R.xr.enabled, rt = R.getRenderTarget(), tone = R.toneMappingExposure, col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(), auto = this.scene.matrixWorldAutoUpdate, ac = R.autoClear; R.xr.enabled = false; R.autoClear = true; this.scene.matrixWorldAutoUpdate = false; R.setClearColor(new THREE.Color(...sky.map(v => v * .12)), 1);
    R.setRenderTarget(this.film); R.render(this.scene, cam); this.print.uniforms.e.value = tone; R.setRenderTarget(this.book, w.slot); R.render(this.press, this.flat);
    R.setRenderTarget(rt); R.xr.enabled = xr; R.autoClear = ac; R.setClearColor(col, al); this.scene.matrixWorldAutoUpdate = auto;
    b.group.visible = b.open; if (m.furn) m.furn.visible = furn; for (const o of m.G.children) if (o.isMesh) o.layers.disable(LAYER); for (const d of leaves) { d.g.visible = b.open; for (const o of d.meshes) o.layers.disable(LAYER); } if (b.batches) for (const r of b.rooms) for (const o of r.G.children) if (!o.isMesh) o.layers.enable();
    this.data[w.id * 4 + 3] = w.slot; w.stamp = this.stamp(w); this.table.needsUpdate = true; this.taken++; }
}
