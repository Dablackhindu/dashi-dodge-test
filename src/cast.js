// The background characters (CONTRACT2 B) and the living pot (C). The simulation decides who does what and when; this file only shows it.
//   const cast = await buildCast(scene, q, world);  cast.update(dt, state, camera);  cast.who = names that are ready (the lead draws stand-ins for the rest)
// Every body is one skinned mesh from tools/cast_rig.py, clips are baked from src/cast_clips.js. Nothing is allocated per frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { bakeAll } from './cast_clips.js';
import { MAP, Sourced, Boar, boarKind, dress, sourcedKind } from './cast_sourced.js';
// file -> how many may be on screen at once. Add a name when its file is in assets/cast (or assets/boss).
export const READY = { tanuki: 5, crow: 3, macaque: 2, porter: 2, gardener: 2, cutter: 2, boar: 2, kappa: 2, koi: 2 };
const url = f => new URL('../assets/' + f, import.meta.url).href, clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), D2R = Math.PI / 180;
const turnTo = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
const nlerp = (o, i, A, a, B, b, k) => { let d = A[a] * B[b] + A[a + 1] * B[b + 1] + A[a + 2] * B[b + 2] + A[a + 3] * B[b + 3]; const s = d < 0 ? -k : k, u = 1 - k; let x = A[a] * u + B[b] * s, y = A[a + 1] * u + B[b + 1] * s, z = A[a + 2] * u + B[b + 2] * s, w = A[a + 3] * u + B[b + 3] * s; d = 1 / Math.hypot(x, y, z, w); o[i] = x * d; o[i + 1] = y * d; o[i + 2] = z * d; o[i + 3] = w * d; };
// how high the bank beside the path is at x (same shape as bankY in world.js), so nobody stands knee-deep in it
const BX = [5.35, 5.6, 7.4, 9, 12, 16, 21, 27, 34], BY = [-.03, 0, .14, .55, 1.9, 3.5, 5.2, 7.4, 9.6];
const bankY = x => { x = Math.abs(x); if (x <= BX[0]) return 0; for (let i = 1; i < BX.length; i++) if (x < BX[i]) return BY[i - 1] + (BY[i] - BY[i - 1]) * (x - BX[i - 1]) / (BX[i] - BX[i - 1]); return 9.6; };
const v = new THREE.Vector3(), q0 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');

