// Stage 4 stakes: Full Boil and the five gambles. Pure rules, seeded, no three.js, nothing allocated while running (events carry one small object).
// Everything here sleeps until sim.bets is true. Set it before sim.start(). Tests: tools/stakes_test.mjs (rules), tools/risk_test.mjs (odds).
// The eight laws (the owner, STAGE4.md) and where they live:
//  1 break-even between beginner and good: the numbers in BETS, measured by risk_test    2 no stake, no bet: can()
//  3 shields, twin, dragon save him, never the bet: knock(), and frozen() stops the metres    4 one at a time: offers() only looks when no bet is on
//  5 a set number a loop, winnings capped: OFFERS and CAP    6 prize and price before he chooses, running past is free: offer(), pass()
//  7 only this run's coins, skills and bell are ever at stake    8 a way back: coins, skills and stands all come round again
import { Dice } from './powers.js'; import { NUM } from './cook.js'; import { TIER_Y } from './tiers.js';
import { GAUNTLETS, KINDS, LANE, TILE, LOOP, SIDE_LEN, wrap, loopAt, gauntletAt, bossGateAt, shrineAt, highStep, highAt, HIGH_ROADS, sideFirst, sideOut, clamp } from './plan.js';
// FULL BOIL. first, each, full: a Pathbreaker pays first + each for every second boiled, up to `full` seconds (20 to 110). reach, wide: coins up to 5 m ahead and one lane away drift to him
// wide is measured: when they came from every lane, never ringing the bell paid as much as ringing it (225 coins a minute against 238, expert). From one lane away: 173 against 207
export const BOIL = { first: 20, each: 2, full: 45, coin: 1, golden: 2, reach: 5, wide: 3.6, dashPay: 10, top: 3, land: 0.25 };
export const BETS = {
  boss: { stake: 50, least: 10, mult: [2, 3, 4], hi: 50 },
  // the owner's page says a lantern "every 200 m or so". CHANGED to 130 m, measured 30 Dec on seeds 92001 on: now that shields and clones no longer save a pot, and with the
  // stands where they are, an average player makes 200 m clean 32% of the time, not 53%. At 200 m nobody average should start (0.65 back for each coin) and a good player stops at x2.
  // early: a lantern may stand this much sooner, so that they come out at 130 m on average
  dust: { stake: 20, len: 130, early: 30, top: 6 },
  blind: { len: 250, from: 1.5, gone: 0.9, food: 32 }, // seconds before it reaches him: starts to fade, is gone. food: metres between two rare pieces
  hunted: { len: 400, first: 4, rest: 3.5, calm: 0.3, close: 0.85 },
  trial: { len: 600, close: 10 },
};
// Where the stands are, by programme tile, the same every loop. at = metres into the tile. The Trial comes once a run; after that its stand is a hunt
export const OFFERS = [{ p: 20, at: 18, id: 'boss' }, { p: 29, at: 14, id: 'hunted' }, { p: 31, at: 14, id: 'dust' }, { p: 48, at: 4, id: 'blind' }, { p: 60, at: 18, id: 'boss' }, { p: 71, at: 16, id: 'trial' }, { p: 97, at: 4, id: 'dust' }, { p: 110, at: 18, id: 'boss' }];
export const SIGN = { up: 62, last: 41, clear: 12, after: 6, wide: 1.25, high: 2.6 }; // metres before the stand: goes up, latest. Clear path before and after it. How near he must pass
export const CAP = 250; // the most coins all bets together can add in one loop
const RARE = ['food_tuna', 'food_wasabi'];
// The boar's charge: seconds, metres ahead of the chef. The same path as KEYS in alive/hunter.js
const KEYS = [[0, -11], [0.4, -9.5], [1.9, 13], [2.5, 15], [6.4, -11]], RUSH = 6.4;
const rush = (t, back) => { for (let i = 1; i < KEYS.length; i++) if (t < KEYS[i][0]) { const a = KEYS[i - 1], b = KEYS[i], k = (t - a[0]) / (b[0] - a[0]), y = i === 1 ? back : a[1], z = i === KEYS.length - 1 ? back : b[1]; return y + (z - y) * k * k * (3 - 2 * k); } return back; };

