// The ghost race: a friend's run, sent as a link, runs again beside you on the same seed.
//   const ghost = createGhost(); ghost.record(sim);      once, at loading. From then on every run is written down
//   ghost.code()                                         the last finished run as a short code ('' = none; ghost.state.say has the reason)
//   raceLink(code, location.href)                        the link to send
//   ghost.load(location.hash)  -> { ok, why, say }       takes a whole link or a bare code. NOTHING in it is trusted
//   ghost.check(ms) -> 'busy' | 'same' | 'differs'       plays it through quickly, ms at a time, before the race: only then is state.metres known
//   ghost.restart(); then ghost.step() after every sim.step(STEP);  ghost.stop() at the title
//   ghostView(chef) draws him, see-through               the only part that knows about pictures
// How: the rules are the same every time for the same seed and the same presses at the same steps, so only those are sent: seed, gate, upgrades, whether the bets are on (sim.bets), presses.
// He is a second Sim of his own. He never sees the player's sim, so he can touch nothing in it.
// The code holds no name, date, device or place.
import * as Rules from './sim.js'; import * as BossRules from './boss.js'; import * as CookRules from './cook.js'; import * as SkillRules from './skills.js'; import * as PowerRules from './powers.js'; import { UPGRADES } from './upgrades.js';
const { Sim, STEP } = Rules;
export const VERSION = 1; // the shape of the code. Rules have their own stamp, see below
export const MOST = { steps: 3600 / STEP, presses: 12000, text: 24000, metres: 100000 }; // an hour; more than anybody plays or a link can carry
export const WORDS = ['left', 'right', 'jump', 'slide', 'event', 'confirm', 'tap', 'pick-1', 'pick0', 'pick1', 'pick2']; // tap = any word the rules do nothing with; pickN = card N clicked at a shrine
const TAP = 6, PICK = 8;
export const SAY = {
  none: 'There is no race in this link.', broken: 'This race link is damaged or cut short. Ask your friend to send it again.',
  old: 'This race was run on another version of the game. Ask your friend for a new one.', long: 'This run is too long to send as a race.',
  differs: 'This race does not play out the same here, so there is no ghost this time. Ask your friend for a new one.', odd: 'This run cannot be sent as a race.', empty: 'Finish a run first, then send it as a race.',
};

// ---- the rules stamp: worked out from the rules themselves, so nobody has to remember to raise a number ----
// Takes in every number table and the text of every class and function the rule files export, without comments and spaces (the public copy changes some),
// and the list of obstacles that are switched off (game.js switches them on as their models load).
const plain = f => String(f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, '');
export function stamp() {
  let h = 0x811C9DC5; const eat = t => { for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); };
  for (const m of [Rules, BossRules, CookRules, SkillRules, PowerRules, { UPGRADES }]) for (const k of Object.keys(m).sort()) { const v = m[k]; eat(k); eat(typeof v === 'function' ? plain(v) : v instanceof Set ? [...v].sort().join() : JSON.stringify(v) || ''); }
  return h >>> 8;
}

