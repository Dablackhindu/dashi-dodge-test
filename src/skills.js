// Skills: three slots, always on. Three styles of three. Taking one you have raises its level. Three of one style = its special move.
// Each style has one price, paid once however many of its skills you hold.
// HOOKS
//  sim.js    const sk = new Skills(); reset(seed): sk.reset(seed, up.friend, up.cat). every step: sk.step(dt)
//            openShrine(): sk.offer() fills sk.offers; if (sk.gift()) { deaths = 0; on('power', 'cat') }. shrineKey: sk.take(id, slot) ('full' = ask which slot 0-2 to replace); sk.again() = new offers
//            strike(): first if (sk.safe > 0) ignore; after the shield: if (sk.slam(b.fast)) smash it; if (sk.lunch(cook.n)) { cook.hit(); inv = 1; give way, no years }
//            years for a hit = nextCost(deaths) + sk.extraYears. smash(): if (sk.cuts) score += CUT.score * scoreMul(age), fill(CUT.bell). Would it end the run: if (sk.lastHelping()) { age = Math.max(25, age - 5); inv = 2; clear the path } instead of beginGrace
//            hit got through: sk.hit() -> 'clear' = wipe the path, he smashes things while sk.counter > 0
//            near miss: sk.near() -> 'cut' = remove the next thing in his lane and loseCount(1). every smash: sk.smash() -> 'clear' = wipe the path
//            passed(), sliding under a HIGH one: sk.under() -> 'shield'. passed() beside one whose lane he left `lead` seconds before: n = sk.lateMove(lead) -> if (n) coinsGot += n and count it as a near miss
//            coin: n = sk.coin(n, high, b.air) (high = he is on a deck). ground pick-ups: if (!sk.keepsPick(high)) do not lay it (coins are still laid).
//            step onto a high road: sk.climb(). land from one: sk.landed() -> 'clear'. in the air: pull coins from all lanes within sk.airReach metres.
//            sk.step returns 'years' = age - WARM, never under 25.
//  save.js   learn() and `permanent` are no longer used: see convertOld in upgrades.js. Old SKILLS, learnCheck and trade() leave sim.js.
import { Dice } from './powers.js';
export const WARM = 3; // years a Warm bowl takes off. 2 was worth nothing on its own
export const STYLES = {
  blade: { name: 'Blade', price: 'Hits cost 3 more years, but smashes score and fill Pathbreaker', special: 'Thousand cuts', does: 'Every sixth smash clears the path' },
  broth: { name: 'Broth', price: '30% fewer coins', special: 'Last helping', does: 'Once a run, the last hit makes you 5 years younger' },
  wind: { name: 'Wind', price: '30% less loot on the ground', special: 'Sky walk', does: 'Landing from a high road clears the path' },
};
export const SKILLS = { // v: the number at levels 1, 2, 3
  swift: { style: 'blade', name: 'Swift cut', v: [4, 3, 2], does: v => `${v} close calls: cut what is next, next hit costs less` },
  drop: { style: 'blade', name: 'Drop strike', v: [24, 20, 16], does: v => `Slam down to smash. Rests ${v} seconds` },
  counter: { style: 'blade', name: 'Counter', v: [6, 8, 10], does: v => `Now and after a hit: smash ${v} seconds, 150 points each` },
  bowl: { style: 'broth', name: 'Warm bowl', v: [17, 14, 11], does: v => `${v} seconds with no hit: ${WARM} years younger` },
  steam: { style: 'broth', name: 'Steam guard', v: [4, 3, 2], does: v => `A shield now, and one for every ${v} things you slide under` },
  lunch: { style: 'broth', name: 'Packed lunch', v: [45, 40, 35], does: v => `One food now. Food takes a hit for you. Rests ${v} seconds` },
  reach: { style: 'wind', name: 'Long reach', v: [9, 13, 18], does: v => `In the air, coins within ${v} metres come and pay double` },
  cloud: { style: 'wind', name: 'Cloud steps', v: [4.5, 6, 7.5], does: v => `Now, and when you climb: nothing hurts for ${v} seconds` },
  tail: { style: 'wind', name: 'Tail wind', v: [12, 18, 24], does: v => `Late lane change: a close call and ${v} coins` },
};
export const IDS = Object.keys(SKILLS), SLOTS = 3, TOP = 3, KEEP = 0.7, GIFT = 0.04, LATE = 0.4, EXTRA = 3; // EXTRA: years more a hit costs with Blade. 2 let Blade run further than Broth; 3 keeps distance for Broth, and CUT gives Blade the score and the Pathbreakers instead
 // LATE: seconds before the thing he stepped away from
