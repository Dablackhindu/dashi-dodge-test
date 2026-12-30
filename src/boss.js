// The three boss gauntlets: rules only (CONTRACT2 C). Seeded, stepped by the sim, no pictures.
// LINES TO ADD (nothing here is wired yet)
// plan.js, Plan.tile():       const open = i < 2 || g >= 0 || shrineAt(p) || ...   (add "g >= 0 ||": the boss lays its own rows)
// sim.js, imports:            import { Boss, BOSS_TOPS } from './boss.js';      (this also adds the new kinds to KINDS)
// sim.js, on its own line just above "export const SEND =" (TOPS runs over several lines):  Object.assign(TOPS, BOSS_TOPS);      (without it the first jump over a boss's thing crashes underJump)
// sim.js, constructor, BEFORE this.reset(1, false, 'title'):
//   this.boss = new Boss({ add: (kind, lane, s) => { if (!(this.quiet > 0)) this.addOb(kind, lane, s); }, wipe: (a, b) => this.wipe(a, b), on: (n, d) => this.on(n, d) });
// sim.js, reset():            this.boss.stop();
// sim.js, gauntlet(i):        first line inside "if (this.inG >= 0) {":  this.boss.end(this.clean);
//                             last line:  if (g >= 0) this.boss.start(g, this.seed, i * TILE);
// sim.js, step(), straight after this.refresh():
//   if (this.mode !== 'run') this.boss.stop(); else this.boss.step(dt, this.s, this.speed);
//   if (this.asked && this.meter >= 1 && this.mode === 'run' && this.boss.blow()) { this.asked = false; this.meter = 0; }
//   (his key already sets `asked` in a gauntlet, through callEvent; hide the "wait" message when this.boss.canBlow)
// game.js, where state is filled:  state.boss = sim.boss.state; state.bossWarn = sim.boss.warn; if (sim.boss.part) state.part = sim.boss.part;
// game.js, sim handlers:      for each of bossStart bossPhase bossWind bossStrike bossHurt bossFinish partStart partHit:  name: d => tell(name, d)
// state.bossWarn = everything about to land, [{ kind, lane, s }], for the floor markers: a row can hold more than state.boss.lane.
import { KINDS, GAUNTLETS, TILE, LANE, LOW, HIGH, BLOCK, SLIP, Rng, worstSpeed, clamp } from './plan.js';

export const BOSS_KINDS = {
  barrel_giant: { type: LOW, hw: 4.6, hd: 0.8, lo: 0, hi: 1.35, wide: true },
  drop_ladle: { type: LOW, hw: 0.95, hd: 0.4, lo: 0, hi: 0.8 }, drop_steam: { type: HIGH, hw: 1.2, hd: 0.5, lo: 1.12, hi: 2.4 }, drop_noodles: { type: SLIP, hw: 1.0, hd: 1.1, lo: 0, hi: 0.04 },
  pot_lid: { type: LOW, hw: 0.95, hd: 0.45, lo: 0, hi: 0.95 }, pot_slam: { type: BLOCK, hw: 0.95, hd: 0.8, lo: 0, hi: 3.0 },
};
Object.assign(KINDS, BOSS_KINDS);
// for the chef's jump picture: hand 0 = never put a hand on it
export const BOSS_TOPS = { barrel_giant: { top: 1.45, depth: 1.6, hand: 0 }, drop_ladle: { top: 0.8, depth: 0.8, hand: 0 }, pot_lid: { top: 0.95, depth: 0.9, hand: 0 } };
// gap = seconds between rows in each phase, at the fastest he can be running there; kinds = what each phase makes
export const BOSSES = [
  { id: 'barrels', name: 'Barrel Run', ahead: 28, gap: [1.7, 1.5, 1.35], kinds: [['barrel_sake'], ['barrel_sake'], ['barrel_sake']], last: 'barrel_giant' },
  { id: 'kitchen', name: 'Runaway Kitchen', ahead: 20, gap: [1.7, 1.55, 1.4], kinds: [['drop_ladle', 'bowls_topple'], ['drop_steam'], ['drop_noodles', 'drop_ladle', 'drop_steam', 'bowls_topple']] },
  { id: 'pot', name: 'The Iron Pot', ahead: 15, gap: [1.9, 1.75, 1.6], kinds: [['pot_lid'], ['pot_slam'], ['pot_slam', 'pot_lid']] },
];
// near = the least room (m) to a thing's front edge when its warning starts: 1.06 s even at the 16 m/s cap. A row that cannot have it is dropped.
export const WARN = { lead: 1.9, near: 17, from: 17.5, down: 0.9, downMin: 8 };
const ENTER = 0.8, STRIKE = 0.6, HURT = 1, FINISH = 2.5, BOW = 2, HIT = 0.5, X0 = [-9, 0, 0], ASIDE = [-9, 4.8, 4.8];
const ease = (a, b, k) => a + (b - a) * k;
const front = r => r.s - r.hd - 0.2;

