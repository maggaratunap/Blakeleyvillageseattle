// Baked shade and bounced light (gi.py): a grid of half-metre cells that every surface reads just in front of itself.
import * as THREE from 'three';
import { GI } from '../data/gi.js';
import { ROOM } from '../data/room.js';
import { manager } from './kit.js';
const [NX, NY, NZ] = GI.n, COLS = 8, U = { giV: { value: null }, giB: { value: null }, giO: { value: new THREE.Vector4(...GI.o, GI.c) }, giN: { value: new THREE.Vector3(...GI.n) }, giK: { value: 1 }, giS: { value: new THREE.Vector3() } };
const pixels = src => new Promise((ok, no) => { const im = new Image(); manager.itemStart(src); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); ok(x.getImageData(0, 0, im.width, im.height).data); manager.itemEnd(src); }; im.onerror = () => { manager.itemEnd(src); no(new Error(src)); }; im.src = src; });
// The layers lie side by side in one picture; put them back on top of each other.
function volume(rgb, alpha, NX = GI.n[0], NY = GI.n[1], NZ = GI.n[2]) { const d = new Uint8Array(NX * NY * NZ * 4), W = NX * COLS; for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) { let s = (((y / COLS | 0) * NZ + z) * W + (y % COLS) * NX) * 4, t = (z * NY + y) * NX * 4; for (let x = 0; x < NX; x++, s += 4, t += 4) { d[t] = rgb[s]; d[t + 1] = rgb[s + 1]; d[t + 2] = rgb[s + 2]; d[t + 3] = alpha ? alpha[s] : 255; } }
  const t = new THREE.Data3DTexture(d, NX, NY, NZ); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 4; t.needsUpdate = true; return t; }
const times = {}; let open = null;
// Share of sky seen at a point, for the eye getting used to the dark.
export function skyAt(x, y, z) { if (!open) return .5; const i = Math.floor((x - GI.o[0]) / GI.c), j = Math.floor((y - GI.o[1]) / GI.c), k = Math.floor((z - GI.o[2]) / GI.c); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? .5 : open[((k * NY + j) * NX + i) * 4 + 3] / 255; }
export async function loadLight() { const [dir, sky, ...b] = await Promise.all(['dir', 'sky', 'cloudy', 'noon', 'evening'].map(n => pixels(`tex/gi_${n}.webp`))); U.giV.value = volume(dir, sky); open = U.giV.value.image.data; ['cloudy', 'noon', 'evening'].forEach((k, i) => times[k] = volume(b[i])); }
export function lightFor(k) { U.giB.value = times[k]; U.giK.value = GI.t[k].k; const s = GI.t[k].s, g = (s[0] + s[1] + s[2]) / 3; U.giS.value.set(...s.map(v => (v * .45 + g * .55) * 1.12)); }
const HEAD = 'uniform sampler3D giV, giB; uniform vec4 giO; uniform vec3 giN, giS; uniform float giK;\n', BODY = `#include <lights_fragment_maps>
#if defined(USE_ENVMAP) && defined(RE_IndirectDiffuse)
{ vec3 pW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, nW=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz), rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz), g=(pW+nW*.38-giO.xyz)/(giO.w*giN), e=smoothstep(vec3(0.),vec3(.03),g)*smoothstep(vec3(1.),vec3(.97),g); float w=e.x*e.z*step(0.,g.y)*smoothstep(1.,.97,g.y);
  vec4 v=texture(giV,g); vec3 M=(v.rgb-.502)/1.6, b=texture(giB,g).rgb; b*=b*giK; float oc=clamp(v.a+2.*dot(M,nW),0.,1.); oc+=.075*(1.-oc); float so=clamp((v.a+2.*dot(M,rW))*1.2,0.,1.);
  iblIrradiance=mix(iblIrradiance,PI*(giS*oc+b*(1.-.55*nW.y)),w); radiance=mix(radiance,radiance*so+b*(1.-so),w);
  #ifdef USE_CLEARCOAT
  clearcoatRadiance=mix(clearcoatRadiance,clearcoatRadiance*so+b*(1.-so),w);
  #endif
}
#endif`;
export function lit(root, more = []) { const done = new Set(), all = [...more]; root.traverse(o => all.push(...[].concat(o.material || []))); for (const m of all) { if (!m.isMeshStandardMaterial || done.has(m) || m.userData.room) continue; done.add(m); const f = m.onBeforeCompile, key = 'gi' + m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, U); s.fragmentShader = HEAD + s.fragmentShader.replace('#include <lights_fragment_maps>', BODY); }; m.customProgramCacheKey = () => key; } }

