// THE WAKE: everything the giant boar ruins as he runs. Only alive/hunter.js uses this file; the rules never look at it.
//   const wake = createWake({ scene, world, rubble, burst });   await wake.warm()
//   wake.update(dt, state, sim, boar | null)   once a frame, after he is placed. boar = hunter.state
//   wake.stomp(boar, state, front, seen)  one stride    wake.crater(boar, state)  he lands    wake.clear()  a new run
// What it draws: one unbroken strip of torn paving along his whole path, a strip of churned earth on each verge, slabs thrown up on edge, clods and
// stones that really fly and land, fences and crates beside the path that he flattens, and the world's own stone lanterns, which he knocks over.
// THE LANE RULE: ground torn AHEAD of the chef stays flat (LOW), only small bits that vanish may land on it. Tall wreckage lies behind the chef or beyond the kerb.
// Never touched: torii, gates, shrines. Nothing is put within 2.8 m of a shrine or against a post.
// Cost: the flying is worked out on the graphics card from a birth time and a speed, so a piece costs this file nothing after it is made.
import * as THREE from 'three';
import { U } from './shared.js';
const ROW = .8, TILE = 24, ROWS = 152, SLABS = 260, CLODS = 520, PUFFS = 72, G = 16, KERB = 5.3, LOW = .22, FRONT = 3.4, REACH = 7.4, MEMO = 512; // ROWS must divide by 8: the pictures repeat every 8 rows
const BX = [5.35, 5.6, 7.4, 9, 12, 16, 21], BY = [-.03, 0, .14, .55, 1.9, 3.5, 5.2]; // the banks, same numbers as world.js
const S = Math.sin, C = Math.cos, PI = Math.PI, abs = Math.abs, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const bank = x => { x = abs(x); if (x <= BX[0]) return 0; for (let i = 1; i < BX.length; i++) if (x < BX[i]) return BY[i - 1] + (BY[i] - BY[i - 1]) * (x - BX[i - 1]) / (BX[i] - BX[i - 1]); return 5.2; };
const noise = (k, j) => { const v = S(k * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const tick = () => new Promise(r => setTimeout(r, 0));

// ---------------------------------------------------------------- pictures, painted once. Each comes with a height picture for the light
const dice = r => () => (r = (r * 16807) % 2147483647) / 2147483647;
function canvases(w, h) {
  const make = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, a = make(), b = make(), A = a.getContext('2d'), B = b.getContext('2d'); B.fillStyle = '#707070'; B.fillRect(0, 0, w, h);
  const draw = (ca, cb, f) => { for (const [g, c] of [[A, ca], [B, cb]]) if (c) { g.fillStyle = g.strokeStyle = c; for (const o of [-h, 0, h]) { g.save(); g.translate(0, o); g.beginPath(); f(g); g.restore(); } } }; // three times, so it repeats without a seam
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return { A, draw, done: () => ({ map: tex(a, true), bump: tex(b, false) }) };
}
const chip = (g, x, y, r, n, t, sq = .8, only = false) => { for (let j = 0; j < n; j++) { const a = t + j / n * 6.283 + (j % 2) * .3, d = r * (.78 + .3 * noise(x + j, y)); g.lineTo(x + C(a) * d, y + S(a) * d * sq); } g.closePath(); if (!only) g.fill(); };
const STONES = ['#a59d8d', '#8e897e', '#7d8086', '#b3a68e', '#716c62', '#978c7a'];
// a broken slab, its face cut from the path's own picture (stone), or plain colour when that did not load
const slab = (P, R, stone, x, y, r, n, t) => { P.draw('rgba(16,10,6,.85)', '#161616', g => chip(g, x + 6, y + 8, r * 1.08, n, t)); P.draw('#6b6459', '#8a8a8a', g => chip(g, x + 1.5, y + 3, r, n, t)); P.draw(STONES[R() * STONES.length | 0], '#cacaca', g => chip(g, x, y, r * .95, n, t)); if (!stone) return;
  const q = R() * 4 | 0, w = stone.width / 2, u = R() * w * .45, v = R() * w * .45, a = R() * 6.28, dark = R() * .34; for (const o of [-1024, 0, 1024]) { const g = P.A; g.save(); g.translate(0, o); g.beginPath(); chip(g, x, y, r * .95, n, t, .8, true); g.clip(); g.translate(x, y); g.rotate(a); g.drawImage(stone, (q % 2) * w + u, (q >> 1) * w + v, w * .5, w * .5, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6); g.fillStyle = `rgba(24,18,12,${dark})`; g.fillRect(-r * 2, -r * 2, r * 4, r * 4); g.restore(); } };
function trenchPicture(stone) {
  const N = 1024, P = canvases(N, N), R = dice(11), edge = [0, 1].map(() => Array.from({ length: 48 }, () => 215 + R() * 120)), rim = (g, grow) => { for (let i = 0; i <= 48; i++) g.lineTo(512 - edge[0][i % 48] - grow, i / 48 * N); for (let i = 48; i >= 0; i--) g.lineTo(512 + edge[1][i % 48] + grow, i / 48 * N); g.fill(); };
  for (let i = 0; i < 46; i++) { const sd = R() < .5 ? -1 : 1, y = R() * N, x0 = 512 + sd * 230, len = 150 + R() * 125, bend = (R() - .5) * 260; P.draw('rgba(26,18,12,.88)', '#101010', g => { const w = 5 + (i % 5) * 1.6; for (let j = 0; j <= 5; j++) g.lineTo(x0 + sd * len * j / 5, y + bend * (j / 5) ** 1.3 + (j % 2 ? 13 : -9) - w * (1 - j / 5)); for (let j = 5; j >= 0; j--) g.lineTo(x0 + sd * len * j / 5, y + bend * (j / 5) ** 1.3 + (j % 2 ? 13 : -9) + w * (1 - j / 5)); g.fill(); }); } // cracks running out under the slabs that still lie
  P.draw('#2a1c12', '#1c1c1c', g => rim(g, 0)); P.draw('#4a3423', '#444', g => rim(g, -34)); P.draw('#5d432c', '#585858', g => rim(g, -86));
  for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1, x = 512 + sd * (70 + R() * 60), y = (i + R() * .6) / 26 * N; P.draw('rgba(34,22,13,.55)', '#1c1c1c', g => { for (const d of [-9, 9]) { g.moveTo(x + d + 8, y); g.ellipse(x + d, y, 8, 21, d * .02, 0, 6.3); } g.fill(); }); P.draw('rgba(132,101,70,.45)', '#a0a0a0', g => { g.ellipse(x, y + 29, 24, 7, 0, 0, 6.3); g.fill(); }); } // his hooves
  for (let i = 0; i < 46; i++) { const x = 512 + (R() + R() - 1) * 190, y = R() * N, l = 30 + R() * 90, w = 5 + R() * 12, lean = (R() - .5) * 46, dark = i % 2; P.draw(dark ? 'rgba(34,22,13,.6)' : 'rgba(130,98,66,.42)', dark ? 'rgba(20,20,20,.7)' : 'rgba(170,170,170,.55)', g => { g.moveTo(x, y); g.quadraticCurveTo(x + w, y + l / 2, x + lean, y + l); g.quadraticCurveTo(x - w, y + l / 2, x, y); g.fill(); }); } // furrows
  for (let i = 0; i < 900; i++) { const x = 512 + (R() - .5) * 470, y = R() * N, r = 2.5 + R() * R() * R() * 24, l = R(); P.draw(l < .4 ? '#3b2919' : l < .82 ? '#6d5036' : l < .96 ? '#80776a' : '#56692f', l < .4 ? '#343434' : '#9a9a9a', g => chip(g, x, y, r, 5, i)); }
  for (let i = 0; i < 150; i++) { const sd = R() < .5 ? -1 : 1, d = i < 118 ? 176 + R() * 230 : R() * 190, x = 512 + sd * d, y = R() * N, r = (i < 118 ? 24 + R() * 46 : 14 + R() * 26), n = 4 + (R() * 3 | 0), t = R() * 6; slab(P, R, stone, x, y, r, n, t); } // broken slabs along both rims
  return P.done();
}
function vergePicture() {
  const W = 512, N = 1024, P = canvases(W, N), R = dice(29), left = Array.from({ length: 40 }, () => 10 + R() * 46), right = Array.from({ length: 40 }, () => 330 + R() * 140), rim = (g, d) => { for (let i = 0; i <= 40; i++) g.lineTo(left[i % 40] + d, i / 40 * N); for (let i = 40; i >= 0; i--) g.lineTo(right[i % 40] - d, i / 40 * N); g.fill(); };
  P.draw('#2b1d12', '#202020', g => rim(g, 0)); P.draw('#4b3521', '#505050', g => rim(g, 16)); P.draw('#61462c', '#626262', g => rim(g, 52));
  for (let i = 0; i < 110; i++) { const x = 40 + R() * 340, y = R() * N, l = 40 + R() * 120, w = 6 + R() * 14, k = i % 2; P.draw(k ? 'rgba(33,21,12,.65)' : 'rgba(140,106,70,.45)', k ? 'rgba(20,20,20,.8)' : 'rgba(190,190,190,.6)', g => { g.moveTo(x, y); g.quadraticCurveTo(x + w, y + l / 2, x + 24 * (R() - .5), y + l); g.quadraticCurveTo(x - w, y + l / 2, x, y); g.fill(); }); }
  for (let i = 0; i < 420; i++) { const x = 20 + R() * 420, y = R() * N, r = 4 + R() * R() * 20, l = R(); P.draw('rgba(24,15,8,.6)', '#262626', g => chip(g, x + 3, y + 4, r, 6, i)); P.draw(l < .5 ? '#6d4f32' : l < .8 ? '#86643f' : l < .92 ? '#5b7a2c' : '#97907f', '#b4b4b4', g => chip(g, x, y, r * .86, 6, i)); }
  for (let i = 0; i < 260; i++) { const k = R() * 40 | 0, side = R() < .7 ? right[k] : left[k], x = side + (R() - .5) * 60, y = k / 40 * N + R() * 26, a = R() * 6.28, l = 14 + R() * 26; P.draw(i % 3 ? '#4f7426' : '#8aa844', '#909090', g => { g.moveTo(x - S(a) * 3, y + C(a) * 3); g.lineTo(x + C(a) * l, y + S(a) * l); g.lineTo(x + S(a) * 3, y - C(a) * 3); g.fill(); }); } // torn turf round the edge
  return P.done();
}
function stonePicture(stone) { if (stone) { const t = new THREE.Texture(stone); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return { map: t }; } const N = 256, P = canvases(N, N), R = dice(5); P.A.fillStyle = '#a39a8a'; P.A.fillRect(0, 0, N, N); for (let i = 0; i < 700; i++) { const l = R(), r = 1 + R() * R() * 15; P.draw(l < .4 ? 'rgba(70,64,56,.28)' : l < .85 ? 'rgba(222,212,190,.26)' : 'rgba(96,118,48,.35)', l < .4 ? 'rgba(60,60,60,.5)' : 'rgba(170,170,170,.5)', g => chip(g, R() * N, R() * N, r, 6, i)); } return P.done(); }
function propPicture() { // left half bamboo, right half the side of a crate
  const N = 512, P = canvases(N, N), R = dice(3), g = P.A; g.fillStyle = '#b79a4e'; g.fillRect(0, 0, 256, N); for (let i = 0; i < 150; i++) { g.fillStyle = i % 2 ? 'rgba(90,70,28,.16)' : 'rgba(236,216,140,.2)'; g.fillRect(R() * 256, R() * N, 2 + R() * 9, 60 + R() * 260); } for (const y of [40, 190, 350, 480]) { g.fillStyle = '#e0cc88'; g.fillRect(0, y - 9, 256, 7); g.fillStyle = '#5e4720'; g.fillRect(0, y - 2, 256, 6); }
  g.fillStyle = '#2c1c10'; g.fillRect(256, 0, 256, N); for (let i = 0; i < 5; i++) { const y = 10 + i * 100, c = ['#a8713c', '#b98149', '#9a6433', '#b07a42', '#a46d39'][i]; g.fillStyle = c; g.fillRect(262, y, 244, 88); for (let j = 0; j < 16; j++) { g.fillStyle = j % 2 ? 'rgba(66,36,14,.25)' : 'rgba(236,190,130,.2)'; g.fillRect(262 + R() * 90, y + R() * 84, 60 + R() * 150, 2 + R() * 3); } g.fillStyle = 'rgba(255,226,170,.4)'; g.fillRect(262, y, 244, 4); } for (const x of [258, 470]) { g.fillStyle = '#7c4c26'; g.fillRect(x, 0, 40, N); g.fillStyle = 'rgba(255,214,150,.3)'; g.fillRect(x, 0, 5, N); for (const y of [40, 250, 450]) { g.fillStyle = '#2a1a10'; g.fillRect(x + 16, y, 9, 9); } }
  return P.done();
}
function puffPicture() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = dice(17); for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = R() * 34, r = 14 + R() * 18, x = 64 + C(a) * d, y = 64 + S(a) * d, s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, 'rgba(255,255,255,.34)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); } return new THREE.CanvasTexture(c); }

// ---------------------------------------------------------------- shapes
const flat = (P, uv, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
// a broken paving slab, 1 m across, 1 high (scaled down): the worn top is stone, the broken sides are darker, the underside is earth
function slabShape(n, seed) {
  const P = [], uv = [], col = [], top = [], mid = [], low = []; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + noise(j, seed) * .6, d = .40 + noise(j, seed + 3) * .16; top.push([C(a) * d * .93, .5, S(a) * d * .93]); mid.push([C(a) * d, .36, S(a) * d]); const e = d * (.86 + noise(j, seed + 7) * .22); low.push([C(a) * e, -.5, S(a) * e]); }
  const tri = (a, b, c, k, side) => { for (const p of [a, b, c]) { P.push(...p); uv.push(((side ? p[1] * .3 + .5 : p[0] + .5) + (seed % 2)) * .5, ((side ? Math.atan2(p[2], p[0]) * .08 + .5 : p[2] + .5) + (seed > 4 ? 1 : 0)) * .5); col.push(...k); } }, T = [1, 1, 1], M = [1.1, 1.06, .98], W = [.74, .70, .64], E = [.34, .25, .17];
  for (let j = 0; j < n; j++) { const i = (j + 1) % n; tri([0, .5, 0], top[i], top[j], T); tri(top[j], top[i], mid[i], M); tri(top[j], mid[i], mid[j], M); tri(mid[j], mid[i], low[i], W, 1); tri(mid[j], low[i], low[j], W, 1); tri([0, -.5, 0], low[j], low[i], E); } return flat(P, uv, col);
}
function clodShape() { const g = new THREE.IcosahedronGeometry(.5, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = .72 + .5 * noise(Math.round(x * 9) + Math.round(y * 9) * 3, Math.round(z * 9)); a.setXYZ(i, x * k, y * k * .8, z * k); } g.computeVertexNormals(); return g; }
// a bamboo fence, 2.3 m along the path: two rails, seven uprights. Its foot is at 0, so it can tip over
function fenceShape() { const P = [], uv = [], rod = (x0, y0, z0, x1, y1, z1, r) => { const up = abs(y1 - y0) > .5, n = 6; for (let j = 0; j < n; j++) { const f = i => { const a = i / n * 6.283, c = C(a) * r, s = S(a) * r; return up ? [c, 0, s] : [c, s, 0]; }, a = f(j), b = f(j + 1), A = [x0 + a[0], y0 + a[1], z0 + a[2]], B = [x0 + b[0], y0 + b[1], z0 + b[2]], D = [x1 + a[0], y1 + a[1], z1 + a[2]], E = [x1 + b[0], y1 + b[1], z1 + b[2]], o = up ? [A, D, E, A, E, B] : [A, B, E, A, E, D], l = up ? 1 : 2, u0 = j / n * .48, u1 = (j + 1) / n * .48, t = up ? [[u0, 0], [u0, l], [u1, l], [u0, 0], [u1, l], [u1, 0]] : [[u0, 0], [u1, 0], [u1, l], [u0, 0], [u1, l], [u0, l]]; o.forEach((p, i) => { P.push(...p); uv.push(...t[i]); }); } if (up) for (let j = 1; j < n - 1; j++) for (const i of [0, j + 1, j]) { const a = i / n * 6.283; P.push(x1 + C(a) * r, y1, z1 + S(a) * r); uv.push(.2, .06); } }; for (const y of [.34, .74]) rod(.05, y, -1.17, .05, y + .02, 1.17, .034); for (let i = 0; i < 7; i++) rod(0, -.15, -1.02 + i * .34, 0, .88 + (i % 3) * .07, -1.02 + i * .34, i % 3 ? .034 : .05); return flat(P, uv); }
function crateShape() { const g = new THREE.BoxGeometry(.78, .62, .78).translate(0, .31, 0).toNonIndexed(), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, .508 + t.getX(i) * .484, t.getY(i)); return g; }

