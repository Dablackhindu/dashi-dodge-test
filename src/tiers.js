// The side-on stretches in three storeys: what stands where. Pure rules, no three.js. Built from the seed, one whole stretch at a time.
// Ground 0, first storey 1.8, second storey 3.6. Each storey stands further back from the camera, so none hides another.
export const TIER_Y = [0, 1.8, 3.6], TIER_X = [0, -2.3, -4.6], NEAR_X = -1.2;
// len = one module, tiers = where it may stand, bounce = springs him to the second storey, ride = carries him up, drop = falls away after a step
export const PLATS = {
  plat_scaffold: { len: 4 }, plat_plank: { len: 4 }, plat_crates: { len: 2 }, plat_terrace: { len: 4 }, plat_roof: { len: 8 }, plat_stall: { len: 6 }, plat_bridge: { len: 8 },
  plat_lift: { len: 2.4, ride: true }, plat_crumble: { len: 4, drop: 0.55 }, plat_awning: { len: 4.5, bounce: true, top: 1.2 }, plat_drum: { len: 3, bounce: true, top: 0.9 },
  plat_cedar: { len: 12 }, plat_canopy: { len: 8 }, plat_bamboo: { len: 4 }, plat_ledge: { len: 5 }, plat_bucket: { len: 1.6, ride: true }, plat_lily: { len: 2.2, sink: 0.4, top: 0.25 },
  plat_ramp: { len: 20 }, plat_high: { len: 3 }, plat_high_lift: { len: 27, ride: true }, plat_high_ramp: { len: 24 }, // ways back to the path, and the rooftops over the path in the behind view
};
export const PAD = 0.6; // a spring catches him this far past each end
export const ROOF = 4.2; // the rooftops of the behind view: tier 3
const SETS = { corridor: { one: ['plat_scaffold', 'plat_terrace', 'plat_stall', 'plat_plank', 'plat_crates', 'plat_bridge'], two: ['plat_roof', 'plat_scaffold', 'plat_bridge', 'plat_plank'], loose: 'plat_crumble', ride: 'plat_lift', spring: ['plat_awning', 'plat_drum'] },
  ravine: { one: ['plat_bamboo', 'plat_ledge'], two: ['plat_bamboo'], loose: 'plat_crumble', ride: 'plat_bucket', spring: [] } };
export const BOUNCE = 4.6; // how high a spring sends him, above the ground
export const RIDE = 4; // a lift's rope is four decks long
// flat = how far a lift stays level before it climbs, so he steps on without a jolt
export const topAt = (p, s) => { const f = p.flat || 0, u = (s - p.s - f) / (p.len - f); return p.y + (p.y1 - p.y) * (u < 0 ? 0 : u > 1 ? 1 : u); };
export const depthAt = (p, s) => { const u = (s - p.s) / p.len; return p.x + (p.x1 - p.x) * (u < 0 ? 0 : u > 1 ? 1 : u); };
const pool = (n, make) => Array.from({ length: n }, make);

