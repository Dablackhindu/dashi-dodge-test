// Plain shapes that stand in for the art until its files arrive, so the game always runs.
import * as THREE from 'three';
import { KINDS, TILE, HIGH, topAt, depthAt } from './sim.js';
const made = {}, mat = (c, o) => o ? fresh(c, o) : made[c] ||= fresh(c), fresh = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o }), box = (w, h, d, m, y = h / 2) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; o.castShadow = o.receiveShadow = true; return o; };
export function makeThing(kind) {
  const g = new THREE.Group(), k = KINDS[kind];
  if (k) { const c = { 1: 0xc8752f, 2: 0x35518c, 3: 0x7a2f2a, 4: 0x2c1a12 }[k.type], m = mat(c); if (k.type === HIGH) { g.add(box(k.hw * 2, k.hi - k.lo, 0.12, m, (k.hi + k.lo) / 2)); for (const s of [-1, 1]) { const p = box(0.12, k.hi, 0.12, m); p.position.x = s * k.hw; g.add(p); } } else g.add(box(k.hw * 2, Math.max(0.03, k.hi), k.hd * 2, m)); }
  else if (kind === 'coin_dashi') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 24).rotateX(Math.PI / 2), mat(0xf2b233, { metalness: 0.6, roughness: 0.35 })); c.position.y = 0.35; g.add(c); }
  else if (kind.startsWith('torii_gate')) { const m = mat(kind.endsWith('boss') ? 0x232a5c : 0xd8391f); for (const s of [-1, 1]) { const p = box(0.6, 7, 0.6, m); p.position.x = s * 5.6; g.add(p); } g.add(box(14, 0.7, 0.8, m, 7.2), box(12, 0.45, 0.5, m, 5.9)); }
  else if (kind === 'shrine_small') g.add(box(1.4, 1.6, 1.4, mat(0x9a8f80)), box(2, 0.3, 2, mat(0x5b3b2a), 1.75));
  else { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(kind === 'lucky_cat' ? 0xffffff : 0x9f6bff, { emissive: 0x442266 })); c.position.y = 0.45; g.add(c); }
  return g;
}
export function placeholderWorld(scene) {
  const group = new THREE.Group(), pools = {}, tiles = Array.from({ length: 9 }, () => { const t = new THREE.Group(); const a = box(9.6, 0.4, TILE - 0.15, mat(0xb9aa96), -0.2); a.position.z = -TILE / 2; const r = a.clone(); r.material = mat(0x6f8f6a); r.visible = false; const gate = makeThing('torii_a_gate'); t.add(a, r); for (let k = 0; k < 2; k++) { const g = makeThing('torii_gate_x'); g.position.z = -k * 12; t.add(g); } for (const s of [-1, 1]) { const b = box(9, 0.6, TILE, mat(0x6d9a4a), -0.1); b.position.set(s * 9.4, 0, -TILE / 2); t.add(b); } gate.visible = false; group.add(t); return t; });
  const sun = new THREE.DirectionalLight(0xffe2bd, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 30, bottom: -30, near: 1, far: 90 }); scene.add(new THREE.HemisphereLight(0xffe6dd, 0x7a8f5a, 1.6), sun, sun.target, group); scene.background = new THREE.Color(0xf6cdb8); scene.fog = new THREE.Fog(0xf6cdb8, 40, 170);
  return { group, stub: true,
    update(dt, st) { for (let i = 0; i < st.tiles.length; i++) { const t = st.tiles[i]; tiles[i].position.z = -t.s; const r = t.kind.startsWith('tile_ravine'); tiles[i].children[0].visible = !r; tiles[i].children[1].visible = r; } sun.position.set(9, 26, -st.s - 24); sun.target.position.set(0, 0, -st.s - 10); },
    spawn(kind) { const p = pools[kind] ||= [], o = p.pop() || makeThing(kind); o.userData.kind = kind; o.visible = true; if (!o.parent) group.add(o); return o; }, release(o) { o.visible = false; pools[o.userData.kind].push(o); }, setSeason() {}, setTime() {}, playEvent() {} };
}
export function placeholderChef() {
  const object = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 6, 16), mat(0x22242e)); body.position.y = 0.88; body.castShadow = true; object.add(body); const tones = { young: 0x22242e, adult: 0x5a2b24, old: 0xdcd6cc };
  return { object, clips: [], stub: true, setStage(s) { body.material.color.set(tones[s]); }, update(dt, st) { const low = st.action === 'slide'; body.scale.y = low ? 0.5 : 1; body.position.y = low ? 0.44 : 0.88; object.rotation.z = -st.lean * 0.0175; } };
}