export const FIRST = 6; // seconds to the first Warm bowl after he takes it
export const CUT = { score: 100, bell: 0.3, counter: 50 }; // Blade: what every smash pays, times the score rate of his age, how much of the bell it fills, and what Counter adds to the pay. (Longer Counter seconds, 9, 12, 15, let Blade run as far as Broth)
export const lineOf = (id, level = 1) => SKILLS[id].does(SKILLS[id].v[level - 1]);
export class Skills {
  constructor() { this.dice = new Dice(); this.slots = ['', '', '']; this.lv = {}; this.offers = ['', '']; this.reset(1); }
  reset(seed, friend = 0, cat = 0) { this.dice.set(seed ^ 0x7E11); this.slots.fill(''); this.offers.fill(''); for (const id of IDS) this.lv[id] = 0; this.friend = friend; this.cat = cat; this.calls = this.slides = this.smashes = 0; this.dropRest = this.lunchRest = this.counter = this.safe = this.calm = this.carry = 0; this.helped = false; }
  has(id) { return this.lv[id] > 0; }
  value(id) { return this.lv[id] ? SKILLS[id].v[this.lv[id] - 1] : 0; }
  count(style) { let n = 0; for (let k = 0; k < SLOTS; k++) if (this.slots[k] && SKILLS[this.slots[k]].style === style) n++; return n; }
  get special() { return this.count('blade') === 3 ? 'blade' : this.count('broth') === 3 ? 'broth' : this.count('wind') === 3 ? 'wind' : ''; }
  // Two different offers. Once he has a skill the first offer is always of his main style, so a special move can be planned.
  offer() {
    let main = '', most = 0; for (const s in STYLES) { const n = this.count(s); if (n > most) { most = n; main = s; } }
    this.offers[0] = this.offers[1] = ''; this.offers[0] = this.draw(main); this.offers[1] = this.draw(''); return this.offers;
  }
  draw(style) { // new skills first; when a style is complete, its levels
    for (let pass = 0; pass < 3; pass++) { let n = 0, got = ''; for (const id of IDS) { if (id === this.offers[0] || this.lv[id] >= TOP || pass < 2 && style && SKILLS[id].style !== style || pass === 0 && style && this.has(id)) continue; if (this.dice.int(++n) === 0) got = id; } if (got) return got; } return '';
  }
  again() { if (this.friend <= 0) return false; this.friend--; this.offer(); return true; }
  gift() { return this.dice.next() < GIFT + this.cat; }
  take(id, slot = -1) {
    if (!SKILLS[id]) return 'unknown'; if (this.lv[id] >= TOP) return 'top'; if (this.lv[id]) { this.lv[id]++; return 'level'; }
    let k = this.slots.indexOf(''); if (k < 0) { if (!(slot >= 0 && slot < SLOTS)) return 'full'; k = slot; this.lv[this.slots[k]] = 0; }
    this.slots[k] = id; this.lv[id] = 1; return 'new';
  }
  // Taken or raised at a shrine: its first use is ready at once, so he feels it before the next bend. True = show it (counter, cloud); 'food' = a piece on the plate, 'shield' = a shield
  ready(id) {
    const v = this.value(id); if (id === 'swift') this.calls = v - 1; else if (id === 'steam') { this.slides = 0; return 'shield'; } else if (id === 'drop') this.dropRest = 0; else if (id === 'bowl') this.calm = Math.max(this.calm, v - FIRST);
    else if (id === 'lunch') { this.lunchRest = 0; return 'food'; } else if (id === 'counter') { this.counter = v; return true; } else if (id === 'cloud') { this.safe = v; return true; } return false;
  }
  step(dt) {
    if (this.dropRest > 0) this.dropRest -= dt; if (this.lunchRest > 0) this.lunchRest -= dt; if (this.counter > 0) this.counter -= dt; if (this.safe > 0) this.safe -= dt;
    if (this.lv.bowl && (this.calm += dt) >= this.value('bowl')) { this.calm = 0; return 'years'; } return '';
  }
  // blade
  get extraYears() { return this.count('blade') ? EXTRA : 0; }
  near() { if (this.lv.swift && ++this.calls >= this.value('swift')) { this.calls = 0; return 'cut'; } return ''; }
  slam(fast) { if (!this.lv.drop || !fast || this.dropRest > 0) return false; this.dropRest = this.value('drop'); return true; }
  hit() { this.calm = 0; if (!this.lv.counter) return ''; this.counter = this.value('counter'); return 'clear'; }
  get cuts() { return this.count('blade') > 0; } // his smashes pay CUT
  smash() { if (this.special === 'blade' && ++this.smashes >= 6) { this.smashes = 0; return 'clear'; } return ''; }
  // broth
  under() { if (this.lv.steam && ++this.slides >= this.value('steam')) { this.slides = 0; return 'shield'; } return ''; }
  lunch(food) { if (!this.lv.lunch || !food || this.lunchRest > 0) return false; this.lunchRest = this.value('lunch'); return true; }
  lastHelping() { if (this.helped || this.special !== 'broth') return false; return this.helped = true; }
  // wind
  get airReach() { return this.value('reach'); }
  climb() { if (this.lv.cloud) this.safe = this.value('cloud'); }
  landed() { return this.special === 'wind' ? 'clear' : ''; }
  lateMove(lead) { return lead >= 0 && lead <= LATE ? this.value('tail') : 0; }
  // prices. Whole coins only: the part of a coin is carried on to the next
  coin(n, high = false, air = false) { let k = air && this.lv.reach ? 2 : 1; if (this.count('broth')) k *= KEEP; if (!high && this.count('wind')) k *= KEEP; if (k === 1 || k === 2) return n * k; this.carry += n * k; const g = Math.floor(this.carry + 1e-9); this.carry -= g; return g; }
  keep(n, high = false) { let k = 1; if (this.count('broth')) k *= KEEP; if (!high && this.count('wind')) k *= KEEP; if (k === 1) return n; this.carry += n * k; const g = Math.floor(this.carry + 1e-9); this.carry -= g; return g; } // stage 4: only the prices, the bonuses are added in bets.js
  keepsPick(high = false) { return high || !this.count('wind') || this.dice.next() < KEEP; }
}
