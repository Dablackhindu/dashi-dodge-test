// Old age: long white beard, moustache and brows, modelled in code, fixed to the head with a light spring.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// a tapered lock of hair along a curve; grooves run its length
function lock(pts, w0, flat, taper = 1.4, seg = 14, rad = 12, tint = 1, groove = .13) {
  const c = new THREE.CatmullRomCurve3(pts), P = [], C = [], I = [], up = V3(0, 0, 1), t = V3(), s = V3(), n = V3(), p = V3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; c.getPoint(u, p); c.getTangent(u, t); s.crossVectors(t, up).normalize(); n.crossVectors(s, t).normalize(); const r = w0 * Math.pow(Math.max(0, 1 - Math.pow(u, taper)), .8) * Math.min(1, .55 + u * 3) + .0004;
    for (let j = 0; j < rad; j++) { const a = j / rad * Math.PI * 2, g = 1 + groove * Math.cos(a * rad / 2 + 1), ca = Math.cos(a) * r * g, sa = Math.sin(a) * r * flat * g; P.push(p.x + s.x * ca + n.x * sa, p.y + s.y * ca + n.y * sa, p.z + s.z * ca + n.z * sa); const k = tint * (.84 + .16 * Math.cos(a * rad / 2 + 1)) * (1 - .07 * u); C.push(k, k * .985, k * .96); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, d = a + rad, e = b + rad; I.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function buildBeard(skin, head) {
  const long = [], fix = [], N = 11;
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < N; i++) {                         // the fall of the beard
    const a = (i / (N - 1) - .5) * 2, s = Math.sign(a), k = Math.abs(a), len = .30 * (1 - .55 * k * k) * (layer ? .86 : 1), x = a * .078, z = .172 - .075 * k * k - layer * .014, top = 1.372 + .035 * k * k;
    const j = Math.sin(i * 7.3 + layer * 2) * .006; long.push(lock([V3(x * .9, top, z - .012), V3(x * 1.04, top - len * .25, z + .016 - .01 * k), V3(x * .8 + j, top - len * .6, z + .012), V3(x * .34 + j * 1.6, top - len, z - .004)], .0235, .72, 2.2, 16, 12, 1 - layer * .1));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const u = i / 4; long.push(lock([V3(s * (.122 - u * .02), 1.425 - u * .035, .035 + u * .045), V3(s * (.117 - u * .025), 1.385 - u * .03, .062 + u * .045), V3(s * (.088 - u * .02), 1.325 - u * .03, .098 + u * .03)], .017, .55, 2, 10, 10, .95)); }
    fix.push(lock([V3(s * .004, 1.419, .186), V3(s * .032, 1.417, .181), V3(s * .062, 1.398, .160), V3(s * .092, 1.392, .140), V3(s * .108, 1.407, .130)], .0135, .7, 1.7, 14, 10));  // moustache
    for (let i = 0; i < 4; i++) { const u = i / 3; fix.push(lock([V3(s * (.02 + u * .07), 1.498 + u * .02, .183 - u * .03), V3(s * (.034 + u * .072), 1.510 + u * .015, .183 - u * .037), V3(s * (.052 + u * .072), 1.512 + u * .012, .174 - u * .042)], .0085, .7, 1.8, 8, 8)); }          // brows
  }
  const mk = () => new THREE.MeshStandardMaterial({ color: 0xf4f1ea, vertexColors: true, roughness: .62, metalness: 0, side: THREE.DoubleSide });
  const u = { uBend: { value: new THREE.Vector3() } }, ml = mk(), mf = mk();
  ml.onBeforeCompile = s => { s.uniforms.uBend = u.uBend; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uBend;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hb=clamp((1.375-position.y)/.3,0.,1.); transformed+=uBend*hb*hb; transformed.y+=dot(uBend.xz,uBend.xz)*1.6*hb*hb;'); };
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.matrix.copy(skin.skeleton.boneInverses[skin.skeleton.bones.indexOf(head)]); head.add(group);
  for (const [L, m] of [[long, ml], [fix, mf]]) { const o = new THREE.Mesh(mergeGeometries(L), m); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; group.add(o); }
  let bx = 0, bz = 0, vx = 0, vz = 0, t = 0; const hq = new THREE.Quaternion(), g0 = V3(), rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().copy(group.matrix));
  return { group, update(dt, speed, side, vy, B, root) {
    t += dt; head.getWorldQuaternion(hq).multiply(rest).invert();                                    // gravity, wind and lag, seen from the head
    g0.set(-side * .035, -1 - vy * .06, speed * .055).applyQuaternion(hq); const wx = clampv(g0.x * .11 + Math.sin(t * 7.1) * .006 * Math.min(1, speed / 6), .14), wz = clampv(g0.z * .11 + Math.sin(t * 9.3 + 1) * .008 * Math.min(1, speed / 6), .15);
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { vx += ((wx - bx) * 130 - vx * 13) * h; bx += vx * h; vz += ((wz - bz) * 130 - vz * 13) * h; bz += vz * h; } u.uBend.value.set(bx, 0, Math.max(-.10, bz));
  } };
}
const clampv = (v, m) => Math.max(-m, Math.min(m, v));
