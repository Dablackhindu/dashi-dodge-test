// The whole game as pure rules: fixed 120 Hz step, seeded, no three.js, nothing allocated while running.
// Ported from the Unreal code (DashiRunCharacter, RunState, Score, Shrine, Gauntlet, Track subsystems).
import { Plan, newTilePlan, KINDS, TILE, LANE, LOW, HIGH, BLOCK, SLIP, RUN, GAUNTLETS, BOSS_ON, LOOP, loopAt, highAt, highStep, breakAt, gauntletAt, bossGateAt, shrineAt, sideStart, sideOut, SIDE_LEN, SWING, SENDERS, speedAt, worstSpeed, clamp, ramp } from './plan.js';
import { Boss, BOSSES, BOSS_TOPS } from './boss.js'; export { bossGap } from './boss.js';
import { Bets, BOIL } from './bets.js'; export { BOIL, BETS, OFFERS, CAP, Bets } from './bets.js';
import { PLATS, TIER_Y, TIER_X, BOUNCE, PAD, ROOF, topAt, depthAt } from './tiers.js';
import { Cook, NUM } from './cook.js'; import { Skills, SKILLS, SLOTS, TOP, CUT, WARM } from './skills.js'; import { Powers, POWERS, BAG, springJump } from './powers.js'; import { Ride, RIDE } from './ride.js';
export { SKILLS, STYLES, lineOf } from './skills.js'; export { DISHES } from './cook.js'; export { Ride, RIDE } from './ride.js';
export * from './plan.js'; export * from './tiers.js';
export const STEP = 1 / 120;
export const MOVE = { lane: 0.22, height: 2.5, air: 0.7, slide: 0.8, fall: 25, stand: 1.76, duck: 0.88, buffer: 0.3, half: 0.26, deep: 0.2, late: 0.08 };
export const AGE = { start: 25, ceiling: 70, adult: 35, old: 55, safe: 1, grace: 4, summary: 8, walk: 0.15, zombie: 3 };
const curve = (a, b, exp) => age => a + (b - a) * ramp(age - AGE.start, AGE.ceiling - AGE.start, exp);
export const scoreMul = curve(1, 3, 0.9), danger = curve(1, 5, 5), xpRate = curve(3, 0.5, 1), ageSpeed = curve(1, 1.35, 1);
export const runSpeed = (d, age) => Math.min(RUN.cap, speedAt(d) * ageSpeed(age));
export const nextCost = deaths => Math.max(1, deaths + 1), wouldEnd = (age, cost) => age + cost >= AGE.ceiling;
export const stageOf = age => age >= AGE.old ? 'old' : age >= AGE.adult ? 'adult' : 'young';
// the last hit: he comes to rest just before the crack at 1.17 s, holds the pose, then walks on
export const graceFactor = t => t < 1.05 ? (1 - t / 1.05) ** 2 : t < 3 ? 0 : AGE.walk * clamp((t - 3) / (AGE.grace - 3), 0, 1);
export const gauntletReward = (age, g) => Math.max(1, Math.abs(age - g.band) <= g.half ? g.reward : 1);
export const NEAR = { xp: 10, streak: 5, late: 0.45 * MOVE.air, spare: 0.45, meter: 0.1, clean: 0.5 };
// How long each power lasts is in powers.js; how many can stack is here
export const POWER = {}; for (const k in POWERS) POWER[k] = { ...POWERS[k], max: k === 'magnet' ? 3 : 1 };
const P = Object.keys(POWER);
export const XP = { first: 30, more: 50, steep: 10 }; // a stronger skill at a shrine costs 30, then 90, 170, 270, 390, 530 (stage 3: 30, 130, 310, 570, 910, 1330)
export const xpCost = paid => XP.first + XP.more * paid + XP.steep * paid * paid;
export const KEY = { bounce: 5, near: 6, hold: 3 }; // a hard lift takes him this long after a bounce; two close calls within 6 s open it for 3 s; a dash always does
const AHEAD = 6, BEHIND = 2; export const TILES = AHEAD + BEHIND + 1;
const G = 8 * MOVE.height / MOVE.air ** 2, V0 = 4 * MOVE.height / MOVE.air;
export const RAVINE = { tiles: 16, score: 1.5, coins: 0.95, side: 9 };
// Real size of the models a jump clears (assets/world/sizes.json). hand: 2 always safe to touch, 1 not once it is alive (teeth on top), 0 never
export const TOPS = { crate_fish: { top: 1.0, depth: 1.2, hand: 1 }, barrel_roll: { top: 1.05, depth: 1.06, hand: 2 }, basket_bamboo: { top: 0.95, depth: 1.398, hand: 2 }, pan_hot: { top: 0.9, depth: 1.51, hand: 0 }, board_knives: { top: 1.08, depth: 0.646, hand: 0 },
  maki_belt: { top: 0.85, depth: 1.6, hand: 0 }, bowls_topple: { top: 1.0, depth: 1.1, hand: 0 }, branch_fallen: { top: 0.85, depth: 0.8, hand: 0 }, barrel_sake: { top: 1.05, depth: 1.0, hand: 2 }, leaf_heap: { top: 0.8, depth: 1.4, hand: 0 }, snow_slump: { top: 0.8, depth: 1.4, hand: 0 }, ladder_low: { top: 0.95, depth: 0.6, hand: 0 }, cane_low: { top: 0.8, depth: 0.5, hand: 0 }, boar_dash: { top: 1.0, depth: 1.6, hand: 0 } };
// Someone at the side sends something: seconds before he reaches it when they are seen, wind up, let go, and when it is down
Object.assign(TOPS, BOSS_TOPS);
export const SEND = { seen: 4.4, wind: 3.2, air: 2.2, down: 1.2 };
export const STAND = 5.4; // how far from the middle they stand: clear of his widest lane, in front of the lanterns
export const CHANNEL = 4.75, CARRY = 4.3; // where the ravine water runs beside the stepping stones; where the porter waits
export const TWIN = { half: 1.1, near: 0.35 }; // half the width of a side deck for the twin; how near in height two floors count as the same level
export const LANDING = 1.6; // longest time a landing may play on
export const ROLL = 0.75; // seconds of clear ground the flip's roll needs after landing
const WINDOW = 4; // the ravine's side stretch begins four tiles in

// Where the chef's body is. The playtest bot copies this and tries moves on the copy.
export class Body {
  constructor() { this.reset(); }
  reset() { this.x = 0; this.lane = 0; this.x0 = 0; this.x1 = 0; this.lt = 0; this.ld = 0; this.y = 0; this.vy = 0; this.g = G; this.air = false; this.fast = false; this.leap = false; this.aimed = this.ride = false; this.sliding = false; this.slideT = 0; this.buf = 0; this.bufT = 0; this.slip = 0; this.airT = 0; this.on = null; this.skip = null; this.late = 0; this.key = false; this.jumped = this.landed = this.slid = this.bounced = this.off = false; }
  copy(b) { for (const k in b) this[k] = b[k]; return this; }
  move(d) { const to = clamp(this.lane + d, -1, 1); if (to === this.lane) return false; this.lane = to; this.begin(); return true; }
  begin() { this.x0 = this.x; this.x1 = this.lane * LANE; this.lt = 0; this.ld = MOVE.lane * Math.abs(this.x1 - this.x0) / LANE * (this.slip > 0 ? 1.5 : 1); }
  jump() { if (this.leap) return; if (this.air && !(this.late > 0)) { this.buf = 1; this.bufT = MOVE.buffer; return; } this.sliding = false; this.vy = V0; this.g = G; this.air = true; this.fast = false; this.airT = 0; this.buf = 0; this.late = 0; this.on = this.skip = null; this.jumped = true; }
  slide() { if (this.leap) return; if (this.air) { if (!this.fast) { this.fast = true; this.vy = -MOVE.fall; } else { this.buf = 2; this.bufT = MOVE.buffer; } return; } if (this.on && this.on.tier && !this.on.back) return this.dropOff(true); this.sliding = true; this.slideT = MOVE.slide; this.buf = 0; this.slid = true; }
  dropOff(on) { this.skip = on ? this.on : null; this.on = null; this.air = true; this.fast = false; this.vy = 0; this.g = G; this.airT = 0; this.buf = 0; this.late = on ? 0 : MOVE.late; this.off = true; }
  spring(height, air, aimed = false) { this.aimed = aimed; this.sliding = false; this.on = this.skip = null; this.vy = 4 * height / air; this.g = 8 * height / (air * air); this.air = this.leap = true; this.fast = false; this.airT = 0; this.buf = 0; }
  centre() { this.lane = 0; this.x = this.x0 = this.x1 = 0; this.ld = 0; this.sliding = false; }
  get tall() { return this.sliding ? MOVE.duck : MOVE.stand; }
  dock(p) { if (p.back && p.ride) { this.lane = Math.round(p.x / LANE); this.begin(); } } // a lift draws him to its middle
  // the deck under his feet at s, the highest one between two heights. Back decks (behind view) have a width, a hard lift needs the key, a shut ramp is still folded away
  deck(P, s, low, high) { let best = null, y = low; for (let i = 0; i < P.length; i++) { const p = P[i]; const m = p.bounce ? PAD : 0; if (s < p.s - m || s > p.s + p.len + m || p.gone || p === this.skip || p.shut) continue; if (p.ride && p !== this.on && s > p.s + p.len * 0.25 && !(p.back && this.y > 0.3)) continue; if (p.back && Math.abs(this.x - p.x) > p.hw || p.hard && !this.key || !this.air && !this.on && p.y1 < p.y) continue; const h = topAt(p, s) - p.dip; if (h >= y && h <= high) { y = h; best = p; } } return best; }
  step(dt, s = 0, P = null) {
    this.jumped = this.landed = this.slid = this.bounced = this.off = false; if (this.late > 0) this.late -= dt;
    if (this.slip > 0) this.slip -= dt; if (this.bufT > 0 && (this.bufT -= dt) <= 0) this.buf = 0;
    if (this.ld > 0) { this.lt = Math.min(this.lt + dt, this.ld); const a = this.lt / this.ld; this.x = this.x0 + (this.x1 - this.x0) * (a < 0.5 ? 2 * a * a : 1 - 2 * (1 - a) * (1 - a)); if (a >= 1) { this.x = this.x1; this.ld = 0; } }
    if (this.sliding && (this.slideT -= dt) <= 1e-9) this.sliding = false;
    if (this.ride) return; // on the dragon: sim.js sets his height
    if (P && P.length) {
      if (!this.air) { // running along a deck, up a ramp, or off the end
        const on = this.on; if (on && s <= on.s + on.len && !on.gone) this.y = topAt(on, s) - on.dip;
        else { const p = this.deck(P, s, this.y - 0.3, this.y + (!on ? 0.06 : on.y1 < on.y ? 0.02 : 0.35)); if (p && !p.bounce && (p.tier || on)) { this.on = p; this.dock(p); this.y = topAt(p, s) - p.dip; } else if (on) { if (this.y > 0.3) this.dropOff(false); else { this.on = null; this.y = 0; } } }
      }
    } else if (this.on) { this.on = null; if (this.y > 0) this.dropOff(false); }
    if (this.air) {
      const from = this.y; if (P && P.length && (!this.leap || this.aimed) && this.vy - this.g * dt < 0) { const y = from + this.vy * dt - 0.5 * this.g * dt * dt, p = this.deck(P, s, Math.max(0.001, y), from + 0.03); if (p) { const top = topAt(p, s) - p.dip; this.skip = null; this.leap = this.aimed = false;
        if (p.bounce) { this.y = top; this.vy = Math.sqrt(2 * G * (BOUNCE - top)); this.g = G; this.fast = false; this.airT = 0; this.buf = 0; this.on = null; this.bounced = true; this.hop = p; return; }
        this.y = top; this.vy = 0; this.on = p; this.dock(p); this.air = this.fast = false; this.landed = true; const b = this.buf; this.buf = 0; if (b === 1) this.jump(); else if (b === 2) this.slide(); return; } }
      this.airT += dt; this.y += this.vy * dt - 0.5 * this.g * dt * dt; this.vy -= this.g * dt;
      if (this.y <= 1e-6 && this.vy < 0) { this.y = 0; this.vy = 0; this.air = this.fast = this.leap = this.aimed = false; this.skip = null; this.landed = true; const b = this.buf; this.buf = 0; if (b === 1) this.jump(); else if (b === 2) this.slide(); }
    }
  }
}
// A rolling barrel comes to meet you, and is exactly on its planned spot when you get there.
export const obS = (o, s) => o.kind === 'barrel_roll' && o.s > s ? o.s + 0.14 * Math.min(o.s - s, 26) : o.s;
export const touches = (b, s, o) => { const k = KINDS[o.kind]; return Math.abs(obS(o, s) - s) < k.hd + MOVE.deep && (o.side || o.y <= 1 || b.y > o.y - 0.6) && (o.side ? b.y > (o.y || 0) - 0.6 : Math.abs(o.x - b.x) < k.hw + MOVE.half) && b.y - (o.y || 0) + 0.02 < k.hi && b.y - (o.y || 0) + b.tall - 0.06 > k.lo; };
export const inWay = (o, b) => o.side || KINDS[o.kind].wide || Math.abs(b.x - o.x) <= 1.5;

