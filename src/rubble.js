// Broken things: boards, staves, stones, fish. Real physics (Jolt, vendor/jolt) moves them; it never decides a hit and nothing in the rules looks at it.
//   const rubble = createRubble(scene, q);            nothing is loaded yet
//   rubble.warm();                                    after the title shows: fetches the pieces, then the physics. A promise, safe to forget
//   rubble.burst({ kind, s, x, y, vx, vy, vz, n })    n = how many pieces, or more: 1.5 = half as many again; wild = how far they scatter. False while nothing is ready: use a plain burst then. kind = an obstacle ('crate_fish'), 'path', or one piece ('stone')
//   rubble.update(dt, state)                          once a frame, after the world. dt already slowed by slow motion. state: s, x, y, view.k
//   rubble.clear()                                    a new run
// x across, y up, vx vy vz in the scene's own axes: he runs towards -z, so a piece thrown ahead has a negative vz.
// mode 'jolt' = physics, 'plain' = the same pieces on simple arcs (slow phones, or when the physics did not load), '' = not ready.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const TILE = 24, FLOORS = 7, REACH = 34, FADE = .45, G = -22; // G: a little stronger than real, like his own jump
// n = how many exist; r = shape; m = weight in kg; f = grip; b = bounce; size = the scales they come in
export const PIECES = {
  plank: { n: 64, r: 'box', m: 3, f: .6, b: .18, size: [1, .8, 1.15, .6] }, stick: { n: 40, r: 'box', m: 3, f: .6, b: .2, size: [1, .75, 1.25] }, stave: { n: 40, r: 'hull', m: 2, f: .5, b: .22, size: [1, .85, 1.1] },
  cane: { n: 36, r: 'capsule', m: 1.2, f: .45, b: .3, size: [1, .7, 1.3] }, stone: { n: 64, r: 'hull', m: 9, f: .75, b: .12, size: [1, .6, .8, 1.3] }, shard: { n: 32, r: 'hull', m: .8, f: .45, b: .3, size: [1, .75, 1.2] },
  fish: { n: 18, r: 'box', m: 1, f: .25, b: .3, size: [1, 1.2, .85] }, cabbage: { n: 14, r: 'ball', m: 1.5, f: .6, b: .35, size: [1, .85, 1.1] }, hoop: { n: 12, r: 'hoop', m: 1, f: .6, b: .4, size: [1, 1.12] },
};
// what each thing on the path breaks into, and how big it stood: [half width, height, half depth]
export const BREAKS = {
  crate_fish: [{ plank: 9, stick: 4, fish: 6 }, 1.1, 1, .5], barrel_roll: [{ stave: 11, hoop: 2, stick: 1 }, 1, 1, .5], barrel_sake: [{ stave: 11, hoop: 2, stick: 1 }, .9, 1, .5], basket_bamboo: [{ cane: 9, cabbage: 5 }, .9, .95, .6],
  pan_hot: [{ stone: 7, stick: 5, fish: 2 }, 1, .9, .6], board_knives: [{ plank: 8, stick: 3, cabbage: 2 }, 1, 1, .3], beam_noren: [{ stick: 7, plank: 4, cane: 3 }, 1.3, 2.6, .4], pole_bamboo: [{ cane: 14 }, 1.3, 2.4, .4],
  cart_noodle: [{ plank: 14, stick: 9, shard: 9, hoop: 2 }, 1.2, 2.6, .9], lantern_fallen: [{ stone: 16 }, 1.2, 2.2, 1], bowls_topple: [{ shard: 14, plank: 2 }, .9, 1, .4], maki_belt: [{ plank: 8, shard: 6, cane: 3 }, 1.2, .8, .6],
  branch_fallen: [{ stick: 10 }, 1.3, .8, .3], fish_rack: [{ cane: 7, fish: 7 }, 1.3, 2, .3], bunting: [{ cane: 6 }, 1.3, 2.4, .3], umbrella_roll: [{ cane: 9 }, .9, 1, .5], ladder_high: [{ stick: 9 }, 1.4, 1.4, .3], ladder_low: [{ stick: 9 }, 1.4, .8, .3],
  path: [{ stone: 5 }, .5, .1, .5], other: [{ plank: 6, stick: 5 }, .9, .9, .5],
};
const KEYS = Object.keys(PIECES), rnd = (a, b) => a + Math.random() * (b - a), url = f => new URL('../' + f, import.meta.url).href;
let joltFile = null; // compiled once a page, shared by everybody
export const loadJolt = () => joltFile ||= import('../vendor/jolt/jolt-physics.wasm.js').then(m => m.default({ locateFile: f => url('vendor/jolt/' + f) }));

