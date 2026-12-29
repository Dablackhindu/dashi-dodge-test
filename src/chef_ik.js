// Small tools for chef.js: two-bone reach for arms and legs, lowest point of a hand or foot, and a smooth curve through timing marks. Nothing is allocated per frame.
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), k = new THREE.Vector3(), p = new THREE.Vector3(), g = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), end = new THREE.Quaternion(), sc = new THREE.Vector3(), t = new THREE.Vector3();
export const worldQ = (bone, out) => { bone.matrixWorld.decompose(t, out, sc); return out; };
export function setWorldQ(bone, want) { worldQ(bone.parent, pq); bone.quaternion.copy(pq.invert().multiply(want)); bone.updateWorldMatrix(false, true); }
function turn(bone, from, to) { q.setFromUnitVectors(from.normalize(), to.normalize()); worldQ(bone, wq); setWorldQ(bone, wq.premultiply(q)); }
// upper, lower, tip: bones. goal: where the tip bone should be. hint: which way the joint bends when the limb is straight. keep: world turn for the tip. Returns metres missed.
export function reach(upper, lower, tip, goal, hint, keep) {
  a.setFromMatrixPosition(upper.matrixWorld); b.setFromMatrixPosition(lower.matrixWorld); c.setFromMatrixPosition(tip.matrixWorld); if (keep) end.copy(keep); else worldQ(tip, end);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c); d.subVectors(goal, a); const far = d.length(), D = Math.min(Math.max(far, Math.abs(l1 - l2) + .03), (l1 + l2) * .998); d.normalize();
  u.subVectors(c, a).normalize(); p.subVectors(b, a); p.addScaledVector(u, -p.dot(u)).addScaledVector(hint, .03); q.setFromUnitVectors(u, d); p.applyQuaternion(q); p.addScaledVector(d, -p.dot(d)).normalize();
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)); k.copy(a).addScaledVector(d, x).addScaledVector(p, y); g.copy(a).addScaledVector(d, D);
  turn(upper, u.subVectors(b, a), w.subVectors(k, a)); b.setFromMatrixPosition(lower.matrixWorld); c.setFromMatrixPosition(tip.matrixWorld); turn(lower, u.subVectors(c, b), w.subVectors(g, b)); setWorldQ(tip, end); return Math.max(0, far - D);
}
// the outermost points of the skin that hangs on a bone, in that bone's own space
export function hull(skin, name) {
  const P = skin.geometry.attributes.position, J = skin.geometry.attributes.skinIndex, W = skin.geometry.attributes.skinWeight, i = skin.skeleton.bones.findIndex(o => o.name === name), v = new THREE.Vector3(), all = [], out = new Set();
  for (let n = 0; n < P.count; n++) { let m = 0; for (let j = 1; j < 4; j++) if (W.getComponent(n, j) > W.getComponent(n, m)) m = j; if (J.getComponent(n, m) === i && W.getComponent(n, m) > .75) all.push(new THREE.Vector3().fromBufferAttribute(P, n).applyMatrix4(skin.skeleton.boneInverses[i])); }
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) { if (!x && !y && !z) continue; v.set(x, y, z); let best = null, m = -1e9; for (const o of all) { const e = o.dot(v); if (e > m) { m = e; best = o; } } if (best) out.add(best); }
  return [...out];
}
export function lowest(bone, pts) { const e = bone.matrixWorld.elements; let m = 1e9; for (let i = 0; i < pts.length; i++) { const o = pts[i], y = e[1] * o.x + e[5] * o.y + e[9] * o.z + e[13]; if (y < m) m = y; } return m; }
// a curve that never runs backwards, through up to 12 marks (game seconds -> clip seconds)
export class Marks {
  constructor() { this.x = new Float64Array(12); this.y = new Float64Array(12); this.m = new Float64Array(12); this.n = 0; }
  clear() { this.n = 0; } add(x, y) { const n = this.n; if (n) { x = Math.max(x, this.x[n - 1] + .008); y = Math.max(y, this.y[n - 1]); } this.x[n] = x; this.y[n] = y; this.n++; }
  done() { const { x, y, m, n } = this, s = i => (y[i + 1] - y[i]) / (x[i + 1] - x[i]); m[0] = s(0); m[n - 1] = s(n - 2); for (let i = 1; i < n - 1; i++) { const p = s(i - 1), r = s(i), h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i]; m[i] = p * r <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / p + (h1 + 2 * h0) / r); } }
  at(v) { const { x, y, m, n } = this; if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1]; let i = 0; while (v > x[i + 1]) i++; const h = x[i + 1] - x[i], k = (v - x[i]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * y[i] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * y[i + 1] + (k3 - k2) * h * m[i + 1]; }
  when(c) { const { x, y, n } = this; let lo = x[0], hi = x[n - 1]; for (let i = 0; i < 22; i++) { const v = (lo + hi) / 2; if (this.at(v) < c) lo = v; else hi = v; } return hi; }
}
