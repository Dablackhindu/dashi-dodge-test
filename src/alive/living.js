// Moves the living things: the glowing eye follows the chef, the lid blinks, jaws chatter, arms reach, the lucky cat beckons.
// It finds them by node name (see assets/world/sizes.json), so whoever spawns them has nothing to do.
import * as THREE from 'three';
import { moodLight } from './shared.js';
const v = new THREE.Vector3();
export function buildLiving() {
  const seen = new WeakMap(); let scan = 0, cat = null;
  const bones = o => { let b = seen.get(o); if (b) return b; b = { o, eye: null, lid: null, jaw: null, spin: null, L: null, R: null, up: null, dn: null, paw: null, lid0: 0, seed: (o.id * .618) % 1, near: 0 };
    o.traverse(n => { const k = n.name.replace(/(_\d+|\.\d+)$/, ''); if (k === 'eye_glow' && !b.eye) b.eye = n; else if (k === 'lid') b.lid = n; else if (k === 'jaw') b.jaw = n; else if (k === 'spin') b.spin = n; else if (k === 'limb_l') b.L = n; else if (k === 'limb_r') b.R = n; else if (k === 'tooth_upper') b.up = n; else if (k === 'tooth_lower') b.dn = n; else if (k === 'paw_l') b.paw = n; });
    for (const k of ['eye', 'lid', 'jaw', 'L', 'R', 'up', 'dn', 'paw']) if (b[k]) { b[k].matrixAutoUpdate = true; b[k].userData.y0 ??= b[k].position.y; } seen.set(o, b); return b; };
  const pose = (b, t, d, st) => {
    const near = Math.max(0, Math.min(1, 1 - (d - 3) / 16)), k = b.seed * 40, chat = Math.max(0, Math.sin(t * (4 + near * 9) + k)) * (.25 + .75 * near);
    if (b.eye) { b.eye.getWorldPosition(v); const dx = st.x - v.x, dy = 1.2 + st.y - v.y, dz = -st.s - v.z, m = b.spin ? 0 : 1; b.eye.rotation.set(-Math.atan2(dy, Math.max(.6, Math.hypot(dx, dz))) * .8 * m, Math.max(-.7, Math.min(.7, Math.atan2(dx, Math.max(.4, dz)))) * m, 0); }
    if (b.lid) { const c = (t * .7 + b.seed * 9) % 3.1, bl = c < .16 ? Math.sin(c / .16 * Math.PI) : 0; b.lid.rotation.x = -.25 * near + bl * .95; }
    if (b.jaw) b.jaw.rotation.x = -.05 - chat * .20; else { if (b.up) b.up.position.y = b.up.userData.y0 + chat * .02; if (b.dn) b.dn.position.y = b.dn.userData.y0 - chat * .025; }
    const a = Math.sin(t * (2.2 + near * 5) + k); if (b.L) b.L.rotation.set(a * .16 - near * .22, 0, a * .10); if (b.R) b.R.rotation.set(-a * .16 - near * .22, 0, a * .10);
    if (b.paw) b.paw.rotation.x = .28 * Math.sin(t * 4.2) + .1;
  };
  return { update(t, st, scene) { moodLight(scene); // rec.obj is the model the game put there; that is the same object world.js pooled
    const O = st.obstacles; if (O) for (let i = 0; i < O.length; i++) { const r = O[i], o = r.obj; if (!o || !r.old && !o.userData.old) continue; const d = r.s - st.s; if (d < -4 || d > 60) continue; pose(bones(o), t, Math.abs(d), st); }
    if (t - scan > .4 || t < scan) { scan = t; cat = null; for (const c of scene.children) if (c.visible && c.userData.kind === 'lucky_cat') cat = c; } if (cat) pose(bones(cat), t, 9, st);
  }, bones, pose };
}