export function createRubble(scene, q, { jolt = q !== 'low' } = {}) {
  const share = q === 'low' ? .5 : 1, group = new THREE.Group(); group.name = 'rubble'; group.visible = false; scene.add(group);
  let N = 0; const first = {}, count = {}; for (const k of KEYS) { first[k] = N; count[k] = Math.ceil(PIECES[k].n * share); N += count[k]; }
  // one row a piece. on: 0 gone, 1 flying or lying, 2 shrinking away
  const on = new Uint8Array(N), kindOf = new Uint8Array(N), t = new Float32Array(N), life = new Float32Array(N), size = new Float32Array(N), kicked = new Float32Array(N), half = new Float32Array(N), P = new Float32Array(N * 3), Q = new Float32Array(N * 4), V = new Float32Array(N * 3), W = new Float32Array(N * 3), next = {}, mesh = {}, asleep = new Uint8Array(N);
  KEYS.forEach((k, j) => { next[k] = 0; for (let i = 0; i < count[k]; i++) { const p = first[k] + i, S = PIECES[k].size; kindOf[p] = j; size[p] = S[i % S.length]; } });
  const parts = {}, m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), e3 = new THREE.Euler(), spin = new THREE.Quaternion();
  let mode = '', live = 0, s0 = 0, wait = null, heightAt = null, J = null, F = null, api = null, stats = { step: 0, all: 0 };
  // the path steps down and up between tiles, and the whole world slides with his own ground: the physics keeps one height for good
  let cur = 0, known = -1, knownY = 0, moved = false; const base = Int32Array.from({ length: FLOORS }, () => -99999), ground = s => heightAt ? heightAt(s) || 0 : 0;
  const follow = s => { const i = Math.floor(s / TILE), was = cur; if (known < 0) { known = i; knownY = 0; } cur = knownY - ground(known * TILE + .5); if (i !== known) { knownY = ground(i * TILE + .5) + cur; known = i; } moved = Math.abs(cur - was) > 1e-5; if (moved && live) for (let p = 0; p < N; p++) if (on[p]) P[p * 3 + 1] += was - cur; };

  const pieces = async () => {
    const g = (await new GLTFLoader().loadAsync(url('assets/hunted/hunted.glb'))).scene; g.updateMatrixWorld(true); api.model = g;
    for (const k of KEYS) {
      const o = g.getObjectByName('p_' + k), geo = o.geometry.clone(), mat = o.material; geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new THREE.Vector3()), h = geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5); geo.translate(-c.x, -c.y, -c.z); parts[k] = { geo, h };
      const m = mesh[k] = new THREE.InstancedMesh(geo, mat, count[k]); m.name = 'rubble_' + k; m.frustumCulled = false; m.castShadow = q !== 'low'; m.receiveShadow = true; m.count = count[k]; m.instanceMatrix.array.fill(0); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m);
      const a = Math.min(h.x, h.y, h.z); for (let i = 0; i < count[k]; i++) half[first[k] + i] = a * size[first[k] + i];
    }
    for (const c of [...scene.children]) if (!heightAt && c.userData.heightAt) heightAt = c.userData.heightAt;
    // the graphics card gets its pictures and programs now, not at the first crash
    const r = scene.userData.renderer, cam = scene.userData.camera; if (r && cam) { mesh.plank.material.name ||= 'hunted'; for (const n of ['map', 'normalMap', 'roughnessMap']) if (mesh.plank.material[n]) r.initTexture(mesh.plank.material[n]); try { group.visible = true; const done = r.compileAsync(group, cam, scene); group.visible = false; await done; } catch { /* then it compiles at the first burst */ } }
  };

  const physics = async () => {
    J = await loadJolt(); const set = new J.JoltSettings(); set.mMaxBodies = N + 32; set.mMaxBodyPairs = 4096; set.mMaxContactConstraints = 2048;
    const pair = new J.ObjectLayerPairFilterTable(2); pair.EnableCollision(0, 1); pair.EnableCollision(1, 1); const b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1), bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(0, b0); bp.MapObjectToBroadPhaseLayer(1, b1);
    set.mObjectLayerPairFilter = pair; set.mBroadPhaseLayerInterface = bp; set.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
    const world = new J.JoltInterface(set); J.destroy(set); J.destroy(b0); J.destroy(b1); const sys = world.GetPhysicsSystem(), B = sys.GetBodyInterface(), v = new J.Vec3(0, 0, 0), w = new J.Vec3(0, 0, 0), at = new J.RVec3(0, 0, 0), rot = new J.Quat(0, 0, 0, 1);
    v.Set(0, G, 0); sys.SetGravity(v); const ps = sys.GetPhysicsSettings(); ps.mNumVelocitySteps = 4; ps.mNumPositionSteps = 1; ps.mTimeBeforeSleep = .25; ps.mPointVelocitySleepThreshold = .12; sys.SetPhysicsSettings(ps);
    const box = (x, y, z, r = .02) => { v.Set(x, y, z); return new J.BoxShape(v, Math.min(r, x * .4, y * .4, z * .4), null); };
    const hull = pts => { const h = new J.ConvexHullShapeSettings(); h.mMaxConvexRadius = .01; for (let i = 0; i < pts.length; i += 3) { v.Set(pts[i], pts[i + 1], pts[i + 2]); h.mPoints.push_back(v); } const r = h.Create(); if (r.HasError()) throw new Error('hull: ' + r.GetError().c_str()); const sh = r.Get(); sh.AddRef(); J.destroy(h); return sh; };
    const turned = sh => { const c = new J.RotatedTranslatedShapeSettings(v, rot, sh), o = c.Create(); if (o.HasError()) throw new Error('turned: ' + o.GetError().c_str()); const r = o.Get(); r.AddRef(); J.destroy(c); return r; };
    // the ground of one tile: the path, and the banks rising on both sides (the numbers of BX and BY in world.js)
    const tile = (() => { const c = new J.StaticCompoundShapeSettings(), put = (x, y, a, hx) => { const b = box(hx, .5, TILE / 2 + .02); v.Set(x, y, 0); rot.Set(0, 0, Math.sin(a / 2), Math.cos(a / 2)); c.AddShapeShape(v, rot, b, 0); }; put(0, -.5, 0, 6); for (const d of [-1, 1]) { put(d * 8.6, -.24, d * .12, 3); put(d * 14, 1.7, d * .42, 4); } const r = c.Create(), s = r.Get(); s.AddRef(); J.destroy(c); return s; })();
    const make = (shape, motion, layer, f, b) => { rot.Set(0, 0, 0, 1); const c = new J.BodyCreationSettings(shape, at, rot, motion, layer); c.mFriction = f; c.mRestitution = b; return c; }, floors = [];
    for (let i = 0; i < FLOORS; i++) { at.Set(0, -200 - i * 20, 0); const c = make(tile, J.EMotionType_Static, 0, .8, 0), b = B.CreateBody(c); B.AddBody(b.GetID(), J.EActivation_DontActivate); J.destroy(c); floors.push(b); }
    at.Set(0, -400, 0); const bull = (() => { const c = make(box(1.25, 1.5, 2.6, .2), J.EMotionType_Kinematic, 1, .3, .1), b = B.CreateBody(c); B.AddBody(b.GetID(), J.EActivation_DontActivate); J.destroy(c); return b; })(); // the boar, as a moving block the pieces bounce off
    const body = new Array(N), id = new Array(N), shape = {};
    for (let p = 0; p < N; p++) {
      const k = KEYS[kindOf[p]], K = PIECES[k], g = size[p], h = parts[k].h, tag = k + g; let s = shape[tag];
      if (!s) {
        if (K.r === 'box') s = box(h.x * g * .96, h.y * g * .92, h.z * g * .9, .01); else if (K.r === 'ball') s = new J.SphereShape(h.x * g * .9, null);
        else if (K.r === 'capsule') { rot.Set(0, 0, Math.SQRT1_2, Math.SQRT1_2); v.Set(0, 0, 0); s = turned(new J.CapsuleShapeSettings(h.x * g - h.y * g, h.y * g * .9)); }
        else if (K.r === 'hoop') { rot.Set(Math.SQRT1_2, 0, 0, Math.SQRT1_2); v.Set(0, 0, 0); s = turned(new J.CylinderShapeSettings(Math.max(.03, h.z * g), h.x * g, .01)); }
        else { const a = parts[k].geo.attributes.position, pts = []; const seen = new Set(); for (let i = 0; i < a.count; i++) { const n = Math.round(a.getX(i) * 200) + ',' + Math.round(a.getY(i) * 200) + ',' + Math.round(a.getZ(i) * 200); if (seen.has(n)) continue; seen.add(n); pts.push(a.getX(i) * g, a.getY(i) * g, a.getZ(i) * g); } s = hull(pts); }
        s.AddRef(); shape[tag] = s;
      }
      at.Set((p % 20) * 3, -600, Math.floor(p / 20) * 3); const c = make(s, J.EMotionType_Dynamic, 1, K.f, K.b); c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = K.m * g * g; c.mLinearDamping = .08; c.mAngularDamping = .25; c.mMaxAngularVelocity = 28;
      const b = body[p] = B.CreateBody(c); id[p] = b.GetID(); J.destroy(c); if (p % 60 === 59) await new Promise(r => setTimeout(r, 0)); // never a long stop on the title screen
    }
    const pointer = J.getPointer, park = p => { if (body[p].IsInBroadPhase()) B.RemoveBody(id[p]); };
    F = {
      body, park, world, bytes: () => J.HEAPF32.byteLength,
      put(p) { const a = p * 3, b = p * 4; at.Set(P[a], P[a + 1] + cur, P[a + 2] + s0); rot.Set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]); v.Set(V[a], V[a + 1], V[a + 2]); w.Set(W[a], W[a + 1], W[a + 2]); park(p); B.SetPositionRotationAndVelocity(id[p], at, rot, v, w); B.AddBody(id[p], J.EActivation_Activate); },
      push(p, x, y, z) { v.Set(x, y, z); B.SetLinearVelocity(id[p], v); w.Set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); B.SetAngularVelocity(id[p], w); },
      floors(s) { const i0 = Math.floor(s / TILE) - 2; for (let n = 0; n < FLOORS; n++) { const i = i0 + n, k = ((i % FLOORS) + FLOORS) % FLOORS; if (base[k] === i) continue; base[k] = i; at.Set(0, i < 0 ? cur + ground(.5) : ground(i * TILE + .5) + cur, s0 - (i + .5) * TILE); rot.Set(0, 0, 0, 1); B.SetPositionAndRotation(floors[k].GetID(), at, rot, J.EActivation_DontActivate); } },
      bull: false, ram(h, dt) { const go = !!h && dt > 0; if (go) { at.Set(h.x, h.y + cur + 1.9, s0 - h.s); rot.Set(0, 0, 0, 1); if (!this.bull) B.SetPositionAndRotation(bull.GetID(), at, rot, J.EActivation_Activate); else B.MoveKinematic(bull.GetID(), at, rot, dt); } else if (this.bull) { at.Set(0, -400, 0); rot.Set(0, 0, 0, 1); v.Set(0, 0, 0); B.SetPositionAndRotation(bull.GetID(), at, rot, J.EActivation_DontActivate); B.SetLinearAndAngularVelocity(bull.GetID(), v, v); } this.bull = go; },
      step(dt) { world.Step(dt, dt > .019 ? 2 : 1); },
      read(p) { const b = body[p]; if (!b.IsActive()) { asleep[p] = 1; return; } asleep[p] = 0; const H = J.HEAPF32; let i = pointer(b.GetPosition()) >> 2; const a = p * 3, c = p * 4; P[a] = H[i]; P[a + 1] = H[i + 1] - cur; P[a + 2] = H[i + 2] - s0; i = pointer(b.GetRotation()) >> 2; Q[c] = H[i]; Q[c + 1] = H[i + 1]; Q[c + 2] = H[i + 2]; Q[c + 3] = H[i + 3]; },
    };
  };

  const gone = p => { if (!on[p]) return; on[p] = 0; live--; F?.park(p); const k = KEYS[kindOf[p]], m = mesh[k].instanceMatrix, i = (p - first[k]) * 16; m.array.fill(0, i, i + 16); m.needsUpdate = true; };
  const throw_ = (k, x, y, z, w, h, d, vx, vy, vz, wild) => {
    const p = first[k] + next[k]; next[k] = (next[k] + 1) % count[k]; gone(p); const a = p * 3, b = p * 4, ux = rnd(-1, 1), uz = rnd(-1, 1); on[p] = 1; live++; t[p] = 0; kicked[p] = 0; asleep[p] = 0; life[p] = rnd(6, 9);
    P[a] = x + ux * w; P[a + 1] = Math.max(y + rnd(.12, 1) * h, y + half[p] + .03); P[a + 2] = z + uz * d; V[a] = vx + ux * wild * rnd(.5, 1.2) + rnd(-.6, .6); V[a + 1] = vy + rnd(.1, 1) * wild * .75; V[a + 2] = vz * rnd(.55, 1.1) + uz * wild * .5; W[a] = rnd(-11, 11); W[a + 1] = rnd(-11, 11); W[a + 2] = rnd(-11, 11);
    e3.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); q4.setFromEuler(e3); Q[b] = q4.x; Q[b + 1] = q4.y; Q[b + 2] = q4.z; Q[b + 3] = q4.w; if (F) F.put(p);
  };
  const draw = p => { const k = KEYS[kindOf[p]], a = p * 3, b = p * 4, g = size[p] * (on[p] === 2 ? Math.max(.001, 1 - t[p] / FADE) : 1); p3.set(P[a], P[a + 1], P[a + 2]); q4.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]); s3.set(g, g, g); m4.compose(p3, q4, s3).toArray(mesh[k].instanceMatrix.array, (p - first[k]) * 16); };
  // no physics: an arc, a floor, one or two bounces, then it lies still
  const arc = (p, dt) => {
    if (asleep[p]) return; const a = p * 3, b = p * 4, K = PIECES[KEYS[kindOf[p]]], f = ground(-P[a + 2]) + half[p]; V[a + 1] += G * dt; for (let i = 0; i < 3; i++) P[a + i] += V[a + i] * dt;
    if (P[a + 1] < f && V[a + 1] < 0) { P[a + 1] = f; const hard = -V[a + 1]; V[a + 1] = hard > 1.6 ? hard * K.b : 0; V[a] *= .55; V[a + 2] *= .55; W[a] *= .5; W[a + 1] *= .5; W[a + 2] *= .5; if (hard < 1.6 && Math.abs(V[a]) + Math.abs(V[a + 2]) < .5) { asleep[p] = 1; q4.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]); e3.setFromQuaternion(q4, 'YXZ'); if (K.r === 'box' || K.r === 'hull') { e3.x = e3.z = 0; q4.setFromEuler(e3); Q[b] = q4.x; Q[b + 1] = q4.y; Q[b + 2] = q4.z; Q[b + 3] = q4.w; } } }
    e3.set(W[a] * dt, W[a + 1] * dt, W[a + 2] * dt); spin.setFromEuler(e3); q4.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]).premultiply(spin).normalize(); Q[b] = q4.x; Q[b + 1] = q4.y; Q[b + 2] = q4.z; Q[b + 3] = q4.w;
  };

  api = {
    group, stats, model: null, get ready() { return mode !== ''; }, get mode() { return mode; }, get live() { return live; }, get total() { return N; }, get bytes() { return F ? F.bytes() : 0; },
    set ground(f) { heightAt = f; },
    // Loads once. Pieces first; if the physics fails they still fly on plain arcs.
    warm() { return wait ||= (async () => { try { await pieces(); } catch (e) { console.warn('[rubble] no pieces, plain bursts stay:', e?.message || e); return false; } if (jolt) try { await physics(); } catch (e) { F = null; console.warn('[rubble] no physics, plain arcs:', e?.message || e, globalThis.process ? e?.stack : ''); } mode = F ? 'jolt' : 'plain'; return true; })(); },
    burst(o) {
      if (!mode) return false; const one = PIECES[o.kind], B = one ? null : BREAKS[String(o.kind).replace(/_old$/, '')] || BREAKS.other, vx = o.vx || 0, vy = o.vy ?? 3.5, vz = o.vz || 0, x = o.x || 0, y = o.y || 0, z = -(o.s || 0), wild = o.wild ?? 3.2;
      if (!live) { known = -1; cur = 0; base.fill(-99999); s0 = Math.floor((o.s || 0) / TILE) * TILE; } // nothing lies about: count metres and heights afresh from here
      group.visible = true; follow(o.s || 0); if (F) F.floors(o.s || 0);
      const full = live > N * .5 ? .6 : 1; // much lies about already: fewer new ones, or a crowded frame passes 3 ms
      if (one) { for (let i = Math.ceil((o.n || 6) * share * full); i > 0; i--) throw_(o.kind, x, y, z, o.w ?? .35, o.h ?? .3, o.d ?? .35, vx, vy, vz, wild); return true; }
      let sum = 0; for (const k in B[0]) sum += B[0][k]; const mul = (o.n ? o.n / sum : o.more || 1) * share * full; for (const k in B[0]) for (let i = Math.max(1, Math.round(B[0][k] * mul)); i > 0; i--) throw_(k, x, y, z, B[1], B[2], B[3], vx, vy, vz, wild); return true;
    },
    // the ground shakes: what lies within r metres hops
    thump(s, x, r, up) { if (!mode) return; for (let p = 0; p < N; p++) { if (on[p] !== 1) continue; const a = p * 3, dx = P[a] - x, dz = P[a + 2] + s, d = dx * dx + dz * dz; if (d > r * r || (!asleep[p] && Math.abs(V[a + 1]) > 1 && !F)) continue; const k = (1 - Math.sqrt(d) / r) * up; if (k < .5) continue; V[a] = rnd(-.6, .6) + dx * .3; V[a + 1] = k; V[a + 2] = rnd(-.6, .6); asleep[p] = 0; if (F) F.push(p, V[a], V[a + 1], V[a + 2]); } },
    update(dt, st, boar = null) {
      if (!live) { if (group.visible) group.visible = false; if (F?.bull) F.ram(null, 0); return; } const T0 = performance.now(), run = dt > .0005, d = Math.min(dt, 1 / 24); follow(st.s);
      if (F && run) { F.floors(st.s); F.ram(boar, d); F.step(d); } const T1 = performance.now(), back = st.s - 12 - REACH * (st.view?.k || 0), cx = st.x || 0, low = (st.y || 0) < .9;
      for (let p = 0; p < N; p++) {
        if (!on[p]) continue; const a = p * 3; if (run) { t[p] += d; if (F) F.read(p); else arc(p, d); } const s = -P[a + 2];
        if (on[p] === 1) {
          if (t[p] > life[p] || s < back || P[a + 1] < -9) { on[p] = 2; t[p] = 0; }
          else if (low && run && kicked[p] <= 0 && s > st.s - .2 && s < st.s + 1.1 && P[a + 1] < 1 && Math.abs(P[a] - cx) < .75) { kicked[p] = .5; const o = (P[a] - cx || rnd(-.1, .1)) < 0 ? -1 : 1, vx = o * rnd(2.5, 4.5), vy = rnd(1.8, 3.4), vz = -(st.speed || 8) * rnd(.5, .85); if (F) F.push(p, vx, vy, vz); else { V[a] = vx; V[a + 1] = vy; V[a + 2] = vz; asleep[p] = 0; } } // his feet send it aside
          else if (kicked[p] > 0) kicked[p] -= d;
        } else if (t[p] > FADE) { gone(p); continue; }
        if (!asleep[p] || on[p] === 2 || moved) { draw(p); mesh[KEYS[kindOf[p]]].instanceMatrix.needsUpdate = true; }
      }
      stats.step = T1 - T0; stats.all = performance.now() - T0;
    },
    clear() { for (let p = 0; p < N; p++) if (on[p]) gone(p); group.visible = false; known = -1; cur = 0; s0 = 0; base.fill(-99999); if (F?.bull) F.ram(null, 0); },
  };
  return api;
}
