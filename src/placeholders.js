// Plain shapes that stand in for the art until its files arrive, so the game always runs.
import * as THREE from 'three';
import { KINDS, TILE, HIGH } from './sim.js';
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o }), box = (w, h, d, m, y = h / 2) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; o.castShadow = o.receiveShadow = true; return o; };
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
