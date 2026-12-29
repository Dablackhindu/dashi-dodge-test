// The seeded track: which tile, obstacle, coin and pickup goes where. No three.js, no player input.
// A "safe lane" is walked through every row first: it is always clear, jumpable or slideable and never moves
// more than one lane per row. Everything else is placed around it, so a route always exists (tools/playtest.mjs proves it).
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
};
const LOWS = ['crate_fish', 'barrel_roll', 'basket_bamboo', 'pan_hot', 'board_knives'], HIGHS = ['beam_noren', 'pole_bamboo'], BLOCKS = ['cart_noodle', 'lantern_fallen'];
export const POWERS = ['magnet', 'shield', 'dash', 'slow', 'multi', 'fortune', 'purge'];
const POWER_BAG = ['magnet', 'magnet', 'magnet', 'shield', 'shield', 'dash', 'dash', 'slow', 'slow', 'multi', 'multi', 'multi', 'fortune', 'purge', 'purge'];
// From DashiGauntletTuning.cpp
export const GAUNTLETS = [
  { start: 20, len: 3, mul: 2, band: 30, half: 8, reward: 2 }, { start: 60, len: 4, mul: 2.5, band: 45, half: 8, reward: 2 }, { start: 110, len: 4, mul: 3, band: 60, half: 8, reward: 3 },
];
export const gauntletAt = i => { for (let k = 0; k < GAUNTLETS.length; k++) if (i >= GAUNTLETS[k].start && i < GAUNTLETS[k].start + GAUNTLETS[k].len) return k; return -1; };
export const bossGateAt = i => { for (let k = 0; k < GAUNTLETS.length; k++) if (i === GAUNTLETS[k].start + GAUNTLETS[k].len) return k; return -1; };
export const shrineAt = i => i === 8 || i === 30 || i === 47 || i === 72 || i === 92 || (i > 116 && (i - 92) % 26 === 0);
// Side-on stretches: 7 tiles in the corridor, clear of every gauntlet, gate and shrine; 6 tiles in a ravine (sim.js picks where).
const SIDES = [9, 33, 52, 80, 100]; export const SIDE_LEN = 7;
export const sideStart = i => { for (let k = 0; k < SIDES.length; k++) if (i >= SIDES[k] && i < SIDES[k] + SIDE_LEN) return SIDES[k]; if (i < 125) return -1; const d = (i - 125) % 26; return d < SIDE_LEN ? i - d : -1; };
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
const MOVE_H = 2.5, MAXOB = 12, MAXCOIN = 12;
export const newTilePlan = () => ({ index: 0, no: 0, ob: Array.from({ length: MAXOB }, () => ({ kind: '', lane: 0, s: 0, side: false })), nc: 0, coin: Array.from({ length: MAXCOIN }, () => ({ lane: 0, s: 0, y: 0.55 })), side: false, pick: '', pickLane: 0, pickS: 0, rows: 0, rowS: new Float64Array(4), rowSafe: new Int8Array(4) });

