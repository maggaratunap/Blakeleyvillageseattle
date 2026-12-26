import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { night, pixel, fine, windowGlass, World, makeMaterials, scan, groundAt, image, manager, wind, EXT } from './kit.js';
import { buildVillage } from './village.js';
import { ground, neighbours, plants, cars, furniture, lawn, SEASON, LEAFY } from './site.js';
import { garden } from './garden.js';
import { skyAt, loadLight, lightFor, lit } from './light.js';
import { loadFurniture } from './rooms.js';
import { Homes, MIRROR } from './homes.js';
import { Cloud } from './cloud.js';
import { Cull } from './cull.js';
import { VR, yawOf } from './vr.js';
import { SCENE } from '../data/scene.js';

const $ = id => document.getElementById(id), quest = /OculusBrowser|Quest \d/i.test(navigator.userAgent), touch = quest || matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, shot = /shot/.test(location.hash);
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: quest, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.AgXToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, .08, 1200); scene.fog = new THREE.FogExp2(0xcfd8dd, .0011); const rig = new THREE.Group(); rig.add(camera); scene.add(rig); // the rig stands still except in a headset

// Sky: a photographed panorama turned so its sun matches the light.
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { photo: { value: null }, gain: { value: new THREE.Color() }, turn: { value: 0 }, low: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec3 d; uniform vec3 gain,low; uniform float turn; uniform sampler2D photo; void main(){ vec3 v=normalize(d); float az=atan(v.x,-v.z); vec2 uv=vec2(fract((az-turn)/6.28318+.5),clamp(1.-(acos(clamp(v.y,-1.,1.))/3.14159)*2048./1040.,.012,.999)); vec3 c=textureLod(photo,uv,0.).rgb*gain; gl_FragColor=vec4(mix(c,low,smoothstep(.05,-.03,v.y)*.8),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat); scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 2048 : 4096); sun.shadow.normalBias = .13; sun.shadow.bias = -.0004; scene.add(sun, sun.target);
const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), envGround = new THREE.Mesh(new THREE.CircleGeometry(900, 24), new THREE.MeshBasicMaterial()); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -3; envScene.add(new THREE.Mesh(sky.geometry, skyMat), envGround);
const TIMES = { cloudy: { el: 50, az: 205, col: '#fff1dd', i: 1.5, gain: [3.9, 3.62, 3.15], env: 1.05, exp: 1.3, fog: '#d3d8da', low: '#dcdedb', g: '#77756a' }, noon: { el: 47.9, az: 215, col: '#fff0d8', i: 4.6, gain: [1.35, 1.35, 1.35], env: 1.5, exp: 1.62, fog: '#c3d4e0', low: '#c3d5e2', g: '#8b8878' }, evening: { el: 13, az: 278, col: '#ffa860', i: 3.6, gain: [4.2, 3.7, 3.5], env: .9, exp: 1.5, fog: '#cfab95', low: '#cfab95', g: '#5d5248' } };
const skies = Object.fromEntries(Object.keys(TIMES).map(k => [k, Object.assign(image(`sky_${k}.jpg`), { generateMipmaps: false, minFilter: THREE.LinearFilter })])), sunDir = new THREE.Vector3(); let time, envRT, ready = false;
function setTime(k) { time = k; const o = TIMES[k], e = o.el * Math.PI / 180, a = o.az * Math.PI / 180, u = skyMat.uniforms; sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); u.photo.value = skies[k]; u.gain.value.setRGB(...o.gain); u.turn.value = a; u.low.value.set(o.low); envGround.material.color.set(o.g);
  sun.color.set(o.col); sun.intensity = o.i; scene.fog.color.set(o.fog); renderer.toneMappingExposure = o.exp; envRT?.dispose(); envRT = pmrem.fromScene(envScene, .02, .1, 2000); scene.environment = envRT.texture; scene.environmentIntensity = o.env; mats.lamp.emissiveIntensity = k === 'evening' ? 3 : .35; homes.setTime(k); night.value = k === 'evening' ? 1 : 0; lightFor(k); if (ready) mirror(); shade.cell = ''; press('times', 't', k); }