export class Bets {
  constructor(sim) {
    this.sim = sim; this.dice = new Dice();
    this.boil = { on: false, t: 0, worth: 0, dish: '', calls: 0, rest: 0, spared: false };
    this.bet = { id: '', step: '', s: -1, lane: 0, y: 0, side: false, stake: 0, mult: 1, prize: 0, price: 0, from: 0, to: 0, k: 0, bank: 0, close: 0, lost: 0 };
    this.hunter = { on: false, kind: 'boar', s: 0, x: 0, y: 0, near: 0, hits: 0, burst: { on: false, t: 0, x: 0 } }; this.reset(1);
  }
  reset(seed) { const s = this.sim; this.dice.set(seed ^ 0x2BE7); this.stop(); s.autoBreak = s.noBell = false; this.won = 0; this.loop = 0; this.done = -1; this.tried = false; this.owed = 0; this.landT = 9; this.tick = 0; }
  stop() { this.clear(); const b = this.boil, h = this.hunter; b.on = false; b.t = b.worth = 0; b.dish = ''; h.on = h.burst.on = false; h.near = h.hits = 0; this.veiled = false; }
  clear() { const B = this.bet; B.id = B.step = ''; B.s = -1; B.k = B.bank = B.close = B.stake = 0; B.mult = 1; B.prize = B.price = 0; this.soft = false; }
  is(id) { return this.bet.step === 'on' && this.bet.id === id; }
  get noFill() { return this.sim.noBell || this.is('trial'); }

  // ---- Full Boil ----
  boilStep(dt) {
    const S = this.sim, b = this.boil; if (!b.on) { if (S.meter < 1) return; b.on = true; b.t = b.calls = b.rest = 0; b.spared = false; b.worth = BOIL.first; b.dish = S.cook.dish; S.on('boilStart', b); return; }
    if (S.meter < 1) return this.boilOff('break'); // the bell was rung: whichever thing it broke, he is paid
    b.dish = S.cook.dish; if (b.rest > 0) b.rest -= dt; b.t = Math.min(BOIL.full, b.t + dt * (b.dish === 'festival' ? 2 : 1)); b.worth = Math.floor(BOIL.first + BOIL.each * b.t);
  }
  boilOff(why) { const b = this.boil, worth = b.worth; b.on = false; b.t = b.worth = 0; if (why === 'break') this.sim.coinsGot += worth; this.sim.on('boilEnd', { why, worth }); }
  boilHit() { // a hit that got through empties the bell. Tuna feast spares it once; Thick pot leaves some
    const S = this.sim, b = this.boil; if (!b.on) return; if (b.dish === 'heart' && !b.spared) { b.spared = true; return; } S.meter = S.mode === 'run' ? S.up.pot || 0 : 0; this.boilOff('hit');
  }
  // What one coin pays: bonuses add up, never multiply, three at most
  coin(high, air) { const S = this.sim, b = this.boil; let n = 1 + S.cook.bonus(S.route === 'ravine') + (air && S.sk.lv.reach ? 1 : 0); if (b.on) n += b.dish === 'golden' ? BOIL.golden : BOIL.coin; return S.sk.keep(Math.min(BOIL.top, n), high); }
  drop() { const b = this.boil; if (!b.on || b.dish !== 'crunch' || b.rest > 0 || !(this.sim.b.air && this.sim.b.vy < 0 || this.landT < BOIL.land)) return false; b.rest = NUM.slideRest; return true; } // Crunchy tempura: his landings smash too

  // ---- every step ----
  step(dt) {
    const S = this.sim, B = this.bet; if (S.mode !== 'run') return; this.landT = S.b.landed ? 0 : this.landT + dt; this.boilStep(dt); this.veil(); if (S.journey.loop !== this.loop) { this.loop = S.journey.loop; this.won = 0; }
    if (this.owed > 0 && !S.ev.on && !S.dragon.on && !S.b.leap && !S.waiting && S.inG < 0) { this.owed = 0; S.layDragon(26); }
    if (S.autoBreak && S.brkOn && S.s > S.brk.s - 14) S.selfBreak(BOIL.first);
    if (!B.step) { if (++this.tick % 6 === 0) this.offers(); return; }
    if (B.step === 'offer') { if (S.s >= B.s) this.through() ? this.take() : this.pass(); return; }
    if (this.frozen) { const d = S.s - S.ps; if (B.id === 'boss') this.soft = this.soft || S.b.ride; else if (B.id !== 'blind') { B.from += d; B.to += d; this.last += d; } } // metres nobody could be hit on do not count. The Blindfold has no line to win: it always ends in time for boss 2's stand
    B.k = clamp((S.s - B.from) / (B.to - B.from), 0, 1);
    if (B.id === 'dust') this.dust(); else if (B.id === 'blind') this.blind(); else if (B.id === 'hunted') { this.hunt(dt); if (S.s >= B.to && this.is('hunted')) { this.owed = 1; this.endHunt(true); this.win('dragon'); } } else if (B.id === 'trial' && S.s >= B.to) { if (B.close >= BETS.trial.close) { S.autoBreak = true; this.win('auto'); } else this.lose('bell'); }
  }
  get frozen() { const S = this.sim; return S.b.ride || S.has('dash') || S.quiet > 0; }

