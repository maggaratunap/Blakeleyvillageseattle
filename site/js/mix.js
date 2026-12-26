// Puts the light of an hour together from the baked parts: sky, lamps, sun. Runs beside the page as a worker, or inside it where workers are not allowed.
// The bakes store the square root of the light, so 8 bits reach further into the dark.
const SQ = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2), kept = new Map();
async function pixels(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }) : new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close(); return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width }; }
// Pictures that every hour needs stay in memory.
const keep = url => kept.get(url) || (kept.set(url, pixels(url).catch(e => { kept.delete(url); throw e; })), kept.get(url));
const put = (o, t, r, g, b, k) => { const m = Math.max(r, g, b) * k, q = m > 1 ? k / m : k; o[t] = Math.sqrt(r * q) * 255 + .5; o[t + 1] = Math.sqrt(g * q) * 255 + .5; o[t + 2] = Math.sqrt(b * q) * 255 + .5; };
// Village: n cells, layers side by side eight across. sky, lamp, sun: strengths by colour, bake scale included.
async function village({ base, n: [NX, NY, NZ], sky, lamp, sun, file }) {
  const [A, L, S] = await Promise.all([keep(base + 'gi_b.webp'), keep(base + 'gi_l.webp'), file ? pixels(base + file) : null]), o = new Uint8Array(NX * NY * NZ * 4), W = NX * 8, a = A.d, l = L.d, s = S?.d, top = Math.max(...sky) + Math.max(...sun) * .8 + Math.max(...lamp) * .5, k = 1 / top;
  for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) { let i = (((y >> 3) * NZ + z) * W + (y & 7) * NX) * 4, t = (z * NY + y) * NX * 4; for (let x = 0; x < NX; x++, i += 4, t += 4) { const r = SQ[a[i]], g = SQ[a[i + 1]], b = SQ[a[i + 2]], q = SQ[l[i]]; let R = r * sky[0] + q * lamp[0], G = g * sky[1] + q * lamp[1], B = b * sky[2] + q * lamp[2]; if (s && s[i]) { const u = SQ[s[i]] / (r * .3 + g * .6 + b * .1 + .0004); R += (r + .0004) * u * sun[0]; G += (g + .0004) * u * sun[1]; B += (b + .0004) * u * sun[2]; } put(o, t, R, G, B, k); o[t + 3] = 255; } }
  return { l: o, k: top };
}
// One building part. parts: [name, colour strengths]; the sun's picture holds the hours of a season four across, with half as many layers.
async function room({ base, key, n: [NX, NY, NZ], parts, sun, file, at }) {
  const P = await Promise.all(parts.map(async ([p, c]) => [...await Promise.all([pixels(`${base}r_${key}_${p}_l.webp`), pixels(`${base}r_${key}_${p}_d.webp`)]), c])), S = file ? await pixels(base + file) : null, n = NX * NY * NZ * 4, o = new Uint8Array(n), m = new Uint8Array(n), W = NX * 8, s = S?.d; let top = 0; for (const [, , c] of P) top += Math.max(...c); if (S) top += Math.max(...sun) * .7; const k = 1 / (top || 1), h = NY >> 1, ox = (at & 3) * NX * 4, oy = (at >> 2) * NZ * Math.ceil(NY / 8), row = S?.w;
  for (let y = 0; y < NY; y++) { const f = Math.max(0, Math.min(h - 1.001, (y - .5) / 2)), y0 = f | 0, y1 = Math.min(h - 1, y0 + 1), w1 = f - y0;
    for (let z = 0; z < NZ; z++) { let i = (((y >> 3) * NZ + z) * W + (y & 7) * NX) * 4, t = (z * NY + y) * NX * 4, a = s ? ((oy + (y0 >> 2) * NZ + z) * row + ox + (y0 & 3) * NX) * 4 : 0, b = s ? ((oy + (y1 >> 2) * NZ + z) * row + ox + (y1 & 3) * NX) * 4 : 0;
      for (let x = 0; x < NX; x++, i += 4, t += 4, a += 4, b += 4) { let R = 0, G = 0, B = 0, mx = 0, my = 0, mz = 0, all = 1e-7, tr = 1, tg = 1, tb = 1;
        for (let q = 0; q < P.length; q++) { const p = P[q], l = p[0].d, d = p[1].d, c = p[2], r = SQ[l[i]], g = SQ[l[i + 1]], v = SQ[l[i + 2]], u = .3 * r * c[0] + .6 * g * c[1] + .1 * v * c[2]; if (!q) { const e = .3 * r + .6 * g + .1 * v + 2e-4; tr = (r + 2e-4) / e; tg = (g + 2e-4) / e; tb = (v + 2e-4) / e; } R += r * c[0]; G += g * c[1]; B += v * c[2]; mx += (d[i] - 128) * u; my += (d[i + 1] - 128) * u; mz += (d[i + 2] - 128) * u; all += u; }
        if (s) { const u = SQ[s[a]] * (1 - w1) + SQ[s[b]] * w1; R += u * sun[0] * tr; G += u * sun[1] * tg; B += u * sun[2] * tb; all += u * (.3 * sun[0] + .6 * sun[1] + .1 * sun[2]); }
        put(o, t, R, G, B, k); o[t + 3] = 255; m[t] = mx / all + 128; m[t + 1] = my / all + 128; m[t + 2] = mz / all + 128; m[t + 3] = 255; } } }
  return { l: o, d: m, k: top };
}
const JOBS = { village, room };
if (typeof document === 'undefined') self.onmessage = async ({ data: { id, job, o } }) => { try { const r = await JOBS[job](o); self.postMessage({ id, r }, [r.l.buffer, ...(r.d ? [r.d.buffer] : [])]); } catch (e) { self.postMessage({ id, bad: String(e?.message || e) }); } };
let worker = null, count = 0; const open = new Map();
if (typeof document !== 'undefined') try { worker = new Worker(new URL('./mix.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { const q = open.get(data.id); open.delete(data.id); if (data.bad) q.here(); else q.ok(data.r); }; worker.onerror = () => { worker = null; for (const q of open.values()) q.here(); open.clear(); }; } catch { worker = null; }
export function blend(job, o) { const base = new URL('../tex/', import.meta.url).href; o = { base, ...o }; if (!worker) return JOBS[job](o); return new Promise((ok, no) => { const id = ++count; open.set(id, { ok, here: () => JOBS[job](o).then(ok, no) }); worker.postMessage({ id, job, o }); }); }
