// The light of an hour: sun, sky, haze and exposure for a season, a clock hour and the weather, and the sky dome that shows it.
import * as THREE from 'three';
import { sunAt, sunHours, UP } from './clock.js';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
// Clear sky by the height of the sun: overhead, at the horizon, and the glow round the sun (linear colour).
const SKY = [[-14, [.013, .020, .040], [.024, .032, .052], [0, 0, 0]], [-7, [.022, .034, .075], [.075, .070, .100], [.10, .045, .03]], [-2, [.050, .082, .18], [.30, .22, .20], [.55, .24, .09]], [2, [.085, .14, .29], [.50, .38, .30], [1.1, .52, .19]], [8, [.11, .19, .40], [.56, .52, .47], [1.0, .68, .38]], [18, [.115, .215, .47], [.55, .63, .72], [.8, .72, .55]], [40, [.11, .22, .52], [.52, .66, .84], [.62, .62, .56]], [70, [.10, .21, .52], [.50, .66, .86], [.6, .6, .56]]];
const at = el => { let i = 0; while (i < SKY.length - 2 && el > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = Math.max(0, Math.min(1, (el - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(k => mix(a[k], b[k], t)); };
const BLUE = { spring: .85, summer: 1, autumn: .85, winter: .8 };
export const WEATHER = ['clear', 'cloudy', 'rain', 'snow'];
// weather: 'snow' is an overcast sky with snow; white: snow lies, under whatever sky
export function look(season, hour, weather, white = weather === 'snow') {
  const { el, az } = sunAt(season, hour), [zen, hor, glow] = at(el), over = weather !== 'clear', air = 1 / (Math.sin(Math.max(el, .2) * Math.PI / 180) + .50572 * (Math.max(el, .2) + 6.07995) ** -1.6364), day = sm(-8, 14, el);
  // Air takes blue out of low sunlight first.
  const sunny = [.055, .112, .225].map((k, i) => [1, .93, .83][i] * Math.exp(-k * (air - 1.2))), up = el > UP, part = { clear: 1, cloudy: .2, rain: 0, snow: .03 }[weather];
  let sun = up ? sunny.map(v => v * 3.35 * part) : [0, 0, 0], dir = [Math.max(el, 3), az]; const moon = !up && el < -5 && weather === 'clear'; if (moon) { sun = [.085, .11, .165]; dir = [42, 200]; }
  if (white && up && !over) sun = mix(sun, [1, 1, 1].map(k => k * lum(sun)), .6); // snow in low sun would otherwise look like custard
  // An overcast sky is gray and even, brighter overhead; rain clouds are darker.
  const gray = lum(mix(zen, hor, .5)) * { clear: 0, cloudy: 1.32, rain: .84, snow: 1.14 }[weather], g = v => v.map(k => k * gray), cz = over ? g([.96, 1, 1.06]) : zen, ch = over ? g([.80, .83, .87]) : hor;
  const cloudSun = mix(sunny, [1, 1, 1], .25).map(v => v * sm(-6, 6, el)), cloud = zen.map((v, i) => v * .55 + hor[i] * .45 + cloudSun[i] * .62 * sm(-5, 12, el) + glow[i] * .16 * (1 - sm(4, 20, el)));
  const s = { el, az, dir, sun, zen: cz, hor: ch, glow: over ? glow.map(v => v * { cloudy: .35, rain: 0, snow: .08 }[weather]) : glow, cloud, over: over ? 1 : 0, stars: over ? 0 : 1 - sm(-11, -4, el), up, moon };
  // Average over the upper half of the sky, as the light bake expects it.
  s.sky = [0, 1, 2].map(i => over ? cz[i] * .62 + ch[i] * .38 : (cz[i] * .5 + ch[i] * .5) * .72 + cloud[i] * .28 + glow[i] * .035);
  // Lamps come on around sunset, a little earlier under dark clouds. The eye opens for the dark, but not all the way.
  s.fill = over || !up ? 1 : 1 - .42 * sm(0, 12, el); // On a clear day shade is far darker than sunlight; a camera and the eye both show it so.
  s.night = 1 - sm(-1, over ? 9 : 5, el); const E = lum(s.sky) * 3.1 * s.fill + lum(s.sun) * .42 * Math.max(.35, Math.sin(Math.max(2, el) * Math.PI / 180)); s.exp = Math.min(2.7, 1.95 * (E / .9) ** -.62); if (over) s.exp *= { cloudy: 1.02, rain: .9, snow: 1.04 }[weather]; s.day = day; if (white && !over) s.exp *= 1 - .14 * sm(0, 10, el); // snow in the sun throws much light about, and the eye closes a little
  // What the eye sees of a clear sky is a deeper blue than the light it gives, most of all in summer, when there are fewer clouds too.
  const blue = over ? 0 : sm(1, 18, el) * BLUE[season]; s.zenSeen = mix(cz, [.024, .105, .54], blue); s.horSeen = mix(ch, [.17, .40, .90], blue);
  // Sunlight and skylight on the clouds. Just after sunset they still catch the last red light from below the horizon.
  const dusk = !over && !up && !moon ? sm(-6, .6, el) : 0; s.cSun = [0, 1, 2].map(i => s.sun[i] * (moon ? .5 : .42) + [.52, .21, .09][i] * dusk); s.cSky = [0, 1, 2].map(i => (zen[i] + hor[i]) * .5);
  s.fog = mix(ch, cz, .25).map(v => v * (over ? 1 : .9)); s.haze = { clear: .0011, cloudy: .0015, rain: .0036, snow: .0070 }[weather]; if (white && !over) s.haze = .0020; // Thin haze over distance (see light.js): how much per metre near the ground, its colour, and how it lights up round the sun. It is thickest while the sun is low.
  s.veil = over || !up ? .0004 : .0008 + .0010 * (1 - sm(4, 38, el)); s.veilC = mix(s.fog, s.horSeen, .4).map(v => v * (over ? 1 : .82)); s.veilS = s.sun.map((v, i) => over || !up ? 0 : v * .34 + s.glow[i] * .30); s.ground = [.20, .195, .155].map((v, i) => v * (s.sky[i] + s.sun[i] * Math.max(0, Math.sin(el * Math.PI / 180)) / Math.PI)); return s;
}
// The clouds were worked out beforehand (tools/cloud.c, sky.py): a picture for every daylight hour, holding how much cloud there is, how much sunlight comes out of it toward us and how much light of the sky.
// The page colours them for the hour. On the highest graphics level volume.js draws the same clouds anew all the time, and they drift.
export const CLOUDS = `uniform sampler2D cloudT, volA, volB; uniform float vol, volMix; uniform vec3 volDa, volDb;
  vec3 cloudAt(vec3 v){ float e=pow(clamp(asin(clamp(v.y,0.,1.))/1.5707963,0.,1.),.6666667), u=fract(atan(v.x,-v.z)/6.2831853+.5); vec2 h=vec2(clamp(u*.5,.0003,.4997),(1024.+clamp(e*512.,.6,511.4))/1536.); float op=textureLod(cloudT,vec2(u,clamp(e*1024.,.6,1023.4)/1536.),0.).r, l=textureLod(cloudT,h,0.).r; return vec3(op,l*l*3.,textureLod(cloudT,h+vec2(.5,0.),0.).r); }
  vec4 volAt(sampler2D t,vec3 v,vec3 d){ vec3 q=normalize(v*(1700./max(v.y,.03))+d); q=normalize(mix(v,q,smoothstep(.03,.12,v.y))); return textureLod(t,vec2(atan(q.x,-q.z)/6.2831853+.5,pow(clamp(asin(clamp(q.y,0.,1.))/1.5707963,0.,1.),.6666667)),0.); }
  vec3 clouds(vec3 v){ if(vol<.5) return cloudAt(v); vec4 a=mix(volAt(volA,v,volDa),volAt(volB,v,volDb),volMix); return vec3(a.r,a.gb/max(a.r,1e-3)); }`;
export const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { cloudT: { value: null }, volA: { value: null }, volB: { value: null }, vol: { value: 0 }, volMix: { value: 0 }, volDa: { value: new THREE.Vector3() }, volDb: { value: new THREE.Vector3() }, zen: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() }, zenSeen: { value: new THREE.Vector3() }, horSeen: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, cloud: { value: new THREE.Vector3() }, cSun: { value: new THREE.Vector3() }, cSky: { value: new THREE.Vector3() }, low: { value: new THREE.Vector3() }, sunC: { value: new THREE.Vector3() }, S: { value: new THREE.Vector3(0, 1, 0) }, over: { value: 0 }, stars: { value: 0 }, moon: { value: 0 }, bare: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 zen,hor,zenSeen,horSeen,glow,cSun,cSky,low,sunC,S; uniform float over,stars,moon,bare; ${CLOUDS}
  float hs(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){ vec3 v=normalize(d); float y=max(v.y,0.), c=dot(v,S), a=max(c,0.); vec3 t=clouds(v);
    float side=mix(1.,.78+.22*c,smoothstep(.35,.0,S.y)); vec3 o=(bare>.5?mix(hor,zen,pow(y,.42)):mix(horSeen,zenSeen,pow(y,.42)))*side;
    if(over>.5){ o=mix(hor,zen,smoothstep(0.,.7,y))*(1.+1.1*(t.r-.5)*smoothstep(.0,.08,y))+glow*(.25*pow(a,6.)+.7*pow(a,40.)); }
    else { float near=smoothstep(.0,.5,1.-y); o+=glow*(.10*pow(a,4.)*near+.22*pow(a,14.)+.55*pow(a,160.)); float k=t.r*smoothstep(.0,.03,v.y);
      vec3 st=vec3(0.); if(stars>.01){ vec3 p=v*190., i=floor(p); float h=hs(i); vec3 q=fract(p)-.5; st=vec3(.75,.85,1.)*step(.9965,h)*smoothstep(.28,.02,length(q))*(.25+hs(i+7.)*1.1)*smoothstep(.02,.25,v.y)*stars; }
      if(bare<.5){ if(moon>.5){ float m=smoothstep(.99985,.9999,c); o=mix(o,vec3(.85,.88,.9)*(.8+.2*hs(floor(v*300.))),m); o+=vec3(.05,.065,.09)*pow(a,220.); } else o+=sunC*(8.*smoothstep(.99982,.99992,c)+.5*pow(a,900.)); }
      o=mix(o+st,cSun*t.g+cSky*t.b+glow*.10*pow(a,8.),k); }
    o*=1.+(hs(floor(vec3(gl_FragCoord.xy,3.)))-.5)*.008; // a trace of grain keeps the smooth blue from showing steps
    gl_FragColor=vec4(mix(o,low,smoothstep(.05,-.03,v.y)*.85),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
// Which picture belongs to an hour: file and place in it. Before sunrise and after sunset the clouds of the nearest hour stay, lit by the glow alone.
const files = new Map(), part = name => files.get(name) || files.set(name, fetch(`data/${name}.bin`).then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then(b => { const v = new DataView(b), n = v.getUint32(0, true); let at = 4 + 4 * n; return Array.from({ length: n }, (_, i) => { const k = v.getUint32(4 + 4 * i, true), o = new Blob([new Uint8Array(b, at, k)], { type: 'image/webp' }); at += k; return o; }); }).catch(e => { files.delete(name); throw e; })).get(name);
export function skyFile(s, season, hour, weather) { if (weather !== 'clear') return ['sky_rest', { cloudy: 1, rain: 2, snow: 3 }[weather]]; if (s.moon || s.el < -5) return ['sky_rest', 0]; const h = sunHours(season); let i = h.indexOf(hour); if (i < 0) i = hour < 12 ? 0 : h.length - 1; return [`sky_${season}_${i / 3 | 0}`, i % 3]; }
let asked = 0; export async function loadSky(...now) { const n = ++asked, [name, i] = skyFile(...now), one = await createImageBitmap((await part(name))[i], { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (n !== asked) { one.close(); return false; }
  const t = new THREE.Texture(one), u = skyMat.uniforms.cloudT, old = u.value; Object.assign(t, { format: THREE.RedFormat, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); u.value = t; old?.dispose(); return true; }
export const toward = ([el, az], v) => { const e = el * Math.PI / 180, a = az * Math.PI / 180; return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export function setSky(s) { const u = skyMat.uniforms, V = (k, c) => u[k].value.set(...c); V('zen', s.zen); V('hor', s.hor); V('zenSeen', s.zenSeen); V('horSeen', s.horSeen); V('glow', s.glow); V('cloud', s.cloud); V('cSun', s.cSun); V('cSky', s.cSky); V('low', s.fog); V('sunC', s.sun); toward(s.moon ? s.dir : [s.el, s.az], u.S.value); u.over.value = s.over; u.stars.value = s.stars; u.moon.value = s.moon ? 1 : 0; }