// ---- the code: bits, then the letters a link may hold ----
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', SUM = 18;
const sumOf = (bits, n) => { let h = 0x811C9DC5; for (let i = 0; i < n; i++) h = Math.imul(h ^ (bits[i] + 1), 16777619); return h >>> (32 - SUM); };
const RAW = 19, FAR = 14; // a pause between two presses longer than FAR lots of 2^k steps is written out in full
const levelBits = u => Math.ceil(Math.log2(u.v.length + 1));
export function pack(r, rules = stamp(), version = VERSION) { // r = { seed, gate, auto, bets, up: [levels], steps, metres, n, at, what }
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >>> i & 1); }, num = v => { const n = 32 - Math.clz32(v); put(n, 5); put(v, n); };
  put(version, 6); put(rules, 24); num(r.seed); put(r.gate, 2); put(r.auto ? 1 : 0, 1); put(r.bets ? 1 : 0, 1); UPGRADES.forEach((u, i) => put(r.up[i], levelBits(u))); num(r.steps); num(r.metres); num(r.n);
  let k = 0, least = Infinity; for (let j = 0; j < 8; j++) { let c = 0; for (let i = 0, was = 0; i < r.n; was = r.at[i++]) { const q = r.at[i] - was >>> j; c += q < FAR ? q + 1 + j : FAR + RAW; } if (c < least) { least = c; k = j; } }
  put(k, 3); for (let i = 0, was = 0; i < r.n; was = r.at[i++]) {
    const d = r.at[i] - was, q = d >>> k; if (q < FAR) { for (let j = 0; j < q; j++) bits.push(1); bits.push(0); put(d, k); } else { for (let j = 0; j < FAR; j++) bits.push(1); put(d, RAW); }
    const w = r.what[i]; if (w < 3) put(w, 2); else { put(3, 2); if (w === 3) put(0, 1); else { put(1, 1); put(w - 4, 3); } }
  }
  while ((bits.length + SUM) % 6) bits.push(0); put(sumOf(bits, bits.length), SUM);
  let t = ''; for (let i = 0; i < bits.length; i += 6) { let v = 0; for (let j = 0; j < 6; j++) v = v * 2 + bits[i + j]; t += ABC[v]; } return t;
}
// Reads a code from anybody. Gives { run } or { why }. Every value is held against its limits, and in the end the run is packed again: it must give the very same letters.
export function unpack(text, rules = stamp()) {
  if (typeof text !== 'string' || !text) return { why: 'none' }; if (text.length > MOST.text) return { why: 'broken' };
  const bits = new Uint8Array(text.length * 6); for (let i = 0; i < text.length; i++) { const v = ABC.indexOf(text[i]); if (v < 0) return { why: 'broken' }; for (let j = 0; j < 6; j++) bits[i * 6 + j] = v >> (5 - j) & 1; }
  const end = bits.length - SUM; if (end < 36) return { why: 'broken' }; let p = end, sum = 0; while (p < bits.length) sum = sum * 2 + bits[p++]; if (sum !== sumOf(bits, end)) return { why: 'broken' };
  p = 0; let short = false; const get = n => { if (p + n > end) { short = true; return 0; } let v = 0; for (let i = 0; i < n; i++) v = v * 2 + bits[p++]; return v; }, num = () => get(get(5));
  if (get(6) !== VERSION || get(24) !== rules) return { why: 'old' };
  const r = { seed: num(), gate: get(2), auto: get(1) === 1, bets: get(1) === 1, up: UPGRADES.map(u => get(levelBits(u))), steps: num(), metres: num(), n: num(), at: null, what: null };
  if (short || r.gate >= Rules.GAUNTLETS.length || r.auto && r.gate || r.up.some((l, i) => l > UPGRADES[i].v.length) || r.steps < 1 || r.steps > MOST.steps || r.metres > MOST.metres || r.n > MOST.presses || r.n * 3 > end) return { why: 'broken' };
  const k = get(3); r.at = new Uint32Array(r.n); r.what = new Uint8Array(r.n);
  for (let i = 0, was = 0; i < r.n; i++) {
    let q = 0; while (q < FAR && get(1)) q++; was += q < FAR ? q * 2 ** k + get(k) : get(RAW); let w = get(2); if (w === 3 && get(1)) w = 4 + get(3);
    if (short || was >= r.steps || w >= WORDS.length) return { why: 'broken' }; r.at[i] = was; r.what[i] = w;
  }
  return pack(r, rules) === text ? { run: r } : { why: 'broken' };
}
const find = text => { if (typeof text !== 'string' || text.length > MOST.text + 4000) return typeof text === 'string' ? '?' : ''; const m = /(?:^|[#&?])race=([^&#\s]*)/.exec(text); return m ? m[1] : /^[#?]|:\/\//.test(text) ? '' : text.trim(); };
export const raceLink = (code, page) => String(page).split('#')[0] + '#race=' + code;

const blank = () => ({ on: false, id: 0, seed: 0, gate: 0, auto: false, bets: false, up: new Uint8Array(UPGRADES.length), steps: 0, metres: 0, n: 0, at: new Uint32Array(MOST.presses), what: new Uint8Array(MOST.presses), why: '' });

export function createGhost() {
  let heard = null, cur = blank(), last = null, spare = blank(), run = null, quiet = null, n = 0, next = 0, testing = false;
  // phase: none, ready (loaded), run, over (his run has ended, he stands there), lost (did not play out as his friend's did: hide him)
  const state = { on: false, phase: 'none', say: '', seed: 0, gate: 0, checked: false, metres: 0, score: 0, endAge: 0, seconds: 0, s: 0, x: 0, y: 0, lane: 0, ahead: 0, age: 25, stage: 'young' };

  // ---- writing a run down ----
  const begin = (sim, seed, auto, gate, plainStart) => {
    cur.on = true; cur.id++; cur.seed = seed; cur.gate = gate; cur.auto = auto; cur.bets = sim.bets === true; cur.steps = cur.n = cur.metres = 0; cur.why = '';
    if (!Number.isInteger(seed) || seed < 0 || seed > 0x7fffffff || !Number.isInteger(gate) || gate < 0 || gate >= Rules.GAUNTLETS.length || !plainStart) cur.why = 'odd';
    const up = sim.up || {}; let known = 0; for (let i = 0; i < UPGRADES.length; i++) { const v = up[UPGRADES[i].id] || 0, l = v ? UPGRADES[i].v.indexOf(v) + 1 : 0; cur.up[i] = l; if (v) known++; if (v && !l) cur.why = 'odd'; }
    for (const k in up) if (up[k]) known--; if (known) cur.why = 'odd'; // something helps him that the code has no place for
  };
  const finish = sim => { cur.on = false; if ((sim.bets === true) !== cur.bets) cur.why = 'odd'; cur.metres = Math.floor(sim.s - (sim.s0 || 0)); const old = last || spare; last = cur; cur = old; cur.on = false; cur.id = last.id; };
  const record = sim => {
    if (heard === sim) return api; heard = sim; const { start, reset, step, press, shrinePick } = sim; let opening = false, opt = null, stepping = false, deep = 0;
    const keep = w => { if (!cur.on || deep) return; if (stepping) cur.why = 'odd'; else if (cur.n >= MOST.presses) cur.why = 'long'; else { cur.at[cur.n] = cur.steps; cur.what[cur.n++] = w; } };
    sim.start = function (seed, o) { opening = true; opt = o; try { return start.apply(this, arguments); } finally { opening = false; opt = null; } };
    sim.reset = function (seed, auto = false, mode = 'run', o) { // a run begins here, by start() or by itself after the summary; anything else ends the notes
      const out = reset.apply(this, arguments); if (mode !== 'run') { cur.on = false; return out; }
      let fine = opening ? !auto : auto === true && !o; const from = opening ? opt : o; if (from) for (const k in from) if (k !== 'gate' && from[k]) fine = false; begin(this, seed, !opening, from?.gate || 0, fine); return out;
    };
    sim.press = function (what) { const i = WORDS.indexOf(what); keep(i < 0 || i > TAP ? TAP : i); deep++; try { return press.apply(this, arguments); } finally { deep--; } };
    sim.shrinePick = function (i) { if (i === -1 || i === 0 || i === 1 || i === 2) keep(PICK + i); else if (cur.on && !deep) cur.why = 'odd'; deep++; try { return shrinePick.apply(this, arguments); } finally { deep--; } };
    sim.step = function (dt) {
      const id = cur.id; if (dt !== STEP) cur.why = 'odd'; stepping = true; try { step.apply(this, arguments); } finally { stepping = false; } if (!cur.on || cur.id !== id) return;
      cur.steps++; if (this.mode === 'grace') finish(this); else if (this.mode === 'title') cur.on = false; else if (cur.steps >= MOST.steps) cur.why = 'long';
    };
    return api;
  };
  const code = () => { const why = !last ? 'empty' : last.why, t = why ? '' : pack(last); const bad = why || (t.length > MOST.text ? 'long' : ''); state.say = bad ? SAY[bad] : ''; return bad ? '' : t; };

  // ---- playing one back ----
  const refuse = why => { run = null; state.on = state.checked = false; state.phase = why === 'none' ? 'none' : 'lost'; state.metres = state.score = 0; state.say = SAY[why]; return { ok: false, why, say: SAY[why] }; };
  const lose = () => { state.on = false; state.phase = 'lost'; state.say = SAY.differs; };
  const look = () => { const q = quiet; state.s = q.s; state.x = q.b.x + (q.dx || 0); state.y = q.b.y; state.lane = q.b.lane; state.age = q.age; state.stage = q.stage; state.ahead = heard ? q.s - heard.s : 0; };
  const restart = () => {
    if (!run) return api; n = next = 0; quiet ||= new Sim(); quiet.bets = run.bets; quiet.up = {}; UPGRADES.forEach((u, i) => { quiet.up[u.id] = run.up[i] ? u.v[run.up[i] - 1] : 0; });
    try { if (run.auto) quiet.reset(run.seed, true); else quiet.start(run.seed, { gate: run.gate }); } catch { lose(); return api; }
    state.phase = 'run'; state.on = !testing; look(); return api;
  };
  const load = text => {
    testing = false; const got = unpack(find(text)); if (!got.run) return refuse(got.why); run = got.run; quiet = null; // a clean sim for every race
    state.seed = run.seed; state.gate = run.gate; state.seconds = run.steps * STEP; state.checked = false; state.metres = state.score = 0; restart(); if (state.phase === 'lost') return refuse('differs'); state.phase = 'ready'; state.on = false; state.say = ''; return { ok: true, why: '', say: '' };
  };
  const one = () => { // his presses for this step, then the step. True while there is more to come
    if (state.phase === 'over') { if (quiet.mode === 'grace') { quiet.step(STEP); look(); } return false; } // he slows down and stops; his sim never starts another run
    if (state.phase !== 'run') return false;
    try {
      while (next < run.n && run.at[next] === n) { const w = run.what[next++]; if (w > TAP) quiet.shrinePick(w - PICK); else quiet.press(WORDS[w]); }
      quiet.step(STEP);
    } catch { lose(); return false; } n++; look();
    if (n < run.steps) { if (quiet.mode !== 'run') lose(); return state.phase === 'run'; }
    if (quiet.mode !== 'grace' || Math.floor(quiet.s - (quiet.s0 || 0)) !== run.metres) lose(); else state.phase = 'over'; return false;
  };
  const check = (ms = 4) => {
    if (!run) return 'differs'; if (state.checked) return 'same'; if (!testing) { testing = true; restart(); }
    const t0 = performance.now(); do { for (let i = 0; i < 200; i++) if (!one()) { testing = false; if (state.phase !== 'over') { refuse('differs'); return 'differs'; }
      state.checked = true; state.metres = run.metres; state.score = Math.floor(quiet.score); state.endAge = quiet.age; restart(); state.phase = 'ready'; state.on = false; return 'same'; } } while (performance.now() - t0 < ms); return 'busy';
  };
  // What the chef file reads, a = how far between the last two steps (0 to 1). The same names game.js fills in for the player
  const fill = (a, out) => {
    if (!quiet) return out; const q = quiet, b = q.b; out.s = q.ps + (q.s - q.ps) * a; out.x = q.px + (b.x - q.px) * a + (q.px2 + (q.dx - q.px2) * a || 0); out.y = q.py + (b.y - q.py) * a; out.vy = b.vy; out.lane = b.lane; out.air = b.air; out.airT = b.airT; out.on = b.on || null; out.tier = b.on ? b.on.tier : 0; out.edge = b.on ? q.edge : 99;
    out.speed = q.speed; out.action = q.action; out.clip = q.clip; out.clipT = q.clipT; out.near = q.near; out.vault = q.vault; out.landT = q.landT; out.recover = q.recover; out.floor = q.floor; out.platforms = q.plats.live; out.age = q.age; out.stage = q.stage; out.counter = q.deaths; out.streak = q.streak; out.time = q.t; out.mode = q.shrine.open ? 'shrine' : q.mode;
    if (out.action === 'ride') { out.action = out.clip = 'run'; out.speed = 0; } return out; // his dragon is not drawn: he stands and floats
  };
  const api = { state, record, code, load, check, step: one, fill,
    restart() { testing = false; return restart(); }, // both start together: call it with every sim.start(state.seed, { gate: state.gate })
    stop() { testing = false; state.on = false; if (run && state.phase !== 'lost') state.phase = 'ready'; }, // back to the title: he is gone, the race is still loaded
    drop() { run = quiet = null; testing = false; state.on = state.checked = false; state.phase = 'none'; state.metres = state.score = 0; state.say = ''; } };
  return api;
}

// ---- the picture. chef = a second loadChef(). One pale material for all of him, so none of his big pictures go to the graphics card ----
export function ghostView(chef, { color = '#cfe6ff', glow = '#4f86c6', most = 0.42, least = 0.1 } = {}) {
  const mat = new chef.material.constructor({ color, emissive: glow, emissiveIntensity: 0.5, roughness: 0.7, metalness: 0, transparent: true, opacity: most }), st = { lean: 0, quiet: true }; /* quiet: his feet make no sound (chef.js has to look at it) */ let stage = '';
  const dress = () => chef.object.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = false; o.renderOrder = 2; } }); chef.object.visible = false; dress();
  return {
    object: chef.object, material: mat,
    // a = how far between two steps; me = the player's state: close to him the ghost fades, so he never hides the player or an obstacle
    update(dt, a, ghost, me) {
      const g = ghost.state; if (!g.on) { chef.object.visible = false; return; } ghost.fill(a, st); const far = st.s - me.s; chef.object.visible = far > -8 && far < 90; if (!chef.object.visible) return;
      if (st.stage !== stage) { stage = st.stage; chef.setStage(stage); dress(); } const near = Math.hypot(far, st.x - me.x, st.y - me.y), k = Math.min(1, Math.max(0, (near - 0.8) / 3)); mat.opacity = least + (most - least) * k; chef.update(dt, st);
    },
  };
}
