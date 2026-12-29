// The whole game as pure rules: fixed 120 Hz step, seeded, no three.js, nothing allocated while running.
// Ported from the Unreal code (DashiRunCharacter, RunState, Score, Shrine, Gauntlet, Track subsystems).
import { Plan, newTilePlan, KINDS, TILE, LANE, LOW, HIGH, BLOCK, SLIP, RUN, GAUNTLETS, gauntletAt, bossGateAt, shrineAt, sideStart, sideOut, SIDE_LEN, SWING, speedAt, clamp, ramp } from './plan.js';
export * from './plan.js';
export const STEP = 1 / 120;
export const MOVE = { lane: 0.22, height: 2.5, air: 0.7, slide: 0.8, fall: 25, stand: 1.76, duck: 0.88, buffer: 0.3, half: 0.26, deep: 0.2 };
export const AGE = { start: 25, ceiling: 70, adult: 35, old: 55, safe: 1, grace: 4, summary: 8, walk: 0.15, zombie: 3 };
const curve = (a, b, exp) => age => a + (b - a) * ramp(age - AGE.start, AGE.ceiling - AGE.start, exp);
export const scoreMul = curve(1, 3, 0.9), danger = curve(1, 5, 5), xpRate = curve(3, 0.5, 1), ageSpeed = curve(1, 1.35, 1);
export const runSpeed = (d, age) => Math.min(RUN.cap, speedAt(d) * ageSpeed(age));
export const nextCost = deaths => Math.max(1, deaths + 1), wouldEnd = (age, cost) => age + cost >= AGE.ceiling;
export const stageOf = age => age >= AGE.old ? 'old' : age >= AGE.adult ? 'adult' : 'young';
export const graceFactor = t => 1 + (AGE.walk - 1) * clamp(t / AGE.grace, 0, 1);
export const gauntletReward = (age, g) => Math.max(1, Math.abs(age - g.band) <= g.half ? g.reward : 1);
export const NEAR = { xp: 10, streak: 5, late: 0.45 * MOVE.air, spare: 0.45, meter: 0.1, clean: 0.5 };
// On the track (AgingSystem / DashiAbilityTuning.cpp): how long, how many can stack
export const POWER = { magnet: { t: 8, max: 3 }, shield: { t: 0, max: 1 }, dash: { t: 3, max: 1 }, slow: { t: 4, max: 1 }, multi: { t: 10, max: 3 }, fortune: { t: 0, max: 1 }, purge: { t: 2, max: 1 } };
const P = Object.keys(POWER);
// At shrines only. Cost, under-35 gate and times-to-keep come from the code's ability table; the code never
// says what a lasting skill does, so each one is the run-long cousin of the power of the same name.
export const SKILLS = {
  magnet: { name: 'Long reach', does: 'Coins one lane away come to you', xp: 20, young: false, keep: 5 },
  shield: { name: 'Steady guard', does: 'A new shield every 40 seconds', xp: 40, young: true, keep: 5 },
  dash: { name: 'Second wind', does: 'Powers last half as long again', xp: 20, young: false, keep: 5 },
  slow: { name: 'Calm eye', does: 'Time slows for a moment after five close calls', xp: 50, young: true, keep: 8 },
  multi: { name: 'Good trade', does: 'Every coin counts twice', xp: 25, young: false, keep: 5 },
  fortune: { name: 'Lucky hand', does: 'Powers turn up twice as often', xp: 60, young: true, keep: 8 },
  purge: { name: 'Clean cut', does: 'After a hit, the path ahead clears', xp: 35, young: false, keep: 5 },
};
export const learnCheck = (id, xp, age) => { const k = SKILLS[id]; return !k ? 'unknown' : k.young && age >= AGE.adult ? 'tooOld' : xp < k.xp ? 'noXp' : 'ok'; };
const ORDER = ['shield', 'slow', 'fortune', 'purge', 'multi', 'magnet', 'dash'];
const AHEAD = 6, BEHIND = 2; export const TILES = AHEAD + BEHIND + 1;
const G = 8 * MOVE.height / MOVE.air ** 2, V0 = 4 * MOVE.height / MOVE.air;
export const RAVINE = { tiles: 14, score: 1.5, coins: 0.95, side: 6 };
// Real size of the models a jump clears (assets/world/sizes.json). hand: 2 always safe to touch, 1 not once it is alive (teeth on top), 0 never
export const TOPS = { crate_fish: { top: 1.0, depth: 1.2, hand: 1 }, barrel_roll: { top: 1.05, depth: 1.06, hand: 2 }, basket_bamboo: { top: 0.95, depth: 1.398, hand: 2 }, pan_hot: { top: 0.9, depth: 1.51, hand: 0 }, board_knives: { top: 1.08, depth: 0.646, hand: 0 } };
export const LANDING = 1.6; // longest time a landing may play on
export const ROLL = 0.75; // seconds of clear ground the flip's roll needs after landing
const taken = i => gauntletAt(i) >= 0 || bossGateAt(i) >= 0 || shrineAt(i), WINDOWS = [4, 3, 5, 2, 6, 7, 8, 9, 10, 11, 12];

