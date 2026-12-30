// The seeded track: which tile, obstacle, coin and pickup goes where. No three.js, no player input.
// A "safe lane" is walked through every row first: it is always clear, jumpable or slideable and never moves
// more than one lane per row. Everything else is placed around it, so a route always exists (tools/playtest.mjs proves it).
import { Stretch, PLATS, ROOF } from './tiers.js';
export const TILE = 24, LANE = 3;
export const RUN = { v0: 8, v1: 14, vRamp: 2000, cap: 16, d0: 0.2, d1: 0.85, dRamp: 1500 };
export const LOW = 1, HIGH = 2, BLOCK = 3, SLIP = 4;
// hw, hd = half width and depth of the hit box, a little kinder than the model; lo..hi = its height range
export const KINDS = {
  crate_fish: { type: LOW, hw: 0.95, hd: 0.45, lo: 0, hi: 0.95 }, barrel_roll: { type: LOW, hw: 0.95, hd: 0.42, lo: 0, hi: 1.0 },
  basket_bamboo: { type: LOW, hw: 0.82, hd: 0.58, lo: 0, hi: 0.9 }, pan_hot: { type: LOW, hw: 0.95, hd: 0.6, lo: 0, hi: 0.8 },
  board_knives: { type: LOW, hw: 0.95, hd: 0.32, lo: 0, hi: 1.03 },
  beam_noren: { type: HIGH, hw: 1.3, hd: 0.5, lo: 1.15, hi: 2.95 }, pole_bamboo: { type: HIGH, hw: 1.3, hd: 0.5, lo: 1.12, hi: 2.75 },
  cart_noodle: { type: BLOCK, hw: 1.15, hd: 0.85, lo: 0, hi: 3.3 }, lantern_fallen: { type: BLOCK, hw: 1.15, hd: 1.1, lo: 0, hi: 3.15 },
  puddle_soy: { type: SLIP, hw: 0.95, hd: 1.1, lo: 0, hi: 0.04 },
  // plain ones, good for any level
  steam_vent: { type: HIGH, hw: 0.95, hd: 0.45, lo: 1.15, hi: 2.6 }, bunting: { type: HIGH, hw: 1.3, hd: 0.25, lo: 1.12, hi: 1.72 }, fish_rack: { type: HIGH, hw: 1.2, hd: 0.45, lo: 1.12, hi: 1.72 },
  maki_belt: { type: LOW, hw: 0.95, hd: 0.8, lo: 0, hi: 0.8 }, bowls_topple: { type: LOW, hw: 0.95, hd: 0.55, lo: 0, hi: 0.95 }, branch_fallen: { type: LOW, hw: 1.1, hd: 0.4, lo: 0, hi: 0.85 }, teapot_pour: { type: BLOCK, hw: 1.0, hd: 0.8, lo: 0, hi: 2.9 },
  // sent by somebody at the side of the path: this level only. wide = across all three lanes; own = the character itself is in the way; move = still coming when he gets there
  barrel_sake: { type: LOW, hw: 0.9, hd: 0.5, lo: 0, hi: 1.0 }, splat_fruit: { type: SLIP, hw: 0.95, hd: 0.9, lo: 0, hi: 0.04 }, leaf_heap: { type: LOW, hw: 0.95, hd: 0.7, lo: 0, hi: 0.8 }, snow_slump: { type: LOW, hw: 0.95, hd: 0.7, lo: 0, hi: 0.8 },
  monkey_swing: { type: HIGH, hw: 0.95, hd: 0.45, lo: 1.15, hi: 2.9, own: true, move: true }, crow_swoop: { type: HIGH, hw: 0.95, hd: 0.5, lo: 1.15, hi: 1.75, own: true, move: true }, umbrella_roll: { type: BLOCK, hw: 1.0, hd: 0.8, lo: 0, hi: 2.0, move: true },
  ladder_high: { type: HIGH, hw: 4.6, hd: 0.3, lo: 1.15, hi: 1.75, wide: true, own: true, move: true }, ladder_low: { type: LOW, hw: 4.6, hd: 0.3, lo: 0, hi: 0.95, wide: true, own: true, move: true },
  cane_high: { type: HIGH, hw: 4.6, hd: 0.25, lo: 1.15, hi: 1.6, wide: true }, cane_low: { type: LOW, hw: 4.6, hd: 0.25, lo: 0, hi: 0.8, wide: true }, boar_dash: { type: LOW, hw: 0.95, hd: 0.8, lo: 0, hi: 1.0, own: true, move: true },
  splat_cucumber: { type: SLIP, hw: 0.95, hd: 0.8, lo: 0, hi: 0.04 }, koi_leap: { type: HIGH, hw: 0.95, hd: 0.5, lo: 1.15, hi: 2.6, own: true, move: true }, stone_sink: { type: SLIP, hw: 1.0, hd: 1.1, lo: 0, hi: 0.04 },
};
// who sends what, by path. '' = nobody: the wind, a branch, the river
export const SENDERS = { barrel_sake: 'tanuki', splat_fruit: 'macaque', monkey_swing: 'macaque', crow_swoop: 'crow', ladder_high: 'porter', ladder_low: 'porter', leaf_heap: 'gardener', snow_slump: '', umbrella_roll: '', cane_high: 'cutter', cane_low: 'cutter', boar_dash: 'boar', splat_cucumber: 'kappa', koi_leap: 'koi', stone_sink: '' };
const SENT = { corridor: ['barrel_sake', 'splat_fruit', 'monkey_swing', 'crow_swoop', 'ladder_high', 'ladder_low', 'leaf_heap', 'umbrella_roll'], ravine: ['cane_high', 'cane_low', 'boar_dash', 'splat_cucumber', 'koi_leap', 'stone_sink'] };
// THE SWITCH: kinds in this list never appear. game.js takes one off as soon as its finished model (and the character that sends it) is there.
export const OFF = new Set(['steam_vent', 'bunting', 'fish_rack', 'maki_belt', 'bowls_topple', 'branch_fallen', 'teapot_pour', ...Object.keys(SENDERS)]);
const USE = { low: [], high: [], block: [], deck: [], under: [], corridor: [], ravine: [] };
export function turnOn(...kinds) { for (const k of kinds) OFF.delete(k); const on = l => l.filter(k => !OFF.has(k)); USE.low = on(LOWS); USE.high = on(HIGHS); USE.block = on(BLOCKS); USE.deck = on(['crate_fish', 'basket_bamboo', 'pan_hot', 'bowls_topple']); USE.under = on(['bunting', 'fish_rack']); USE.corridor = on(SENT.corridor); USE.ravine = on(SENT.ravine); }
const LOWS = ['crate_fish', 'barrel_roll', 'basket_bamboo', 'pan_hot', 'board_knives', 'maki_belt', 'bowls_topple', 'branch_fallen'], HIGHS = ['beam_noren', 'pole_bamboo', 'steam_vent', 'bunting', 'fish_rack'], BLOCKS = ['cart_noodle', 'lantern_fallen', 'teapot_pour'];
turnOn();
export const FOODS = ['food_nigiri', 'food_maki', 'food_tempura', 'food_tuna', 'food_wasabi', 'token_sake', 'food_blossom'], FOOD_BAG = ['food_nigiri', 'food_nigiri', 'food_nigiri', 'food_maki', 'food_maki', 'food_maki', 'food_tempura', 'food_tempura', 'food_tempura', 'food_tuna', 'food_wasabi', 'token_sake', 'food_blossom'];
export const RARE = ['food_tuna', 'food_wasabi']; // what lies on the high roads
import { BAG as POWER_BAG } from './powers.js';
// From DashiGauntletTuning.cpp
export const GAUNTLETS = [
  { start: 20, len: 8, mul: 2, band: 30, half: 8, reward: 2 }, { start: 60, len: 11, mul: 2.5, band: 45, half: 8, reward: 2 }, { start: 110, len: 14, mul: 3, band: 60, half: 8, reward: 3 },
];
export const BOSS_ON = [true, true, true]; // Barrel Run, Runaway Kitchen, The Iron Pot: false gives that gauntlet its plain hard rows back
// After the Iron Pot and its gate the programme starts again at its tile 2: harder, for as long as he lasts. Everything below takes the running count and wraps it.
export const LOOP = 124, wrap = i => i < 126 ? i : 2 + (i - 2) % LOOP, loopAt = i => i < LOOP ? 0 : Math.floor(i / LOOP);
export const gauntletAt = p => { const i = wrap(p); for (let k = 0; k < GAUNTLETS.length; k++) if (i >= GAUNTLETS[k].start && i < GAUNTLETS[k].start + GAUNTLETS[k].len) return k; return -1; };
export const bossGateAt = p => { const i = wrap(p); for (let k = 0; k < GAUNTLETS.length; k++) if (i === GAUNTLETS[k].start + GAUNTLETS[k].len) return k; return -1; };
export const shrineAt = p => { const i = wrap(p); return i === 8 || i === 30 || i === 47 || i === 73 || i === 92; };
// High roads of the behind view: one tile to get up (spring, lift or hard lift), n tiles of rooftops, one tile of ramp down. The ways up change round every loop.
export const HIGH_ROADS = [{ at: 3, n: 3 }, { at: 43, n: 3 }, { at: 72, n: 4 }, { at: 88, n: 4 }], WAYS = ['spring', 'lift', 'hard', 'lift'], ROOF_FROM = { spring: 12, lift: 27, hard: 42 };
export const highAt = p => { const i = wrap(p); for (let k = 0; k < HIGH_ROADS.length; k++) if (i >= HIGH_ROADS[k].at && i < HIGH_ROADS[k].at + HIGH_ROADS[k].n + 2) return k; return -1; };
export const highStep = p => { const k = highAt(p); return k < 0 ? -1 : wrap(p) - HIGH_ROADS[k].at; }; // 0 = the way up, n + 1 = the ramp
// Things a PATHBREAKER could break, by programme tile
const BREAKS = [13, 31, 37, 48, 54, 82, 95, 102]; export const breakAt = p => BREAKS.includes(wrap(p));
// Side-on stretches: 10 tiles in the corridor, clear of every gauntlet, gate and shrine; 9 tiles in a ravine (sim.js picks where).
const SIDES = [9, 33, 50, 78, 98]; export const SIDE_LEN = 10;
export const sideStart = p => { const i = wrap(p); for (let k = 0; k < SIDES.length; k++) if (i >= SIDES[k] && i < SIDES[k] + SIDE_LEN) return p - i + SIDES[k]; return -1; };
// The swing: wait for a landing (up to 0.7 s), turn for 1.2 s, then 0.8 s to look. No obstacle stands in any of it, at either end.
export const SWING = { wait: 0.7, turn: 1.2, look: 0.8 };
const swingRoom = (a, len) => (SWING.wait + SWING.turn + SWING.look) * worstSpeed((a + len) * TILE);
export const sideFirst = (a, len) => a * TILE + swingRoom(a, len) + 1, sideOut = (a, len) => (a + len) * TILE - swingRoom(a, len);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const ramp = (d, over, exp = 1) => over <= 0 ? 1 : Math.pow(clamp(d / over, 0, 1), Math.max(exp, 1e-4));
export const speedAt = d => RUN.v0 + (RUN.v1 - RUN.v0) * ramp(d, RUN.vRamp);
export const densityAt = d => RUN.d0 + (RUN.d1 - RUN.d0) * ramp(d, RUN.dRamp);
export const worstSpeed = d => Math.min(RUN.cap, speedAt(d) * 1.35);

