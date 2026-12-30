// HUNTED: the giant boar. The rules own where he is (sim.hunter); this file owns how he looks and moves; alive/wake.js, which only this file calls, owns the mess he leaves.
//   const hunter = createHunter({ scene, world, rubble, burst: burstAt, bump: v => rig.bump(v), calm });   hunter.warm() after the title, with rubble.warm()
//   hunter.update(dt, state, sim) after world.update; then rubble.update(dt, state, hunter.block)
//   hunter.on.hunterSmash(d) and so on for every event in EVENTS;  hunter.clear() at a new run
// He is drawn behind the camera, never between it and the chef: only when he is beside the path may he come through the picture.
// Shrines and gates: he bounds past them and under the beam, whatever height the rules give, and never touches one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWake } from './wake.js';
export const EVENTS = ['hunterStart', 'hunterBurst', 'hunterSmash', 'hunterHit', 'hunterEnd'];
// SIZE: 2.7 m wide, 3.5 m tall, 7.2 m long with his tusks. LIFT: the most he may leap; the gates' beams hang at 5.2 m. WIDE: the furthest he goes to the side, the posts stand at 5.03; beside a shrine less. Checked by tools/hunter_gates.mjs
export const SIZE = 2.1, LIFT = 1.35, WIDE = 3, NOSE = 4.2, FAR = 3, PASS = 2.6;
// How a burst runs, for whoever moves him: seconds into it, metres ahead of the chef (minus = behind). He is ahead and smashing at SMASH seconds.
const KEYS = [[0, -11], [.4, -9.5], [1.9, 13], [2.5, 15], [6.4, -11]]; export const BURST = 6.4, SMASH = 1.85;
export const burstPath = t => { if (t <= 0) return KEYS[0][1]; for (let i = 1; i < KEYS.length; i++) if (t < KEYS[i][0]) { const a = KEYS[i - 1], b = KEYS[i], k = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); } return KEYS[KEYS.length - 1][1]; };
const PI = Math.PI, S = Math.sin, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, url = f => new URL('../../assets/' + f, import.meta.url).href;
const PARTS = ['body', 'head', 'jaw', 'tail', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br'], LITTER = ['cane', 'stick', 'plank', 'stave', 'cabbage'];

export function createHunter({ scene, world, rubble = null, burst = () => {}, bump = () => {}, calm = () => false, model = null }) {
  const group = new THREE.Group(), body = new THREE.Group(), p = {}, block = { s: 0, x: 0, y: 0 }; group.name = 'hunter'; group.rotation.order = 'YXZ'; group.visible = false; group.add(body); scene.add(group);
  const ground = s => { const f = world?.heightAt || world?.userData?.heightAt; return f ? f(s) || 0 : 0; };
  let ready = false, wait = null, noren = null, lamp = null; const wake = createWake({ scene, world, rubble, burst }); // the trail of ruin: alive/wake.js
  // what he is doing: v = his own speed, c = his stride, air, toss = the head's upward hook, brake, floor = the ground under him
  const H = { on: false, s: 0, x: 0, y: 0, v: 0, a: 0, vx: 0, vy: 0, c: 0, yaw: PI, roll: 0, air: 0, up: 0, toss: 9, side: 1, brake: 0, squash: 0, floor: 0, fresh: true, sw: 0, swv: 0, dizzy: 0, puff: 0, hold: 0 }, E = { on: false, t: 0, won: false, s: 0, x: 0, v: 0, to: 0, x0: 0, stop: 0 };

  const warm = () => wait ||= (async () => {
    try {
      let boar = model; if (!boar) boar = (await new GLTFLoader().loadAsync(url('stage3/boar_new.glb'))).scene; const own = boar.clone(); own.rotation.set(0, 0, 0); own.position.set(0, 0, 0); own.scale.setScalar(1); body.add(own); body.scale.setScalar(SIZE); for (const n of PARTS) p[n] = own.getObjectByName(n);
      await rubble?.warm(); const extra = rubble?.model; if (extra) { const head = extra.getObjectByName('g_head')?.clone(), back = extra.getObjectByName('g_back')?.clone(); if (head) { head.position.set(0, 0, 0); p.head.add(head); noren = head.getObjectByName('g_noren'); } if (back) { back.position.set(0, 0, 0); p.body.add(back); lamp = back.getObjectByName('g_lamp'); } }
      group.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
      const r = scene.userData.renderer, cam = scene.userData.camera; if (r && cam) { group.traverse(o => { if (o.isMesh) for (const n of ['map', 'normalMap', 'roughnessMap']) if (o.material[n]) r.initTexture(o.material[n]); }); group.visible = true; const done = r.compileAsync(group, cam, scene); group.visible = false; await done; }
      await wake.warm();
      ready = true;
    } catch (e) { console.warn('[hunter] not ready:', e?.message || e); } return ready;
  })();

  // ---- the mess ----
  // one stride: the front feet, then the back feet, come down. Stones jump, dust rises, whatever lies about hops
  const step = (front, near, seen, st) => {
    const s = H.s + (front ? 1.9 : -1.6), hard = clamp(H.v / 14, .3, 1.6); if (seen) { burst('dust', H.x - .8, H.floor + .05, s); burst('dust', H.x + .8, H.floor + .05, s); }
    if (!calm()) bump(.05 + .16 * near * near); rubble?.thump(s, H.x, 7, 3.4 * hard); wake.stomp(H, st, front); if (!front || Math.abs(H.x) > 4.6) return;
    const lane = s > st.s - 1, out = H.x < -.5 ? -1 : H.x > .5 ? 1 : Math.random() < .5 ? -1 : 1; // ahead of the chef his boulders go over the kerb, never into a lane
    rubble?.burst({ kind: 'stone', s, x: H.x + (lane ? out * 1.6 : 0), y: H.floor, vx: lane ? out * 5 : 0, vy: lane ? 4.6 : 3.8, vz: -H.v * .18, n: 3, w: lane ? .4 : 1, wild: lane ? 1.4 : 4.4 }); if (Math.random() < .45) rubble?.burst({ kind: LITTER[Math.random() * LITTER.length | 0], s: s - 1, x: H.x + out * 1.4, y: H.floor, vx: out * (lane ? 5 : 2), vy: 4.6, vz: -H.v * .2, n: 3 });
  };
  const land = (seen, st) => { H.squash = 1; if (!calm()) bump(seen ? .7 : .45); if (seen) { burst('thud', H.x, H.floor, H.s + 1.6); burst('puff', H.x - 1, H.floor, H.s + 1); burst('puff', H.x + 1, H.floor, H.s + 1); } wake.crater(H, st); rubble?.thump(H.s, H.x, 12, 6); const lane = H.s > st.s - 3, out = H.x < 0 ? -1 : 1; rubble?.burst({ kind: 'path', s: H.s + 1.8, x: H.x + (lane ? out * 1.5 : 0), y: H.floor, vx: lane ? out * 6 : 0, vy: 4.8, vz: -H.v * .25, n: lane ? 7 : 12, wild: lane ? 1.6 : 4.5 }); };

  // ---- the leap: a bound through every gate and past every shrine, read from where they stand ----
  const over = (sim, s, v) => { const M = sim?.marks?.live; let y = 0; if (M) for (let i = 0; i < M.length; i++) { const m = M[i]; if (!m.kind.startsWith('shrine') && !m.kind.startsWith('torii')) continue; const w = clamp(v * .34, 3.6, 7.5), u = (s - m.s + w) / (2 * w); if (u > 0 && u < 1) y = Math.max(y, LIFT * 4 * u * (1 - u)); } return y; };

  const pose = dt => {
    const L = 3.2 + .14 * H.v, moving = smooth(H.v, .5, 5) * (1 - H.dizzy), c = H.c, k = 1 - Math.exp(-12 * dt), sq = H.squash = Math.max(0, H.squash - dt * 4), air = H.air, g = moving * (1 - air) * (1 - H.brake * .8), b = H.brake * (1 - air), rise = clamp(H.vy / 6, -1, 1); H.toss += dt;
    const hop = g * Math.max(0, S(c)) * .15, tilt = g * .13 * S(c + .7) - air * rise * .26 + b * -.13, hook = H.toss < .14 ? S(H.toss / .14 * PI / 2) : Math.max(0, 1 - (H.toss - .14) / .5);
    body.position.y += ((hop - b * .10 - sq * .16 - H.dizzy * .34) * SIZE - body.position.y) * Math.min(1, k * 3); body.rotation.x = tilt - H.dizzy * .05; body.rotation.z = H.roll + b * .04 * S(c * 3) + H.dizzy * .10; const z = g * .05 * S(c * 2) + air * .05 - sq * .05; body.scale.set(SIZE * (1 + sq * .07), SIZE * (1 - z - sq * .06), SIZE * (1 + z));
    const still = H.dizzy * smooth(4 - H.v, 0, 3), front = air * (rise > 0 ? -1.15 : -.55), hind = air * (rise > 0 ? 1.05 : .1), splay = H.dizzy; p.leg_fl.rotation.set(g * S(c) - 0 + front - b * .75 - splay * 1.35, 0, splay * .5); p.leg_fr.rotation.set(g * S(c + .5) + front - b * .6 - splay * 1.35, 0, -splay * .5); p.leg_bl.rotation.set(g * S(c + 2.7) + hind - b * .5 + splay * 1.2, 0, splay * .4); p.leg_br.rotation.set(g * S(c + 3.2) + hind - b * .4 + splay * 1.2, 0, -splay * .4);
    p.head.rotation.set(.22 * moving - .10 * g * S(c + .5) - hook * .95 + b * .15 + air * rise * .2 + H.dizzy * (.25 + .10 * S(H.c * .9)), still * .35 * S(H.c * .8) + hook * .12 * H.side, hook * .25 * H.side + still * .22 * S(H.c * .8 + 1)); p.jaw.rotation.x = .16 + .10 * S(c) * g + hook * .35 + b * .2 + H.dizzy * .3; p.tail.rotation.set(-.8 * moving, .6 * S(c * 2), 0);
    // cloth on the tusk, lantern on the rump: one spring for both, pulled by his speed and his jolts
    const want = -clamp(H.v * .045 + H.a * .012, -.5, 1.05) + hop * 2; H.swv += ((want - H.sw) * 120 - H.swv * 7) * dt; H.sw = clamp(H.sw + H.swv * dt, -1.5, 1.2); if (noren) noren.rotation.set(-H.sw - p.head.rotation.x * .8, 0, -p.head.rotation.z + .10 * S(c * 2)); if (lamp) lamp.rotation.set(-H.sw * 1.1 - tilt, 0, .16 * S(c + 1) * g - H.roll);
    H.c += dt * (H.dizzy > .5 ? 5 : H.v / L * PI * 2 * (1 - .75 * b));
  };

  const place = (dt, s, x, y, near, st, sim, held) => {
    const cam = scene.userData.camera, k = st.view?.k || 0, seen0 = H.on; if (!seen0) H.fresh = true;
    // in the view from behind he stays behind the camera until he is clear of it at the side
    if (cam && k < .6 && !held) { const cs = -cam.position.z, clear = Math.abs(x - cam.position.x) > 2.2, max = cs - NOSE - .5; if (s < st.s + 1 && s > max && !clear) s = max + (s - max) * smooth(k, .3, .6); }
    if (!held) x += (-FAR - x) * smooth(k, .3, .9); // side view: he runs on the far side of the path, never in front of the chef
    if (!held) { let lo = -WIDE, hi = WIDE; const M = sim?.marks?.live; if (M) for (let i = 0; i < M.length; i++) if (M[i].kind.startsWith('shrine')) { const w = .55 * smooth(11 - Math.abs(M[i].s - s), 0, 4); if (M[i].x > 0) hi = Math.min(hi, WIDE - w); else lo = Math.max(lo, w - WIDE); } x = clamp(x, lo, hi); } /* room for the shrine */ y = Math.max(y, held && E.won ? 0 : over(sim, s, Math.max(6, H.v)));
    if (H.fresh) { H.fresh = false; H.on = true; H.s = s; H.x = x; H.y = y; H.v = st.speed || 10; H.vx = H.vy = H.a = 0; H.floor = ground(s); H.air = 0; H.dizzy = 0; H.brake = 0; H.toss = 9; }
    if (dt > .0005) { const v = clamp((s - H.s) / dt, -5, 45), e = 1 - Math.exp(-14 * dt), v0 = H.v; H.v += (v - H.v) * e; H.a += ((H.v - v0) / dt - H.a) * e; H.vx += (clamp((x - H.x) / dt, held ? -34 : -14, held ? 34 : 14) - H.vx) * e; H.vy = (y - H.y) / dt; }
    H.s = s; H.x = x; const was = H.air; H.air = smooth(y, .04, .45); H.floor += (ground(s) - H.floor) * (1 - Math.exp(-16 * dt)); H.y = y; if (y > .5) H.up = 1; H.brake += (smooth(-H.a, 7, 20) * smooth(H.v, 1, 5) - H.brake) * (1 - Math.exp(-10 * dt));
    group.position.set(x, H.floor + y + (held && !E.won ? Math.max(0, Math.abs(x) - 7.4) * .42 : 0), -s); const yaw = Math.atan2(held && !E.won ? H.vx : clamp(H.vx, -9, 9), -Math.max(6, H.v)) + (held ? E.turn || 0 : 0), d = Math.atan2(S(yaw - H.yaw), Math.cos(yaw - H.yaw)); H.yaw += d * (1 - Math.exp(-9 * dt)); H.roll += (clamp(H.vx * -.018, -.16, .16) - H.roll) * (1 - Math.exp(-8 * dt)); group.rotation.set(0, H.yaw, 0);
    const cs = cam ? -cam.position.z : st.s - 5, seen = group.visible = k > .05 || s + NOSE > cs - 1; const c0 = H.c; pose(dt); if (H.up && y < .06 && was > 0) { H.up = 0; land(seen, st); }
    if (H.air < .1 && H.v > 3 && !H.dizzy) { const a = c0 / (PI * 2), b = H.c / (PI * 2); if (Math.floor(a) !== Math.floor(b)) step(true, near, seen, st); if (Math.floor(a + .45) !== Math.floor(b + .45)) step(false, near, seen, st); }
    if (H.brake > .4 && seen && (H.puff -= dt) <= 0) { H.puff = .07; burst('dust', x - .8, H.floor + .05, s + 2.2); burst('dust', x + .8, H.floor + .05, s + 2.2); }
    block.s = s; block.x = x; block.y = H.floor + y;
  };

  const on = {
    hunterStart() { E.on = false; H.fresh = true; if (!calm()) bump(.6); },
    hunterBurst(d) { H.side = (d?.x || 0) < 0 ? -1 : 1; if (!calm()) bump(.5); burst('petals', d?.x || 0, 1, H.s); },
    hunterSmash(d) { if (!d) return; const x = d.x || 0, y = (d.y || 0) + ground(d.s); H.toss = 0; H.side = x < H.x ? -1 : 1; rubble?.burst({ kind: d.kind, s: d.s, x, y, vx: H.side * 1.5, vy: 5.2, vz: -Math.max(8, H.v) * .5, wild: 4.8, more: 1.4 }); burst('thud', x, y, d.s); burst('puff', x, y + .5, d.s); if (!calm()) bump(.8); },
    hunterHit() { H.toss = 0; if (!calm()) bump(1); burst('dust', H.x, H.floor, H.s + 3); },
    // over: beaten, he trips, slides past on his belly and sits there seeing stars. Won, he hooks his head and is gone over the bank ahead
    hunterEnd(d) { const won = !!d?.won; E.on = H.on; E.t = 0; E.won = won; E.s = H.s; E.x0 = H.x; E.v = 0; E.stop = 0; E.fall = false; E.turn = 0; E.go = false; H.toss = 0; },
  };
  // after the rules let go of him: three seconds of his own
  const after = (dt, st, sim) => {
    E.t += dt; const chef = st.speed || 10; if (!E.go) { E.go = true; E.side = (st.view?.k || 0) > .5 ? -1 : (st.x || 0) > .5 ? -1 : (st.x || 0) < -.5 ? 1 : E.x0 < 0 ? -1 : 1; }
    if (E.won) {
      const t = E.t; if (!E.fall) { E.v = chef + 11; E.s += E.v * dt; if (E.s > st.s + 1.5) { E.fall = true; E.t = 0; E.x0 = H.x; E.stop = Math.ceil((E.s + 13 - 12) / 24) * 24 + 12; if (E.stop - E.s > 26) E.stop -= 12; E.f0 = E.s; E.t1 = 2 * (E.stop - E.s) / E.v; if (!calm()) bump(1); burst('thud', H.x, H.floor, E.s); } }
      else { const u = clamp(t / E.t1, 0, 1); E.s = E.f0 + (E.stop - E.f0) * (1 - (1 - u) * (1 - u)); H.dizzy = smooth(t, 0, .22); E.turn = -E.side * .4 * smooth(E.s, E.stop - 2, E.stop - .1); if (u < .95 && (H.puff -= dt) <= 0) { H.puff = .06; const s = E.s + 2.6; burst('dust', H.x - 1, H.floor + .05, s); burst('dust', H.x + 1, H.floor + .05, s); wake.stomp(H, st, true); rubble?.burst({ kind: 'stone', s, x: H.x, y: H.floor, vy: 3, vz: -E.v * (1 - u) * .7, n: 3, w: 1.2, wild: 4 }); } }
      const x = E.x0 + (E.side * PASS - E.x0) * smooth(E.t, 0, .9) + (E.fall ? E.side * 2.6 * smooth(E.s, E.stop - 3.5, E.stop - .3) : 0); /* off the path only between two torii */ place(dt, E.s, x, 0, 0, st, sim, E.fall || E.s > st.s - 8 && Math.abs(x - (st.x || 0)) > 2.2); if (E.fall && st.s > E.s + 22 + 30 * (st.view?.k || 0)) off();
    } else { E.v = chef + 12; E.s += E.v * dt; if (!E.stop && E.s > st.s + 10) E.stop = Math.ceil((E.s + 7 - 12) / 24) * 24 + 12; const x = E.x0 + (E.side * PASS - E.x0) * smooth(E.t, 0, .6) + (E.stop ? E.side * 13 * smooth(E.s, E.stop - 3.4, E.stop + 8) : 0); place(dt, E.s, x, 0, 0, st, sim, E.s > st.s - 8 && Math.abs(x - (st.x || 0)) > 2.2 || E.s > st.s + 5); if (E.stop && E.s > E.stop + 12) off(); } // out over the bank between two torii
  };
  const off = () => { E.on = false; H.on = false; H.fresh = true; group.visible = false; };

  return {
    group, on, EVENTS, warm, get ready() { return ready; }, get block() { return H.on && group.visible ? block : null; }, get busy() { return H.on; }, state: H,
    update(dt, st, sim) { if (!ready) return; const h = sim?.hunter; if (h?.on) { E.on = false; let d = h.s - st.s; if (d < -5) d = -5 + (d + 5) * (1 - .92 * (st.view?.k || 0)); /* the side view shows only 3 m behind the chef: he is drawn nearer there, or nobody would see him. The rules keep their own distance */ place(dt, st.s + d, h.x, h.y || 0, h.near || 0, st, sim, false); } else if (E.on) after(dt, st, sim); else if (H.on) off(); wake.update(dt, st, sim, H.on ? H : null); },
    clear() { off(); wake.clear(); },
  };
}