// Where the chef's body is. The playtest bot copies this and tries moves on the copy.
export class Body {
  constructor() { this.reset(); }
  reset() { this.x = 0; this.lane = 0; this.x0 = 0; this.x1 = 0; this.lt = 0; this.ld = 0; this.y = 0; this.vy = 0; this.g = G; this.air = false; this.fast = false; this.leap = false; this.sliding = false; this.slideT = 0; this.buf = 0; this.bufT = 0; this.slip = 0; this.airT = 0; this.jumped = this.landed = this.slid = false; }
  copy(b) { for (const k in b) this[k] = b[k]; return this; }
  move(d) { const to = clamp(this.lane + d, -1, 1); if (to === this.lane) return false; this.lane = to; this.begin(); return true; }
  begin() { this.x0 = this.x; this.x1 = this.lane * LANE; this.lt = 0; this.ld = MOVE.lane * Math.abs(this.x1 - this.x0) / LANE * (this.slip > 0 ? 1.5 : 1); }
  jump() { if (this.leap) return; if (this.air) { this.buf = 1; this.bufT = MOVE.buffer; return; } this.sliding = false; this.vy = V0; this.g = G; this.air = true; this.fast = false; this.airT = 0; this.buf = 0; this.jumped = true; }
  slide() { if (this.leap) return; if (this.air) { if (!this.fast) { this.fast = true; this.vy = -MOVE.fall; } else { this.buf = 2; this.bufT = MOVE.buffer; } return; } this.sliding = true; this.slideT = MOVE.slide; this.buf = 0; this.slid = true; }
  spring(height, air) { this.sliding = false; this.vy = 4 * height / air; this.g = 8 * height / (air * air); this.air = this.leap = true; this.fast = false; this.airT = 0; this.buf = 0; }
  centre() { this.lane = 0; this.x = this.x0 = this.x1 = 0; this.ld = 0; this.sliding = false; }
  get tall() { return this.sliding ? MOVE.duck : MOVE.stand; }
  step(dt) {
    this.jumped = this.landed = this.slid = false;
    if (this.slip > 0) this.slip -= dt; if (this.bufT > 0 && (this.bufT -= dt) <= 0) this.buf = 0;
    if (this.ld > 0) { this.lt = Math.min(this.lt + dt, this.ld); const a = this.lt / this.ld; this.x = this.x0 + (this.x1 - this.x0) * (a < 0.5 ? 2 * a * a : 1 - 2 * (1 - a) * (1 - a)); if (a >= 1) { this.x = this.x1; this.ld = 0; } }
    if (this.sliding && (this.slideT -= dt) <= 1e-9) this.sliding = false;
    if (this.air) {
      this.airT += dt; this.y += this.vy * dt - 0.5 * this.g * dt * dt; this.vy -= this.g * dt;
      if (this.y <= 1e-6 && this.vy < 0) { this.y = 0; this.vy = 0; this.air = this.fast = this.leap = false; this.landed = true; const b = this.buf; this.buf = 0; if (b === 1) this.jump(); else if (b === 2) this.slide(); }
    }
  }
}
// A rolling barrel comes to meet you, and is exactly on its planned spot when you get there.
export const obS = (o, s) => o.kind === 'barrel_roll' && o.s > s ? o.s + 0.14 * Math.min(o.s - s, 26) : o.s;
export const touches = (b, s, o) => { const k = KINDS[o.kind]; return Math.abs(obS(o, s) - s) < k.hd + MOVE.deep && Math.abs(o.x - b.x) < k.hw + MOVE.half && b.y + 0.02 < k.hi && b.y + b.tall - 0.06 > k.lo; };

const list = (n, make) => { const all = Array.from({ length: n }, make), live = []; return { all, live, free: all.slice() }; };
const take = p => { const o = p.free.pop(); if (o) p.live.push(o); return o; };
const drop = (p, i) => { const o = p.live[i], l = p.live.pop(); if (l !== o) p.live[i] = l; p.free.push(o); };

