// Ties everything together: the rules (sim.js) run at a fixed 120 steps a second, this file draws them.
import './bend.js';
import * as THREE from 'three';
import { Sim, STEP, KINDS, obS, SKILLS, GAUNTLETS, TILE } from './sim.js';
import { bus, emit } from './bus.js'; import { createSave, firstPicture } from './save.js'; import { createCamera } from './camera.js'; import { createInput } from './input.js'; import { createHud } from './hud.js'; import { createPost } from './post.js';
import { placeholderWorld, placeholderChef, makeThing } from './placeholders.js'; import { lite, liteDone } from './lite.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wait = ms => new Promise(r => setTimeout(r, ms));
const optional = async (name, f) => { try { return await f(await import(`./${name}.js`)); } catch (e) { console.warn(`[game] ${name}.js is not ready, using a stand-in: ${e.message}`); return null; } };
const POWER_SAYS = { magnet: ['Magnet', 'Coins come to you'], shield: ['Shield', 'Takes one hit'], dash: ['Dash', 'Smash through anything'], slow: ['Slow time', ''], multi: ['More coins', 'Each one counts extra'], fortune: ['Lucky fortune', 'A handful of coins'], purge: ['Clean sweep', 'The path ahead is clear'], cat: ['Lucky cat', 'The next hit costs one year again'] };
const DRIP = { 3: 'New to try: run in the right lane past a shrine to learn a skill.', 5: 'New to try: at a shrine you can give five years for a free skill.' };

// All coins in one draw call per material, so a full trail costs almost nothing.
function coinField(scene, model, max) {
  model.updateMatrixWorld(true); const inv = model.matrixWorld.clone().invert(), parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), mid = new THREE.Matrix4().makeTranslation(0, -0.35, 0);
  model.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)), i = new THREE.InstancedMesh(g, o.material, max); i.frustumCulled = false; i.castShadow = true; i.count = 0; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(i); parts.push(i); });
  return { parts, update(live, t, ground) { for (let n = 0; n < live.length; n++) { const c = live[n]; q.setFromAxisAngle(up, t * 3.2 + c.s * 0.35); p.set(c.x, c.y + (ground ? ground(c.s) : 0) + 0.2 + Math.sin(t * 2.4 + c.s) * 0.05, -c.s); m.compose(p, q, one).multiply(mid); for (let k = 0; k < parts.length; k++) parts[k].setMatrixAt(n, m); } for (let k = 0; k < parts.length; k++) { parts[k].count = live.length; parts[k].instanceMatrix.needsUpdate = true; } } };
}