// From the second time round each fight borrows from the next boss and the rows come quicker. Never under 1.08 s apart, so every warning keeps its time.
const EXTRA = [['drop_noodles', 'pot_lid'], ['barrel_sake', 'pot_lid'], ['drop_steam', 'drop_ladle']], quick = loop => loop ? Math.max(0.8, 0.96 - 0.08 * loop) : 1;
const mutate = (B, g, loop) => loop ? B.kinds.map((K, k) => [...K, ...EXTRA[g].slice(0, loop > 1 || k ? 2 : 1)]) : B.kinds;
export const bossGap = (g, loop) => Math.max(1.08, BOSSES[g].gap[2] * quick(loop));
export function bossRows(g, seed, s0, loop = 0) { // the whole fight, worked out at its first step
  const B = BOSSES[g], KS = mutate(B, g, loop), q = quick(loop), s1 = s0 + GAUNTLETS[g].len * TILE, w = worstSpeed(s1), r = new Rng().seed(seed, g + 3 * loop, 0xB055B055), a = s0 + 2 + (WARN.lead + ENTER) * w, b = s1 - (FINISH + 0.2) * w, rows = [];
  for (let s = a; s <= b;) { const phase = Math.min(2, Math.floor(3 * (s - a) / (b - a + 0.01))); rows.push({ s, phase, hd: 0, things: [], safe: 0, state: 0 }); s += Math.max(1.08, B.gap[phase] * q) * w; }
  const last = rows[rows.length - 1], k = rows.length > 1 ? (b - a) / (last.s - a) : 1; let safe = 0;
  rows.forEach((o, i) => {
    o.s = a + (o.s - a) * k; const L = KS[o.phase], pick = () => L[r.int(L.length)], put = (kind, lane) => { o.things.push({ kind, lane, s: o.s }); o.hd = Math.max(o.hd, KINDS[kind].hd); };
    if (o === last && B.last) { put(B.last, 0); o.safe = safe; return; }
    const was = safe; safe = was ? 0 : r.next() < 0.5 ? -1 : 1; o.safe = safe; put(pick(), was); // aimed at where he should be: one lane over is always enough
    if ((o.phase || loop) && r.next() < 0.7 || o.phase > 1) for (let l = -1; l < 2; l++) if (l !== was && l !== safe) put(pick(), l);
    if (o.phase > 1 && r.next() < 0.4) { const easy = L.filter(n => KINDS[n].type === LOW || KINDS[n].type === HIGH); put(easy[r.int(easy.length)], safe); } // all three lanes, but this one can be jumped or slid
  });
  return { rows, a, b, s1 };
}