export class Sim {
  // on(type, extra) hears every event; give() and back() let the picture attach and release models
  constructor(on = () => {}, give = () => {}, back = () => {}) {
    this.on = on; this.give = give; this.back = back; this.b = new Body(); this.plan = new Plan(1); this.tp = newTilePlan();
    this.obs = list(90, () => ({ kind: '', type: 0, s: 0, x: 0, lane: 0, old: false, hit: false, passed: false, fade: 1, going: false, clr: 9, seen: false, side: false, obj: null }));
    this.coins = list(110, () => ({ kind: 'coin_dashi', s: 0, x: 0, y: 0, pull: 0, obj: null }));
    this.picks = list(8, () => ({ kind: '', s: 0, x: 0, y: 0, obj: null }));
    this.marks = list(8, () => ({ kind: '', s: 0, x: 0, y: 0, k: 0, obj: null })); // shrines and gates
    this.tiles = Array.from({ length: TILES }, () => ({ kind: '', s: 0, index: -1, feature: '', view: '' }));
    this.powers = {}; for (const k of P) this.powers[k] = { on: false, t: 0, full: 1, n: 0 };
    this.skills = {}; for (const k in SKILLS) this.skills[k] = false;
    this.vaultAt = { s: 0, top: 0, depth: 0, kind: '', old: false, safe: false }; this.vault = null;
    this.shrine = { open: false, t: 0, offers: ['', ''], n: 0, sel: 0, sure: false, note: '' }; this.permanent = []; this.reset(1, false, 'title');
  }
  empty(p) { while (p.live.length) { this.back(p.live[p.live.length - 1]); drop(p, p.live.length - 1); } }
  reset(seed, auto = false, mode = 'run') { // in place: the world is never torn down, everything goes back to its pool
    this.empty(this.obs); this.empty(this.coins); this.empty(this.picks); this.empty(this.marks);
    this.mode = mode; this.seed = seed; this.plan.reset(seed); this.b.reset(); for (const t of this.tiles) t.index = -1; for (const k of P) { this.powers[k].on = false; this.powers[k].t = this.powers[k].n = 0; }
    for (const k in this.skills) this.skills[k] = this.permanent.includes(k);
    this.s = this.ps = 0; this.px = this.py = 0; this.t = this.pt = 0; this.age = AGE.start; this.deaths = 0; this.hits = 0; this.stage = 'young'; this.want = 'young'; this.gate = null; this.daytime = 0;
    this.score = this.xp = this.coinsGot = this.meter = 0; this.asked = false; this.streak = this.near = this.payouts = 0; this.inv = 0; this.nextTile = 0; this.tile = -99; this.inG = -1; this.clean = false; this.route = 'corridor'; this.from = this.to = -1; this.quiet = 0; this.side = false; this.turn = 0; this.waiting = false; this.noSide = 0; this.ravSide = -1;
    this.graceT = 0; this.left = 0; this.held = false; this.auto = auto; this.watch = auto ? AGE.zombie : 0; this.speed = this.entry = RUN.v0; this.ease = 1; this.shrine.open = false; this.guardT = 40; this.calm = 0; this.hitT = 0; this.stumble = 0;
    this.clip = 'run'; this.clipT = 0; this.vault = null; this.jumps = 0; this.landT = 99; this.landing = false; this.recover = 0; this.tookS = -99; this.slidS = -99; this.dir = 0; this.ev = { on: false, s: 0, t: 0, leapt: false }; this.refresh();
  }
  start(seed) { this.reset(seed); this.on('restart'); }
  tileKind(i) { const r = this.from >= 0 && i >= this.from && i < this.to, v = (Math.imul(i + 7, 0x9E3779B1) ^ this.seed) >>> 9; return r ? (v % 2 ? 'tile_ravine_b' : 'tile_ravine_a') : v % 5 < 2 ? 'tile_steps_a' : v % 5 < 4 ? 'tile_steps_b' : 'tile_steps_c'; }
  // ---- side-on stretches ----
  sideOf(i) { // first tile of the side stretch that tile i belongs to, or -1
    if (this.from >= 0 && i >= this.from && i < this.to) return this.ravSide >= 0 && i >= this.ravSide && i < this.ravSide + RAVINE.side ? this.ravSide : -1;
    const a = sideStart(i); return a >= this.noSide ? a : -1;
  }
  sideLen(a) { return a === this.ravSide ? RAVINE.side : SIDE_LEN; }
  get laneLocked() { return this.side || this.turn > 0 || this.waiting; }
  viewStep(dt) { // the camera only starts to turn while he is on the ground
    const b = this.b, a = this.mode === 'run' && !b.leap ? this.sideOf(Math.floor(this.s / TILE)) : -1, want = a >= 0 && this.s < sideOut(a, this.sideLen(a));
    this.waiting = want !== this.side;
    if (this.waiting) {
      if (want && this.shrine.open) this.closeShrine();
      if (!b.air) { this.side = want; this.waiting = false; if (want) { b.lane = 0; b.begin(); b.ld = Math.abs(b.x) > 0.01 ? 0.5 : 0; } this.on('view', want); }
      else if (b.buf === 1) b.buf = 0; // no second hop while the camera waits for him to land
    }
    this.turn = clamp(this.turn + (this.side ? dt : -dt) / SWING.turn, 0, 1);
  }
  refresh() {
    const now = Math.floor(this.s / TILE); if (now === this.tile) return; this.tile = now;
    this.sweep(this.obs, now); this.sweep(this.coins, now); this.sweep(this.picks, now); this.sweep(this.marks, now);
    while (this.nextTile <= now + AHEAD) this.lay(this.nextTile++);
    if (this.mode === 'run') this.gauntlet(now);
  }
  sweep(p, now) { const s = (now - BEHIND + 1) * TILE; for (let i = p.live.length - 1; i >= 0; i--) if (p.live[i].s < s) { this.back(p.live[i]); drop(p, i); } }
  lay(i) {
    const slot = this.tiles[i % TILES], tp = this.tp; slot.index = i; slot.s = i * TILE; slot.kind = this.tileKind(i); slot.feature = shrineAt(i) ? 'shrine_small' : bossGateAt(i) >= 0 ? 'torii_gate_boss' : '';
    this.plan.coinChance = this.from >= 0 && i >= this.from && i < this.to ? RAVINE.coins : 0.5; this.plan.pickChance = this.skills.fortune ? 0.34 : 0.17; const a = this.mode === 'title' ? -1 : this.sideOf(i); slot.view = a >= 0 ? 'side' : ''; this.plan.tile(i, tp, a, a >= 0 ? this.sideLen(a) : SIDE_LEN);
    const busy = this.mode === 'run'; // the title, the last walk and the card all have an empty path
    if (!(this.quiet > 0) && busy) for (let k = 0; k < tp.no; k++) this.addOb(tp.ob[k].kind, tp.ob[k].lane, tp.ob[k].s, tp.ob[k].side);
    if (this.mode !== 'title') for (let k = 0; k < tp.nc; k++) this.addCoin(tp.coin[k].lane * LANE, tp.coin[k].s, tp.coin[k].y);
    if (tp.pick && busy) { const p = take(this.picks); if (p) { p.kind = tp.pick; p.s = tp.pickS; p.x = tp.pickLane * LANE; p.y = 0.55; this.give(p); } }
    if (slot.feature) this.addMark(slot.feature, shrineAt(i) ? slot.s + 12 : slot.s, shrineAt(i) ? 6.1 : 0, bossGateAt(i));
  }
  addOb(kind, lane, s, side = false) { const o = take(this.obs); if (!o) { this.short = (this.short || 0) + 1; return null; } o.kind = kind; o.type = KINDS[kind].type; o.lane = lane; o.x = lane * LANE; o.s = s; o.side = side; o.old = this.age >= AGE.old; o.hit = o.passed = o.going = o.seen = false; o.fade = 1; o.clr = 9; this.give(o); return o; }
  addCoin(x, s, y = 0.55) { const c = take(this.coins); if (!c) { this.short = (this.short || 0) + 1; return; } c.x = x; c.s = s; c.y = y; c.pull = 0; this.give(c); }
  addMark(kind, s, x, k) { const m = take(this.marks); if (!m) return null; m.kind = kind; m.s = s; m.x = x; m.y = 0; m.k = k; this.give(m); return m; }
  has(k) { return this.powers[k].on; }

