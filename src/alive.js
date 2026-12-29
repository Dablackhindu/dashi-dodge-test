// Everything that breathes round the run: sky, sun, haze, falling petals, leaves and snow, birds, the ravine stream and its koi, steam, dust, sparks,
// and the quiet signs of each power. Seasons and times of day blend by number. Nothing is created or thrown away while you play.
import * as THREE from 'three';
import { bus } from './bus.js';
import { U, PAST, LIGHT, mixLight, patchFog, fogData, noiseMap, smooth } from './alive/shared.js';
import { buildSky } from './alive/sky.js'; import { buildDrift } from './alive/drift.js'; import { buildBurst } from './alive/burst.js'; import { buildWater } from './alive/water.js'; import { buildAura } from './alive/aura.js'; import { buildLiving } from './alive/living.js';
export { LIGHT, mixLight, U as aliveUniforms } from './alive/shared.js';
patchFog(); // before any material compiles

export async function buildAlive(scene, q = 'high') {
  const group = new THREE.Group(); group.name = 'alive'; scene.add(group); U.uMap.value = noiseMap();
  const ctx = { group, scene, q }, sky = buildSky(ctx), drift = buildDrift(ctx), burst = buildBurst(ctx), water = buildWater(ctx), aura = buildAura({ group, burst }), living = buildLiving();
  let season = 0, time = 0, clock = 0, lastS = 0, gust = 0, dirty = true, sun = null, lastAct = '';
  const past = Array.from({ length: PAST }, () => [0, 0]), view = new THREE.Vector3(), up = new THREE.Vector3(), tmp = new THREE.Color();
  scene.background = null; if (!scene.fog?.isFogExp2) scene.fog = new THREE.FogExp2(0xffffff, .0085);
  const relight = () => {
    const L = mixLight(season, time); if (!sun) scene.traverse(o => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o; });
    const white = Math.max(0, season - 2) * (1 - L.night); L.glow.multiplyScalar(1 - .6 * white); L.haze.multiplyScalar(1 - .3 * white); // sunlit snow is bright enough already
    U.uSeason.value = season; U.uNight.value = L.night; U.uSunCol.value.copy(L.sun); U.uGlow.value.copy(L.glow); U.uHaze.value.copy(L.haze); U.uSky.value.copy(L.sky); U.uZen.value.copy(L.zen); const W = scene.userData.light; U.uSun.value.copy(W ? W.glow || W.dir : L.dir).normalize(); // one sun for everyone: the world casts the shadows, the sky shows where they come from
    scene.background = null; if (!scene.fog?.isFogExp2) scene.fog = new THREE.FogExp2(0xffffff, .0085); scene.fog.color.copy(L.haze); scene.fog.density = .0036 + .0012 * L.night + .0008 * Math.max(0, season - 2);
    fogData[4] = L.glow.r; fogData[5] = L.glow.g; fogData[6] = L.glow.b; tmp.copy(L.haze).multiplyScalar(1.04); fogData[12] = tmp.r; fogData[13] = tmp.g; fogData[14] = tmp.b; dirty = false;
  };
  const near = () => burst.fire('near', aura.centre.x, aura.centre.y, aura.centre.z), last = { x: 0, y: 0, s: 0 }; bus.addEventListener('near', near);
  bus.addEventListener('land', () => { if (U.uRavine.value > .5) burst.fire('splash', last.x + .9, 0, -last.s - .4); }); bus.addEventListener('power', e => { if (e.detail?.kind === 'purge') burst.fire('purge', last.x, 0, -last.s); });
  // The world moves up and down past the chef when the path drops into the ravine or climbs out. Follow it, so water and fallen petals stay on their ground.
  const lv = { rav: -4.5, cur: 0, y: 0, edge: 1e9, still: 1, show: 0 }; let world = null, had = false, evAt = -99; bus.addEventListener('event', () => { evAt = clock; });
  const levels = (dt, st) => {
    world ||= scene.getObjectByName('world'); const was = lv.cur; lv.cur = world ? -world.position.y : 0; const moving = Math.abs(lv.cur - was) > 1e-5; lv.still += ((moving ? 0 : 1) - lv.still) * (1 - Math.exp(-dt * (moving ? 30 : 4)));
    const T = st.tiles; let any = false, here = false, edge = 1e9; if (T) for (let i = 0; i < T.length; i++) { const t = T[i], r = t.kind.charCodeAt(5) === 114; if (!r) continue; any = true; if (st.s >= t.s && st.s < t.s + 24) here = true; let first = true, end = true; for (let k = 0; k < T.length; k++) if (T[k].kind.charCodeAt(5) === 114) { if (T[k].index === t.index - 1) first = false; if (T[k].index === t.index + 1) end = false; } if (first && t.s > st.s - .8 && t.s < edge) edge = t.s; if (end && t.s + 24 > st.s - .8 && t.s + 24 < edge) edge = t.s + 24; }
    if (any && !had) lv.rav = lv.cur - 4.5; if (here && !moving && st.route === 'ravine' && lv.still > .9) lv.rav = lv.cur; had = any; lv.y = lv.rav - lv.cur; lv.edge = edge; lv.show = clock - evAt < 8 ? smooth(1.5, 2.9, clock - evAt) : 1; U.uEdge.value.set(edge, lv.still);
  };
  const phase = new WeakMap(), ground = s => world?.userData.heightAt?.(s) || 0; // senders beside the path: a puff when one winds up, a splat or a thud where the thing lands
  relight();
  return {
    group, sky, burst(kind, p) { burst.fire(burst.has(kind) ? kind : 'power', p.x, p.y, p.z); },
    setSeason(k) { season = k; dirty = true; }, setTime(k) { time = k; dirty = true; }, living, U, parts: { sky, drift, burst, water, aura },
    update(dt, st, camera) {
      if (dirty) relight(); clock += dt; U.uT.value = clock; last.x = st.x; last.y = st.y; last.s = st.s;
      const v = Math.min(18, st.mode === 'title' ? 0 : st.speed || 0); U.uChef.value.set(st.x, st.y, -st.s, v); burst.speed.v = v;
      // his path, a sample a metre, newest first
      const ds = st.s - lastS; if (ds < -.5 || ds > 40) { for (const p of past) { p[0] = st.x; p[1] = st.y; } lastS = Math.floor(st.s); } else while (st.s - lastS >= 1) { const e = past.pop(); e[0] = st.x; e[1] = st.y; past.unshift(e); lastS++; }
      const f = st.s - lastS, A = U.uPast.value; A[0].set(st.x, st.y); for (let i = 1; i < PAST; i++) { const a = past[i - 1], b = past[Math.min(i, PAST - 1)]; A[i].set(a[0] + (b[0] - a[0]) * (1 - f), a[1] + (b[1] - a[1]) * (1 - f)); }
      const g = Math.sin(clock * .23) * Math.sin(clock * .071 + 1.3); gust += (smooth(.55, .9, g) - gust) * (1 - Math.exp(-dt * 1.5)); U.uGust.value = gust; const rv = st.route === 'ravine' ? 1 : 0; U.uRavine.value += (rv - U.uRavine.value) * (1 - Math.exp(-dt * 2.2));
      if (camera) { const e = camera.matrixWorld.elements; U.uSide.value = smooth(.22, .82, e[8]); view.copy(U.uSun.value).transformDirection(camera.matrixWorldInverse); fogData[0] = view.x; fogData[1] = view.y; fogData[2] = view.z; fogData[3] = 1; up.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); fogData[8] = up.x; fogData[9] = up.y; fogData[10] = up.z; fogData[11] = camera.position.y; fogData[15] = camera.position.x + 80 * U.uSide.value; fogData[7] = .10 + .26 * U.uRavine.value + .10 * U.uNight.value; }
      if (st.actors) for (let i = 0; i < st.actors.length; i++) { const a = st.actors[i], was = phase.get(a); if (was === a.phase) continue; phase.set(a, a.phase); if (a.phase === 2 && a.act === 'send' || a.phase === 2 && was === 1) burst.fire('puff', a.x, a.y + ground(a.s), -a.s); else if (a.phase === 4 && a.act === 'send' && a.o) { const fr = a.kind.charCodeAt(0) === 115 && a.kind.charCodeAt(1) === 112; burst.fire(fr ? 'splat' : 'thud', a.o.x, (a.o.y || 0) + ground(a.o.s), -a.o.s, fr && season > 2.5); } }
      levels(dt, st); water.update(dt, st, lv); aura.update(dt, st, clock); living.update(clock, st, scene); burst.flush();
    },
  };
}
