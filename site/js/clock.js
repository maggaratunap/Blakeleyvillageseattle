// Where the sun stands over the village: one day for each season, by local clock time. NOAA's solar position formulas for 47.664 N, 122.290 W.
const LAT = 47.664, LON = -122.29, R = Math.PI / 180;
export const DAYS = { // month, day, hours from UTC (daylight saving time ends in November)
  spring: { m: 4, d: 13, utc: -7, name: 'April 13' }, summer: { m: 6, d: 21, utc: -7, name: 'June 21' }, autumn: { m: 10, d: 20, utc: -7, name: 'October 20' }, winter: { m: 12, d: 21, utc: -8, name: 'December 21' } };
// Height above the horizon and compass direction, in degrees.
export function sunAt(season, hour) {
  const { m, d, utc } = DAYS[season], T = (Date.UTC(2021, m - 1, d, 0, 0) / 864e5 + 2440587.5 + (hour - utc) / 24 - 2451545) / 36525, L = (280.46646 + T * (36000.76983 + T * .0003032)) % 360, M = 357.52911 + T * (35999.05029 - .0001537 * T), e = .016708634 - T * .000042037;
  const C = Math.sin(M * R) * (1.914602 - T * .004817) + Math.sin(2 * M * R) * .019993 + Math.sin(3 * M * R) * .000289, om = (125.04 - 1934.136 * T) * R, lam = (L + C - .00569 - .00478 * Math.sin(om)) * R, ob = (23 + (26 + 21.448 / 60) / 60 - .0130042 * T + .00256 * Math.cos(om)) * R, dec = Math.asin(Math.sin(ob) * Math.sin(lam));
  const y = Math.tan(ob / 2) ** 2, eq = 4 / R * (y * Math.sin(2 * L * R) - 2 * e * Math.sin(M * R) + 4 * e * y * Math.sin(M * R) * Math.cos(2 * L * R) - .5 * y * y * Math.sin(4 * L * R) - 1.25 * e * e * Math.sin(2 * M * R)), ha = ((hour * 60 + eq + 4 * LON - 60 * utc) / 4 - 180) * R, p = LAT * R;
  let el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha)) / R; const az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(p) - Math.tan(dec) * Math.cos(p)) / R + 540) % 360; if (el > -1) el += 1.02 / Math.tan((el + 10.3 / (el + 5.11)) * R) / 60; return { el, az };
}
export const UP = .6; // lower than this the hills and trees around hide the sun
export const sunHours = s => Array.from({ length: 24 }, (_, h) => h).filter(h => sunAt(s, h).el > UP);
export const clockText = h => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
