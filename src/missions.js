// Coins kept between runs, three missions at a time, and the full bento bonus. All of it sits in save.data.meta, so an old save simply starts with an empty purse.
import { bus as theBus } from './bus.js';
export const BENTO = ['nigiri', 'maki', 'tempura', 'tuna'], BENTO_PAYS = 50;
// on: bus event. need: how many. run: must happen in one run. food: only offered once food is in the game.
export const MISSIONS = [
  { id: 'coins60', text: 'Pick up 60 coins in one run', on: 'coin', need: 60, run: 1, pays: 40 },
  { id: 'near5', text: 'Five close calls in one run', on: 'near', need: 5, run: 1, pays: 60 },
  { id: 'dist500', text: 'Run 500 metres in one go', on: 'far', need: 500, run: 1, pays: 60 },
  { id: 'power3', text: 'Pick up three powers', on: 'power', need: 3, pays: 40 },
  { id: 'jump60', text: 'Jump 60 times', on: 'jump', need: 60, pays: 40 },
  { id: 'streak1', text: 'Five close calls in a row', on: 'streak', need: 1, pays: 100 },
  { id: 'bento1', text: 'Fill a bento', on: 'bento', need: 1, pays: 80, food: 1 },
  { id: 'coins300', text: 'Pick up 300 coins', on: 'coin', need: 300, pays: 80 },
  { id: 'gaunt1', text: 'Clear a gauntlet untouched', on: 'gauntletClear', need: 1, pays: 120 },
  { id: 'slide40', text: 'Slide 40 times', on: 'slide', need: 40, pays: 40 },
  { id: 'bell1', text: 'Use Pathbreaker', on: 'event', need: 1, pays: 80 },
  { id: 'dist1200', text: 'Run 1,200 metres in one go', on: 'far', need: 1200, run: 1, pays: 150 },
  { id: 'near25', text: '25 close calls', on: 'near', need: 25, pays: 120 },
  { id: 'coins150', text: 'Pick up 150 coins in one run', on: 'coin', need: 150, run: 1, pays: 100 },
];
const BY = Object.fromEntries(MISSIONS.map(m => [m.id, m])), whole = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
// Reads the new part of the save, filling in or mending whatever is missing. Nothing older is touched.
export function metaOf(save) {
  let m = save.data.meta; if (!m || typeof m !== 'object' || Array.isArray(m)) m = save.data.meta = {};
  m.coins = whole(m.coins); m.next = whole(m.next); if (!Array.isArray(m.owned)) m.owned = []; if (!m.worn || typeof m.worn !== 'object') m.worn = {};
  if (typeof m.music !== 'boolean') m.music = true; if (typeof m.calm !== 'boolean') m.calm = false;
  const seen = new Set(); m.missions = (Array.isArray(m.missions) ? m.missions : []).filter(a => a && BY[a.id] && !seen.has(a.id) && seen.add(a.id)).slice(0, 3).map(a => ({ id: a.id, n: Math.min(whole(a.n), BY[a.id].need), done: !!a.done }));
  return m;
}
export function createMissions(save, { bus = theBus, food = false } = {}) {
  const m = metaOf(save); let running = false, box = new Set();
  const say = (type, d, more) => bus.dispatchEvent(new CustomEvent(type, { detail: { x: d.x || 0, y: d.y || 0, s: d.s || 0, ...more } }));
  // done ones make room for the next in the list; a run-long count starts again
  const deal = () => {
    m.missions = m.missions.filter(a => !a.done && (food || !BY[a.id].food)); for (const a of m.missions) if (BY[a.id].run) a.n = 0;
    while (m.missions.length < 3) { const k = MISSIONS[m.next++ % MISSIONS.length]; if ((k.food && !food) || m.missions.some(a => a.id === k.id)) continue; m.missions.push({ id: k.id, n: 0, done: false }); }
  };
  const count = (on, n, d, set) => {
    if (!running) return;
    for (const a of m.missions) { const k = BY[a.id]; if (k.on !== on || a.done) continue; a.n = Math.min(k.need, set ? Math.max(a.n, Math.floor(n)) : a.n + n); if (a.n >= k.need) { a.done = true; m.coins += k.pays; save.write(); say('mission', d, { id: k.id, text: k.text, pays: k.pays }); } }
  };
  for (const on of new Set(MISSIONS.map(k => k.on))) if (on !== 'far' && on !== 'bento') bus.addEventListener(on, e => { const d = e.detail || {}; count(on, on === 'coin' && d.n > 0 ? d.n : 1, d); });
  for (const on of ['step', 'jump', 'land', 'coin', 'grace']) bus.addEventListener(on, e => { const d = e.detail || {}; if (d.s > 0) count('far', d.s, d, true); });
  bus.addEventListener('food', e => { const d = e.detail || {}, k = String(d.kind || '').replace(/^food_/, ''); if (!running || !BENTO.includes(k)) return; box.add(k); if (box.size < BENTO.length) return; box = new Set(); m.coins += BENTO_PAYS; save.write(); say('bento', d, { n: BENTO_PAYS }); count('bento', 1, d); });
  bus.addEventListener('restart', () => { deal(); box = new Set(); running = true; save.write(); });
  deal(); save.write();
  return {
    get coins() { return m.coins; }, get box() { return [...box]; },
    // Call once when the run is over: what he carried goes in the purse. A second call for the same run pays nothing.
    bank(coins) { if (!running) return 0; running = false; const n = whole(coins); m.coins += n; save.write(); return n; },
    // Left for the title half way: counting stops, nothing is banked.
    stop() { running = false; save.write(); },
    list: () => m.missions.map(a => ({ ...BY[a.id], n: a.n, done: a.done })),
  };
}
