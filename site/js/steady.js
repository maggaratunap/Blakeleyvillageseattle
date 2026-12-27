// Keeps tracked hands calm. A headset sees hands with cameras; when one hand is in front of the other it has to guess, and the hidden one shakes, flips or drops out for a moment.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), P = V(), R = Q(), I = Q(), HOLD = .35; // for how many seconds a hand that is lost stays where it was
// low: how much rest is calmed (Hz), open: how fast that gives way to a real movement, speed and spin: the fastest that is believed (m/s, rad/s), slack: always allowed (m), finger: calm of the fingers (Hz)
const HOW = { free: { low: 4, open: 25, speed: 6, spin: 22, slack: .04, finger: 14 }, point: { low: 2, open: 14, speed: 2.5, spin: 10, slack: .03, finger: 10 }, worn: { low: 1, open: 5, speed: 1.2, spin: 5, slack: .02, finger: 3 } };
const share = (hz, dt) => 1 - Math.exp(-6.283 * hz * dt);
export class Steady {
  constructor() { Object.assign(this, { has: false, gone: 0, odd: 0, v: V(), w: V(), seenP: V(), seenQ: Q(), p: V(), q: Q(), local: new Map() }); }
  // joints: those of one hand as they were just read; they are changed in place. role: 'free', 'point' (it taps a panel) or 'worn' (it carries the panel that is being tapped). Returns whether there is a hand to show.
  step(joints, there, dt, role = 'free') { const wrist = joints.wrist, h = HOW[role]; if (!wrist) return false; const ok = there && wrist.visible;
    if (!ok) { this.gone += dt; if (!this.has || this.gone > HOLD) { this.has = false; return false; } this.write(joints); return true; }
    const fresh = !this.has; if (fresh) { this.has = true; this.seenP.copy(wrist.position); this.seenQ.copy(wrist.quaternion); this.p.copy(wrist.position); this.q.copy(wrist.quaternion); this.odd = 0; this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.local.clear(); } this.gone = 0;
    // A leap no arm can make is not followed; if the hand really is there now, it soon counts as possible, because the time allowed for the way grows.
    const time = dt + this.odd, d = wrist.position.distanceTo(this.seenP), a = wrist.quaternion.angleTo(this.seenQ); if (d > h.speed * time + h.slack || a > h.spin * time + .15) { this.odd += dt; this.write(joints); return true; }
    this.odd = 0; // Shaking goes to and fro and cancels out here; a real movement does not.
    const soft = share(3, time); this.v.lerp(P.copy(wrist.position).sub(this.seenP).divideScalar(time), soft); R.copy(this.seenQ).invert().premultiply(wrist.quaternion); if (R.w < 0) R.set(-R.x, -R.y, -R.z, -R.w); this.w.lerp(P.set(R.x, R.y, R.z).multiplyScalar(2 / time), soft); this.seenP.copy(wrist.position); this.seenQ.copy(wrist.quaternion);
    this.p.lerp(wrist.position, share(h.low + h.open * this.v.length(), dt)); this.q.slerp(wrist.quaternion, share(h.low + h.open * this.w.length() * .1, dt));
    I.copy(wrist.quaternion).invert(); const k = share(h.finger, dt); for (const n in joints) { const j = joints[n]; if (j === wrist || !j.visible) continue; P.copy(j.position).sub(wrist.position).applyQuaternion(I); R.copy(I).multiply(j.quaternion); const l = this.local.get(n); if (!l) this.local.set(n, { p: P.clone(), q: R.clone() }); else { l.p.lerp(P, k); l.q.slerp(R, k); } }
    this.write(joints); return true; }
  write(joints) { for (const n in joints) { const j = joints[n], l = this.local.get(n); if (n === 'wrist') { j.position.copy(this.p); j.quaternion.copy(this.q); j.visible = true; } else if (l) { j.position.copy(l.p).applyQuaternion(this.q).add(this.p); j.quaternion.copy(this.q).multiply(l.q); j.visible = true; } } }
}
// Something worn on the hand. While a finger is near it stays where it is and only gives way when the arm really leaves.
export class Follow {
  constructor() { this.has = false; this.calm = 0; }
  step(o, p, q, near, dt) { if (!this.has) { this.has = true; o.position.copy(p); o.quaternion.copy(q); return; } this.calm += ((near ? 1 : 0) - this.calm) * share(near ? 6 : 1, dt); const c = this.calm, rate = 28 * (1 - c) ** 2 + 3, d = o.position.distanceTo(p), a = o.quaternion.angleTo(q), gap = .025 * c, bend = .2 * c, k = 1 - Math.exp(-dt * rate); if (d > gap) o.position.lerp(p, k * (d - gap) / d); if (a > bend) o.quaternion.slerp(q, k * (a - bend) / a); }
}
