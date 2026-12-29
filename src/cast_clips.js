// Moves for the background characters, as keyed poses. All our own, a few lines each, baked once per character at load.
// A pose is a list of simple numbers (degrees, metres as a share of his height). What is left out comes from the standing pose.
//   hips spine chest neck head: [nod forward, turn to his left, tip to his right]     x y z: hips moved, share of height (y comes on top of feet on the ground)
//   aL aR: arm [up, forward, twist] from the T-pose    eL eR: elbow bend    wL wR: wrist [down, forward]
//   lL lR: leg [forward, out, knee, foot pitch]        tail: [up, side]     lid: 0 open 1 shut    jaw: degrees    ear, hat: degrees back, share up     air: feet off the ground
//   four legs: aL aR are the front legs [forward, out, knee]. Wings: aL aR [up, forward, twist], eL eR fold the outer wing.
// keys: [time, pose, ease in]. ease: s smooth, i starts slow, o ends slow, b overshoots, l straight.
import { STOCK, STOCK_BONES } from './cast_stock.js';
const S = { hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], aL: [-68, 12, 0], aR: [-68, 12, 0], eL: 22, eR: 22, wL: [0, 0], wR: [0, 0], lL: [0, 3, 0, 0], lR: [0, 3, 0, 0], tail: [0, 0], lid: 0.12, jaw: 0, ear: 0, hat: 0, x: 0, y: 0, z: 0, air: 0 };
const Q = { ...S, aL: [0, 0, 0], aR: [0, 0, 0], eL: 0, eR: 0, lL: [0, 0, 0, 0], lR: [0, 0, 0, 0] };
const W = { ...S, aL: [0, 0, 0], aR: [0, 0, 0], eL: 0, eR: 0 };
const both = (a, e, w = [0, 0]) => ({ aL: a, aR: a, eL: e, eR: e, wL: w, wR: w }), legs = (f, o, k) => ({ lL: [f, o, k, 0], lR: [f, o, k, 0] });
const wide = 0, wow = { lid: wide, jaw: 28 };
// ---- shared by everyone on two legs, so a new character always has something sensible to do
const biped = {
  idle: { len: 2.4, loop: 1, look: 0.2, keys: [[0, {}], [1.2, { spine: [3, 0, 2], head: [4, 8, -3], y: -0.012, ...legs(6, 3, 12), tail: [6, 14] }], [2.4, {}]] },
  // double take: glance, back to work, then the whole body jumps round
  spot: { len: 0.8, look: 1, keys: [[0, {}], [0.12, { head: [6, -14, 0], lid: 0.45 }, 'o'], [0.26, { ...legs(24, 6, 48), spine: [14, 0, 0], head: [16, 0, 0], ...both([-50, 20, 0], 70), lid: 0.7 }, 's'], [0.4, { ...wow, air: 0.13, ...legs(-6, 14, 10), spine: [-10, 0, 0], head: [-12, 0, 0], ...both([48, 0, 0], 30), hat: 0.12, ear: -20, tail: [50, 0] }, 'o'], [0.56, { ...wow, ...legs(16, 8, 32), spine: [6, 0, 0], head: [-4, 0, 0], ...both([20, 10, 0], 40), tail: [30, 0] }, 'i'], [0.8, { lid: 0.05, jaw: 8, head: [-4, 0, 6], ...both([-55, 18, 0], 40), tail: [20, 0] }, 'o']] },
  wind: { len: 1.0, look: 0.7, keys: [[0, {}], [0.3, { ...legs(18, 8, 36), spine: [16, 0, 0], ...both([-60, 40, 0], 60) }, 's'], [0.82, { hips: [0, -34, 0], spine: [-12, -20, 0], chest: [-8, -18, 8], head: [6, 50, 0], aR: [62, -48, 0], eR: 76, aL: [18, 60, 0], eL: 12, lL: [36, 6, 20, 0], lR: [-14, 8, 26, 0], jaw: 10, lid: 0.3 }, 's'], [1.0, { hips: [0, -40, 0], spine: [-15, -24, 0], chest: [-10, -20, 8], head: [8, 56, 0], aR: [70, -54, 0], eR: 84, aL: [22, 64, 0], eL: 8, lL: [42, 6, 22, 0], lR: [-14, 8, 30, 0], jaw: 14, lid: 0.35 }, 'o']] },
  throw: { len: 0.6, look: 0.6, keys: [[0, { from: 'wind' }], [0.1, { hips: [4, 24, 0], spine: [16, 16, 0], chest: [12, 20, -6], head: [-6, -30, 0], aR: [34, 78, 0], eR: 8, aL: [-46, -30, 0], eL: 50, lL: [30, 6, 34, 0], lR: [-26, 6, 14, 30], jaw: 30 }, 'i'], [0.26, { hips: [10, 40, 0], spine: [30, 20, 0], chest: [18, 24, -10], head: [-30, -36, 0], aR: [-42, 96, 0], eR: 20, aL: [-30, -60, 0], eL: 40, lL: [34, 6, 48, 0], lR: [-44, 6, 22, 50], jaw: 24 }, 'o'], [0.6, { spine: [10, 8, 0], head: [-10, -6, 0], ...both([-50, 14, 0], 50), ...legs(12, 6, 24), jaw: 6 }, 's']] },
  // dodged: hands to the head, stamp, stamp
  react: { len: 1.2, look: 1, keys: [[0, { head: [-6, 0, 0], ...wow }], [0.2, { ...both([42, 30, -40], 128), spine: [-6, 0, 0], head: [-10, 0, 8], ...wow, tail: [30, 0] }, 'b'], [0.42, { ...both([-64, 6, 0], 30), lL: [60, 6, 86, 10], spine: [16, 0, -6], head: [12, 0, -8], lid: 0.5, jaw: 20 }, 's'], [0.54, { ...both([-72, 0, 0], 10), spine: [22, 0, 4], head: [18, 0, 6], lid: 0.8, jaw: 6, ...legs(16, 6, 32) }, 'i'], [0.76, { ...both([-64, 6, 0], 30), lR: [60, 6, 86, 10], spine: [16, 0, 6], head: [12, 0, 8], lid: 0.5, jaw: 20 }, 's'], [0.88, { ...both([-72, 0, 0], 10), spine: [22, 0, -4], head: [18, 0, -6], lid: 0.8, ...legs(16, 6, 32) }, 'i'], [1.2, { head: [8, 0, 0], lid: 0.4, tail: [-16, 0] }, 's']] },
};
const gait = (len, f, k, lean, bob, arms, extra = {}) => { const P = m => { const g = (l, r) => ({ lL: l, lR: r }), A = arms ? {} : m; return { ...S, ...extra, spine: [lean, 0, 0], head: [-lean * 0.7, 0, 0], ...(A ? {} : {}) , ...g([0, 2, 0, 0], [0, 2, 0, 0]) }; };
  const sw = (s) => arms ? {} : { aL: [-64, -s * f * 0.9, 0], aR: [-64, s * f * 0.9, 0], eL: 50, eR: 50 };
  return { len, loop: 1, look: 0.3, keys: [
    [0, { ...P(), ...sw(1), lL: [f, 2, 6, -14], lR: [-f, 2, 16, 34], hips: [0, -6, 2], y: 0 }, 's'], [len * 0.125, { ...P(), ...sw(0.7), lL: [f * 0.7, 2, 24, 0], lR: [-f * 0.6, 2, k * 0.8, 40], hips: [0, -4, 3], y: -bob }, 's'], [len * 0.25, { ...P(), lL: [0, 2, 8, 0], lR: [f * 0.4, 2, k, 10], y: bob * 0.4 }, 's'], [len * 0.375, { ...P(), ...sw(-0.6), lL: [-f * 0.6, 2, 4, 10], lR: [f * 1.05, 2, k * 0.5, -10], y: bob }, 's'],
    [len * 0.5, { ...P(), ...sw(-1), lR: [f, 2, 6, -14], lL: [-f, 2, 16, 34], hips: [0, 6, -2], y: 0 }, 's'], [len * 0.625, { ...P(), ...sw(-0.7), lR: [f * 0.7, 2, 24, 0], lL: [-f * 0.6, 2, k * 0.8, 40], hips: [0, 4, -3], y: -bob }, 's'], [len * 0.75, { ...P(), lR: [0, 2, 8, 0], lL: [f * 0.4, 2, k, 10], y: bob * 0.4 }, 's'], [len * 0.875, { ...P(), ...sw(0.6), lR: [-f * 0.6, 2, 4, 10], lL: [f * 1.05, 2, k * 0.5, -10], y: bob }, 's'],
    [len, { ...P(), ...sw(1), lL: [f, 2, 6, -14], lR: [-f, 2, 16, 34], hips: [0, -6, 2], y: 0 }, 's']] }; };