  // ---- what the player can ask for ----
  input() { this.watch = 0; this.auto = false; }
  get free() { return this.mode === 'run' && !this.shrine.open || this.mode === 'grace'; }
  press(what) {
    this.input(); const b = this.b;
    if (this.shrine.open) return this.shrineKey(what);
    if (!this.free) return;
    if (what === 'left' || what === 'right') { if (this.laneLocked) return; const d = what === 'left' ? -1 : 1; if (b.move(d)) { this.landing = false; this.dir = d; this.on('lane', d); } }
    else if (what === 'jump') { b.jump(); if (b.jumped) this.took(); }
    else if (what === 'slide') { const was = b.air; b.slide(); if (b.slid) this.slidNow(); else if (was && b.fast) this.on('fall'); }
    else if (what === 'event') this.callEvent();
  }
  took() { this.tookS = this.s; this.recover = 0; this.b.jumped = false; this.clip = this.pickClip(); this.clipT = 0; this.on('jump'); this.on('clip', this.clip); }
  slidNow() { this.slidS = this.s; this.b.slid = false; this.clip = 'slide'; this.clipT = 0; this.on('slide'); }
  // What passes under him during the 0.7 s in the air, for the picture only: chef.js brings the hand down onto it.
  underJump() {
    let a = null; for (const o of this.obs.live) if (o.lane === this.b.lane && o.type === LOW && !o.going && !o.hit && o.s + KINDS[o.kind].hd > this.s && o.s - KINDS[o.kind].hd < this.s + this.speed * MOVE.air && (!a || o.s < a.s)) a = o;
    if (!a) { this.vault = null; return null; }
    const v = this.vaultAt, t = TOPS[a.kind]; v.s = a.s; v.top = t.top; v.depth = t.depth; v.kind = a.kind; v.old = a.old; v.safe = t.hand === 2 || t.hand === 1 && !a.old; this.vault = v; return v;
  }
  roomFrom(s) { let d = 1e9; for (const o of this.obs.live) if (o.lane === this.b.lane && !o.going && o.s + KINDS[o.kind].hd > s) d = Math.min(d, o.s - KINDS[o.kind].hd - s); return Math.max(0, d); }
  // Which move the picture shows. Hands only go down on something that is really there, under the hand, and safe to touch.
  // The flip lands on his hands and rolls out, so it needs clear ground for the landing and the roll.
  pickClip() {
    const v = this.speed, o = this.underJump(), down = this.s + v * MOVE.air; this.jumps++;
    if (o && o.safe) {
      const under = (o.s - this.s) / v, lead = under - KINDS[o.kind].hd / v, slack = 0.08 + o.depth * 0.5 / v;
      if (Math.abs(under - 0.33) <= slack) { const room = this.roomFrom(Math.max(down, o.s + o.depth)) / v, hi = KINDS[o.kind].hi; return lead < 0.17 ? 'vault' : hi >= 0.98 && room > 0.75 ? 'jumpOver' : hi >= 0.9 && room > 0.35 ? 'jumpOver1' : 'vault'; }
    }
    return this.jumps % 2 === 0 && this.roomFrom(down - v * 0.12) >= v * (0.12 + ROLL) ? 'flip' : 'jump';
  }
  get eventReady() { const t = Math.floor(this.s / TILE); return this.meter >= 1 && this.mode === 'run' && this.route === 'corridor' && this.inG < 0 && !this.ev.on && !this.shrine.open && !this.b.leap && gauntletAt(t + 1) < 0 && gauntletAt(t + 2) < 0 && gauntletAt(t + 3) < 0 && !this.laneLocked && this.sideOf(t) < 0 && this.sideOf(t + 1) < 0 && this.sideOf(t + 2) < 0 && this.sideOf(t + 3) < 0 && this.sideOf(t + 4) < 0; }
  // a ravine is 14 tiles, or a little longer when a gauntlet pushes its side stretch back
  callEvent() {
    if (!this.eventReady) { if (this.meter >= 1 && !this.ev.on && !this.asked) { this.asked = true; this.on('eventWait'); } return false; } // full, but not just now: it falls as soon as it can
    this.asked = false;
    const lead = Math.max(38, this.speed * 3.9), i = Math.ceil((this.s + lead) / TILE); this.meter = 0; this.from = i; this.to = i + RAVINE.tiles;
    this.ev.on = true; this.ev.s = i * TILE; this.ev.t = 0; this.ev.leapt = false; this.wipe(this.s + 5, 1e9);
    this.ravSide = -1; for (let k = 0; k < WINDOWS.length && this.ravSide < 0; k++) { let free = true; for (let q = 0; q < RAVINE.side; q++) if (taken(i + WINDOWS[k] + q)) free = false; if (free) this.ravSide = i + WINDOWS[k]; }
    if (this.ravSide >= 0) this.to = Math.max(this.to, this.ravSide + RAVINE.side + 1); this.noSide = this.to + 2; this.plan.clearA = this.to; this.plan.clearB = this.to + 1;
    // everything from the drop onwards is laid again, as ravine
    this.dropFrom(this.coins, this.ev.s); this.dropFrom(this.picks, this.ev.s); this.dropFrom(this.marks, this.ev.s); this.plan.lastS = this.ev.s + 28; this.plan.safe = 0; this.plan.lastAct = 0; this.nextTile = Math.min(this.nextTile, i); while (this.nextTile <= this.tile + AHEAD) this.lay(this.nextTile++);
    this.on('event', this.ev.s); return true;
  }
  dropFrom(p, s) { for (let i = p.live.length - 1; i >= 0; i--) if (p.live[i].s >= s && p.live[i] !== this.gate) { this.back(p.live[i]); drop(p, i); } }
  wipe(a, b) { for (const o of this.obs.live) if (o.s >= a && o.s <= b) o.going = true; }

