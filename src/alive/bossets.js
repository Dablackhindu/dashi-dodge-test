// The settings of the three boss gauntlets: what stands beside the path, the crowd on the shelves, the vapour, and the mood of the light.
// Barrel Run = a brewery hillside. Runaway Kitchen = a market street under lantern strings. The Iron Pot = a cold graveyard of old kitchens whose tools watch.
// Built from pieces the game already has, plus a few plain ones made here. world.js draws the lists; nothing is created during a run.
import * as THREE from 'three';
import { MOOD } from './shared.js';
const TILE = 24, TAU = Math.PI * 2, RING = 32, C = (r, g, b) => new THREE.Color(r, g, b), sides = [-1, 1];
export const RANGE = { barrels: [20, 27], kitchen: [60, 70], pot: [110, 123] }; // tiles, from the contract
// w = the world's light, a = the sky and haze (alive), k = how far to lean towards it, fog = extra haze
const SET = {
  barrels: { k: .55, w: { sun: C(1, .80, .48), hor: C(1.55, 1.08, .60), zen: C(.58, .66, .96), low: C(.66, .52, .32), fog: C(1, .82, .58), si: 7.8, env: .9, lamp: 1.8 }, a: { zen: C(.30, .52, .86), sky: C(1, .86, .62), haze: C(1, .80, .52), glow: C(1.1, .82, .42), sun: C(1, .80, .48) }, night: 0, fog: .0008, vap: { rise: 1.4, x: 11.5, wide: 9, size: 1.5, a: .13, slow: .10, tint: C(1, .80, .50) } },
  kitchen: { k: .68, w: { sun: C(1, .58, .32), hor: C(1.50, .76, .42), zen: C(.56, .38, .52), low: C(.50, .32, .22), fog: C(.95, .55, .36), si: 6.4, env: .9, lamp: 2.6 }, a: { zen: C(.30, .17, .34), sky: C(.95, .47, .27), haze: C(.92, .47, .27), glow: C(1.25, .60, .24), sun: C(1, .55, .28) }, night: .35, fog: .0016, vap: { rise: 5.2, x: 6.7, wide: 1.6, size: .95, a: .55, slow: .26, tint: C(1, .90, .80) } },
  pot: { k: .86, w: { sun: C(.52, .86, .84), hor: C(.30, .54, .50), zen: C(.09, .20, .25), low: C(.10, .17, .15), fog: C(.15, .29, .29), si: 3.4, env: 1.0, lamp: 7 }, a: { zen: C(.015, .05, .075), sky: C(.09, .23, .23), haze: C(.10, .23, .22), glow: C(.20, .42, .34), sun: C(.42, .72, .66) }, night: .95, fog: .0060, vap: { rise: .7, x: 5.7, wide: 6, size: 2.3, a: .42, slow: .09, tint: C(.62, 1.05, .95) } },
};
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- shapes ----------
const picks = new Map();                                            // the colour a small palette picture holds at a point
function pick(map, u, v, out) { let p = picks.get(map); if (!p) { const i = map.image, c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); p = { w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data }; picks.set(map, p); } const f = t => t - Math.floor(t), x = Math.min(p.w - 1, f(u) * p.w | 0), y = Math.min(p.h - 1, (map.flipY ? 1 - f(v) : f(v)) * p.h | 0), o = (y * p.w + x) * 4; return out.setRGB(p.d[o] / 255, p.d[o + 1] / 255, p.d[o + 2] / 255, THREE.SRGBColorSpace); }
// many shapes in one: list of [geometry, colour or null, matrix, palette picture]; with a colour each point is painted, without one the picture's places are kept
export function fuse(list) {
  const P = [], N = [], K = [], T = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color(), paint = !!(list[0][1]);
  for (const [g, col, m, map] of list) { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); if (paint) { map ? pick(map, t.getX(i), t.getY(i), c) : c.copy(col); if (c.r + c.g + c.b > 2.2) c.multiplyScalar(.72); K.push(c.r, c.g, c.b); } else T.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(b + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); paint ? g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)) : g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
export const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export const cyl = (r, h, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);