const list = (n, make) => { const all = Array.from({ length: n }, make), live = []; return { all, live, free: all.slice() }; };
const take = p => { const o = p.free.pop(); if (o) p.live.push(o); return o; };
const drop = (p, i) => { const o = p.live[i], l = p.live.pop(); if (l !== o) p.live[i] = l; p.free.push(o); };

export class Sim {
  // on(type, extra) hears every event; give() and back() let the picture attach and release models
  constructor(on = () => {}, give = () => {}, back = () => {}) {
    this.on = on; this.give = give; this.back = back; this.b = new Body(); this.plan = new Plan(1); this.tp = newTilePlan();
    this.obs = list(90, () => ({ kind: '', type: 0, s: 0, x: 0, lane: 0, old: false, hit: false, passed: false, fade: 1, going: false, clr: 9, seen: false, side: false, tier: 0, y: 0, wide: false, by: null, veil: 0, obj: null }));
    this.plats = list(48, () => ({ kind: '', s: 0, len: 0, x: 0, x1: 0, y: 0, y1: 0, tier: 0, t: -1, gone: false, dip: 0, fall: 0, bounce: false, ride: false, ds: 0, up: 0, seed: 0, hard: false, ha: 0, hb: 0, back: false, shut: false, hw: 0, flat: 0, plate: 0, obj: null })); this.actors = list(6, () => ({ who: '', act: '', kind: '', phase: 0, t: 0, tta: 99, side: 1, x: 0, y: 0, s: 0, at: 0, ox: 0, oy: 0, o: null, seed: 0, dodged: false, obj: null }));
    this.coins = list(150, () => ({ kind: 'coin_dashi', s: 0, x: 0, y: 0, pull: 0, obj: null }));
    this.picks = list(8, () => ({ kind: '', s: 0, x: 0, y: 0, obj: null }));
    this.marks = list(8, () => ({ kind: '', s: 0, x: 0, y: 0, k: 0, obj: null })); // shrines and gates
    this.tiles = Array.from({ length: TILES }, () => ({ kind: '', s: 0, index: -1, feature: '', view: '' }));
    this.powers = {}; for (const k of P) this.powers[k] = { on: false, t: 0, full: 1, n: 0 };
    this.cook = new Cook(); this.sk = new Skills(); this.pw = new Powers(); this.up = {}; this.dragon = new Ride(); this.twin = { on: false, t: 0, lane: 0, x: 0, y: 0, air: false, vy: 0, cap: 0, deck: null, last: null, g: 0, hop: false }; this.zoneA = this.zoneB = -1;
    this.vaultAt = { s: 0, top: 0, depth: 0, kind: '', old: false, safe: false }; this.vault = null;
    this.high = { on: false, k: 0, view: '', a: 0, b: 0 }; this.journey = { k: 0, next: 0, beaten: [false, false, false], loop: 0, lantern: 0 }; this.brk = { kind: '', s: 0, x: 0, ready: 0, near: 0 }; this.brkOn = false; this.brkS = -1; this.lap = 0;
    this.shrine = { open: false, t: 0, full: 5, offers: ['', ''], levels: [0, 0], replaces: ['', ''], from: ['', '', ''], n: 0, sel: 0, strong: false, dish: '', note: '' };
    this.bets = false; this.stakes = new Bets(this); this.boil = this.stakes.boil; this.bet = this.stakes.bet; this.hunter = this.stakes.hunter; // stage 4: asleep until bets is true
    this.boss = new Boss({ add: (kind, lane, s) => { if (!(this.quiet > 0)) this.addOb(kind, lane, s); }, wipe: (a, b) => this.wipe(a, b), on: (n, d) => this.on(n, d) }); this.reset(1, false, 'title');
  }
  empty(p) { while (p.live.length) { this.back(p.live[p.live.length - 1]); drop(p, p.live.length - 1); } }
  reset(seed, auto = false, mode = 'run', { gate = 0 } = {}) { // in place: the world is never torn down, everything goes back to its pool
    this.boss.stop(); this.empty(this.obs); this.empty(this.coins); this.empty(this.picks); this.empty(this.marks); this.empty(this.plats); this.empty(this.actors);
    this.mode = mode; this.seed = seed; this.plan.reset(seed); this.b.reset(); for (const t of this.tiles) t.index = -1; for (const k of P) { this.powers[k].on = false; this.powers[k].t = this.powers[k].n = 0; }
    const up = mode === 'run' ? this.up : {}; this.mend = up.apron > 2; this.cook.reset(seed, gate ? 0 : up.basket, up.grip); this.sk.reset(seed, up.friend, up.cat); this.pw.reset(seed, up.dragon); this.dragon.on = this.twin.on = false; this.twin.deck = this.twin.last = null; this.stoodY = 0; this.zoneA = this.zoneB = -1; this.xpPaid = 0; this.wasUp = false; this.moveS = this.slamT = -99; this.moveL = 0;
    this.s = this.ps = 0; this.px = this.py = 0; this.t = this.pt = 0; this.age = AGE.start; this.deaths = 0; this.hits = 0; this.stage = 'young'; this.want = 'young'; this.gate = null; this.daytime = 0;
    this.score = this.xp = this.coinsGot = 0; this.meter = up.bell || 0; this.asked = false; this.askT = 0; this.part = null; this.cedarA = -1; this.streak = this.near = this.payouts = 0; this.inv = 0; this.nextTile = 0; this.tile = -99; this.inG = -1; this.clean = false; this.route = 'corridor'; this.from = this.to = -1; this.hole = { from: 1e9, to: 1e9, skip0: 0, skip1: 0 }; this.dx = this.px2 = this.tx = 0; this.floor = 0; this.goal = null; this.stolen = 0; this.quiet = 0; this.side = false; this.turn = 0; this.waiting = false; this.ravSide = -1;
    this.graceT = 0; this.left = 0; this.held = false; this.auto = auto; this.watch = auto ? AGE.zombie : 0; this.speed = this.entry = RUN.v0; this.ease = 1; this.shrine.open = false; this.hitT = 0; this.stumble = 0;
    this.clip = 'run'; this.clipT = 0; this.vault = null; this.jumps = 0; this.landT = 99; this.landing = false; this.recover = 0; this.tookS = -99; this.slidS = -99; this.dir = 0; this.ev = { on: false, s: 0, t: 0, leapt: false };
    this.high.on = false; this.high.k = 0; this.brkOn = false; this.brkS = -1; this.keyT = this.nearT = -99; this.lap = 0; const J = this.journey; J.k = J.next = J.loop = J.lantern = 0; for (let k = 0; k < 3; k++) J.beaten[k] = k < gate;
    if (gate) { const g = GAUNTLETS[gate - 1], i = g.start + g.len; this.s = this.ps = i * TILE + 2; this.nextTile = i - 1; this.age = AGE.start + 10 * gate; this.stage = this.want = stageOf(this.age); this.daytime = gate; this.plan.row = 3; this.plan.lastS = this.s + 26; this.plan.clearA = i; this.plan.clearB = i + 1; J.next = gate; }
    this.stakes.reset(seed); this.s0 = this.s; // where this run began: a gate's head start is not distance he ran
    this.refresh();
  }
  start(seed, opt) { this.reset(seed, false, 'run', opt); this.on('restart'); if (this.up.apron) this.power('shield'); if (this.up.magnet) this.power('magnet'); }
  tileKind(i) { const r = this.from >= 0 && i >= this.from && i < this.to, v = (Math.imul(i + 7, 0x9E3779B1) ^ this.seed) >>> 9; return r ? (v % 2 ? 'tile_ravine_b' : 'tile_ravine_a') : v % 5 < 2 ? 'tile_steps_a' : v % 5 < 4 ? 'tile_steps_b' : 'tile_steps_c'; }
  // ---- side-on stretches ----
  // The programme (gauntlets, shrines, gates, side stretches) is put on hold by a detour and carries on where it stopped.
  prog(i) { const h = this.hole; return i < h.from ? i - h.skip0 : i < h.to + 2 ? -1000 : i - h.skip1; }
  sideOf(i) { // first tile of the side stretch that tile i belongs to, or -1
    if (this.from >= 0 && i >= this.from && i < this.to) return this.ravSide >= 0 && i >= this.ravSide && i < this.ravSide + RAVINE.side ? this.ravSide : -1;
    const p = this.prog(i), a = p < 0 ? -1 : sideStart(p); return a < 0 ? -1 : a + i - p;
  }
  sideLen(a) { return a === this.ravSide ? RAVINE.side : SIDE_LEN; }
  get laneLocked() { const p = this.b.air ? this.goal : this.b.on; return p && p.back && p.ride && this.b.y > 0.02 || this.side || this.turn > 0 || this.waiting; }
  viewStep(dt) { // the camera only starts to turn while he is on the ground
    const b = this.b, a = this.mode === 'run' && !b.leap ? this.sideOf(Math.floor(this.s / TILE)) : -1, want = a >= 0 && this.s < sideOut(a, this.sideLen(a));
    this.waiting = want !== this.side;
    if (this.waiting) {
      if (want && this.shrine.open) this.closeShrine();
      if (!b.air && !b.on) { this.side = want; this.waiting = false; if (want) { b.lane = 0; b.begin(); b.ld = Math.abs(b.x) > 0.01 ? 0.5 : 0; } this.on('view', want); }
      else if (b.on && !want) b.dropOff(true); else if (b.buf === 1) b.buf = 0; // no second hop while the camera waits for him to land
    }
    this.turn = clamp(this.turn + (this.side ? dt : -dt) / SWING.turn, 0, 1);
  }
  refresh() {
    const now = Math.floor(this.s / TILE); if (now === this.tile) return; this.tile = now;
    this.sweep(this.obs, now); this.sweep(this.coins, now); this.sweep(this.picks, now); this.sweep(this.marks, now); this.sweep(this.plats, now);
    while (this.nextTile <= now + AHEAD) this.lay(this.nextTile++);
    if (this.mode === 'run') { this.gauntlet(now); this.nextBreak(now); }
  }
  sweep(p, now) { const s = (now - BEHIND + 1) * TILE; for (let i = p.live.length - 1; i >= 0; i--) if (p.live[i].s + (p.live[i].len || 0) < s) { this.back(p.live[i]); drop(p, i); } }
  lay(i) {
    const slot = this.tiles[i % TILES], tp = this.tp; slot.index = i; slot.s = i * TILE; slot.kind = this.tileKind(i); const g = this.prog(i); slot.feature = shrineAt(g) ? 'shrine_small' : bossGateAt(g) >= 0 ? 'torii_gate_boss' : '';
    this.plan.coinChance = this.from >= 0 && i >= this.from && i < this.to ? RAVINE.coins : 0.5; const a = this.mode === 'title' ? -1 : this.sideOf(i); slot.view = a >= 0 ? 'side' : ''; this.plan.route = slot.kind.startsWith('tile_ravine') ? 'ravine' : 'corridor'; this.plan.tile(i, tp, a, a >= 0 ? this.sideLen(a) : SIDE_LEN, g, a >= 0 && a === this.cedarA);
    if (this.mode === 'run') for (let k = 0; k < 3; k++) if (g >= 0 && gauntletAt(g) === k && gauntletAt(g - 1) !== k && BOSS_ON[k]) this.on('bossSet', { id: BOSSES[k].id, loop: loopAt(g), from: i, to: i + GAUNTLETS[k].len - 1 });
    const busy = this.mode === 'run'; // the title, the last walk and the card all have an empty path
    if (!(this.quiet > 0) && busy) for (let k = 0; k < tp.no; k++) this.addOb(tp.ob[k].kind, tp.ob[k].lane, tp.ob[k].s, tp.ob[k].side, tp.ob[k].tier, tp.ob[k].by);
    if (this.mode !== 'title') for (let k = 0; k < tp.np; k++) this.addPlat(tp.plat[k]);
    if (this.mode !== 'title') for (let k = 0; k < tp.nc; k++) this.addCoin(tp.coin[k].x, tp.coin[k].s, tp.coin[k].y);
    if (this.mode !== 'title') for (let k = 0; k < tp.nh; k++) this.addCoin(tp.high[k].lane * LANE, tp.high[k].s, ROOF + 0.55);
    if (tp.rare && busy) { const p = take(this.picks); if (p) { p.kind = tp.rare; p.s = tp.rareS; p.x = tp.rareLane * LANE; p.y = ROOF + 0.55; this.give(p); } }
    if (tp.pick && busy && this.sk.keepsPick(tp.pickY > 1.5)) { const p = take(this.picks); if (p) { p.kind = tp.pick; p.s = tp.pickS; p.x = tp.pickX; p.y = tp.pickY; this.give(p); } }
    if (slot.feature) this.addMark(slot.feature, shrineAt(g) ? slot.s + 12 : slot.s, shrineAt(g) ? 6.1 : 0, bossGateAt(g));
  }
  addOb(kind, lane, s, side = false, tier = 0, by = '') { if (s > this.zoneA && s < this.zoneB || tier && this.overSky(s, tier === 3 ? ROOF : TIER_Y[tier])) return null; // where he is set down, and what stood on a roof that is gone
    if (by && KINDS[kind].move && !this.canSend(s)) return null; // nobody there in time to bring it: then it does not come at all
    if (kind === 'leaf_heap' && this.age >= AGE.old) kind = 'snow_slump'; const o = take(this.obs); if (!o) { this.short = (this.short || 0) + 1; return null; } o.kind = kind; o.type = KINDS[kind].type; o.lane = lane; o.tier = tier; o.y = tier === 3 ? ROOF : TIER_Y[tier]; o.x = side ? TIER_X[tier] : KINDS[kind].wide ? 0 : lane * LANE; o.wide = !!KINDS[kind].wide; o.by = null; o.s = s; o.side = side; if (by) this.send(o); o.old = this.age >= AGE.old; o.hit = o.passed = o.going = o.seen = false; o.veil = 0; o.fade = 1; o.clr = 9; this.give(o); return o; }
  addPlat(q) { if (this.inSky(q)) return; const p = take(this.plats), k = PLATS[q.kind]; if (!p) { this.short = (this.short || 0) + 1; return; } p.kind = q.kind; p.s = q.s; p.len = q.len; p.x = q.x; p.x1 = q.x1; p.y = q.y; p.y1 = q.y1; p.tier = q.tier; p.seed = q.seed; p.t = -1; p.gone = false; p.dip = p.fall = 0; p.bounce = !!k.bounce; p.ride = !!k.ride; p.ds = q.s; p.up = 0; p.hard = q.hard; p.ha = q.ha; p.hb = q.hb; p.back = q.back; p.shut = q.shut; p.hw = q.hw; p.flat = q.flat; p.plate = p.ride ? p.back ? 4 : p.len / 4 : 0; this.give(p); }
  // Whoever sends it is only set up if there is time to see them do it; otherwise the thing simply lies there.
  canSend(s) { return this.actors.free.length > 0 && (s - this.s) / Math.max(this.speed, 8) >= SEND.wind; }
  send(o) {
    if (!this.canSend(o.s)) return; const a = take(this.actors); const k = KINDS[o.kind]; a.who = SENDERS[o.kind]; a.kind = o.kind; a.act = k.own ? 'self' : 'send'; a.o = o; a.phase = 0; a.t = 0; a.tta = 99; a.seed = this.plan.r.a >>> 8; a.side = o.side ? o.kind === 'boar_dash' ? 1 : -1 : o.lane < 0 ? -1 : o.lane > 0 ? 1 : a.seed & 1 ? 1 : -1; a.dodged = false; a.at = o.s; a.ox = o.x; a.oy = o.y; a.s = k.move ? o.s : this.standAt(o); a.x = a.side * (o.side ? 6.2 : o.kind === 'splat_cucumber' ? CHANNEL : STAND); a.y = 0; if (o.kind.startsWith('cane')) a.s = o.s + 0.9; else if (o.kind === 'splat_cucumber') { a.s = o.s + 3; a.y = -0.3; } o.by = a; this.show(a); this.give(a); }
  // Along a corridor tile the lanterns (3, 9, 15, 21 m) and gate posts (6, 18 m) hide most of the verge, the same on both sides. 2 and 14 m, close to the path, are open; behind a boss gate 2 m is not.
  // Seen from the side only the decks can be in front of them: the spot with the least deck before it.
  standAt(o) { if (o.side) { const S = this.plan.st; let best = o.s, low = 1e9; for (let k = 0; k < 7; k++) { const at = o.s + (k & 1 ? -1 : 1) * Math.ceil(k / 2) * 2; let n = k * 0.2; for (let j = 0; j < S.np; j++) { const p = S.plat[j]; if (p.y > 1) n += Math.max(0, Math.min(at + 1, p.s + p.len) - Math.max(at - 6, p.s)); } if (n < low) { low = n; best = at; } } return best; } const base = Math.floor(o.s / TILE) * TILE; let best = o.s, far = 99; for (const q of [2, 14, 26, -10]) { if (q === 2 && bossGateAt(this.prog(base / TILE)) >= 0 || q === 26 && bossGateAt(this.prog(base / TILE + 1)) >= 0) continue; const d = Math.abs(base + q - o.s); if (d < far) { far = d; best = base + q; } } return best; }
  // Where the character is. Those who come along the path themselves are exactly on their planned spot when he gets there.
  show(a) {
    const t = Math.min(a.tta, 9); let x = a.x, y = 0, s = a.at;
    switch (a.kind) {
      case 'crow_swoop': { const side = a.o ? a.o.side : a.oy > 0; x = a.ox + a.side * Math.max(0, t) * 1.2; if (!side) x = clamp(x, -3.6, 3.6); y = a.oy + 0.95 + Math.min(t > 0 ? 2.4 : 6, t * t * (t > 0 ? 1.1 : 3)); s += t * (side ? 1.5 : 5); break; } // on the path it comes in under the gates' beams and between their posts, or they hide it
      case 'monkey_swing': { const k = clamp((SEND.air - t) / 1.4, 0, 1); x = clamp(a.ox + a.side * 3.4 * (1 - k), -4.6, 4.6); y = a.oy + 1.15 + 1.5 * (1 - k); break; }
      case 'ladder_high': case 'ladder_low': x = a.side * CARRY * clamp(t / SEND.air, -1, 1); break; // waits just outside the lanes, inside the gate posts, or they hide him
      case 'boar_dash': { const r = clamp(t, 0, SEND.air), k = Math.min(1, r / 1.1); x = t > 0 ? a.ox + (a.side * 5.5 - a.ox) * k * k * (3 - 2 * k) : clamp(a.ox + a.side * t * 4.2, -7, 7); s += r * 4; break; } // waits on the verge a little further on, runs down it and cuts across
      case 'umbrella_roll': x = clamp(a.ox + a.side * t * 2.6, -4.4, 4.4); s += t * 1.5; break;
      case 'koi_leap': { const c = a.side * CHANNEL, k = t / 0.645; if (t > 0.645) { x = c; y = a.phase ? -0.2 - 0.75 * (1 - clamp((SEND.seen - t) / 0.8, 0, 1)) + 0.06 * Math.sin(a.t * 5) : -1.5; } else { x = t > 0 ? a.ox + (c - a.ox) * k : a.ox + (c + a.ox) * k; y = a.oy + 1.3 - 3.6 * t * t; } break; } // nose out of the water beside the stones, then over the lane and back into the water on the other side
      default: s = a.s; y = a.y; // stands still where send() put them
    } a.x = x; a.y = y; a.s = s;
  }
  addPick(kind, s, x, y) { const p = take(this.picks); if (!p) return null; p.kind = kind; p.s = s; p.x = x; p.y = y; this.give(p); return p; }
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
    if (what === 'left' || what === 'right') { if (this.laneLocked) return; const d = what === 'left' ? -1 : 1; const was = b.lane; if (b.move(d)) { this.moveS = this.s; this.moveL = was; this.landing = false; this.dir = d; this.on('lane', d); } }
    else if (what === 'jump') { b.jump(); if (b.jumped) this.took(); }
    else if (what === 'slide') { const was = b.air; b.slide(); if (b.slid) this.slidNow(); else if (was && b.fast) this.on('fall'); }
    else if (what === 'event') this.callEvent();
  }
  took() { this.tookS = this.s; this.recover = 0; this.tookY = this.b.y; this.b.jumped = false; if (Math.abs(this.b.y - this.twin.y) < TWIN.near) this.twinHop(MOVE.height, MOVE.air); this.aim(); this.clip = this.pickClip(); this.clipT = 0; this.on('jump'); this.on('clip', this.clip); }
  slidNow() { this.slidS = this.s; this.b.slid = false; this.clip = 'slide'; this.clipT = 0; this.on('slide'); }
  // What passes under him during the 0.7 s in the air, for the picture only: chef.js brings the hand down onto it.
  underJump() {
    let a = null; for (const o of this.obs.live) if ((o.lane === this.b.lane || o.wide) && Math.abs(o.y - this.b.y) < 0.4 && o.type === LOW && !o.going && !o.hit && o.s + KINDS[o.kind].hd > this.s && o.s - KINDS[o.kind].hd < this.s + this.speed * MOVE.air && (!a || o.s < a.s)) a = o;
    if (!a) { this.vault = null; return null; }
    const v = this.vaultAt, t = TOPS[a.kind]; v.s = a.s; v.top = t.top; v.depth = t.depth; v.kind = a.kind; v.old = a.old; v.safe = t.hand === 2 || t.hand === 1 && !a.old; this.vault = v; return v;
  }
  roomFrom(s) { let d = 1e9; for (const o of this.obs.live) if ((o.lane === this.b.lane || o.wide) && o.tier === (this.goal ? this.goal.tier : 0) && !o.going && o.s + KINDS[o.kind].hd > s) d = Math.min(d, o.s - KINDS[o.kind].hd - s); return Math.max(0, d); }
  // Which move the picture shows. Hands only go down on something that is really there, under the hand, and safe to touch.
  // The flip lands on his hands and rolls out, so it needs clear ground for the landing and the roll.
  pickClip() {
    const v = this.speed, o = this.underJump(), down = this.s + v * MOVE.air; this.jumps++;
    if (o && o.safe) {
      const under = (o.s - this.s) / v, lead = under - KINDS[o.kind].hd / v, slack = 0.08 + o.depth * 0.5 / v;
      if (Math.abs(under - 0.33) <= slack) { const room = this.roomFrom(Math.max(down, o.s + o.depth)) / v, hi = KINDS[o.kind].hi; return lead < 0.17 ? 'vault' : hi >= 0.98 && room > 0.75 ? 'jumpOver' : hi >= 0.9 && room > 0.35 ? 'jumpOver1' : 'vault'; }
    }
    return !this.goal && !this.b.on && this.jumps % 2 === 0 && this.roomFrom(down - v * 0.12) >= v * (0.12 + ROLL) ? 'flip' : 'jump';
  }
  get eventReady() { if (!(this.meter >= 1 && this.mode === 'run' && this.route === 'corridor' && this.inG < 0 && !this.ev.on && !this.shrine.open && !this.b.leap && !this.laneLocked)) return false; const t = Math.floor(this.s / TILE), e = this.dropTile; for (let i = t; i < e; i++) if (this.sideOf(i) >= 0 || gauntletAt(this.prog(i)) >= 0) return false; const k = highStep(this.prog(e)); if (k <= 0 || this.s < (e - k) * TILE - 8) return true; const P = this.plats.live; for (let i = 0; i < P.length; i++) if (P[i].back) return false; return true; } // what starts exactly at the drop simply waits until after the ravine
  // ---- the smaller breaks: a cedar in the side view, a water wheel anywhere else. So a press is answered within 6 s, wherever he is ----
  get breakFree() { return this.meter >= 1 && this.breakRoom; }
  get breakRoom() { return this.mode === 'run' && !this.shrine.open && !this.b.leap && !this.part && !this.waiting && (this.turn === 0 || this.turn === 1); }
  get cedarSpot() { // where the trunk's foot lands, or -1: never before it is down, and with room for the walk on top. Decks that reach past it are cut short there
    if (!this.side || this.route !== 'corridor') return -1; const a = this.sideOf(Math.floor(this.s / TILE)); if (a < 0 || a === this.cedarA) return -1;
    const at = this.s + 2.7 * Math.max(this.speed, 8); return sideOut(a, this.sideLen(a)) - at < 12 + 8 + PLATS.plat_ramp.len + 0.6 * worstSpeed(at) ? -1 : at;
  }
  get canBreak() { return this.eventReady || this.boss.canBlow || this.breakFree && (this.side || this.route === 'ravine'); } // the bell is free to go off at once
  startPart(id, s, hit, free) { if (!free) { this.asked = false; this.meter = 0; } this.part = { id, s, t: 0, hit }; this.on('partStart', { id, at: s }); return true; }
  selfBreak(pays) { const B = this.brk; if (!this.breakRoom || this.ev.on || this.dragon.on || this.inG >= 0) return false; this.brkOn = false; this.brkS = B.s; this.coinsGot += pays; return this.smallBreak(true); } // the Master's Trial is won: it goes by itself and leaves the bell alone
  smallBreak(free = false) {
    if (!(free ? this.breakRoom : this.breakFree)) return false; const at = this.cedarSpot;
    if (at >= 0) {
      this.cedarA = this.sideOf(Math.floor(this.s / TILE)); this.plan.cedarAt = at; this.wipe(this.s + 5, 1e9); this.actorsFrom(this.s + 5);
      this.dropFrom(this.coins, at); this.dropFrom(this.picks, at); this.dropFrom(this.marks, at); this.dropFrom(this.plats, at); for (let i = this.plats.live.length - 1; i >= 0; i--) { const p = this.plats.live[i], L = PLATS[p.kind].len; if (p.s + p.len <= at || p === this.b.on) continue; const n = p.ride ? 0 : Math.floor((at - p.s) / L + 1e-6); if (n) p.len = n * L; else { this.back(p); drop(this.plats, i); } } this.plan.lastS = at; this.plan.safe = 0; this.plan.lastAct = 0; this.nextTile = Math.min(this.nextTile, Math.floor(at / TILE)); while (this.nextTile <= this.tile + AHEAD) this.lay(this.nextTile++);
      if (this.bets) this.stakes.relaid(at); return this.startPart('cedar', at, 2.2, free);
    }
    this.wipe(this.s + 3, this.s + 10 + 4.4 * Math.max(this.speed, 9)); return this.startPart('wheel', this.s + 8, 0.9, free);
  }
  partStep(dt) {
    const p = this.part; if (p) { const was = p.t; p.t += dt; if (was < p.hit && p.t >= p.hit) this.on('partHit', { id: p.id }); if (p.t > 5.2) this.part = null; }
    if (!this.asked) { this.askT = 0; return; } this.askT += dt; if (this.meter >= 1 && this.mode === 'run' && this.boss.blow()) { this.asked = false; this.meter = 0; } else if (this.eventReady) this.callEvent(); else if (this.side || this.route === 'ravine' || this.askT > 2.2) this.smallBreak(); // in the open he waits a moment, in case the tower's turn comes
  }
  get dropTile() { return Math.ceil((this.s + Math.max(38, this.speed * 3.9)) / TILE); }
  callEvent() {
    if (!this.eventReady) { if (this.meter >= 1 && (!this.ev.on || this.route === 'ravine') && !this.asked) { this.asked = true; this.on('eventWait'); } return false; } // full, but not just now: it falls as soon as it can
    this.asked = false;
    const i = this.dropTile; this.meter = 0; this.from = i; this.to = i + RAVINE.tiles;
    this.ev.on = true; this.ev.s = i * TILE; this.ev.t = 0; this.ev.leapt = false; this.wipe(this.s + 5, 1e9);
    { const k = highStep(this.prog(i)); if (k > 0) { this.plan.cut = this.prog(i) - k; const roof = p => { for (let n = p.live.length - 1; n >= 0; n--) if (p.live[n].back || p.live[n].y > 4) { this.back(p.live[n]); drop(p, n); } }; roof(this.plats); roof(this.coins); roof(this.picks); } } // the drop swallows a high road he has not come to yet
    this.ravSide = i + WINDOW; const h = this.hole, p = this.prog(i); h.skip0 = h.from < 1e9 && i >= h.to + 2 ? h.skip1 : h.skip0; h.from = i; h.to = this.to; h.skip1 = this.to + 2 - p; // what was due at the drop comes after the climb
    this.plan.clearA = this.to; this.plan.clearB = this.to + 1;
    // everything from the drop onwards is laid again, as ravine
    this.dropFrom(this.coins, this.ev.s); this.dropFrom(this.picks, this.ev.s); this.dropFrom(this.marks, this.ev.s); this.dropFrom(this.plats, this.ev.s); this.actorsFrom(this.s + 5); this.plan.lastS = this.ev.s + 28; this.plan.safe = 0; this.plan.lastAct = 0; this.nextTile = Math.min(this.nextTile, i); while (this.nextTile <= this.tile + AHEAD) this.lay(this.nextTile++);
    if (this.bets) this.stakes.relaid(this.ev.s - 12); this.on('event', this.ev.s); return true;
  }
  dropFrom(p, s) { for (let i = p.live.length - 1; i >= 0; i--) if (p.live[i].s >= s && p.live[i] !== this.gate) { this.back(p.live[i]); drop(p, i); } }
  actorsFrom(s) { for (let i = this.actors.live.length - 1; i >= 0; i--) { const a = this.actors.live[i]; if (a.at >= s) { if (a.o) a.o.by = null; this.back(a); drop(this.actors, i); } } }
  wipe(a, b) { for (const o of this.obs.live) if (o.s >= a && o.s <= b) o.going = true; }

  // ---- shrine: the chef slows to a walk while you choose ----
  openShrine() { // the plate is cooked first, then two skills are offered
    const h = this.shrine, c = this.cook, k = this.sk; h.open = true; h.sel = 0; h.note = h.dish = ''; for (let i = 0; i < 3; i++) h.from[i] = c.plate[i];
    if (c.full) { h.dish = c.cook(); this.on('dishCooked', { dish: h.dish }); if (h.dish === 'heart') { this.coinsGot += NUM.pay; this.cx = this.b.x; this.cy = this.b.y + 1; this.on('coin', NUM.pay); } /* the first hit is on the house */ } if (this.mend) { this.mend = false; this.power('shield'); } h.t = h.full = h.dish ? 6.5 : 5;
    k.offer(); this.deal(); if (k.gift()) this.power('cat'); this.on('shrine', { dish: h.dish, strong: h.strong });
  }
  get xpCost() { return xpCost(this.xpPaid); }
  get xpReady() { return this.xp >= this.xpCost; }
  deal() { // what the two cards say
    const h = this.shrine, k = this.sk; h.n = 0; h.strong = false;
    for (let i = 0; i < 2; i++) { const id = h.offers[i] = k.offers[i], have = id ? k.lv[id] : 0; h.levels[i] = id ? Math.min(TOP, have + (this.xpReady ? 2 : 1)) : 0; if (h.levels[i] > have + 1) h.strong = true; h.replaces[i] = id && !have ? this.weakest(SKILLS[id].style) : ''; if (id) h.n++; }
  }
  weakest(style) { // the skill that makes room: the lowest level, one of another style if there is one
    const k = this.sk; let best = '', low = 99; for (let i = 0; i < SLOTS; i++) { const id = k.slots[i]; if (!id) return ''; const v = k.lv[id] + (SKILLS[id].style === style ? 10 : 0); if (v < low) { low = v; best = id; } } return best;
  }
  shrineKey(w) {
    const h = this.shrine;
    if (w === 'left' || w === 'right') { const to = w === 'right' && h.n > 1 ? 1 : 0; if (to !== h.sel) { h.sel = to; this.on('shrineChange', {}); } }
    else if (w === 'jump') { if (this.sk.again()) { this.deal(); h.sel = 0; h.t = h.full = 5; this.on('shrineChange', {}); } }
    else if (w === 'slide') this.closeShrine(); else if (w === 'confirm' || w === 'event') this.shrinePick(h.sel);
  }
  shrinePick(i) {
    const h = this.shrine, k = this.sk, id = i >= 0 ? h.offers[i] : ''; if (!h.open) return ''; if (!id) { this.closeShrine(); return ''; }
    const out = h.replaces[i], move = k.special, strong = h.levels[i] > k.lv[id] + 1; k.take(id, out ? k.slots.indexOf(out) : -1); if (strong) { this.xp -= this.xpCost; this.xpPaid++; k.lv[id] = h.levels[i]; } const now = k.ready(id);
    if (out) this.on('skillLost', { id: out }); this.on('skillGained', { id, style: SKILLS[id].style, level: k.lv[id], strong }); if (k.special && k.special !== move) this.on('specialReady', { style: k.special }); if (now === 'food') this.eat('food_' + this.cook.any()); else if (now === 'shield') this.power(now); else if (now) this.on('skillUsed', { id }); this.closeShrine(id); return id;
  }
  closeShrine(id = '') { if (!this.shrine.open) return; this.shrine.open = false; this.on('shrineClose', { id }); }

  // ---- ageing ----
  checkStage() { const w = stageOf(this.age); if (w === this.want || w === 'young' || this.want === 'old') return; /* a year or two back never undoes a stage */ this.want = w; if (this.gate) return; const i = Math.ceil((this.s + Math.max(14, this.speed * 1.3)) / TILE); let at = i; while (this.sideOf(at) >= 0 || bossGateAt(this.prog(at)) >= 0 || highAt(this.prog(at)) >= 0) at++; this.gate = this.addMark('torii_gate_age', at * TILE, 0, 0); if (!this.gate) { this.stage = w; this.on('stage', w); } }
  strike(o) {
    if (this.mode !== 'run' || this.inv > 0 || this.has('dash') || this.b.leap || this.shrine.open) return 'ignored';
    const { cook, sk, b } = this, bets = this.bets && this.stakes;
    if (sk.safe > 0) { if (bets) bets.knock(); return this.pass(o, 'cloud'); } if (sk.counter > 0) { this.score += CUT.counter * scoreMul(this.age); return this.smash(o, 'counter'); } if (sk.slam(b.fast || this.t - this.slamT < 0.25)) return this.smash(o, 'drop'); if (cook.slideSmash(b.sliding) || bets && bets.drop()) return this.smash(o, '');
    if (bets) bets.knock(); // from here on something else pays for him, or he does: no bet survives it
    if (this.has('shield')) { o.hit = true; this.streak = 0; this.end('shield'); this.inv = 0.6; o.going = true; this.on('shieldBreak'); return 'saved'; }
    if (this.pw.twinSaves()) { this.streak = 0; this.pass(o, ''); this.inv = 0.6; this.twinOff(); this.on('twinGone', { x: this.twin.x }); return 'saved'; }
    if (sk.lunch(cook.n)) { this.lose(); return this.pass(o, 'lunch'); }
    const n = cook.payHit(this.coinsGot); if (n > 0) { this.coinsGot -= n; this.on('coinPay', { n }); if (bets) { if (bets.is('blind')) this.coinsGot -= Math.min(n, this.coinsGot); bets.boilHit(); } return this.pass(o, ''); }
    const cost = (nextCost(this.deaths) + sk.extraYears) * (bets && bets.is('blind') ? 2 : 1), last = wouldEnd(this.age, cost);
    if (last && sk.lastHelping()) { this.younger(5); this.ahead(); this.on('special', { style: 'broth' }); this.pass(o, ''); this.inv = 2; return 'saved'; }
    this.streak = 0; o.hit = o.going = true; o.fade = 0.8; // what he ran into gives way, so he is never lost inside it
    this.hitKind = o.kind; this.hits++; this.hitT = 0.5; this.clip = 'hit'; this.clipT = 0; this.recover = 0.5;
    if (bets) bets.boilHit(); if (last) { this.on('hit', 0); this.beginGrace(); return 'ended'; }
    this.age += cost; this.deaths++; this.inv = AGE.safe; if (this.inG >= 0) this.clean = false;
    if (this.b.on || this.b.y > 0.1) this.b.sliding = false; else { this.b.centre(); this.px = this.b.x; } this.on('hit', cost); this.on('age', cost); this.checkStage(); if (this.hits > 1) this.lose(); /* the first hit of a run never costs food (the owner) */ if (sk.hit()) { this.ahead(); this.on('skillUsed', { id: 'counter' }); } return 'aged';
  }
  pass(o, id) { o.hit = o.going = true; this.inv = Math.max(this.inv, 1); if (id) this.on('skillUsed', { id }); return 'saved'; } // it gives way and costs nothing
  smash(o, id) { o.hit = o.going = true; this.on('smash', o); if (id) this.on('skillUsed', { id }); if (this.sk.cuts) { this.score += CUT.score * scoreMul(this.age); this.fill(CUT.bell); } if (this.sk.smash()) { this.ahead(); this.on('special', { style: 'blade' }); } return 'saved'; }
  ahead() { const from = this.s, to = this.s + Math.max(20, this.speed * 1.6); this.wipe(from, to); this.on('inkSweep', { from, to }); }
  lose() { const c = this.cook, kind = c.hit(); if (kind) this.on('ingredientLost', { kind, n: c.n, x: this.b.x }); }
  younger(years) { const was = this.age; this.age = Math.max(AGE.start, this.age - years); if (this.age < was) this.on('younger', { years: was - this.age }); }
  beginGrace() { this.stakes.stop(); this.mode = 'grace'; this.graceT = 0; this.left = AGE.grace; this.entry = this.speed; this.inv = 0; for (const o of this.obs.live) o.going = true; this.on('grace'); }
  loseCount(n) { this.deaths = Math.max(0, this.deaths - n); }
  fill(k) { if (this.bets && this.stakes.noFill) return; const was = this.meter; this.meter = Math.min(1, was + k); if (was < 1 && this.meter >= 1) this.on('meterFull'); }
  gauntlet(i) {
    const g = gauntletAt(this.prog(i)); if (g === this.inG) return;
    if (this.inG >= 0) { this.boss.end(this.clean); if (this.bets) this.stakes.bossEnd(this.clean); this.journey.beaten[this.inG] = true; if (this.up.apron > 2 || this.inG < this.up.apron && !this.loop) this.power('shield'); const d = GAUNTLETS[this.inG]; if (this.clean) { const n = gauntletReward(this.age, d); this.loseCount(n); this.fill(NEAR.clean); this.on('gauntletClear', n); if (!this.ev.on && !this.dragon.on && this.pw.dragonHere('boss')) this.layDragon(26); } else this.on('gauntletFail'); }
    this.inG = g; this.clean = g >= 0; if (g >= 0) this.on('gauntletStart', g); if (g >= 0 && BOSS_ON[g]) this.boss.start(g, this.seed, i * TILE, loopAt(this.prog(i)));
  }

  // ---- powers ----
  eat(kind) { // five foods go on the plate; the sake cup calms the next hit, blossom fills the bell
    const k = kind.slice(5), c = this.cook; if (this.bets) this.stakes.ate(kind); if (c.add(k)) { this.on('plate', { kind: k, n: c.n }); return; }
    if (kind === 'token_sake') this.loseCount(1); else if (kind === 'food_blossom') this.fill(0.2); this.on('food', { kind, n: 0 });
  }
  power(k) {
    if (this.bets && this.stakes.is('trial') && k !== 'cat') return; // no powers during the Master's Trial
    if (k === 'cat') { this.deaths = 0; this.on('power', 'cat'); return; }
    if (k === 'dragon' && (this.ev.on || this.b.leap || this.dragon.on)) k = 'twin'; // no room in the sky just now
    const p = this.powers[k], d = POWER[k]; if (!d) return; p.n = p.on ? Math.min(p.n + 1, d.max) : 1; p.on = true; p.full = d.t + (k === 'magnet' && this.up.magnet || 0) || 1; p.t = d.t ? Math.max(p.t, p.full) : 0;
    if (k === 'purge') { const from = this.s, to = this.s + Math.max(40, this.speed * 2 + 8); this.wipe(from, to); this.quiet = 2; if (this.inG >= 0) this.clean = false; this.on('inkSweep', { from, to }); } // saves your life, not your reward
    else if (k === 'twin') { this.pw.twinOn(this.b.lane); if (!this.twin.on) this.twinStart(); this.twin.on = true; } else if (k === 'dragon') this.ride(); else if (k === 'spring') this.hop();
    this.on('power', k);
  }
  twinOff() { const p = this.powers.twin; if (p.on) { p.on = false; p.t = p.n = 0; this.twin.on = false; this.on('powerEnd', 'twin'); } }
  // ---- the twin keeps to his OWN path: the floor under his own lane, never the chef's height (the owner, 30 Dec) ----
  // The highest floor under x that is not above `most`; `own` = the deck he is on already, the only one that may carry him up. Lifts, springs and shut ramps are the chef's, not his. null = the ground
  twinFloor(x, most, own) { const L = this.plats.live, s = this.s; let best = null, y = 0.05; for (let i = 0; i < L.length; i++) { const p = L[i]; if (s < p.s || s > p.s + p.len || p.gone || p.shut || p.bounce || p.ride || !p.tier || Math.abs(x - depthAt(p, s)) > (p.back ? p.hw : TWIN.half)) continue; const h = topAt(p, s) - p.dip; if ((h >= y || p === own && !best) && (h <= most || p === own)) { y = h; best = p; } } return best; }
  twinTop(p) { return p ? topAt(p, this.s) - p.dip : 0; }
  twinStart() { // beside the chef if there is floor there at the chef's own level, else on the ground
    const w = this.twin, b = this.b, lane = this.pw.twinLane, own = b.ride ? 0 : b.air ? this.stoodY : b.y, p = own > 0.3 ? this.twinFloor(lane * LANE, own + TWIN.near, null) : null, h = this.twinTop(p);
    w.x = b.x; w.lane = lane; w.air = w.hop = false; w.vy = 0; w.deck = p && h > own - TWIN.near ? p : null; w.y = w.cap = w.deck ? h : 0;
  }
  twinHop(height, air) { const w = this.twin; if (!w.on || w.air) return; w.air = w.hop = true; w.vy = 4 * height / air; w.g = 8 * height / (air * air); w.cap = w.y; w.last = w.deck; w.deck = null; }
  twinStep(dt) {
    const w = this.twin, x = w.x; if (!w.air) {
      const p = this.twinFloor(x, w.y + 0.06, w.deck), h = this.twinTop(p); if (h >= w.y - 0.3) { w.deck = p; w.y = h; return; }
      w.air = true; w.hop = false; w.vy = 0; w.g = G; w.cap = w.y; w.last = null; w.deck = null; // his floor ended: down to the next one below, starting gently, as the chef steps off a ledge
    }
    if (w.hop && this.b.fast && w.vy > -MOVE.fall) w.vy = -MOVE.fall; // he comes down with the chef
    w.y += w.vy * dt - 0.5 * w.g * dt * dt; w.vy -= w.g * dt; if (w.vy >= 0) return;
    const p = this.twinFloor(x, w.cap + 0.06, w.last), h = this.twinTop(p); if (w.y <= h) { w.y = h; w.vy = 0; w.air = w.hop = false; w.deck = p; w.last = null; }
  }
  // Spring: onto the highest deck he can come down on within a second or two, or a plain high hop. The spot is empty when he lands.
  hop() {
    const b = this.b, L = this.plats.live, v = Math.max(this.speed, 6), p = this.powers.spring; if (b.leap) { p.on = false; return; } let y = 0, far = 0;
    for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.ride || q.bounce || q.hard || q.gone || q.y < 1.7 || q.y1 !== q.y || q.y <= b.y + 1 || q.y <= y) continue; const f = Math.max(q.s + 1.5 - this.s, 0.95 * v); if (f > 1.65 * v || this.s + f > q.s + q.len - 0.3) continue; const on = this.s + f + 0.9 * v; let more = false; for (let j = 0; j < L.length; j++) { const z = L[j]; if (Math.abs(z.y - q.y) < 0.01 && !z.ride && !z.gone && z.s <= on && z.s + z.len >= on) more = true; } if (more) { y = q.y; far = f; } }
    const j = springJump(b.y, y, far, v), land = this.s + (y ? far : j.air * v); if (!y && b.y > 1) j.air = 1.1;
    b.spring(j.height, j.air, true); p.on = true; p.n = 1; p.t = p.full = j.air; b.key = true; const a = land - 7, z = land + (this.swings(land + 0.6 * v) ? 2.3 * v : 7); this.wipe(a, z); if (this.zoneB < this.s) this.zoneA = a; else this.zoneA = Math.min(this.zoneA, a); this.zoneB = Math.max(this.zoneB, z); this.vault = null; this.landing = false; this.aim(); this.clip = 'spring'; this.clipT = 0; this.on('clip', this.clip);
  }
  swings(s) { const a = this.sideOf(Math.floor(s / TILE)); return (a >= 0 && s < sideOut(a, this.sideLen(a))) !== this.side; } // the camera has to turn once he is down: more empty path
  // Dragon: his path is laid at once (ride.js), roofs in the way of it go, and the ground is empty from just before he lands until two seconds after
  layDragon(far) { const p = take(this.picks), b = this.b; if (!p) return; const s = this.s + far; let x = b.lane * LANE; if (this.side) x = 0; else for (let l = -1; l < 2; l++) { const at = (l + 1 + b.lane + 1) % 3 - 1; let ok = true; for (const o of this.obs.live) if (Math.abs(o.s - s) < 4 && (o.wide || o.lane === at) && o.y > b.y - 1) ok = false; if (ok) { x = at * LANE; break; } } p.kind = 'pick_dragon'; p.s = s; p.x = x; p.y = b.y + 0.55; this.give(p); }
  ride() {
    const b = this.b, h = this.high, R = this.dragon, v = Math.max(9, runSpeed(this.s, this.age)); if (this.has('dash')) this.end('dash'); this.pw.ride(); const secs = this.pw.dragon;
    R.start(this.s, b.y, b.x, v, secs, h.on ? h.b - TILE : this.s); b.ride = b.air = b.leap = true; b.sliding = b.fast = b.aimed = false; b.on = b.skip = null; b.buf = 0; b.vy = 0; this.goal = this.vault = null; this.landing = false; this.clip = 'ride'; this.clipT = 0;
    this.zoneA = R.s1 - 4; this.zoneB = R.s1 + 1 + (RIDE.clear + (this.swings(R.s1 + 8) ? 1 : 0)) * worstSpeed(R.s1); this.wipe(this.zoneA, this.zoneB); for (const o of this.obs.live) if (o.tier && this.overSky(o.s, o.y)) o.going = true; for (let i = this.plats.live.length - 1; i >= 0; i--) if (this.inSky(this.plats.live[i])) { this.back(this.plats.live[i]); drop(this.plats, i); }
    const p = this.powers.dragon; p.full = p.t = secs; this.on('clip', this.clip);
  }
  overSky(s, y) { const R = this.dragon; return R.on && s > this.s + 2 && s < R.s1 + 1 && y > R.heightAt(s) + 0.1; }
  inSky(p) { if (!this.dragon.on) return false; for (let i = 0; i <= 4; i++) { const u = i / 4; if (this.overSky(p.s + p.len * u, p.ride ? Math.max(p.y, p.y1) : p.y + (p.y1 - p.y) * u)) return true; } return false; }
  dragonAt(s, out) { out.x = this.dragon.xAt(s); out.y = this.dragon.heightAt(s); return out; }
  rideStep() {
    const R = this.dragon, b = this.b; if (!R.on) return; const p = this.powers.dragon; R.move(this.s, b.x, this.speed); p.t = this.pw.dragon = R.t; b.y = R.y;
    if (this.s < R.s1) return; R.on = false; R.t = 0; b.y = 0; b.ride = b.air = b.leap = false; b.landed = true; this.pw.dragon = 0; this.end('dragon'); this.inv = Math.max(this.inv, 0.6); this.on('dragonLand', { s: this.s });
  }
  // cooking, skills, twin and ride, every step
  extras(dt) {
    const c = this.cook, k = this.sk, b = this.b, w = this.twin, was = c.dish; c.step(dt); if (was && !c.dish) this.on('dishEnd', { dish: was }); const safe = k.safe; if (k.step(dt)) { this.younger(WARM); this.on('skillUsed', { id: 'bowl' }); }
    this.pw.step(dt, b.lane); if (w.on) { w.t = this.powers.twin.t = this.pw.twin; w.lane = this.pw.twinLane; w.x += (w.lane * LANE - w.x) * (1 - Math.exp(-9 * dt)); this.twinStep(dt); if (!(this.pw.twin > 0)) this.twinOff(); }
    if (!this.wasUp && b.on && b.y > 1.2) { this.wasUp = true; k.climb(); if (k.safe > safe && k.safe > 0) this.on('skillUsed', { id: 'cloud' }); }
    else if (this.wasUp && !b.on && !b.air) { this.wasUp = false; if (k.landed()) { this.ahead(); this.on('special', { style: 'wind' }); } }
  }
  end(k) { const p = this.powers[k]; p.on = false; p.n = 0; p.t = 0; if (k === 'dash') this.inv = Math.max(this.inv, 0.6); this.on('powerEnd', k); }

  // ---- one tick ----
  step(real) {
    const b = this.b; this.pt = this.t; this.ps = this.s; this.px = b.x; this.py = b.y; this.px2 = this.dx;
    if (this.mode === 'pause') return;
    const dt = real * (this.hitT > 0.3 ? 0.45 : 1); this.dt = dt; if (this.hitT > 0) this.hitT -= real;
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
    this.s += this.speed * dt; b.key = this.has('dash') || this.has('spring') || this.t < this.keyT;
    const slam = b.fast; b.step(dt, this.s, this.plats.live); if (slam && b.landed) this.slamT = this.t; this.rideStep(); this.clipT += dt; this.decks(dt); if (b.bounced) { this.keyT = this.t + KEY.bounce; this.aim(); this.clip = 'bounce'; this.clipT = 0; this.vault = null; this.landing = false; this.hopKind = b.hop.kind; b.hop.t = 0; this.on('bounce', b.hop); this.on('clip', this.clip); } if (b.off && !b.landed) { this.aim(); this.vault = null; this.landing = false; this.clip = b.skip ? 'drop' : 'ledge'; this.clipT = 0; this.on(b.skip ? 'dropThrough' : 'ledgeOff'); this.on('clip', this.clip); } this.landT += dt; if (b.landed) this.land(); if (b.jumped) this.took(); if (b.slid) this.slidNow();
    if (this.recover > 0) this.recover -= dt; if (this.stumble > 0) this.stumble -= dt;
    if (!b.air) this.stoodY = b.y; this.viewStep(dt); this.choose();
    if (this.mode === 'run') { const m = scoreMul(this.age) * (this.route === 'ravine' ? RAVINE.score : 1); this.score += (this.s - this.ps) * m; for (let i = 0; i < P.length; i++) { const k = P[i], p = this.powers[k]; if (p.on && k !== 'twin' && k !== 'dragon' && p.t > 0 && (p.t -= real) <= 0) this.end(k); } this.extras(dt); }
    this.refresh(); if (this.mode !== 'run') this.boss.stop(); else this.boss.step(dt, this.s, this.speed); this.sends(dt); this.obstacles(dt); this.collect(dt); this.landmarks(dt); this.partStep(dt); if (this.ev.on) this.eventStep(dt); if (this.mode === 'run') { this.highRoad(); if (++this.lap % 4 === 0) this.progress(); if (this.bets) this.stakes.step(dt); }
  }
  // ---- high roads, the way to the next boss, things a PATHBREAKER could break ----
  highRoad() {
    const b = this.b, h = this.high, p = b.on;
    if (p && p.hb > 0) { h.a = p.ha; h.b = p.hb; if (!h.on && p.y1 >= p.y && !p.ride) { h.on = true; h.view = p.back ? 'behind' : 'side'; if (p.back) this.openRamp(); this.on('highStart', h); if (!this.ev.on && this.s + 26 < h.b && this.pw.dragonHere('road')) this.layDragon(20); } }
    else if (h.on && !b.air) { h.on = false; h.k = 0; this.on('highEnd', h); }
    if (h.on) h.k = clamp((this.s - h.a) / (h.b - h.a), 0, 1);
  }
  openRamp() { const P = this.plats.live; for (let i = 0; i < P.length; i++) { const p = P[i]; if (!p.shut) continue; p.shut = false; p.t = 0; this.wipe(p.s - 2, p.s + p.len + 1.1 * Math.max(this.speed, 10) + 4); } } // the ramp folds down only for somebody who is up there, and the path under it clears
  progress() {
    const J = this.journey, h = this.hole, i = Math.floor(this.s / TILE); let q = this.prog(i); q = q < 0 ? h.from - h.skip0 : q + this.s / TILE - i; const L = loopAt(q), u = q - L * LOOP; // during a detour the programme stands still
    if (L !== J.loop) { J.loop = L; for (let k = 0; k < 3; k++) J.beaten[k] = false; this.on('loop', L); }
    let n = 0; while (n < 2 && u >= GAUNTLETS[n].start + GAUNTLETS[n].len) n++; const a = n ? GAUNTLETS[n - 1].start + GAUNTLETS[n - 1].len : 0; J.next = n; J.k = clamp((u - a) / (GAUNTLETS[n].start - a), 0, 1);
    const l = Math.min(5, Math.floor(J.k * 6 + 0.05)); if (l !== J.lantern) { J.lantern = l; if (l) this.on('lantern', { n: l }); }
    if (!this.brkOn) return; const B = this.brk; B.ready = this.meter; B.near = clamp(1 - (B.s - this.s) / 60, 0, 1);
    if (this.s > B.s) { this.brkOn = false; this.brkS = B.s; if (this.meter < 1 && !this.part && !this.ev.on && !this.autoBreak) this.on('breakMiss', { pct: Math.round(this.meter * 100), kind: B.kind }); }
  }
  get breakable() { return this.brkOn ? this.brk : null; }
  get loop() { return this.journey.loop; }
  nextBreak(now) { if (this.brkOn && this.brk.s - this.s < 100) return; this.brkOn = false; for (let i = now; i <= now + 3; i++) { const s = i * TILE + 12, p = this.prog(i); if (p < 0 || s <= this.s || s <= this.brkS || !breakAt(p)) continue; const side = this.sideOf(i) >= 0; this.brk.kind = side ? 'cedar' : 'tower'; this.brk.s = s; this.brk.x = side ? -6.5 : 6.5; this.brkOn = true; return; } }
  // The move's landing and roll-out play on after touchdown (picture only). A jump, slide, lane change, hit or wobble ends it.
  land() { this.vault = null; this.goal = this.b.on; this.on('land'); if (this.b.on) { this.payStep(this.b.on); this.on('tierLand', this.b.on); } this.recover = 0; this.landT = 0; this.landing = this.mode === 'run'; }
  payStep() {}
  // Where will he come down? Tried on a copy, so the camera and his place across the path can start moving at once.
  aim() { const c = this.probe ||= new Body(), P = this.plats.live; this.goal = null; if ((!this.b.leap || this.b.aimed) && P.length) { c.copy(this.b); c.buf = 0; let s = this.s; for (let n = 0; n < 90 && c.air; n++) { s += this.speed / 60; c.step(1 / 60, s, P); if (c.bounced) { this.goal = c.hop; break; } } if (!this.goal && c.on) this.goal = c.on; } }
  // ds, up: how far along (a place on the track) and how high a ride's one deck has carried him
  decks(dt) {
    const b = this.b, P = this.plats.live; if (b.on && b.on.t < 0) { b.on.t = 0; if (PLATS[b.on.kind].drop) this.on('crumble', b.on.s); if (b.on.hard) this.on('liftHard', b.on); }
    for (let i = 0; i < P.length; i++) { const p = P[i], k = PLATS[p.kind]; if (p.t < 0) continue; const was = p.t; p.t += dt; if (p.ride) { p.ds = clamp(this.s - p.plate / 2, p.s, p.s + p.len - p.plate); p.up = topAt(p, this.s) - p.y; } if (k.drop && p.t > k.drop) { p.gone = true; p.fall = p.t - k.drop; if (b.on === p) { b.dropOff(false); } } if (k.sink && p.t > k.sink) { if (was <= k.sink) this.on('sink', p.s); p.dip = Math.min(0.35, (p.t - k.sink) * 0.7); } }
    const at = b.air ? this.goal : b.on; this.tx = at && !at.back ? depthAt(at, this.s) : 0; this.floor = this.dragon.on ? this.dragon.y : at ? topAt(at, Math.min(this.s, at.s + at.len)) : 0; if (!P.length && Math.abs(this.dx) < 0.001) this.dx = 0; else this.dx += (this.tx - this.dx) * (1 - Math.exp(-(b.air ? 9 : 16) * dt));
  }
  get edge() { const p = this.b.on; if (!p) return 99; const e = p.s + p.len; for (const q of this.plats.live) if (q !== p && q.s <= e + 0.3 && q.s + q.len > e + 0.5 && Math.abs(topAt(q, e) - this.b.y) < 0.35) return 99; return (e - this.s) / this.speed; }
  // The people and animals at the side: every phase is set by how many seconds away the thing is, so it is never late.
  // A dash can skip seconds: the phases still come one after another, one step each, so the wind-up is never left out.
  sends(dt) {
    const L = this.actors.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const a = L[i]; if (a.o && a.o.by !== a) a.o = null; const o = a.o; a.t += dt; const left = a.tta = (a.at - this.s) / Math.max(1, this.speed); let ph = left < -0.12 ? 5 : left <= SEND.down ? 4 : left <= SEND.air ? 3 : left <= SEND.wind ? 2 : left <= SEND.seen ? 1 : 0;
      if (ph > a.phase) { ph = ++a.phase; a.t = 0; if (ph === 5) { a.dodged = !!o && !o.hit; a.o = null; } this.on(['', 'actorSeen', 'actorWind', 'actorThrow', 'actorLand', 'actorClear'][ph], a); }
      if (o && o.going && !KINDS[a.kind].move) { o.by = null; a.o = null; } this.show(a);
      if (a.phase === 5 && (a.t > 1.6 || a.at < this.s - 14)) { this.back(a); drop(this.actors, i); }
    }
  }
  steal() { const n = Math.min(5, this.coinsGot); this.coinsGot -= n; this.stolen += n; this.on('coinSteal', n); }
  choose() { // the clip the chef should be playing
    if (this.landing && (this.b.air || this.b.sliding || this.hitT > 0 || this.stumble > 0 || this.landT > LANDING)) this.landing = false; if (this.landing) return;
    const b = this.b; if (this.hitT > 0 || b.air || this.recover > 0) return;
    const c = b.sliding ? 'slide' : this.stumble > 0 ? 'wobble' : this.speed < 3.2 ? 'walk' : 'run'; if (c !== this.clip) { this.clip = c; this.clipT = 0; }
  }
  get action() { const b = this.b; return this.hitT > 0 ? 'hit' : b.ride ? 'ride' : b.leap ? 'leap' : b.air ? (b.fast ? 'fall' : this.clip === 'bounce' || this.clip === 'drop' || this.clip === 'ledge' ? this.clip : 'jump') : b.sliding ? 'slide' : this.stumble > 0 ? 'wobble' : this.speed < 3.2 ? 'walk' : 'run'; }
  obstacles(dt) {
    const b = this.b, s = this.s, L = this.obs.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const o = L[i], k = KINDS[o.kind];
      if (o.going) { if ((o.fade -= dt * 2.4) <= 0) { this.back(o); drop(this.obs, i); } continue; }
      if (o.hit || o.passed) continue;
      const d = obS(o, s) - s, reach = k.hd + MOVE.deep;
      if (d > reach) continue;
      if (d < -reach) { o.passed = true; this.passed(o, k); continue; }
      if (inWay(o, b) && b.y > o.y - 0.4 && b.y < o.y + 2.9 && this.inv <= 0 && !this.has('dash') && !b.leap) { o.seen = true; o.clr = Math.min(o.clr, o.type === HIGH ? k.lo + o.y - b.y - b.tall : b.y - o.y - k.hi); }
      if (touches(b, s, o)) {
        if (o.type === SLIP) { o.hit = true; if (this.mode === 'run' && !this.has('dash') && !b.leap) { this.stumble = 0.8; b.slip = 0.6; this.on('slip', o.kind); } }
        else if (o.kind === 'crow_swoop') { if (!o.hit) { o.hit = true; if (this.mode === 'run' && !this.has('dash') && !b.ride && this.inv <= 0) this.steal(); } }
        else if (this.has('dash') || b.ride) this.smash(o, '');
        else if (this.inv > 0) this.inv = Math.max(this.inv, 0.1); // the safe second never ends inside something
        else { this.strike(o); if (this.mode !== 'run') return; }
      }
    }
  }
  // A near miss is an obstacle in YOUR lane that you jumped or slid past with little to spare. Never the next lane.
  passed(o, k) {
    if (this.mode === 'run' && !inWay(o, this.b) && !o.side && o.lane === this.moveL && this.sk.lv.tail && o.type !== SLIP) { const n = this.sk.lateMove((o.s - k.hd - this.moveS) / this.speed); if (n) { this.coinsGot += n; this.moveS = -99; this.on('skillUsed', { id: 'tail' }); this.closeCall(); } return; }
    if (this.mode !== 'run' || !o.seen || o.type === BLOCK || o.type === SLIP || !inWay(o, this.b)) return; if (o.type === LOW && Math.abs((this.tookY || 0) - o.y) > 0.4) return;
    const from = o.type === LOW ? this.tookS : this.slidS, lead = (o.s - k.hd - from) / this.speed;
    if (o.type === HIGH && this.sk.under()) { this.power('shield'); this.on('skillUsed', { id: 'steam' }); }
    if (lead <= NEAR.late || o.type === LOW && o.clr < NEAR.spare) this.closeCall();
  }
  closeCall() {
    this.near++; this.streak++; if (this.t - this.nearT < KEY.near) this.keyT = Math.max(this.keyT, this.t + KEY.hold); this.nearT = this.t; const bets = this.bets && this.stakes, xp = NEAR.xp * xpRate(this.age) * (this.boil.on ? 2 : 1); this.xp += xp; if (bets) bets.close(); this.fill(NEAR.meter); this.on('near', xp); if (this.stolen) { const n = this.stolen; this.stolen = 0; this.coinsGot += n; this.on('coinBack', n); }
    if (this.streak >= NEAR.streak) { this.streak = 0; this.payouts++; this.loseCount(1); this.on('streak', this.payouts); }
    if (this.sk.near()) { let b = null; const L = this.obs.live; for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.going && !o.passed && !o.hit && o.s > this.s && o.type !== SLIP && inWay(o, this.b) && Math.abs(o.y - this.floor) < 1 && (!b || o.s < b.s)) b = o; } this.loseCount(1); if (b) this.smash(b, 'swift'); }
    const c = this.cook.near(this.boil.on); if (c === 'dash') { if (!this.b.ride && !(bets && bets.is('trial'))) { const p = this.powers.dash; p.on = true; p.n = 1; if (p.t < NUM.dash) p.full = p.t = NUM.dash; this.on('power', 'dash'); } this.coinsGot += this.boil.on ? BOIL.dashPay : NUM.dashPay; } else if (c === 'power') this.power(BAG[this.cook.dice.int(BAG.length)]);
  }
  collect(dt) {
    const b = this.b, s = this.s, mag = this.has('magnet') || b.ride, reach = b.air && !b.ride ? this.sk.airReach : 0, w = this.twin, my = b.y + b.tall * 0.55, mx = b.x + this.dx;
    for (let i = this.coins.live.length - 1; i >= 0; i--) {
      const c = this.coins.live[i], d = c.s - s;
      if (d > 19 || d < -3) continue;
      if (c.pull > 0 || d < 9 && d > -1 && mag || reach && d < reach && d > -1 || this.boil.on && d < BOIL.reach && d > -1 && Math.abs(c.x - mx) + Math.abs(c.y - my) < BOIL.wide) { c.pull = Math.min(1, c.pull + dt * 3.2); const k = c.pull * c.pull; c.x += (mx - c.x) * k; c.y += (my - c.y) * k; c.s += (s - c.s) * k; }
      const by = Math.abs(c.s - s) < 0.75, his = by && (this.side || Math.abs(c.x - mx) < 0.95) && c.y > b.y - 0.4 && c.y - 0.2 < b.y + b.tall; // the twin gathers at his own height, not at the chef's
      if (his || by && w.on && (this.side || Math.abs(c.x - w.x) < 0.95) && c.y > w.y - 0.4 && c.y - 0.2 < w.y + b.tall) { const n = this.bets ? this.stakes.coin(his ? !!b.on || b.ride : !!w.deck, his ? b.air && !b.ride : w.air) : this.cook.coin(his ? this.sk.coin(1, !!b.on || b.ride, b.air && !b.ride) : this.sk.coin(1, !!w.deck, w.air), this.route === 'ravine'), f = this.cook.coinFill(); if (f) this.fill(f); this.coinsGot += n; this.cx = c.x; this.cy = c.y; this.on('coin', n); this.back(c); drop(this.coins, i); }
    }
    for (let i = this.picks.live.length - 1; i >= 0; i--) { const p = this.picks.live[i]; if (this.mode === 'run' && Math.abs(p.s - s) < 0.9 && !(this.bets && p.kind.startsWith('pick_') && this.stakes.is('trial')) && (this.side || Math.abs(p.x - b.x) < 1.15) && b.y - p.y < 1 && p.y - b.y < 1.5) { const kind = p.kind, k = kind.slice(5); this.back(p); drop(this.picks, i); if (kind === 'token_sake' || kind.startsWith('food_')) this.eat(kind); else this.power(k); } }
  }
  landmarks() {
    if (this.mode !== 'run') return;
    for (let i = 0; i < this.marks.live.length; i++) { const m = this.marks.live[i];
      if (this.ps < m.s && this.s >= m.s && m.kind !== 'shrine_small') {
        if (m === this.gate) { this.gate = null; this.stage = this.want; this.on('stage', this.stage); this.on('gate', 'age'); } else if (m.kind === 'torii_gate_boss') { this.daytime++; this.on('gate', 'boss'); }
      }
      if (m.kind === 'shrine_small' && this.ps < m.s - 9 && this.s >= m.s - 9 && this.b.lane === 1 && !this.b.leap && this.b.y < 3) this.openShrine();
    }
  }
  eventStep(dt) {
    const e = this.ev; e.t += dt;
    if (!e.leapt && this.s >= e.s - 0.8) { e.leapt = true; this.gap(); this.route = 'ravine'; this.on('drop'); }
    if (this.route === 'ravine' && this.s >= this.to * TILE - 0.8) { e.on = false; this.route = 'corridor'; this.from = this.to = -1; this.gap(); this.on('climb'); }
  }
  gap() { if (this.twin.y < 0.3) this.twinHop(3.4, 1.25); if (this.b.ride) return; this.b.spring(3.4, 1.25); this.vault = null; this.clip = 'leap'; this.clipT = 0; } // the dragon simply flies over it
}
