// The coin shop. Coins from runs are the only thing it takes: there is no real money anywhere in the game.
// Boards, headbands and trails change how he looks and nothing else. shape, view, say and sign are for the night stall (stall.js).
import { metaOf } from './missions.js'; import { UPGRADES, levelOf, priceOf, buy } from './upgrades.js';
export const ITEMS = [
  { id: 'board_plain', slot: 'board', name: 'Plain wood', price: 0, colour: '#ffffff', chip: '#c99a62' },
  { id: 'board_red', slot: 'board', name: 'Red lacquer', price: 150, colour: '#e2553f' },
  { id: 'board_green', slot: 'board', name: 'Young bamboo', price: 250, colour: '#86c46c' },
  { id: 'board_blue', slot: 'board', name: 'Indigo', price: 250, colour: '#6b86d6', dye: [.17, .62, 5.2] },
  { id: 'board_black', slot: 'board', name: 'Charred cedar', price: 400, colour: '#58505c' },
  { id: 'board_gold', slot: 'board', name: 'Gold leaf', price: 900, colour: '#ffcb3d' },
  { id: 'headband_none', slot: 'headband', name: 'No headband', price: 0, colour: '#8d838c', shape: 'band', view: 'front', say: 'Just his own hair.' },
  { id: 'headband_a', slot: 'headband', name: 'Red rope band', price: 150, colour: '#d5281c', shape: 'band', view: 'front', say: 'Twisted red cloth. The tails fly as he runs.' },
  { id: 'headband_b', slot: 'headband', name: 'Spotted cotton', price: 250, colour: '#efe6d2', shape: 'band', view: 'front', say: 'Spotted white cotton with blue ends.' },
  { id: 'headband_c', slot: 'headband', name: 'Golden blossom', price: 400, colour: '#e5a81c', shape: 'band', view: 'front', say: 'Festival gold with a white flower.' },
  { id: 'trail_none', slot: 'trail', name: 'No trail', price: 0, colour: '#8d838c', shape: 'charm', sign: 'M9 9l22 22M31 9L9 31', say: 'Nothing follows him but dust.' },
  { id: 'trail_blossom', slot: 'trail', name: 'Blossom trail', price: 250, colour: '#ff9cc0', shape: 'charm', sign: 'M20 4c9 8 11 20 0 32C9 24 11 12 20 4zM20 14v12', say: 'Pink petals curl off his path.' },
  { id: 'trail_maple', slot: 'trail', name: 'Maple trail', price: 400, colour: '#ee6a20', shape: 'charm', sign: 'M20 3l4 9 9-3-3 9 6 5-11 3-5 5-5-5-11-3 6-5-3-9 9 3zM20 24v13', say: 'Red autumn leaves curl off his path.' },
  { id: 'trail_moon', slot: 'trail', name: 'Moonlight trail', price: 900, colour: '#6f9be8', shape: 'charm', sign: 'M25 5a16 16 0 1 0 9 24A14 14 0 0 1 25 5z', say: 'Sparks of moonlight hang where he ran.' },
];
export function createShop(save, wear = () => {}) {
  const m = metaOf(save), find = id => ITEMS.find(k => k.id === id), owns = id => find(id)?.price === 0 || !!find(id) && m.owned.includes(id);
  const worn = slot => owns(m.worn[slot]) && find(m.worn[slot]).slot === slot ? m.worn[slot] : ITEMS.find(k => k.slot === slot && !k.price).id;
  const dress = () => { for (const slot of new Set(ITEMS.map(k => k.slot))) wear(find(worn(slot))); };
  return {
    owns, worn, dress, get coins() { return m.coins; },
    // Lasting upgrades, from the same purse. now / next: what it does at this level and the next one.
    upgrades: () => UPGRADES.map(u => { const level = levelOf(save, u.id), price = priceOf(save, u.id); return { id: u.id, name: u.name, level, price, can: level < 3 && m.coins >= price, now: level ? u.does(u.v[level - 1]) : '', next: level < 3 ? u.does(u.v[level]) : '' }; }),
    buy: id => buy(save, id),
    list: () => ITEMS.map(k => ({ ...k, owned: owns(k.id), on: worn(k.slot) === k.id })),
    // One press does it all: buys it if he can pay, and puts it on. Returns 'worn', 'bought', 'poor' or ''.
    pick(id) {
      const k = find(id); if (!k) return ''; let said = 'worn';
      if (!owns(id)) { if (m.coins < k.price) return 'poor'; m.coins -= k.price; m.owned.push(id); said = 'bought'; }
      m.worn[k.slot] = id; save.write(); wear(k); return said;
    },
  };
}
// dye: orange wood swallows blue, so a blue board needs more blue than a plain colour can hold.
// Tints the wood of the board. The colour stays when he ages, since only the pictures change then.
export const wearOn = chef => k => { if (k.slot === 'board') chef?.gear?.swing?.traverse(o => { if (o.isMesh && o.material.name === 'wood') k.dye ? o.material.color.setRGB(...k.dye) : o.material.color.set(k.colour); }); };