export const CLIPS = {
  biped,
  // ---- he stands behind his barrel. Wind: pats it, licks his lips, leans right back with the belly out. Throw: belly bump.
  tanuki: {
    idle: { len: 2.6, loop: 1, look: 0, keys: [[0, { spine: [-6, 0, 0], head: [4, 0, 0], ...both([-48, 62, 0], 78), tail: [44, -12] }], [0.32, { spine: [-8, 0, 0], ...both([-48, 62, 0], 78), aL: [-34, 50, 0], eL: 60, head: [0, 0, 6], tail: [46, 8] }], [0.48, { spine: [-4, 0, 0], ...both([-48, 62, 0], 78), aL: [-52, 66, 0], eL: 84, head: [5, 0, 4], tail: [44, 14] }, 'i'], [0.82, { spine: [-8, 0, 0], ...both([-48, 62, 0], 78), aR: [-34, 50, 0], eR: 60, head: [0, 0, -6], tail: [46, -4] }], [0.98, { spine: [-4, 0, 0], ...both([-48, 62, 0], 78), aR: [-52, 66, 0], eR: 84, head: [5, 0, -4], tail: [44, -14] }, 'i'], [1.6, { spine: [-10, 0, 0], head: [-14, 0, 0], ...both([-46, 56, 0], 74), lid: 0.8, jaw: 16, tail: [50, 0] }], [2.1, { spine: [-10, 0, 0], head: [-12, 0, 4], ...both([-46, 56, 0], 74), lid: 0.9, jaw: 10, tail: [50, 6] }], [2.6, { spine: [-6, 0, 0], head: [4, 0, 0], ...both([-48, 62, 0], 78), tail: [44, -12] }]] },
    wind: { len: 1.0, look: 0.85, keys: [[0, { lid: 0.05, jaw: 8, ...both([-55, 18, 0], 40) }],
      [0.16, { ...legs(26, 10, 54), spine: [22, 0, 0], head: [-14, 0, 0], ...both([-18, 78, 0], 12), jaw: 12, lid: 0.35, tail: [24, -16] }, 'o'], [0.28, { ...legs(20, 10, 44), spine: [14, 0, 0], head: [-10, 0, 8], ...both([-8, 78, 0], 20), jaw: 6, lid: 0.4, tail: [30, 16] }], [0.38, { ...legs(28, 10, 58), spine: [24, 0, 0], head: [-14, 0, -8], ...both([-18, 80, 0], 8), jaw: 12, lid: 0.35, tail: [30, -16] }, 'i'],
      [0.8, { hips: [-16, 0, 0], ...legs(4, 14, 42), z: -0.12, spine: [-24, 0, 0], chest: [-14, 0, 0], head: [30, 0, 0], ...both([34, -34, 0], 46), jaw: 0, lid: 0.45, tail: [34, 0], ear: 24 }, 's'], [1.0, { hips: [-20, 0, 0], ...legs(2, 15, 50), z: -0.15, spine: [-28, 0, 0], chest: [-17, 0, 0], head: [36, 0, 0], ...both([44, -42, 0], 40), jaw: 0, lid: 0.55, tail: [40, 0], ear: 30 }, 'o']] },
    throw: { len: 0.6, look: 0.8, keys: [[0, { from: 'wind' }], [0.1, { hips: [-14, 0, 0], lL: [-24, 8, 4, 34], lR: [-24, 8, 4, 34], z: 0.26, spine: [-16, 0, 0], chest: [2, 0, 0], head: [6, 0, 0], ...both([10, -62, 0], 16), jaw: 34, lid: 0, tail: [30, 0], air: 0.05 }, 'i'], [0.2, { hips: [-8, 0, 0], lL: [-30, 10, 10, 40], lR: [-20, 10, 26, 30], z: 0.3, spine: [4, 0, 0], head: [-14, 0, 0], ...both([30, -20, 0], 20), jaw: 34, lid: 0, tail: [54, 0], air: 0.07 }, 'o'], [0.36, { ...legs(30, 12, 60), z: 0.2, spine: [18, 0, 0], head: [-24, 0, 0], ...both([26, 40, 0], 24), jaw: 20, lid: 0.1, tail: [20, 0] }, 'i'], [0.6, { ...legs(10, 8, 20), z: 0.06, spine: [8, 0, 0], head: [-14, 0, 0], ...both([-24, 62, 0], 70), jaw: 10, lid: 0.05, tail: [26, 10] }, 's']] },
    // hit: a drum roll on his belly
    react_hit: { len: 1.2, look: 0.6, keys: [[0, {}], ...[0, 1, 2, 3, 4].flatMap(i => [[0.14 + i * 0.2, { spine: [-12, 0, 0], head: [-16, 0, i % 2 ? 9 : -9], ...both([-46, 58, 0], 84), [i % 2 ? 'aL' : 'aR']: [-20, 40, 0], jaw: 26, lid: 0.7, y: 0.01, tail: [20, i % 2 ? 24 : -24] }, 's'], [0.22 + i * 0.2, { spine: [-9, 0, 0], head: [-12, 0, i % 2 ? 9 : -9], ...both([-52, 64, 0], 86), jaw: 20, lid: 0.8, ...legs(8, 6, 16), tail: [20, i % 2 ? 24 : -24] }, 'i']]), [1.2, { spine: [-6, 0, 0], head: [-6, 0, 0], jaw: 10 }]] },
  },
  macaque: {
    idle: { len: 2.2, loop: 1, look: 0, keys: [[0, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [6, 0, 0], ...both([-52, 50, 0], 90) }], [0.3, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [10, 12, 14], ...both([-52, 50, 0], 90), aR: [30, 30, 0], eR: 140 }], [0.42, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [10, 12, 18], ...both([-52, 50, 0], 90), aR: [38, 26, 0], eR: 132 }], [0.54, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [10, 12, 14], ...both([-52, 50, 0], 90), aR: [30, 30, 0], eR: 140 }], [0.66, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [10, 12, 18], ...both([-52, 50, 0], 90), aR: [38, 26, 0], eR: 132, lid: 0.6 }], [1.2, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [2, -24, 0], ...both([-52, 50, 0], 90) }], [2.2, { ...legs(70, 20, 120), spine: [20, 0, 0], head: [6, 0, 0], ...both([-52, 50, 0], 90) }]] },
    // beside himself: two hops, both fists shaken over his head, screaming; the trunk and legs are the stock gesture, thrown wider
    react: { len: 1.2, look: 1, keys: [[0, { ...wow, ...both([-20, 40, 0], 70) }], [0.12, { ...wow, ...both([-30, 50, 0], 100), tail: [30, 0] }], [0.26, { ...both([66, 14, 0], 34), jaw: 34, lid: 0, air: 0.16, tail: [54, 0], ear: -20 }, 'o'], [0.36, { aL: [70, 30, 0], eL: 20, aR: [40, 10, 0], eR: 80, jaw: 28, lid: 0.1, air: 0.06, tail: [30, 12] }], [0.46, { aL: [40, 10, 0], eL: 80, aR: [70, 30, 0], eR: 20, jaw: 20, lid: 0.18, tail: [10, -12] }], [0.56, { ...both([20, 40, 0], 90), jaw: 20, lid: 0.18 }], [0.7, { ...both([70, 14, 0], 26), jaw: 34, lid: 0, air: 0.2, tail: [54, 0], ear: -20 }, 'o'], [0.8, { aL: [40, 10, 0], eL: 80, aR: [70, 30, 0], eR: 20, jaw: 28, lid: 0.1, air: 0.07, tail: [30, 12] }], [0.9, { aL: [70, 30, 0], eL: 20, aR: [40, 10, 0], eR: 80, jaw: 24, lid: 0.18, tail: [0, -12] }], [1.2, { ...both([-46, 30, 0], 80), jaw: 24, lid: 0.25, tail: [26, 0] }, 's']] },
    swing: { len: 1.0, loop: 1, look: 0.7, hang: 1, keys: [[0, { ...both([82, 0, 0], 4), hips: [-26, 0, 0], ...legs(20, 6, 50), jaw: 24, lid: 0, tail: [-20, 0] }], [0.25, { ...both([84, 0, 0], 4), hips: [0, 0, 0], ...legs(44, 8, 70), jaw: 18, lid: 0 }], [0.5, { ...both([82, 0, 0], 4), hips: [26, 0, 0], ...legs(60, 14, 30), jaw: 30, lid: 0, tail: [20, 0] }], [0.75, { ...both([84, 0, 0], 4), hips: [0, 0, 0], ...legs(20, 8, 80), jaw: 18, lid: 0 }], [1.0, { ...both([82, 0, 0], 4), hips: [-26, 0, 0], ...legs(20, 6, 50), jaw: 24, lid: 0, tail: [-20, 0] }]] },
  },
  porter: { walk: gait(1.0, 26, 52, 8, 0.012, true, { aR: [58, 34, 0], eR: 96, aL: [40, 46, 0], eL: 70 }), walk_low: gait(1.0, 26, 52, 14, 0.012, true, { aR: [-70, 6, 0], eR: 8, aL: [-70, 6, 0], eL: 8 }) },
  gardener: {
    idle: { len: 2.8, loop: 1, look: 0, keys: [[0, { hips: [0, -14, 0], spine: [22, -10, 0], head: [18, 0, 4], aR: [-30, 60, 0], eR: 40, aL: [-54, 60, 0], eL: 30, lid: 0.75, ...legs(8, 6, 16) }], [0.9, { hips: [0, 16, 0], spine: [26, 14, 0], head: [22, 0, -4], aR: [-34, 84, 0], eR: 20, aL: [-54, 40, 0], eL: 50, lid: 0.9, ...legs(10, 6, 20) }], [1.7, { hips: [0, 0, 0], spine: [30, 0, 0], head: [40, 0, 8], aR: [-32, 66, 0], eR: 36, aL: [-54, 56, 0], eL: 36, lid: 1, ...legs(12, 6, 24) }], [2.1, { hips: [0, -4, 0], spine: [18, 0, 0], head: [6, 0, 0], aR: [-30, 62, 0], eR: 40, aL: [-54, 60, 0], eL: 32, lid: 0.4, ...legs(8, 6, 16) }, 'b'], [2.8, { hips: [0, -14, 0], spine: [22, -10, 0], head: [18, 0, 4], aR: [-30, 60, 0], eR: 40, aL: [-54, 60, 0], eL: 30, lid: 0.75, ...legs(8, 6, 16) }]] },
  },
  // ---- the living pot: a round body on short legs. Runs backwards, so the same legs the other way about
  pot: {},
};
CLIPS.pot = {
  run: (() => { const g = gait(0.6, 34, 74, 4, 0.03, true, { aR: [6, 30, 0], eR: 60, aL: [10, 30, 0], eL: 40, jaw: 10 }); g.keys = g.keys.map(([t, p, e]) => [g.len - t, p, e]).reverse(); g.look = 1; return g; })(),
  wind: { len: 1.0, look: 1, over: 'run', keys: [[0, { aR: [6, 30, 0], eR: 60, aL: [10, 30, 0], eL: 40 }], [0.75, { spine: [-14, -16, 0], aR: [80, -10, 0], eR: 50, aL: [24, 40, 0], eL: 20, jaw: 26, lid: 0, hat: 0.05 }, 's'], [1.0, { spine: [-18, -20, 0], aR: [92, -22, 0], eR: 62, aL: [30, 44, 0], eL: 14, jaw: 34, lid: 0, hat: 0.08 }, 'o']] },
  slam: { len: 0.6, look: 1, over: 'run', keys: [[0, { from: 'wind' }], [0.14, { spine: [30, 10, 0], aR: [-20, 88, 0], eR: 0, aL: [10, -40, 0], eL: 40, jaw: 4, lid: 0.8, hat: 0 }, 'i'], [0.24, { spine: [26, 10, 0], aR: [-14, 86, 0], eR: 6, aL: [14, -40, 0], eL: 40, jaw: 8, lid: 0.6, hat: 0.1 }, 'o'], [0.6, { aR: [6, 30, 0], eR: 60, aL: [10, 30, 0], eL: 40, jaw: 10 }, 's']] },
  spit: { len: 0.6, look: 1, over: 'run', keys: [[0, { from: 'wind' }], [0.1, { spine: [24, 0, 0], ...both([-20, -50, 0], 20), jaw: 60, lid: 0.9, hat: 0.3 }, 'i'], [0.3, { spine: [12, 0, 0], ...both([0, -20, 0], 40), jaw: 44, lid: 0.3, hat: 0.18 }, 'o'], [0.6, { aR: [6, 30, 0], eR: 60, aL: [10, 30, 0], eL: 40, jaw: 10 }, 's']] },
  hurt: { len: 1.0, look: 0.4, over: 'run', keys: [[0, {}], [0.12, { spine: [-30, 14, 10], ...both([60, -10, 0], 30), jaw: 50, lid: 1, hat: 0.35 }, 'o'], [0.4, { spine: [6, -14, -16], ...both([20, 20, 0], 60), jaw: 30, lid: 0.2, hat: 0.1 }, 's'], [0.66, { spine: [-4, 12, 12], ...both([30, 10, 0], 60), jaw: 20, lid: 0.5 }, 's'], [1.0, { aR: [6, 30, 0], eR: 60, aL: [10, 30, 0], eL: 40, jaw: 10 }, 's']] },
  // trips over his own ladle, windmills, sits down hard and slides
  trip: { len: 1.5, look: 0.5, keys: [[0, {}], [0.18, { hips: [-14, 0, 0], ...both([70, -30, 0], 10), lL: [60, 10, 20, 0], lR: [20, 10, 20, 0], jaw: 50, lid: 0, hat: 0.1 }, 'o'], [0.34, { hips: [-26, 0, 6], aL: [80, 30, 0], aR: [-10, -40, 0], eL: 10, eR: 10, lL: [86, 14, 30, -40], lR: [70, 14, 10, -40], jaw: 60, lid: 0, hat: 0.3, air: 0.1 }], [0.52, { hips: [-18, 0, 0], ...legs(96, 24, 6), sit: 1, ...both([-30, -40, 0], 10), jaw: 20, lid: 1, hat: 0.02 }, 'i'], [0.66, { hips: [-10, 0, 0], ...legs(100, 26, 14), sit: 1, y: 0.05, ...both([10, -10, 0], 20), jaw: 40, lid: 0.8, hat: 0.2 }, 'o'], [0.84, { hips: [-14, 0, 0], ...legs(96, 24, 6), sit: 1, ...both([-34, -30, 0], 10), jaw: 10, lid: 0.9, hat: 0 }, 'i'], [1.5, { hips: [-8, 0, 0], head: [0, 0, 12], ...legs(94, 24, 8), sit: 1, ...both([-50, 20, 0], 40), jaw: 14, lid: 0.45 }, 's']] },
  bow: { len: 2.0, look: 0, keys: [[0, { jaw: 6 }], [0.4, { spine: [-6, 0, 0], ...both([-66, 14, 0], 20), lid: 0.2 }, 's'], [0.95, { hips: [34, 0, 0], ...legs(-6, 2, 4), spine: [26, 0, 0], ...both([-74, 34, 0], 14), lid: 1, hat: 0.03 }, 's'], [1.35, { hips: [36, 0, 0], ...legs(-6, 2, 4), spine: [28, 0, 0], ...both([-74, 34, 0], 14), lid: 1, hat: 0.03 }, 's'], [2.0, { spine: [-4, 0, 0], ...both([-30, 40, 0], 60), jaw: 16, lid: 0.3 }, 's']] },
};
CLIPS.tanuki.bow = CLIPS.pot.bow; CLIPS.pot.idle = CLIPS.pot.run; CLIPS.pot.spot = biped.spot;
// ---- four legs
const quad = {
  idle: { len: 2.4, loop: 1, look: 0.1, keys: [[0, { neck: [26, 0, 0], head: [20, 0, 0], tail: [0, 10] }], [0.6, { neck: [32, 8, 0], head: [26, 6, 0], jaw: 10, tail: [0, -14] }], [1.2, { neck: [28, -8, 0], head: [18, -6, 0], tail: [0, 14] }], [1.8, { neck: [34, 0, 0], head: [26, 0, 6], jaw: 10, tail: [0, -10] }], [2.4, { neck: [26, 0, 0], head: [20, 0, 0], tail: [0, 10] }]] },
  spot: { len: 0.8, look: 1, keys: [[0, { neck: [26, 0, 0], head: [20, 0, 0] }], [0.2, { neck: [-26, 0, 0], head: [-8, 0, 0], lid: 0, ear: -20, tail: [60, 0], air: 0.05 }, 'o'], [0.4, { neck: [-18, 0, 0], head: [0, 0, 8], lid: 0, tail: [50, 0] }, 'i'], [0.8, { neck: [-10, 0, 0], head: [4, 0, 0], lid: 0.3, tail: [44, 0] }]] },
  wind: { len: 1.0, look: 0.8, keys: [[0, { neck: [-10, 0, 0] }], ...[0, 1, 2].flatMap(i => [[0.14 + i * 0.26, { hips: [6, 0, 0], neck: [22, 0, 0], head: [16, 0, 0], aR: [44, 0, 70], z: -0.03, tail: [50, 12], lid: 0.45 }, 's'], [0.26 + i * 0.26, { hips: [7, 0, 0], neck: [24, 0, 0], head: [16, 0, 0], aR: [-34, 0, 10], z: -0.05, tail: [50, -12], lid: 0.5 }, 'i']]), [1.0, { hips: [9, 0, 0], neck: [26, 0, 0], head: [10, 0, 0], ...both([26, 4, 46], 0), lL: [-10, 0, 30, 0], lR: [-10, 0, 30, 0], z: -0.1, tail: [60, 0], lid: 0.5 }, 'o']] },
  run: { len: 0.5, loop: 1, look: 0.2, keys: [[0, { hips: [-8, 0, 0], neck: [10, 0, 0], aL: [50, 0, 10], aR: [38, 0, 20], lL: [-46, 0, 10, 0], lR: [-34, 0, 20, 0], air: 0.05, tail: [60, 0], ear: 20 }, 's'], [0.14, { hips: [4, 0, 0], neck: [2, 0, 0], aL: [-10, 0, 6], aR: [-22, 0, 10], lL: [-20, 0, 70, 0], lR: [-4, 0, 80, 0], tail: [40, 0], ear: 10 }, 's'], [0.27, { hips: [9, 0, 0], neck: [-6, 0, 0], aL: [-40, 0, 60], aR: [-30, 0, 80], lL: [36, 0, 20, 0], lR: [48, 0, 12, 0], air: 0.03, tail: [30, 0] }, 's'], [0.39, { hips: [0, 0, 0], neck: [4, 0, 0], aL: [20, 0, 80], aR: [4, 0, 90], lL: [6, 0, 6, 0], lR: [16, 0, 8, 0], tail: [46, 0] }, 's'], [0.5, { hips: [-8, 0, 0], neck: [10, 0, 0], aL: [50, 0, 10], aR: [38, 0, 20], lL: [-46, 0, 10, 0], lR: [-34, 0, 20, 0], air: 0.05, tail: [60, 0], ear: 20 }, 's']] },
  react: { len: 1.2, look: 1, keys: [[0, {}], [0.25, { neck: [-20, 0, 14], head: [-10, 0, 10], lid: 0, tail: [50, 0], ear: -20 }, 'b'], [0.6, { neck: [16, 0, 0], head: [10, 26, 0], lid: 0.6, jaw: 18 }], [0.8, { neck: [16, 0, 0], head: [10, -26, 0], lid: 0.6, jaw: 6 }], [1.2, { neck: [6, 0, 0], head: [6, 0, 0], tail: [10, 0] }]] },
};
quad.throw = quad.run; CLIPS.boar = quad;
// ---- wings, and a fish
const flap = (len, a, b, extra = {}) => ({ len, loop: 1, look: 0.5, keys: [[0, { ...extra, aL: [a, 0, -8], aR: [a, 0, -8], eL: 6, eR: 6, y: -0.05 }], [len * 0.42, { ...extra, aL: [-b, 8, 10], aR: [-b, 8, 10], eL: 4, eR: 4, y: 0.07 }], [len * 0.7, { ...extra, aL: [a * 0.3, -14, 0], aR: [a * 0.3, -14, 0], eL: 46, eR: 46, y: 0.02 }], [len, { ...extra, aL: [a, 0, -8], aR: [a, 0, -8], eL: 6, eR: 6, y: -0.05 }]] });
const perch = { aL: [-34, -58, 0], aR: [-34, -58, 0], eL: 110, eR: 110 };
CLIPS.crow = {
  idle: { len: 2.4, loop: 1, look: 0.2, keys: [[0, perch], [0.3, { ...perch, head: [0, 34, 0] }, 'b'], [0.9, { ...perch, head: [0, 34, 10] }], [1.1, { ...perch, head: [0, -34, 0] }, 'b'], [1.7, { ...perch, head: [26, -10, 0], jaw: 18 }], [2.4, perch]] },
  spot: { len: 0.8, look: 1, keys: [[0, perch], [0.14, { ...perch, spine: [16, 0, 0], head: [10, 0, 0] }, 'o'], [0.3, { aL: [40, -10, 0], aR: [40, -10, 0], eL: 30, eR: 30, spine: [-12, 0, 0], head: [-6, 0, 16], lid: 0, jaw: 34, air: 0.1 }, 'o'], [0.55, { ...perch, head: [0, 0, -16], lid: 0, jaw: 6 }, 'i'], [0.8, { ...perch, head: [4, 0, 10], lid: 0.4 }]] },
  fly: flap(0.5, 52, 34), wind: { ...flap(0.5, 62, 40, { hips: [-24, 0, 0], jaw: 16, lid: 0.3 }), spanOf: 1.0 },
  swoop: { len: 1.0, look: 0.6, keys: [[0, { aL: [40, 0, 0], aR: [40, 0, 0], hips: [20, 0, 0] }], [0.25, { aL: [8, -34, 0], aR: [8, -34, 0], eL: 40, eR: 40, hips: [34, 0, 0], neck: [-20, 0, 0], lid: 0.4 }], [0.6, { aL: [14, -8, 0], aR: [14, -8, 0], eL: 8, eR: 8, lL: [50, 6, 0, 0], lR: [50, 6, 0, 0], jaw: 20 }], [1.0, { aL: [44, 0, 0], aR: [44, 0, 0], hips: [-26, 0, 0], jaw: 30 }]] },
  react: { ...flap(0.4, 58, 38, { head: [0, 0, 14], jaw: 26 }), spanOf: 1.2 },
};
CLIPS.crow.throw = CLIPS.crow.swoop;
const fin = (n, len, a) => ({ len, loop: 1, look: 0, keys: [0, 1, 2, 3, 4].map(i => { const s = [0, 1, 0, -1, 0][i], c = [1, 0, -1, 0, 1][i]; return [len * i / 4, { hips: [0, s * a * 0.3, 0], tail: [0, c * a], head: [0, -c * a * 0.3, 0], aL: [-20 + s * 14, 0, 0], aR: [-20 + s * 14, 0, 0] }]; }) });
CLIPS.koi = { idle: fin(0, 1.2, 26), spot: fin(0, 0.5, 34), wind: fin(0, 0.34, 40), leap: { len: 1.0, look: 0, keys: [[0, { hips: [-52, 0, 0], tail: [0, 40] }], [0.25, { hips: [-34, 0, 14], tail: [16, -44] }], [0.5, { hips: [0, 0, 24], tail: [26, 40], jaw: 30, lid: 0, aL: [40, 0, 0], aR: [40, 0, 0] }], [0.75, { hips: [34, 0, 12], tail: [14, -44], jaw: 16 }], [1.0, { hips: [56, 0, 0], tail: [0, 40] }]] }, react: fin(0, 0.6, 34) };
CLIPS.koi.throw = CLIPS.koi.leap;

