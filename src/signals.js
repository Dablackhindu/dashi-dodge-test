// SIGNALS: four marks that mean the same thing in every level. (Contract 3, section C.)
//   collect  gold disc behind a coin or an ingredient      help  turquoise rope ring round a power-up
//   hurt     thin magenta edge + spiky mark on the ground  go    lime chevrons on the path, and the breakable
// Quiet far away, full strength inside 25 m: the shaders do that from the distance, so nothing here has to be told.
//
// INTEGRATOR, exact lines for game.js:
//   import { createSignals, signalFor } from './signals.js';
//   after `world` is built:            const signals = createSignals(scene, camera);
//   at the end of give(r):             { const k = signalFor(r); if (k && r.obj) signals.mark(r.obj, k); }
//   in back(r), BEFORE release(r.obj): signals.unmark(r.obj);
//   beside coins.update(...):          signals.coins(sim.coins.live, world.heightAt);
//   once a frame, after every put():   signals.breakable(state.breakable || null); signals.update(state, dt);
//   on the bus:                        bus.addEventListener('breakMiss', e => signals.miss(e.detail.pct));   // 0..1
//   while loading, once per kind:      const o = spawn(kind, false); signals.prepare(o); release(o);         // or its first sight costs a few ms
//   on restart:                        signals.clear();
// state.breakable = { kind, s, x, ready, near } from the sim. Optional extras: obj (its model, gives size and edge), y, w, h, d (metres).
// state.beat (0..1 through the current taiko beat) is optional. Without it the pulse runs on state.time at the music's 112.5 bpm.
import * as THREE from 'three';
import './bend.js';
export const SIGNAL = { collect: '#FFC21E', help: '#00D7D7', hurt: '#FF1EAA', go: '#96F028', ink: '#19121F' };
export const FULL = 25, FAR = 50, BPM = 112.5;
// Soy sauce only wobbles him, so it must not say "hurt". Shrines and gates carry no mark.
export const signalFor = r => /^(puddle|shrine|torii)/.test(r.kind) ? null : r.type ? 'hurt' : /^(pick_|lucky_cat)/.test(r.kind) ? 'help' : /^(food|ing|dish)/.test(r.kind) ? 'collect' : null;

const MAX = 256, MARKS = 72, T = { collect: 0, help: 1, hurt: 2, go: 3, wall: 4, arrow: 5 };
const rgb = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const chunk = THREE.ShaderChunk.project_vertex, bendAt = chunk.indexOf('vec4 bentPosition');
const PROJECT = bendAt >= 0 ? chunk.slice(bendAt) : 'gl_Position = projectionMatrix * mvPosition;';   // the same curve as the rest of the world
const COMMON = `#define GOLD ${rgb(SIGNAL.collect)}
#define TURQ ${rgb(SIGNAL.help)}
#define MAGENTA ${rgb(SIGNAL.hurt)}
#define LIME ${rgb(SIGNAL.go)}
#define INK ${rgb(SIGNAL.ink)}
`;

