// The Samurai Chef. The simulation owns where he is; this file owns how he looks getting there.
// Reads state: s,x,y,speed,action,clip,clipT,airT,mode,near,deaths|counter. Sets object.position itself (0 = path top, forward = -Z).
// Reads state.vault {s,top,depth} (what is under this jump): the vaults and side flips put the hand down on it. Without it he takes a stride jump.
// Platforms: state.y may rest at any height; that height is his floor. He works out his own landing from state.platforms (CONTRACT2 A) with y, vy and speed, again every frame.
// Actions jump, leap, fall, bounce, drop, ledge are in the air; drop and ledge start him already falling, bounce turns him over once. state.edge < .35 on a platform: he teeters.
// Optional: nearGrade 0..2 (size of the wobble), airH/airLen (another arc than 2.5 m in 0.7 s), lean (degrees, replaces the lane lean).
// state.clip may be a sim name (jump, vault, jumpOver, jumpOver1, leap, slide, hit, wobble, run, walk) or an exact move name (see MOVES).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildBeard } from './chef_beard.js';
import { buildGear } from './chef_gear.js';
import { reach, hull, lowest, worldQ, setWorldQ, Marks } from './chef_ik.js';
import { bus, emit } from './bus.js';
const V = 'assets/chef/', url = f => new URL('../' + V + f, import.meta.url).href, D2R = Math.PI / 180;
const clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = THREE.MathUtils.smoothstep;
// which moves each sim name may use, in turn
const POOL = { jump: ['JumpOver2', 'Vault'], vault: ['JumpOver1', 'VaultParkour'], jumpOver1: ['VaultParkour', 'JumpOver1'], jumpOver: ['VaultRoll', 'JumpOver'], leap: ['Jump'], flip: ['Jump'], bounce: ['Vault', 'JumpOver2'], ledge: ['JumpOver2', 'Vault'], drop: ['Vault', 'JumpOver2'] };
// rate: speed of the recovery on the ground (1 = as filmed). in/out: blends. dip: how far the knees give on landing. feet: clip second from which the legs run again (default: landing)
// edge: how far behind the front edge of the thing the palm goes down. slip: he hangs back this much around the plant, so the hand stays down longer
const MOVES = {
  JumpOver2: { rate: 1, in: .06, out: .2, spin: 0, dip: .10 }, Vault: { rate: 1, in: .06, out: .2, spin: 0, dip: .10 },
  JumpOver1: { rate: 1, in: .06, out: .2, spin: .5, dip: .07, edge: .42, slip: .16, sit: .07 }, VaultParkour: { rate: 1, in: .06, out: .26, spin: .5, dip: .04, edge: .12, slip: .16, sit: .07 },
  JumpOver: { rate: 1.15, in: .06, out: .28, spin: 1, dip: .06, edge: .14, slip: .16, sit: -.01, clear: .05, lift: true }, VaultRoll: { rate: 1.15, in: .06, out: .28, spin: 1, dip: .02, edge: .14, slip: .16, sit: -.02, clear: .02 },
  Jump: { rate: 1.5, in: .06, out: .2, spin: 1, dip: 0, slip: .16, roll: true, feet: 1.40, ride: .85 },
};
export const MOVE_NAMES = Object.keys(MOVES);
const AIR = { leap: { t: 1.25, h: 3.4 }, jump: { t: .7, h: 2.5 } };
const WOB = [{ t: .5, bank: 13, w: .55 }, { t: .85, bank: 22, w: .8 }, { t: 1.3, bank: 34, w: 1 }];
const STAGES = ['young', 'adult', 'old'];