// Plain boxes for the decks: one draw call for the tops, one for the posts
const TINT = { plat_scaffold: 0xb98a55, plat_plank: 0xa87848, plat_crates: 0x9a6a3a, plat_terrace: 0x8d8b86, plat_roof: 0x3f5670, plat_stall: 0xb5503c, plat_bridge: 0xc09a62, plat_lift: 0xd8a640, plat_crumble: 0xd0b48a, plat_awning: 0x2f7f8a, plat_drum: 0xc23b2c, plat_cedar: 0x6b4a30, plat_canopy: 0x5f8a4a, plat_bamboo: 0x9db35a, plat_ledge: 0x6f7470, plat_bucket: 0xa8763f, plat_lily: 0x4f9a55, plat_ramp: 0xc09a62, plat_high: 0x3f5670, plat_high_lift: 0xd8a640, plat_high_ramp: 0xb5503c };
// only = a Set of kinds to draw (the ones the World agent has no model for yet); left out, it draws every deck
export function standDecks(scene, only = null) {
  const N = 48, top = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fresh(0xffffff), N), leg = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fresh(0x5a4634), N * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), z = new THREE.Vector3(), c = new THREE.Color(), X = new THREE.Vector3(1, 0, 0);
  for (const o of [top, leg]) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; scene.add(o); } top.setColorAt(0, c);
  return { update(st, h) { const P = st.platforms; let n = 0, l = 0; for (let i = 0; i < P.length; i++) {
    const d = P[i]; if (only && !only.has(d.kind) || n >= N || d.shut) continue; const ride = d.ride, a = ride ? d.ds : d.s, len = ride ? d.plate || d.len / 4 : d.len, mid = a + len / 2, base = h ? h(mid) : 0, y0 = topAt(d, a), y1 = ride ? y0 : topAt(d, a + len), y = (y0 + y1) / 2 - d.dip - d.fall * d.fall * 12 + base, wide = d.back && d.hw > 3 ? 9 : d.back ? 2.6 : d.tier ? 2 : 1.4; q.setFromAxisAngle(X, Math.atan2(y1 - y0, len)); m.compose(p.set(depthAt(d, mid), y - 0.08, -mid), q, z.set(wide, 0.16, Math.hypot(len, y1 - y0) - 0.06)); top.setMatrixAt(n, m); top.setColorAt(n++, c.set(TINT[d.kind] || 0x888888)); if (d.fall > 1) continue;
    q.identity(); for (const e of [0.12, 0.88]) { const s = a + len * e, t = Math.max(0.05, topAt(d, s) - 0.16); m.compose(p.set(depthAt(d, s) - wide / 2 + 0.12, base + t / 2, -s), q, z.set(0.14, t, 0.14)); leg.setMatrixAt(l++, m); } }
    top.count = n; leg.count = l; top.instanceMatrix.needsUpdate = leg.instanceMatrix.needsUpdate = true; top.instanceColor.needsUpdate = true; } };
}
// Plain figures for the characters whose own file is not ready yet
const COAT = { tanuki: 0x8a6a4a, macaque: 0xb59a80, crow: 0x1c1f2a, porter: 0x35518c, gardener: 0x6a8a4a, cutter: 0x4a7a6a, boar: 0x5a4438, kappa: 0x4f9a55, koi: 0xe8763a };
export function standCast(scene) {
  const all = Array.from({ length: 6 }, () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.6, 6, 16), fresh(0xffffff)), h = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), b.material), a = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 10).translate(0, -0.3, 0), b.material); b.position.y = 0.7; h.position.y = 1.45; a.position.set(0.42, 1.05, 0); for (const o of [b, h, a]) { o.castShadow = true; g.add(o); } g.userData = { b, a }; g.visible = false; scene.add(g); return g; });
  return { update(st, ready) { const L = st.actors; for (let i = 0; i < all.length; i++) { const g = all[i], a = i < L.length ? L[i] : null; g.visible = !!a && !!a.who && !(ready && ready.has(a.who)) && !(KINDS[a.kind].own && !KINDS[a.kind].wide); if (!g.visible) continue;
    const u = g.userData; u.b.material.color.set(COAT[a.who] || 0x888888); const wide = KINDS[a.kind].wide && KINDS[a.kind].own; g.position.set(a.x, a.phase === 1 ? Math.abs(Math.sin(a.t * 9)) * 0.25 : 0, -a.s - (wide ? 0.5 : 0)); g.rotation.y = -a.side * Math.PI / 2 + Math.PI / 2; u.a.rotation.z = a.phase === 2 ? 2.6 * Math.min(1, a.t) : a.phase === 3 ? 2.6 - 3.4 * Math.min(1, a.t * 5) : a.phase === 5 ? 1 + Math.sin(a.t * 12) : 0.2; } } };
}
