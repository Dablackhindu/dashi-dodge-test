// Eight lasting upgrades, three levels each, bought with coins between runs. Never needed to win.
// HOOKS
//  save.js   once after createSave: convertOld(save) (old learned skills become coins; safe to call every time)
//  missions.js  metaOf(save): keep m.up as it is (levels live in save.data.meta.up); the purse is the same meta.coins the shop spends
//  sim.js    reset(): const up = perks(save) handed in by game.js -> cook.reset(seed, up.basket, up.grip), sk.reset(seed, up.friend, up.cat), pw.reset(seed, up.dragon),
//            meter = up.bell; magnet time = 8 + up.magnet; if (up.apron) power('shield') at the start; level 2: again after the first boss; level 3: after every boss
//  game.js   stall lists UPGRADES with levelOf, priceOf, buy(save, id) -> 'ok' | 'noCoins' | 'top' | 'unknown'
// Prices: tools/rules3_test.mjs prints coins a run. A new player's first two runs buy the cheapest; a settled player needs about 40 runs for all 24.
export const UPGRADES = [
  { id: 'basket', name: 'Market basket', price: [250, 430, 620], v: [1, 2, 3], does: v => v === 1 ? 'Start each run with 1 piece of food on your plate.' : `Start each run with ${v} pieces of food on your plate.` },
  { id: 'apron', name: 'Old apron', price: [270, 460, 670], v: [1, 2, 3], does: v => ['', 'Start each run with a shield.', 'Start with a shield. Get another after the first boss.', 'Start with a shield. Get another after every boss.'][v] },
  { id: 'magnet', name: 'Strong magnet', price: [200, 380, 570], v: [2, 4, 6], does: v => `The magnet lasts ${v} seconds longer.` },
  { id: 'grip', name: 'Firm grip', price: [200, 380, 570], v: [1, 2, 3], does: v => v === 1 ? 'The first hit does not cost you any food.' : `The first ${v} hits do not cost you any food.` },
  { id: 'bell', name: 'Loud bell', price: [250, 430, 620], v: [0.15, 0.3, 0.45], does: v => `Start each run with Pathbreaker ${Math.round(v * 100)}% full.` },
  { id: 'friend', name: 'Shrine friend', price: [250, 430, 620], v: [1, 2, 3], does: v => v === 1 ? 'Once a run, a shrine can offer you two new skills.' : `${v} times a run, a shrine can offer you two new skills.` },
  { id: 'cat', name: 'Cat treats', price: [250, 410, 600], v: [0.04, 0.08, 0.12], does: v => `A lucky cat waits at 1 shrine in ${Math.round(1 / (0.04 + v))}.` },
  { id: 'dragon', name: 'Dragon noodles', price: [330, 520, 730], v: [1, 2, 3], does: v => `Ride the dragon ${v} second${v > 1 ? 's' : ''} longer.` },
];
const find = id => UPGRADES.find(u => u.id === id), whole = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const metaIn = save => { const d = save.data; if (!d.meta || typeof d.meta !== 'object' || Array.isArray(d.meta)) d.meta = {}; const m = d.meta; m.coins = whole(m.coins); if (!m.up || typeof m.up !== 'object' || Array.isArray(m.up)) m.up = {}; return m; };
export const levelOf = (save, id) => Math.min(3, whole(metaIn(save).up[id]));
export const priceOf = (save, id) => { const u = find(id), l = levelOf(save, id); return u && l < 3 ? u.price[l] : 0; };
export function buy(save, id) { const u = find(id), m = metaIn(save), l = levelOf(save, id); if (!u) return 'unknown'; if (l >= 3) return 'top'; if (m.coins < u.price[l]) return 'noCoins'; m.coins -= u.price[l]; m.up[id] = l + 1; save.write(); return 'ok'; }
export function perks(save) { const o = {}; for (const u of UPGRADES) { const l = levelOf(save, u.id); o[u.id] = l ? u.v[l - 1] : 0; } return o; }
export const OLD = { kept: 200, once: 20 }; // coins for a skill that had become permanent, and for each time one was learned short of that
export function convertOld(save) {
  const d = save.data, m = metaIn(save), kept = new Set(Array.isArray(d.permanent) ? d.permanent.filter(k => typeof k === 'string') : []); let n = kept.size * OLD.kept;
  if (d.learned && typeof d.learned === 'object') for (const k in d.learned) if (!kept.has(k)) n += Math.min(8, whole(d.learned[k])) * OLD.once;
  d.permanent = []; d.learned = {}; m.coins += n; if (n) save.write(); return n;
}
