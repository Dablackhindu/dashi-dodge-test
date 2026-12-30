// The three bosses, drawn from state.boss (rules in boss.js) by turning the parts of the models. There are no clips.
// The models face +z, which is towards the chef: the boss is ahead of him at z = -s.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const url = f => new URL('../assets/world/sourced/' + f, import.meta.url).href;
const FILES = { pot: 'boss_pot.glb', kitchen: 'boss_kitchen.glb', barrels: 'boss_barrels.glb' };
const { clamp, smoothstep } = THREE.MathUtils, { sin, abs, max, min, PI } = Math;
const mix = (rate, dt) => 1 - Math.exp(-rate * dt);
const NAMES = ['', 'barrel_1', 'barrel_2', 'barrel_3', 'barrel_4', 'barrel_5', 'barrel_6'];
const WHEEL = 0.66, BARREL = 0.58, ROLL = 1.1;

// A pose is a set of numbers. Every frame: write the wanted pose in W, then ease P to it.
const POSE = ['y', 'pitch', 'roll', 'yaw', 'squash', 'aRx', 'aRz', 'fRx', 'aLx', 'aLz', 'fLx', 'lid', 'lidTilt', 'jaw', 'brow', 'shut', 'run'];
const pose = () => { const o = {}; for (const k of POSE) o[k] = 0; return o; };