// one loaded model: its skeleton at rest and its baked clips
export function makeKind(gltf, who) {
  let mesh; gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; }); let root = null; gltf.scene.traverse(o => { if (o.userData.cast) root = o; }); const info = JSON.parse(root.userData.cast);
  gltf.scene.updateMatrixWorld(true); const bones = mesh.skeleton.bones.map(b => b.name), index = {}, rest = {}, parent = {}; bones.forEach((n, i) => { index[n] = i; rest[n] = mesh.skeleton.bones[i].getWorldPosition(v).toArray(); }); mesh.skeleton.bones.forEach(b => { if (index[b.parent.name] !== undefined) parent[b.name] = b.parent.name; });
  const rig = { ...info, bones, index, rest, parent }; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.normalizeSkinWeights(); for (const m of [].concat(mesh.material)) { m.side = THREE.FrontSide; for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4; }
  return { who, rig, clips: bakeAll(rig, who), scene: root, legs: bones.map(n => /^(hips|leg|shin|foot|toe)/.test(n)) };
}
export class Actor {
  constructor(kind) {
    this.kind = kind; this.object = clone(kind.scene); this.bones = []; const by = {}; this.object.traverse(o => { if (o.isBone) by[o.name] = o; if (o.isMesh) o.frustumCulled = false; }); this.bones = kind.rig.bones.map(n => by[n]); this.B = by;
    const n = this.bones.length; this.q = new Float32Array(n * 4); this.was = new Float32Array(n * 4); this.now = new Float32Array(n * 4); this.pos = [0, 0, 0]; this.pWas = [0, 0, 0]; this.clip = null; this.t = 0; this.base = 0; this.fade = 0; this.fadeLen = 1; this.yaw = 0; this.want = 0; this.lookX = this.lookY = 0; this.blink = 1; this.lid = 0; this.hat = 0; this.lidWas = 0; this.target = new THREE.Vector3(); this.watch = 1; this.hop = new THREE.Vector3().copy(by.hips.position); this.lids = ['lid_L', 'lid_R'].map(k => by[k]).filter(Boolean); this.eyes = ['eye_L', 'eye_R'].map(k => by[k]).filter(Boolean); this.hatY = by.hat ? by.hat.position.y : 0; this.fresh = true;
  }
  has(n) { return !!this.kind.clips[n]; }
  play(n, fade = 0.14, at = 0) { const c = this.kind.clips[n] || this.kind.clips.idle; if (!c || c === this.clip) return; this.was.set(this.now); this.pWas[0] = this.pos[0]; this.pWas[1] = this.pos[1]; this.pWas[2] = this.pos[2]; this.lidWas = this.lid; this.fade = this.fresh ? 0 : fade; this.fadeLen = fade; this.clip = c; this.t = at; this.fresh = false; }
  sample(c, t, legsOnly, skipLegs) { const f = clamp(c.loop ? ((t % c.len) + c.len) % c.len : t, 0, c.len) * 30, a = Math.min(c.N, Math.floor(f)), b = Math.min(c.N, a + 1), k = f - a, n = this.bones.length; for (let i = 0; i < n; i++) { if (legsOnly && !this.kind.legs[i] || skipLegs && this.kind.legs[i]) continue; nlerp(this.q, i * 4, c.q, (a * n + i) * 4, c.q, (b * n + i) * 4, k); }
    if (!skipLegs) for (let j = 0; j < 3; j++) this.pos[j] = c.pos[a * 3 + j] + (c.pos[b * 3 + j] - c.pos[a * 3 + j]) * k; if (!legsOnly) { this.cl = c.lid[a] + (c.lid[b] - c.lid[a]) * k; this.hat = c.hat[a] + (c.hat[b] - c.hat[a]) * k; } }
  // dt for the soft parts; time in the clip is this.t, set by the caller when the simulation owns it
  update(dt, own = true) {
    const c = this.clip; if (!c) return; if (own) this.t += dt; this.base += dt; const over = c.over && this.kind.clips[c.over]; if (over) { this.sample(over, this.base, true, false); this.sample(c, this.t, false, true); } else this.sample(c, this.t, false, false);
    if (this.fade > 0) { this.fade -= dt; const k = clamp(1 - this.fade / this.fadeLen, 0, 1), e = k * k * (3 - 2 * k); for (let i = 0; i < this.q.length; i += 4) nlerp(this.q, i, this.was, i, this.q, i, e); for (let j = 0; j < 3; j++) this.pos[j] = this.pWas[j] + (this.pos[j] - this.pWas[j]) * e; this.cl = this.lidWas + (this.cl - this.lidWas) * e; }
    this.now.set(this.q); this.lid = this.cl; this.yaw = turnTo(this.yaw, this.want, 9, dt); this.object.rotation.y = this.yaw;
    for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.fromArray(this.q, i * 4); this.B.hips.position.set(this.hop.x + this.pos[0], this.hop.y + this.pos[1], this.hop.z + this.pos[2]);
    // look: head most, chest a little, eyes first
    const w = c.look * this.watch, h = this.object.position; const dx = this.target.x - h.x, dz = this.target.z - h.z, dy = this.target.y - h.y - this.kind.rig.height * 0.8; let a = Math.atan2(dx, dz) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const e = -Math.atan2(dy, Math.hypot(dx, dz));
    this.lookX = damp(this.lookX, Math.abs(a) > 2.4 ? 0 : clamp(a, -1.25, 1.25) * w, 10, dt); this.lookY = damp(this.lookY, clamp(e, -0.6, 0.6) * w, 10, dt);
    this.add('chest', this.lookX * 0.22, 0); this.add('neck', this.lookX * 0.3, this.lookY * 0.3); this.add('head', this.lookX * 0.48, this.lookY * 0.6);
    const ex = clamp(a * w - this.lookX, -0.45, 0.45) + this.lookX * 0.1; for (const b of this.eyes) b.rotation.set(clamp(e * w * 0.3, -0.2, 0.2), ex, 0);
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.4 + ((this.base * 7.31) % 1) * 2.6; const shut = this.blink < 0 ? Math.sin(-this.blink / 0.14 * Math.PI) : 0; for (const b of this.lids) b.rotation.x = Math.max(this.lid, shut) * 74 * D2R; if (this.B.hat) this.B.hat.position.y = this.hatY + this.hat * this.kind.rig.height;
  }
  add(n, y, x) { const b = this.B[n]; if (!b) return; q0.setFromEuler(eu.set(x, y, 0)); b.quaternion.premultiply(q0); }
  place(x, y, z) { this.object.position.set(x, y, z); }
  hand(side, out) { const b = this.B['hand' + side]; this.object.updateMatrixWorld(true); return b.getWorldPosition(out); }
}