  // ---- the stands ----
  offers() {
    const S = this.sim, now = Math.floor(S.s / TILE); for (let i = now; i <= now + 3; i++) { if (i <= this.done) continue; const p = S.prog(i); if (p < 0) continue; const w = wrap(p); for (let k = 0; k < OFFERS.length; k++) { const o = OFFERS[k]; if (o.p !== w) continue; const at = i * TILE + o.at, d = at - S.s; if (d > SIGN.up || d < SIGN.last) continue; const id = o.id === 'trial' && (this.tried || S.noBell) ? 'hunted' : o.id; if (this.can(id, p)) { this.done = i; this.offer(id, p, at); return; } } }
  }
  can(id, p) { const S = this.sim, left = CAP - this.won; if (id === 'boss') return this.bossStake(p) >= BETS.boss.least; if (id === 'dust') return S.coinsGot >= BETS.dust.stake && left >= BETS.dust.stake; if (id === 'hunted') return !!this.best(); if (id === 'trial') return !S.noBell && !this.tried; return true; }
  bossStake(p) { const m = BETS.boss.mult[gauntletAt(p)]; return Math.min(BETS.boss.stake, this.sim.coinsGot, Math.floor((CAP - this.won) / (m - 1))); }
  best() { const k = this.sim.sk; let id = '', n = 0; for (let i = 0; i < k.slots.length; i++) { const q = k.slots[i]; if (q && k.lv[q] > n) { n = k.lv[q]; id = q; } } return id; }
  otherLane() { const l = this.sim.b.lane; return l ? 0 : this.dice.next() < 0.5 ? -1 : 1; } // never the lane he is in: doing nothing always means no
  offer(id, p, at) {
    const S = this.sim, B = this.bet; this.clear(); B.id = id; B.step = 'offer'; B.s = at; B.lane = this.otherLane(); B.y = 0; B.side = false; if (id !== 'boss') S.wipe(at - SIGN.clear, at + SIGN.after);
    if (id === 'boss') { const g = gauntletAt(p); B.stake = B.price = this.bossStake(p); B.mult = BETS.boss.mult[g]; B.prize = B.stake * B.mult; B.from = at - OFFERS[0].at; B.to = B.from + GAUNTLETS[g].len * TILE; }
    else if (id === 'dust') { B.stake = B.price = BETS.dust.stake; B.prize = this.pot(2); } else if (id === 'hunted') { B.price = this.best(); B.prize = 'dragon'; } else if (id === 'blind') { B.prize = 'food'; B.price = 'years'; } else { B.prize = 'auto'; B.price = 'bell'; }
    S.on('betOffer', { id });
  }
  through() { const S = this.sim, B = this.bet, b = S.b; if (b.ride || S.dragon.on) return false; if (B.side) return b.air && b.y - S.stoodY > 0.45; return Math.abs(b.x - B.lane * LANE) < SIGN.wide && Math.abs(b.y - B.y) < SIGN.high; }
  pass() { const id = this.bet.id; this.clear(); this.sim.on('betPass', { id }); }
  take() {
    const S = this.sim, B = this.bet, id = B.id; if (id === 'boss' || id === 'dust') { if (S.coinsGot < B.stake) return this.pass(); S.coinsGot -= B.stake; } if (id === 'hunted') B.price = this.best();
    B.step = 'on'; if (id !== 'boss') { B.from = B.s; B.to = B.s + BETS[id].len; } this.last = B.from; B.s = -1; B.k = 0;
    if (id === 'dust') B.mult = 1; else if (id === 'blind') { this.eaten = 0; this.food = B.from + 14; } else if (id === 'trial') { this.tried = true; if (this.boil.on) this.boilOff('hit'); S.meter = 0; S.asked = false; }
    S.on('betOn', { id, stake: B.stake }); if (id === 'hunted') { const h = this.hunter; h.on = true; h.near = 0; h.hits = 0; this.off = -16; h.s = S.s - 16; h.x = 0; h.y = 0; h.burst.on = false; this.restT = BETS.hunted.first; S.on('hunterStart', h); }
  }
  win(prize) { const B = this.bet, id = B.id, coins = typeof prize === 'number' && id !== 'blind'; if (coins) { this.sim.coinsGot += prize; this.won += Math.max(0, prize - B.stake); } this.clear(); this.sim.on('betWin', { id, prize }); }
  lose(price) { const B = this.bet, id = B.id; if (id === 'trial') { this.sim.noBell = true; this.sim.meter = 0; } this.clear(); B.lost = price; this.sim.on('betLose', { id, price }); }
  // Something reached him. real: it also cost him years; coins, food, a shield or the clone may have paid instead. None of them saves a bet
  knock() { const B = this.bet; if (B.step !== 'on') return; if (B.id === 'hunted') return this.caught(); if (B.id === 'blind') { this.soft = true; return; } this.lose(B.id === 'trial' ? 'bell' : B.stake); }
  bossEnd(clean) { if (!this.is('boss')) return; const B = this.bet; this.win(clean && !this.soft ? B.prize : B.stake); } // still on here = no hit. A clean sweep or a dragon ride won it for him: he only gets his stake back
  close() { if (this.is('trial')) this.bet.close = Math.min(BETS.trial.close, this.bet.close + 1); }
  ate(kind) { if (this.is('blind') && RARE.includes(kind)) this.eaten++; }
  relaid(s) { const B = this.bet; if (B.s < s || !B.step) return; if (B.step === 'offer') { this.done = Math.floor(B.s / TILE) - 1; this.clear(); } else B.s = -1; } // the path from s on is laid again: what stood there comes later