export class Rng { // mulberry32
  constructor(a = 1) { this.a = a >>> 0; }
  seed(s, i, salt) { let h = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35) ^ salt; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); this.a = (h ^ h >>> 12) >>> 0; return this; }
  next() { this.a = (this.a + 0x6d2b79f5) >>> 0; let t = this.a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
}
const MAXOB = 16, MAXCOIN = 30, MAXPLAT = 20;
export const newTilePlan = () => ({ index: 0, no: 0, ob: Array.from({ length: MAXOB }, () => ({ kind: '', lane: 0, s: 0, side: false, tier: 0, by: '' })), np: 0, plat: new Array(MAXPLAT).fill(null), nc: 0, coin: Array.from({ length: MAXCOIN }, () => ({ lane: 0, s: 0, y: 0.55, x: 0 })), side: false, pick: '', pickLane: 0, pickS: 0, pickY: 0.55, pickX: 0, nh: 0, high: Array.from({ length: 10 }, () => ({ lane: 0, s: 0 })), rare: '', rareLane: 0, rareS: 0, rows: 0, rowS: new Float64Array(8), rowSafe: new Int8Array(8) });

export class Plan {
  constructor(seed = 1) { this.r = new Rng(); this.st = new Stretch(); this.road = Array.from({ length: 12 }, () => ({ kind: '', s: 0, len: 0, x: 0, x1: 0, y: 0, y1: 0, tier: 3, seed: 0, hard: false, ha: 0, hb: 0, back: true, shut: false, hw: 1.5, flat: 0 })); this.nr = 0; this.reset(seed); }
  reset(seed) { this.seed = seed | 0; this.safe = 0; this.lastS = 26; this.lastAct = 0; this.row = 0; this.skipped = false; this.lastPick = -9; this.coinChance = 0.5; this.pickChance = 0.17; this.clearA = this.clearB = -1; this.lastSent = 60; this.sentKind = ''; this.route = 'corridor'; this.st.key = ''; this.minS = 0; this.cut = -1; this.roofS = 0; this.roofSafe = this.liftLane = 0; }
  put(out, kind, lane, s, tier = 0, by = '') { if (out.no < MAXOB) { const o = out.ob[out.no++]; o.kind = kind; o.lane = lane; o.s = s; o.side = out.side; o.tier = tier; o.by = by; return o; } return null; }
  low(r) { return USE.low[r.int(USE.low.length)]; }
  tile(i, out, side = sideStart(i), len = SIDE_LEN, p = i, cedar = false) { // p = place in the programme (a detour puts it on hold)
    // tiles must be asked for in order; the same seed always gives the same track
    const base = i * TILE, r = this.r.seed(this.seed, i, 0x0B57AC1E), g = gauntletAt(p), d = densityAt(base + TILE / 2), dens = Math.min(1, d * (g < 0 ? 1 : GAUNTLETS[g].mul));
    out.index = i; out.no = out.rows = out.np = out.nh = 0; out.rare = ''; out.side = side >= 0; if (out.side) return this.sideTile(i, out, side, len, d, cedar);
    const open = i < 2 || g >= 0 && BOSS_ON[g] || shrineAt(p) || i === this.clearA || i === this.clearB, way = highStep(p) === 0;
    if (way && !open) this.wayUp(out, base, r, p);
    else if (open) this.lastS = Math.max(this.lastS, base + TILE + 2);
    else {
      const T = 1.35 - 0.923 * (dens - 0.2), gap = Math.max(8, T * worstSpeed(base));
      for (let s = Math.max(this.lastS + gap * (1 + r.next() * 0.35), base + 3.6, this.minS); s <= base + 20.4; s += gap * (1 + r.next() * 0.35)) { this.lastS = s; if (g < 0 && i > 3 && s - this.lastSent > Math.max(54, 4.2 * worstSpeed(base)) && r.next() < 0.6 && this.sentRow(out, s, r, dens, T, i)) { this.lastSent = s; continue; } this.makeRow(out, s, r, dens, T, i, g >= 0); }
    }
    this.coins(i, out); this.pickup(i, out); if (highStep(p) >= 0 && p - highStep(p) !== this.cut) this.highRoad(i, out, p); return out;
  }
  wayOf(p) { return WAYS[(highAt(p) + loopAt(p)) % WAYS.length]; }
  // The tile with the way up: the lift or spring stands in the clear lane, a low thing in each of the other two. Whoever misses it simply runs on.
  wayUp(out, base, r, p) { const s = base + 17, L = this.liftLane = this.safe; for (let l = -1; l < 2; l++) if (l !== L) this.put(out, this.low(r), l, s); out.rowS[out.rows] = s; out.rowSafe[out.rows++] = L; this.lastS = s; this.lastAct = 0; if (this.wayOf(p) === 'hard') this.minS = base + 38; }
  piece(out, kind, s, len, x, y, y1, ha, hb) { const q = this.road[this.nr = (this.nr + 1) % this.road.length]; q.kind = kind; q.s = s; q.len = len; q.x = q.x1 = x; q.y = y; q.y1 = y1; q.ha = ha; q.hb = hb; q.hw = PLATS[kind].bounce || PLATS[kind].ride ? 1.5 : 6; q.tier = PLATS[kind].bounce ? 0 : 3; q.flat = kind === 'plat_high_lift' ? 4 : 0; q.hard = false; q.shut = kind === 'plat_high_ramp'; q.seed = this.nr; out.plat[out.np++] = q; return q; }
  // Rooftops over the path. All of it is above the ordinary rows, which stay as they are for whoever runs below.
  highRoad(i, out, p) {
    const j = highStep(p), R = HIGH_ROADS[highAt(p)], base = i * TILE, a = base - j * TILE, how = this.wayOf(p), x = this.liftLane * LANE, from = a + ROOF_FROM[how], down = a + (R.n + 1) * TILE, hb = down + TILE, w = worstSpeed(base), r = this.r.seed(this.seed, i, 0x700F5);
    if (j === 0) { this.roofS = from + 1.35 * w; this.roofSafe = this.liftLane; if (how !== 'lift') { const y = PLATS.plat_drum.top; this.piece(out, 'plat_drum', base + (how === 'hard' ? 2 : 10), PLATS.plat_drum.len, x, y, y, 0, 0); } if (how !== 'spring') this.piece(out, 'plat_high_lift', from - PLATS.plat_high_lift.len, PLATS.plat_high_lift.len, x, 0, ROOF, 0, 0).hard = how === 'hard'; }
    if (j > R.n) { this.piece(out, 'plat_high_ramp', base, TILE, 0, ROOF, 0, from, hb); return; }
    const s0 = Math.max(from, base), s1 = base + TILE; if (s1 > s0) this.piece(out, 'plat_high', s0, s1 - s0, 0, ROOF, ROOF, from, hb); if (!j) return;
    if (shrineAt(p)) { this.roofS = Math.max(this.roofS, s1 + 2); if (from < base + 12) this.rareAt(out, r, base + 12); return; }
    let put = 0; for (; this.roofS < s1 && this.roofS < down - 0.9 * w; this.roofS += (1.25 + 0.2 * r.next()) * w) {
      if (r.next() < 0.6) this.roofSafe = clamp(this.roofSafe + (r.next() < 0.5 ? -1 : 1), -1, 1); const L = this.roofSafe, s = this.roofS, D = USE.deck.length ? USE.deck : USE.low; let n = 0;
      for (let l = -1; l < 2; l++) if (l !== L && r.next() < 0.8) { this.put(out, D[r.int(D.length)], l, s, 3); n++; }
      if (!n || r.next() < 0.4) this.put(out, r.next() < 0.4 && USE.high.length ? USE.high[r.int(USE.high.length)] : D[r.int(D.length)], L, s, 3);
      if (!put++ && (j === 2 || j === R.n)) this.rareAt(out, r, s + 0.62 * w); else for (let k = 0; k < 4 && out.nh < 10; k++) { const c = out.high[out.nh++]; c.lane = L; c.s = s + 0.62 * w + (k - 1.5) * 1.6; }
    }
  }
  rareAt(out, r, s) { out.rare = RARE[r.int(RARE.length)]; out.rareLane = this.roofSafe; out.rareS = s; }
  // Seen from the side there is one lane but three storeys. The whole stretch is worked out at its first tile, then handed over tile by tile.
  sideTile(i, out, a, len, dens, cedar) {
    const S = this.st, base = i * TILE, end = base + TILE, key = `${a}:${len}:${this.route}:${cedar ? this.cedarAt : ''}`; out.nc = 0; out.pick = ''; this.safe = 0; this.skipped = false; this.lastAct = 0;
    if (S.key !== key) { S.key = key; S.build(this.r.seed(this.seed, a, 0x51DE57), cedar && this.cedarAt >= 0 ? this.cedarAt : sideFirst(a, len), sideOut(a, len), speedAt(a * TILE), worstSpeed((a + len) * TILE), dens, this.route, cedar, USE.deck, USE.under); this.senders(S, a, len); }
    for (let k = 0; k < S.no; k++) { const o = S.ob[k]; if (o.s >= base && o.s < end) { this.put(out, o.kind, 0, o.s, o.tier, o.by); if (!o.tier) this.lastS = Math.max(this.lastS, o.s); } }
    for (let k = 0; k < S.np; k++) if (S.plat[k].s >= base && S.plat[k].s < end && out.np < MAXPLAT) out.plat[out.np++] = S.plat[k];
    for (let k = 0; k < S.nc; k++) { const c = S.coin[k]; if (c.s >= base && c.s < end && out.nc < MAXCOIN) { const o = out.coin[out.nc++]; o.lane = 0; o.s = c.s; o.y = c.y; o.x = c.x; } }
    for (let k = 0; k < S.nk; k++) { const c = S.pick[k]; if (c.s >= base && c.s < end) { { const r = this.r.seed(this.seed, i, 0x51CA7); out.pick = c.kind === 'rare' ? RARE[r.int(RARE.length)] : 'pick_' + POWER_BAG[r.int(POWER_BAG.length)]; } out.pickLane = 0; out.pickS = c.s; out.pickY = c.y; out.pickX = c.x; } }
    return out;
  }
  // people and animals join in here too: one at a time, never less than three and a half seconds apart
  senders(S, a, len) {
    const w = worstSpeed((a + len) * TILE); let last = a * TILE - 9; const n = S.no;
    for (let k = 0; k < n; k++) { const o = S.ob[k]; if (o.s - last < 3.5 * w || this.r.next() < 0.35) continue; const kind = this.route === 'ravine' ? o.kind === 'bunting' || o.kind === 'fish_rack' ? '' : o.tier ? '' : 'boar_dash' : o.kind === 'bunting' || o.kind === 'fish_rack' ? 'crow_swoop' : o.tier ? '' : 'leaf_heap'; if (!kind || OFF.has(kind)) continue; o.kind = kind; o.by = 'sent'; last = o.s; }
  }
  // Something is thrown, rolled or carried into the way. It is an ordinary row for the proof; the rest of the row stays light.
  sentRow(out, s, r, dens, T, i) {
    const L = USE[this.route]; if (!L.length) return false; let kind = L[r.int(L.length)]; if (kind === this.sentKind) kind = L[(L.indexOf(kind) + 1) % L.length]; const k = KINDS[kind], act = k.type === LOW || k.type === HIGH ? k.type : 0, quick = act && this.lastAct && act !== this.lastAct && T < 0.8;
    if (k.wide) { if (quick) return false; this.put(out, kind, 0, s, 0, 'sent'); this.lastAct = act; this.rowIs(out, s, this.safe); this.sentKind = kind; return true; }
    const was = this.safe, on = !quick && k.type !== BLOCK && r.next() < 0.45; if (!on) this.safe = was ? 0 : r.next() < 0.5 ? -1 : 1; this.put(out, kind, was, s, 0, 'sent'); this.lastAct = on ? act : 0;
    for (let l = -1; l < 2; l++) if (l !== was && l !== this.safe && r.next() < 0.3 + 0.4 * dens) this.put(out, this.low(r), l, s); this.rowIs(out, s, this.safe); this.sentKind = kind; return true;
  }
  rowIs(out, s, safe) { out.rowS[out.rows] = s; out.rowSafe[out.rows++] = safe; this.row++; this.skipped = false; }
  makeRow(out, s, r, dens, T, i, hard) {
    const n = this.row++;
    if (n > 3 && !hard && !this.skipped && r.next() < 0.3 * (1 - dens)) { this.lastAct = 0; this.skipped = true; return; }
    this.skipped = false; const had = out.no;
    if (n > 2 && r.next() < 0.55) this.safe = clamp(this.safe + (r.next() < 0.5 ? -1 : 1), -1, 1);
    let act = 0, safe = this.safe;
    if (n === 0) act = LOW; else if (n === 1) act = HIGH; // the first rows teach: jump, slide, change lane
    else if (n > 2 && r.next() < 0.32 + 0.36 * dens) act = r.next() < 0.66 || i < 5 ? LOW : HIGH;
    if (act && this.lastAct && act !== this.lastAct && T < 0.8) act = 0; // too quick to jump and then slide
    if (n === 2) { this.put(out, BLOCKS[0], 0, s); this.safe = safe = r.next() < 0.5 ? -1 : 1; act = 0; }
    if (act === LOW) this.put(out, this.low(r), safe, s); else if (act === HIGH) this.put(out, USE.high[r.int(USE.high.length)], safe, s);
    this.lastAct = act; out.rowS[out.rows] = s; out.rowSafe[out.rows++] = safe;
    if (n < 3) { if (n === 1) for (let l = -1; l < 2; l++) if (l !== safe) this.put(out, HIGHS[0], l, s); return; }
    const fill = hard ? 0.92 : 0.22 + 0.6 * dens, wall = act === HIGH && r.next() < 0.35;
    for (let l = -1; l < 2; l++) {
      if (l === safe) continue;
      const a = r.next(), b = r.next();
      if (wall) this.put(out, 'beam_noren', l, s);
      else if (a < fill) this.put(out, b < 0.36 && i > 3 ? USE.block[r.int(USE.block.length)] : b < 0.72 ? this.low(r) : b < 0.88 && i > 4 ? USE.high[r.int(USE.high.length)] : i > 6 ? 'puddle_soy' : this.low(r), l, s);
    }
    if (out.no === had) this.put(out, i > 3 && r.next() < 0.4 ? USE.block[r.int(USE.block.length)] : this.low(r), safe ? 0 : r.next() < 0.5 ? -1 : 1, s); // never a dull row
  }
  clear(out, lane, s, room) { for (let k = 0; k < out.no; k++) { const o = out.ob[k]; if (o.tier !== 3 && (o.lane === lane || KINDS[o.kind].wide) && Math.abs(o.s - s) <= room + KINDS[o.kind].hd) return false; } return true; }
  // DashiTrackSubsystem::PlanCollectablesForTile: 5 coins, 2.5 apart, hop to the nearest clear lane or leave a gap
  coins(i, out) {
    const r = this.r.seed(this.seed, i, 0xC0111EC7); out.nc = 0;
    if (i < 1 || r.next() >= this.coinChance) return;
    const n = this.coinChance > 0.8 ? 8 : 5, room = 1.5, start = room + r.next() * (TILE - (n - 1) * 2.5 - room * 2); let lane = r.int(3) - 1;
    for (let k = 0; k < n; k++) {
      const s = i * TILE + start + k * 2.5;
      if (!this.clear(out, lane, s, room)) { let best = 9, to = 9; for (let l = -1; l < 2; l++) if (this.clear(out, l, s, room) && Math.abs(l - lane) < best) { best = Math.abs(l - lane); to = l; } if (to === 9) continue; lane = to; }
      const c = out.coin[out.nc++]; c.lane = lane; c.s = s; c.y = 0.55; c.x = lane * LANE;
    }
  }
  pickup(i, out) {
    const r = this.r.seed(this.seed, i, 0x51CA7); out.pick = '';
    const food = (i < 6 || i - this.lastPick < 4 || r.next() >= this.pickChance); if (food && (i < 3 || r.next() >= 0.4)) return; // food lies where no power does
    for (let k = 0; k < 8; k++) {
      const lane = r.int(3) - 1, s = i * TILE + 4 + r.next() * 16;
      if (!this.clear(out, lane, s, 2.2)) continue;
      out.pick = food ? FOOD_BAG[r.int(FOOD_BAG.length)] : 'pick_' + POWER_BAG[r.int(POWER_BAG.length)]; out.pickLane = lane; out.pickS = s; out.pickY = 0.55; out.pickX = lane * LANE; if (!food) this.lastPick = i;
      for (let c = 0; c < out.nc; c++) if (out.coin[c].lane === lane && Math.abs(out.coin[c].s - s) < 1.5) { const t = out.coin[c]; out.coin[c--] = out.coin[--out.nc]; out.coin[out.nc] = t; }
      return;
    }
  }
}