export async function main() {
  const opt = new URLSearchParams(location.search), test = opt.has('test'), save = createSave(), q = (opt.get('q') || (save.data.picked || save.data.quality === 'low' ? save.data.quality : firstPicture())) === 'low' ? 'low' : 'high'; lite(q);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.info.autoReset = false; document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), hud = createHud(), input = createInput(), rig = createCamera(innerWidth / innerHeight), camera = rig.camera; scene.userData.renderer = renderer; scene.userData.camera = camera;
  const post = createPost(renderer, scene, camera, q);
  // Full resolution first. If more than 2 in 100 frames of a run came late, the next run starts a little smaller: the change happens at the restart, never during a run.
  const pace = { n: 0, late: 0, scale: 1 };
  const size = () => { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), pr = q === 'low' ? Math.min(1, 1080 / h) : clamp(devicePixelRatio, 1, 2) * pace.scale; renderer.setPixelRatio(pr); renderer.setSize(w, h); post.setSize(w, h, pr); camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const ease = () => { if (q === 'high' && pace.n > 900 && pace.late > pace.n * 0.02 && pace.scale > 0.6) { pace.scale = Math.max(0.6, pace.scale * 0.85); size(); } pace.n = pace.late = 0; };
  hud.loading('Sweeping the steps\u2026');
  const load = (n, f) => opt.has('bare') ? null : optional(n, f);
  const [world, chef, alive] = await Promise.all([load('world', m => m.buildWorld(scene, q)), load('chef', m => m.loadChef()), load('alive', m => m.buildAlive(scene, q))]).then(([w, c, a]) => [w || placeholderWorld(scene), c || placeholderChef(), a]), standIn = !!chef.stub;
  const audio = await load('audio', m => m.initAudio(bus)); if (!chef.object.parent) scene.add(chef.object);
  let muted = save.data.muted; input.onFirstGesture(() => { audio?.start(); audio?.setMuted(muted); });
  // One broken module must never stop the game: report it once, then leave it out.
  const broken = new Set(), safe = (name, f) => { if (broken.has(name)) return; try { return f(); } catch (e) { broken.add(name); console.error(`[game] ${name} stopped`, e); } };

  // ---- models for the things the rules place ----
  const missing = new Set(), extra = {};
  const spawn = (kind, old) => { let o = null; if (!missing.has(kind)) { try { o = world.spawn(kind, old); } catch (e) { console.warn(`[game] no model for ${kind}: ${e.message}`); } } if (!o) { missing.add(kind); const p = extra[kind] ||= []; o = p.pop() || makeThing(kind); o.userData.extra = kind; o.visible = true; if (!o.parent) scene.add(o); } return o; };
  const release = o => { if (o.userData.extra) { o.visible = false; extra[o.userData.extra].push(o); } else world.release(o); };
  const give = r => { if (r.kind === 'coin_dashi') return; r.obj = spawn(r.kind, r.old); r.obj.scale.setScalar(1); r.obj.rotation.set(0, 0, 0); if (r.kind === 'shrine_small') r.obj.rotation.y = -0.5; put(r, 0); };
  const back = r => { if (r.obj) { r.obj.scale.setScalar(1); release(r.obj); r.obj = null; } };
  const put = (r, t) => { const o = r.obj; if (!o) return; if (r.type) { const k = r.fade; let y = -(1 - k) * 0.5; const gone = state.s - r.s - KINDS[r.kind].hd - 0.7; // once passed, tall things get out of the camera's way
    const back = 1 - rig.view.k; if (gone > 0 && r.type === 2) y += (gone * gone * 1.3 + gone) * back; else if (gone > 0 && r.type === 3) y -= Math.min(3.4, gone * 1.1); o.position.set(r.x, y, -obS(r, state.s)); if (k < 1) o.scale.setScalar(Math.max(0.001, k * k * (3 - 2 * k))); } else if (r.k !== undefined) o.position.set(r.x, r.y, -r.s); else { o.position.set(r.x, r.y + Math.sin(t * 2.6 + r.s) * 0.09, -r.s); o.rotation.y = t * 1.7; } };

  // ---- shared state ----
  const state = { s: 0, x: 0, y: 0, vy: 0, lane: 0, speed: 8, action: 'run', clip: 'run', clipT: 0, airT: 0, lean: 0, age: 25, stage: 'young', counter: 0, score: 0, xp: 0, coins: 0, meter: 0, streak: 0, powers: null, tiles: null, obstacles: null, coinsLive: null, season: 0, route: 'corridor', mode: 'title', time: 0, daytime: 0, camera, recover: 0, gauntlet: false, air: false, safe: false, event: null, body: chef.body || null, hips: chef.body || null, fall: 0, // body: his Hips where they are really drawn, fresh after chef.update; everything he wears hangs on it
     view: rig.view, vault: null, landT: 99 };
  const fresh = {}, pos = new THREE.Vector3();
  let mode = 'title', acc = 0, clock = 0, slideX = 0, wash = 0, hurt = 0, grey = 0, dim = 0, runs = save.data.runs, was = 0, stride = 0, season = 0, dayK = 0, saidTime = -1, firstRun = !save.data.hints.done, taught = {}, lastS = 0, simDt = 0, expo = 1;
  const tell = (type, more) => emit(type, { x: state.x, y: state.y, s: state.s, ...more });
  const burst = (kind, x = state.x, y = state.y + 0.9, s = state.s) => { if (alive) safe('alive burst', () => alive.burst(kind, pos.set(x, y, -s))); };
  const teach = (k, html, ms) => { if (!firstRun || taught[k]) return; taught[k] = true; hud.hint(html, ms); };
  hud.ontoll = p => tell('bellToll', { power: p }); input.bell = (x, y) => mode === 'play' && hud.screen === '' && hud.bell.hit(x, y);
  const sim = new Sim((type, v) => on[type]?.(v), give, back); sim.permanent = save.data.permanent;
  const on = {
    jump: () => tell('jump'), clip: c => tell('clip', { clip: c }), land: () => { tell('land'); burst('dust', state.x, 0.05); }, slide: () => tell('slide'), fall: () => tell('fall'), lane: d => tell('lane', { dir: d }),
    coin: n => { tell('coin', { n }); burst('coin', sim.cx, sim.cy); }, slip: k => { tell('slip', { kind: k }); teach('slip', 'Soy sauce is slippery. It wobbles you, but it does not hurt.'); }, smash: () => { rig.bump(0.6); burst('dust'); },
    power: k => { tell('power', { kind: k }); const p = POWER_SAYS[k]; hud.says(p[0], p[1], 1300); burst('power'); if (k === 'cat') hud.stamp('cat'); }, powerEnd: k => tell('powerEnd', { kind: k }), shieldBreak: () => { rig.bump(0.7); hud.says('Shield gone', '', 900); burst('shield'); },
    near: xp => { tell('near', { xp }); hud.near(`Close! +${Math.round(xp)} XP`); teach('near', 'That was a close call: a late jump or slide in your own lane. Five in a row makes the next hit cheaper.', 5200); },
    streak: () => { tell('streak'); hud.stamp('streak'); hud.says('Five close calls', 'The next hit costs a year less'); burst('gold'); },
    hit: cost => { const x = state.x; tell('hit', { kind: sim.hitKind, years: cost, end: !cost }); slideX = x; hurt = 1; rig.bump(1); hud.stamp(cost ? 'hit' : 'end'); burst('gold'); if (cost) { hud.says(`+${cost} year${cost > 1 ? 's' : ''}`, `You are ${sim.age}`); teach('hit', 'You got up again, a little older. Each hit costs one year more than the last. At 70 the run is over.', 5600); } },
    age: n => tell('age', { age: sim.age, years: n }), stage: st => { tell('stage', { stage: st }); safe('chef', () => chef.setStage(st)); hud.stamp('stage'); hud.says(st === 'adult' ? 'Grown up' : 'Old master', st === 'adult' ? 'Some skills can no longer be learned' : 'Every metre pays the most now', 2200); burst('petals'); },
    gauntletStart: g => { tell('gauntletStart', { index: g }); hud.says('Gauntlet', 'Get through without a hit', 1700); }, gauntletClear: n => { tell('gauntletClear', { n }); hud.stamp('clear'); hud.says('Untouched', `The next hit costs ${n > 1 ? n + ' years' : 'a year'} less`, 1900); burst('gold'); }, gauntletFail: () => tell('gauntletFail'),
    shrine: () => { tell('shrine'); hud.shrine(sim, () => { sim.press('confirm'); if (sim.shrine.open) hud.shrine(sim, shrineClick); }); }, learn: id => { const kept = save.learn(id, SKILLS[id].keep); tell('learn', { id }); hud.stamp('learn'); hud.says(SKILLS[id].name, kept ? 'Yours for good now' : SKILLS[id].does, 2200); burst('gold'); },
    meterFull: () => { tell('meterFull'); hud.bellFull(input.device); teach('meter', input.device === 'touch' ? 'Bell full. Tap it to break the path.' : `Bell full. Press <kbd>${input.device === 'pad' ? 'Y' : 'E'}</kbd> to break the path.`, 5200); }, eventWait: () => tell('eventWait'),
    event: s => { hud.unhint(); hud.bellFire(); tell('bellBurst'); tell('event', { at: s }); safe('world event', () => world.playEvent(s)); crashed = false; }, drop: () => { tell('drop'); rig.bump(0.8); burst('dust'); hud.says('Bamboo ravine', 'More coins, and half as much score again', 2000); }, climb: () => { tell('climb'); hud.says('Back on the steps', '', 1300); },
    view: side => { tell('view', { side }); if (side) teach('side', 'The view swings round. No lanes here: just jump and slide.', 4200); },
    gate: k => { tell('gate', { kind: k, boss: k === 'boss' }); if (k === 'boss') { hud.stamp('gate'); burst('petals'); } },
    grace: () => { tell('grace'); hud.says('A life well run', '', 2800); was = save.endRun(sim.score, sim.s); runs++; if (firstRun) { firstRun = false; save.data.hints.done = true; save.write(); } },
    summary: () => { tell('summary'); hud.summary({ score: Math.floor(sim.score), was, dist: sim.s, age: sim.age, coins: sim.coinsGot, near: sim.near, xp: sim.xp, line: DRIP[runs] }, [['Run again', () => again()], ['Back to the title', () => toTitle()]]); },
    restart: auto => { tell('restart', { auto: !!auto }); wash = 1; season = 0; dayK = 0; hud.show(null); hud.clear(); safe('chef', () => chef.setStage('young')); fill(1); rig.snap(state); }, menu: () => toTitle(),
  };
  const shrineClick = () => { sim.press('confirm'); if (sim.shrine.open) hud.shrine(sim, shrineClick); };
  const seedNext = () => 1000 + runs * 7919;
  const again = () => { ease(); mode = 'play'; input.clear(); sim.start(seedNext()); sim.input(); };
  const toTitle = () => { mode = 'title'; sim.reset(seedNext(), false, 'title'); season = dayK = 0; wash = 1; safe('chef', () => chef.setStage('young')); hud.clear(); hud.show('title'); hud.ready(save.data.best); fill(1); };
  const setMuted = m => { muted = m; save.set('muted', m); audio?.setMuted(m); };
  const pause = (at = 0) => { if (mode !== 'play' || sim.mode === 'summary') return; mode = 'pause'; input.clear(); menu(at); };
  const resume = () => { mode = 'play'; input.clear(); if (sim.shrine.open) hud.shrine(sim, shrineClick); else hud.show(null); };
  const menu = at => hud.pause([['Carry on', resume], ['Start again', again], [muted ? 'Sound: off' : 'Sound: on', () => { setMuted(!muted); menu(2); }], [q === 'high' ? 'Picture: best' : 'Picture: faster', () => { save.data.picked = true; save.set('quality', q === 'high' ? 'low' : 'high'); const u = new URL(location.href); u.searchParams.delete('q'); location.href = u; }], ['Back to the title', toTitle]], at);
  if (!test) { addEventListener('blur', () => pause()); document.addEventListener('visibilitychange', () => document.hidden && pause()); }
  addEventListener('pointerdown', e => { if (sim.mode === 'summary') sim.held = true; });

  const fill = a => {
    const b = sim.b, x0 = state.x; state.s = sim.ps + (sim.s - sim.ps) * a; let x = sim.px + (b.x - sim.px) * a; if (slideX) x += slideX; state.x = x; state.y = sim.py + (b.y - sim.py) * a; state.vy = b.vy; state.lane = b.lane; state.speed = sim.speed; state.air = b.air; state.airT = b.airT;
    state.action = sim.action; state.clip = sim.clip; state.clipT = sim.clipT; state.near = sim.near; state.vault = sim.vault; state.landT = sim.landT; state.recover = sim.recover; state.age = sim.age; state.stage = sim.stage; state.counter = sim.deaths; state.score = sim.score; state.xp = sim.xp; state.coins = sim.coinsGot; state.meter = sim.meter; state.streak = sim.streak;
    state.powers = sim.powers; state.tiles = sim.tiles; state.obstacles = sim.obs.live; state.coinsLive = sim.coins.live; state.route = sim.route; state.time = clock; state.daytime = dayK; state.season = season; state.gauntlet = sim.inG >= 0; state.safe = sim.inv > 0; state.event = sim.ev.on ? sim.ev : null;
    state.mode = mode === 'play' ? (sim.shrine.open ? 'shrine' : sim.mode) : mode; return x - x0;
  };
  const seasonFor = () => sim.stage === 'old' ? 3 : sim.stage === 'adult' ? (sim.age < 45 ? 1 : 2) : 0;
  const light = (force) => { const to = seasonFor(); if (force || season !== lastSeason) { lastSeason = season; safe('world season', () => world.setSeason(season)); if (alive) safe('alive season', () => alive.setSeason(season)); } if (force || dayK !== saidTime) { saidTime = dayK; safe('world time', () => world.setTime(dayK)); if (alive) safe('alive time', () => alive.setTime(dayK)); } return to; };
  let lastSeason = -1;

  // ---- words from the keyboard, pad or a swipe ----
  const word = w => {
    if (w === 'mute') return setMuted(!muted);
    const yes = w === 'space' || w === 'enter' || w === 'tap' && mode === 'title';
    if (mode === 'title') { if (yes) { audio?.click?.(true); again(); } return; }
    if (mode === 'pause') { if (w === 'pause') return resume(); if (w === 'up' || w === 'down') { hud.nav(w === 'up' ? -1 : 1); audio?.click?.(); } else if (yes) { audio?.click?.(true); hud.confirm(); } return; }
    if (sim.mode === 'summary') { if (yes) { audio?.click?.(true); hud.confirm(); } else if (w === 'up' || w === 'down') { sim.held = true; hud.nav(w === 'up' ? -1 : 1); audio?.click?.(); } else if (w === 'pause') toTitle(); return; }
    if (w === 'pause') return pause();
    if (sim.shrine.open) { sim.input(); if (yes || w === 'event') shrineClick(); else if (w === 'up' || w === 'down') { sim.shrineKey(w === 'up' ? 'jump' : 'slide'); hud.shrine(sim, shrineClick); audio?.click?.(); } else if (w === 'duck') sim.closeShrine(); return; }
    sim.press(w === 'up' || w === 'space' ? 'jump' : w === 'down' || w === 'duck' ? 'slide' : w);
  };
  // first run only: say each move just before it is needed
  const coach = () => { if (!firstRun || sim.mode !== 'run') return; let o = null; for (const k of sim.obs.live) if (k.s > sim.s && !k.going && (!o || k.s < o.s || k.s === o.s && k.lane === 0)) o = k; if (!o || o.s - sim.s > sim.speed * 2.6) return; const t = KINDS[o.kind].type; if (t === 1) teach('jump', 'Press <kbd>Space</kbd> to jump over it', 2600); else if (t === 2) teach('slide', 'Press <kbd>S</kbd> to slide under it', 2600); else if (t === 3 && !sim.laneLocked) teach('lane', 'Too tall. Press <kbd>A</kbd> or <kbd>D</kbd> to change lane', 2800); for (const m of sim.marks.live) if (m.kind === 'shrine_small' && !sim.laneLocked && m.s - sim.s < 34 && m.s > sim.s) teach('shrine', 'A shrine. Run in the right lane to stop there and learn a skill.', 3600); };

  // the safe second is a soft warm pulse on him, never a blink; in the side view his edge light is stronger, most in the air
  let halo = 0, edge = 0.3; const glow = dt => {
    const u = chef.uniforms; if (!u?.uFlash) return; const safeNow = sim.inv > 0.05 && mode === 'play' && !sim.has('dash') ? 0.16 + 0.12 * Math.sin(clock * 11) : 0, k = Math.min(1, dt * 8);
    halo += (safeNow - halo) * k; edge += (0.3 + rig.view.k * (state.air ? 1.5 : 0.6) - edge) * k; u.uFlash.value = Math.max(u.uFlash.value, halo); u.uRim.value = edge;
  };
  let crashed = true;
  const frame = (dt, draw = true) => {
    dt = clamp(dt, 0, 0.1); clock += dt; input.drain(word); const t0 = sim.t;
    if (mode !== 'pause') { acc += dt; let n = 0; while (acc >= STEP && mode !== 'pause' && n++ < 14) { const m = sim.mode; sim.step(STEP); acc -= STEP; if (m === 'summary' && sim.mode === 'run') { ease(); break; } } if (n >= 14) acc = 0; }
    simDt = mode === 'pause' ? 0 : Math.max(0, sim.t - t0); if (simDt > 0.2) simDt = 0;
    slideX *= Math.exp(-dt * 14); if (Math.abs(slideX) < 0.01) slideX = 0;
    const moved = fill(mode === 'pause' ? 1 : acc / STEP), side = simDt > 0 ? clamp(moved / simDt / 14, -1, 1) : 0; state.lean += (side * 8 - state.lean) * (1 - Math.exp(-dt * 18));
    if (mode === 'play') { // footsteps come from the chef's own feet; the stand-in chef has none, so there they are counted by distance
      if (state.s < lastS) stride = state.s; lastS = state.s; const gap = state.clip === 'walk' ? 0.75 : 1.1 + state.speed * 0.055; if (!state.air && (state.action === 'run' || state.action === 'walk') && state.s - stride > gap) { stride = state.s; if (standIn) tell('step'); }
      coach(); const to = seasonFor(); season += clamp(to - season, -dt * 0.6, dt * 0.6); dayK += clamp(sim.daytime - dayK, -dt * 0.5, dt * 0.5);
      if (sim.shrine.open !== (hud.screen === 'shrine')) { if (sim.shrine.open) hud.shrine(sim, shrineClick); else hud.show(null); } if (sim.mode === 'summary') hud.left(sim.left, sim.held);
    }
    light(); hud.update(sim); if (mode === 'play') hud.bell.update(dt, sim, input.device, draw); const fell = state.fall; state.fall = sim.ev.on && !sim.ev.leapt ? world.eventTime ?? sim.ev.t : 0; if (fell <= 0 && state.fall > 0) tell('towerFall'); if (!crashed && state.fall > 1.42) { crashed = true; rig.bump(1); tell('crash'); }
    if (mode === 'title') rig.title(clock, state); else if (mode === 'play') rig.update(dt, state, sim);
    const L = sim.obs.live, P = sim.picks.live, M = sim.marks.live; for (let i = 0; i < L.length; i++) put(L[i], clock); for (let i = 0; i < P.length; i++) put(P[i], clock); for (let i = 0; i < M.length; i++) put(M[i], clock); coins.update(sim.coins.live, clock, world.heightAt);
    chef.object.position.set(state.x, state.y, -state.s); chef.object.visible = true;
    if (mode !== 'pause') { safe('chef', () => chef.update(simDt, state)); glow(dt); safe('world', () => world.update(simDt, state)); if (alive) safe('alive', () => alive.update(simDt, state, camera)); } if (audio) safe('audio', () => audio.update(dt, state));
    wash = Math.max(0, wash - dt * 1.8); hurt = Math.max(0, hurt - dt * 2.4); grey += ((sim.mode === 'grace' || sim.mode === 'summary' ? 1 : 0) - grey) * Math.min(1, dt * 1.5); dim += ((mode === 'pause' ? 1 : 0) - dim) * Math.min(1, dt * 9);
    const f = post.finish; f.wash.value = wash * wash; f.hurt.value = hurt; f.grey.value = grey; f.dim.value = dim; f.time.value = clock; // snow and open water throw back a lot of light, so the picture is held down there and the chef never drowns in it
    const cold = clamp((season - 2.1) / 0.9, 0, 1), wet = sim.route === 'ravine' ? 1 : 0; expo += ((1 + 0.1 * cold) * (1 - 0.16 * wet) - expo) * Math.min(1, dt * 2.5); renderer.toneMappingExposure = expo; { const night = alive?.U?.uNight.value || 0; post.bloom.threshold = 1.9 - 0.8 * night; post.bloom.strength = 0.3 - 0.1 * cold * (1 - night); } // by day only lanterns, powers and true highlights glow
    if (!draw) return; renderer.info.reset(); post.render(dt);
  };
  const model = spawn('coin_dashi', false), coins = coinField(scene, model, sim.coins.all.length); release(model);

  // ---- draw everything once, out of sight, so nothing has to be prepared mid-run ----
  const warm = async () => {
    hud.loading('Lighting the lanterns\u2026'); await wait(20); const held = [], kinds = [...Object.keys(KINDS).flatMap(k => [[k, false], [k, true]]), ...['magnet', 'shield', 'dash', 'slow', 'multi', 'fortune', 'purge'].map(k => ['pick_' + k, false]), ['lucky_cat', false], ['shrine_small', false], ['torii_gate_age', false], ['torii_gate_boss', false]];
    // as many copies as a busy track needs, so the pools never have to grow while you play
    for (const [k, old] of kinds) for (let n = KINDS[k] ? (KINDS[k].type === 3 ? 12 : 14) : 2; n > 0; n--) { const o = spawn(k, old); o.scale.setScalar(1); o.position.set((held.length % 7) - 3, 0, -8 - (held.length % 40) * 0.8); held.push(o); }
    const c = sim.coins.live.length; if (!c) for (let i = 0; i < 8; i++) sim.addCoin(i - 4, 10 + i);
    const tk = sim.tiles.map(t => t.kind); fill(1); rig.snap(state); const shot = () => { fill(1); safe('world', () => world.update(0.016, state)); if (alive) safe('alive', () => alive.update(0.016, state, camera)); coins.update(sim.coins.live, 0); renderer.info.reset(); post.render(0.016); };
    for (const st of ['young', 'adult', 'old']) { safe('chef', () => chef.setStage(st)); safe('chef', () => chef.update(0.016, state)); shot(); }
    for (let k = 0; k < 4; k++) { season = k; dayK = k; light(true); shot(); await wait(0); }
    if (alive) for (const b of ['dust', 'coin', 'gold', 'petals', 'power', 'shield', 'purge']) burst(b); shot();
    for (const r of [0, 1]) { sim.tiles.forEach((t, i) => { t.kind = (r ? 'tile_ravine_' : 'tile_steps_') + 'abc'[i % (r ? 2 : 3)]; }); sim.route = r ? 'ravine' : 'corridor'; shot(); await wait(0); }
    safe('world event', () => { world.playEvent(24); }); for (let i = 0; i < 4; i++) { safe('world', () => world.update(0.9, state)); shot(); }
    sim.tiles.forEach((t, i) => { t.kind = tk[i]; }); sim.route = 'corridor'; // and everything that is still hidden (glows, shells, splashes) once, or its first appearance costs a frame
    { const shy = []; scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.isLight) { shy.push([o, o.visible, o.frustumCulled, o.count, o.geometry?.instanceCount]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; if (o.geometry?.isInstancedBufferGeometry && !o.geometry.instanceCount) o.geometry.instanceCount = 1; } else if (!o.isLight && !o.visible) { shy.push([o, false]); o.visible = true; } }); renderer.info.reset(); post.render(0.016); for (const [o, v, c, n, i] of shy) { o.visible = v; if (c !== undefined) o.frustumCulled = c; if (n !== undefined) o.count = n; if (i !== undefined) o.geometry.instanceCount = i; } }
    for (const o of held) release(o); season = dayK = 0; safe('chef', () => chef.setStage('young')); sim.reset(seedNext(), false, 'title'); light(true); shot(); shot();
  };
  chef.preload?.(renderer); await warm(); await hud.warm(sim); await audio?.unpacked; liteDone(); toTitle(); wash = 0; if (mode === 'title') rig.title(0, state);
  const api = window.__game = { ready: true, THREE, Sim, STEP, TILE, GAUNTLETS, sim, state, input, rig, camera, scene, renderer, post, world, chef, alive, audio, hud, save, frame, again, pause, resume, toTitle, light, manual: opt.has('manual'), broken, missing, frames: [], slow: [], pace, get mode() { return mode; }, get season() { return season; }, set look([a, b]) { season = a; dayK = b; } };
  let last = null;
  renderer.setAnimationLoop(ts => { const dt = last === null ? 0 : (ts - last) / 1000; last = ts; if (api.manual) return; if (api.record) { api.frames.push(ts); if (dt > 0.034) api.slow.push([Math.round(dt * 1000), Math.round(sim.s), sim.mode, Math.round(api.cost || 0)]); } api.onframe?.(); if (mode === 'play' && dt < 0.3) { pace.n++; if (dt > 0.025) pace.late++; } const a = performance.now(); frame(dt); api.cost = performance.now() - a; });
  return api;
}
