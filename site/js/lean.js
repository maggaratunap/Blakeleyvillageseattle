// Branches grow along a wall, not through it. A map from above tells every point near a neighbouring building which way is out,
// how far the wall is and how high it goes; the shaders of wood and leaves press a crown together where it would reach the wall.
import * as THREE from 'three';
const X0 = -135, Z0 = -130, NX = 580, NZ = 500, C = .5, REACH = 8, HOUSES = [];
const map = { value: null }, area = { value: new THREE.Vector4(X0, Z0, 1 / (NX * C), 1 / (NZ * C)) };
// edges: [x, z, x2, z2, height of the wall]; the outline is closed
export function house(edges) { HOUSES.push(edges); }
export function survey() {
  const A = new Float32Array(NX * NZ * 4); for (let i = 0; i < NX * NZ; i++) { A[i * 4 + 1] = 1; A[i * 4 + 2] = 99; }
  for (const E of HOUSES) { const xs = E.map(e => e[0]), zs = E.map(e => e[1]), cl = (v, n) => Math.max(0, Math.min(n, v)), i0 = cl(Math.floor((Math.min(...xs) - REACH - X0) / C), NX), i1 = cl(Math.ceil((Math.max(...xs) + REACH - X0) / C), NX), j0 = cl(Math.floor((Math.min(...zs) - REACH - Z0) / C), NZ), j1 = cl(Math.ceil((Math.max(...zs) + REACH - Z0) / C), NZ);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = X0 + (i + .5) * C, z = Z0 + (j + .5) * C; let best = 1e9, bx = 0, bz = 0, top = 0, inn = false;
      for (const [ax, az, cx, cz, h] of E) { const ex = cx - ax, ez = cz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = x - ax - ex * t, dz = z - az - ez * t, d = dx * dx + dz * dz; if (d < best) { best = d; bx = dx; bz = dz; top = h; } if ((az > z) !== (cz > z) && x < (cx - ax) * (z - az) / (cz - az) + ax) inn = !inn; }
      const d = Math.sqrt(best), s = inn ? -1 : 1, k = (j * NX + i) * 4; if (d > REACH || s * d >= A[k + 2] || d < 1e-4) continue; A[k] = bx / d * s; A[k + 1] = bz / d * s; A[k + 2] = d * s; A[k + 3] = top; } }
  const H = new Uint16Array(A.length); for (let i = 0; i < A.length; i++) H[i] = THREE.DataUtils.toHalfFloat(A[i]);
  const t = map.value = new THREE.DataTexture(H, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; HOUSES.length = 0;
}
export const LEAN = `\nuniform sampler2D leanT; uniform vec4 leanE;
vec4 wallBy(vec2 p){ vec2 u=(p-leanE.xy)*leanE.zw; return u.x<0.||u.y<0.||u.x>1.||u.y>1.?vec4(0.,1.,99.,0.):textureLod(leanT,u,0.); }
float gone=0.; // leaves that would sit deep in the wall are left out, else they pile up on it
// W: a point of the tree, o: its foot. Points closer to the wall than the trunk move together in the room that is left.
vec3 lean(vec3 W,vec2 o){ float D=wallBy(o).z; if(D<.3||D>7.) return vec3(0.); vec4 a=wallBy(W.xz); float m=min(D,2.4), g=min(.3,m*.4); if(a.z>=m) return vec3(0.); gone=a.z<-.7&&W.y<a.w+.5?1.:0.;
  return vec3(a.x,0.,a.y)*(g+(m-g)*exp((a.z-m)/(m-g))-a.z)*smoothstep(a.w+1.6,a.w+.1,W.y); }\n`;
// The same for a point given in the tree's own measure.
export const LEANED = `\n#ifdef USE_INSTANCING\n{ mat3 M=mat3(instanceMatrix); transformed+=lean((instanceMatrix*vec4(transformed,1.)).xyz,instanceMatrix[3].xz)*M/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2])); }\n#endif\n`;
export const leans = s => { s.uniforms.leanT = map; s.uniforms.leanE = area; };
