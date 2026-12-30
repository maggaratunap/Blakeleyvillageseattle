// What years of Seattle weather do to a building: faded paint, single boards of another tone, dirt washed down in streaks and splashed up from the ground, green on the
// north side, paint that flakes, moss on the roofs, rust. All made up by rule (height above the ground, side of the building), not taken from the real walls. Picture: tools/wear.py.
import * as THREE from 'three';
import { EXT, wearT } from './kit.js';
import { TERRAIN } from '../data/scene.js';
import { heights } from './turf.js';
import { LITE } from './lite.js';
import { AO } from '../data/ao.js';
import { pixels } from './light.js';
let U = null;
// The contact shade (ao.py): a block of air round the village in 1/3 m cells; each says how much of its surroundings the nearest wall, step or eave can see.
const aoT = { value: null }, aoO = { value: new THREE.Vector4(...AO.o, 1 / AO.c) }, aoN = { value: new THREE.Vector3(...AO.n) };
export async function loadAge() { const [X, Y, Z] = AO.n, s = await pixels('tex/ao.webp'), d = new Uint8Array(X * Y * Z), W = X * AO.cols; for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0, a = (((y / AO.cols | 0) * Z + z) * W + (y % AO.cols) * X) * 4, b = (z * Y + y) * X; x < X; x++, a += 4) d[b++] = s[a];
  const t = aoT.value = new THREE.Data3DTexture(d, X, Y, Z); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
const HEAD = '#include <common>\nvarying vec4 vAge;', COLOR = kind => `{ // age
  vec3 W=vAge.xyz, N=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz), tx=abs(N.y)>.96?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)), ty=cross(N,tx), c=diffuseColor.rgb; vec2 p=vec2(dot(W,tx),dot(W,ty));
  vec3 a=texture2D(wearT,p*.25).rgb, b=${LITE ? 'a.gbr' : 'texture2D(wearT,p*.083+vec2(.31,.17)).rgb'}; float wall=1.-smoothstep(.3,.75,abs(N.y)), h=max(vAge.w,0.), north=smoothstep(-.1,.7,-N.z), sun=smoothstep(-.2,.8,N.z), l=dot(c,vec3(.3,.6,.1)), foot=exp(-h/.5)*wall;
${{
  1: `float id=floor(W.y/.225), seg=floor(p.x/3.6+fract(id*.618)*3.), hb=fract(sin(id*12.99+seg*78.23)*43758.5); c*=.89+.17*hb; c*=.91+.16*b.r; c=mix(c,vec3(l)*1.14+.012,(.08+.36*b.r)*(.5+.5*sun));`,
  2: 'c*=.88+.18*b.r; c=mix(c,vec3(l)*1.1+.008,.20*b.r*(.4+.6*sun));',
  3: 'c=mix(c,vec3(l)*1.05,.40*b.r); c*=.86+.22*a.r;',
  4: 'c*=.78+.18*a.r+.22*b.r;',
  6: 'c*=.84+.26*b.r; float moss=smoothstep(.60,.92,b.r*.62+a.b*.48)*(.30+.55*north); c=mix(c,vec3(.085,.110,.034)*(.6+.8*a.r),moss*.72);',
  7: 'float rust=smoothstep(.93,1.02,a.b+.14*b.r); c=mix(c,vec3(.21,.085,.032),rust*.55); c*=.88+.16*a.r;' }[kind]}
  c*=1.-${{ 1: '.36', 2: '.30', 3: '.3', 4: '.52', 6: '.4', 7: '.2' }[kind]}*min(1.,a.g*(.55+.8*b.r)+b.g*.5)*${kind === 6 ? '1.' : 'wall'};
  c=mix(c,vec3(.115,.092,.062),min(.75,foot*(.35+1.1*a.r)*.85)); c=mix(c,vec3(.080,.100,.042),north*wall*smoothstep(.45,.85,b.r)*exp(-h/2.6)*.62);
${kind < 4 ? `  float th=${kind === 1 ? '.975' : '.99'}-.13*exp(-h/.45)-.04*b.r-.025*sun, f=${LITE ? 'a.b*.8+a.g*.2-.03' : 'texture2D(wearT,p*vec2(.62,.95)+.37).b*.5+a.b*.5'}, chip=smoothstep(th,th+.025,f)*step(.03,l); c*=1.-.22*smoothstep(th-.05,th,f)*(1.-chip)*step(.03,l); c=mix(c,vec3(.25,.215,.175)*(.65+.6*a.r),chip*.7);` : ''}
  vec3 g=(W+N*.36-aoO.xyz)*aoO.w/aoN; if(all(greaterThan(g,vec3(0.)))&&all(lessThan(g,vec3(1.)))) ageO=texture(aoT,g).r; ageO=clamp((ageO-.06)/.88,.12,1.); diffuseColor.rgb=c; }
#include <roughnessmap_fragment>`;
export function age(s, kind) { U ||= { wearT, ageH: { value: heights() }, aoT, aoO, aoN, ageE: { value: new THREE.Vector4(EXT[0], EXT[3], TERRAIN.w, TERRAIN.h) } }; Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', HEAD + ' uniform sampler2D ageH; uniform vec4 ageE;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 w=vec4(transformed,1.); vec3 n=objectNormal;\n#ifdef USE_INSTANCING\nw=instanceMatrix*w; n=mat3(instanceMatrix)*n;\n#endif\nw=modelMatrix*w; n=normalize(mat3(modelMatrix)*n); vec2 g=w.xz+n.xz*.9; vAge=vec4(w.xyz,w.y-texelFetch(ageH,ivec2(clamp(vec2(g.x-ageE.x,g.y+ageE.y)+.5,vec2(0.),ageE.zw-1.)),0).r); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD + ' uniform sampler2D wearT; uniform mediump sampler3D aoT; uniform vec4 aoO; uniform vec3 aoN; float ageO=1.;').replace('#include <roughnessmap_fragment>', COLOR(kind)).replace('#include <aomap_fragment>', `#include <aomap_fragment>
 reflectedLight.indirectDiffuse*=ageO; reflectedLight.indirectSpecular*=ageO; reflectedLight.directDiffuse*=.55+.45*ageO;`); }