// ---- Mixamo stock moves laid over the poses above (cast_stock.js). The poses still drive jaw, lids, hat, ears and tail. arms: 1 keeps the posed arms. out: degrees the arms are held off a wide body.
const USE = {
  porter: { idle: ['hold'], spot: ['startle'], wind: ['hold'], throw: ['hold'], react: ['cross'], walk: ['walk', { arms: 1, pace: 2.52 }], walk_low: ['walk', { arms: 1, pace: 2.52 }] },
  macaque: { idle: ['breathe'], spot: ['startle'], wind: ['windup'], throw: ['throw'], react: ['cross', { gain: 1.45, hop: 1, arms: 1 }] },
  tanuki: { idle: ['breathe', { out: 14 }], spot: ['startle', { out: 8 }], wind: ['brace', { out: 8 }], throw: ['shove', { out: 8 }], react: ['cross', { out: 14 }] },
};
const raw16 = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };
const DATA = {}, stock = n => DATA[n] || (DATA[n] = { ...STOCK[n], q: raw16(STOCK[n].q), p: raw16(STOCK[n].p) }), ARM = /^(arm|fore|hand)/;
// puts the stock turns of frame f into one pose, then stands him on the ground again
function overlay(rig, u, f, out, pos, P) {
  const d = stock(u[0]), o = u[1] || {}, n = STOCK_BONES.length, M = d.p.length / 2 - 1, g = d.loop ? f % M : Math.min(f, M);
  STOCK_BONES.forEach((b, j) => { const i = rig.index[b]; if (i === undefined || o.arms && ARM.test(b)) return; for (let k = 0; k < 4; k++) out[i * 4 + k] = d.q[(g * n + j) * 4 + k] / 32767;
    if (o.gain && !/^(leg|shin|foot|toe|hips)/.test(b)) { const w = Math.min(1, Math.abs(out[i * 4 + 3])), a = Math.acos(w), a2 = Math.min(a * o.gain, 1.45), s = a > 1e-3 ? Math.sin(a2) / Math.sin(a) * (out[i * 4 + 3] < 0 ? -1 : 1) : 1; for (let k = 0; k < 3; k++) out[i * 4 + k] *= s; out[i * 4 + 3] = Math.cos(a2); }   // the same gesture, thrown wider
    if (o.out && b.startsWith('arm')) { const h = (b === 'armL' ? 1 : -1) * o.out * Math.PI / 360, s = Math.sin(h), c = Math.cos(h), [x, y, z, w] = out.slice(i * 4, i * 4 + 4); out[i * 4] = c * x - s * y; out[i * 4 + 1] = c * y + s * x; out[i * 4 + 2] = c * z + s * w; out[i * 4 + 3] = c * w - s * z; } });
  const F = [0, 0, 0, 1]; let low = 9; for (const s of ['legL', 'legR']) low = Math.min(low, footDrop(rig, out, s, F)); const h = rig.rest.hips[1]; pos[0] = d.p[g * 2] / 10000 * h; pos[1] = -low + (o.hop ? P[AT.air] * rig.height : 0); pos[2] = d.p[g * 2 + 1] / 10000 * h;
}

