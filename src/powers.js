// Rules for the three new powers, and the new bag of powers. No pictures, no three.js.
// HOOKS
//  plan.js   POWER_BAG -> BAG below (slow, multi and fortune leave; the lucky cat leaves the road and becomes a shrine gift).
//  sim.js    POWER -> POWERS below. const pw = new Powers(); reset(seed): pw.reset(seed, up.dragon)
//            power('spring'): const j = springJump(b.y, deckY, metres to the deck, speed); b.spring(j.height, j.air); wipe the 14 m round the landing.
//            power('twin'): pw.twinOn(b.lane)   power('dragon'): pw.ride()   every step: pw.step(dt, b.lane)
//            strike(): if (pw.riding) smash it; else if (pw.twinSaves()) give way, inv = 0.6, on('twinGone')
//            collect(): coins in lane pw.twinLane count as his while pw.twin > 0; while pw.riding every lane counts, 9 m ahead.
//            stepping onto a high road: if (pw.dragonHere('road')) put pick_dragon 20 m on, up there. Boss beaten with no hit: pw.dragonHere('boss').
//  game.js   draw from pw.twin, pw.twinLane, pw.dragon (seconds left).
export const POWERS = {
  magnet: { t: 8, name: 'Magnet', does: 'Coins fly to you' },
  shield: { t: 0, name: 'Shield', does: 'Blocks one hit' },
  dash: { t: 3, name: 'Dash', does: 'Smash straight through' },
  purge: { t: 2, name: 'Clean sweep', does: 'Clears the path ahead' },
  spring: { t: 0, name: 'Spring', does: 'Throws you up to the high road' },
  twin: { t: 12, name: 'Ink twin', does: 'Runs beside you, grabs coins, takes one hit' },
  dragon: { t: 6, name: 'Noodle dragon', does: 'Ride it. Nothing can touch you' },
};
export const BAG = ['magnet', 'magnet', 'magnet', 'shield', 'shield', 'dash', 'dash', 'purge', 'purge', 'spring', 'spring', 'spring', 'twin', 'twin']; // never the dragon
export const ROAD_CHANCE = 0.25; // of a dragon on each high road, until he has had one
// A small seeded dice: same seed, same throws. Makes nothing per throw.
export class Dice {
  constructor(seed = 1) { this.set(seed); }
  set(seed) { this.a = (Math.imul(seed | 0, 0x9E3779B1) ^ 0x5F356495) | 0; return this; }
  next() { let t = this.a = (this.a + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
}
// The throw that comes down on a deck that is `far` metres on. No deck in reach (deckY <= y): a plain high hop.
const jump = { height: 0, air: 0 };
export function springJump(y, deckY, far, speed) {
  if (!(deckY > y)) { jump.height = 4; jump.air = 1.3; return jump; }
const up = deckY - y, h = up + Math.max(1.2, up * 0.25), down = 0.5 * (1 + Math.sqrt(1 - up / h)); // the part of the arc flown when it meets the deck coming down
  jump.height = h; jump.air = Math.min(2, Math.max(1, far / Math.max(1, speed) / down)); return jump;
}
export class Powers {
  constructor() { this.dice = new Dice(); this.reset(1); }
  reset(seed, more = 0) { this.dice.set(seed ^ 0x3D7A); this.more = more; this.twin = this.dragon = 0; this.twinLane = 0; this.offered = false; }
  get riding() { return this.dragon > 0; }
  twinOn(lane) { this.twin = POWERS.twin.t; this.step(0, lane); }
  ride() { this.dragon = POWERS.dragon.t + this.more; }
  step(dt, lane) { if (this.twin > 0) this.twin = Math.max(0, this.twin - dt); if (this.dragon > 0) this.dragon = Math.max(0, this.dragon - dt); this.twinLane = lane === 0 ? (this.twinLane || 1) : 0; } // always the lane next to his
  twinSaves() { if (!(this.twin > 0)) return false; this.twin = 0; return true; }
  dragonHere(where) { // once a run: a boss beaten clean always brings it, a high road sometimes, the ground never
    if (this.offered || where !== 'boss' && where !== 'road') return false;
    if (where === 'road' && this.dice.next() >= ROAD_CHANCE) return false;
    return this.offered = true;
  }
}