const VERT = `attribute vec4 iPos; attribute vec4 iSize; varying vec2 vP; varying vec2 vS; varying vec3 vK; varying float vType;
void main(){
  float t = iPos.w; vec2 c = position.xy * iSize.xy; vec4 mvPosition;
  if (t < 1.5 || t > 4.5) { mvPosition = viewMatrix * vec4(iPos.xyz, 1.); mvPosition.xy += c; }           // faces the camera
  else if (t < 3.5) mvPosition = viewMatrix * vec4(iPos.xyz + vec3(c.x, 0., -c.y), 1.);                    // lies on the path
  else mvPosition = viewMatrix * vec4(iPos.xyz + vec3(c, 0.), 1.);                                         // stands across the path
  float far = max(-mvPosition.z, .1), k = 1. - smoothstep(${FULL.toFixed(1)}, ${FAR.toFixed(1)}, far);
  vP = c; vS = iSize.xy * .5; vType = t; vK = vec3(k, iSize.z, iSize.w);
  if (t < .5) mvPosition.xyz *= 1. + .16 / far; else if (t > 1.5 && t < 3.5) mvPosition.xyz *= 1. - min(.1, .012 * far) / far; // discs sit behind the coin, ground marks just clear the stones
  ${PROJECT}
}`;
const FRAG = COMMON + `varying vec2 vP; varying vec2 vS; varying vec3 vK; varying float vType; uniform float uTime, uBeat;
vec4 o; float aa;
void lay(vec3 c, float a){ o = vec4(mix(o.rgb * o.a, c, a) / max(o.a + a - o.a * a, 1e-4), o.a + a - o.a * a); }
float in_(float d){ return clamp(.5 - d / aa, 0., 1.); }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 u = p - a, v = b - a; return length(u - v * clamp(dot(u, v) / dot(v, v), 0., 1.)); }
void main(){
  vec2 p = vP; float k = vK.x, s = vK.y, e = vK.z; o = vec4(0.); aa = max(length(vec2(dFdx(p.x), dFdy(p.x))) + length(vec2(dFdx(p.y), dFdy(p.y))), 1e-4) * .75;
  if (vType < .5) {                                    // COLLECT: ink, white, gold
    float d = length(p) - vS.x + .02; lay(INK, in_(d)); lay(vec3(.95), in_(d + .04)); lay(GOLD, in_(d + .075)); o.a *= mix(.3, 1., k);
  } else if (vType < 1.5) {                            // HELP: a twisted rope ring, open in the middle
    float r = length(p), m = vS.x - .1, a = atan(p.y, p.x) + uTime * .5, d = abs(r - m);
    lay(TURQ, .16 * in_(r - m)); lay(INK, in_(d - .092)); lay(vec3(.95), in_(d - .062)); float tw = sin(a * 14. + (r - m) * 38.); lay(mix(TURQ, TURQ * .42, smoothstep(.45, .8, tw)), in_(d - .04));
    o.a *= mix(.3, 1., k);
  } else if (vType < 2.5) {                            // HURT: a spiky splash round the foot of the thing
    vec2 q = p / vS; float a = atan(q.y, q.x) / 6.28318, n = 15., f = abs(fract(a * n + e) - .5) * 2., j = .72 + .24 * f * (.75 + .25 * sin(floor(a * n + e + .5) * 2.4)), m = min(vS.x, vS.y);
    float d = (length(q) - j) * m * .72; lay(INK, in_(d - .06) * .85); lay(vec3(.95), in_(d - .022) * .9); lay(MAGENTA, in_(d + .022)); o.a *= mix(.22, .88, k) * mix(.5, 1., smoothstep(.35, .8, length(q)));
  } else if (vType < 3.5) {                            // GO: chevrons that run forward
    float y = p.y - abs(p.x) * -.55, u = y / .8 - uTime * 1.1, c = (abs(fract(u) - .5) - .24) * .8 * .87, w = abs(p.x) - vS.x + .1, d = max(c, w);
    lay(INK, in_(d - .085)); lay(vec3(.95), in_(d - .045)); lay(LIME, in_(d)); o.a *= mix(.25, .95, k) * smoothstep(0., .6, vS.y - abs(p.y));
  } else if (vType < 4.5) {                            // the BREAKABLE: frame, glow and cracks; e = how full the meter is
    vec2 b = vS - .5; float d = box(p, b, .28), hot = step(.999, e), up = (p.y + b.y) / (2. * b.y), beat = uBeat * hot;
    if (hot > .5) {
      lay(LIME, (.36 + .36 * beat) * exp(-abs(d) * (6.5 - 2. * beat)) * smoothstep(.5, .1, d) * k);
      lay(INK, in_(abs(d) - .15)); lay(vec3(.95), in_(abs(d) - .11)); lay(LIME * (1. + .35 * beat), in_(abs(d) - .07));
      vec2 q = p / b; vec2 A = vec2(.0, .82), B = vec2(-.28, .42), C = vec2(.1, .06), D = vec2(.6, -.14), E = vec2(.68, -.5), F = vec2(-.14, -.32), G = vec2(-.7, -.5), H = vec2(.2, -.62), I = vec2(-.04, -.9);
      #define L(P, Q) c = min(c, seg(p, P * b, Q * b));
      float c = 9.; L(A, B) L(B, C) L(C, D) L(D, E) L(C, F) L(F, G) L(F, H) L(H, I) L(B, vec2(-.72, .56)) L(vec2(.1, .06), vec2(.5, .44))
      float thick = .022 + .02 * beat + .012 * (1. - length(q) * .7);
      lay(LIME, (.35 + .5 * beat) * exp(-c * (11. - 4. * beat)) * step(d, 0.)); lay(INK, in_(c - thick - .035) * step(d, 0.)); lay(mix(LIME, vec3(1.), .55) * (1. + 1.3 * beat), in_(c - thick) * step(d, 0.));
      o.a *= mix(.34, 1., k);
    } else {                                           // not enough yet: a hollow line that fills with lime from the foot up
      lay(INK, in_(abs(d) - .075) * .8); lay(mix(vec3(.62, .64, .6), LIME, step(up, e)), in_(abs(d) - .035)); o.a *= mix(.25, .85, k);
    }
  } else {                                             // the big ARROW over it, pointing down
    vec2 q = p / vS.y; float d = min(box(q - vec2(0., .38), vec2(.26, .4), .03), max(dot(vec2(abs(q.x), -q.y), vec2(.7071)) - .5, q.y - .02)) * vS.y;
    lay(INK, in_(d - .13)); lay(vec3(.95), in_(d - .075)); lay(LIME, in_(d)); o.a *= mix(.34, 1., k);
  }
  o.a *= s; if (o.a < .004) discard; gl_FragColor = o;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The thin edge: the model again, inside out, pushed out along welded normals by a few pixels and
// set back 0.4 m, so only the outer line shows and never the gaps between planks.
const edge = (colour, near, far) => new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { px: { value: near }, pf: { value: far } },
  vertexShader: `attribute vec3 sn; uniform float px, pf; varying float vA;