  // ---- shrine: the chef slows to a walk while you choose ----
  openShrine() {
    const h = this.shrine; h.open = true; h.t = 14; h.sel = 0; h.sure = false; h.note = ''; h.n = 0;
    for (let k = 0; k < ORDER.length && h.n < 2; k++) { const id = ORDER[(k + this.tile) % ORDER.length]; if (!this.skills[id] && !(SKILLS[id].young && this.age >= AGE.adult)) h.offers[h.n++] = id; }
    this.on('shrine');
  }
  get shrineRows() { return this.shrine.n + 2; } // the skills, then trade years, then run on
  shrineKey(w) {
    const h = this.shrine, n = this.shrineRows;
    if (w === 'jump' || w === 'slide') { h.sel = (h.sel + (w === 'jump' ? n - 1 : 1)) % n; h.sure = false; h.note = ''; }
    else if (w === 'confirm' || w === 'event') { if (h.sel < h.n) this.learn(h.offers[h.sel]); else if (h.sel === h.n) this.trade(); else this.closeShrine(); }
    else if (w === 'pick') { /* mouse: sel was set by the card */ }
  }
  closeShrine() { this.shrine.open = false; }
  grant(id) { this.skills[id] = true; if (id === 'shield') this.power('shield'); this.on('learn', id); }
  learn(id) { const r = learnCheck(id, this.xp, this.age); if (r === 'ok') { this.xp -= SKILLS[id].xp; this.grant(id); this.closeShrine(); } else this.shrine.note = r; return r; }
  trade() { // five years for a skill, free. Two steps, so nobody gives them away by accident
    const h = this.shrine; if (wouldEnd(this.age, 5)) { h.note = 'noRoom'; return 'noRoom'; }
    if (!h.sure) { h.sure = true; return 'sure'; }
    const id = h.n ? h.offers[0] : ''; h.sure = false; this.age += 5; this.closeShrine(); this.on('age', 5); this.checkStage(); if (id) this.grant(id); else { this.fill(1); } return 'aged';
  }

