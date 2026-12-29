// The chopping board on his back with the knives strapped to it. Rigid to the upper spine; a hinge at its foot lets it swing a little
// and tips it out of the way of the head, bun, elbows and hands, which are treated as balls.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const FRONT = -.242, LOW = .90, TOP = 1.60, HALF = .25, clamp = THREE.MathUtils.clamp;
const STEEL = { young: [0xe4e8ee, .75], adult: [0xc3c8cf, 1], old: [0x9d9b98, 1.25] }, ROPE = { young: 0xd2b48c, adult: 0xb29474, old: 0x96806a };
export async function buildGear(skin, B, tex, url) {
  const ages = ['young', 'adult', 'old'], [g, steel, ...m] = await Promise.all([new GLTFLoader().loadAsync(url('chef_gear.glb')), tex('gear_steel.webp'), ...ages.flatMap(a => [tex(`gear_board_${a}.webp`, true), tex(`gear_board_${a}_n.webp`)])]);
  const bones = skin.skeleton.bones, inv = n => skin.skeleton.boneInverses[bones.indexOf(B[n])], group = new THREE.Group(), swing = new THREE.Group(), M = {}, N = {};
  group.matrixAutoUpdate = false; group.matrix.copy(inv('Spine')); B.Spine.add(group); group.add(swing); swing.position.set(0, LOW, FRONT);
  const inner = new THREE.Group(); inner.position.set(0, -LOW, -FRONT); inner.add(g.scene); swing.add(inner);
  g.scene.traverse(o => { if (o.name) N[o.name] = o; if (o.isMesh) { M[o.material.name] ||= o.material; o.material = M[o.material.name]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  M.wood.metalness = 0; M.steel.roughnessMap = steel; M.steel.roughness = 1; M.steel.metalness = .92; M.steel.side = THREE.DoubleSide;
  // balls that must not go through the board, in the bind pose
  const ball = (b, x, y, z, r) => ({ bone: B[b], m: inv(b), p: new THREE.Vector3(x, y, z), r }), mid = (a, b, k, r) => { const p = new THREE.Vector3().setFromMatrixPosition(inv(a).clone().invert()), q = new THREE.Vector3().setFromMatrixPosition(inv(b).clone().invert()); p.lerp(q, k); return ball(a, p.x, p.y, p.z, r); };
  const balls = [ball('Head', 0, 1.56, 0, .146), ball('Head', 0, 1.735, -.10, .066), ball('Head', 0, 1.46, -.0, .115)];
  for (const s of ['Left', 'Right']) balls.push(mid(s + 'Arm', s + 'ForeArm', .55, .078), mid(s + 'ForeArm', s + 'Hand', .02, .07), mid(s + 'ForeArm', s + 'Hand', .6, .062), mid(s + 'ForeArm', s + 'Hand', 1.25, .06));
  const p = new THREE.Vector3(), im = new THREE.Matrix4(), corners = [[-HALF, LOW], [HALF, LOW], [-HALF, TOP], [HALF, TOP]].map(c => new THREE.Vector3(c[0], c[1] - LOW, -.075));
  let tip = 0, out = 0, sw = 0, swV = 0, roll = 0, rollV = 0;
  return {
    group, setStage(s) { const i = Math.max(0, ages.indexOf(s)); M.wood.map = m[i * 2]; M.wood.normalMap = m[i * 2 + 1]; M.wood.roughness = [.42, .55, .66][i]; const t = STEEL[ages[i]]; M.steel.color.set(t[0]); M.steel.roughness = t[1]; M.rope.color.set(ROPE[ages[i]]); N.knives.visible = i < 2; N.old_blades.visible = i === 2; },
    textures: [steel, ...m],
    // world matrices of the body must be fresh. returns how far the lowest corner is under the floor
    update(dt, bounce, side, floor, stoop = 0, tuck = 0) {
      im.copy(group.matrixWorld).invert(); let nt = 0, no = 0;
      for (const b of balls) { p.copy(b.p).applyMatrix4(b.m).applyMatrix4(b.bone.matrixWorld).applyMatrix4(im); if (Math.abs(p.x) > HALF + b.r * .8 || p.y < LOW - b.r * .5 || p.y > TOP + b.r) continue; const pen = FRONT - (p.z - b.r) + .006; if (pen <= 0 || p.z < FRONT - .16) continue; if (p.y > 1.22) nt = Math.max(nt, Math.atan2(pen, p.y - LOW)); else no = Math.max(no, pen); }
      nt = Math.min(nt, .5); no = Math.min(no, .14); tip = nt > tip ? tip + (nt - tip) * (1 - Math.exp(-dt * 60)) : tip + (nt - tip) * (1 - Math.exp(-dt * 12)); out = no > out ? out + (no - out) * (1 - Math.exp(-dt * 60)) : out + (no - out) * (1 - Math.exp(-dt * 12));
      const k = Math.max(1, Math.ceil(dt / .008)), h = dt / k; for (let i = 0; i < k; i++) { swV += ((clamp(bounce, 0, .09) - sw) * 260 - swV * 17) * h; sw += swV * h; rollV += ((clamp(side, -.05, .05) - roll) * 200 - rollV * 15) * h; roll += rollV * h; }
      swing.rotation.set(-Math.max(tip, stoop * .3) - Math.max(0, sw), 0, roll); swing.position.set(0, LOW - stoop * .05 - tuck * .30, FRONT - out + stoop * .085 + tuck * .03);   // a bent back: the foot of the board comes in to the waist swing.updateMatrixWorld(true);
      let low = 0; if (floor !== null) for (const c of corners) { p.copy(c).applyMatrix4(swing.matrixWorld); low = Math.max(low, floor + .012 - p.y); } return low;
    },
    debug: () => ({ tip, out }), FRONT, LOW, TOP, HALF, swing,
  };
}
