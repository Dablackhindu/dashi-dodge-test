// Cooking: three ingredients on the plate become one dish at a shrine. Two or three alike decide the dish; three different make the Festival plate.
// HOOKS
//  sim.js    const cook = new Cook(); reset(seed): cook.reset(seed, up.basket, up.grip). every step: cook.step(dt)
//            eat(kind): if (cook.add(kind.slice(5))) on('plate'), and no coins (nigiri, maki, tempura, tuna, wasabi). Sake and blossom stay as they are.
//            openShrine(): if (cook.full) { const d = cook.cook(); on('dish', d) }
//            coin: n = cook.coin(n, route === 'ravine'); fill(cook.coinFill()) after it.   near miss: 'power' -> give one from BAG, 'dash' -> a dash of NUM.dash seconds and coinsGot += NUM.dashPay; const w = cook.near()
//            strike(), after shield and twin: if (cook.slideSmash(b.sliding)) smash it; else if ((n = cook.payHit(coinsGot)) > 0) { coinsGot -= n; inv = 1; give way, no years }
//            any hit that gets through: const gone = cook.hit(); if (gone) on('plateDrop', gone)
//  game.js   plate from cook.plate (ids, '' = empty); badge from DISHES[cook.dish], cook.left (seconds, 0 = rest of the run)
//  missions.js  replace the bento: count 'dish' events; the mission "Fill a bento" becomes "Cook a dish". BENTO_PAYS goes.
import { Dice } from './powers.js';
export const FOOD = ['nigiri', 'maki', 'tempura', 'tuna', 'wasabi'];
export const DISHES = { // t: seconds, 0 = rest of the run
  golden: { name: 'Golden nigiri', from: 'nigiri', t: 0, does: 'Every 7 coins in a row pay 1 more, up to 3 each' },
  fortune: { name: 'Fortune roll', from: 'maki', t: 0, does: '5 close calls win a power. The first needs just 1' },
  crunch: { name: 'Crunchy tempura', from: 'tempura', t: 60, does: 'Your slide smashes things. Rests 2.5 seconds' },
  heart: { name: 'Tuna feast', from: 'tuna', t: 0, does: '25 coins now. Hits cost coins, not years: 25, then 40' },
  rush: { name: 'Wasabi rush', from: 'wasabi', t: 60, does: 'Close calls set off a dash and pay 8 coins' },
  festival: { name: 'Festival plate', from: '', t: 0, does: '27 coins fill Pathbreaker. Ravine coins pay double' },
};
export const NUM = { row: 7, gap: 2.5, near: 5, nearBoil: 4, slideRest: 2.5, pay: 25, payMore: 15, dashRest: 3, dash: 2, dashPay: 8, fill: 0.0375 }; // rewards, 30 Dec: 10, 8, 4 s, 40 + 20, 5 and 0.025 before. The cards say these numbers
export function dishOf(a, b, c) { const two = a === b || a === c ? a : b === c ? b : ''; if (two) for (const id in DISHES) if (DISHES[id].from === two) return id; return 'festival'; }
export class Cook {
  constructor() { this.dice = new Dice(); this.plate = ['', '', '']; this.reset(1); }
  reset(seed, start = 0, grip = 0) { this.dice.set(seed ^ 0x51C0); this.n = 0; this.plate.fill(''); this.dish = ''; this.left = 0; this.grip = grip; this.clear(); for (let k = 0; k < start && k < 3; k++) this.add(this.any()); this.spare = Math.max(0, start - 3); }
  any() { return FOOD[this.dice.int(5)]; }
  clear() { this.row = this.dish === 'golden' ? NUM.row : 0; this.gap = 0; this.calls = this.dish === 'fortune' ? NUM.near - 1 : 0; /* served hot: the first coin and the first close call already pay */ this.rest = 0; this.price = NUM.pay; }
  get full() { return this.n === 3; }
  add(kind) { // a full plate lets the oldest go, so picking up or leaving food is a choice
    if (!FOOD.includes(kind)) return false;
    if (this.n === 3) { this.plate[0] = this.plate[1]; this.plate[1] = this.plate[2]; this.n = 2; }
    this.plate[this.n++] = kind; return true;
  }
  hit() { if (this.grip > 0 && this.n) { this.grip--; return ''; } if (!this.n) return ''; const k = this.plate[--this.n]; this.plate[this.n] = ''; return k; } // gone for good
  cook() { if (!this.full) return ''; this.dish = dishOf(this.plate[0], this.plate[1], this.plate[2]); this.left = DISHES[this.dish].t; this.n = 0; this.plate.fill(''); this.clear(); for (; this.spare > 0; this.spare--) this.add(this.any()); return this.dish; }
  step(dt) { if (this.rest > 0) this.rest -= dt; if (this.gap > 0 && (this.gap -= dt) <= 0) this.row = 0; if (this.left > 0 && (this.left -= dt) <= 0) { this.left = 0; this.dish = ''; } }
  coin(n, ravine = false) { if (this.dish === 'festival') return ravine ? n * 2 : n; if (this.dish !== 'golden') return n; this.row++; this.gap = NUM.gap; return n * Math.min(3, 1 + Math.floor(this.row / NUM.row)); }
  coinFill() { return this.dish === 'festival' ? NUM.fill : 0; }
  // stage 4: the same dishes as a bonus that is added, not multiplied
  bonus(ravine = false) { if (this.dish === 'festival') return ravine ? 1 : 0; if (this.dish !== 'golden') return 0; this.row++; this.gap = NUM.gap; return Math.min(2, Math.floor(this.row / NUM.row)); }
  near(boil = false) {
    if (this.dish === 'fortune' && ++this.calls >= (boil ? NUM.nearBoil : NUM.near)) { this.calls = 0; return 'power'; }
    if (this.dish === 'rush' && this.rest <= 0) { this.rest = NUM.dashRest; return 'dash'; }
    return '';
  }
  slideSmash(sliding) { if (this.dish !== 'crunch' || !sliding || this.rest > 0) return false; this.rest = NUM.slideRest; return true; }
  payHit(coins) { if (this.dish !== 'heart' || coins < this.price) return 0; const n = this.price; this.price += NUM.payMore; return n; } // each one dearer
}
