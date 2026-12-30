// Small plants on the ground: grass, clover, dandelions, dry leaves and ferns, as pictures on upright cards (tools/tufts.py). They stand in a square around the walker
// and are placed on the graphics card, which reads what grows where from the ground plan: mown lawn, longer grass along edges and around trunks, litter and ferns in the bark beds.
import * as THREE from 'three';
import { SCENE, TERRAIN } from '../data/scene.js';
import { EXT, cellHeight, image, wind, rnd, range, reseed, V, THROUGH } from './kit.js';
import { LITE } from './lite.js';
import { pixels } from './light.js';

// How near the next trunk is (red, nothing at 2 m) and the next shrub (green, nothing at 1 m), four points a metre. The ground gets its soil, shade and litter from it.
const NEAR = { value: null }, PX = 4;
export function nearby(trunks, shrubs) { const W = Math.round((EXT[2] - EXT[0]) * PX), H = Math.round((EXT[3] - EXT[1]) * PX), d = new Uint8Array(W * H * 4);
  const dab = (x, z, r, far, k) => { const cx = (x - EXT[0]) * PX, cy = (-z - EXT[1]) * PX, m = (r + far) * PX; for (let j = Math.max(0, Math.floor(cy - m)); j <= Math.min(H - 1, cy + m); j++) for (let i = Math.max(0, Math.floor(cx - m)); i <= Math.min(W - 1, cx + m); i++) { const v = 255 * (1 - Math.max(0, Math.hypot(i + .5 - cx, j + .5 - cy) / PX - r) / far), a = (j * W + i) * 4 + k; if (v > d[a]) d[a] = v; } };
  for (const [x, z, r] of trunks) dab(x, z, r, 2, 0); for (const [x, z, r] of shrubs) dab(x, z, r, 1, 1);
  // Blue: the dark under a parked car, fading out half a metre beside it.
  for (const [x, y, th, len] of SCENE.cars) { const c = Math.cos(th), s = Math.sin(th), hl = Math.max(1.7, len / 2 - .35), cx = (x - EXT[0]) * PX, cy = (y - EXT[1]) * PX, m = (hl + 1.6) * PX; for (let j = Math.max(0, Math.floor(cy - m)); j <= Math.min(H - 1, cy + m); j++) for (let i = Math.max(0, Math.floor(cx - m)); i <= Math.min(W - 1, cx + m); i++) { const X = (i + .5 - cx) / PX, Y = (j + .5 - cy) / PX, u = Math.max(0, Math.abs(X * c + Y * s) - hl), v = Math.max(0, Math.abs(-X * s + Y * c) - .62), q = Math.max(0, 1 - Math.hypot(u, v) / .75), a = (j * W + i) * 4 + 2; d[a] = Math.max(d[a], 255 * q); } }
  const t = NEAR.value = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  // Alpha: the contact shade beside walls, steps and fences (ao.py). North is at the top of that picture and at the end of this one.
  for (let i = 3; i < d.length; i += 4) d[i] = 255; pixels('tex/ao_g.webp').then(s => { for (let j = 0; j < H; j++) for (let i = 0, a = j * W * 4 + 3, b = (H - 1 - j) * W * 4; i < W; i++, a += 4, b += 4) d[a] = s[b]; t.needsUpdate = true; }); }
