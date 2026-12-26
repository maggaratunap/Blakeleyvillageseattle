// Downloaded CC0 car models (Mint), placed as instances. They face +z.
import * as THREE from 'three';
import { image } from './kit.js';
import { P as cars } from './props_cars.js';
export const CARS = cars, SHAPE = {}, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export function propShape(name) {
  return SHAPE[name] ||= cars[name].map(part => {
    const g = new THREE.BufferGeometry(), u16 = new Uint16Array(raw(part.p)), n = u16.length / 3, p = new Float32Array(n * 3), q = raw(part.i);
    for (let i = 0; i < p.length; i++) p[i] = part.lo[i % 3] + u16[i] / 65535 * part.sz[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(raw(part.q)), v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(raw(part.u)), 2));
    g.setIndex(new THREE.BufferAttribute(n >= 65536 ? new Uint32Array(q) : new Uint16Array(q), 1)); const t = image(`p_${part.t}_r.webp`, false);
    return { geo: g, mat: new THREE.MeshPhysicalMaterial({ map: image(`p_${part.t}_c.webp`), normalMap: part.n ? image(`p_${part.t}_n.webp`, false) : null, roughnessMap: part.r ? t : null, metalnessMap: part.r ? t : null, metalness: .6, roughness: 1, clearcoat: .6, clearcoatRoughness: .12 }) };
  });
}