export function buildSets({ src, kinds, add, dress, glows, bankY, Layout, Kind, group, light, U, FAR, SMALL, levelOf }) {
  // ---- pieces ----
  const iron = C(.17, .175, .18), rust = C(.36, .17, .08), wood = C(.13, .075, .040), pale = C(.36, .23, .11), rope = C(.52, .37, .18), steel = C(.30, .31, .31);
  const plain = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }), { fall: .3 }), metal = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35, side: THREE.DoubleSide }), { fall: .8 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd8583a, emissive: 0xff7a30, emissiveIntensity: .8, roughness: .8 }); paper.name = 'set_glow'; paper.userData.base = .8; glows.push(paper);
  const mine = [], own = (n, parts, cap, cast) => { if (!parts.length) return; add(n, parts, cap, cast); mine.push(kinds[n]); };
  const pull = (file, ok, how) => {                                  // a ready model as few draws as can be: one per material, or one in all when it is only plain colours
    const g = src[file]; if (!g) return []; g.scene.updateMatrixWorld(true); const by = new Map(), all = []; g.scene.traverse(m => { if (!m.isMesh || !ok(m.name)) return; if (how === 'flat') { all.push([m.geometry, m.material.color, m.matrixWorld, m.material.map || null]); return; } if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push([m.geometry, null, m.matrixWorld]); });
    if (how === 'flat') return all.length ? [{ geometry: fuse(all), material: plain }] : []; return [...by].map(([m, l]) => ({ geometry: fuse(l), material: how === 'keep' || /_glow/.test(m.name) ? m : dress(m.clone(), { fall: .5 }) }));
  }, whole = () => true, only = n => m => m === n, lit = n => m => m === n || m === n + '_light';
  const pc = 'platforms_corridor';
  own('set_house', pull(pc, lit('plat_roof'), 'keep'), 110, false); own('set_deck', pull(pc, only('plat_scaffold'), 'keep'), 60, true); own('set_deck_leg', pull(pc, only('plat_scaffold_leg'), 'keep'), 60, false);
  own('set_stall', pull(pc, only('plat_stall'), 'keep'), 40, true); own('set_awning', pull(pc, only('plat_awning'), 'keep'), 60, true); own('set_shelf', pull(pc, only('plat_plank'), 'keep'), 60, true); own('set_shelf_leg', pull(pc, only('plat_plank_leg'), 'keep'), 120, false);
  own('set_barrel', pull('barrel_sake', whole), 110, true); own('set_basket', pull('basket_bamboo', whole), 40, false); own('set_crate', pull('crate_fish', whole), 40, false); own('set_noren', pull('beam_noren', whole), 30, false);
  own('set_flags', pull('sourced/bunting', whole, 'flat'), 60, false); own('set_bowls', pull('sourced/bowls_topple', whole, 'flat'), 60, false); own('set_fish', pull('sourced/fish_rack', whole, 'flat'), 40, false); own('set_umbrella', pull('sourced/umbrella_roll', whole, 'flat'), 40, false);
  { const l = [[lathe([[0, -.9], [.36, -.9], [.47, -.35], [.5, 0], [.47, .35], [.36, .9], [0, .9]], 12), C(.42, .29, .15), at(0, .5, 0, 0, 0, Math.PI / 2)]]; for (const x of [-.6, .6]) l.push([new THREE.TorusGeometry(.45, .05, 5, 12), rope, at(x, .5, 0, 0, Math.PI / 2)]); own('set_barrel_far', [{ geometry: fuse(l), material: plain }], 150, false); }
  const potShape = lathe([[0, 0], [.42, .02], [.78, .18], [1.0, .52], [1.04, .86], [.94, 1.16], [.84, 1.24], [.98, 1.32], [.98, 1.40], [.80, 1.36], [.80, 1.24], [.92, .86], [.70, .30], [0, .16]], 30), lidShape = lathe([[0, .20], [.10, .20], [.12, .12], [.30, .10], [.52, .02], [.56, 0], [.50, -.02], [0, .05]], 22);
  { const l = [[potShape, iron]]; for (const s of sides) l.push([new THREE.TorusGeometry(.17, .045, 7, 14), rust, at(s * 1.06, .98, 0, 0, 0, 0)]); for (let i = 0; i < 3; i++) l.push([cyl(.09, .34, 8, .13), iron, at(Math.cos(i * TAU / 3) * .62, -.05, Math.sin(i * TAU / 3) * .62)]); own('set_pot', [{ geometry: fuse(l), material: metal }], 90, false); }
  { // a drying rack: two posts, a bar, and what hangs from it. Five metres along the path, open to the path side (+x)
    const w = [], m = []; for (const z of [0, -5]) { w.push([cyl(.10, 3.5, 9, .08), wood, at(0, 1.75, z)]); w.push([cyl(.05, 1.5, 7), wood, at(-.42, .62, z, 0, 0, -.62)]); } w.push([cyl(.075, 5.7, 9), wood, at(0, 3.36, -2.5, Math.PI / 2)]); for (const z of [0, -5]) w.push([new THREE.TorusGeometry(.12, .035, 6, 12), rope, at(0, 3.36, z)]);
    const hang = (z, len) => w.push([cyl(.012, len, 5), rope, at(0, 3.3 - len / 2, z)]);
    for (const [z, len, kind, s] of [[-.6, .5, 'lid', 1], [-1.35, .3, 'ladle', 1], [-2.15, .62, 'pot', .36], [-2.95, .34, 'ladle', 1.15], [-3.7, .46, 'lid', 1.25], [-4.45, .36, 'ladle', .9]]) { hang(z, len); const y = 3.3 - len;
      if (kind === 'lid') m.push([lidShape, iron, at(.02, y - .56 * s, z, 0, 0, -Math.PI / 2, s)]); else if (kind === 'pot') m.push([potShape, iron, at(0, y - 1.40 * s, z, 0, 0, 0, s)]); else { w.push([cyl(.022 * s, 1.05 * s, 7), pale, at(0, y - .52 * s, z)]); m.push([lathe([[0, -.14], [.12, -.11], [.19, 0], [.17, 0], [.10, -.08], [0, -.11]], 14), steel, at(.10 * s, y - 1.08 * s, z, 0, 0, 0, s)]); } }
    own('set_rack', [{ geometry: fuse(w), material: plain }, { geometry: fuse(m), material: metal }], 50, true); }
  { // a string of paper lanterns, high over the path from post to post
    const w = [], p = [], H = 6.6, sag = x => H - .95 * (1 - (x / 5.7) ** 2); for (const s of sides) w.push([cyl(.11, H + .2, 9, .08), wood, at(s * 5.7, H / 2, 0)]); for (let i = 0; i < 16; i++) { const a = -5.7 + i * 11.4 / 16, b = a + 11.4 / 16, ya = sag(a), yb = sag(b); w.push([cyl(.018, Math.hypot(b - a, yb - ya) + .02, 5), rope, at((a + b) / 2, (ya + yb) / 2, 0, 0, 0, Math.atan2(yb - ya, b - a) - Math.PI / 2)]); }
    for (let i = 0; i < 7; i++) { const x = -4.5 + i * 1.5, y = sag(x) - .42; p.push([lathe([[0, -.27], [.14, -.27], [.25, -.12], [.27, 0], [.25, .12], [.14, .27], [0, .27]], 14), null, at(x, y, 0)]); for (const e of [-.29, .29]) w.push([cyl(.13, .05, 12), wood, at(x, y + e, 0)]); }
    own('set_string', [{ geometry: fuse(w), material: plain }, { geometry: fuse(p), material: paper }], 40, false); }
  FAR.set_barrel = 'set_barrel_far'; for (const k of ['set_basket', 'set_crate', 'set_bowls', 'set_fish', 'set_noren', 'set_umbrella']) SMALL[k] = 66;

  // ---- what stands on a tile ----
  const green = (L, R, x0, n) => { for (const sd of sides) { for (let k = 0; k < n; k++) { const x = 5.5 + R() * R() * (x0 + 2); L.put('grass', sd * x, bankY(x) - .02, R() * TILE, R() * TAU, .7 + R() * .8); } } };
  const wood2 = (L, R, sd, x0, n, a, b) => { for (let k = 0; k < n; k++) { const x = x0 + R() * 11; L.put(R() < .6 ? a : b, sd * x, bankY(x) - .4, (k + R() * .8) * TILE / n, R() * TAU, 1.35 + R() * .5); } };
  const turned = (sd, s, len) => sd < 0 ? [s, 0] : [s + len, Math.PI];   // a piece that faces +x, put on either side
  const BUILD = {
    barrels(R, L, n) {                                              // left: x -5.5 to -11 stays open grass for the family and the barrels that roll through
      const pile = (sd, x, s, rows) => { const y = bankY(x + 1) + .35; L.put('set_deck', sd * x, y, s); L.put('set_deck_leg', sd * x, y, s); for (let r = 0; r < rows; r++) for (let i = 0; i < rows - r; i++) L.put('set_barrel', sd * x, y + r * .87, s + 2 + (i - (rows - r - 1) / 2) * 1.02, 0, 1, 1, R() * TAU * 0); };
      pile(-1, 13.6, 2 + R() * 2, 3); pile(-1, 13.6, 13 + R() * 3, 3); pile(-1, 18, 8 + R() * 2, 3); if (n % 2) pile(-1, 18, 18.5, 2);
      const [hs, hr] = turned(-1, 1 + R() * 6, 8); L.put('set_house', -23.5, bankY(23) + 4.2, hs, hr, 1.35);
      for (let k = 0; k < 5; k++) { const x = 11.8 + R() * 9, y = bankY(x); L.put('set_barrel', -x, y + .75, k * 4.8 + R() * 2, R() * TAU, 1, 1, 0, Math.PI / 2); } // stood on end
      pile(1, 8.6, 3 + (n % 3) * 5, 3); for (let k = 0; k < 2; k++) L.put('set_barrel', 6.7 + R() * .4, .85, 1 + k * 13 + (n % 3) * 3, R() * TAU, .9, .9, 0, Math.PI / 2);
      for (const s of [6, 8.9, 18]) L.put('set_flags', 6.2, 0, s, Math.PI / 2 + (R() - .5) * .08, 1.1); for (const s of [3, 5.9, 12, 14.9, 21]) L.put('set_flags', -11.6, bankY(11.6) - .1, s, Math.PI / 2, 1.1);
      wood2(L, R, -1, 27, 3, 'tree_blossom_far', 'tree_blossom_far'); wood2(L, R, 1, 12.5, 5, 'tree_blossom_far', 'tree_maple_far'); L.put('tree_blossom', 11.5, bankY(11.5) - .1, 18 - (n % 3) * 4, R() * TAU, 1.3);
      green(L, R, 5, 150); for (let k = 0; k < 6; k++) { const x = 6.6 + R() * 5; L.put('hosta', x, bankY(x), R() * TILE, R() * TAU, .8 + R() * .5); }
    },
    kitchen(R, L, n) {
      for (const sd of sides) {
        for (let k = 0; k < 3; k++) { const s = k * 8 + .2, x = 9.7 + (k + n) % 2 * .5, [a, r] = turned(sd, s, 8); L.put('set_house', sd * x, bankY(9) + 3.35 + ((k * 2 + n) % 3) * .35, a, r, 1); }
        for (let k = 0; k < 3; k++) { const s = 1.4 + k * 8 + (sd > 0 ? 2.2 : 0), y = 1.24; const [a, r] = turned(sd, s, 4.02); L.put('set_stall', sd * 6.75, y, a, r, .67); const what = (k + n + (sd > 0 ? 1 : 0)) % 3;
          for (let e = 0; e < 2; e++) { const [b, q] = turned(sd, s + e * 2.05, 1.95); L.put('set_awning', sd * 6.9, 3.35, b, q, .65, .8); }
          if (what === 0) for (let e = 0; e < 3; e++) L.put('set_bowls', sd * 6.65, y, s + .8 + e * 1.2, r + Math.PI / 2, .62); else if (what === 1) { L.put('set_basket', sd * 6.7, y, s + 1.1, Math.PI / 2, .6); L.put('set_basket', sd * 6.7, y + .60, s + 1.1, Math.PI / 2, .5); L.put('set_basket', sd * 6.7, y, s + 2.9, Math.PI / 2, .62); } else { L.put('set_fish', sd * 6.8, y, s + 1.2, Math.PI / 2, .8); L.put('set_crate', sd * 6.7, y, s + 3, Math.PI / 2, .55); }
          L.put('set_noren', sd * 7.9, .1, s + 5.6, sd * -Math.PI / 2, .95); }
        L.put('set_umbrella', sd * 6.3, 0, 6.4 + (sd > 0 ? 9 : 0), R() * TAU, .72); L.put('set_pot', sd * 6.25, .1, 14.6 - (sd > 0 ? 9 : 0), R() * TAU, .5);
        wood2(L, R, sd, 14, 5, 'tree_maple_far', 'tree_maple_far');
      }
      for (let k = 0; k < 3; k++) L.put('set_string', 0, 0, 3 + k * 8, 0, 1); green(L, R, 1, 40);
    },
    pot(R, L, n) {
      L.crowd = [];
      for (const sd of sides) {
        for (let k = 0; k < 2; k++) { const s = 2 + k * 12 + (sd > 0 ? 6 : 0) + (R() - .5), x = 6.7, y = 1.2; L.put('set_shelf', sd * x, y, s, 0, 1); for (const e of [.4, 3.6]) L.put('set_shelf_leg', sd * x, y, s + e, 0, 1, .7);
          for (let e = 0; e < 3; e++) L.crowd.push({ k: (e + k + n + (sd > 0 ? 1 : 0)) % 3, x: sd * (x - .1), y, s: s + .65 + e * 1.32, sc: .66 + R() * .10, r: R(), yaw: -sd * .5 });
          const [a, r] = turned(sd, s + 4.9, 5); L.put('set_rack', sd * 6.7, bankY(6.7), a, r, 1); L.put('lantern_stone', sd * 6.0, -.01, s + 10.7, R() * .3, 1.05); }
        for (let k = 0; k < 4; k++) { const x = 8.7 + R() * 3.4, sc = .7 + R() * R() * 1.7; L.put('set_pot', sd * (x + 1.4), bankY(x + 1.4) - .25 * sc, 1 + k * 5.8 + R() * 3, R() * TAU, sc, sc, (R() - .5) * .9, (R() - .5) * .8); }
        for (let k = 0; k < 2; k++) L.put('wall_stone', sd * 9.6, bankY(9) - .2, 5 + k * 13 + R() * 3, sd * -Math.PI / 2, .9, .8 + R() * .5);
        for (let k = 0; k < 9; k++) { const x = 11 + (k % 3) * 2.2 + R() * 1.4; L.put(k % 3 ? 'bamboo_clump_far' : 'bamboo_clump', sd * x, bankY(x) - .25, (k + R() * .8) * 2.66, R() * TAU, 1 + R() * .3, .9 + R() * .4); }
        for (let k = 0; k < 6; k++) { const x = 6.3 + R() * 6; L.put('rock_' + (R() * 8 | 0), sd * x, bankY(x) - .1, R() * TILE, R() * TAU, .4 + R() * .9); } wood2(L, R, sd, 18, 3, 'tree_maple_far', 'tree_blossom_far');
      }
      green(L, R, 4, 60);
    },
  };
  const NV = 4, lay = {}; for (const id in BUILD) lay[id] = Array.from({ length: NV }, (_, i) => { const R = rng(i * 4517 + id.length * 97 + 11), L = new Layout(); for (const sd of sides) { const n = (sd < 0) === (i % 2 > 0) ? 'bank_l' : 'bank_r', f = (n === 'bank_l') !== (sd < 0); L.put(n, 0, 0, f ? TILE : 0, f ? Math.PI : 0); } BUILD[id](R, L, i); for (const k in L.l) if (!kinds[k]) delete L.l[k]; return L.done(); });

  // ---- the crowd on the shelves: old tools with one eye. They watch the runner, look round when the pot winds up, and jump when the ladle lands ----
  const crowd = ['pan_hot_old', 'basket_bamboo_old', 'board_knives_old'].map((n, i) => { const p = pull(n, whole); return p.length ? new Kind(group, 'crowd_' + i, p, 40, false) : null; }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(); let jolt = 0, was = '';
  const crowdTick = (dt, st, order) => {
    for (const c of crowd) if (c) c.n = c.h = 0; const b = st.boss, act = b ? b.act : ''; if (act !== was) { if (act === 'strike' || act === 'hurt' || act === 'finish') jolt = 1; was = act; } jolt *= Math.exp(-dt * 1.6); let any = warm > 0;
    if (at0.id === 'pot' || warm > 0) for (let n = 0; n < order.length; n++) { const i = order[n].index, L = of(order[n]); if (!L?.crowd || i * TILE > st.s + 58 || (i + 1) * TILE < st.s - 6) continue; any = true; const lv = levelOf(i);
      for (const c of L.crowd) { const K = crowd[c.k]; if (!K || K.n >= K.cap) continue; const s = i * TILE + c.s, look = b && act === 'wind', tx = (look ? b.x : st.x) - c.x, tz = s - (look ? b.s : st.s), want = Math.atan2(tx, tz); let d = want - c.yaw; d -= Math.round(d / TAU) * TAU; c.yaw += d * (1 - Math.exp(-dt * 7));
        const t = clock * (5.5 + c.r * 3) + c.r * 40, hop = Math.abs(Math.sin(t)) * (.03 + .42 * jolt) * (act === 'bow' ? 2 : 1), sway = Math.sin(t * .5) * (.05 + .12 * jolt); P.set(c.x, lv + c.y + hop, -s); E.set(act === 'bow' ? .45 : 0, c.yaw, sway); M.compose(P, Q.setFromEuler(E), S.setScalar(c.sc)); M.toArray(K.a.array, K.n++ * 16); K.h = K.h + 1.37 + t; } }
    if (warm > 0) for (const c of crowd) if (c && !c.n) hide(c); if (any || crowdOn) for (const c of crowd) c?.done(); crowdOn = any;
  }; let crowdOn = true, clock = 0;

  // ---- vapour beside the path, never over it: brewery dust, kitchen steam, cold ground mist ----
  const vap = (() => {
    const n = 56, R = rng(41), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([(i % 2 ? 1 : -1) * (.001 + R()), R() * 70, .7 + R() * .6, R()], i * 4);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const u = { tScatter: U.tScatter, uTime: U.uTime, uZ: { value: 0 }, uFrom: { value: 0 }, uTo: { value: 0 }, uShape: { value: new THREE.Vector4() }, uSlow: { value: .1 }, uA: { value: 0 }, uCol: { value: new THREE.Color() } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `attribute vec4 aA; uniform float uTime,uZ,uFrom,uTo,uSlow; uniform vec4 uShape; varying vec2 vU; varying float vK,vN; void main(){ float s=uZ-6.+mod(aA.y-uZ,70.), t=fract(uTime*uSlow*(.8+.5*aA.w)+aA.w*7.), x=uShape.x+abs(aA.x)*uShape.y; vU=position.xy; vN=aA.w*9.;
        vK=smoothstep(0.,.15,t)*(1.-smoothstep(.45,1.,t))*step(uFrom,s)*step(s,uTo)*smoothstep(3.,9.,s-uZ+6.)*(1.-smoothstep(46.,63.,s-uZ)); float side=sign(aA.x); vec3 transformed=vec3(side*(x+.5*sin(uTime*.4+aA.w*30.)*t),.3+t*uShape.z,-s); float r=vK<=0.?0.:uShape.w*aA.z*(.5+1.1*t);
        #include <project_vertex>
        gl_Position+=projectionMatrix*vec4(position.x*r,position.y*r*(uShape.z<1.?.42:1.),0.,0.); }`,
      fragmentShader: `uniform sampler2D tScatter; uniform vec3 uCol; uniform float uA; varying vec2 vU; varying float vK,vN; void main(){ float d=dot(vU,vU); if(d>1.) discard; float n=texture2D(tScatter,vU*.13+vN).b; float a=(1.-smoothstep(0.,1.,d+n*.6-.2))*vK*uA; gl_FragColor=vec4(uCol*(.85+.2*vU.y),a); }` })); m.frustumCulled = false; m.renderOrder = 5; m.name = 'boss_vapour'; group.add(m); return { m, u };
  })();

  // ---- which tiles are dressed, and how far the light has turned ----
  const at0 = { id: '', from: 0, to: -1 }; let warm = 9, seen = '', live = false, dirty = true;
  const hide = K => { const d = K.a.array, o = K.n++ * 16; d.fill(0, o, o + 16); d[o] = d[o + 5] = d[o + 10] = .01; d[o + 13] = -80; d[o + 15] = 1; K.h = -1; };
  // while the loading screen is up, all three settings stand in view in turn: the graphics card builds a picture only when it is really drawn (the stall at 251 m)
  const IDS = Object.keys(BUILD), early = { id: '', from: 0, to: -1 };
  const of = t => warm > 0 ? lay[IDS[warm % 3]][(t.index + warm + 40) % NV] : at0.id && t.index >= at0.from && t.index <= at0.to && t.view !== 'side' && t.feature !== 'shrine_small' ? lay[at0.id][(t.index * 7 + 1) % NV] : null;
  return {
    mood: MOOD, of, mine, plain, pull, lay: (id, i) => lay[id][(i * 7 + 1 + NV * 99) % NV], omen(id, from, to) { early.id = id; early.from = from; early.to = to; }, get at() { return at0; }, get warming() { return warm > 0; },
    // dress tiles from..to for this boss. Call it a little early (when the first of them is laid) and the setting is seen coming; without that call it is dressed when the boss starts.
    dress(id, from = RANGE[id]?.[0], to = from + (RANGE[id]?.[1] - RANGE[id]?.[0])) { if (!SET[id]) return false; if (at0.id === id && at0.from === from && at0.to === to) return true; at0.id = id; at0.from = from; at0.to = to; dirty = true; return true; },
    clear() { at0.id = ''; at0.to = -1; seen = ''; dirty = true; MOOD.k = 0; MOOD.id = ''; live = false; },
    warmKinds() { if (warm > 0) for (const K of mine) if (!K.n) hide(K); },
    follow(dt, st) {                                                // returns true when the tiles must be laid again
      clock += dt; if (warm > 0 && --warm === 0) dirty = true; const b = st.boss, i = Math.floor(st.s / TILE);
      if (b && SET[b.id]) { if (seen !== b.id && (at0.id !== b.id || i < at0.from - 1 || i > at0.to)) { const r = RANGE[b.id], on = i >= r[0] - 1 && i < r[1]; this.dress(b.id, on ? r[0] : i, on ? r[1] : i + r[1] - r[0]); } seen = b.id; live = true; if (MOOD.id !== b.id) { MOOD.id = b.id; MOOD.k = Math.min(MOOD.k, .001); MOOD.set = SET[b.id]; } } else { live = false; seen = ''; }
      const S = MOOD.set, want = live ? S.k : 0; if (S) { MOOD.k += Math.sign(want - MOOD.k) * Math.min(Math.abs(want - MOOD.k), dt * S.k / 2.4); } vap.u.uZ.value = st.s;
      if (at0.id && !live && MOOD.k === 0 && i > at0.to + 2) this.clear();
      const pre = early.id && at0.id !== early.id && !b && early.id !== 'barrels', vid = pre && st.s > early.from * TILE - 60 ? early.id : at0.id, a0 = vid === early.id ? Math.min(early.from, vid === at0.id ? at0.from : early.from) : at0.from, a1 = vid === at0.id ? at0.to : early.to, V = vid && SET[vid].vap; vap.m.visible = warm > 0 || !!V && st.s > a0 * TILE - 60 && st.s < a1 * TILE + 30; if (V) { const u = vap.u; u.uFrom.value = a0 * TILE; u.uTo.value = (a1 + 1) * TILE; if (vid === 'kitchen' && vid !== at0.id) u.uShape.value.set(5, 2.6, 3.2, 1.5); else u.uShape.value.set(V.x, V.wide, V.rise, V.size); u.uSlow.value = V.slow; u.uA.value = (vid === 'kitchen' && vid !== at0.id ? .85 : V.a) * (1 + .25 * (b?.phase || 0)); u.uCol.value.copy(light.fog).lerp(V.tint, .55).multiplyScalar(vid === 'pot' ? .5 : .95); }
      const d = dirty; dirty = false; return d;
    },
    crowdTick,
  };
}