export class Plan {
  constructor(seed = 1) { this.r = new Rng(); this.reset(seed); }
  reset(seed) { this.seed = seed | 0; this.safe = 0; this.lastS = 26; this.lastAct = 0; this.row = 0; this.skipped = false; this.lastPick = -9; this.lastCat = -99; this.coinChance = 0.5; this.pickChance = 0.17; this.clearA = this.clearB = -1; }
  put(out, kind, lane, s) { if (out.no < MAXOB) { const o = out.ob[out.no++]; o.kind = kind; o.lane = lane; o.s = s; o.side = out.side; } }
  low(r) { return LOWS[r.int(LOWS.length)]; }
  tile(i, out, side = sideStart(i), len = SIDE_LEN) { // tiles must be asked for in order; the same seed always gives the same track
    const base = i * TILE, r = this.r.seed(this.seed, i, 0x0B57AC1E), g = gauntletAt(i), d = densityAt(base + TILE / 2), dens = Math.min(1, d * (g < 0 ? 1 : GAUNTLETS[g].mul));
    out.index = i; out.no = out.rows = 0; out.side = side >= 0; if (out.side) return this.sideTile(i, out, side, len, r, d);
    const open = i < 2 || shrineAt(i) || i === this.clearA || i === this.clearB;
    if (open) this.lastS = Math.max(this.lastS, base + TILE + 2);
    else {
      const T = 1.35 - 0.923 * (dens - 0.2), gap = Math.max(8, T * worstSpeed(base));
      for (let s = Math.max(this.lastS + gap * (1 + r.next() * 0.35), base + 3.6); s <= base + 20.4; s += gap * (1 + r.next() * 0.35)) { this.lastS = s; this.makeRow(out, s, r, dens, T, i, g >= 0); }
    }
    this.coins(i, out); this.pickup(i, out); return out;
  }
  // Seen from the side there is one lane: jumps and slides only, with coins drawn along each jump
  sideTile(i, out, a, len, r, dens) {
    const base = i * TILE, w = worstSpeed(base), gap = Math.max(9.5, (1.3 - 0.35 * dens) * w), first = sideFirst(a, len), last = Math.min(base + TILE, sideOut(a, len) - 2); out.nc = 0; out.pick = ''; this.safe = 0; this.skipped = false;
    if (i === a) this.lastAct = 0;
    for (let s = Math.max(first, this.lastS + gap * (1 + r.next() * 0.4)); s < last; s = this.lastS + gap * (1 + r.next() * 0.4)) {
      if (s < base) { this.lastS = Math.max(this.lastS, base - gap); continue; }
      const act = this.lastAct === HIGH || r.next() < 0.62 ? LOW : HIGH; this.sideRow(out, act, s, r, speedAt(base)); this.lastS = s; this.lastAct = act; this.row++;
    }
    return out;
  }
  sideRow(out, act, s, r, v) {
    this.put(out, act === LOW ? this.low(r) : HIGHS[r.int(2)], 0, s); out.rowS[out.rows] = s; out.rowSafe[out.rows++] = 0;
    for (let k = act === LOW ? -2 : -1; k <= (act === LOW ? 2 : 1); k++) { if (out.nc >= MAXCOIN) return; const t = k * 0.13, c = out.coin[out.nc++]; c.lane = 0; c.s = s + t * v; c.y = act === LOW ? 0.75 + MOVE_H * (1 - (t / 0.35) ** 2) : 0.45; }
  }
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
    if (act === LOW) this.put(out, this.low(r), safe, s); else if (act === HIGH) this.put(out, HIGHS[r.int(2)], safe, s);
    this.lastAct = act; out.rowS[out.rows] = s; out.rowSafe[out.rows++] = safe;
    if (n < 3) { if (n === 1) for (let l = -1; l < 2; l++) if (l !== safe) this.put(out, HIGHS[0], l, s); return; }
    const fill = hard ? 0.92 : 0.22 + 0.6 * dens, wall = act === HIGH && r.next() < 0.35;
    for (let l = -1; l < 2; l++) {
      if (l === safe) continue;
      const a = r.next(), b = r.next();
      if (wall) this.put(out, 'beam_noren', l, s);
      else if (a < fill) this.put(out, b < 0.36 && i > 3 ? BLOCKS[r.int(2)] : b < 0.72 ? this.low(r) : b < 0.88 && i > 4 ? HIGHS[r.int(2)] : i > 6 ? 'puddle_soy' : this.low(r), l, s);
    }
    if (out.no === had) this.put(out, i > 3 && r.next() < 0.4 ? BLOCKS[r.int(2)] : this.low(r), safe ? 0 : r.next() < 0.5 ? -1 : 1, s); // never a dull row
  }
  clear(out, lane, s, room) { for (let k = 0; k < out.no; k++) { const o = out.ob[k]; if (o.lane === lane && Math.abs(o.s - s) <= room + KINDS[o.kind].hd) return false; } return true; }
  // DashiTrackSubsystem::PlanCollectablesForTile: 5 coins, 2.5 apart, hop to the nearest clear lane or leave a gap
  coins(i, out) {
    const r = this.r.seed(this.seed, i, 0xC0111EC7); out.nc = 0;
    if (i < 1 || r.next() >= this.coinChance) return;
    const n = this.coinChance > 0.8 ? 8 : 5, room = 1.5, start = room + r.next() * (TILE - (n - 1) * 2.5 - room * 2); let lane = r.int(3) - 1;
    for (let k = 0; k < n; k++) {
      const s = i * TILE + start + k * 2.5;
      if (!this.clear(out, lane, s, room)) { let best = 9, to = 9; for (let l = -1; l < 2; l++) if (this.clear(out, l, s, room) && Math.abs(l - lane) < best) { best = Math.abs(l - lane); to = l; } if (to === 9) continue; lane = to; }
      const c = out.coin[out.nc++]; c.lane = lane; c.s = s; c.y = 0.55;
    }
  }
  pickup(i, out) {
    const r = this.r.seed(this.seed, i, 0x51CA7); out.pick = '';
    const cat = i >= 25 && i - this.lastCat > 30 && r.next() < 1 / 40;
    if (!cat && (i < 6 || i - this.lastPick < 4 || r.next() >= this.pickChance)) return;
    for (let k = 0; k < 8; k++) {
      const lane = r.int(3) - 1, s = i * TILE + 4 + r.next() * 16;
      if (!this.clear(out, lane, s, 2.2)) continue;
      out.pick = cat ? 'lucky_cat' : 'pick_' + POWER_BAG[r.int(POWER_BAG.length)]; out.pickLane = lane; out.pickS = s; if (cat) this.lastCat = i; else this.lastPick = i;
      for (let c = 0; c < out.nc; c++) if (out.coin[c].lane === lane && Math.abs(out.coin[c].s - s) < 1.5) { const t = out.coin[c]; out.coin[c--] = out.coin[--out.nc]; out.coin[out.nc] = t; }
      return;
    }
  }
}