// ---------------------------------------------------------------- what flies: born at aT, thrown with aV.xyz, lands after aV.w seconds in the place its matrix gives. aS = how long it lies, how it spins, how high it was dropped from
const FLY = `
attribute float aT; attribute vec4 aV; attribute vec3 aS; uniform float uW;
vec3 turn(vec3 p, float a) { float c = cos(a), s = sin(a); p.yz = mat2(c, s, -s, c) * p.yz; c = cos(a * .7); s = sin(a * .7); p.xy = mat2(c, s, -s, c) * p.xy; return p; }`;
const FLY_POS = `#include <begin_vertex>
{ float age = uW - aT, t = clamp(age, 0.0, aV.w); mat3 m = mat3(instanceMatrix); vec3 q = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  vec3 off = aV.xyz * (t - aV.w); off.y -= ${(G / 2).toFixed(1)} * (t * t - aV.w * aV.w);
  transformed = turn(transformed, (aV.w - t) * aS.y) * step(0.0, age) * (1.0 - smoothstep(aV.w + aS.x, aV.w + aS.x + 0.35, age)) + (off * m) / max(q, vec3(1e-6)); }`;
const flying = (mat, W) => { mat.onBeforeCompile = s => { s.uniforms.uW = W; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + FLY).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = turn(objectNormal, (aV.w - clamp(uW - aT, 0.0, aV.w)) * aS.y);').replace('#include <begin_vertex>', FLY_POS); }; mat.customProgramCacheKey = () => 'wake_fly'; return mat; };

export function createWake({ scene, world, rubble = null, burst = () => {} }) {
  const group = new THREE.Group(), W = { value: 0 }; group.name = 'hunter_wake'; group.visible = false; scene.add(group);
  const ground = s => { const f = world?.heightAt || world?.userData?.heightAt; return f ? f(s) || 0 : 0; };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qb = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), c3 = new THREE.Color();
  let ready = false, trench = null, verge = null, slabs = null, clods = null, puffs = null, thin = 1, far = -1e9;
  // the path steps between tiles and the world slides with his own ground: everything here keeps one height for good and the whole group rides along (as rubble.js does)
  let cur = 0, known = -1, knownY = 0; const level = s => ground(s) + cur, follow = s => { const i = Math.floor(s / TILE); if (known < 0) { known = i; knownY = 0; } cur = knownY - ground(known * TILE + .5); if (i !== known) { knownY = ground(i * TILE + .5) + cur; known = i; } group.position.y = -cur; };

  // ---- the strips: rows of 0.8 m, each on its own, so the ground may step between two of them ----
  const strip = (cols, sides, tex, order) => {
    const n = cols.length, one = 2 * n, tot = ROWS * sides * one, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(tot * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(tot * 3), 3), uv = new Float32Array(tot * 2), col = new THREE.BufferAttribute(new Float32Array(tot * 4).fill(1), 4), idx = []; for (let i = 0; i < tot; i++) col.array[i * 4 + 3] = 0;
    for (let i = 0; i < ROWS * sides; i++) { const r = Math.floor(i / sides) % 8, b = i * one; for (let e = 0; e < 2; e++) for (let j = 0; j < n; j++) { const o = (b + e * n + j) * 2; uv[o] = (cols[j] - cols[0]) / (cols[n - 1] - cols[0]); uv[o + 1] = (r + e) / 8; } for (let j = 0; j < n - 1; j++) { const a = b + j, c = a + n; if (sides > 1 && i % 2 === 0) idx.push(a, c + 1, a + 1, a, c, c + 1); else idx.push(a, a + 1, c + 1, a, c + 1, c); } }
    g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', col); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); for (const a of [pos, nor, col]) a.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 5, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = order; group.add(m); return { m, n, one, sides, cols, pos, nor, col };
  };
  // write one row of a strip. h(j, row) = height over the ground at that column, mirror = -1 or 1 for the two verges, whose x is fixed
  const lay = (Z, k, side, x0, x1, h0, h1, mirror) => {
    const at = ((k % ROWS) * Z.sides + side) * Z.one, y = level(k * ROW + .4), P = Z.pos.array, N = Z.nor.array;
    for (let e = 0; e < 2; e++) { const xc = e ? x1 : x0, H = e ? h1 : h0; for (let j = 0; j < Z.n; j++) { const v = at + e * Z.n + j, o = v * 3, x = mirror ? mirror * Z.cols[j] : xc + Z.cols[j]; P[o] = x; P[o + 1] = y + bank(x) + H[j]; P[o + 2] = -(k + e) * ROW; const l = Math.max(0, j - 1), r = Math.min(Z.n - 1, j + 1); const dx = (Z.cols[r] - Z.cols[l]) * (mirror || 1), nx = -(H[r] - H[l] + bank(mirror ? mirror * Z.cols[r] : xc + Z.cols[r]) - bank(mirror ? mirror * Z.cols[l] : xc + Z.cols[l])) / dx, q = 1 / Math.sqrt(nx * nx + 1); N[o] = nx * q; N[o + 1] = q; N[o + 2] = 0; } }
    Z.pos.addUpdateRange(at * 3, Z.one * 3); Z.nor.addUpdateRange(at * 3, Z.one * 3); Z.pos.needsUpdate = Z.nor.needsUpdate = true;
  };
  // how solid each row is: its own strength, and thinner over the newest three rows, so the front edge is never a straight cut
  const RAMP = [0, .4, .82], firm = new Float32Array(3 * 256), solid = (Z, z, side, k, front) => { const at = ((k % ROWS) * Z.sides + side) * Z.one, A = Z.col.array; for (let e = 0; e < 2; e++) { const n = k + e, d = front - n, v = firm[z * 256 + n % 256] * (d < 3 ? RAMP[Math.max(0, d)] : 1); for (let j = 0; j < Z.n; j++) A[(at + e * Z.n + j) * 4 + 3] = v; } Z.col.addUpdateRange(at * 4, Z.one * 4); Z.col.needsUpdate = true; };
  const DX = [-3.2, -2.65, -2.15, -1.6, -.9, 0, .9, 1.6, 2.15, 2.65, 3.2], DH = [.015, .05, .20, .16, .03, .06, .03, .16, .20, .05, .015], VX = [4.8, 5.15, 5.6, 6.1, 6.7, 7.4, 8.3], VH = [.02, .17, .17, .19, .16, .20, .03];
  const hA = new Float32Array(DX.length), hB = new Float32Array(DX.length), vA = [new Float32Array(VX.length), new Float32Array(VX.length)], vB = [new Float32Array(VX.length), new Float32Array(VX.length)];

  // ---- pieces: a ring of places, the oldest is taken again ----
  const pieces = (geo, mat, cap, cast) => {
    const m = new THREE.InstancedMesh(geo, flying(mat, W), cap), T = new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(1e9), 1), V = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), L = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); geo.setAttribute('aT', T); geo.setAttribute('aV', V); geo.setAttribute('aS', L); m.instanceMatrix.array.fill(0); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); group.add(m); return { m, T, V, L, cap, i: 0 };
  };
  // x, s = where it ends up, y over the ground there; vx vy vz its throw (scene axes); late = seconds until it starts, lie = seconds it stays
  const drop = (Z, x, y, s, sx, sy, sz, rx, ry, rz, vx, vy, vz, late, lie, color, shade) => {
    const i = Z.i; Z.i = (i + 1) % Z.cap; const T = vy > 0 ? 2 * vy / G : .001, L = level(s); e3.set(rx, ry, rz); m4.compose(v3.set(x, L + bank(x) + y, -s), q4.setFromEuler(e3), s3.set(sx, sy, sz)).toArray(Z.m.instanceMatrix.array, i * 16);
    Z.T.array[i] = W.value + late; const V = Z.V.array; V[i * 4] = vx; V[i * 4 + 1] = vy; V[i * 4 + 2] = vz; V[i * 4 + 3] = T; const l = Z.L.array; l[i * 3] = lie; l[i * 3 + 1] = rnd(-9, 9); c3.copy(color).multiplyScalar(shade); c3.toArray(Z.m.instanceColor.array, i * 3); Z.dirty = true;
  };
  const sent = Z => { if (!Z.dirty) return; Z.dirty = false; Z.m.instanceMatrix.needsUpdate = Z.m.instanceColor.needsUpdate = Z.T.needsUpdate = Z.V.needsUpdate = Z.L.needsUpdate = true; };
  const tint = a => a.map(c => new THREE.Color(c)), EARTH = tint(['#5c4129', '#48321f', '#6f5135', '#3c2a1b']), TURF = tint(['#5d7d2c', '#7c9a3b', '#4c6824']), ROCK = tint(STONES), [WHITE, BOARD, CANE] = tint(['#ffffff', '#a8713c', '#b79a4e']), pick = a => a[Math.random() * a.length | 0], stuff = verge_ => { const r = Math.random(); return verge_ ? r < .62 ? pick(EARTH) : r < .92 ? pick(TURF) : pick(ROCK) : r < .42 ? pick(EARTH) : r < .92 ? pick(ROCK) : pick(TURF); };

  // ---- hanging dust ----
  const cloud = tex => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); for (let i = 0; i < PUFFS; i++) a.array[i * 4 + 3] = -1e3; g.setAttribute('aP', a); g.setAttribute('aQ', b); g.instanceCount = PUFFS;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uW: W, uTex: { value: tex }, uHaze: U.uHaze },
      vertexShader: `attribute vec4 aP, aQ; uniform float uW; varying vec2 vUv; varying float vA; varying float vH;
void main() { float age = uW - aP.w, k = clamp(age / aQ.y, 0.0, 1.0), sz = aQ.x * (0.45 + 0.95 * (1.0 - exp(-3.2 * k))), r = aQ.w + age * 0.35 * sign(aQ.w - 3.1); vec2 c = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; vUv = c * 0.5 + 0.5;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 transformed = aP.xyz + vec3(0.0, 0.55 * age * (1.0 - 0.35 * k), 0.0) + (right * position.x + up * position.y * 0.8) * sz * step(age, aQ.y); vUv = position.xy * 0.5 + 0.5; vUv = (mat2(cos(r), sin(r), -sin(r), cos(r)) * (vUv - 0.5)) + 0.5; vH = transformed.y - aP.y + aQ.x * 0.35;
  #include <project_vertex>
  vA = aQ.z * smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.35, 1.0, k)) * smoothstep(4.0, 9.0, -mvPosition.z); }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uHaze; varying vec2 vUv; varying float vA; varying float vH;
void main() { float a = texture2D(uTex, vUv).a * vA * smoothstep(0.0, 0.6, vH); if (a < 0.004) discard; gl_FragColor = vec4(uHaze * mix(vec3(0.50, 0.38, 0.27), vec3(0.86, 0.72, 0.56), smoothstep(0.0, 1.6, vH)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; group.add(m); return { m, a, b, i: 0 };
  };
  const puff = (x, y, s, size, life, alpha, late = 0) => { const i = puffs.i * 4; puffs.i = (puffs.i + 1) % PUFFS; const a = puffs.a.array, b = puffs.b.array; a[i] = x; a[i + 1] = level(s) + bank(x) + y; a[i + 2] = -s; a[i + 3] = W.value + late; b[i] = size; b[i + 1] = life; b[i + 2] = alpha; b[i + 3] = Math.random() * 6.2; puffs.a.needsUpdate = puffs.b.needsUpdate = true; };

  // ---- what stands beside the path: 0 fence, 1 crate, 2 the world's lantern once he has hit it ----
  const CAP = [64, 28, 28], kind = [null, null, null], props = CAP.map(n => Array.from({ length: n }, () => ({ on: 0, x: 0, y: 0, s: 0, g: 1, t: 0, D: 1, h: 0, q0: new THREE.Quaternion(), q1: new THREE.Quaternion(), x1: 0, y1: 0, s1: 0, ax: new THREE.Vector3(), turns: 0, end: 0 }))), turn = [0, 0, 0]; let nextTile = -1, busy = false, rules = null;
  const show = (k, i, x, y, s, q, g) => { const M = kind[k]; if (!M) return; if (g > 0) m4.compose(v3.set(x, y, -s), q, s3.set(g, g, g)); else m4.makeScale(0, 0, 0); m4.toArray(M[0].instanceMatrix.array, i * 16); M[0].instanceMatrix.needsUpdate = true; };
  const stand = (k, x, y, s, ry, g) => { const i = turn[k]; turn[k] = (i + 1) % CAP[k]; const p = props[k][i]; p.on = 1; p.x = x; p.y = y; p.s = s; p.g = g; p.t = 0; p.q0.setFromEuler(e3.set(0, ry, 0)); far = Math.max(far, s); return p; };
  const near = (sim, x, s) => { const M = sim?.marks?.live; if (M) for (let i = 0; i < M.length; i++) { const m = M[i], shrine = m.kind.startsWith('shrine'); if ((shrine && m.x * x > 0 && abs(m.s - s) < 2.8) || (m.kind.startsWith('torii') && abs(m.s - s) < 1.6)) return true; } return false; };
  const street = (i, sd) => { for (let n = 0; n < lists.length; n++) if (lists[n].house) { const a = lists[n].at.array, c = lists[n].im[0].count; for (let j = 0; j < c; j++) if (a[j * 16 + 12] * sd > 0 && Math.floor(-a[j * 16 + 14] / TILE) === i) return true; } return false; }; // house fronts stand there: no room for a fence
  // fences and crates grow far ahead, small in the haze, only while he hunts
  const dress = (st, sim) => {
    const last = Math.floor((st.s + 78) / TILE); if (nextTile < 0) nextTile = Math.ceil((st.s + 40) / TILE);
    for (; nextTile <= last; nextTile++) { const i = nextTile; let t = null; const L = sim?.tiles; if (L) for (let n = 0; n < L.length; n++) if (L[n].index === i) t = L[n]; if (t && (/ravine/.test(t.kind) || /boss|gate/.test(t.feature || ''))) continue; const open = t ? t.view === 'side' : (st.view?.k || 0) > .5, holy = !!t && /shrine/.test(t.feature || '');
      for (const sd of [-1, 1]) { if (sd > 0 && (open || holy)) continue; const fx = open ? 6.75 : 7.05;
        if (!street(i, sd) && Math.random() < .85) { const n = 5 + Math.random() * 6 | 0, from = rnd(.9, 23 - n * 2.32); for (let j = 0; j < n; j++) { const s = i * TILE + from + j * 2.32 + .2, x = sd * (fx + rnd(-.05, .05)); if (!near(sim, x, s)) stand(0, x, level(s) + bank(x) - .04, s, (sd > 0 ? PI : 0) + rnd(-.05, .05), rnd(.94, 1.06)); } }
        for (const at of [.9, 11.9, 23.1]) if (Math.random() < .6) { const s = i * TILE + at + rnd(-.5, .5), x = sd * rnd(6.1, 6.35), g = rnd(.85, 1.1); if (near(sim, x, s)) continue; const y = level(s) + bank(x) - .03; stand(1, x, y, s, rnd(-.5, .5), g); if (Math.random() < .4) stand(1, x + rnd(-.1, .1), y + .62 * g, s + rnd(-.1, .1), rnd(-.8, .8), g * .84); } } }
  };
  // he hits it: it tips over outwards, or it is thrown. Always away from the path
  const knock = (k, i, st, b) => {
    const p = props[k][i], sd = p.x < 0 ? -1 : 1, hard = clamp(b.v / 14, .5, 1.5), thrown = (k === 1 || Math.random() < (k === 2 ? .3 : .45)) && !near(rules, p.x, p.s + 3.5); p.on = 2; p.t = 0; busy = true; p.x1 = p.x + sd * (thrown ? rnd(.7, 2.6) : k === 2 ? .55 : .1); p.s1 = p.s + (thrown ? rnd(.6, 4.2) * hard : rnd(0, .5)); p.h = thrown ? rnd(.9, 2.5) * hard : 0; p.D = thrown ? rnd(.6, .95) : rnd(.28, .42); p.turns = thrown ? (Math.random() < .5 ? -1 : 1) * PI * 2 : 0; p.ax.set(rnd(-.4, .4), rnd(-.3, .3), sd * -1).normalize(); p.end = k === 1 || (k === 0 && Math.random() < .18) ? 1 : 0;
    p.q1.setFromEuler(e3.set(thrown ? rnd(-.12, .12) : 0, rnd(-.5, .5) * (thrown ? 1.6 : .5), 0)); qb.setFromEuler(e3.set(0, 0, -sd * (k === 2 ? 1.5 : 1.42))); p.q1.premultiply(qb).multiply(p.q0); p.y1 = level(p.s1) + bank(p.x1) + (k === 2 ? .34 * p.g : k ? .1 : .09); far = Math.max(far, p.s1);
    for (let n = k === 2 ? 5 : 3; n > 0; n--) fling(p.x, p.s, sd * rnd(.5, 3), rnd(3, 7), rnd(-6, 1), st, k === 2 ? pick(ROCK) : k ? BOARD : CANE, rnd(.08, .2)); if (seen) puff(p.x, .5, p.s, 1.1, 1.6, .34);
  };
  const props_ = (dt, st, b) => {
    let any = false; for (let k = 0; k < 3; k++) for (let i = 0; i < CAP[k]; i++) { const p = props[k][i]; if (!p.on || p.on > 3) continue;
      if (p.on === 1) { if (p.t < .5) { p.t += dt; const u = smooth(p.t, 0, .5); show(k, i, p.x, p.y, p.s, p.q0, p.g * Math.max(.01, u)); } if (b && p.s < api.front + 1 && p.s > b.s - 5 && abs(p.x - b.x) < REACH) knock(k, i, st, b); else if (p.s < st.s - 45) { p.on = 0; show(k, i, 0, 0, 0, p.q0, 0); } continue; }
      if (p.on === 3) { if (p.s1 < st.s - 60) { p.on = 0; show(k, i, 0, 0, 0, p.q0, 0); } continue; }
      any = true; p.t += dt; const u = Math.min(1, p.t / p.D), e = p.h ? u : u * u, x = p.x + (p.x1 - p.x) * e, s = p.s + (p.s1 - p.s) * e, y = p.y + (p.y1 - p.y) * e + p.h * 4 * u * (1 - u); q4.copy(p.q0).slerp(p.q1, e); if (p.turns) q4.premultiply(qb.setFromAxisAngle(p.ax, p.turns * (1 - u))); show(k, i, x, y, s, q4, p.g);
      if (u >= 1) { p.on = 3; if (seen) puff(p.x1, .3, p.s1, k === 2 ? 1.5 : 1, 1.5, .34); if (p.end) { p.on = 0; show(k, i, 0, 0, 0, q4, 0); rubble?.burst({ kind: k ? 'board_knives' : 'cane', s: p.s1, x: p.x1, y: ground(p.s1) + bank(p.x1), vx: (p.x1 < 0 ? -1 : 1) * 1.5, vy: 3.2, vz: -2, n: k ? 6 : 4, wild: 2.6 }); } } }
    busy = any;
  };

  // ---- the world's own lanterns and grass. world.js keeps them in lists it writes afresh every few metres; what he has hit is taken out of the list again each time ----
  const lists = []; let looked = 0, passed = -1; const memoK = new Int32Array(MEMO).fill(-1), memoX = new Float32Array(MEMO);
  const look = () => { looked = 1; const w = world?.group || world; if (!w?.traverse) return; w.traverse(o => { const small = /^(set|omen)_(barrel|crate|basket)(_far)?$/.exec(o.name), house = /^set_house/.test(o.name), plat = /^(plat_[a-z]+)/.exec(o.name); if (!o.isInstancedMesh || !small && !house && !plat && !/^(lantern_stone|grass|hosta|fern)$/.test(o.name)) return; let l = lists.find(l => l.at === o.instanceMatrix); if (!l) lists.push(l = { at: o.instanceMatrix, im: [], house, len: plat ? PLAT[plat[1]] || 8 : 0, deck: !!plat && plat[1] === o.name, gone: 0, small: small ? { barrel: 'barrel_sake', crate: 'crate_fish', basket: 'basket_bamboo' }[small[2]] : '', lantern: o.name === 'lantern_stone', was: -1 }); l.im.push(o); }); const L = lists.find(l => l.lantern); if (L) { let at = null; kind[2] = L.im.map(o => { const m = new THREE.InstancedMesh(o.geometry, o.material, CAP[2]); if (at) m.instanceMatrix = at; else { at = m.instanceMatrix; at.array.fill(0); at.setUsage(THREE.DynamicDrawUsage); } m.frustumCulled = false; m.castShadow = o.castShadow; m.receiveShadow = true; m.name = 'wake_lantern'; group.add(m); return m; }); } };
  const torn = (x, s) => { const k = Math.floor(s / ROW), i = ((k % MEMO) + MEMO) % MEMO; return memoK[i] === k && abs(x - memoX[i]) < REACH ? k : -1; };
  const clip = (st, sim, b) => {
    let did = head - passed >= 2;
    for (let n = 0; n < lists.length; n++) { const l = lists[n], fresh = l.at.version !== l.was; if (l.house || l.len) continue; if (!fresh && head - passed < 2) continue; const a = l.at.array, c = l.im[0].count; let any = false; did ||= l.lantern || !!l.small;
      for (let i = 0, o = 0; i < c; i++, o += 16) { if (a[o + 5] === 0) continue; const x = a[o + 12], s = -a[o + 14]; if (abs(x) > 8.3) continue; const k = torn(x, s); if (k < 0 || near(sim, x, s)) continue;
        if (l.lantern && k > passed) { const g = Math.hypot(a[o], a[o + 1], a[o + 2]) || 1, p = stand(2, x, level(s) + bank(x) - .02, s, Math.atan2(-a[o + 2], a[o]), g); p.t = 1; knock(2, props[2].indexOf(p), st, b); }
        if (l.small && k > passed) { const sd = x < 0 ? -1 : 1; rubble?.burst({ kind: l.small, s, x, y: ground(s) + bank(x), vx: sd * 1.5, vy: 5.5, vz: -4, n: 8, wild: 3 }); if (seen) puff(x, .5, s, 1.3, 1.8, .4); } // street barrels, crates and baskets go to pieces
        for (let j = 0; j < 11; j++) a[o + j] = 0; any = true; }
      if (any && !fresh) l.at.needsUpdate = true; l.was = l.at.version; }
    if (did) passed = head;
  };

  // Side view only: what he climbed on (crates, scaffolds, decks) stands where the boar runs, so it breaks up once it lies wholly BEHIND the chef. Never in the other view, never ahead: the rules still stand on it
  const PLAT = { plat_crates: 2, plat_lift: 2.4, plat_awning: 3, plat_drum: 1.6, plat_bucket: 1.6, plat_lily: 2.2, plat_ramp: 4, plat_scaffold: 4, plat_plank: 4, plat_terrace: 4, plat_crumble: 4, plat_bamboo: 4, plat_ledge: 5, plat_stall: 6 }; let limit = -1; // their lengths, as LEN in world.js
  const wreck = (st, b) => {
    const lim = st.s - .5, was = limit; limit = lim; if ((st.view?.k || 0) < .5 || b.s < st.s - 18 || b.s > st.s - 3) return; const up = (world?.group || world)?.position?.y || 0;
    for (let n = 0; n < lists.length; n++) { const l = lists[n]; if (!l.len) continue; const a = l.at.array, c = l.im[0].count; let gone = 0;
      for (let i = 0, o = 0; i < c; i++, o += 16) { const s = -a[o + 14], e = s + l.len, x = a[o + 12]; if (e >= lim || abs(x - b.x) > 4.5) continue; gone++; if (l.deck && was > 0 && e >= was) { const y = a[o + 13] + up - ground(s); for (let j = 0; j < 5; j++) fling(x + rnd(-1, 1), s + rnd(0, l.len), rnd(-2, 2), rnd(3, 7.5), rnd(-5, 1), st, BOARD, rnd(.12, .34)); rubble?.burst({ kind: 'other', s: s + l.len * .6, x, y: ground(s) + y * .5, vx: -1.5, vy: 4.2, vz: -3, n: 4, wild: 3.2 }); puff(x, .8, s + l.len / 2, 1.5, 1.8, .4); } for (let j = 0; j < 11; j++) a[o + j] = 0; }
      if (gone && (gone !== l.gone || l.at.version !== l.was)) l.at.needsUpdate = true; l.gone = gone; l.was = l.at.version; }
  };

  // ---- tearing ----
  let head = -1, first = 0, open = false, seen = true, lastX = 0; const gg = [0, 0];
  const post = (x, s) => abs(x) > 4.2 && abs(x) < 6.4 && abs((((s % 12) + 12) % 12) - 6) < 1.15; // a torii's foot may stand here
  // one small thing thrown from x, s. If it would come down on the path ahead of the chef it is small and soon gone
  const fling = (x, s, vx, vy, vz, st, color, size, late = 0) => { const T = 2 * vy / G, x1 = clamp(x + vx * T, -8.6, 8.6), s1 = s - vz * T, lane = abs(x1) < 5 && s1 > st.s - 1; if (near(rules, x1, s1)) return; if (lane) size = Math.min(size, .11); drop(clods, x1, size * .2, s1, size * rnd(.8, 1.3), size * rnd(.7, 1.1), size * rnd(.8, 1.3), rnd(-3, 3), rnd(-3, 3), rnd(-3, 3), (x1 - x) / T, vy, vz, late, lane ? .25 : post(x1, s1) ? .5 : 60, color, rnd(.8, 1.2)); };
  const row = (k, st, sim, b) => {
    const s = k * ROW, ahead = s > st.s - 1.5, up = ahead ? LOW : 1 - .5 * b.air, x = clamp(b.x, -9, 9), i = ((k % MEMO) + MEMO) % MEMO; memoK[i] = k; memoX[i] = x; if (!open) first = k; far = Math.max(far, s);
    for (let j = 0; j < DX.length; j++) hB[j] = .02 + DH[j] * up * (.45 + noise(k, j) * 1.1); if (!open) { hA.set(hB); lastX = x; }
    lay(trench, k, 0, lastX, x, hA, hB, 0); lastX = x; hA.set(hB); if (!open) firm[k % 256] = 0; firm[(k + 1) % 256] = 1;
    const foot = post(5, s) || post(5, s + ROW); for (let n = 0; n < 2; n++) { const sd = n ? 1 : -1, g = (1 - smooth(abs(sd * 6.3 - x), 6.5, 7.8)) * (near(sim, sd * 6, s) ? 0 : 1) * (.72 + .28 * noise(k, n)); gg[n] = g; for (let j = 0; j < VX.length; j++) vB[n][j] = .035 + VH[j] * (.4 + noise(k + 40 * n, j + 20)) * (j < 3 && foot ? .1 : 1); if (!open) { vA[n].set(vB[n]); firm[(n + 1) * 256 + k % 256] = 0; } lay(verge, k, n, 0, 0, vA[n], vB[n], sd); firm[(n + 1) * 256 + (k + 1) % 256] = g; vA[n].set(vB[n]); }
    for (let i = Math.max(first, k - 3); i <= k; i++) { solid(trench, 0, 0, i, k + 1); solid(verge, 1, 0, i, k + 1); solid(verge, 2, 1, i, k + 1); }
    {
      for (let n = ahead ? 3 : 4.4 * thin * (1 - .5 * b.air); n > Math.random(); n--) { const side = Math.random() < .5 ? -1 : 1, dx = side * rnd(ahead ? 1.2 : 1.35, 2.95), xx = x + dx, ss = s + rnd(0, ROW), kerb = abs(xx) > 4.9; if (post(xx, ss) || abs(xx) > 7.4 || near(sim, xx, ss)) continue; const tall = !ahead || kerb, w0 = tall ? rnd(.5, 1.2) : rnd(.45, .9), th = tall ? rnd(.13, .22) : .12, tip = tall ? rnd(.12, 1.05) * (Math.random() < .3 ? -1 : 1) : rnd(-.09, .09); drop(slabs[n & 1], xx, tall ? .03 + abs(S(tip)) * w0 * .3 : .02, ss, w0, th, w0 * rnd(.6, .95), rnd(-.25, .25) * (tall ? 1.4 : .3), rnd(-.7, .7), side * tip, side * rnd(-1.2, 0), rnd(1.6, tall ? 4.6 : 2.4), rnd(-2, 0), rnd(0, .16), 90, WHITE, rnd(.72, 1.08)); }
      for (let n = (ahead ? 3 : 5) * thin; n > 0; n--) { const side = Math.random() < .5 ? -1 : 1; fling(x + side * rnd(.6, 2), s, side * rnd(.2, 4.4), rnd(2, 6.5), rnd(-5, 1), st, stuff(false), rnd(.1, .34), rnd(0, .2)); }
      for (let q = 0; q < 2; q++) { const sd = q ? 1 : -1; if (gg[q] < .35) continue; if (!foot && Math.random() < .6) drop(slabs[q], sd * rnd(5, 5.7), rnd(.10, .2), s + .4, rnd(.3, .42), .24, rnd(.7, 1.1), rnd(-.35, .35), rnd(-.9, .9), sd * rnd(-.5, .7), sd * rnd(0, 1.5), rnd(2, 4.5), rnd(-1.5, 0), rnd(0, .12), 90, WHITE, rnd(.8, 1.05)); for (let n = 3.4 * thin; n > Math.random(); n--) { const xx = sd * rnd(5.5, 8.1), z = rnd(.14, .46), ss = s + rnd(0, ROW); if (post(xx, ss)) continue; drop(clods, xx, z * .12, ss, z * rnd(.9, 1.5), z * rnd(.6, 1), z * rnd(.9, 1.4), rnd(-.5, .5), rnd(-3, 3), rnd(-.5, .5), sd * rnd(-1, 1.4), rnd(2, 6), rnd(-4, 0), rnd(0, .2), 90, stuff(true), rnd(.75, 1.15)); } if (seen && k % 2 === q) puff(sd * rnd(5.8, 7.2), rnd(.4, 1), s, rnd(1.2, 1.9), rnd(2.2, 3.4), ahead ? .3 : .46, rnd(0, .2)); }
      if (seen) { if (ahead) { if (k % 2) puff(x + rnd(-1.4, 1.4), .3, s, rnd(.8, 1.2), 1, .2); } else puff(x + rnd(-2.4, 2.4), rnd(.3, .9), s, rnd(1.3, 2.3), rnd(2.4, 3.6), .44, rnd(0, .25)); } }
    open = true;
  };
  const shut = () => { open = false; }; // the last row keeps its soft front edge

  const api = {
    group, get ready() { return ready; }, get torn() { return head * ROW; },
    async warm() {
      if (ready) return true; thin = rubble?.mode === 'plain' ? .5 : 1; let face = null; try { face = await new THREE.ImageLoader().loadAsync(new URL('../../assets/hunted/wake_stone.webp', import.meta.url).href); } catch { /* painted stone then */ }
      const T = trenchPicture(face); await tick(); const V = vergePicture(); await tick(); const stone = stonePicture(face), prop = propPicture(); prop.map.wrapT = THREE.RepeatWrapping; await tick();
      trench = strip(DX, 1, T, 1); verge = strip(VX, 2, V, 1); trench.m.name = 'wake_trench'; verge.m.name = 'wake_verge';
      const rock = () => new THREE.MeshStandardMaterial({ map: stone.map, vertexColors: true, roughness: .92 }); slabs = [pieces(slabShape(5, 1), rock(), SLABS / 2, true), pieces(slabShape(6, 2), rock(), SLABS / 2, true)]; clods = pieces(clodShape(), new THREE.MeshStandardMaterial({ roughness: 1 }), CLODS, false); slabs[0].m.name = slabs[1].m.name = 'wake_slabs'; clods.m.name = 'wake_clods'; puffs = cloud(puffPicture()); puffs.m.name = 'wake_dust'; await tick();
      const wood = new THREE.MeshStandardMaterial({ map: prop.map, roughness: .8 }); [fenceShape(), crateShape()].forEach((g, k) => { const m = new THREE.InstancedMesh(g, wood, CAP[k]); m.instanceMatrix.array.fill(0); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = k ? 'wake_crates' : 'wake_fences'; group.add(m); kind[k] = [m]; });
      const r = scene.userData.renderer, cam = scene.userData.camera; if (r && cam) { for (const t of [T.map, T.bump, V.map, V.bump, stone.map, prop.map]) { r.initTexture(t); await tick(); } r.initTexture(puffs.m.material.uniforms.uTex.value); group.visible = true; const done = r.compileAsync(group, cam, scene); group.visible = false; await done; } ready = true; return true;
    },
    update(dt, st, sim, b) { rules = sim;
      if (!ready || (!b && !group.visible)) return; W.value += dt; follow(st.s); const cam = scene.userData.camera;
      if (b) { if (!looked) look(); group.visible = true; /* the world's lists are known before anything is put up */ seen = (st.view?.k || 0) > .05 || !cam || b.s + 4 > -cam.position.z; dress(st, sim); let front = b.s + FRONT; if (front < st.s - 1.6 && b.s > st.s - 18) front += (st.s - 1.6 - front) * (st.view?.k || 0); /* side view: the ground splits before him, right up to the chef's heels */ api.front = front; const k = Math.floor(front / ROW);
        if (abs(b.x) < 9.5 && k > 0) { if (head < 0 || k - head > 12 || k < head - 60) { shut(); head = k - 1; passed = Math.min(passed, k - 1); if (passed < 0 || passed < k - 200) passed = k - 1; } while (head < k) row(++head, st, sim, b); } else shut();
      } else if (open) shut();
      if (head >= 0) clip(st, sim, b || api.last); if (b) wreck(st, b); if (b) api.last = b; props_(dt, st, b); sent(slabs[0]); sent(slabs[1]); sent(clods);
      if (!b) nextTile = -1; if (!b && !busy && far < st.s - 62) { group.visible = false; far = -1e9; head = -1; }
    },
    last: { s: 0, x: 0, v: 12, air: 0 }, front: 0,
    // a foot comes down: earth and stones go up, high, and rain down behind him for a second or more
    stomp(b, st, front) { if (!ready || abs(b.x) > 8) return; const s = b.s + (front ? 2 : -1.6), hard = clamp(b.v / 14, .4, 1.4); for (let n = (front ? 10 : 7) * thin; n > 0; n--) { const sd = Math.random() < .5 ? -1 : 1; fling(b.x + sd * rnd(.2, 1.2), s, sd * rnd(.3, 5), rnd(4.5, 11.5) * hard, Math.random() < .35 ? rnd(-15, -8) : rnd(-7, 2), st, stuff(false), rnd(.08, .26), rnd(0, .12)); } },
    crater(b, st) { if (!ready) return; const s = b.s + 1.4; for (let n = 14; n > 0; n--) { const a = n / 14 * 6.283, d = rnd(1.6, 3), x = b.x + C(a) * d, ss = s + S(a) * d * .9, ahead = ss > st.s - 1.5 && abs(x) < 4.9; if (post(x, ss) || abs(x) > 7.4) continue; const tip = ahead ? .08 : rnd(.4, 1); drop(slabs[n & 1], x, ahead ? .02 : .16, ss, rnd(.6, 1.2), ahead ? .12 : .18, rnd(.5, .9), S(a) * tip, 0, -C(a) * tip * -1, C(a) * 1.4, rnd(2, ahead ? 2.6 : 5), S(a) * -1.4, 0, 90, WHITE, rnd(.75, 1.05)); } for (let n = 20 * thin; n > 0; n--) { const a = rnd(0, 6.283), v = rnd(1, 5.5); fling(b.x + C(a), s, C(a) * v, rnd(4, 11), S(a) * v, st, stuff(false), rnd(.1, .3)); } if (seen) for (let n = 0; n < 5; n++) puff(b.x + rnd(-2.6, 2.6), .5, s + rnd(-1.5, 1.5), rnd(1.4, 2.2), rnd(1.6, 2.8), .32); },
    clear() { open = false; head = passed = nextTile = limit = -1; far = -1e9; known = -1; cur = 0; W.value = 0; busy = false; group.visible = false; memoK.fill(-1); if (!ready) return; for (const Z of [...slabs, clods]) { Z.T.array.fill(1e9); Z.T.needsUpdate = true; Z.i = 0; } for (const Z of [trench, verge]) { const A = Z.col.array; for (let i = 3; i < A.length; i += 4) A[i] = 0; for (const a of [Z.pos, Z.nor, Z.col]) a.clearUpdateRanges(); Z.col.addUpdateRange(0, A.length); Z.col.needsUpdate = true; } for (let i = 3; i < puffs.a.array.length; i += 4) puffs.a.array[i] = -1e3; puffs.a.needsUpdate = true; for (let k = 0; k < 3; k++) { for (const p of props[k]) p.on = 0; if (kind[k]) { kind[k][0].instanceMatrix.array.fill(0); kind[k][0].instanceMatrix.needsUpdate = true; } } },
  };
  return api;
}