#include <skinning_pars_vertex>
void main(){ vec3 transformed = position, objectNormal = sn;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); float far = max(-mvPosition.z, .1), k = 1. - smoothstep(${FULL.toFixed(1)}, ${FAR.toFixed(1)}, far);
  mvPosition.xyz += normalize(normalMatrix * objectNormal + vec3(1e-5)) * mix(pf, px, k) * far / (projectionMatrix[1][1] * 540.); mvPosition.xyz *= 1. + .4 / far; vA = mix(.12, .95, k) * (1. - smoothstep(${(FAR - 8).toFixed(1)}, ${FAR.toFixed(1)}, far) );
  ${PROJECT} }`,
  fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(${rgb(colour)}, vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });

const welded = new WeakMap();
const weld = g => {                                    // hard-edged models have split normals: average them by place, once per geometry
  let h = welded.get(g); if (h) return h; const P = g.attributes.position, N = g.attributes.normal, n = P.count, at = new Map(), id = new Uint32Array(n), sum = new Float32Array(n * 3), out = new Float32Array(n * 3);
  if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, q = 60000 / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, 1e-6);
  for (let i = 0; i < n; i++) { const key = (Math.round((P.getX(i) - b.min.x) * q) * 65536 + Math.round((P.getY(i) - b.min.y) * q)) * 65536 + Math.round((P.getZ(i) - b.min.z) * q); let j = at.get(key); if (j === undefined) at.set(key, j = i); id[i] = j; if (N) { sum[j * 3] += N.getX(i); sum[j * 3 + 1] += N.getY(i); sum[j * 3 + 2] += N.getZ(i); } }
  for (let i = 0; i < n; i++) { const j = id[i] * 3, l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1; out[i * 3] = sum[j] / l; out[i * 3 + 1] = sum[j + 1] / l; out[i * 3 + 2] = sum[j + 2] / l; }
  h = new THREE.BufferGeometry(); h.setIndex(g.index); h.setAttribute('position', P); h.setAttribute('sn', new THREE.BufferAttribute(out, 3)); if (g.attributes.skinIndex) { h.setAttribute('skinIndex', g.attributes.skinIndex); h.setAttribute('skinWeight', g.attributes.skinWeight); }
  h.boundingBox = b; if (!g.boundingSphere) g.computeBoundingSphere(); h.boundingSphere = g.boundingSphere; welded.set(g, h); return h;
};

export function createSignals(scene, camera) {
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); geo.setIndex(quad.index); geo.setAttribute('position', quad.attributes.position);
  const A = new Float32Array(MAX * 4), B = new Float32Array(MAX * 4), iPos = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), iSize = new THREE.InstancedBufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', iPos); geo.setAttribute('iSize', iSize); geo.instanceCount = 0;
  const uni = { uTime: { value: 0 }, uBeat: { value: 0 } }, glyphs = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  glyphs.frustumCulled = false; glyphs.renderOrder = 4; glyphs.name = 'signals'; scene.add(glyphs);
  const magenta = edge(SIGNAL.hurt, 2.6, 1), lime = edge(SIGNAL.go, 5, 1.6);

  const marks = Array.from({ length: MARKS }, () => ({ obj: null, type: 0, size: null })), sizes = new Map(), box = new THREE.Box3(), v = new THREE.Vector3(); const row = new Uint16Array(MAX); let rowN = 0, count = 0, n = 0, coinList = null, ground = null, brk = null, brkObj = null, on = true;
  const measure = o => { const key = o.userData.kind || o.uuid; let z = sizes.get(key); if (z) return z; const p = o.position, had = o.scale.x || 1; o.updateMatrixWorld(true); box.setFromObject(o, false); box.getSize(v); z = { w: v.x / had || 1, h: v.y / had || 1, d: v.z / had || 1, cx: (box.min.x + box.max.x) / 2 - p.x, cy: (box.min.y + box.max.y) / 2 - p.y - (o.userData.inner && o.userData.x0 !== undefined ? o.userData.inner.position.y - o.userData.x0 : 0), cz: (box.min.z + box.max.z) / 2 - p.z }; sizes.set(key, z); return z; };
  const shells = o => {
    let L = o.userData.sigEdge; if (L) return L; L = []; if (!/^(puddle|splat)/.test(o.userData.kind || '')) o.traverse(m => { if (m.isMesh && m.visible && m.geometry.attributes.normal && !/_glow/.test(m.material.name || '')) L.push(m); });
    for (let i = 0; i < L.length; i++) { const m = L[i], g = weld(m.geometry), e = m.isSkinnedMesh ? new THREE.SkinnedMesh(g, magenta) : new THREE.Mesh(g, magenta); if (m.isSkinnedMesh) e.bind(m.skeleton, m.bindMatrix); e.castShadow = e.receiveShadow = false; e.renderOrder = 3; e.visible = false; e.name = 'signal_edge'; m.add(e); L[i] = e; }
    return o.userData.sigEdge = L;
  };
  const show = (o, yes, mat) => { const L = shells(o); for (let i = 0; i < L.length; i++) { L[i].visible = yes; if (mat) L[i].material = mat; } };
  const prepare = o => { if (o) { measure(o); shells(o); } };
  const find = o => { for (let i = 0; i < count; i++) if (marks[i].obj === o) return i; return -1; };
  const mark = (o, kind) => { if (!o || !(kind in T) || count >= MARKS) return; const i = find(o), m = marks[i < 0 ? count++ : i]; m.obj = o; m.type = T[kind]; m.size = measure(o); if (kind === 'hurt') show(o, on, magenta); };
  const unmark = o => { const i = find(o); if (i < 0) return; if (marks[i].type === 2) show(o, false); const m = marks[i], l = marks[--count]; marks[i] = l; marks[count] = m; m.obj = null; };
  const add = (x, y, z, type, w, h, k, e) => { if (n >= MAX) return; const i = n++ * 4; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = type; B[i] = w; B[i + 1] = h; B[i + 2] = k; B[i + 3] = e; };
  const breakable = b => { const o = b && b.obj || null; if (brkObj && brkObj !== o) show(brkObj, false); if (o && o !== brkObj) prepare(o); brkObj = o; brk = b; };
  const update = (state, dt) => {
    const t = state.time || 0; uni.uTime.value = t; const ph = state.beat ?? (t * BPM / 60) % 1, beat = Math.exp(-ph * 4.2) * Math.min(1, ph * 30 + .3); uni.uBeat.value = beat; n = 0; const front = -(state.s || 0) - 95, behind = -(state.s || 0) + 1.5; // nothing he has passed is marked: a mark near the camera fills the picture
    for (let i = 0; i < count; i++) {
      const m = marks[i], o = m.obj, p = o.position, z = m.size, u = o.userData; if (m.type === 2) { const near = on && o.visible && !(u.veil > .5) && p.z > -(state.s || 0) - FAR && p.z < behind, L = u.sigEdge; for (let j = 0; j < L.length; j++) L[j].visible = near; }
      if (!o.visible || p.z < front || p.z > behind || u.veil >= 1) continue; const lift = u.inner && u.x0 !== undefined ? u.inner.position.y - u.x0 : 0, y = p.y + lift, k = Math.min(1, o.scale.x) * (1 - (u.veil || 0));
      if (m.type === 2 && (Math.abs(o.rotation.x) > .05 || Math.abs(o.rotation.z) > .05) && !/^(umbrella|barrel)/.test(u.kind || '')) continue; // still upright or tumbling: no splash in the sky
      if (m.type === 2) add(p.x + z.cx, y + .03, p.z + z.cz, 2, z.w + 1.1, z.d + 1.7, k, (i * .37) % 1);
      else if (m.type === 3) add(p.x, y + .03, p.z, 3, Math.max(1.5, z.w), Math.max(3.2, z.d), k, 0);
      else { const r = Math.max(z.w, z.h) + (m.type ? .62 : .3); add(p.x, y + z.cy, p.z, m.type, r, r, k, 0); }
    }
    if (coinList) {
      const N = Math.min(coinList.length, MAX); for (let i = 0; i < N; i++) row[i] = i < rowN ? row[i] : i; if (N < rowN) for (let i = 0; i < N; i++) row[i] = i; rowN = N;
      for (let i = 1; i < N; i++) { const a = row[i], s = coinList[a].s; let j = i - 1; while (j >= 0 && coinList[row[j]].s < s) { row[j + 1] = row[j]; j--; } row[j + 1] = a; }   // far to near, so the nearest rim is on top; nearly sorted already
      for (let i = 0; i < N; i++) { const c = coinList[row[i]]; if (-c.s < front || -c.s > behind) continue; if (n >= MAX) break; const j = n++ * 4; A[j] = c.x; A[j + 1] = c.y + (ground ? ground(c.s) : 0) + .2 + Math.sin(t * 2.4 + c.s) * .05; A[j + 2] = -c.s; A[j + 3] = 0; B[j] = B[j + 1] = .88; B[j + 2] = 1; B[j + 3] = 0; } // written straight in: eight numbers handed to add() for every coin are eight bits of garbage
    }
    if (brk) {
      const z = brkObj ? measure(brkObj) : null, w = brk.w || z?.w || 2.6, h = brk.h || z?.h || 3, d = brk.d || z?.d || .8, y = (brk.y || 0) + (ground ? ground(brk.s) : 0), full = brk.ready >= 1, bz = -brk.s + d / 2 + .12;
      if (brkObj) show(brkObj, on && full, lime); if (bz < behind) { add(brk.x || 0, y + h / 2 + .24, bz, 4, w + 1.2, h + 1.2, 1, full ? 1 : Math.min(.99, brk.ready || 0)); if (full) add(brk.x || 0, y + h + 1.45 + .16 * (1 - beat), bz, 5, 1.9, 1.9, 1, 0); }
    }
    geo.instanceCount = n; iPos.needsUpdate = iSize.needsUpdate = n > 0;
  };
  const clear = () => { while (count) unmark(marks[0].obj); breakable(null); coinList = null; };
  const visible = yes => { on = yes; glyphs.visible = yes; for (let i = 0; i < count; i++) if (marks[i].type === 2) show(marks[i].obj, yes); if (brkObj) show(brkObj, yes); };
  return { mark, unmark, coins: (list, heightAt) => { coinList = list; ground = heightAt || null; }, breakable, update, prepare, clear, visible, get count() { return n; } };
}
