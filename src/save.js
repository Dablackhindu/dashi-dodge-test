// Best scores, skills learned for good, and settings, kept in this browser only.
const KEY = 'dashi-dodge-1';
const blank = () => ({ best: 0, bestDist: 0, runs: 0, learned: {}, permanent: [], quality: 'high', muted: false, hints: {} });
export function createSave(store = globalThis.localStorage) {
  let d = blank();
  try { const o = JSON.parse(store.getItem(KEY)); if (o && typeof o === 'object') d = { ...d, ...o }; } catch { /* first visit, or storage is off */ }
  if (!Array.isArray(d.permanent)) d.permanent = [];
  if (!d.learned || typeof d.learned !== 'object') d.learned = {};
  const write = () => { try { store.setItem(KEY, JSON.stringify(d)); } catch { /* private window */ } };
  return {
    data: d, write,
    set(k, v) { d[k] = v; write(); },
    // Learning the same skill enough times makes it permanent. Returns true the moment that happens.
    learn(id, need) { d.learned[id] = (d.learned[id] || 0) + 1; const now = need > 0 && d.learned[id] >= need && !d.permanent.includes(id); if (now) d.permanent.push(id); write(); return now; },
    // Best values only ever go up. Returns the score to beat before this run.
    endRun(score, dist) { const was = d.best; d.runs++; d.best = Math.max(d.best, Math.floor(score)); d.bestDist = Math.max(d.bestDist, Math.floor(dist)); write(); return was; },
  };
}