export { NEAR };
let ground = null; export const heights = () => ground ||= (() => { const w = TERRAIN.w, h = TERRAIN.h, H = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = cellHeight(i, j); const t = new THREE.DataTexture(H, w, h, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; })();

// Cells of the picture: 0, 1 lawn; 2, 3 long grass; 4 clover; 5 dandelion; 6 fern; 7 dry leaves.
const WHERE = `
      float fall=leafy, bloom=1.-max(cold,leafy); vec2 mu=vec2((q.x-ex.x)/(ex.z-ex.x),(-q.y-ex.y)/(ex.w-ex.y)); vec3 mk=textureLod(tM,mu,0.).rgb, mb=textureLod(tM,mu,3.6).rgb; vec4 nr=textureLod(tN,mu,0.); float td=(1.-nr.r)*2., paved=max(mk.r,mk.g), a=fract(seat.w*7.31), b=fract(seat.w*31.7+seat.z*3.), cell=a<.5?0.:1., wide=.27, high=.125, sc=step(paved,.32);
#ifdef FERN
      cell=6.; wide=high=.62+.34*seat.z; sc*=step(.62,mk.b)*step(.42,n2(q*.13+60.))*max(step(.12,nr.g)*step(nr.g,.62),step(.35,td)*step(td,1.5));
#else
      if(mk.b<.42){ float edge=smoothstep(.05,.40,max(max(mb.r,mb.g),mb.b)-.05), by=smoothstep(.75,.0,td), weed=n2(q*.34+20.), lush=n2(q*.8+5.); high*=.72+.6*lush;
        if(b<edge*.13+by*.6+.010){ cell=a<.6||cold>.5?2.:3.; wide=.34; high=mix(.17,.30,max(by,seat.z*.8)); }
        else if(weed>.62&&a>.45&&cold<.5){ cell=4.; wide=.24; high=.17; }
        else if(bloom>.5&&b>.975){ cell=5.; wide=.26; high=.24; }
        else if(b>1.-fall*.05-.10*smoothstep(1.9,.4,td)){ cell=7.; wide=high=.55; }
        sc*=1.-bareAt(q)*.85; }
      else { float by=smoothstep(.6,.0,td); if(b<.008+by*.45+smoothstep(.55,.9,nr.g)*.12){ cell=2.; wide=.28; high=.12+.17*seat.z; } else if(b>1.-fall*.22-.22*max(smoothstep(1.9,.2,td),smoothstep(.0,.5,nr.g))){ cell=7.; wide=high=.62; } else sc=0.; }
      sc*=smoothstep(.0,.04,td)*(.8+.45*seat.z);
#endif
`;
function card(mask, tH, pits, S, fern) { const map = image('tufts_c.webp'), slopes = image('tufts_n.webp', false); for (const t of [map, slopes]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .85, alphaTest: .36, depthWrite: !!fern || LITE || matchMedia('(pointer:coarse)').matches }); // on a computer the corner shading reads the depth and would turn low cards into dark specks
  if (fern) m.defines = { ...m.defines, FERN: 1 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { tM: { value: mask }, tH: { value: tH }, tN: NEAR, ex: { value: new THREE.Vector4(...EXT) }, t: wind, leafy: card.leafy, cold: card.cold, ...pits, slopes: { value: slopes } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 seat, lean; uniform sampler2D tM, tH, tN; uniform vec4 ex, pitA[24], pitB[24]; uniform float t, leafy, cold; varying vec3 vG; varying float vH;
      ${LITE ? card.hash.replace(/float n2\(.*$/s, 'uniform mediump sampler2D n2T; float n2(vec2 p){ vec2 i=floor(p), f=p-i; return textureLod(n2T,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }') : card.hash}
      ${card.lawn}
      float hgt(vec2 q){ vec2 a=vec2(q.x-ex.x,q.y+ex.w); ivec2 i=ivec2(floor(a)); vec2 f=fract(a); return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y); }`)
      .replace('#include <uv_vertex>', '').replace('#include <begin_vertex>', `const float S=${S.toFixed(1)}; vec2 o=seat.xy*S, c=cameraPosition.xz, q=o+S*floor((c-o)/S+.5); float d=length(q-c);
      vec3 transformed=vec3(0.,-1e4,0.); vG=vec3(0.); vH=0.; vMapUv=vec2(0.); if(d<S*.5){ ${WHERE}
      sc*=smoothstep(S*.5,S*.36,d); for(int i=0;i<24;i++){ vec2 e=q-pitA[i].xy; if(abs(dot(e,pitB[i].xy))<pitA[i].z+.12&&abs(dot(e,pitB[i].zw))<pitA[i].w+.12) sc=0.; }
      if(sc>.01){ float an=seat.w*6.283; vec3 b3=position*vec3(wide,high,wide)*sc;
        #ifndef FERN
        // each card leans, so that it also shows its face to someone looking down; litter lies flat
        { bool flat_=cell==7.; float k=flat_?1.54:cell==2.||cell==3.?lean.z*.45:lean.z*(.75+.5*seat.z); an+=flat_?lean.w*.2:lean.w; float y=b3.y-(flat_?.5*high:0.); b3.z=y*sin(k); b3.y=y*cos(k)+(flat_?.022+.012*lean.w:0.); q+=(cell<2.||cell==4.?lean.xy*.30:flat_?lean.xy*.12:vec2(0.)); }
        #endif
        float ca=cos(an), sa=sin(an); if(cell!=7.) b3.xz+=position.y*position.y*high*.14*vec2(sin(t*1.7+q.x*.9+q.y*.4),cos(t*1.3+q.y*.8)); vec2 w=q+vec2(b3.x*ca-b3.z*sa,b3.x*sa+b3.z*ca); transformed=vec3(w.x,hgt(w)-.012+b3.y,w.y);
        vH=uv.y; vMapUv=vec2((mod(cell,4.)+.006+uv.x*.988)*.25,(cell<4.?.5:0.)+(.004+uv.y*.992)*.5);
        #ifdef FERN
        vG=vec3(.062,.098,.030)*(.8+.45*seat.z)*(1.-.25*cold);
        #else
        vG=(cell==7.?vec3(.115,.105,.05):lawnTone(q,cell==4.?cold*.4:cold)*(cell==4.||cell==5.?vec3(.72,.92,.8):cell>1.?vec3(1.18,1.12,1.05):vec3(1.2)))*(.85+.3*a)*(.35+.65*nr.a);
        #endif
      } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying float vH; uniform sampler2D slopes;')
      .replace('#include <map_fragment>', `{ vec4 px=texture2D(map,vMapUv); vec2 g=vMapUv*vec2(textureSize(map,0)); float lod=.5*log2(max(dot(dFdx(g),dFdx(g)),dot(dFdy(g),dFdy(g)))); px.a*=1.+max(0.,lod)*.30; vec3 c=px.rgb/.150; float own=max(smoothstep(1.35,1.7,c.r/max(c.g,.01)),smoothstep(.86,1.,c.b/max(c.g,.01))); diffuseColor=vec4(mix(vG*c,px.rgb*.85,own)*mix(.78,1.28,vH),px.a); }`)
      // the light falls on them as on the ground below, with each blade's own slope played over it
      .replace('#include <normal_fragment_begin>', `vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); ${LITE ? '' : `{ vec3 dp1=dFdx(vViewPosition), dp2=dFdy(vViewPosition), F=normalize(cross(dp1,dp2)); vec2 d1=dFdx(vMapUv), d2=dFdy(vMapUv); vec3 a2=cross(dp2,F), a1=cross(F,dp1), T=a2*d1.x+a1*d2.x, B=a2*d1.y+a1*d2.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec3 m=texture2D(slopes,vMapUv).xyz*2.-1., L=normalize(mat3(-T*k,-B*k,F)*m); if(dot(L,normal)<0.) L=-L; normal=normalize(normal+L*.8); }`} vec3 nonPerturbedNormal=normal;`).replace('#include <normal_fragment_maps>', '').replace('#include <lights_fragment_end>', THROUGH('(.45+.9*vH)')); };
  m.customProgramCacheKey = () => 'turf' + !!fern; return m; }
// Two leaning cards; or a rosette of arching fronds.
function cross() { const p = [], u = [], ix = [], lean = []; for (const l of [[.4, .1, 1, 0], [-.4, -.15, -.8, 1.9]]) { const b = p.length / 3; for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(e * .5, y, 0); u.push(e / 2 + .5, y); lean.push(...l); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } return [p, u, ix, lean]; }
function rosette(n, k) { const p = [], u = [], ix = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + range(-.2, .2), rise = range(.45, 1.3), L = range(.8, 1.1), o = V(Math.cos(a), 0, Math.sin(a)), b = p.length / 3; let x = .03, y = .02, g = rise; for (let j = 0; j <= k; j++) { const t = j / k; for (const e of [-1, 1]) { const w = .33 * L; p.push(o.x * x - o.z * e * w, y - .06 * t, o.z * x + o.x * e * w); u.push(e / 2 + .5, t); } x += Math.cos(g) * L / k; y += Math.sin(g) * L / k; g -= 1.5 / k; if (j < k) { const q = b + j * 2; ix.push(q, q + 1, q + 3, q, q + 3, q + 2); } } } return [p, u, ix]; }
// hash, lawn: the colour of the lawn, as the ground has it (site.js); leafy, cold: the season.
export function turf(mask, pits, { hash, lawn, leafy, cold }, touch) { Object.assign(card, { hash, lawn, leafy, cold }); reseed(77); const M = new THREE.Group(), tH = heights(), all = []; let was = 1; M.userData.share = f => { f = Math.min(1, Math.round(f * 8) / 8); if (f !== was) { was = f; for (const [g, n] of all) g.instanceCount = Math.round(n * f); } };
  const patch = (shape, S, N, K, fern) => { const [p, u, ix, lean] = shape, L = lean && new THREE.Float32BufferAttribute(lean, 4), P = new THREE.Float32BufferAttribute(p, 3), U = new THREE.Float32BufferAttribute(u, 2), mat = card(mask, tH, pits, S, fern), tiles = Array.from({ length: K * K }, () => []), side = Math.ceil(Math.sqrt(N)); for (let i = 0; i < N; i++) { const x = (i % side + rnd()) / side, y = ((i / side | 0) + rnd()) / side; tiles[Math.min(K - 1, y * K | 0) * K + Math.min(K - 1, x * K | 0)].push([x, y, rnd(), rnd()]); }
    tiles.forEach((t, i) => { if (!t.length) return; const l = t.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).flatMap(v => v[1]); // in no order, so that a share of them still covers the ground
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', P); g.setAttribute('uv', U); g.setAttribute('normal', P); g.setIndex(ix); if (L) g.setAttribute('lean', L); g.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(l), 4)); g.instanceCount = l.length / 4; all.push([g, l.length / 4]); const o = new THREE.Mesh(g, mat); o.name = 'tufts'; o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 4; o.userData = { x: i % K * S / K, z: (i / K | 0) * S / K, w: S / K, side: S }; M.add(o); }); };
  const [S, N, F] = LITE ? [15, 3000, 110] : touch ? [24, 15000, 340] : [36, 34000, 600]; patch(cross(), S, N, LITE ? 2 : 6); patch(rosette(LITE ? 9 : 14, LITE ? 2 : 4), LITE ? 24 : 44, F, LITE ? 1 : 4, true); return M; }