export class Stretch {
  constructor() { this.key = ''; this.plat = pool(60, () => ({ kind: '', s: 0, len: 0, x: 0, x1: 0, y: 0, y1: 0, tier: 0, seed: 0, hard: false, ha: 0, hb: 0, back: false, shut: false, hw: 0, flat: 0 })); this.ob = pool(40, () => ({ kind: '', s: 0, tier: 0, by: '' })); this.coin = pool(170, () => ({ s: 0, x: 0, y: 0 })); this.pick = pool(4, () => ({ kind: '', s: 0, x: 0, y: 0 })); this.np = this.no = this.nc = this.nk = 0; }
  put(kind, s, n, tier, y = TIER_Y[tier], y1 = y, x = TIER_X[tier], x1 = x) { if (this.np >= this.plat.length) return null; const p = this.plat[this.np++]; p.kind = kind; p.s = s; p.len = PLATS[kind].len * n; p.tier = tier; p.y = y; p.y1 = y1; p.x = x; p.x1 = x1; p.seed = this.np; p.hard = false; p.ha = p.hb = 0; return p; }
  // on a deck an obstacle stands in the middle of something solid, never over a gap or on loose planks
  thing(kind, s, tier) {
    if (tier) { let best = null, far = 1e9; for (let k = 0; k < this.np; k++) { const p = this.plat[k]; if (p.tier !== tier || p.y !== p.y1 || PLATS[p.kind].drop || p.len < 6) continue; const at = Math.min(Math.max(s, p.s + 2.5), p.s + p.len - 2), d = Math.abs(at - s); if (d < far) { far = d; best = at; } } if (best === null || far > 5) return; s = best; }
    if (this.no < this.ob.length) { const o = this.ob[this.no++]; o.kind = kind; o.s = s; o.tier = tier; o.by = ''; } }
  money(s, y, x) { if (this.nc < this.coin.length) { const c = this.coin[this.nc++]; c.s = s; c.y = y; c.x = x; } }
  line(a, b, tier, step) { for (let s = a; s <= b; s += step) { let ok = true; for (let k = 0; k < this.no; k++) if (this.ob[k].tier === tier && Math.abs(this.ob[k].s - s) < 2.4) ok = false; if (ok) this.money(s, TIER_Y[tier] + 0.55, TIER_X[tier]); } }
  // the end of a deck he may just have run off, less than room metres before s (0 = none): nothing may stand where he comes down
  edge(s, tier, room) { let at = 0; for (let i = 0; i < this.np; i++) { const p = this.plat[i], e = p.s + p.len; if (p.tier !== tier && !(tier === 2 && p.y1 > 3) || e > s || s - e > room) continue; let on = false; for (let k = 0; k < this.np; k++) { const q = this.plat[k]; if (q !== p && !q.hard && Math.abs(q.y - p.y1) < 0.1 && q.s <= e + 0.1 && q.s + q.len > e + 1) on = true; } if (!on && e > at) at = e; } return at; }
  // one storey from a to about b, made of two or three different things with gaps he can jump at his slowest
  storey(r, names, a, b, tier, gap, loose) {
    let s = a, last = '', n = 0; while (b - s >= 4 && n++ < 5) {
      let kind = names[r.int(names.length)]; if (kind === last) kind = names[(names.indexOf(kind) + 1) % names.length]; if (loose && n > 1 && r.next() < 0.45) { kind = loose; loose = ''; }
      const m = PLATS[kind].len, room = b - s; if (m > room) kind = names.find(k => PLATS[k].len <= room) || kind; const want = Math.min(room, 7 + r.next() * 9), c = Math.max(1, Math.floor(want / PLATS[kind].len)); if (PLATS[kind].drop) for (let k = 0; k < c; k++) this.put(kind, s + k * PLATS[kind].len, 1, tier); else this.put(kind, s, c, tier); s += PLATS[kind].len * c; last = kind; this.end = s; if (r.next() < 0.6) s += gap * (0.5 + 0.5 * r.next());
    }
    return this.end;
  }
  // the way down: every second storey ends on a ramp to the path. ha, hb = where this high road starts and ends
  ramp(s, first, ha) { const p = this.put('plat_ramp', s, 1, 2, TIER_Y[2], 0, TIER_X[2], -2); if (!p) return s; for (let k = first; k < this.np; k++) { const q = this.plat[k]; if (q.tier === 2) { q.ha = ha; q.hb = s + p.len; } } for (let q = s + 1.5; q < s + p.len - 1; q += 1.4) this.money(q, topAt(p, q) + 0.55, depthAt(p, q)); return s + p.len; }
  // from, to = the clear part of the stretch; lo, hi = the slowest and fastest he can be going
  build(r, from, to, lo, hi, dens, route, cedar, LOWS, UNDER) {
    this.np = this.no = this.nc = this.nk = 0; const S = SETS[route], stop = to - 0.55 * hi, gap = 0.4 * lo, RAMP = PLATS.plat_ramp.len, room = to - 0.35 * hi - RAMP; let s = from + 0.35 * hi, n = 0, top = 0;
    if (cedar) { // the fallen tree is the way up, and the canopy walk goes on to the end
      this.put('plat_cedar', from, 1, 2, 0, TIER_Y[2], 0, TIER_X[2]); let c = from + 12, end = 0; const way = room - c >= 8, far = way ? Math.min(stop, room) : stop; while (far - c >= 8) { const m = Math.max(1, Math.min(3, Math.floor((far - c) / 8))); this.put('plat_canopy', c, m, 2); const e = c + m * 8; if (m > 2) this.thing(LOWS[r.int(LOWS.length)], c + Math.max(1.15 * hi, m * 5), 2); this.line(c + 1, e - 1, 2, 1.7); end = e; c = e + gap; } if (way && end) this.ramp(end, 1, from);
      s = from + 14 + 0.4 * hi;
    }
    while (stop - s > 1.5 * hi) {
      const m = PLATS[S.ride].len * RIDE; let up = !cedar && r.next() < 0.92; const long = Math.min(stop - s, (up ? 1.2 + 0.4 * r.next() : 2 + 0.9 * r.next()) * hi), a = s, e = this.storey(r, S.one, a, a + long, 1, gap, n ? S.loose : ''); let two = a + 0.75 * hi, twoEnd = 0, down = 0; if (room - e - m < 0.9 * hi) up = false;
      if (e - a > 2.2 * hi) this.thing(LOWS[r.int(LOWS.length)], a + 1.25 * hi, 1);
      if (!cedar) {
        let hop = false; if (S.spring.length && a - 3 > from && r.next() < 0.75) { const k = S.spring[r.int(2)], y = PLATS[k].top, at = Math.max(from, a - PLATS[k].len - 2 + r.next() * 2); this.put(k, at, 1, 0, y, y, NEAR_X, NEAR_X); hop = true; if (!up) two = Math.min(two, at + 0.55 * lo); }
        if (up) { const p = this.put(S.ride, e, RIDE, 1, TIER_Y[1], TIER_Y[2], TIER_X[2], TIER_X[2]); if (p) p.hard = hop && r.next() < 0.5; two = e + m; } // the second storey starts exactly where the lift ends; a hard lift only takes him after a bounce, a dash or two close calls
        else two = Math.max(two, top + gap);
        if (room - Math.max(two, e - 4) > 0.9 * hi) {
          const first = this.np; twoEnd = this.storey(r, S.two, two, Math.min(room, two + (up ? 0.95 + 0.9 * r.next() : 1.7 + r.next()) * hi), 2, gap, S.loose); const L = S.two[S.two.length - 1]; if (twoEnd < e - 4) { const c = Math.ceil((e - 4 - twoEnd) / PLATS[L].len); this.put(L, twoEnd, c, 2); twoEnd += c * PLATS[L].len; } // never ends over the first storey: the ramp would run through it
          if (twoEnd - two > 1.7 * hi) this.thing(LOWS[r.int(LOWS.length)], two + 1.2 * hi, 2); this.line(two + 1.5, twoEnd - 1, 2, 1.7); if (this.nk < 4) { const k = this.pick[this.nk++]; k.kind = this.nk % 2 ? 'rare' : 'power'; k.s = twoEnd - 2; k.y = TIER_Y[2] + 0.55; k.x = TIER_X[2]; }
          top = down = this.ramp(twoEnd, first, two);
        }
      }
      this.line(a + 1.5, e - 1, 1, 3); this.one = e; s = Math.max(e + (1 + 0.6 * r.next()) * hi, down + 0.3 * hi); n++;
      if (route === 'ravine' && s < stop) for (let q = Math.max(e + 0.5 * hi, down + 1); q < s - 3; q += 4.4) this.put('plat_lily', q, 1, 0, 0.25, 0.25, NEAR_X, NEAR_X);
    }
    for (let k = this.no - 1; k >= 0; k--) if (this.ob[k].tier === 1 && this.edge(this.ob[k].s, 2, 0.75 * hi)) { const o = this.ob[k]; this.ob[k] = this.ob[--this.no]; this.ob[this.no] = o; }
    // the ground: something to slide under below a deck, something to jump in the open, or below a deck so that the jump takes him up onto it
    const row = Math.max(9.5, (1.35 - 0.35 * dens) * hi); let last = 0, streak = 0;
    for (let g = from + (cedar ? 12 + hi : 0.2); g < to - 2; g += row * (1 + 0.45 * r.next())) {
      { const e = this.edge(g, 1, 0.75 * hi), f = this.edge(g, 2, 0.9 * hi); let low = 0; for (let k = 0; k < this.np; k++) { const p = this.plat[k]; if (p.kind === 'plat_ramp' && g > p.s + 6 && g < p.s + p.len) low = p.s + p.len + 0.76 * hi; } if (e || f || low) { const to2 = Math.max(e ? e + 0.76 * hi : 0, f ? f + 0.91 * hi : 0, low); if (to2 >= to - 2) break; g = to2; if (this.edge(g, 1, 0.75 * hi)) continue; } }
      let over = false, near = false; for (let k = 0; k < this.np; k++) { const p = this.plat[k]; if (p.y < 1 && p.y1 < 1) { if (Math.abs(p.s + p.len / 2 - g) < p.len / 2 + (PLATS[p.kind].bounce ? 1.4 : 0.6)) near = true; } if (p.tier === 1 && g > p.s - 0.6 * hi && g < p.s + p.len + 0.6 * hi) over = true; } for (let k = 0; k < this.no; k++) if (this.ob[k].tier === 1 && Math.abs(this.ob[k].s - g) < 1.15 * hi) near = true;
      const small = UNDER.length > 0; if (!small && over && near) { g -= row * 0.75; continue; } // nothing low enough to hang under a deck yet
      const jump = !small && over || !near && last !== 1 && r.next() < (over ? 0.4 : 0.8) || !near && streak > 1, kind = jump ? LOWS[r.int(LOWS.length)] : small ? UNDER[r.int(UNDER.length)] : r.next() < 0.5 ? 'beam_noren' : 'pole_bamboo'; streak = jump === (last === 1) ? streak + 1 : 0; last = jump ? 1 : 2; this.thing(kind, g, 0);
      for (let k = jump ? -2 : -1; k <= (jump ? 2 : 1); k++) { const t = k * 0.13; if (!over || !jump) this.money(g + t * lo, jump ? 0.75 + 2.5 * (1 - (t / 0.35) ** 2) : 0.45, 0); }
    }
    return this;
  }
}
