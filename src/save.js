// Best scores, skills learned for good, and settings, kept in this browser only.
const KEY = 'dashi-dodge-1';
const blank = () => ({ best: 0, bestDist: 0, runs: 0, learned: {}, permanent: [], quality: 'high', picked: false, muted: false, hints: {} });
// First visit only: which picture suits this machine? 'low' for Macs, phones, tablets and chips built into the processor, 'high' for a real graphics card.
export function suits(gpu = '', platform = '', phone = false) {
  if (phone || /mac|iphone|ipad|ipod|android/i.test(platform)) return 'low';
  if (/apple|mali|adreno|powervr|xclipse|videocore|swiftshader|llvmpipe|softpipe|basic render/i.test(gpu)) return 'low';
  if (/intel/i.test(gpu) && !/arc(\(tm\))?\s*(pro\s*)?[ab]\d{2,3}/i.test(gpu)) return 'low';
  if (/radeon(\(tm\))?\s*(rx\s*)?(vega\s*\d*\s*)?(\d{3}m\b|(vega\s*\d*\s*)?graphics)/i.test(gpu)) return 'low';
  return 'high';
}
export function firstPicture() {
  let gpu = ''; try { const c = document.createElement('canvas').getContext('webgl2'), e = c?.getExtension('WEBGL_debug_renderer_info'); gpu = c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : ''; c?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* hidden: go by the platform */ }
  const n = navigator; return suits(gpu, `${n.userAgentData?.platform || ''} ${n.platform || ''} ${n.userAgent || ''}`, !!n.userAgentData?.mobile);
}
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
