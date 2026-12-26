// Sun positions for the light bakes (gi.py, rooms.py): writes sun.json.
import fs from 'fs'; import { DAYS, sunAt, sunHours } from './site/js/clock.js';
const o = {}; for (const s in DAYS) o[s] = sunHours(s).map(h => { const { el, az } = sunAt(s, h); return [h, +el.toFixed(3), +az.toFixed(3)]; }); fs.writeFileSync('sun.json', JSON.stringify(o));
for (const s in o) console.log(s, o[s].length, o[s].map(v => `${v[0]}h ${v[1].toFixed(1)}/${v[2].toFixed(0)}`).join('  '));
