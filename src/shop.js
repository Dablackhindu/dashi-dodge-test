// The coin shop. Coins from runs are the only thing it takes: there is no real money anywhere in the game.
// Only colours for the board on his back so far: headbands and petal trails need a model first (see BRIEF.md, E).
import { metaOf } from './missions.js';
export const ITEMS = [
  { id: 'board_plain', slot: 'board', name: 'Plain wood', price: 0, colour: '#ffffff', chip: '#c99a62' },
  { id: 'board_red', slot: 'board', name: 'Red lacquer', price: 150, colour: '#e2553f' },
  { id: 'board_green', slot: 'board', name: 'Young bamboo', price: 250, colour: '#86c46c' },
  { id: 'board_blue', slot: 'board', name: 'Indigo', price: 250, colour: '#6b86d6' },
  { id: 'board_black', slot: 'board', name: 'Charred cedar', price: 400, colour: '#58505c' },
  { id: 'board_gold', slot: 'board', name: 'Gold leaf', price: 900, colour: '#ffcb3d' },
];
export function createShop(save, wear = () => {}) {
  const m = metaOf(save), find = id => ITEMS.find(k => k.id === id), owns = id => find(id)?.price === 0 || !!find(id) && m.owned.includes(id);
  const worn = slot => owns(m.worn[slot]) && find(m.worn[slot]).slot === slot ? m.worn[slot] : ITEMS.find(k => k.slot === slot && !k.price).id;
  const dress = () => { for (const slot of new Set(ITEMS.map(k => k.slot))) wear(find(worn(slot))); };
  return {
    owns, worn, dress, get coins() { return m.coins; },
    list: () => ITEMS.map(k => ({ ...k, owned: owns(k.id), on: worn(k.slot) === k.id })),
    // One press does it all: buys it if he can pay, and puts it on. Returns 'worn', 'bought', 'poor' or ''.
    pick(id) {
      const k = find(id); if (!k) return ''; let said = 'worn';
      if (!owns(id)) { if (m.coins < k.price) return 'poor'; m.coins -= k.price; m.owned.push(id); said = 'bought'; }
      m.worn[k.slot] = id; save.write(); wear(k); return said;
    },
  };
}
// Tints the wood of the board. The colour stays when he ages, since only the pictures change then.
export const wearOn = chef => k => { if (k.slot === 'board') chef?.gear?.swing?.traverse(o => { if (o.isMesh && o.material.name === 'wood') o.material.color.set(k.colour); }); };