export function createBossView(scene, loader, world = null) {
  const mut = { barrels: null, kitchen: null, pot: null }, find = (o, n) => o.getObjectByName(n); let biters = [], legs = [], second = null, grown = 0; // what they grow from the second round on
  const group = new THREE.Group(); group.name = 'boss_view'; scene.add(group);
  const M = {}, P = pose(), W = pose(), rolled = new Float32Array(7).fill(-1);
  let id = null, act = '', actT = 0, phase = 0, clock = 0, lastS = 0, wheel = 0, slosh = 0, next = 6, fresh = true, loading = null;

  function take(name, gltf) {
    const root = new THREE.Group(), n = {}, rest = {}; root.name = 'boss_' + name; root.add(gltf.scene); root.visible = false;
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } if (o.name) { n[o.name] = o; rest[o.name] = o.position.clone(); } });
    group.add(root); M[name] = { root, n, rest }; string(name, M[name]);
  }
  // ---- the staked coins (boss bet): he wears them on red cords, one coin for each coin staked, 50 at most ----
  // state.bet = sim.bet. Worn from the moment the bet is on; if it ends while he bows the coins fly to the chef, if it ends in the fight they are his to keep.
  const COINS = 50, SPOT = {}, cord = {}, from = new Float32Array(COINS * 3), one = new THREE.Vector3(), two = new THREE.Vector3(), scl = new THREE.Vector3(), qt = new THREE.Quaternion(), qs = new THREE.Quaternion(), eu = new THREE.Euler(), mt = new THREE.Matrix4(), ml = new THREE.Matrix4(), FACE = new THREE.Vector3(0, 0, 1); let stake = 0, fly = 9, won = false, kept = false;
  const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const purse = new THREE.InstancedMesh(mergeGeometries([paint(new THREE.CylinderGeometry(.5, .5, .10, 20).rotateX(PI / 2), '#f0a828'), paint(new THREE.TorusGeometry(.44, .075, 6, 20), '#ffd45e'), paint(new THREE.BoxGeometry(.24, .24, .125), '#7a4310')]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .32, emissive: '#8a4a00', emissiveIntensity: .45 }), COINS);
  purse.name = 'boss_coins'; purse.frustumCulled = false; purse.castShadow = true; purse.visible = false; purse.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(purse);
  function string(name, m) { // where each coin hangs: found once, by looking at the model from outside
    const list = [], ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), runs = []; m.root.updateMatrixWorld(true);
    const at = (nodes, far, fall) => { ray.set(o, d); const h = ray.intersectObjects(nodes, true).find(h => h.point.z < far); return h ? h.point.clone().addScaledVector(d, -.07) : fall; };
    if (name === 'pot') { const on = [m.n.body, m.n.jaw].filter(Boolean), ring = (n, wide, y) => { const r = []; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = u * wide, h = y(abs(u)); d.set(-sin(a), 0, -Math.cos(a)); o.set(sin(a) * 4, h, Math.cos(a) * 4); const p = at(on, 9, new THREE.Vector3(sin(a) * 1.45, h, Math.cos(a) * 1.45)); r.push({ p, n: d.clone().negate() }); } runs.push(r); }; ring(20, 1.9, () => 2.62); ring(30, 1.42, u => .66 + 1.5 * u ** 2.1); }
    else if (name === 'kitchen') { const on = [m.n.body, m.n.counter].filter(Boolean), swag = (n, w, y, sag, k, z) => { const r = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), x = (u * 2 - 1) * w, h = y - sag * abs(sin(u * PI * k)); d.set(0, 0, -1); o.set(x, h, 6); r.push({ p: z ? new THREE.Vector3(x, h, z) : at(on, 1.35, new THREE.Vector3(x, h, 1.2)), n: new THREE.Vector3(0, 0, 1) }); } runs.push(r); }; swag(18, .95, 3.12, .2, 2, 0); swag(18, .92, 2.2, .42, 1, 1.24); swag(14, .7, 1.42, .2, 2, 0); }
    else { // he stands end on to the chef: rings of seven on the barrel ends that show, whichever side of the path he is on; the rest along the side that passes him
      for (const [b, sides] of [[3, [1]], [5, [1]], [6, [1, -1]], [4, [-1]], [1, [-1]]]) { const k = m.n[NAMES[b]]; if (k) for (const e of sides) for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; list.push({ on: k, p: new THREE.Vector3(e * .69, Math.cos(a) * .36, sin(a) * .36), n: new THREE.Vector3(e, 0, 0) }); } }
      for (const b of [2, 5]) { const k = m.n[NAMES[b]]; if (k) for (let i = 0; i < 4; i++) list.push({ on: k, p: new THREE.Vector3((i - 1.5) * .3, .1, BARREL + .04), n: FACE }); } }
    for (const r of runs) { for (const c of r) list.push({ on: m.root, ...c }); const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r.map(c => c.p.clone().addScaledVector(c.n, -.02))), 60, .035, 6), new THREE.MeshStandardMaterial({ color: '#c0281c', roughness: .7 })); t.castShadow = true; t.visible = false; m.root.add(t); (cord[name] ||= []).push(t); }
    SPOT[name] = list.map(c => ({ on: c.on, p: c.p, q: new THREE.Quaternion().setFromUnitVectors(FACE, c.n) }));
  }
  function coins(state, dt, b) { // allocates nothing
    const bet = state.bet, on = bet?.id === 'boss' && bet.step === 'on', L = SPOT[id]; if (on) { if (!stake) fly = 9; stake = min(COINS, max(1, Math.round(bet.stake || 0))); won = kept = false; } else if (stake && b && b.act !== 'bow') kept = true; /* the bet went while he still fought: lost */ else if (stake && !won && !kept && fly > 8 && b?.act === 'bow') { won = true; fly = 0; for (const k in cord) for (const t of cord[k]) t.visible = false; for (let i = 0; i < stake; i++) { purse.getMatrixAt(i, mt); one.setFromMatrixPosition(mt); one.toArray(from, i * 3); } }
    if (fly < 8) { // home to the chef, one after the other
      fly += dt; for (let i = 0; i < stake; i++) { const u = clamp((fly - i * .012) / .75, 0, 1), k = u * u * (3 - 2 * u); one.fromArray(from, i * 3); two.set(state.x, state.y + 1.1, -state.s); one.lerp(two, k); one.y += sin(u * PI) * 1.3; qt.setFromEuler(eu.set(u * 9 + i, i, 0)); purse.setMatrixAt(i, mt.compose(one, qt, scl.setScalar(u < 1 ? .27 * (1 - .45 * u) : 0))); } purse.instanceMatrix.needsUpdate = true; if (fly > 1.5) { stake = 0; fly = 9; won = false; purse.visible = false; } return; }
    const worn = stake > 0 && !!b && !!L; purse.visible = worn; for (const k in cord) for (const t of cord[k]) t.visible = worn && k === id; if (!worn) { if (!b && !on) stake = 0; return; }
    M[id].root.updateMatrixWorld(true); purse.count = min(stake, L.length); const shake = act === 'strike' || act === 'hurt' ? 1 : .35;
    for (let i = 0; i < purse.count; i++) { const c = L[i * 19 % L.length], w = clock * 11 + i * 1.7; let show = c.on.visible ? 1 : 0; ml.compose(c.p, qs.copy(c.q).multiply(qt.setFromEuler(eu.set(.30 * shake * sin(w) - .12, .35 * shake * sin(w * .7 + 1), .3 * sin(w * .5)))), scl.setScalar(max(.0001, .27 * show))); purse.setMatrixAt(i, mt.multiplyMatrices(c.on.matrixWorld, ml)); } purse.instanceMatrix.needsUpdate = true;
  }

  const load = models => loading ||= Promise.all(Object.keys(FILES).map(async k => {
    try { take(k, await loader.loadAsync(url(FILES[k]))); } catch (e) { console.warn('[boss]', k, e?.message || e); }
    if (M.pot?.n.rope) M.pot.n.rope.visible = false; // no shrine rope on a boss: shrines are never mocked
  }));
  const grow = (id, models) => { // the models come from alive/ride.js, once
    const m = M[id], src = models[{ barrels: 'mut_barrel_teeth', kitchen: 'mut_cart_legs', pot: 'mut_pot_head' }[id]]; if (!m || !src) return; const g = mut[id] = new THREE.Group(); g.visible = false; m.root.add(g);
    if (id === 'barrels') for (let i = 0; i < 3; i++) { const o = src.clone(); o.position.set((i - 1) * 1.55, 0, 2.1 + (i % 2) * .5); const keg = m.n[NAMES[1]]?.clone(); if (keg) { keg.position.set(0, .64, -.02); keg.rotation.set(0, 0, 0); keg.scale.setScalar(.6 / BARREL); keg.visible = true; o.add(keg); } g.add(o); biters.push({ o, top: find(o, 'jaw_top'), bot: find(o, 'jaw_bot'), tongue: find(o, 'tongue') }); }
    else if (id === 'kitchen') { g.add(src); legs = ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br'].map(n => find(src, n)); }
    else { src.position.set(-1.0, 1.85, .12); src.scale.setScalar(.72); src.rotation.order = 'YXZ'; g.add(src); second = { o: src, jaw: find(src, 'jaw'), lid: find(src, 'lid') }; }
  };
  const mutate = (id, m, b) => {
    const on = grown > 0 && !!mut[id]; if (mut[id]) mut[id].visible = on; if (id === 'kitchen') for (const n of ['wheel_L', 'wheel_R']) if (m.n[n]) m.n[n].visible = !on; if (!on) return; const c = clock, bite = act === 'strike' ? 1 : act === 'wind' ? .6 : .3;
    if (id === 'barrels') for (let i = 0; i < biters.length; i++) { const k = biters[i], u = abs(sin(c * 5.5 + i * 1.1)); k.o.position.y = u * .5 * (.5 + bite); k.o.rotation.set(.12 * sin(c * 5 + i), .25 * sin(c * 2 + i), .1 * sin(c * 7 + i)); const j = (.25 + .5 * bite) * abs(sin(c * 7 + i)); if (k.top) k.top.rotation.x = -j; if (k.bot) k.bot.rotation.x = j * .5; if (k.tongue) k.tongue.rotation.y = .4 * sin(c * 9 + i); }
    else if (id === 'kitchen') { m.root.position.y += .3 + .08 * abs(sin(c * 11)); mut.kitchen.position.y = -.12; for (let i = 0; i < 4; i++) if (legs[i]) { const u = c * 11 + (i === 0 || i === 3 ? 0 : PI); legs[i].rotation.set(.55 * sin(u), 0, 0); } }
    else { const k = second; k.o.rotation.set(.1 * sin(c * 6), .1 + .35 * sin(c * 1.7), .55 + .07 * sin(c * 8)); if (k.jaw) k.jaw.rotation.x = .1 + bite * .5 * abs(sin(c * 8)); if (k.lid) k.lid.position.y = 1.67 + .1 * bite * abs(sin(c * 13)); }
  };
  const rot = (m, name, x, y, z) => { const o = m.n[name]; if (o) o.rotation.set(x, y, z); };
  const move = (m, name, x, y, z) => { const o = m.n[name], r = m.rest[name]; if (o) o.position.set(r.x + x, r.y + y, r.z + z); };

  function pot(m, b, dt) {
    const t = b.actT, spit = b.phase !== 1, slam = b.phase > 0; let rate = 12, look = clamp((b.lane || 0) * 0.3, -0.4, 0.4);
    for (let i = 0; i < POSE.length; i++) W[POSE[i]] = 0;
    W.run = 1; W.aRz = -0.15; W.aLz = 0.15; W.brow = 0.12; W.jaw = 0.03 + 0.03 * sin(clock * 9);
    if (act === 'enter') { W.pitch = -0.12; W.aRz = -0.9; W.aLz = 0.9; W.jaw = 0.16; W.brow = 0.3; W.lid = 0.25; }
    else if (act === 'wind') { // big and held: he swells, the ladle goes right back, the lid rattles
      const u = smoothstep(t, 0, 0.6), shake = sin(clock * 38) * 0.03 * u; rate = 9;
      W.run = 0.6; W.pitch = -0.24 * u; W.squash = 0.09 * u; W.brow = 0.42; W.jaw = 0.15 * u; W.roll = shake;
      if (slam) { W.aRx = -0.55 * u; W.aRz = -1.1 * u; W.fRx = -0.15 * u; }
      if (spit) { W.lid = 0.18 * u + abs(shake) * 4; W.lidTilt = shake * 3; W.aLx = -0.9 * u; W.aLz = 0.8 * u; }
    } else if (act === 'strike') {
      const hit = t < 0.32; rate = 26; W.run = 0.4; W.y = hit ? 0.3 : 0; W.brow = 0.42; W.pitch = hit ? 0.34 : 0.1; W.squash = hit ? -0.12 : 0.03; W.jaw = 0.18;
      if (slam) { W.aRx = hit ? 0.95 : 0.4; W.fRx = hit ? 0.65 : 0.2; W.aRz = -0.1; }
      if (spit) { W.lid = hit ? 1.1 : 0.2; W.lidTilt = hit ? -0.7 : 0; W.aLx = hit ? 0.5 : 0; }
    } else if (act === 'hurt') {
      const u = 1 - clamp(t, 0, 1); rate = 22; W.run = 0.2; W.pitch = -0.4 * u; W.roll = sin(t * 26) * 0.2 * u; W.y = 0.7 * max(0, sin(t * PI * 1.6)) * u;
      W.lid = 0.8 * u; W.lidTilt = 0.5 * sin(t * 18) * u; W.shut = 0.85; W.brow = -0.4; W.jaw = 0.18; W.aRz = -1.3 * u; W.aLz = 1.3 * u;
    } else if (act === 'finish') { // tiring: arms windmill, wobbling from side to side
      W.roll = 0.16 * sin(clock * 7); W.brow = -0.35; W.jaw = 0.16; W.aRz = -0.9 + 0.4 * sin(clock * 11); W.aLz = 0.9 + 0.4 * sin(clock * 11 + 1); W.lid = 0.12 + 0.1 * abs(sin(clock * 11)); W.shut = 0.35;
    } else if (act === 'bow') {
      const u = smoothstep(t, 0.1, 0.55) * (1 - smoothstep(t, 1.45, 1.9)); W.run = 0; W.pitch = 0.62 * u; W.shut = 0.85 * u; W.brow = -0.1; W.jaw = 0; W.aRx = 0.3 * u; W.aLx = 0.3 * u; look = 0;
    } else if (act === 'sulk') { W.run = 0.25; W.squash = -0.1; W.pitch = 0.16; W.yaw = 0.7; W.shut = 0.7; W.brow = -0.45; W.jaw = 0; W.aRz = 0.2; W.aLz = -0.2; look = 0; }

    const k = fresh ? 1 : mix(rate, dt); for (let i = 0; i < POSE.length; i++) { const n = POSE[i]; P[n] += (W[n] - P[n]) * k; }
    const c = clock * 13, r = P.run, hop = abs(sin(c)) * 0.16 * r, sq = 1 + P.squash + 0.025 * sin(c * 2) * r;
    m.root.position.y += P.y + hop; m.root.rotation.set(P.pitch, P.yaw, P.roll + 0.05 * sin(c) * r - (b.lean || 0) * 0.12, 'YXZ'); m.root.scale.set(2 - sq, sq, 2 - sq);
    rot(m, 'leg_L', sin(c) * 0.95 * r, 0, 0); rot(m, 'leg_R', -sin(c) * 0.95 * r, 0, 0);
    rot(m, 'arm_L', P.aLx - sin(c) * 0.3 * r, 0, P.aLz); rot(m, 'fore_L', P.fLx, 0, 0); rot(m, 'hand_L', 0, 0, 0.15 * sin(c * 0.5));
    rot(m, 'arm_R', P.aRx + sin(c) * 0.22 * r, 0, P.aRz); rot(m, 'fore_R', P.fRx, 0, 0);
    slosh += (sin(c * 0.5) * 0.05 * r - P.roll * 0.3 - slosh) * mix(6, dt); rot(m, 'soup', -P.pitch * 0.2, 0, slosh);
    move(m, 'lid', 0, P.lid + max(0, sin(c * 2)) * 0.05 * r, 0); rot(m, 'lid', P.lidTilt, 0, 0.03 * sin(c) * r);
    move(m, 'jaw', 0, -P.jaw, 0); rot(m, 'jaw', P.jaw * 0.8, 0, 0);
    const cyc = clock % 3.1, blink = cyc < 0.16 ? sin(cyc / 0.16 * PI) * 0.85 : 0, shut = max(P.shut, blink);
    rot(m, 'lid_eye_L', shut, 0, 0); rot(m, 'lid_eye_R', shut, 0, 0); rot(m, 'eye_L', 0, look, 0); rot(m, 'eye_R', 0, look, 0);
    rot(m, 'brow_L', 0, 0, P.brow); rot(m, 'brow_R', 0, 0, -P.brow);
  }

  function kitchen(m, b, dt, ds) {
    for (let i = 0; i < POSE.length; i++) W[POSE[i]] = 0;
    const t = b.actT, lean = b.lean || 0; let rate = 10, rattle = 1;
    if (act === 'enter') W.pitch = -0.1; else if (act === 'wind') { W.roll = -0.05 * sin(clock * 30) * smoothstep(t, 0, 0.5); W.pitch = -0.07; rattle = 2; }
    else if (act === 'strike') { rate = 24; W.pitch = t < 0.25 ? 0.13 : -0.03; W.y = t < 0.25 ? 0.22 : 0; rattle = 2.5; }
    else if (act === 'hurt') { const u = 1 - clamp(t, 0, 1); rate = 22; W.roll = 0.3 * sin(t * 20) * u; W.y = 0.5 * max(0, sin(t * PI * 1.5)) * u; rattle = 3; }
    else if (act === 'finish') { W.roll = 0.13 * sin(clock * 6); W.yaw = 0.16 * sin(clock * 4); rattle = 2; }
    else if (act === 'bow') { W.pitch = 0.2 * smoothstep(t, 0.1, 0.5) * (1 - smoothstep(t, 1.4, 1.9)); rattle = 0.4; } else if (act === 'sulk') { W.yaw = 0.35; W.roll = -0.12; rattle = 0.4; }
    const k = fresh ? 1 : mix(rate, dt); for (let i = 0; i < 5; i++) { const n = POSE[i]; P[n] += (W[n] - P[n]) * k; }
    const roll = P.roll - lean * 0.24, c = clock * 9; m.root.position.y += P.y + abs(sin(c * 1.3)) * 0.05 * rattle; m.root.rotation.set(P.pitch + 0.015 * sin(c * 1.7) * rattle, P.yaw - lean * 0.12, roll + 0.012 * sin(c) * rattle, 'YXZ'); m.root.scale.set(1, 1, 1);
    m.root.position.y += abs(sin(roll)) * 0.9; // tips on its low wheel instead of sinking it
    wheel = (wheel - ds / WHEEL) % (PI * 2); rot(m, 'wheel_L', wheel, 0, 0); rot(m, 'wheel_R', wheel, 0, 0);
    slosh += (-roll * 0.9 - slosh) * mix(5, dt); rot(m, 'noren', 0.16 + 0.1 * sin(c * 0.8), 0, slosh * 0.4);
    rot(m, 'lantern_L', 0.12 * sin(c * 0.6), 0, slosh + 0.1 * sin(c * 0.5) * rattle); rot(m, 'lantern_R', 0.12 * sin(c * 0.6 + 1), 0, slosh + 0.1 * sin(c * 0.5 + 0.8) * rattle);
    rot(m, 'ladle_1', 0.2 * sin(c * 0.9), 0, slosh + 0.16 * sin(c * 0.7) * rattle); rot(m, 'ladle_2', 0.2 * sin(c * 0.9 + 2), 0, slosh + 0.16 * sin(c * 0.7 + 2) * rattle);
    const hop = act === 'strike' ? max(0, sin(min(t / 0.4, 1) * PI)) * 0.35 : 0; move(m, 'bowl_1', 0, hop, 0); move(m, 'steamer', 0, hop * 0.6, 0); move(m, 'pot', 0, hop * 0.3, 0);
  }

  // The rack stands side on, so its +z is towards the path. One barrel leaves the stack at each strike, top one first.
  const refill = () => { rolled.fill(-1); next = 6; };
  function barrels(m, b, dt, struck) {
    if (struck) { if (next < 1) refill(); rolled[next--] = 0; }
    if (act === 'finish') for (let i = 1; i < 7; i++) if (rolled[i] < 0 && b.actT > (7 - i) * 0.3) rolled[i] = 0;
    m.root.rotation.set(0, b.x > 0 ? -PI / 2 : PI / 2, 0); m.root.scale.set(1, 1, 1);
    const wind = act === 'wind' ? smoothstep(b.actT, 0, 0.6) : act === 'hurt' ? 1 - clamp(b.actT, 0, 1) : 0;
    for (let i = 1; i < 7; i++) {
      const name = NAMES[i], o = m.n[name], r = m.rest[name]; if (!o) continue; const t = rolled[i];
      if (t < 0) { const w = (i === next ? 1 : 0.3) * wind; o.visible = true; o.position.set(r.x, r.y + abs(sin(clock * 24 + i)) * 0.07 * w, r.z + (i === next ? 0.22 * wind : 0)); o.rotation.set(0.35 * w * sin(clock * 15 + i), 0, 0.04 * w * sin(clock * 21 + i)); continue; }
      rolled[i] = t + dt; o.visible = t < ROLL; if (!o.visible) continue;
      const d = 2 * t + 3.2 * t * t, fall = max(BARREL, r.y - 7 * t * t), s = 1 - smoothstep(t, ROLL - 0.25, ROLL); o.position.set(r.x, fall + abs(sin(t * 9)) * 0.12, r.z + d); o.rotation.set(d / BARREL, 0, 0); o.scale.setScalar(max(0.001, s));
    }
  }
  const unshrink = () => { const m = M.barrels; if (m) for (let i = 1; i < 7; i++) if (rolled[i] < 0) m.n[NAMES[i]]?.scale.setScalar(1); };

  function reset() { id = null; act = ''; actT = clock = wheel = slosh = 0; phase = 0; fresh = true; refill(); unshrink(); for (const k in P) P[k] = 0; for (const k in M) M[k].root.visible = false; }

  function update(state, dt) {
    const b = state && state.boss; if (!b) { if (id !== null) reset(); if (state && (stake || fly < 8)) coins(state, dt, null); return; }
    if (b.id !== id) { reset(); id = b.id; lastS = b.s; }
    const struck = b.act === 'strike' && (act !== 'strike' || b.actT < actT); act = b.act; actT = b.actT; clock += dt;
    if (b.phase !== phase) { phase = b.phase; if (id === 'barrels') refill(); }
    const m = M[id]; if (!m) return; const ds = b.s - lastS; lastS = b.s;
    const y = b.y ?? (world?.heightAt ? world.heightAt(b.s) || 0 : 0); m.root.position.set(b.x || 0, y, -b.s); m.root.visible = true;
    if (id === 'pot') pot(m, b, dt); else if (id === 'kitchen') kitchen(m, b, dt, ds); else { barrels(m, b, dt, struck); unshrink(); } grown = state.loop || 0; mutate(id, m, b); coins(state, dt, b);
    fresh = false;
  }
  return { group, load, update, reset, get stake() { return stake; }, get paying() { return fly < 8; }, purse, cord, grow(models) { for (const k in mut) if (!mut[k]) grow(k, models); }, show(v) { for (const k in mut) if (mut[k]) mut[k].visible = v; purse.visible = v; for (const k in cord) for (const t of cord[k]) t.visible = v; }, get ready() { return Object.keys(M); } };
}
