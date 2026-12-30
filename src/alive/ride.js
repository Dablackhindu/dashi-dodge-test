// Stage 3 pictures that hang on the chef: the Noodle Dragon, the ink sweep, the twin, the spring, headbands, and what the bosses grow in later rounds.
//   const ride = await createRide({ scene, world, chef, burst, bump });  ride.update(dt, state, sim) after chef.update;  ride.gulp(r, dt) inside put()
// Everything is made once at loading. Nothing is allocated per frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { buildGlow, buildBoil } from './aura.js'; import { buildAge } from './age.js';
const url = f => new URL('../../assets/stage3/' + f + '.glb', import.meta.url).href, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const NAMES = ['head', ...Array.from({ length: 12 }, (_, i) => 'link_' + String(i + 1).padStart(2, '0'))], SIZE = .6, GAP = 1.5 * SIZE, AHEAD = 5.4, BACK = .86 * SIZE; // GAP: metres between links. AHEAD: his neck is this far before the chef
const SWEEP = 48, SPEED = 95;
export async function createRide({ scene, camera, world, chef, burst, bump, calm = () => false, rubble = null }) {
  const loader = new GLTFLoader(), M = {}, group = new THREE.Group(); group.name = 'ride'; scene.add(group);
  await Promise.all(['dragon_noodle', 'pick_spring', 'headband_a', 'headband_b', 'headband_c', 'mut_barrel_teeth', 'mut_cart_legs', 'mut_pot_head', 'spirit_a', 'spirit_b'].map(async n => { try { const g = (await loader.loadAsync(url(n))).scene; g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); M[n] = g; } catch (e) { console.warn('[ride]', n, e?.message || e); } }));
  const ground = s => world?.heightAt ? world.heightAt(s) || 0 : 0, out = { x: 0, y: 0 };

  // ---- the Noodle Dragon ----
  const D = M.dragon_noodle || new THREE.Group(), part = NAMES.map(n => D.getObjectByName(n)), jaw = D.getObjectByName('jaw'), wl = D.getObjectByName('whisker_l'), wr = D.getObjectByName('whisker_r'), px = new Float32Array(13), py = new Float32Array(13), ps = new Float32Array(13);
  for (const o of part) if (o) { o.rotation.order = 'YXZ'; o.scale.setScalar(SIZE); } D.visible = false; group.add(D);
  const E = { on: false, t: 0, off: 9, head: 0, x: 0, bite: 0, chew: 0, want: 0, v: 14, end: 0, x1: 0, puff: 0, up: false, ate: 0, q: 0 };
  // stones torn out of the path where he breaks through
  const ROCKS = 26, rock = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.62, 0).scale(1, .45, .8), new THREE.MeshStandardMaterial({ color: '#8d8177', roughness: .95, flatShading: true }), ROCKS), R = new Float32Array(ROCKS * 8), mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), vec = new THREE.Vector3(), sc = new THREE.Vector3(); rock.castShadow = true; rock.frustumCulled = false; rock.visible = false; group.add(rock); let rockT = 9;
  const tear = (x, s) => { if (rubble?.burst({ kind: 'path', s, x, vy: 7, n: 26, wild: 5 })) return; for (let i = 0; i < ROCKS; i++) { const a = i / ROCKS * 6.283 + Math.random() * .3, v = 2.4 + Math.random() * 4.5, k = i * 8; R[k] = x + Math.cos(a) * .7; R[k + 1] = .1 + ground(s); R[k + 2] = -s + Math.sin(a) * .7; R[k + 3] = Math.cos(a) * v; R[k + 4] = 6 + Math.random() * 6; R[k + 5] = Math.sin(a) * v - E.v * .45; R[k + 6] = .2 + Math.random() * .42; R[k + 7] = Math.random() * 9; } rockT = 0; rock.visible = true; };
  const break_ = (x, s) => { if (!calm()) tear(x, s); burst('thud', x, .1, s); burst('gold', x, .6, s); burst('petals', x, 1.2, s); burst('dust', x - 1, .1, s); burst('dust', x + 1, .1, s); burst('puff', x, .3, s); bump(1); };
  // The way ahead always wins: before he is drawn, count how many of 21 spots on the path (8 to 23 m on, three lanes) he would hide from the camera.
  // If it is more than FREE of them he swims lower and a little slimmer, just enough (q 0 to 1). tools/watch.js measures the same spots; its limit is 35%, 7 spots.
  const FREE = 6, DROP = 2.6, SLIM = .35, spot = new Float32Array(63), deep = new Float32Array(13), LX = new Float32Array(13), LY = new Float32Array(13), LD = new Float32Array(13), LR = new Float32Array(13);
  const spots = st => { const e = camera.matrixWorldInverse.elements; for (let j = 0; j < 21; j++) { const s = st.s + 8 + (j / 3 | 0) * 2.5, x = (j % 3 - 1) * 3, y = ground(s) + .05, d = -(e[2] * x + e[6] * y - e[10] * s + e[14]); spot[j * 3] = (e[0] * x + e[4] * y - e[8] * s + e[12]) / d; spot[j * 3 + 1] = (e[1] * x + e[5] * y - e[9] * s + e[13]) / d; spot[j * 3 + 2] = d; } };
  const hides = q => {
    const e = camera.matrixWorldInverse.elements; let n = 0;
    for (let i = 0; i < 13; i++) { const x = px[i], y = py[i] - q * DROP * deep[i] + .5, z = -ps[i], a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], d = -(e[2] * x + e[6] * y + e[10] * z + e[14]); LD[i] = d; LX[i] = a / d; LY[i] = b / d; LR[i] = d < .1 ? 0 : (i ? 1.5 : 1.7) * SIZE * .9 * (1 - SLIM * q * deep[i]) * smooth(Math.hypot(a, b, d), 3.4, 6.2) / d; }
    for (let j = 0; j < 63; j += 3) for (let i = 0; i < 13; i++) if (LR[i] && LD[i] < spot[j + 2] && Math.hypot(spot[j] - LX[i], spot[j + 1] - LY[i]) < LR[i]) { n++; break; }
    return n;
  };
  function dragon(dt, st, sim) {
    const d = sim.dragon; if (d?.on && !E.on) { E.on = true; E.t = 0; E.off = 9; E.up = false; E.bite = E.chew = 0; E.x = st.x; E.ate = 0; E.q = 0; } // here he comes
    else if (E.on && !d?.on) { E.on = false; E.off = 0; E.end = st.s; E.x1 = st.x; E.v = Math.max(10, st.speed); E.up = false; }
    if (!E.on && E.off > 1.7 && !warmed) { D.visible = false; return; } D.visible = true; E.t += dt; if (!E.on) E.off += dt;
    const rise = E.on ? 1 - Math.pow(1 - clamp(E.t / .75, 0, 1), 3) : 1; if (E.on) E.v = Math.max(10, st.speed);
    E.head = st.s + AHEAD - (1 - rise) * 15 + (E.on ? 0 : E.off * 7 + E.off * E.off * 9);
    if (E.on && !E.up && rise > .55) { E.up = true; break_(st.x, st.s + 1.5); } if (!E.on && !E.up && E.off > .25) { E.up = true; break_((E.x1 < -.5 ? -1 : 1) * 6, E.end + E.v * E.off + 8); }
    // what is on the menu: the nearest thing before his mouth pulls his head over
    const L = st.obstacles; let near = 99, tx = 0; if (E.on && L && rise > .8) for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.obj || o.eat || !o.type || o.s < st.s) continue; const f = o.s - E.head - 2; if (f < near && f > -8) { near = f; tx = o.x; } if (f < 1.2) { o.eat = 1e-4; o.eatX = o.obj.position.x; o.eatY = o.obj.position.y; E.chew = .34; E.ate++; if (E.ate < 40) { burst('ink', o.x, .9, o.s); burst('petals', o.x, 1, o.s); } } }
    if (E.chew > 0) E.chew -= dt; const open = E.on ? (E.chew > 0 ? Math.abs(Math.sin(E.chew * 19)) * .3 : .12 + .62 * smooth(-near, -9, -1.5)) : .5; E.bite += (open - E.bite) * Math.min(1, dt * 26); E.want += ((near < 9 ? clamp(tx - st.x, -3, 3) * .55 : 0) - E.want) * Math.min(1, dt * 9);
    for (let i = 0; i < 13; i++) {
      const s = E.head - i * GAP - (i ? .1 : 0), f = s - st.s; let x, y; // f: how far before the chef this link is
      if (E.on && sim.dragonAt) { sim.dragonAt(s, out); x = out.x; y = out.y; } else { x = E.x1; y = 1.9; }
      const far = smooth(Math.abs(f), .6, 6), soft = calm() ? .35 : 1; x += (Math.sin(s * .30 - E.t * 3.6) * .95 + Math.sin(E.t * 2.1) * 1.25 * smooth(f, 2, 7)) * far * soft; y += smooth(f, 2.6, 6.8) * .35; y += Math.sin(s * .7 - E.t * 6.5) * .42 * far * soft; if (i < 3) x += E.want * (1 - i * .3) * smooth(f, 1, 5);
      if (E.on) { y += Math.max(0, f) * (1 - rise) * .8; { const k = smooth(-f, .9, 5.2); y += (-2.4 - y) * k; } y -= (1 - rise) * smooth(-f, -3, 3) * 3.4; } // his tail swims under the stones, clear of the camera
      else { const u = f - (E.end + 6 - st.s) - E.v * .25; x += ((E.x1 < -.5 ? -1 : 1) * 6 - x) * smooth(E.off, 0, .5) * smooth(f, -8, 1); y -= u > 0 ? u * u * .09 : smooth(-f, 1, 6) * 2.6; y -= E.off * E.off * 1.6; }
      px[i] = x; py[i] = y - BACK + ground(s); ps[i] = s; deep[i] = Math.max(smooth(f, .6, 3), E.on ? 0 : smooth(E.off, 0, .15)); // never the link he stands on
    }
    spots(st); let q = 0; while (q < 1 && hides(q) > FREE) q += .125; E.q += clamp(q - E.q, -dt * 1.2, dt * 16); for (let i = 0; i < 13; i++) py[i] -= E.q * DROP * deep[i];
    for (let i = 0; i < 13; i++) { const o = part[i]; if (!o) continue; const a = Math.max(0, i - 1), b = Math.min(12, i + 1), dx = px[a] - px[b], dy = py[a] - py[b], ds = Math.max(.01, ps[a] - ps[b]); o.position.set(px[i], py[i], -ps[i]); const k = smooth(vec.copy(o.position).distanceTo(camera.position), 3.4, 6.2); o.scale.setScalar(SIZE * Math.max(.001, k * (1 - SLIM * E.q * deep[i]))); /* he thins out toward the camera, so he never fills the picture */ o.rotation.set(-Math.atan2(dy, Math.hypot(dx, ds)) * (i ? 1 : .6), Math.atan2(dx, -ds), clamp(-dx * .5, -.5, .5)); o.visible = k > .02 && py[i] > -2.6 + ground(ps[i]); }
    if (jaw) jaw.rotation.x = E.bite; if (wl) { const w = Math.sin(E.t * 7) * .3; wl.rotation.set(.2 * Math.sin(E.t * 5), w, 0); wr.rotation.set(.2 * Math.sin(E.t * 5 + 1), -w, 0); }
    if (E.on && rise > .8 && (E.puff -= dt) <= 0) { E.puff = .16; burst('dust', px[9], .1, ps[9]); if (Math.random() < .3) burst('dash', st.x, st.y + 1, st.s); } // the path breaks up where his tail dives
  }
  // something in his mouth: drawn in, gone in a sixth of a second. True while it is being eaten
  const gulp = (r, dt) => { if (!r.eat) return false; const o = r.obj; r.eat += dt; const u = clamp(r.eat / .17, 0, 1); o.visible = u < 1; if (u < 1) { o.position.set(r.eatX + (px[0] - r.eatX) * u, r.eatY + (Math.max(.5, py[0]) - r.eatY) * u + Math.sin(u * PI) * .7, -(ps[0] + 1.6)); o.rotation.z = u * 3; o.scale.setScalar(Math.max(.001, 1 - u * u)); } return true; };

  // ---- one huge stroke of ink ----
  const rows = 72, cols = 6, sg = new THREE.PlaneGeometry(1, 1, cols, rows), sp = sg.attributes.position, su = { uF: { value: 0 }, uA: { value: 0 }, uS: { value: 0 } };
  const ink = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 vU; void main(){ vU=uv; vec3 transformed=position;
#include <project_vertex>
}`, fragmentShader: `varying vec2 vU; uniform float uF,uA,uS; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float x=abs(vU.x*2.-1.), l=vU.y; float hair=n(vec2(vU.x*46.+uS,l*3.)), wob=n(vec2(l*16.+uS,uS)); float edge=1.-smoothstep(.72+.2*wob,.80+.2*wob,x); float dry=smoothstep(.30,.95,l)*.95; float a=edge*smoothstep(dry-.32,dry+.06,hair+.12*(1.-x)); a*=1.-smoothstep(uF-.05,uF,l+.03*hair); float wet=smoothstep(uF-.12,uF-.02,l); a*=smoothstep(0.,.012+.02*hair,l);
 vec3 c=vec3(.012,.009,.02)+.09*pow(hair,3.)*(1.-l); c=mix(c,vec3(.9,.05,.04),smoothstep(.62,.80,x)*step(.62,hair)*.85); c+=vec3(1.5,.95,.25)*wet*step(.80,hair)*.8; gl_FragColor=vec4(c,a*uA*.94); }` })); ink.frustumCulled = false; ink.renderOrder = 5; ink.visible = false; group.add(ink); let inkT = 9;
  const Q = Array.from({ length: 28 }, () => ({ x: 0, s: 0, t: -1 })); let qn = 0, gone = Array.from({ length: 28 }, () => ({ x: 0, s: 0, at: -9 })), gn = 0, clock = 0;
  function sweep(x, from) {
    if (inkT < .12) return; inkT = 0; su.uS.value = Math.random() * 40; ink.visible = true;
    for (let j = 0; j <= rows; j++) { const v = j / rows, s = from + 1.2 + v * SWEEP, y = ground(s) + .16, w = (4.1 + .8 * Math.sin(v * 9)) * smooth(v, -.12, .16), mid = x * (1 - smooth(v, 0, .25)) + Math.sin(v * 8.2) * 1.5 * smooth(v, 0, .3); for (let i = 0; i <= cols; i++) { const k = (rows - j) * (cols + 1) + i, a = i / cols * 2 - 1; sp.setXYZ(k, mid + a * w, y + Math.abs(a) ** 3 * .5, -s); } } sp.needsUpdate = true; sg.attributes.uv.needsUpdate = false;
    for (const g of gone) if (clock - g.at < .1 && g.s > from) hitInk(g, from); bump(.7);
  }
  const hitInk = (g, from) => { const q = Q[qn++ % Q.length]; q.x = g.x; q.s = g.s; q.t = Math.max(.01, (g.s - from) / SPEED); g.at = -9; };
  // every obstacle the rules take off the path before he gets there passes here; if a sweep did it, it bursts when the brush arrives
  const lost = r => { const g = gone[gn++ % gone.length]; g.x = r.x; g.s = r.s; g.at = clock; if (inkT < .05) hitInk(g, r.s - SPEED * .1); };
  function inkStep(dt) {
    clock += dt; for (const q of Q) if (q.t > 0 && (q.t -= dt) <= 0) { q.t = -1; burst('ink', q.x, .9, q.s); burst('petals', q.x, 1, q.s); }
    if (inkT > 2) { ink.visible = warmed; return; } inkT += dt; su.uF.value = inkT * SPEED / SWEEP * 1.08; su.uA.value = 1 - smooth(inkT, .95, 1.7); ink.visible = inkT < 1.7;
  }

  // ---- the twin: himself, in turquoise, a lane away ----
  let twin = null, A = [], B = [], tmat = null, warmed = false;
  if (!chef.stub) { try { twin = clone(chef.object); tmat = new THREE.MeshStandardMaterial({ color: '#7ff4ee', emissive: '#00a5a8', emissiveIntensity: .55, roughness: .5, map: chef.material?.map || null }); const plain = new THREE.MeshStandardMaterial({ color: '#19a9ad', emissive: '#007c80', emissiveIntensity: .5, roughness: .6 }); const src = []; chef.object.traverse(o => src.push(o)); const dst = []; twin.traverse(o => dst.push(o));
    if (src.length === dst.length) for (let i = 1; i < src.length; i++) { A.push(src[i]); B.push(dst[i]); if (dst[i].isMesh) { dst[i].material = src[i].isSkinnedMesh ? tmat : plain; dst[i].frustumCulled = false; dst[i].onBeforeRender = () => {}; } } else twin = null; if (twin) { twin.visible = false; group.add(twin); } } catch (e) { twin = null; console.warn('[ride] twin', e.message); } }
  // His height is his OWN: sim.twin.y is where his feet are (0, the ground, while the rules do not say), .air = off the floor, .hop = off it by his own jump.
  // The pose is copied from the chef, except while the chef is in the air or on the dragon and the twin is not jumping: then the twin keeps running, from a tape of
  // the chef's last full stride (two steps), kept here all the time. Nothing is made per frame.
  const FR = 96, tapes = [0, 1].map(() => ({ n: 0, len: 0, t: new Float32Array(FR), q: new Float32Array(FR * A.length * 4), p: new Float32Array(FR * A.length * 3) })); let good = null, rec = tapes[0], recT = 0, side = 0, lap = false;
  const tape = (dt, st, sim) => {
    const l = chef.bones?.LeftFoot, r = chef.bones?.RightFoot; if (!twin || !l || !r || dt <= 0) return; if (st.air || sim.dragon?.on || st.action !== 'run' && st.action !== 'walk') { lap = false; side = 0; rec.n = 0; return; }
    const d = l.matrixWorld.elements[14] - r.matrixWorld.elements[14], up = side < 0 && d > .06; if (d > .06) side = 1; else if (d < -.06) side = -1; recT += dt; // once a stride the left foot passes the right
    if (up) { if (lap && rec.n > 7 && recT > .25 && recT < 1.4) { rec.len = recT; good = rec; rec = tapes[good === tapes[0] ? 1 : 0]; } rec.n = 0; recT = 0; lap = true; }
    if (!lap || rec.n >= FR || rec.n && recT - rec.t[rec.n - 1] < .012) { if (rec.n >= FR) lap = false; return; } const n = rec.n++; rec.t[n] = recT; for (let i = 0; i < A.length; i++) if (A[i].matrixAutoUpdate) { A[i].quaternion.toArray(rec.q, (n * A.length + i) * 4); A[i].position.toArray(rec.p, (n * A.length + i) * 3); }
  };
  // his own soft shadow, on the path he runs on
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; vec3 transformed=position;
#include <project_vertex>
}`, fragmentShader: `varying vec2 vU; uniform float uA; void main(){ float r=length(vU); float a=uA*pow(max(0.,1.-r),1.5); if(a<.004)discard; gl_FragColor=vec4(.02,.05,.07,a); }` })); blob.name = 'twin_shadow'; blob.renderOrder = 4; blob.frustumCulled = false; blob.visible = false; group.add(blob);
  let twinK = 0, twinX = 0, own = 0, ownT = 0, floor = 0, stand = 0, wasY = 0, tilt = 0, seen = false; const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), UPQ = new THREE.Quaternion();
  const twinStep = (dt, st, sim) => {
    if (!twin) return; const t = sim.twin, on = !!t?.on, C = chef.object; if (!st.air && !sim.dragon?.on) floor = st.y; tape(dt, st, sim); twinK = clamp(twinK + (on ? dt * 4 : -dt * 5), 0, 1); if (!twinK && !warmed) { twin.visible = blob.visible = false; seen = false; return; } if (on) twinX = t.x; twin.visible = blob.visible = true; if (tmat.map !== chef.material.map) tmat.map = chef.material.map;
    const feet = t?.y || 0, hop = t?.hop ?? !!t?.air; if (!seen || !t?.air) stand = feet; else if (!hop) stand = Math.min(stand, feet); const y = Math.min(stand, feet), lift = feet - y; // y: the floor his shadow lies on
    const busy = !!sim.dragon?.on || !!st.air && !hop, w1 = busy && good ? 1 : 0; own = seen ? clamp(own + (w1 ? dt * 9 : -dt * 9), 0, 1) : w1; if (own === 0) ownT = 0; else ownT += dt; const w = own * own * (3 - 2 * own);
    twin.position.set(twinX, y + lift + (C.position.y - st.y) * (1 - w), C.position.z + (-st.s - C.position.z) * w); twin.quaternion.copy(C.quaternion); if (w) twin.quaternion.slerp(UPQ, w); const e = 1 + .25 * Math.sin(twinK * PI); twin.scale.set(twinK, twinK * e, twinK).multiplyScalar(C.scale.x);
    let f = 0, g = 0, u = 0; if (w && good) { const T = ownT % good.len; while (f < good.n - 1 && good.t[f + 1] <= T) f++; g = (f + 1) % good.n; const end = g ? good.t[g] : good.len; u = clamp((T - good.t[f]) / Math.max(.001, end - good.t[f]), 0, 1); }
    for (let i = 0; i < A.length; i++) { const a = A[i], b = B[i]; b.visible = a.visible; if (!a.matrixAutoUpdate) { b.matrix.copy(a.matrix); continue; } b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale);
      if (w && good) { const n = A.length, i0 = f * n + i, i1 = g * n + i; q1.fromArray(good.q, i0 * 4); q2.fromArray(good.q, i1 * 4); q1.slerp(q2, u); p1.fromArray(good.p, i0 * 3); p2.fromArray(good.p, i1 * 3); p1.lerp(p2, u); b.quaternion.slerp(q1, w); b.position.lerp(p1, w); } }
    if (dt > 0) { const go = seen ? clamp(Math.atan2(y - wasY, Math.max(.05, st.speed * dt)), -.6, .6) : 0; tilt += (go - tilt) * (1 - Math.exp(-dt * 16)); wasY = y; } seen = true;
    const far = 1 / (1 + lift * .9); blob.position.set(twinX, y + .035, -st.s); blob.rotation.x = tilt; blob.scale.set(1.25 * twinK * (.6 + .4 * far), 1, 1.5 * twinK * (.6 + .4 * far)); blob.material.uniforms.uA.value = .62 * twinK * far * (t?.air && !hop ? .5 : 1);
  };

  // ---- the spring he leaves behind ----
  const coil = M.pick_spring || new THREE.Group(); coil.visible = false; group.add(coil); let coilT = 9;
  const spring = (x, s, y) => { coilT = 0; coil.position.set(x, y + ground(s), -s); coil.visible = true; burst('thud', x, y, s); };

  // ---- headbands ---- they sit on the head bone; the tails blow back as he runs
  const bands = {}, tails = []; if (chef.bones?.Head && !chef.stub) { chef.object.updateMatrixWorld(true); const skin = chef.object.getObjectByProperty('isSkinnedMesh', true), i = skin.skeleton.bones.indexOf(chef.bones.Head), at = skin.skeleton.boneInverses[i]; for (const k of ['headband_a', 'headband_b', 'headband_c']) if (M[k]) { const g = new THREE.Group(), h = M[k]; g.matrixAutoUpdate = false; g.matrix.copy(at); h.position.set(0, 1.60, .0); g.add(h); g.visible = false; chef.bones.Head.add(g); bands[k] = g; tails.push([g, h.getObjectByName('tail_l'), h.getObjectByName('tail_r')]); } }
  let worn = ''; const headband = id => { worn = id || ''; for (const k in bands) bands[k].visible = k === worn; };

  // ---- arms out, knees soft: he surfs. Laid over whatever the chef file has just posed ----
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  // turn a limb so that it points the way (x, y, z) in the world
  const point = (n, c, x, y, z, k) => { const o = bone[n], e = bone[c]; if (!o || !e) return; o.updateWorldMatrix(true, false); e.updateWorldMatrix(false, false); va.setFromMatrixPosition(o.matrixWorld); vb.setFromMatrixPosition(e.matrixWorld).sub(va).normalize(); va.set(x, y, z).normalize(); qa.setFromUnitVectors(vb, va); qb.identity().slerp(qa, k); o.getWorldQuaternion(qa); qa.premultiply(qb); o.parent.getWorldQuaternion(qc); o.quaternion.copy(qc.invert().multiply(qa)); };
  const bone = chef.bones || {}, turn = (n, x, y, z) => { const o = bone[n]; if (o) { eul.set(x, y, z); quat.setFromEuler(eul); o.quaternion.multiply(quat); } }; let surf = 0;
  function pose(dt, st, sim) { surf += ((sim.dragon?.on ? 1 : 0) - surf) * Math.min(1, dt * 9); if (surf < .01) return; const w = Math.sin(st.time * 5.2), k = surf, l = clamp(st.lean * .05, -.4, .4); turn('Spine', .20 * k, .35 * k, (l + w * .07) * k); chef.object.position.y -= .07 * k; point('LeftArm', 'LeftForeArm', -1, .22 + .3 * w + l, -.1, k); point('LeftForeArm', 'LeftHand', -1, .5 + .3 * w, -.15, k); point('RightArm', 'RightForeArm', 1, .22 - .3 * w - l, .1, k); point('RightForeArm', 'RightHand', 1, .5 - .3 * w, .1, k); point('LeftUpLeg', 'LeftLeg', -.35, -1, -.42, k); point('LeftLeg', 'LeftFoot', -.05, -1, .2, k); point('RightUpLeg', 'RightLeg', .35, -1, -.1, k); point('RightLeg', 'RightFoot', .1, -1, .45, k); }

  // ---- stage 4: he grows older, he boils ---- both light him through one glow
  const glow = buildGlow({ group, chef }), boil = buildBoil({ group, glow, burst, calm }), age = await buildAge({ group, camera, glow, burst, calm }), head = new THREE.Vector3(), STAGES = ['young', 'adult', 'old']; let phase = '';
  function lights(dt, st, sim) {
    const h = bone.Head, b = bone.Hips; if (h) { h.updateWorldMatrix(true, false); head.setFromMatrixPosition(h.matrixWorld); } else head.set(st.x, st.y + 1.55, -st.s); if (b) glow.at.setFromMatrixPosition(b.matrixWorld); else glow.at.set(st.x, st.y + .9, -st.s);
    const lvl = st.air || sim.dragon?.on ? Math.min(floor, st.y) : st.y; floor = lvl; glow.feet.set(st.x, lvl, -st.s, Math.max(0, st.y - lvl));
    const s = sim.stage || st.stage; if (s !== phase) { if (phase && sim.mode !== 'title' && STAGES.indexOf(s) > STAGES.indexOf(phase)) age.show(s, st); phase = s; } // a new run starts young without a word
    head.y += .02; boil.update(dt, st, sim.boil, head, warmed); head.y += .28; age.update(dt, st, head, warmed); glow.update(warmed);
  }

  function update(dt, st, sim) {
    dragon(dt, st, sim); inkStep(dt); pose(dt, st, sim); twinStep(dt, st, sim); lights(dt, st, sim);
    if (rockT < 2) { rockT += dt; for (let i = 0; i < ROCKS; i++) { const k = i * 8, t = rockT, y = R[k + 1] + R[k + 4] * t - 11 * t * t; vec.set(R[k] + R[k + 3] * t, y, R[k + 2] + R[k + 5] * t); eul.set(R[k + 7] + t * 7, t * 4, R[k + 7] * 2 + t * 5); quat.setFromEuler(eul); sc.setScalar(R[k + 6]); rock.setMatrixAt(i, mat.compose(vec, quat, sc)); } rock.instanceMatrix.needsUpdate = true; if (rockT >= 2) rock.visible = false; }
    if (coilT < .7) { coilT += dt; const u = coilT / .7; coil.scale.set(1.5, (.35 + 2.2 * smooth(u, 0, .12) * Math.exp(-u * 2) * (1 + .4 * Math.sin(u * 30))) * (1 - smooth(u, .7, 1)) + .01, 1.5); if (coilT >= .7) coil.visible = false; }
    if (worn) for (const [g, l, r] of tails) if (g.visible) { const w = Math.sin(st.time * 9), f = clamp(st.speed / 18, .1, 1); if (l) l.rotation.set(.75 * f + w * .16, .12, w * .1); if (r) r.rotation.set(.62 * f - w * .18, -.12, w * .12); }
  }
  return { update, gulp, sweep, lost, spring, headband, models: M, bands, dragon: E, group, age, boil, glow, get twin() { return twin; },
    get riding() { return E.on; },
    clear() { E.on = false; E.off = 9; D.visible = false; inkT = 9; ink.visible = false; rockT = 9; rock.visible = false; coilT = 9; coil.visible = false; twinK = 0; surf = 0; own = 0; seen = false; phase = ''; floor = 0; if (twin) twin.visible = false; blob.visible = false; age.clear(); boil.clear(); glow.update(false); for (const q of Q) q.t = -1; for (const g of gone) g.at = -9; },
    warm(v) { warmed = v; for (const o of [D, ink, rock, coil, blob]) o.visible = v; if (twin) twin.visible = v; } };
}