  // ---- Double or Dust: a lantern every 130 m or so ----
  pot(mult) { return Math.min(BETS.dust.stake * mult, BETS.dust.stake + CAP - this.won); }
  dust() {
    const S = this.sim, B = this.bet, D = BETS.dust, b = S.b;
    if (B.s < 0) { const far = Math.max(1, Math.round((S.s + 58 - this.last) / D.len)); B.bank = Math.min(D.top, B.mult + far) - 2; B.prize = this.pot(B.bank + 2); if (S.s + 58 < this.last + D.len - D.early || ++this.tick % 12) return; const s = this.spot(S.s + 58, this.last + D.len); if (s < 0) return; B.s = B.to = s; B.bank = Math.min(D.top, B.mult + Math.max(1, Math.round((s - this.last) / D.len))) - 2; B.prize = this.pot(B.bank + 2); B.side = S.sideOf(Math.floor(s / TILE)) >= 0; B.lane = B.side ? 0 : this.otherLane(); B.y = B.side ? 2.4 : 0; S.wipe(s - SIGN.clear, s + (B.side ? 9 : SIGN.after)); return; }
    { const y = S.stoodY + (B.side ? 2.4 : 0); if (B.s - S.s > S.speed) B.y += clamp(y - B.y, -0.05, 0.05); } // it floats on the level he runs on
    if (S.s < B.s) return; const take = this.through(), n = B.bank + 1; B.mult = B.bank + 2; S.on('betBank', { n, mult: B.mult, coins: B.prize }); if (take || B.mult >= D.top) return this.win(B.prize); this.last = B.from = B.s; B.to = B.s + D.len; B.s = -1; B.k = 0;
  }
  spot(a, want) { let best = -1; for (let s = a; s < a + 66; s += 3) if (this.legal(s) && (best < 0 || Math.abs(s - want) < Math.abs(best - want))) best = s; return best; } // the place nearest to `want` where there is room to choose
  legal(s) { // room to choose: not in a fight, a shrine, a gate, a way up or a turn of the camera
    const S = this.sim, i = Math.floor(s / TILE), p = S.prog(i), at = s - i * TILE; if (i >= S.nextTile || gauntletAt(p) >= 0 || gauntletAt(S.prog(Math.floor((s - 12) / TILE))) >= 0 || shrineAt(p) || bossGateAt(p) >= 0 && at < 5) return false;
    if (S.ev.on && (Math.abs(s - S.ev.s - 8) < 24 || Math.abs(s - S.to * TILE - 8) < 24)) return false; if (S.gate && Math.abs(S.gate.s - s) < 5) return false; const k = highStep(p); if (k === 0 || k > HIGH_ROADS[Math.max(0, highAt(p))].n) return false;
    const a = S.sideOf(i); if (a >= 0) { const L = S.sideLen(a); if (s < sideFirst(a, L) + 8 || s > sideOut(a, L) - 8) return false; const P = S.plats.live; for (let n = 0; n < P.length; n++) { const q = P[n], e = q.s + q.len; if (q.bounce && Math.abs(q.s - s) < 9 || q.tier && (Math.abs(e - s) < 6 || q.y !== q.y1 && s > q.s - 4 && s < e + 4)) return false; } }
    return true;
  }