function setSeason(k) { cull.off(); for (const [m, summer, autumn] of SEASON) { m.visible = k !== 'spring'; if (m.visible) { (k === 'autumn' ? autumn : summer).forEach((c, i) => m.setColorAt(i, c)); m.instanceColor.needsUpdate = true; } } cull.recolour(); LEAFY.value = k === 'autumn' ? 1 : 0; shade.cell = ''; if (ready) mirror(); press('season', 's', k); }
const mats = makeMaterials(), world = new World(mats), model = new THREE.Group(); scene.add(model);
buildVillage(world); neighbours(world); furniture(world); garden(world, model); plants(world, model); cars(world, model); model.add(world.build(), ground(world.pits));
// Rooms: built part by part as you come near (homes.js).
const homes = new Homes(world, model, mats);
const tufts = lawn(image('mask.png', false), world.pits); if (!touch) model.add(tufts);
const cull = new Cull({ renderer, camera, sun, world, homes, model, tufts, groundAt }); // must run before the first setSeason
const cloud = new Cloud(renderer);

let q = touch ? 1 : 2; const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: touch ? 0 : 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })), ao = new GTAOPass(scene, camera, 1, 1); ao.updateGtaoMaterial({ radius: .7, distanceExponent: 1.4, thickness: 1, scale: 1, samples: 12 });
// Contact shade reads the depth of the picture just drawn, so the village is not drawn a second time for it.
ao._renderGBuffer = false; for (const m of [ao.gtaoMaterial, ao.pdMaterial]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.needsUpdate = true; } const aoRender = ao.render.bind(ao); ao.render = (r, w, read, ...x) => { for (const m of [ao.gtaoMaterial, ao.pdMaterial]) m.uniforms.tDepth.value = read.depthTexture; aoRender(r, w, read, ...x); };
composer.addPass(new RenderPass(scene, camera)); composer.addPass(ao); composer.addPass(new OutputPass());
// Picture tuning after tone mapping: a little contrast and colour, like a phone or street camera.
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.17); c=mix(c,c*c*(3.-2.*c),.24); gl_FragColor=vec4(clamp(c,0.,1.),1.); }' })); composer.addPass(new SMAAPass());
function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, [.75, 1.1, 1.6][q])); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); ao.enabled = q === 2; camera.aspect = w / h; camera.fov = w < h ? 78 : 66; camera.updateProjectionMatrix(); pixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * renderer.getPixelRatio()); cloud.resize(); }
addEventListener('resize', resize); resize();

// The walker is a circle against wall segments, tree trunks and posts; walls are bucketed on a 4 m grid.
const grid = new Map(), key = (i, j) => i * 4096 + j, addWalls = list => { for (const s of list) { const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 2) + 1, seen = new Set(); for (let i = 0; i <= n; i++) { const x = s[0] + (s[2] - s[0]) * i / n, z = s[1] + (s[3] - s[1]) * i / n; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const k = key(Math.floor(x / 4) + a + 500, Math.floor(z / 4) + b + 500); if (!seen.has(k)) { seen.add(k); (grid.get(k) || grid.set(k, []).get(k)).push(s); } } } } }; addWalls(world.walls); homes.addWalls = addWalls;
const pgrid = new Map(); for (const p of world.posts) { const k = key(Math.floor(p[0] / 4) + 500, Math.floor(p[1] / 4) + 500); (pgrid.get(k) || pgrid.set(k, []).get(k)).push(p); }
// Floors, landings and stair flights inside the buildings. You stand on the highest one within a step of your feet.
const within = (r, x, z) => { const X = x - r.o[0], Y = -z - r.o[1], a = X * r.e[0] + Y * r.e[1], v = X * r.f[0] + Y * r.f[1]; return a >= r.a[0] && a <= r.a[1] && v >= r.v[0] && v <= r.v[1] ? v : null; }, inG = (x, z) => world.noGround.some(r => within(r, x, z) !== null);
function support(x, z, y) { let h = inG(x, z) ? -1e3 : groundAt(x, z), low = 1e3; for (const r of world.floors) { const v = within(r, x, z); if (v === null) continue; const k = r.h[0] + (r.h[1] - r.h[0]) * (v - r.v[0]) / (r.v[1] - r.v[0]); low = Math.min(low, k); if (k <= y + .55 && k > h) h = k; } return h > -999 ? h : low < 999 ? low : groundAt(x, z); }
function push(x, z, y = pl.y) { const R = inG(x, z) ? .2 : .32; for (let it = 0; it < 4; it++) { for (const [ax, az, bx, bz, top = 1e3, bot = -1e3] of grid.get(key(Math.floor(x / 4) + 500, Math.floor(z / 4) + 500)) || []) { if (y + .3 > top || y + 1.6 < bot) continue; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ox = x - ax - dx * t, oz = z - az - dz * t, d = Math.hypot(ox, oz); if (d < R && d > 1e-6) { x += ox / d * (R - d); z += oz / d * (R - d); } }
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const [px, pz, r] of pgrid.get(key(Math.floor(x / 4) + 500 + a, Math.floor(z / 4) + 500 + b)) || []) { const d = Math.hypot(x - px, z - pz), k = R + r; if (d < k && d > 1e-6) { x += (x - px) / d * (k - d); z += (z - pz) / d * (k - d); } } }
  return [Math.max(EXT[0] + 3, Math.min(EXT[2] - 3, x)), Math.max(-EXT[3] + 3, Math.min(-EXT[1] - 3, z))]; }