export class Boss {
  constructor({ add, wipe, on }) { this.add = add; this.wipe = wipe; this.on = on; this.stop(); }
  stop() { this.state = null; this.part = null; this.warn = []; this.rows = []; this.row = null; this.ended = false; }
  start(g, seed, s0, loop = 0) {
    this.stop(); this.g = g; this.B = BOSSES[g]; Object.assign(this, bossRows(g, seed, s0, loop)); this.s0 = s0; this.next = 0;
    this.state = { id: this.B.id, phase: 0, k: 0, t: 0, act: 'enter', actT: 0, lane: 0, s: s0 + this.B.ahead + 25, x: X0[g], lean: 0, done: false, loop }; this.on('bossStart', { id: this.B.id, loop });
  }
  act(a) { this.state.act = a; this.state.actT = 0; }
  toPhase(p) { const S = this.state; while (S.phase < p) this.on('bossPhase', { id: S.id, phase: ++S.phase }); }
  get canBlow() { const S = this.state; return !!S && !this.ended && !this.part && S.act !== 'finish' && S.act !== 'enter'; }
  blow() { // PATHBREAKER: lands after half a second; what is coming next is cleared at once
    if (!this.canBlow) return false; const s = this.now, to = s + Math.max(40, this.speed * 2.5);
    for (const r of this.rows) if (r.state < 2 && r.s < to) r.state = 3;
    this.row = null; this.warn = []; this.act('idle'); this.wipe(s, to); this.part = { id: 'boss', s: this.state.s, t: 0, hit: HIT }; this.on('partStart', { id: 'boss', at: this.state.s }); return true;
  }
  end(clean) { const S = this.state; if (!S || this.ended) return; this.ended = true; this.row = null; this.warn = []; this.toPhase(2); S.k = 1; S.done = true; S.lean = 0; this.act(clean ? 'bow' : 'sulk'); this.on('bossFinish', { id: S.id, clean }); }
  step(dt, s, speed) {
    const S = this.state; if (!S) return; this.now = s; this.speed = speed; S.t += dt; S.actT += dt; const g = this.g, p = this.part;
    if (p) { const was = p.t; p.t += dt; if (was < HIT && p.t >= HIT && !this.ended) { this.act('hurt'); this.on('partHit', { id: 'boss' }); this.on('bossHurt', { id: S.id }); } if (p.t > HIT + HURT) this.part = null; }
    if (this.ended) { S.s += speed * 0.5 * dt; S.x += (ASIDE[g] - S.x) * (1 - Math.exp(-5 * dt)); if (S.actT > BOW) this.stop(); return; }
    S.k = clamp((s - this.s0) / (this.s1 - this.s0), 0, 1); this.toPhase(clamp(Math.floor(3 * (s - this.a) / (this.b - this.a + 0.01)), 0, 2));
    if (S.act === 'enter' && S.actT >= ENTER || S.act === 'strike' && S.actT >= STRIKE || S.act === 'hurt' && S.actT >= HURT) this.act('idle');
    if (this.row && front(this.row) - s <= Math.max(WARN.down * speed, WARN.downMin)) { // it lands
      const r = this.row; this.row = null; this.warn = []; r.state = 2; for (const o of r.things) this.add(o.kind, o.lane, o.s); this.act('strike'); this.on('bossStrike', { id: S.id, lane: S.lane, s: r.s, things: r.things });
    }
    while (this.next < this.rows.length && (this.rows[this.next].state === 3 || front(this.rows[this.next]) - s < WARN.near)) this.rows[this.next++].state = 3; // no time left for a fair warning: not thrown at all
    const n = this.rows[this.next];
    if (!this.row && !p && n && (S.act === 'idle' || S.act === 'strike') && front(n) - s <= Math.max(WARN.lead * speed, WARN.from)) {
      this.next++; this.row = n; n.state = 1; this.warn = n.things; this.toPhase(n.phase); S.lane = n.things[0].lane; this.act('wind'); this.on('bossWind', { id: S.id, lane: S.lane, s: n.s, things: n.things });
    }
    if (!this.row && !n && S.act === 'idle' && this.s1 - s <= FINISH * speed) this.act('finish');
    const lean = S.act === 'wind' ? S.lane * clamp(S.actT / 0.4, 0, 1) : 0; S.lean += (lean - S.lean) * (1 - Math.exp(-10 * dt));
    const come = S.act === 'enter' ? 1 - S.actT / ENTER : 0; S.s = s + this.B.ahead + (g ? 0 : 9 * Math.sin(S.t * 0.6)) + 25 * come * come;
    S.x += ((!g ? X0[0] : S.act === 'finish' ? ease(0, ASIDE[g], 0.4) : S.lane * LANE) - S.x) * (1 - Math.exp(-4 * dt));
  }
}