const WALKS = { porter: 1, boar: 1, crow: 1, koi: 1 };
export async function buildCast(scene, q, world) {
  const kinds = {}, pool = {}, who = new Set(), group = new THREE.Group(); group.name = 'cast'; scene.add(group);
  await Promise.all(Object.keys(READY).map(async n => { try { const g = await new GLTFLoader().loadAsync(url((n === 'boar' ? 'stage3/boar_new' : (n === 'pot' ? 'boss/' : MAP[n] ? 'cast/sourced/' : 'cast/') + n) + '.glb')); const more = f => new GLTFLoader().loadAsync(url('stage3/' + f + '.glb')).catch(() => null); if (n === 'gardener') dress(g, ...await Promise.all([more('hat_straw'), more('tool_rake')]), n); if (n === 'cutter') dress(g, ...await Promise.all([more('hat_cloth'), more('tool_billhook')]), n); kinds[n] = n === 'boar' ? boarKind(g) : MAP[n] ? sourcedKind(g, n) : makeKind(g, n); pool[n] = []; for (let i = 0; i < READY[n]; i++) { const a = n === 'boar' ? new Boar(kinds[n]) : MAP[n] ? new Sourced(kinds[n]) : new Actor(kinds[n]); a.object.visible = false; a.free = true; group.add(a.object); pool[n].push(a); } who.add(n); } catch (e) { console.warn('[cast]', n, e.message); } }));
  const live = [], chef = new THREE.Vector3();
  const take = n => { const l = pool[n]; if (!l) return null; for (const a of l) if (a.free) { a.free = false; a.fresh = true; a.clip = null; a.object.visible = true; a.prop = null; a.px = NaN; return a; } return null; };
  const give = a => { a.free = true; a.object.visible = false; a.entry = null; if (a.prop) { world?.release?.(a.prop); a.prop = null; } };
  const clipFor = (e, a) => { // which clip, and the time in it
    const n = e.who, p = e.phase; a.ct = e.t;
    if (n === 'porter') { if (p >= 3) { a.ct = -1; return e.kind === 'ladder_low' ? 'walk_low' : 'walk'; } }
    if (n === 'macaque' && e.kind === 'monkey_swing' && p >= 3) { a.ct = -1; return 'swing'; }
    if (n === 'boar' && p >= 3) { a.ct = -1; if (Math.abs(e.x) < 6.95) return 'run'; if (p < 5) { a.ct = 1; return 'wind'; } return 'idle'; }
    if (n === 'crow' && p >= 2 && p < 5) { if (p === 4) { a.ct = Math.max(0, 0.7 - e.tta); return e.tta < 0.7 ? 'swoop' : 'fly'; } a.ct = -1; return 'fly'; }
    if (n === 'koi' && p >= 3) { a.ct = clamp(0.5 - e.tta * 0.5, 0, 1); return 'leap'; }
    if (n === 'cutter' && e.kind === 'cane_high' && (p === 2 || p === 3 && e.t < 0.75)) return p === 2 ? 'wind_high' : 'throw_high';
    if (p === 1) return 'spot'; if (p === 2) return 'wind'; if (p === 3 && e.t < 0.75) return 'throw'; if (p === 5) return e.dodged || !a.has('react_hit') ? 'react' : 'react_hit'; a.ct = -1; return 'idle';
  };
  // what they hold. The game draws the same things once they fly or lie there, so each is let go at the moment it takes over
  const h0 = new THREE.Vector3(), h1 = new THREE.Vector3();
  function hold(a, e, dt) {
    const n = e.who, swing = e.kind === 'monkey_swing', fruit = e.kind === 'splat_fruit', want = n === 'porter' ? 'prop_ladder' : swing ? 'prop_branch' : fruit && e.phase === 2 ? (e.o && e.o.old ? 'fruit_snowball' : 'fruit_persimmon') : '';
    if (a.prop && a.propName !== want) { world.release(a.prop); a.prop = null; } if (!want) return; if (!a.prop) { a.prop = world?.spawn?.(want) || null; a.propName = want; a.up = 0; if (!a.prop) return; a.prop.scale.setScalar(1); } const o = a.prop, p = a.object.position; o.visible = a.object.visible; if (!o.visible) return;
    if (n === 'porter') { // lies along the verge at his feet, comes up to the shoulder (or the hip) as he sets off, long side across the path
      a.up = e.phase >= 3 ? Math.min(1, a.up + dt / 0.45) : 0; const k = THREE.MathUtils.smoothstep(a.up, 0, 1), low = e.kind === 'ladder_low', y1 = floor(e.s) + (low ? 0.6 : 1.48); o.position.set(p.x - e.side * 0.7 * (1 - k), (p.y + 0.08) * (1 - k) + y1 * k, p.z + 0.32 * k); o.rotation.set(0, k * Math.PI / 2, (1 - k) * Math.PI / 2, 'YXZ'); return;
    }
    a.hand('L', h0); a.hand('R', h1); if (swing) { h0.add(h1).multiplyScalar(0.5); o.position.copy(h0); o.rotation.set(0, e.side < 0 ? Math.PI : 0, 0); } else { o.position.copy(h1); o.position.y += 0.1; o.rotation.set(0, 0, 0); }
  }
  // the bosses: one pot ahead of him, or a family of tanuki up the hill. Kept apart from the actors above, same bodies.
  const floor = s => world?.heightAt ? world.heightAt(s) : 0, cast = [null, null, null], GAP = [0, 4.2, -3.6], OFF = [0, 0.7, 1.3];
  const POT = { enter: 'run', idle: 'run', wind: 'wind', hurt: 'hurt', finish: 'trip', bow: 'bow', sulk: 'react' }, FAMILY = { enter: 'spot', idle: 'idle', wind: 'wind', strike: 'throw', hurt: 'react', finish: 'react', bow: 'bow', sulk: 'react' };
  function boss(dt, b) {
    const n = b && (b.id === 'pot' ? 'pot' : b.id === 'barrels' ? 'tanuki' : ''), many = !n || !who.has(n) ? 0 : n === 'pot' ? 1 : b.phase > 0 ? 3 : 1;
    for (let i = 0; i < 3; i++) {
      let a = cast[i]; if (a && (i >= many || a.kind.who !== n)) { give(a); a = cast[i] = null; } if (i >= many) continue;
      if (!a) { a = take(n); if (!a) continue; cast[i] = a; a.yaw = a.want = n === 'pot' ? 0 : 0.9; }
      const late = b.actT - i * 0.12, z = -(b.s + GAP[i]); // the family does it one after the other
      if (n === 'pot') { const c = b.act === 'strike' ? (b.what || (b.phase === 1 ? 'slam' : 'spit')) : POT[b.act] || 'run'; a.play(a.has(c) ? c : 'run', b.act === 'strike' ? 0.03 : 0.16); if (c !== 'run') a.t = b.actT; a.want = Math.atan2(chef.x - b.x, chef.z - z) * 0.6; a.place(b.x, (b.y || 0) + floor(-z), z); }
      else { const c = late < 0 ? 'idle' : b.act === 'strike' && late > 0.75 ? 'idle' : FAMILY[b.act] || 'idle'; a.play(a.has(c) ? c : 'idle', c === 'throw' ? 0.03 : 0.16); if (c !== 'idle') a.t = late; a.want = c === 'wind' || c === 'throw' ? 1.35 : Math.atan2(chef.x - b.x, chef.z - z) * 0.8 + 0.2; a.place(b.x - OFF[i], (b.y || 0) + floor(-z) + bankY(b.x - OFF[i]) + 0.04, z); }
      a.target.copy(chef); a.object.visible = true; a.update(dt, a.clip.loop === 1 || a.clip.loop === true);
    }
  }
  function update(dt, state) {
    const L = state.actors, b = state.body || state; if (b.isVector3) chef.copy(b); else chef.set(state.x, state.y + 1, -state.s); chef.y += 0.5;
    for (const a of live) a.seen = false;
    if (L) for (let i = 0; i < L.length; i++) {
      const e = L[i]; if (!who.has(e.who)) continue; let a = null; for (const c of live) if (c.entry === e && c.seed === e.seed) { a = c; break; }
      if (!a) { a = take(e.who); if (!a) continue; a.entry = e; a.seed = e.seed; live.push(a); a.want = a.yaw = e.side < 0 ? 0.9 : -0.9; }
      a.seen = true; const z = -e.s, n = clipFor(e, a); a.play(n, e.phase === 3 ? 0.03 : 0.14); if (a.ct >= 0) a.t = a.ct;
      const vx = (e.x - a.px) / Math.max(dt, 1e-4), vz = (z - a.pz) / Math.max(dt, 1e-4), moving = WALKS[e.who] && Math.hypot(vx, vz) > 0.6; a.px = e.x; a.pz = z;
      if (e.who === 'koi') { a.want = a.yaw = -e.side * Math.PI / 2; a.tilt = Math.atan2(7.2 * clamp(e.tta, -1, 1), 3); } else if (moving) a.want = Math.atan2(vx, vz); else if (e.phase >= 2 && e.phase < 5 && e.o) a.want = Math.atan2(e.o.x - e.x, -e.o.s - z); else if (e.phase >= 1) a.want = Math.atan2(chef.x - e.x, chef.z - z) * 0.75 + (e.side < 0 ? 0.3 : -0.3);
      let y = (e.y || 0) + floor(e.s) + (e.who === 'koi' ? 0 : bankY(e.x)); if (e.who === 'kappa') y -= a.kind.rig.height * 1.1 * (e.phase === 0 ? 1 : e.phase === 1 ? 1 - THREE.MathUtils.smoothstep(e.t, 0, 0.35) : e.phase === 5 ? THREE.MathUtils.smoothstep(e.t, 0.9, 1.4) : 0);
      a.place(e.x, y, z); a.target.copy(chef); a.object.visible = Math.abs(z - chef.z) < 110 && !(e.who === 'koi' && e.y < -1.2); if (a.object.visible) { if (a.ct < 0 && a.clip.pace) { a.t += dt * clamp(Math.hypot(vx, vz) / a.clip.pace, 0.4, 1.6); a.update(dt, false); } else a.update(dt, a.ct < 0); }   // steps keep to the speed over the ground, so planted feet stay put
      if (e.kind !== 'barrel_sake') hold(a, e, dt);
      // the barrel waits in front of him until he bumps it
      if (e.kind === 'barrel_sake') { if (e.phase < 3 && !a.prop) { a.prop = world?.spawn?.('barrel_sake') || null; } if (a.prop) { if (e.phase >= 3) { world.release(a.prop); a.prop = null; } else { const d = 0.5 + a.kind.rig.height * 0.42; a.prop.position.set(e.x + Math.sin(a.yaw) * d, e.y || 0, z + Math.cos(a.yaw) * d); a.prop.rotation.set(0, a.yaw, 0); } } }
    }
    boss(dt, state.boss || null);
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].seen) { give(live[i]); live[i] = live[live.length - 1]; live.pop(); }
  }
  return { update, who, kinds, live, group };
}