// Rooms have their own, finer light (rooms.py): 16 cm cells that follow each building, holding daylight, bounced light and lamps. One set of pictures per building part and time of day.
const LIFT = 2; // rooms are shown brighter against the sun patches than a camera would, closer to how the eye sees them
const RHEAD = 'uniform sampler3D rmL, rmD; uniform float rmK; uniform vec3 rmO, rmS; uniform vec4 rmE;\n', RBODY = `#include <lights_fragment_maps>
#if defined(USE_ENVMAP) && defined(RE_IndirectDiffuse)
{ vec3 pW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, nW=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz), fW=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz), rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz), q=pW+fW*.13-rmO, g=vec3(dot(q.xz,rmE.xy),q.y,dot(q.xz,rmE.zw))/rmS;
  vec3 b=texture(rmL,g).rgb, M=(texture(rmD,g).rgb-.502)*2.; b*=b*rmK; b*=pow((dot(b,vec3(.3,.6,.1))+.0008)/.03,-.34); iblIrradiance=PI*b*max(.28,1.+2.*dot(M,nW)); radiance=b*max(.1,1.+1.7*dot(M,rW)); }
#endif`;
export class RoomLight {
  constructor(key) { const R = this.R = ROOM[key] || null; this.key = key; this.time = null; this.data = null; this.scale = 1; const one = new THREE.Data3DTexture(new Uint8Array([90, 90, 90, 255]), 1, 1, 1); one.needsUpdate = true; const mid = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); mid.needsUpdate = true;
    this.Q = { rmL: { value: one }, rmD: { value: mid }, rmK: { value: .1 }, rmO: { value: new THREE.Vector3(...(R?.o || [0, 0, 0])) }, rmS: { value: new THREE.Vector3(...(R?.n || [1, 1, 1]).map(v => v * (R?.c || 1))) }, rmE: { value: new THREE.Vector4(...(R?.e || [1, 0]), ...(R?.f || [0, 1])) } }; }
  // Loads the pictures for one time of day; the old ones stay up until the new ones are there.
  async load(time) { if (this.want === time) return this.wait; this.want = time; if (!this.R) { this.time = time; return; } return this.wait = (async () => { const [x, y, z] = this.R.n, v = (await Promise.all(['l', 'd'].map(s => pixels(`tex/r_${this.key}_${time}_${s}.webp`)))).map(p => volume(p, null, x, y, z)); if (this.want !== time) return v.forEach(t => t.dispose()); this.drop(); [this.Q.rmL.value, this.Q.rmD.value] = v; this.data = v[0].image.data; this.scale = this.R.t[time] * LIFT; this.time = time; })(); }
  drop() { if (this.data) { this.Q.rmL.value.dispose(); this.Q.rmD.value.dispose(); this.data = null; } }
  // From outside, with the eye set for the street, lit rooms glow.
  gain(k) { this.Q.rmK.value = this.scale * k; }
  // Brightness at a point, for the eye getting used to it. Dark corners are lifted a little, as the eye does.
  at(x, y, z) { if (!this.data) return 0; const { o, e, f, n, c } = this.R, X = x - o[0], Z = z - o[2], i = Math.floor((X * e[0] + Z * e[1]) / c), j = Math.floor((y - o[1]) / c), k = Math.floor((X * f[0] + Z * f[1]) / c); if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return 0; const p = ((k * n[1] + j) * n[0] + i) * 4, q = v => (v / 255) ** 2 * this.scale, l = .3 * q(this.data[p]) + .6 * q(this.data[p + 1]) + .1 * q(this.data[p + 2]); return l * ((l + .0008) / .03) ** -.34; }
  // A copy of the room materials that reads this building's light.
  mats(base) { return Object.fromEntries(Object.entries(base).map(([k, m]) => { const c = m.clone(), f = m.onBeforeCompile, key = 'rm' + m.customProgramCacheKey(), Q = this.Q; c.userData.room = true; c.onBeforeCompile = (s, r) => { f.call(c, s, r); Object.assign(s.uniforms, Q); s.fragmentShader = RHEAD + s.fragmentShader.replace('#include <lights_fragment_maps>', RBODY); }; c.customProgramCacheKey = () => key; return [k, c]; })); }
}