// ---- baking: poses to bone turns, 30 a second
const EASE = { s: k => k * k * (3 - 2 * k), i: k => k * k * k, o: k => 1 - (1 - k) ** 3, l: k => k, b: k => { const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; } };
const KEYS = Object.keys(S).concat('sit'), WIDTH = KEYS.map(k => Array.isArray(S[k]) ? S[k].length : 1), AT = {}; let SUM = 0; KEYS.forEach((k, i) => { AT[k] = SUM; SUM += WIDTH[i]; });
const flat = p => { const o = new Float32Array(SUM); KEYS.forEach(k => { const v = p[k] ?? 0; if (Array.isArray(v)) for (let i = 0; i < v.length; i++) o[AT[k] + i] = v[i]; else o[AT[k]] = v; }); return o; };
// the far parts of the body follow a little later: that is what makes it look like flesh
const LAG = { chest: 0.015, neck: 0.03, head: 0.045, aL: 0.02, aR: 0.02, eL: 0.045, eR: 0.045, wL: 0.07, wR: 0.07, tail: 0.09, ear: 0.08, hat: 0.03 };
const lagOf = new Float32Array(SUM); KEYS.forEach((k, i) => { for (let j = 0; j < WIDTH[i]; j++) lagOf[AT[k] + j] = LAG[k] || 0; });
const D = Math.PI / 180;
function euler(o, i, x, y, z, order) { // degrees to a quaternion
  const cx = Math.cos(x * D / 2), sx = Math.sin(x * D / 2), cy = Math.cos(y * D / 2), sy = Math.sin(y * D / 2), cz = Math.cos(z * D / 2), sz = Math.sin(z * D / 2);
  if (order === 'YZX') { o[i] = sx * cy * cz + cx * sy * sz; o[i + 1] = cx * sy * cz + sx * cy * sz; o[i + 2] = cx * cy * sz - sx * sy * cz; o[i + 3] = cx * cy * cz - sx * sy * sz; } // turn, lift, twist
  else { o[i] = sx * cy * cz + cx * sy * sz; o[i + 1] = cx * sy * cz - sx * cy * sz; o[i + 2] = cx * cy * sz - sx * sy * cz; o[i + 3] = cx * cy * cz + sx * sy * sz; } // YXZ: turn, nod, tip
}
export function poseBones(rig, P, out, pos) { // P: one flat pose. out: 4 numbers per bone. pos: hips offset in metres
  const g = (k, j = 0) => P[AT[k] + j], four = rig.kind === 'quad', wing = rig.kind === 'wing' || rig.kind === 'fish', set = (n, x, y, z, order) => { const i = rig.index[n]; if (i !== undefined) euler(out, i * 4, x, y, z, order); };
  out.fill(0); for (let i = 3; i < out.length; i += 4) out[i] = 1;
  for (const n of ['hips', 'spine', 'chest', 'neck', 'head']) set(n, g(n, 0), g(n, 1), g(n, 2));
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    if (four) { const f = g('a' + s), k = g('a' + s, 2); set('arm' + s, -f, 0, m * g('a' + s, 1)); set('fore' + s, k, 0, 0); set('hand' + s, f - k - g('hips'), 0, 0); }
    else { set('arm' + s, g('a' + s, 2), -m * g('a' + s, 1), m * g('a' + s), 'YZX'); set('fore' + s, 0, wing ? m * g('e' + s) : -m * g('e' + s), 0); set('hand' + s, 0, -m * g('w' + s, 1), -m * g('w' + s)); }
    const f = g('l' + s), o = g('l' + s, 1), k = g('l' + s, 2); set('leg' + s, -f, 0, m * o); set('shin' + s, k, 0, 0); set('foot' + s, g('l' + s, 3) + (four ? f - k : f - k - g('hips')) * (1 - g('sit')), 0, -m * o);
  }
  for (const n of ['tail1', 'tail2', 'tail3', 'tail4']) set(n, g('tail') * (n === 'tail1' ? 0.6 : 0.4), g('tail', 1) * (n === 'tail1' ? 0.6 : 0.5), 0);
  set('jaw', g('jaw'), 0, 0); set('ear_L', g('ear') * -1, 0, 0); set('ear_R', g('ear') * -1, 0, 0); set('hat', 0, 0, 0);
  // feet (or the seat) on the ground
  let low = 9; if (rig.kind === 'wing' || rig.kind === 'fish') low = 0; else if (g('sit') > 0.01) low = 9; const F = [0, 0, 0, 1];
  if (low === 9) { for (const s of four ? ['legL', 'legR', 'armL', 'armR'] : ['legL', 'legR']) { const y = footDrop(rig, out, s, F); if (y < low) low = y; } if (low === 9) low = 0; }
  if (g('sit') > 0) low = low * (1 - g('sit')) + g('sit') * (rig.seat || rig.rest.legL?.[1] * 0.72 || 0);
  pos[0] = g('x') * rig.height; pos[1] = -low + (g('y') + g('air')) * rig.height; pos[2] = g('z') * rig.height; return P;
}
const qv = (q, i, v) => { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
// how far the foot at the end of a leg has moved up or down from where it stands at rest, before the hips are put right
function footDrop(rig, q, top) {
  const part = top.slice(0, 3), s = top.slice(3), names = part === 'leg' ? ['leg' + s, 'shin' + s, 'foot' + s] : ['arm' + s, 'fore' + s, 'hand' + s], I = rig.index; if (I[names[2]] === undefined) return 9;
  const up = part === 'leg' ? ['hips'] : ['hips', 'spine', 'chest']; const chain = [...up.filter(n => I[n] !== undefined), ...names.filter(n => I[n] !== undefined)]; /* birds have no shin */ const off = n => { const a = rig.rest[n], p = rig.rest[rig.parent[n]]; return [a[0] - p[0], a[1] - p[1], a[2] - p[2]]; };
  let v = [0, 0, 0]; const toe = rig.rest['toe' + s] && part === 'leg' ? off('toe' + s) : null, base = rig.rest['hips'], run = end => { let p = end; for (let i = chain.length - 1; i >= 0; i--) { p = qv(q, I[chain[i]] * 4, p); if (i > 0) { const o = off(chain[i]); p = [p[0] + o[0], p[1] + o[1], p[2] + o[2]]; } } return p[1] + base[1]; };
  let y = run(v) - rig.rest[names[2]][1]; if (toe) y = Math.min(y, run(toe) - rig.rest['toe' + s][1]); return y;
}
export function bakeAll(rig, who) {
  const set = { ...(rig.kind === 'biped' ? biped : {}), ...(CLIPS[who] || (rig.kind === 'quad' ? quad : rig.kind === 'wing' ? CLIPS.crow : rig.kind === 'fish' ? CLIPS.koi : {})) }, base = flat(rig.kind === 'quad' ? Q : rig.kind === 'biped' ? S : W), out = {};
  const src = rig.kind === 'quad' ? Q : rig.kind === 'biped' ? S : W;
  for (const n in set) {
    const c = { ...set[n] }, u = USE[who]?.[n]; if (u) { const L = STOCK[u[0]].len; if (c.loop && L !== c.len) { c.keys = c.keys.map(k => [k[0] * L / c.len, ...k.slice(1)]); c.len = L; } }
    const keys = c.keys.map(([t, p, e]) => { if (p.from) { const k = set[p.from].keys; p = k[k.length - 1][1]; } return [t, flat({ ...src, ...p }), e || 's']; });
    const N = Math.round(c.len * 30), nb = rig.bones.length, q = new Float32Array((N + 1) * nb * 4), pos = new Float32Array((N + 1) * 3), lid = new Float32Array(N + 1), hat = new Float32Array(N + 1), P = new Float32Array(SUM), one = new Float32Array(nb * 4), pp = [0, 0, 0];
    for (let f = 0; f <= N; f++) {
      const T = f / N * c.len;
      for (let i = 0; i < SUM; i++) { let t = T - lagOf[i] * (c.loop ? 1 : Math.min(1, T / 0.12)); if (c.loop) t = ((t % c.len) + c.len) % c.len; let a = keys[0], b = keys[0]; for (const k of keys) { if (k[0] <= t + 1e-6) a = k; if (k[0] >= t - 1e-6) { b = k; break; } } const w = b[0] > a[0] ? EASE[b[2]](Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 1; P[i] = a[1][i] + (b[1][i] - a[1][i]) * w; }
      poseBones(rig, P, one, pp); if (u) overlay(rig, u, f, one, pp, P); q.set(one, f * nb * 4); pos.set(pp, f * 3); lid[f] = P[AT.lid]; hat[f] = P[AT.hat];
    }
    out[n] = { name: n, len: c.len, loop: !!c.loop, look: c.look ?? 0.5, over: c.over, hang: c.hang, pace: u?.[1]?.pace, N, q, pos, lid, hat };
  }
  void base; return out;
}