// True inside any building, so landing from the air never leaves the walker shut in.
function indoors(x, z) { const y = -z; if (inG(x, z)) return false; return SCENE.near.some(b => { let c = false; b.fp.forEach((p, i) => { const q = b.fp[(i + 1) % b.fp.length]; if (p[1] > y !== q[1] > y && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) c = !c; }); return c; }) || SCENE.village.some(b => { const X = x - b.o[0], Y = y - b.o[1], a = X * b.e[0] + Y * b.e[1], f = X * b.f[0] + Y * b.f[1]; return b.m.length ? b.m.some(m => a > m.u[0] && a < m.u[1] && f > m.v[0] && f < (m.lean?.v ?? m.v[1])) : a > 3.4 && a < 22.9 && f > 2.5 && f < 15.7; }); }
const ahead = () => { if (mode === 'walk' && playing) homes.need(pl.x, pl.z); };
const START = { x: -5.7, z: -25.3, yaw: -2.73 }, pl = { ...START, y: 0, fy: 0, pitch: 0, vx: 0, vz: 0, vy: 0, bob: 0 }, keys = {}, joy = { x: 0, y: 0 }; let playing = false, mode = 'walk', view = 'model', orbit = 3.5;
function step(dt) { ahead(); let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x; const l = Math.max(1, Math.hypot(f, s)), fast = keys.ShiftLeft || keys.ShiftRight, fly = mode === 'fly', home = !fly && inG(pl.x, pl.z), v = fly ? (fast ? 40 : 12) : home ? (fast ? 3.2 : 1.9) : (fast ? 6.5 : 2.7), sy = Math.sin(pl.yaw), cy = Math.cos(pl.yaw), cp = fly ? Math.cos(pl.pitch) : 1; f /= l; s /= l;
  const k = 1 - Math.exp(-dt * (fly ? 5 : 11)), tx = (-sy * f * cp + cy * s) * v, tz = (-cy * f * cp - sy * s) * v, ty = fly ? (Math.sin(pl.pitch) * f + (keys.KeyE || keys.Space ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * v : 0; pl.vx += (tx - pl.vx) * k; pl.vz += (tz - pl.vz) * k; pl.vy += (ty - pl.vy) * k;
  let x = pl.x + pl.vx * dt, z = pl.z + pl.vz * dt; if (fly) { pl.x = Math.max(-300, Math.min(330, x)); pl.z = Math.max(-300, Math.min(300, z)); pl.fy = Math.max(groundAt(pl.x, pl.z) + .6, Math.min(220, pl.fy + pl.vy * dt)); } else { [pl.x, pl.z] = push(x, z); pl.y += (support(pl.x, pl.z, pl.y) - pl.y) * (1 - Math.exp(-dt * 12)); pl.bob += Math.hypot(pl.vx, pl.vz) * dt * 2.3; } place(); }
function place() { camera.position.set(pl.x, mode === 'fly' ? pl.fy : pl.y + 1.62 + (calm ? 0 : Math.sin(pl.bob * 2) * .016), pl.z); camera.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ'); }
function overview() { const c = [22, 5, 6]; camera.position.set(c[0] + Math.sin(orbit) * 104, 78, c[2] + Math.cos(orbit) * 104); camera.lookAt(c[0] - 6, c[1], c[2]); }

function press(id, attr, v) { document.querySelectorAll(`#${id} [data-${attr}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === String(v))); }
const NOTES = { model: '', points: 'Every dot is a laser return measured from the air in April 2021, so walls show few dots. Roofs, paving and treetops take their colour from an August 2017 aerial photo; the rest is estimated.', splat: 'The same scan drawn as soft overlapping discs. Walls the plane could not see are filled in from the model.' };
async function setView(v) { view = v; press('views', 'v', v); $('paint').hidden = v === 'model'; $('fill').hidden = v !== 'splat'; $('times').hidden = v !== 'model'; $('note').textContent = NOTES[v]; if (v !== 'model') { await cloud.load(v === 'splat', p => { if (view !== 'model') $('note').textContent = p < 1 ? `Loading the scan, ${Math.round(p * 100)}%` : NOTES[view]; }); } }
function setMode(m) { if (m === 'fly' && mode !== 'fly') pl.fy = Math.max(pl.fy, camera.position.y + (playing && view !== 'model' ? 6 : 1)); if (m === 'walk' && mode === 'fly') { homes.need(pl.x, pl.z); pl.y = support(pl.x, pl.z, pl.fy - 1); pl.pitch *= .3; if (indoors(pl.x, pl.z)) Object.assign(pl, START); [pl.x, pl.z] = push(pl.x, pl.z); } mode = m; press('move', 'm', m); if (playing) place(); }
let fill = true; $('fill').setAttribute('aria-pressed', true);

const el = $('view'), look = (dx, dy, s) => { pl.yaw -= dx * s; pl.pitch = Math.max(-1.5, Math.min(1.5, pl.pitch - dy * s)); };
function start() { playing = true; document.body.classList.add('play'); if (mode === 'fly' && pl.fy < 3) pl.fy = 25; place(); if (!touch) try { el.requestPointerLock()?.catch?.(() => { }); } catch { } el.focus(); }
function pause() { playing = false; document.body.classList.remove('play'); for (const k in keys) keys[k] = 0; joy.x = joy.y = 0; }
$('go').addEventListener('click', start); // Shortcuts into a room: part of a building, home, floor, metres along and in, direction in degrees.
const ROOMS = { flat: ['635', 4, 0, 1.55, 3.4, -20], town: ['633_0', 1, 0, 4.55, .7, 118], hall: ['641_0', 0, 0, 4.3, 6.4, 97] };
$('inside').addEventListener('click', async e => { const k = e.target.closest('[data-in]'); if (!k) return; const [key, i, fl, s, t, g] = ROOMS[k.dataset.in], S = homes.blocks.find(b => b.key === key).homes[i], q = S.S.pen(null), y = S.ys[fl], P = (s, t) => q.P(s, y, t), a = g * Math.PI / 180, o = P(s, t), d = P(s + Math.cos(a), t + Math.sin(a)).sub(o), name = k.textContent; k.textContent = 'Opening…'; await new Promise(r => setTimeout(r, 30)); await homes.settle(o, 8); k.textContent = name; setView('model'); if (mode === 'fly') setMode('walk'); Object.assign(pl, { x: o.x, z: o.z, y, yaw: Math.atan2(-d.x, -d.z), pitch: -.06, vx: 0, vz: 0 }); start(); });
$('menu').addEventListener('click', () => { document.exitPointerLock?.(); pause(); });
for (const [id, a, fn] of [['views', 'v', setView], ['move', 'm', setMode], ['times', 't', setTime], ['season', 's', setSeason], ['paint', 'c', c => { cloud.paint(+c); press('paint', 'c', c); }]]) $(id).addEventListener('click', e => { const b = e.target.closest(`[data-${a}]`); if (b) fn(b.dataset[a]); });
$('fill').addEventListener('click', () => { fill = !fill; $('fill').setAttribute('aria-pressed', fill); });
let locked = false; document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === el; if (locked && !now) pause(); locked = now; });
addEventListener('keydown', e => { if (!playing) return; if (e.code === 'Escape') return pause(); keys[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); const v = { Digit1: 'model', Digit2: 'points', Digit3: 'splat' }[e.code]; if (v) setView(v); if (e.code === 'KeyF') setMode(mode === 'fly' ? 'walk' : 'fly'); }); addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
document.addEventListener('mousemove', e => { if (locked) look(e.movementX, e.movementY, .0021); });
const drag = new Map(); el.addEventListener('pointerdown', e => { if (playing && !touch && !locked) el.requestPointerLock?.()?.catch?.(() => { }); drag.set(e.pointerId, [e.clientX, e.clientY]); }); addEventListener('pointermove', e => { const d = drag.get(e.pointerId); if (!d || locked) return; if (playing) look(e.clientX - d[0], e.clientY - d[1], .0045); else orbit -= (e.clientX - d[0]) * .006; d[0] = e.clientX; d[1] = e.clientY; }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => drag.delete(e.pointerId));
const jb = $('joy'); let jid = null; const jm = e => { const r = jb.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); joy.x = x / l; joy.y = y / l; jb.firstElementChild.style.transform = `translate(${joy.x * 36}px,${joy.y * 36}px)`; };
jb.addEventListener('pointerdown', e => { jid = e.pointerId; jb.setPointerCapture(jid); jm(e); e.stopPropagation(); }); jb.addEventListener('pointermove', e => { if (e.pointerId === jid) jm(e); }); for (const t of ['pointerup', 'pointercancel']) jb.addEventListener(t, () => { jid = null; joy.x = joy.y = 0; jb.firstElementChild.style.transform = ''; });

// Shadows cover the area round the viewer, wider and coarser from high up.
const GLOW = { cloudy: .62, noon: .72, evening: .36 };
// Front doors swing open as you come up to them.
function doors(dt) { for (const d of world.doors) { d.g.visible = !d.block || d.block.open; if (!d.g.visible) continue; const near = mode === 'walk' && playing && Math.hypot(pl.x - d.x, pl.z - d.z) < 1.7 && Math.abs(pl.y - d.y) < 1.3 ? 1 : 0; d.open += (Math.max(near, d.hold || 0) - d.open) * (dt === .01 ? 1 : 1 - Math.exp(-dt * 6)); d.g.rotation.y = d.turn * d.open; } }
// Brightness where you stand and in the next few metres ahead, so a room seen from its window does not turn black.
function around(p) { let l = 0, n = 0; for (const d of [0, 2, 3.5]) { const v = homes.at(p.x - Math.sin(gaze) * d, p.y, p.z - Math.cos(gaze) * d); if (v) { l += Math.log(v); n++; } } return n ? Math.exp(l / n) : 0; }
const shade = { cell: '', n: 0 }; let eye = 1, gaze = 0; const spot = new THREE.Vector3(); function draw(dt) { camera.updateMatrixWorld(); const p = spot.setFromMatrixPosition(camera.matrixWorld), home = inG(p.x, p.z), rl = (gaze = yawOf(camera.matrixWorld), home) ? around(p) : 0, want = rl > 0 ? Math.min(9, Math.max(1, (GLOW[time] / rl) ** .72)) : 1 + (.4 - Math.min(.4, skyAt(p.x, p.y, p.z))) * 2.6;
  eye += (want - eye) * (dt === .01 ? 1 : 1 - Math.exp(-dt * 2.5)); renderer.toneMappingExposure = TIMES[time].exp * eye; homes.update(p, home, home ? 1 : time === 'evening' ? 2.6 : 1.2); doors(dt); wind.value += calm ? 0 : dt; sky.position.copy(p);
  if (view !== 'model') { cloud.render(camera, view, fill, skies.cloudy); return; }
  const high = p.y - groundAt(p.x, p.z) > 14, R = high ? 170 : home ? 17 : 52, g = high ? 40 : home ? 4 : vr.on ? 14 : 8, ahead = home ? 3 : 18, cx = high ? 20 : Math.round((p.x - Math.sin(gaze) * ahead) / g) * g, cz = high ? 0 : Math.round((p.z - Math.cos(gaze) * ahead) / g) * g, cell = [cx, cz, R, time].join();
  if (cell !== shade.cell) { const c = sun.shadow.camera; if (c.right !== R) { Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 520 }); c.updateProjectionMatrix(); sun.shadow.normalBias = high ? .3 : home ? .035 : .13; sun.shadow.bias = home ? -.00004 : -.0004; } sun.target.position.set(cx, 3, cz); sun.position.copy(sunDir).multiplyScalar(260).add(sun.target.position); renderer.shadowMap.needsUpdate = true; shade.cell = cell; }
  tufts.visible = !high; cull.update(); if (vr.on) renderer.render(scene, camera); else composer.render(dt); }
// In a headset the headset sets the pace, and the picture goes straight to its two screens.
const vr = new VR({ renderer, camera, rig, walk: { pl, push, support, inG, need: (x, z) => homes.need(x, z) } }); let vrLast = 0;
function vrFrame(t) { const raw = (t - vrLast) / 1000, dt = Math.min(.05, raw > 0 ? raw : .014); vrLast = t; if (!vr.on) return; vr.step(dt); vr.pace(raw); cull.detail = fine.value = vr.detail; const c = renderer.xr.getCamera().cameras[0]; if (c) pixel.value = 2 / (c.projectionMatrix.elements[5] * c.viewport.w); draw(dt); }
async function enterVR() { if (view !== 'model') setView('model'); if (mode === 'fly') setMode('walk'); renderer.setAnimationLoop(vrFrame); try { vr.most = quest ? .55 : 1; vr.detail = quest ? .45 : 1; homes.reach = quest ? .55 : 1; await vr.enter(); playing = true; document.body.classList.add('play'); } catch (e) { vr.left(); $('vrnote').textContent = 'The headset did not start VR. Allow it when the browser asks, then try again.'; console.warn(e); } }
vr.left = () => { renderer.setAnimationLoop(null); cull.detail = fine.value = homes.reach = 1; shade.cell = ''; pause(); resize(); place(); };
let last = 0, slow = 0; function frame(t) { requestAnimationFrame(frame); if (vr.on) return; const raw = t - last, dt = Math.min(.05, raw / 1000 || .016); last = t; if (document.hidden) return; if (playing) step(dt); else { orbit += calm ? 0 : dt * .03; overview(); } draw(dt); slow = Math.max(-90, slow + (raw > 30 ? 1 : -1)); if (slow > 90 && q > 0) { q--; slow = 0; resize(); } }

const baked = Promise.all([loadLight(), loadFurniture()]); await new Promise(done => { manager.onProgress = (_, n, all) => { $('go').textContent = `Loading ${Math.round(n / all * 100)}%`; }; manager.onLoad = done; manager.onError = u => console.warn('missing', u); });
await baked; manager.onProgress = manager.onLoad = () => { };
sun.layers.enable(MIRROR); // the bathroom mirrors draw this layer
// What the windows mirror: a picture of the surroundings taken from a few open spots, one per part of the village.
const SPOTS = [[-44, 33], [-55.9, 7.3], [-5.7, -25.3], [-8.1, 4.8], [23.5, -2], [27.8, 41.3], [58.5, 64.5], [70, 28]], panes = [], probes = SPOTS.map(() => null);
for (const m of [...world.group.children, ...homes.blocks.flatMap(b => b.shut.group.children)]) if (m.name === 'glass') { m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center; let k = 0, d = 1e9; SPOTS.forEach((s, i) => { const e = Math.hypot(s[0] - c.x, s[1] - c.z); if (e < d) { d = e; k = i; } }); if (d < 70) { m.material = panes[k] ||= windowGlass(); } }
lit(scene, [mats.pane]); function mirror() { if (touch || q < 2) return; const keep = [renderer.shadowMap.needsUpdate, tufts.visible]; tufts.visible = false; cull.off(); cull.on = false; const R = 170, c = sun.shadow.camera; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 520 }); c.updateProjectionMatrix(); sun.target.position.set(20, 3, 0); sun.position.copy(sunDir).multiplyScalar(260).add(sun.target.position); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
  SPOTS.forEach(([x, z], i) => { if (!panes[i]) return; const old = probes[i]; panes[i].envMap = null; probes[i] = pmrem.fromScene(scene, 0, .2, 1200, { size: 256, position: new THREE.Vector3(x, groundAt(x, z) + 2.4, z) }); panes[i].envMap = probes[i].texture; panes[i].envMapIntensity = 1.15; old?.dispose(); }); cull.on = true; tufts.visible = keep[1]; c.right = 0; shade.cell = ''; }
 setSeason('spring'); setTime('noon'); press('views', 'v', 'model'); press('move', 'm', 'walk'); press('paint', 'c', 0); [pl.x, pl.z] = push(pl.x, pl.z); pl.y = groundAt(pl.x, pl.z); overview(); ready = true; if (!shot) mirror(); $('go').disabled = false; document.querySelectorAll('[data-in]').forEach(b => b.disabled = false); $('go').textContent = 'Walk the village';
navigator.xr?.isSessionSupported('immersive-vr').then(ok => { if (!ok) return; $('vr').hidden = $('vrbox').hidden = false; if (quest) { $('vr').style.background = '#ffc73a'; $('go').style.background = '#fff'; } $('vr').addEventListener('click', enterVR); $('turning').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { vr.smooth = b.dataset.r === 'smooth'; press('turning', 'r', b.dataset.r); } }); }).catch(() => { });
window.level = { vr, enterVR, vrFrame, rig, cull, support, inG, homes, mirror, setSeason, TIMES, pl, camera, scene, world, model, draw, setTime, setView, setMode, place, overview, step, keys, push, indoors, cloud, renderer, start, set orbit(v) { orbit = v; } };
if (!shot) requestAnimationFrame(frame);