// The maps are 4096. src/lite.js halves them for the faster picture by wrapping loadAsync, so keep loading through loadAsync.
export async function loadChef() {
  const tl = new THREE.TextureLoader(), tex = (f, srgb) => tl.loadAsync(url(f)).then(t => { t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [g, nm, seams, ...maps] = await Promise.all([new GLTFLoader().loadAsync(url('chef.glb')), tex('chef_normal.webp'), tex('chef_seams.webp'), ...STAGES.flatMap(s => [tex(`chef_${s}.webp`, true), tex(`chef_${s}_orm.webp`)])]);
  const meta = JSON.parse(g.scene.userData.chef), object = new THREE.Group(), body = g.scene, B = {}; object.name = 'chef'; object.add(body); body.rotation.order = 'YXZ';
  let skin; body.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) skin = o; });
  // --- one material for all ages; the maps swap, nothing recompiles
  const mat = new THREE.MeshStandardMaterial({ normalMap: nm, metalness: 1, roughness: 1, aoMapIntensity: 1, side: THREE.FrontSide }); mat.name = 'chef'; mat.normalScale.set(1, -1);  // the map follows the glTF green direction, uv here runs down
  const uni = { uSeams: { value: seams }, uCount: { value: 0 }, uGrow: { value: 1 }, uGlow: { value: 0 }, uRim: { value: .3 }, uRimCol: { value: new THREE.Color(1, .86, .74) }, uFlash: { value: 0 } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uSeams; uniform float uCount,uGrow,uGlow,uRim,uFlash; uniform vec3 uRimCol; float gSeam=0.,gNew=0.;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 k=texture2D(uSeams,vMapUv).rgb; float id=floor(k.g*10.2+.5); float on=step(id,uCount)*step(.5,id); gNew=on*step(uCount-.5,id); on*=mix(1.,smoothstep(k.b-.08,k.b,uGrow*1.1),gNew);
        gSeam=smoothstep(.25,.7,k.r)*on; diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.45*smoothstep(.02,.25,k.r)*on),vec3(1.,.62,.17),gSeam); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.24,gSeam);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.85,gSeam);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(1.,.55,.14)*gSeam*(.22+uGlow*3.5*gNew);
      { float f=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),3.); totalEmissiveRadiance+=uRimCol*f*uRim*(.35+.65*saturate(normal.y+.35))+vec3(1.,.9,.75)*uFlash*(.25+f); }`);
  };
  skin.material = mat; skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false; skin.normalizeSkinWeights();
  const beard = buildBeard(skin, B.Head), gear = await buildGear(skin, B, tex, url); let stage = 'adult';
  function setStage(s) {
    const i = Math.max(0, STAGES.indexOf(s)); stage = STAGES[i]; mat.map = maps[i * 2]; const o = maps[i * 2 + 1]; mat.aoMap = mat.roughnessMap = mat.metalnessMap = o; beard.group.visible = stage === 'old'; gear.setStage(stage);
  }
  setStage('adult');
  // --- clips. Everything is placed by hand (time and weight), so the jump can never drift from the game's 0.7 s
  const mixer = new THREE.AnimationMixer(body), A = {}, W = {}, T = {}, names = [];
  const upper = /^(Spine02|Spine01|Spine|LeftShoulder|LeftArm|LeftForeArm|RightShoulder|RightArm|RightForeArm|neck|Head)\./;
  const find = n => g.animations.find(a => a.name === n), run0 = find('Run');
  for (const c of g.animations) { if (/^Wobble/.test(c.name)) continue; add(c.name, c); }
  { const c = find('Stumble').clone(); c.name = 'Reel'; c.tracks = c.tracks.filter(t => upper.test(t.name)); const r = run0.clone(); r.tracks = r.tracks.filter(t => upper.test(t.name)); THREE.AnimationUtils.makeClipAdditive(c, 0, r, 30); add('Reel', c, true); }
  function add(n, c, additive) { const a = mixer.clipAction(c); a.setLoop(additive || !meta[n]?.pace ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = 0; a.setEffectiveWeight(0); a.play(); A[n] = a; W[n] = 0; T[n] = 0; names.push(n); }
  const dur = n => A[n].getClip().duration, set = (n, t, w) => { T[n] = t; W[n] = w; };
  // --- layers: gait underneath, one or two one-shot moves fading over it
  const lay = [0, 1, 2].map(() => ({ n: '', t: 0, w: 0, to: 0, k: 10 })); let top = null;
  function play(n, at, fade) {
    if (was.t < .02) fade = .02;
    if (top && top.n === n && top.to === 1 && at === undefined) return top; for (const l of lay) { l.to = 0; l.k = 1 / fade; }
    let l = lay.find(l => l.n === n) || lay.reduce((a, b) => b.w < a.w ? b : a); if (l.n !== n) { l.n = n; l.w = 0; } l.t = at || 0; l.to = 1; l.k = 1 / fade; return top = l;
  }
  const drop = fade => { if (top) { for (const l of lay) { l.to = 0; l.k = 1 / fade; } top = null; } };
  const step = { x: 0, y: 0, s: 0, foot: 'left' };
  let phase = 0, prev = '', prevClip = '', prevAir = 0, prevClipT = 0, move = null, mv = null, landed = false, landT = 0, u = 0, H = 2.5, airLen = .7, px = null, vx = 0, lean = 0, leanV = 0, yaw = 0, wob = -1, wobT = 9, queued = -1, side = 1, near = 0, deaths = -1, grow = 1, glow = 0, slideT = 0, walkOld = 0, stoop = 0, brake = 0, spine = 0, flash = 0, turn = {}, hitting = false, idleBreath = 0, kick = 0;
  const hips = new THREE.Vector3(), palm = new THREE.Vector3(), tv2 = new THREE.Vector3(), bq = new THREE.Quaternion(), legLen = (B.LeftLeg.position.length() + B.LeftFoot.position.length()) * .01; let tuckB = 0, shift = 0, sink = 0, vyWas = 0, jolt = 0, foot = 0, hist = 0, count = 0, lastS = 0; const TIP = [[B.LeftToeBase, .032], [B.RightToeBase, .032], [B.LeftFoot, .075], [B.RightFoot, .075], [B.LeftHand, .03], [B.RightHand, .03]];
  const q = new THREE.Quaternion(), pq = new THREE.Quaternion(), ax = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, hq = new THREE.Quaternion(), va = new THREE.Vector3();
  const chain = { Spine02: ['Hips'], Spine: ['Hips', 'Spine02', 'Spine01'], neck: ['Hips', 'Spine02', 'Spine01', 'Spine'], Head: ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck'] };
  // turn a bone about the chef's own axes (x = nod forward, z = bank, y = twist) whatever the bone's rest direction is
  function nudge(b, axis, a) { if (Math.abs(a) < 1e-4) return; pq.identity(); for (const p of chain[b]) pq.multiply(B[p].quaternion); va.copy(ax[axis]).applyQuaternion(hq.copy(pq).invert()); q.setFromAxisAngle(va, a); B[b].quaternion.premultiply(q); }
  const pick = c => { if (MOVES[c]) return c; const p = POOL[c] || POOL.jump; turn[c] = ((turn[c] ?? -1) + 1) % p.length; return p[turn[c]]; };
  // ---- jumps: one timing curve per jump. In the air it always takes the game's 0.7 s; while a palm is down the clip runs at the speed the thing goes by; on the ground it plays out
  const marks = new Marks(), N = 48, ride = new Float32Array(N + 1), need = new Float32Array(N + 1), SIDE = ['Left', 'Right'];
  const arm = SIDE.map(n => ({ n, a: B[n + 'Arm'], b: B[n + 'ForeArm'], c: B[n + 'Hand'], pts: hull(skin, n + 'Hand'), on: false, t0: 0, t1: 0, off: 0, x: 0, w: 0, gap: 0, miss: 0 }));
  const leg = SIDE.map(n => ({ n, a: B[n + 'UpLeg'], b: B[n + 'Leg'], c: B[n + 'Foot'], toe: B[n + 'ToeBase'], pts: hull(skin, n + 'Foot'), tips: hull(skin, n + 'ToeBase'), off: new THREE.Vector3(), q0: new THREE.Quaternion(), goal: new THREE.Vector3(), q: new THREE.Quaternion(), stance: false }));
  const J = { real: true, ob: false, s0: 0, v: 9, at: 0, front: 0, back: 0, top: 0, t0: 9, t1: 9, t: 0, x0: 0, feet: -1, layer: null, drop: 0, hold: 0, end: 0 };
  const relAt = T => { const r = meta[move].rel, f = clamp(T * 30, 0, r.length - 1), i = Math.min(r.length - 2, Math.floor(f)); return r[i] + (r[i + 1] - r[i]) * (f - i); };
  // how far the picture sits ahead of the game's own position (never more than slip)
  function ahead(t, s) { const k = mv.slip || 0; if (!k || J.t0 > 8) return 0; if (t < J.t0) return k * smooth(t, J.t0 - .2, J.t0); if (t > J.t1) return -k * (1 - smooth(t, J.t1, J.t1 + .28)); return clamp(relAt(marks.at(t)) - (s - J.at), -k * 1.6, k * 1.6); }
  // breaking out of a recovery: hold the last pose shown and ease from it into the new one, so nothing jumps however far apart they are
  const all = Object.values(B).filter(b => b !== B.head_end && b !== B.headfront), was = { q: all.map(() => new THREE.Quaternion()), to: all.map(() => new THREE.Quaternion()), hip: new THREE.Vector3(), y: 0, up: 0, z: 0, t: 9, len: .2, push: 0, off: 0, air: false };
  let shown = 0, partWas = -1, ease = 0, base = 0, from = 0, to = 0, falling = false, high = 0, hard = 1, teeter = false, togo = 0;       // base: the floor his feet and hands work against. from/to: heights he left and will land on
  const raw = all.map(b => b.quaternion.clone()), rawHip = B.Hips.position.clone();
  function hold(len) { all.forEach((b, i) => { was.q[i].copy(b.quaternion); was.to[i].copy(b.quaternion); }); was.hip.copy(B.Hips.position); was.y = body.position.y - sink; was.up = object.position.y; was.z = shift; was.t = 0; was.len = len; was.push = 0; was.air = false; }
  // turn from a towards q, always round the same side: last remembers which, or a near half-turn would flip over midway
  function arcTurn(a, last, q, k) {
    if (last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last.copy(q); const c = clamp(a.dot(q), -1, 1), th = Math.acos(c), s = Math.sin(th); let u = 1 - k, v = k; if (s > .02) { u = Math.sin(u * th) / s; v = Math.sin(v * th) / s; }
    q.set(a.x * u + q.x * v, a.y * u + q.y * v, a.z * u + q.z * v, a.w * u + q.w * v).normalize();
  }
  // where he will come down: the first deck, or the ground, that his arc meets on the way down
  function foresee(st, Y) {
    const v = st.vy || 0, g = st.action === 'leap' ? 17.41 : 40.816, P = st.platforms, hit = h => (v + Math.sqrt(Math.max(0, v * v + 2 * g * (Y - h)))) / g; to = 0; togo = hit(0);
    if (P) for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.gone || Y + Math.max(0, v) * Math.max(0, v) / (2 * g) < p.y - .01 || v <= 0 && p.y > Y - .02) continue; const t = hit(p.y), s = (st.s || 0) + (st.speed || 0) * t; if (t < togo && s >= p.s - .1 && s <= p.s + p.len + .1) { togo = t; to = p.y; } }
  }
  function takeoff(st) {
    if (landed && move && J.layer && J.layer.w > .15 || move && !landed && !falling && prev !== 'bounce') { hold(.22); was.off = shown; was.air = true; }   // a jump pressed while he is coming off an edge, as he lands, or just after: how far the picture sat from the game's height eases away too
    const a = st.action === 'leap' || st.clip === 'leap' ? AIR.leap : AIR.jump, v = Math.max(3, st.speed || 0), at0 = st.airT || 0, ob = a === AIR.jump && st.vault && st.vault.top > 0 ? st.vault : null; let tp = 0;
    H = st.airH || a.h; airLen = a.t; high = st.y || 0; u = falling ? .5 : 0; J.s0 = (st.s || 0) - v * at0; J.v = v; J.x0 = st.x || 0; J.t0 = J.t1 = 9; J.feet = -1; J.ob = !!ob; if (ob) { J.front = ob.s - ob.depth / 2; J.back = ob.s + ob.depth / 2; J.top = ob.top; }
    const last = top?.n, level = Math.abs(to - from) < .05 && !falling; move = pick(st.clip); if (!level && (MOVES[move].edge || falling && MOVES[move].roll)) move = pick('jump'); if (MOVES[move].edge) { if (ob) { J.at = Math.min(ob.s, J.front + MOVES[move].edge); tp = (J.at - J.s0) / v; } if (!ob || tp < .13 || tp > .57) move = pick('jump'); } if (move === last && MOVES[move].spin === 1) move = pick('jump');
    mv = MOVES[move]; const m = meta[move], k = mv.slip || 0; for (const h of arm) h.on = false; J.real = !(mv.edge || mv.ride && a === AIR.jump && level);
    marks.clear(); marks.add(0, Math.max(0, m.takeoff - .1)); marks.add(.07, m.takeoff);
    if (mv.edge) for (let i = 0; i < 4; i++) { const T = m.hold[0] + (m.hold[1] - m.hold[0]) * i / 3; marks.add(Math.max(.11, tp + (relAt(T) + k * (i / 1.5 - 1)) / v), T); }
    marks.add(airLen, m.land); let e = airLen, T = m.land;
    if (mv.roll) for (let i = 1; i < 4; i++) { T = m.hold[0] + (m.hold[1] - m.hold[0]) * i / 3; e = airLen + (relAt(T) - relAt(m.land) + k * i / 1.5) / v; marks.add(e, T); }
    marks.add(e + (m.end - T) / mv.rate, m.end); marks.done(); J.end = e + (m.end - T) / mv.rate;
    if (m.hold && k) { J.t0 = mv.roll ? airLen : marks.when(m.hold[0]); J.t1 = marks.when(m.hold[1]); if (mv.roll) { J.at = J.s0 + v * airLen - relAt(m.land) + k; J.top = ob ? J.top : 0; } for (const h of arm) { const w = m.hands[h.n]; if (!w) continue; h.on = true; h.t0 = mv.roll ? airLen : marks.when(w[0]); h.t1 = marks.when(w[1]); h.off = w[2]; h.w = 0; } }
    if (!J.real) arc(m); if (falling) { hold(.2); was.off = shown; was.air = true; } play(move, marks.at(falling ? u * airLen : at0), mv.in); landed = false; J.layer = top; object.userData.move = move;
  }
  // how much higher than filmed he has to ride: hand at the top of the thing, trunk clear of it, a clean arc from ground to ground
  function arc(m) {
    const E = mv.edge ? J.top - m.low - (mv.sit || .03) : 0, i0 = mv.edge ? Math.max(2, Math.floor(J.t0 / airLen * N) - 1) : N, i1 = mv.edge ? Math.min(N - 2, Math.ceil(J.t1 / airLen * N) + 1) : N;
    for (let i = 0; i <= N; i++) { const t = airLen * i / N, f = clamp(Math.round(marks.at(t) * 30), 0, m.env.length - 1), z = J.s0 + J.v * t + ahead(t, J.s0 + J.v * t); let n = -9; if (J.ob) for (let j = 0; j < 20; j++) { const c = z + (j - 9.5) * .1; if (c > J.front - .03 && c < J.back + .03) n = Math.max(n, J.top + .02 - m.env[f][j] / 100); } if (mv.ride) n = Math.max(n, mv.ride * 4 * (i / N) * (1 - i / N)); need[i] = n; }
    need[0] = need[N] = 0; for (let i = i0; i <= i1 && mv.edge; i++) need[i] = E; span(0, i0); if (i0 < N) { for (let i = i0; i <= i1; i++) ride[i] = E; span(i1, N); }
    for (let k = 0; k < 6; k++) { let a = ride[0]; for (let j = 1; j < N; j++) { const c = ride[j]; ride[j] = (a + 2 * c + ride[j + 1]) / 4; a = c; } }
  }
  function span(i, end) { ride[i] = need[i]; while (i < end) { let b = end, sl = -1e9; for (let j = i + 1; j <= end; j++) { const q = (need[j] - need[i]) / (j - i); if (q >= sl) { sl = q; b = j; } } for (let j = i + 1; j <= b; j++) ride[j] = need[i] + sl * (j - i); i = b; } }
  const rideAt = t => { const f = clamp(t / airLen, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return ride[i] + (ride[i + 1] - ride[i]) * (f - i); };
  // where the running feet are at any phase: read once from the gait clips, so a landing can hand the legs straight to the run
  const GN = ['Walk', 'Run', 'Sprint', 'Dash'], feet = {}, gw4 = [0, 0, 0, 0], tv = new THREE.Vector3(), tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), hint = new THREE.Vector3(), im = new THREE.Matrix4();
  function readFeet() {
    const r = body.rotation.y; body.rotation.y = 0; for (const n of GN) { feet[n] = SIDE.map(() => []); for (let i = 0; i < 48; i++) { for (const o of names) A[o].setEffectiveWeight(o === n ? 1 : 0); A[n].time = i / 48 * dur(n); mixer.update(0); object.updateMatrixWorld(true); im.copy(body.matrixWorld).invert(); leg.forEach((l, j) => feet[n][j].push([new THREE.Vector3().setFromMatrixPosition(l.c.matrixWorld).applyMatrix4(im), worldQ(l.c, new THREE.Quaternion())])); } }
    body.rotation.y = r;
  }
  function gaitFoot(j, ph, p, q) { p.set(0, 0, 0); let sum = 0; for (let i = 0; i < 4; i++) { const w = gw4[i]; if (w < .001) continue; const n = GN[i], f = (((ph + meta[n].left - meta.Dash.left) % 1 + 1) % 1) * 48, a = Math.floor(f) % 48, b = (a + 1) % 48, k = f - Math.floor(f), F = feet[n][j]; tv2.copy(F[a][0]).lerp(F[b][0], k); p.addScaledVector(tv2, w); tq2.copy(F[a][1]).slerp(F[b][1], k); sum += w; if (sum === w) q.copy(tq2); else q.slerp(tq2, w / sum); } return p; }
  // ---- the last pose: a kabuki mie. One still pose, made once from two clips (the trunk of Walk, the braced legs of SuddenStop) with feet and hands set wide; it locks on the clapper, 1.17 s after the last hit
  const MIE = 1.17, mie = { t: -1, k: 0, at: 0, q: [], hip: new THREE.Vector3(), turn: 2.55, head: .5 };
  function makeMie() {
    const r0 = body.rotation.y; body.rotation.set(0, 0, 0); object.position.set(0, 0, 0); body.position.set(0, 0, 0);
    for (const o of names) A[o].setEffectiveWeight(o === 'Walk' ? .7 : o === 'SuddenStop' ? .3 : 0); A.Walk.time = .25; A.SuddenStop.time = .5; mixer.update(0); object.updateMatrixWorld(true);
    tv.setFromMatrixPosition(B.Hips.matrixWorld); tv.set(0, .70 * legLen + .08, 0); B.Hips.parent.worldToLocal(tv); B.Hips.position.copy(tv);
    object.updateMatrixWorld(true); nudge('Spine02', 'x', -.05); nudge('Spine', 'x', -.10); nudge('Spine', 'y', -.22); nudge('Head', 'x', .06); object.updateMatrixWorld(true);
    for (const l of leg) { const s = l.n === 'Left' ? 1 : -1; l.goal.set(s * .56, .1, s > 0 ? .16 : -.12); hint.set(s * .8, 0, .7); bq.setFromAxisAngle(ax.y, s * .75); feetFlat(l, bq); reach(l.a, l.b, l.c, l.goal, hint, l.q); l.goal.y -= Math.min(lowest(l.c, l.pts), lowest(l.toe, l.tips)); reach(l.a, l.b, l.c, l.goal, hint, l.q); }
    const R = arm[1], L = arm[0]; tv.setFromMatrixPosition(R.a.matrixWorld); hint.set(-.2, -1, -.2); tv.add(tv2.set(-.62, .10, .34)); reach(R.a, R.b, R.c, tv, hint); palmTo(R, .25, 1, .1);   // the arm thrust out, palm up against the world
    tv.setFromMatrixPosition(L.a.matrixWorld); hint.set(1, .1, -.2); tv.add(tv2.set(.34, .30, .16)); reach(L.a, L.b, L.c, tv, hint); palmTo(L, -.5, .85, 0);                                       // the other lifted and bent beside his head
    mie.q = all.map(b => b.quaternion.clone()); mie.hip.copy(B.Hips.position); body.rotation.y = r0;
  }
  // the foot level on the floor, toes the way `turnQ` points
  function feetFlat(l, turnQ) { worldQ(l.c, l.q); tv.setFromMatrixPosition(l.toe.matrixWorld); tv2.setFromMatrixPosition(l.c.matrixWorld); tv.sub(tv2).normalize(); tv2.set(0, -.42, .9).normalize().applyQuaternion(turnQ); l.q.premultiply(tq.setFromUnitVectors(tv, tv2)); }
  // fingers towards (fx fy fz): the hand turns on the wrist so that they point there
  function palmTo(h, fx, fy, fz) {
    const m = new THREE.Vector3(); for (const o of h.pts) m.add(o); m.normalize(); worldQ(h.c, tq); m.applyQuaternion(tq); setWorldQ(h.c, tq.premultiply(bq.setFromUnitVectors(m, tv2.set(fx, fy, fz).normalize())));
  }
  bus.addEventListener('hit', e => { if (e.detail?.end) mie.t = 0; }); bus.addEventListener('mie', () => { if (mie.t >= 0) mie.t = Math.max(mie.t, MIE); });
  for (const n of ['restart', 'menu']) bus.addEventListener(n, () => { mie.t = -1; mie.k = 0; });
  function doMie(dt, st) {
    const real = st.time > mie.at ? Math.min(st.time - mie.at, .1) : dt; mie.at = st.time || 0; if (mie.t < 0) return; mie.t += real;   // the crack runs on the real clock, the hit slows the game's own
    if (st.mode === 'summary') { mie.t = -1; mie.k = 0; hold(.6); return; } if (st.mode !== 'grace') { mie.t = -1; mie.k = 0; return; }
    const t = mie.t, k = mie.k = smooth(t, .72, 1.04), lock = smooth(t, MIE - .13, MIE); if (k <= 0) return;
    const e = k < 1 ? k : 1, up = .07 * Math.sin(Math.PI * smooth(t, .72, 1.1)); body.rotation.set(0, body.rotation.y + mie.turn * e, body.rotation.z * (1 - e));
    for (let i = 0; i < all.length; i++) all[i].quaternion.slerp(mie.q[i], e); B.Hips.position.lerp(mie.hip, e); body.position.multiplyScalar(1 - e); body.position.y += up;
    nudge('Head', 'y', mie.head * (lock * 2.1 - 1.1) * e); nudge('Head', 'x', (1 - lock) * .38 * e); nudge('Head', 'z', (1 - lock) * -.25 * e + lock * .14);   // chin down and away, then round and locked
    object.updateMatrixWorld(true);
  }
  function wobble(k) { wob = clamp(k, 0, 2); wobT = 0; side = -side; }

  function update(dt, st) {
    dt = Math.min(dt, .05); const act = st.action || 'run', speed = st.speed ?? 0, Y = Math.max(0, st.y || 0), x = st.x || 0, airT = st.airT || 0, air = act === 'jump' || act === 'leap' || act === 'fall' || act === 'drop' || act === 'ledge' || act === 'bounce' || (act === 'hit' && (st.air ?? Y > from + .02));
    // ---- what is happening
    const again = air && airT < prevAir - 1e-4;
    const starts = air && (again || !(prev === 'jump' || prev === 'leap' || prev === 'fall' || prev === 'drop' || prev === 'ledge' || prev === 'bounce' || prev === 'air')); if (!air) from = Y; else if (again) from = Y;
    if (air) foresee(st, Y); else to = Y; if (starts) { falling = act === 'drop' || act === 'ledge' || act === 'fall' && !again; takeoff(st); }
    if (air) high = Math.max(high, Y); base = !air ? Y : to > from && u > .5 && Y > to - .1 ? to : Math.min(from, to); const y = Y - base, left = Math.max(0, Y - to);       // from here on every height is above the floor he belongs to
    if (air && move) {
      if (st.platforms && st.platforms.length && !(act === 'fall' && !falling)) u = Math.min(1, u + (1 - u) * Math.min(1, dt / Math.max(dt, togo + dt))); else u = Math.max(u, clamp(falling ? .5 + airT * 1.6 : airT / airLen, 0, 1)); if (act === 'fall' && !falling) u = Math.max(u, 1 - left / H); J.t = u * airLen; if (top && top.n === move) top.t = marks.at(J.t);
    } else if (move) {
      if (!landed) { if (u < .9) hold(.14); hard = clamp((high - Y) / 2.5, .5, 1.5); landed = true; landT = 0; J.t = airLen; if (mv.roll && J.t0 < 9) J.at = (st.s || 0) - relAt(marks.at(airLen)) + mv.slip; if (!mv.roll) kick = .5 * hard; if (queued >= 0) { wobble(queued); queued = -1; } }
      landT += dt; J.t = airLen + landT; if (J.layer && J.layer.n === move) J.layer.t = marks.at(J.t); if (top && top === J.layer && J.t > J.end - mv.out) drop(mv.out);
      const veer = Math.abs(x - (px ?? x)) > 2.5 * dt && Math.abs(x - J.x0) > .02; if (veer && top === J.layer) { hold(.22); drop(.02); }       // a lane change ends the recovery at once
      if (act === 'slide' || (act === 'hit' && J.layer && J.layer.w > .15)) hold(act === 'slide' ? .16 : .12); if (act === 'slide' || act === 'hit' || !J.layer || J.layer.n !== move || (!top && J.layer.w <= .001)) { move = null; J.layer = null; }
    }
    if (!move) J.feet = -1;
    if (act === 'slide') {
      const s = meta.Slide; if (prev !== 'slide' || (st.clipT ?? 1) < prevClipT - .2 && prevClip === 'slide') { slideT = 0; if (was.t > .02 && prev !== 'slide') hold(.13); play('Slide', prev === 'fall' ? .36 : .2, was.t < .02 ? .02 : .06); } slideT += dt;
      if (top && top.n === 'Slide') { const a = slideT / .1, lo = s.low[0], hi = s.low[1]; top.t = slideT < .1 ? .2 + (lo - .2) * a : lo + Math.min(1, (slideT - .1) / .7) * (hi - lo); }
    } else if (top && top.n === 'Slide') { slideT += dt; top.t += dt * 2.3; if (top.t > meta.Slide.low[1] + .3) { phase = meta.Slide.phase; drop(.16); } }
    if (act === 'hit' && !hitting) { hitting = true; play('Stumble', .12, .05); wobble(2); }
    if (top && top.n === 'Stumble') { top.t += dt * 1.25; if (act !== 'hit' && top.t > .62) { drop(.28); } }
    if (act !== 'hit') hitting = false;
    if (act === 'wobble' && prev !== 'wobble') wobble(1); { const e = !air && Y > .3 && (st.edge ?? 99) < .35; if (e !== teeter) { teeter = e; if (e && wobT > .5) wobble(0); } }
    const nn = st.near ?? 0; if (nn > near && act !== 'hit') { const k = st.nearGrade ?? ((st.streak || 0) >= 4 ? 2 : (st.streak || 0) >= 2 ? 1 : 0); if (air || act === 'slide') queued = k; else wobble(k); } near = nn;
    if (queued >= 0 && !air && act !== 'slide') { wobble(queued); queued = -1; }
    // ---- gait: walk, run, sprint, dash share one phase; the pace of the blend sets the cadence, so planted feet hold still
    const w1 = smooth(speed, 1.3, 3.4), w2 = smooth(speed, 4, 7.5), w3 = smooth(speed, 7, 16), oldK = stage === 'old' && speed < 1.4 ? 1 : 0; walkOld = damp(walkOld, oldK, 4, dt);
    const gw = (1 - w1), gr = w1 * (1 - w2), gs = w1 * w2 * (1 - w3), gd = w1 * w2 * w3, M = meta;
    const pace = gw * M.Walk.pace + gr * M.Run.pace + gs * M.Sprint.pace + gd * M.Dash.pace, cyc = gw * M.Walk.dur + (1 - gw) * M.Run.dur;
    const rate = speed / Math.max(.1, pace) / cyc; phase = (phase + Math.min(rate, 2.9) * dt) % 1; object.userData.slip = Math.max(0, rate - 2.9) * pace * cyc;
    { const f = Math.floor((phase - M.Dash.left + 1.03) % 1 * 2); if (f !== foot) { foot = f; if (!air && act !== 'slide' && !top && mie.k < .5 && speed > .3 && st.mode !== 'title') { step.x = x; step.y = y; step.s = st.s || 0; step.foot = f % 2 ? 'right' : 'left'; emit('step', step); } } }   // a sound for every real footfall
    for (const n of names) W[n] = 0;
    let over = 0; for (const l of lay) { if (!l.n) continue; l.w = clamp(l.w + Math.sign(l.to - l.w) * l.k * dt, 0, 1); if (l.w <= 0 && !l.to) { l.n = ''; continue; } }
    for (const l of lay) if (l.n) over += smooth(l.w, 0, 1); const fit = over > 1 ? 1 / over : 1, under = Math.max(0, 1 - over);
    const still = 1 - smooth(speed, .02, .25), ph = (n, d) => ((phase + M[n].left - M.Dash.left + d + 2) % 1) * M[n].dur;
    set('Walk', ph('Walk', 0), under * gw); set('Run', ph('Run', 0), under * gr); set('Sprint', ph('Sprint', 0), under * gs); set('Dash', phase * M.Dash.dur, under * gd);
    // coming to rest: brake pose fades through as he slows for the grace walk
    const slowing = (st.mode === 'grace') && speed > 1.6 ? 1 : 0; brake = damp(brake, slowing, slowing ? 7 : 3, dt);
    if (brake > .01) { const b = brake * .75 * under; for (const n of ['Walk', 'Run', 'Sprint', 'Dash']) W[n] *= 1 - brake * .75; T.SuddenStop = clamp((T.SuddenStop || 0) + dt * 1.1, .3, dur('SuddenStop')); W.SuddenStop = b; } else T.SuddenStop = .3;
    if (walkOld > .01) { const k = W.Walk * walkOld * .6; W.Walk -= k; set('StaggerShaky', (T.StaggerShaky + dt * .9) % M.StaggerShaky.dur, k); }
    for (const l of lay) if (l.n) { T[l.n] = clamp(l.t, 0, dur(l.n)); W[l.n] = Math.max(W[l.n], smooth(l.w, 0, 1) * fit); }
    // near-miss wobble: upper body reels while the legs keep running
    let bank = 0; if (wob >= 0) { wobT += dt; const c = WOB[wob], k = wobT / c.t; if (k >= 1) wob = -1; else { const e = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - smooth(k, .45, 1)); T.Reel = .1 + wobT * 1.15; W.Reel = e * c.w; bank = side * c.bank * e * Math.cos(k * Math.PI * (1.6 + wob * .5)); } }
    for (const n of names) { const a = A[n]; a.enabled = true; a.time = T[n]; a.setEffectiveWeight(W[n]); } for (let i = 0; i < all.length; i++) all[i].quaternion.copy(raw[i]); B.Hips.position.copy(rawHip);   // the mixer skips a bone whose value has not changed, so give it back its own last pose, not the finished one
    mixer.update(0); for (let i = 0; i < all.length; i++) raw[i].copy(all[i].quaternion); rawHip.copy(B.Hips.position);
    // ---- body language on top
    if (px === null || Math.abs(x - px) > 2) px = x; const v = dt > 0 ? (x - px) / dt : 0; px = x; vx = damp(vx, v, 30, dt);
    const spinning = top && move && mv?.spin ? mv.spin * top.w : 0, want = clamp((st.lean != null && st.lean !== 0 ? st.lean : clamp(vx / 20, -1, 1) * 8) + bank * (1 - spinning * .8), -35, 35);
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { leanV += ((want - lean) * 420 - leanV * 26) * h; lean += leanV * h; } lean = clamp(lean, -35, 35);
    yaw = damp(yaw, clamp(vx / 20, -1, 1) * 16 * (1 - spinning * .7), 16, dt);
    body.rotation.set(0, Math.PI - yaw * D2R, lean * D2R);                       // +lean tips him towards +x
    nudge('Spine', 'z', lean * D2R * .35); nudge('neck', 'z', -lean * D2R * .5);         // shoulders lead, head stays level
    nudge('Head', 'y', -yaw * D2R * .6);
    kick = damp(kick, 0, 9, dt); stoop = damp(stoop, stage === 'old' ? 1 : 0, 5, dt); const sk = stoop * (1 - spinning * .75) * (act === 'slide' ? .2 : 1) * (1 - J.hold * .8);
    nudge('Spine02', 'x', (sk * 13 + kick * 7 * (1 - spinning)) * D2R); nudge('Spine', 'x', sk * 13 * D2R); nudge('neck', 'x', -sk * 6 * D2R); nudge('Head', 'x', -sk * 13 * D2R);
    // ---- place him. Vaults, side flips and the dive ride just high enough; stride jumps and leaps follow the game's arc (the clip already lifts the hips, so that much is taken off)
    const flying = move && air, rise = flying ? meta[move].rise : 0, fast = act === 'fall' ? Math.min(1, left / .6) : 1, lead = move && meta[move].hold ? ahead(J.t, st.s || 0) : 0;
    const part = move ? (J.t < J.t0 ? 0 : J.t > J.t1 ? 2 : 1) : -1; if (part !== partWas) { ease = part === 2 && mv.roll ? shift - lead : 0; partWas = part; } ease = damp(ease, 0, 14, dt);   // no step where the hands take or leave the ground
    shift = move ? lead + ease : damp(shift, 0, 14, dt); const py = flying && !J.real ? rideAt(J.t) * fast : y - (flying ? Math.min(.45 * H, rise) * 4 * u * (1 - u) : 0); object.position.set(x, py, -(st.s || 0) - shift);
    body.position.set(0, 0, 0); if (flying && act === 'bounce') { const a = -Math.PI * 2 * smooth(u, .08, .82); object.updateMatrixWorld(true); tv.setFromMatrixPosition(B.Hips.matrixWorld); object.worldToLocal(tv); bq.setFromAxisAngle(ax.x, a); body.quaternion.premultiply(bq); tv2.copy(tv).applyQuaternion(bq); body.position.set(0, tv.y - tv2.y, tv.z - tv2.z); }
    object.updateMatrixWorld(true); hint.set(0, 0, -1);
    if (move && mv.lift && landed && J.layer) {                                                    // straight back into the run: the legs catch him and the chest comes up, it never drops to the ground
      tv.setFromMatrixPosition(B.Head.matrixWorld); tv2.setFromMatrixPosition(B.Hips.matrixWorld); tv.sub(tv2).normalize(); const up = Math.max(0, .76 - tv2.y) * smooth(landT, 0, .08) * J.layer.w, miss = -.15 + 1.2 * smooth(landT, -.02, .2) - Math.asin(clamp(tv.y, -1, 1));
      if (miss > 0) { tv2.set(-tv.z, 0, tv.x).normalize(); bq.setFromAxisAngle(tv2, miss * J.layer.w); worldQ(B.Hips, tq); setWorldQ(B.Hips, tq.premultiply(bq)); }
      if (up > 0) { body.position.y += up; body.updateMatrixWorld(true); }
    }
    // ---- legs: after touchdown the feet take up the run's own steps while the body is still unwinding
    gw4[0] = gw; gw4[1] = gr; gw4[2] = gs; gw4[3] = gd; let bend = 0;
    if (move && landed && J.feet < 0 && J.layer && J.layer.t >= (mv.feet || 0)) {
      J.feet = 0; im.copy(body.matrixWorld).invert(); for (let j = 0; j < 2; j++) { leg[j].off.setFromMatrixPosition(leg[j].c.matrixWorld).applyMatrix4(im); worldQ(leg[j].c, leg[j].q0); }
      const k = mv.roll ? (leg[0].off.z > leg[1].off.z ? 0 : 1) : meta[move].foot === 'Left' ? 0 : 1, z = clamp(leg[k].off.z, -.1, .4), c = M.Dash.left + k * .5; let best = 9; for (let i = -14; i <= 14; i++) { gaitFoot(k, c + i / 60, tv, tq); const e = Math.abs(tv.z - z) + Math.max(0, tv.y - .16) * 4; if (e < best) { best = e; phase = (c + i / 60 + 1) % 1; } }
      for (let j = 0; j < 2; j++) { gaitFoot(j, phase, tv, tq); leg[j].off.sub(tv); leg[j].stance = j === k; }
    }
    const steps = J.feet >= 0;
    if (steps) {
      const t = J.feet; J.feet += dt; bend = mv.dip * hard * (t / .07) * Math.exp(1 - t / .07); worldQ(body, bq);
      for (let j = 0; j < 2; j++) { const l = leg[j]; gaitFoot(j, phase, tv, l.q); const sw = mv.lift ? .17 : .26, kx = l.stance ? 1 - smooth(t, .08, .26) : 1 - smooth(t, 0, sw), ky = l.stance ? 1 - smooth(t, 0, .05) : kx; tv.x += l.off.x * kx; tv.z += l.off.z * kx; tv.y = Math.max(tv.y + l.off.y * ky + (l.stance || t > sw ? 0 : .13 * Math.sin(Math.PI * t / sw)), .06); l.goal.copy(tv).applyMatrix4(body.matrixWorld); l.goal.y -= body.position.y; l.q.premultiply(bq); const tw = l.stance ? .07 : .2; if (t < tw) l.q.slerp(l.q0, 1 - smooth(t, 0, tw)); }
      let far = 0; for (const l of leg) if (l.goal.y - py < .2) { tv.setFromMatrixPosition(l.a.matrixWorld); const h = Math.hypot(tv.x - l.goal.x, tv.z - l.goal.z), r = .985 * legLen; far = Math.max(far, tv.y - l.goal.y - Math.sqrt(Math.max(.04, r * r - h * h))); }
      J.drop = far > J.drop ? damp(J.drop, far, 45, dt) : damp(J.drop, far, 12, dt);
    } else J.drop = damp(J.drop, 0, 12, dt);
    body.position.y += -bend - J.drop; if (body.position.y) body.updateMatrixWorld(true);
    if (steps) for (const l of leg) { reach(l.a, l.b, l.c, l.goal, hint, l.q); const lo = Math.min(lowest(l.c, l.pts), lowest(l.toe, l.tips)); if (lo < 0) { l.goal.y -= lo; reach(l.a, l.b, l.c, l.goal, hint, l.q); } }
    else if (flying && !J.real) for (const l of leg) {                                    // tuck the feet over the top
      tv.setFromMatrixPosition(l.c.matrixWorld); const f = -tv.z, out = J.ob ? Math.max(0, J.front - f, f - J.back) : 9, k = 1 - smooth(out, .08, .42), lo = Math.min(lowest(l.c, l.pts), lowest(l.toe, l.tips)), up = Math.max((J.top + .04 - lo) * k, -lo); if (up > 0) { l.goal.copy(tv); l.goal.y += up; reach(l.a, l.b, l.c, l.goal, hint); }
    }
    // ---- hands: palm on the surface and still while it bears weight; never through the ground
    J.hold = 0; const calm = act === 'fall' || act === 'hit' || Math.abs(x - J.x0) > .3 ? 0 : 1;
    if (move) for (const h of arm) {
      tv.setFromMatrixPosition(h.c.matrixWorld); const lo = lowest(h.c, h.pts), want = h.on ? smooth(J.t, h.t0 - .07, h.t0) * (1 - smooth(J.t, h.t1, h.t1 + .08)) * calm : 0; h.w = want; h.gap = h.miss = 0; hint.set(h.n === 'Left' ? -.4 : .4, .3, .6);
      if (want > 0) { const s = mv.roll ? 0 : J.top; if (J.t <= h.t0) h.x = tv.x; J.hold = Math.max(J.hold, want); palm.set(h.x, s + tv.y - lo + .004, -(J.at + h.off)); tv.lerp(palm, want); h.miss = reach(h.a, h.b, h.c, tv, hint); h.gap = lowest(h.c, h.pts) - s; }
      else if (landed && lo < (mv.clear || .015)) { tv.y += (mv.clear || .015) - lo; reach(h.a, h.b, h.c, tv, hint); }
    }
    if (was.t < was.len) {
      was.t += dt; const k = smooth(was.t, 0, was.len); for (let i = 0; i < all.length; i++) arcTurn(was.q[i], was.to[i], all[i].quaternion, k); B.Hips.position.lerpVectors(was.hip, tv.copy(B.Hips.position), k);
      body.position.y = was.y + (body.position.y - was.y) * k; object.position.y = was.air ? py + (was.off - (py - y)) * (1 - k) : Math.max(object.position.y, (was.up - base) * (1 - k)); object.position.z = -(st.s || 0) - (was.z + (shift - was.z) * k); object.updateMatrixWorld(true);
      let lo = 9; for (const l of leg) lo = Math.min(lo, lowest(l.c, l.pts), lowest(l.toe, l.tips)); for (const h of arm) lo = Math.min(lo, lowest(h.c, h.pts)); was.push = damp(was.push, Math.max(0, -lo), 16, dt); body.position.y += was.push * Math.min(1, (was.len - was.t) / .05 + .2); body.updateMatrixWorld(true);  // eased up off the paving, never shoved
    }
    doMie(dt, st);
    // ---- never let a blend push a foot or hand through the paving
    let dip = 0; const vy = st.vy || 0; jolt = damp(jolt, clamp((vy - vyWas) * .02, 0, .2), 25, dt); vyWas = vy;            // the board lags the body: it lifts as he drops and knocks on landing
    const rolling = move && mv.roll && landed; tuckB = damp(tuckB, move && mv.roll && J.layer && J.layer.t > .55 && J.layer.t < 1.30 ? 1 : 0, 14, dt);           // in the roll the board slides down to the small of his back and he goes over it
    const under0 = gear.update(dt, Math.max(0, -vy) * .006 + jolt + Math.abs(Math.sin(phase * Math.PI * 2)) * .018 * w1 * under, -vx * .0022, rolling || y < .5 && !(flying && !J.real) ? 0 : null, sk, tuckB);
    if (py < .12 && !steps && !rolling && !(flying && !J.real)) for (let i = 0; i < 6; i++) dip = Math.max(dip, TIP[i][1] - TIP[i][0].matrixWorld.elements[13]);
    dip = Math.max(dip, under0); sink = dip > sink ? dip : damp(sink, dip, 18, dt); body.position.y += Math.min(.3, sink);
    // ---- gold seams: one per death, the newest one draws itself in
    { const c = st.deaths ?? st.counter ?? 0, s = st.s || 0; if (s < lastS - 50 && (st.age ?? 25) <= 25) hist = c; else if (c > count) hist += c - count; count = c; lastS = s; }   // winning a year back never unmends the armour
    const d = Math.min(9, hist); if (d !== deaths) { if (d > deaths && deaths >= 0) { grow = 0; glow = 1; } deaths = d; uni.uCount.value = d; } grow = Math.min(1, grow + dt * 1.1); glow = damp(glow, 0, 1.4, dt); uni.uGrow.value = grow; uni.uGlow.value = glow;
    if (beard.group.visible) beard.update(dt, speed, vx, st.vy || 0, B, object);
    if (base) object.position.y += base; shown = object.position.y - Y; object.updateMatrixWorld(true); hips.setFromMatrixPosition(B.Hips.matrixWorld);
    prev = air ? (act === 'hit' ? 'air' : act) : act; prevClip = st.clip; prevAir = air ? airT : 0; prevClipT = st.clipT ?? 0;
  }
  readFeet(); makeMie(); setStage('adult');
  // body: where his hips are in the world after each update. Hang anything that must stay on him (shield, glow, dust) on this, not on state.x/y/s
  return { object, body: hips, steps: true, update, setStage, clips: g.animations.map(a => a.name), meta, bones: B, material: mat, gear, uniforms: uni, wobble,
    debug: { W, T, J, arm, leg, marks, rideAt, info: () => ({ move, landed, t: J.t, phase, lean, top: top?.n }) }, preload: r => { for (const t of [nm, seams, ...maps, ...gear.textures]) r.initTexture(t); } };
}