  // ---- ageing ----
  checkStage() { const w = stageOf(this.age); if (w === this.want) return; this.want = w; if (this.gate) return; const i = Math.ceil((this.s + Math.max(14, this.speed * 1.3)) / TILE); let at = i; while (bossGateAt(at) >= 0 || this.sideOf(at) >= 0) at++; this.gate = this.addMark('torii_gate_age', at * TILE, 0, 0); if (!this.gate) { this.stage = w; this.on('stage', w); } }
  strike(o) {
    if (this.mode !== 'run' || this.inv > 0 || this.has('dash') || this.b.leap || this.shrine.open) return 'ignored';
    o.hit = true; this.streak = 0;
    if (this.has('shield')) { this.end('shield'); this.inv = 0.6; o.going = true; this.on('shieldBreak'); return 'saved'; }
    o.going = true; o.fade = 0.8; // what he ran into gives way, so he is never lost inside it
    this.hitKind = o.kind; const cost = nextCost(this.deaths); this.hits++; this.hitT = 0.5; this.clip = 'hit'; this.clipT = 0; this.recover = 0.5;
    if (wouldEnd(this.age, cost)) { this.on('hit', 0); this.beginGrace(); return 'ended'; }
    this.age += cost; this.deaths++; this.inv = AGE.safe; if (this.inG >= 0) this.clean = false;
    this.b.centre(); this.on('hit', cost); this.on('age', cost); this.checkStage(); if (this.skills.purge) this.wipe(this.s, this.s + Math.max(20, this.speed * 1.6)); return 'aged';
  }
  beginGrace() { this.mode = 'grace'; this.graceT = 0; this.left = AGE.grace; this.entry = this.speed; this.inv = 0; for (const o of this.obs.live) o.going = true; this.on('grace'); }
  loseCount(n) { this.deaths = Math.max(0, this.deaths - n); }
  fill(k) { const was = this.meter; this.meter = Math.min(1, was + k); if (was < 1 && this.meter >= 1) this.on('meterFull'); }
  gauntlet(i) {
    const g = gauntletAt(i); if (g === this.inG) return;
    if (this.inG >= 0) { const d = GAUNTLETS[this.inG]; if (this.clean) { const n = gauntletReward(this.age, d); this.loseCount(n); this.fill(NEAR.clean); this.on('gauntletClear', n); } else this.on('gauntletFail'); }
    this.inG = g; this.clean = g >= 0; if (g >= 0) this.on('gauntletStart', g);
  }