  // ---- Blindfold ----
  blind() {
    const S = this.sim, B = this.bet; if (S.s >= B.to) { const n = this.eaten; return this.soft ? this.lose('years') : this.win(n); }
    if (this.food < S.s + 70 && this.food < B.to - 4) { this.addFood(this.food); this.food += BETS.blind.food; }
  }
  addFood(s) { const S = this.sim, i = Math.floor(s / TILE), side = S.sideOf(i) >= 0; for (let n = 0; n < 6; n++) { const at = s + n * 2; let ok = true, lane = side ? 0 : (this.dice.int(3) - 1); for (const o of S.obs.live) if (!o.going && !o.tier && Math.abs(o.s - at) < 2.6 + KINDS[o.kind].hd && (o.side || o.wide || o.lane === lane)) ok = false; if (ok) { S.addPick(RARE[this.dice.int(2)], at, lane * LANE, TIER_Y[0] + 0.55); return; } } }
  // How much of each thing is hidden: 0 seen, 1 gone, about 0.9 s before it reaches him
  veil() {
    const S = this.sim, on = this.is('blind'); if (!on && !this.veiled) return; this.veiled = on; const L = S.obs.live, N = BETS.blind, v = Math.max(1, S.speed);
    for (let i = 0; i < L.length; i++) { const o = L[i]; if (!on) { o.veil = 0; continue; } const t = (o.s - KINDS[o.kind].hd - S.s) / v, k = t < -0.3 ? 0 : clamp((N.from - t) / (N.from - N.gone), 0, 1); if (k >= 1 && o.veil < 1 && !o.going) S.on('veiled', { s: o.s, x: o.x, kind: o.kind }); o.veil = k; }
  }

  // ---- Hunted ----
  caught() { const S = this.sim, h = this.hunter; h.hits++; S.on('hunterHit', { n: h.hits }); if (h.hits < 2) { h.near = 1; return; } const id = this.best(), k = S.sk; if (id) { k.lv[id] = 0; k.slots[k.slots.indexOf(id)] = ''; S.on('skillLost', { id }); } this.endHunt(false); this.lose(id); }
  endHunt(won) { const h = this.hunter; h.on = h.burst.on = false; this.sim.on('hunterEnd', { won }); }
  hunt(dt) {
    const S = this.sim, h = this.hunter, q = h.burst, N = BETS.hunted, b = S.b; h.near += ((h.hits ? N.close : N.calm) - h.near) * (1 - Math.exp(-1.2 * dt)); const back = -14 + 9 * h.near;
    if (!q.on) { this.restT -= dt; if (this.restT <= 0 && !S.side && !S.waiting && !S.turn && !S.shrine.open && !b.leap && !S.ev.on && S.inG < 0) { q.on = true; q.t = 0; this.flank = b.lane ? -b.lane : this.dice.next() < 0.5 ? -1 : 1; q.x = this.flank * LANE; S.on('hunterBurst', { s: S.s, x: q.x }); } }
    let off = back; if (q.on) { q.t += dt; off = rush(q.t, back); if (b.lane === this.flank) this.flank = -b.lane; q.x = this.flank * LANE; if (q.t >= RUSH) { q.on = false; this.restT = N.rest + 2 * this.dice.next(); } } // beside him, never in his lane
    if (q.on) this.off = off; else this.off += (off - this.off) * (1 - Math.exp(-8 * dt)); h.s = S.s + this.off; /* a charge follows burstPath exactly */ h.x += ((q.on ? q.x : 0) - h.x) * (1 - Math.exp(-(q.on ? 7 : 2.5) * dt));
    let y = 0; for (let i = 0; i < S.marks.live.length; i++) { const d = Math.abs(S.marks.live[i].s - h.s); if (d < 5) y = Math.max(y, 1.3 * (1 - d * d / 25)); } h.y = y; // over gates and past shrines, never into them
    const L = S.obs.live, front = h.s > S.s; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.going || o.tier || o.type === 4 || Math.abs(o.s - h.s - (front ? 3 : 0)) > 2) continue; /* his snout is 3.5 m ahead of h.s */ if (front ? o.wide || Math.abs(o.x - h.x) > 1.6 || o.lane === b.lane : !(o.passed || o.hit)) continue; o.going = true; S.on('hunterSmash', { s: o.s, x: o.x, y: o.y, kind: o.kind }); }
  }
}