  // ---- powers ----
  power(k) {
    if (k === 'cat') { this.deaths = 0; this.on('power', 'cat'); return; }
    if (k === 'fortune') { const n = 20 * this.coinValue; this.coinsGot += n; this.on('power', k); return; }
    const p = this.powers[k], d = POWER[k]; p.n = p.on ? Math.min(p.n + 1, d.max) : 1; p.on = true; p.full = d.t * (this.skills.dash ? 1.5 : 1) || 1; p.t = d.t ? Math.max(p.t, p.full) : 0;
    if (k === 'purge') { this.wipe(this.s, this.s + Math.max(40, this.speed * 2 + 8)); this.quiet = 2; if (this.inG >= 0) this.clean = false; } // saves your life, not your reward
    this.on('power', k);
  }
  end(k) { const p = this.powers[k]; p.on = false; p.n = 0; p.t = 0; if (k === 'dash') this.inv = Math.max(this.inv, 0.6); this.on('powerEnd', k); }
  get coinValue() { return (this.powers.multi.on ? 1 + this.powers.multi.n : 1) * (this.skills.multi ? 2 : 1); }

  // ---- one tick ----
  step(real) {
    const b = this.b; this.pt = this.t; this.ps = this.s; this.px = b.x; this.py = b.y;
    if (this.mode === 'pause') return;
    // slow time slows the whole world, the chef too, so every jump still fits
    const dt = real * (this.has('slow') || this.calm > 0 ? 0.55 : 1) * (this.hitT > 0.3 ? 0.45 : 1); this.dt = dt; if (this.calm > 0) this.calm -= real; if (this.hitT > 0) this.hitT -= real;
    this.t += dt; if (this.inv > 0) this.inv -= dt; if (this.quiet > 0) this.quiet -= dt;
    if (this.mode === 'grace' || this.mode === 'summary') {
      this.graceT += real; if (!this.held) this.left -= real;
      if (this.left <= 0) { if (this.mode === 'grace') { this.mode = 'summary'; this.left = AGE.summary; this.on('summary'); } else { this.reset(this.seed + 1, true); this.on('restart', true); return; } }
      this.speed = Math.max(0.01, this.entry * graceFactor(this.graceT));
    } else if (this.mode === 'title') this.speed = 5.2; else {
      const open = this.shrine.open, to = open ? 1.5 / Math.max(1, runSpeed(this.s, this.age)) : 1; this.ease += clamp(to - this.ease, -dt * 2.2, dt * 1.6);
      let v = runSpeed(this.s, this.age) * this.ease; if (this.has('dash')) v = Math.min(RUN.cap, v * 1.5); this.speed = v;
      if (open && (this.shrine.t -= real) <= 0) this.closeShrine();
      if (this.auto && this.watch > 0 && (this.watch -= real) <= 0) { this.mode = 'title'; this.on('menu'); }
    }
    this.s += this.speed * dt;
    const air = b.air; b.step(dt); this.clipT += dt; this.landT += dt; if (b.landed) this.land(); if (b.jumped) this.took(); if (b.slid) this.slidNow();
    if (this.recover > 0) this.recover -= dt; if (this.stumble > 0) this.stumble -= dt;
    this.viewStep(dt); this.choose();
    if (this.mode === 'run') { const m = scoreMul(this.age) * (this.route === 'ravine' ? RAVINE.score : 1); this.score += (this.s - this.ps) * m; for (const k of P) { const p = this.powers[k]; if (p.on && p.t > 0 && (p.t -= real) <= 0) this.end(k); } if (this.skills.shield && !this.has('shield') && (this.guardT -= dt) <= 0) { this.guardT = 40; this.power('shield'); } }
    this.refresh(); this.obstacles(dt); this.collect(dt); this.landmarks(dt); if (this.asked && this.eventReady) this.callEvent(); if (this.ev.on) this.eventStep(dt);
  }
  // The move's landing and roll-out play on after touchdown (picture only). A jump, slide, lane change, hit or wobble ends it.
  land() { this.vault = null; this.on('land'); this.recover = 0; this.landT = 0; this.landing = this.mode === 'run'; }
  choose() { // the clip the chef should be playing
    if (this.landing && (this.b.air || this.b.sliding || this.hitT > 0 || this.stumble > 0 || this.landT > LANDING)) this.landing = false; if (this.landing) return;
    const b = this.b; if (this.hitT > 0 || b.air || this.recover > 0) return;
    const c = b.sliding ? 'slide' : this.stumble > 0 ? 'wobble' : this.speed < 3.2 ? 'walk' : 'run'; if (c !== this.clip) { this.clip = c; this.clipT = 0; }
  }
  get action() { const b = this.b; return this.hitT > 0 ? 'hit' : b.leap ? 'leap' : b.air ? (b.fast ? 'fall' : 'jump') : b.sliding ? 'slide' : this.stumble > 0 ? 'wobble' : this.speed < 3.2 ? 'walk' : 'run'; }
  obstacles(dt) {
    const b = this.b, s = this.s, L = this.obs.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const o = L[i], k = KINDS[o.kind];
      if (o.going) { if ((o.fade -= dt * 2.4) <= 0) { this.back(o); drop(this.obs, i); } continue; }
      if (o.hit || o.passed) continue;
      const d = obS(o, s) - s, reach = k.hd + MOVE.deep;
      if (d > reach) continue;
      if (d < -reach) { o.passed = true; this.passed(o, k); continue; }
      if (Math.abs(b.x - o.x) <= 1.5 && this.inv <= 0 && !this.has('dash') && !b.leap) { o.seen = true; o.clr = Math.min(o.clr, o.type === HIGH ? k.lo - b.y - b.tall : b.y - k.hi); }
      if (touches(b, s, o)) {
        if (o.type === SLIP) { o.hit = true; if (this.mode === 'run' && !this.has('dash')) { this.stumble = 0.8; b.slip = 0.6; this.on('slip', o.kind); } }
        else if (this.has('dash')) { o.hit = o.going = true; this.on('smash'); }
        else if (this.inv > 0) this.inv = Math.max(this.inv, 0.1); // the safe second never ends inside something
        else { this.strike(o); if (this.mode !== 'run') return; }
      }
    }
  }
  // A near miss is an obstacle in YOUR lane that you jumped or slid past with little to spare. Never the next lane.
  passed(o, k) {
    if (this.mode !== 'run' || !o.seen || o.type === BLOCK || o.type === SLIP || Math.abs(this.b.x - o.x) > 1.5) return;
    const from = o.type === LOW ? this.tookS : this.slidS, lead = (o.s - k.hd - from) / this.speed;
    if (!(lead <= NEAR.late || o.type === LOW && o.clr < NEAR.spare)) return;
    this.near++; this.streak++; const xp = NEAR.xp * xpRate(this.age); this.xp += xp; this.fill(NEAR.meter); this.on('near', xp);
    if (this.streak >= NEAR.streak) { this.streak = 0; this.payouts++; this.loseCount(1); if (this.skills.slow) this.calm = 1.6; this.on('streak', this.payouts); }
  }
  collect(dt) {
    const b = this.b, s = this.s, mag = this.has('magnet'), reach = this.skills.magnet, my = b.y + b.tall * 0.55;
    for (let i = this.coins.live.length - 1; i >= 0; i--) {
      const c = this.coins.live[i], d = c.s - s;
      if (d > 11 || d < -3) continue;
      if (c.pull > 0 || d < 9 && d > -1 && mag || reach && d < 4 && d > -0.5 && Math.abs(c.x - b.x) < 3.6) { c.pull = Math.min(1, c.pull + dt * 3.2); const k = c.pull * c.pull; c.x += (b.x - c.x) * k; c.y += (my - c.y) * k; c.s += (s - c.s) * k; }
      if (Math.abs(c.s - s) < 0.75 && Math.abs(c.x - b.x) < 0.95 && c.y > b.y - 0.4 && c.y - 0.2 < b.y + b.tall) { const n = this.coinValue; this.coinsGot += n; this.cx = c.x; this.cy = c.y; this.on('coin', n); this.back(c); drop(this.coins, i); }
    }
    for (let i = this.picks.live.length - 1; i >= 0; i--) { const p = this.picks.live[i]; if (this.mode === 'run' && Math.abs(p.s - s) < 0.9 && Math.abs(p.x - b.x) < 1.15 && b.y < 1.5) { const k = p.kind === 'lucky_cat' ? 'cat' : p.kind.slice(5); this.back(p); drop(this.picks, i); this.power(k); } }
  }
  landmarks() {
    if (this.mode !== 'run') return;
    for (const m of this.marks.live) {
      if (this.ps < m.s && this.s >= m.s && m.kind !== 'shrine_small') {
        if (m === this.gate) { this.gate = null; this.stage = this.want; this.on('stage', this.stage); this.on('gate', 'age'); } else if (m.kind === 'torii_gate_boss') { this.daytime++; this.on('gate', 'boss'); }
      }
      if (m.kind === 'shrine_small' && this.ps < m.s - 9 && this.s >= m.s - 9 && this.b.lane === 1 && !this.b.leap) this.openShrine();
    }
  }
  eventStep(dt) {
    const e = this.ev; e.t += dt;
    if (!e.leapt && this.s >= e.s - 0.8) { e.leapt = true; this.b.spring(3.4, 1.25); this.vault = null; this.clip = 'leap'; this.clipT = 0; this.route = 'ravine'; this.on('drop'); }
    if (this.route === 'ravine' && this.s >= this.to * TILE - 0.8) { e.on = false; this.route = 'corridor'; this.from = this.to = -1; this.b.spring(3.4, 1.25); this.vault = null; this.clip = 'leap'; this.clipT = 0; this.on('climb'); }
  }
}
