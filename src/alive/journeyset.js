// What the journey adds to the world: five milestone lanterns before each boss, signs of the boss to come, the rooftop high road and its street,
// a stranger light for each loop, the night market behind the stall, and the petal trails. world.js calls begin, span and end once a frame.
// Everything is made at load. The lanterns and their light are worked out in the shader from three small slots of numbers.
import * as THREE from 'three';
import { GAUNTLETS } from '../plan.js';
import { LOOK, U as A, PAST, fx, instanced } from './shared.js';
import { fuse, lathe, at, cyl } from './bossets.js';
const TILE = 24, TAU = Math.PI * 2, C = (r, g, b) => new THREE.Color(r, g, b), sides = [-1, 1], IDS = ['barrels', 'kitchen', 'pot'];
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const OMEN = 5, ROAD_Y = 4.2;                                  // tiles of warning before a boss; height of the rooftops
// Lantern n (1 to 5) on a leg from the metre `from` to the boss at `to`: sixths of the way, moved to the middle between two path gates.
export const lanternAt = (n, from, to) => Math.round((from + (to - from) * n / 6) / 12) * 12;
// The light of loop 1, 2, 3 (then round again), and of the night market. w = the world's light, a = the sky and haze. petal = tint of what drifts in the air.
const LOOPS = [null,
  { k: .62, night: .22, petal: C(.62, 1.25, .95), w: { sun: C(.86, 1, .58), hor: C(.86, 1.35, .98), zen: C(.20, .52, .58), low: C(.24, .42, .34), fog: C(.52, .84, .68), si: 6.2, lamp: 3.4 }, a: { zen: C(.05, .30, .36), sky: C(.48, .88, .72), haze: C(.50, .84, .66), glow: C(.95, 1.15, .50), sun: C(.86, 1, .58) } },
  { k: .66, night: .34, petal: C(1.35, .62, .92), w: { sun: C(1, .52, .50), hor: C(1.40, .62, .80), zen: C(.42, .20, .52), low: C(.42, .20, .26), fog: C(.92, .42, .52), si: 6.0, lamp: 4 }, a: { zen: C(.22, .07, .30), sky: C(.90, .34, .46), haze: C(.92, .40, .50), glow: C(1.35, .52, .36), sun: C(1, .52, .46) } },
  { k: .70, night: .62, petal: C(.86, .80, 1.45), w: { sun: C(.74, .74, 1), hor: C(.66, .60, 1.25), zen: C(.18, .14, .50), low: C(.22, .20, .40), fog: C(.42, .38, .80), si: 5.0, lamp: 6 }, a: { zen: C(.05, .035, .22), sky: C(.36, .32, .78), haze: C(.42, .37, .80), glow: C(.80, .62, 1.30), sun: C(.74, .74, 1) } }];
const MARKET = { k: 1, night: .9, petal: C(1, 1, 1), w: { sun: C(1, .62, .36), hor: C(.62, .36, .30), zen: C(.14, .11, .26), low: C(.34, .20, .13), fog: C(.20, .13, .20), si: 2.6, env: 1, lamp: 7 }, a: { zen: C(.02, .02, .07), sky: C(.11, .08, .18), haze: C(.20, .12, .17), glow: C(.55, .26, .12), sun: C(1, .62, .36) } };

export function buildJourney({ kinds, sets, dress, bankY, Layout, Kind, group, U, levelOf, cur }) {
  const mine = [], own = (n, parts, cap, cast) => { if (!parts.length) return null; const k = new Kind(group, n, parts, cap, cast); mine.push(k); return k; };
  const wood = C(.20, .125, .07), dark = C(.075, .05, .035), rope = C(.50, .36, .18), pale = C(.42, .30, .13), plain = sets.plain;

  // ---------- the rooftop road: the tea house's own roof, pressed almost flat, one row for each lane ----------
  const ghost = m => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { was(sh, r); // while the camera itself goes up or down through the roof, the part right in front of it is thinned out
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ float g=smoothstep(3.5,3.9,cameraPosition.y)*(1.-smoothstep(5.,5.8,cameraPosition.y))*(1.-smoothstep(5.,10.,vViewPosition.z)); if(g>.01&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<g) discard; }`); }; m.customProgramCacheKey = () => key + 'ghost'; return m; };
  const press = g => { const p = g.attributes.position, I = g.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if (p.getY(I[i]) > -1.3 && p.getY(I[i + 1]) > -1.3 && p.getY(I[i + 2]) > -1.3) keep.push(I[i], I[i + 1], I[i + 2]);
    g.setIndex(keep); const n = g.attributes.normal, v = new THREE.Vector3(), Q = .16; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -.07) { p.setY(i, -.07 + (y + .07) * Q); v.fromBufferAttribute(n, i); if (Math.abs(v.x) > .1) { v.x *= Q * 1.6; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } } else if (y > 0) p.setY(i, 0); p.setZ(i, Math.max(-8, Math.min(0, p.getZ(i)))); } return g; };
  const roofParts = sets.pull('platforms_corridor', n => n === 'plat_roof' || n === 'plat_roof_edge', 'keep').map(p => ({ geometry: press(p.geometry), material: ghost(dress(p.material.clone(), { fall: .5, road: 1 })) }));
  for (const p of roofParts) if (p.material.userData.dressed && !p.material.map) p.material.name = p.material.name || 'edge';
  const box = (w, h, l) => new THREE.BoxGeometry(w, h, l);
  const beams = []; for (const z of [-1, -5]) { beams.push([box(11.6, .20, .22), wood, at(0, -.40, z)]); for (const s of sides) { beams.push([box(.22, ROAD_Y - .3, .22), wood, at(s * 5.55, -.3 - (ROAD_Y - .3) / 2, z)]); beams.push([cyl(.07, 1.5, 7), dark, at(s * 5.05, -.95, z, 0, 0, s * -.72)]); } }
  for (const s of sides) beams.push([box(.10, .30, 8), dark, at(s * 4.63, -.22, -4)]);
  const roof = own('road_roof', roofParts, 66, false), beam = own('road_beam', [{ geometry: fuse(beams), material: ghost(dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { fall: 0, road: 1 })) }], 20, false);
  // far away the same road is a few flat strips in the same colours
  const strips = []; for (const [x, w, y, c] of [[-3, .92, 0, C(.72, .50, .28)], [0, .92, 0, C(.72, .50, .28)], [3, .92, 0, C(.72, .50, .28)], [-1.5, 2.1, -.10, C(.10, .125, .16)], [1.5, 2.1, -.10, C(.10, .125, .16)], [-4.05, 1.2, -.10, C(.10, .125, .16)], [4.05, 1.2, -.10, C(.10, .125, .16)]]) strips.push([box(w, .12, 8), c, at(x, y - .06, -4)]);
  const roofFar = own('road_roof_far', [{ geometry: fuse(strips), material: plain }], 24, false);
  const lay = (K, x, y, s, len, drop) => { if (!K || K.n >= K.cap) return; const d = K.a.array, o = K.n++ * 16; d.fill(0, o, o + 16); d[o] = d[o + 5] = d[o + 15] = 1; d[o + 9] = drop / 8; d[o + 10] = len / 8; d[o + 12] = x; d[o + 13] = y; d[o + 14] = -s; K.h = (K.h * 31 + x * 3.7 + y * 911.7 + s * 7.13 + drop * 53.1 + len) % 1e9; };
  const cable = own('road_cable', [{ geometry: fuse([...sides.map(x => [new THREE.CylinderGeometry(.07, .07, 8, 8).rotateX(Math.PI / 2), pale, at(x * .72, -.42, -4)]), ...[-1, -3, -5, -7].map(z => [box(1.7, .07, .12), wood, at(0, -.36, z)])]), material: plain }], 8, true);
  const ramp = { s: NaN, t: 0 }; let up = false, step = 0, chefS = 0;
  // plat_high: three lanes, any length. plat_high_ramp: its end; it lies flat overhead and swings down when the sim opens it (p.shut false). plat_high_lift: one deck on two slanting rails
  const span = (p, put) => {
    const g = levelOf(Math.floor((p.s + .1) / TILE)), y = g + p.y, isRamp = p.kind === 'plat_high_ramp'; if (p.kind === 'plat_high_lift') { const d = p.ds || p.s, h = y + (p.up || 0), f = p.flat || 0, rise = (p.y1 || ROAD_Y) - p.y; put('plat_lift', p.x, h, d); lay(cable, p.x, y, p.s + f, (p.len - f) / 2, -rise / 2); lay(cable, p.x, y + rise / 2, p.s + f + (p.len - f) / 2, (p.len - f) / 2, -rise / 2); return; } const n = Math.max(1, Math.round(p.len / 8)), l = p.len / n; let drop = 0;
    if (isRamp) { if (ramp.s !== p.s) { ramp.s = p.s; ramp.t = 0; } if (p.shut === undefined ? up && p.s - chefS < 48 : !p.shut) ramp.t += step; const t = Math.min(1, ramp.t / 1.1); drop = p.y * (t < 1 ? t * t * (2.6 - 1.6 * t) : 1); }
    for (let k = 0; k < n; k++) { if (p.s + k * l - chefS > 42) lay(roofFar, 0, y - drop * k / n, p.s + k * l, l, drop / n); else for (let x = -3; x < 4; x += 3) lay(roof, x, y - drop * k / n, p.s + k * l, l, drop / n); if (!isRamp) { lay(beam, 0, y, p.s + k * l, l, 0); const sd = k % 2 ? 1 : -1; put('plat_post', sd * 4.72, y + 1.35, p.s + k * l + 4, 1, 1, -sd); } }
  };
  const ROADS = 10, road = { a: new Int32Array(ROADS).fill(-1), b: new Int32Array(ROADS).fill(-2), n: 0 };
  const inRoad = n => { for (let i = 0; i < ROADS; i++) if (n >= road.a[i] && n <= road.b[i]) return true; return false; }, roadAt = t => !!t.high || inRoad(t.index);
  // the street under and beside it: tea houses shoulder to shoulder, no path gates, nothing that would poke through the road
  const street = Array.from({ length: 3 }, (_, i) => { const R = rng(i * 911 + 71), L = new Layout(); for (const sd of sides) {
    const n = (sd < 0) === (i % 2 > 0) ? 'bank_l' : 'bank_r', f = (n === 'bank_l') !== (sd < 0); L.put(n, 0, 0, f ? TILE : 0, f ? Math.PI : 0); const turn = (s, len) => sd < 0 ? [s, 0] : [s + len, Math.PI];
    for (let k = 0; k < 3; k++) { const [a, r] = turn(k * 8, 8), sy = 1.12 + ((k * 2 + i + (sd > 0 ? 1 : 0)) % 3) * .13; L.put('set_house', sd * 7.75, .02 + 3.6 * sy, a, r, 1, sy); }
    for (let k = 0; k < 1; k++) { const [a, r] = turn(3 + R() * 9, 10), sy = 1.45 + R() * .35; L.put('set_house', sd * (12.6 + R()), bankY(12) - .3 + 3.6 * sy, a, r, 1.2, sy); }
    for (let k = 0; k < 3; k++) { const s = 2 + k * 8 + R() * 3; L.put(R() < .5 ? 'set_basket' : 'set_crate', sd * 6.05, 0, s, R() * TAU, .55); if (R() < .6) L.put('set_barrel_far', sd * 6.0, .72, s + 2.2, R() * TAU, .78, .78, 0, Math.PI / 2); }
    for (let k = 0; k < 4; k++) { const x = 17 + R() * 11; L.put(R() < .6 ? 'tree_blossom_far' : 'tree_maple_far', sd * x, bankY(x) - .4, 2 + k * 6 + R() * 3, R() * TAU, 1.5 + R() * .5); }
    L.put('tree_blossom_far', sd * 10.4, bankY(10) - .2, 6 + R() * 12, R() * TAU, 1.25, 1.5); } for (const k in L.l) if (!kinds[k]) delete L.l[k]; return L.done(); });

  // ---------- signs of the boss to come, laid over the usual tiles, more of them the nearer he is (step 0 to 4) ----------
  const over = {}; for (const id of IDS) over[id] = Array.from({ length: OMEN }, (_, e) => { const R = rng(e * 631 + id.length * 37), L = new Layout(), n = 1 + e; for (const sd of sides) {
    const turn = (s, len) => sd < 0 ? [s, 0] : [s + len, Math.PI], spot = k => (k + .5 + (R() - .5) * .5) * TILE / n;
    if (id === 'barrels') for (let k = 0; k < n; k++) { const x = 6.9 + R() * 2.2, lie = R() < .65; L.put('set_barrel', sd * x, bankY(x) + (lie ? -.03 : .72), spot(k), R() * TAU, .85, .85, lie ? R() * .3 : 0, lie ? 0 : Math.PI / 2); }
    if (id === 'kitchen') { for (let k = 0; k < Math.min(2, n); k++) { const x = 6.75; L.put(R() < .5 ? 'set_bowls' : 'set_basket', sd * x, 0, spot(k), R() * TAU, .62); L.put('set_pot', sd * (x + .9), .1, spot(k) + 1.2, R() * TAU, .5); } if (e > 1) L.put('set_noren', sd * 7.7, .05, 9 + sd * 4, sd * -Math.PI / 2, .95); if (e > 2 && sd > 0) for (let k = 0; k < e - 2; k++) L.put('set_string', 0, 0, 12 - k * 12, 0, 1); }
    if (id === 'pot') { if (e || sd > 0) { const [a, r] = turn(8.5 + sd * 3 * (e % 2), 5); L.put('set_rack', sd * 7.1, bankY(7.1) - .02, a, r, 1); } for (let k = 0; k < n; k++) { const x = 8.4 + R() * 2.5, sc = .55 + R() * .2 * n; L.put('set_pot', sd * x, bankY(x) - .15, spot(k), R() * TAU, sc, sc, (R() - .5) * .7, (R() - .5) * .7); } } }
    for (const k in L.l) if (!kinds[k]) delete L.l[k]; return L.done(); });
  const omenAt = t => { if (leg.boss < 0 || t.view === 'side' || t.feature === 'shrine_small' || roadAt(t)) return null; const e = OMEN - (leg.tile - t.index); return e >= 0 && e < OMEN ? over[IDS[leg.boss]][e] : null; };
  // before the Barrel Run some barrels come loose and roll down the left bank to the edge of the path as he comes near
  const loose = own('omen_barrel', sets.pull('barrel_sake', () => true), 8, false), LOOSE = [[1, 9.5], [2, 3], [2, 15.5], [3, 9], [3, 21], [4, 3], [4, 11], [4, 20]], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(.85, .85, .85);
  const roll = st => { if (!loose || IDS[leg.boss] !== 'barrels') return; for (let i = 0; i < LOOSE.length; i++) { const tile = leg.tile - OMEN + LOOSE[i][0], s = tile * TILE + LOOSE[i][1], d = s - st.s; if (d < -8 || d > 110) continue; const u = sat((30 - d) / 20), e = u < 1 ? 1 - (1 - u) * (1 - u) : 1, x = -11.5 + 5.1 * e, rock = u < 1 ? 0 : .10 * Math.exp(-(10 - d) * .35) * Math.sin((10 - d) * 1.4);
      P.set(x, levelOf(tile) + bankY(x) - .02 + .43, -s); Q.setFromAxisAngle(Y, Math.PI / 2 + (i % 3 - 1) * .16); Q2.setFromAxisAngle(X, -(5.1 * e) / .43 + rock + i); Q.multiply(Q2); M.compose(P, Q, S); V.set(0, -.425, 0).applyQuaternion(Q); M.elements[12] += V.x; M.elements[13] += V.y; M.elements[14] += V.z; M.toArray(loose.a.array, loose.n++ * 16); loose.h = loose.h * 31 % 1e9 + x * 97 + rock * 911 + s; } }, V = new THREE.Vector3();

  // ---------- the five lanterns ----------
  // two crooked poles, a rope between them with five small lanterns, a big one under each crook. n of the five small ones burn at lantern n
  const slot = [new THREE.Vector4(0, 0, -1, 0), new THREE.Vector4(0, 0, -1, 0), new THREE.Vector4(0, 0, -1, 0)], uSlot = { value: slot };
  const sag = x => 5.28 - .55 * (1 - (x / 4.4) ** 2), pw = []; for (const s of sides) { const c = new THREE.CatmullRomCurve3([[5.5, -.2], [5.42, 2], [5.5, 4.2], [5.2, 5.25], [4.4, 5.3]].map(p => new THREE.Vector3(s * p[0], p[1], 0))); pw.push([new THREE.TubeGeometry(c, 20, .11, 8), wood]); pw.push([new THREE.SphereGeometry(.13, 8, 6), dark, at(s * 4.4, 5.3, 0)]); for (const y of [.9, 1.02, 1.14, 3.6, 3.72]) pw.push([new THREE.TorusGeometry(.13, .035, 5, 10), rope, at(s * 5.45, y, 0, Math.PI / 2)]); pw.push([cyl(.015, .75, 5), rope, at(s * 4.4, 4.95, 0)]); pw.push([cyl(.34, .30, 9, .24), C(.22, .22, .21), at(s * 5.5, .1, 0)]); }
  for (let i = 0; i < 16; i++) { const a = -4.4 + i * .55, b = a + .55, ya = sag(a), yb = sag(b); pw.push([cyl(.02, Math.hypot(.55, yb - ya) + .02, 5), rope, at((a + b) / 2, (ya + yb) / 2, 0, 0, 0, Math.atan2(yb - ya, .55) - Math.PI / 2)]); }
  const post = own('mile_post', [{ geometry: fuse(pw), material: plain }], 4, true);
  const lampGeo = (() => { const paper = C(.90, .82, .68), red = C(.78, .10, .05), l = [], ribs = []; for (let i = 0; i <= 26; i++) { const y = -1 + i / 13, r = .30 + .72 * Math.sqrt(Math.max(0, 1 - y * y * .93)); ribs.push([r - (i % 2 ? .035 : 0), y]); }
    for (const [a, b, c] of [[0, 5, red], [5, 21, paper], [21, 26, red]]) l.push([lathe(ribs.slice(a, b + 1), 26), c]); for (const e of sides) l.push([cyl(.40, .16, 20), dark, at(0, e * 1.04, 0)]); l.push([cyl(.05, .5, 6), red, at(0, -1.36, 0)]); l.push([cyl(.10, .34, 8, .05), red, at(0, -1.72, 0)]); return fuse(l); })();
  const lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, emissive: 0xffffff }); lampMat.onBeforeCompile = sh => { sh.uniforms.uSlot = uSlot; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aL; uniform vec4 uSlot[3]; uniform float uTime; varying vec3 vLamp;`).replace('#include <begin_vertex>', `vec4 S=uSlot[int(aL.x)]; float big=1.-step(1.5,aL.y), i=aL.y-2., t=S.z-(1.-big)*(.30+.13*i), on=step(0.,S.z)*step(0.,t)*max(big,step(i+.5,S.w)), x=big>.5?(aL.y<.5?-4.4:4.4):(i-2.)*1.35, top=big>.5?4.62:4.73+.55*(x/4.4)*(x/4.4)-.04;
      float sz=(big>.5?.70:.27)*(1.+on*.34*exp(-t*4.5)*cos(t*21.))*step(.5,S.w), a=.045*sin(uTime*1.5+aL.y*2.+S.x)+on*.38*exp(-t*1.3)*sin(t*6.+aL.y), b=.03*sin(uTime*1.1+aL.y); vec3 q=position*sz; q.y-=(big>.5?.70:.29); q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z); q.z+=q.y*b;
      vec3 transformed=q+vec3(x,top+S.y,-S.x); vLamp=vec3(on*clamp(t*(big>.5?1.5:4.),0.,1.),position.y*.5+.5,on*exp(-t*2.2)+step(4.5,S.w));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vLamp;').replace('#include <emissivemap_fragment>', `float fill=smoothstep(vLamp.y-.10,vLamp.y+.10,vLamp.x*1.25-.1); // the light climbs up inside the paper
      totalEmissiveRadiance=vColor.rgb*vColor.rgb*vec3(1.,.56,.20)*fill*(1.9+2.*vLamp.z+.16*sin(uTime*9.+vWorldLamp))*(1.15-.55*abs(vLamp.y-.5)); diffuseColor.rgb*=mix(vec3(.30,.33,.42),vec3(1.),fill);`.replace('+vWorldLamp', '')); };
  lampMat.customProgramCacheKey = () => 'mile_lamp'; lampMat.name = 'mile_glow';
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 21), aL = new Float32Array(42); for (let i = 0; i < 21; i++) { aL[i * 2] = i / 7 | 0; aL[i * 2 + 1] = i % 7; lamps.setMatrixAt(i, M.identity()); } lampGeo.setAttribute('aL', new THREE.InstancedBufferAttribute(aL, 2)); lamps.frustumCulled = false; lamps.name = 'mile_lamp'; group.add(lamps);
  // the light they throw: pools on the path, halos, a ring that runs out over the steps, sparks that whirl up, and fireflies that fly on ahead to show the way
  const light = (() => { const T = [], R = rng(19); for (let s = 0; s < 3; s++) { for (let i = 0; i < 2; i++) T.push([0, i, s], [1, i, s]); for (let i = 0; i < 5; i++) T.push([2, i, s]); T.push([3, 0, s], [3, 1, s]); for (let i = 0; i < 64; i++) T.push([4, i % 2, s]); for (let i = 0; i < 26; i++) T.push([5, i, s]); }
    const g = instanced(new THREE.PlaneGeometry(2, 2), T.length, { aT: [3, (i, o) => { o[0] = T[i][0]; o[1] = T[i][1]; o[2] = T[i][2]; }], aR: [4, (i, o) => { for (let j = 0; j < 4; j++) o[j] = R(); }] });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uSlot, uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 aT; attribute vec4 aR; uniform vec4 uSlot[3]; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vK;
      void main(){ vec4 S=uSlot[int(aT.z)]; float k=aT.x, t=S.z, n=S.w, fin=step(4.5,n), r=0., a=0., sd=aT.y<.5?-1.:1., flick=1.+.07*sin(uTime*8.+aT.y*3.+S.x); vec3 p=vec3(0.); vec2 flat_=vec2(0.); vU=position.xy; vK=k; vC=mix(vec3(1.,.55,.18),vec3(1.,.40,.13),fin);
        if(t>=0.&&n>.5){ float in_=1.-exp(-t*3.);
          if(k<.5){ p=vec3(sd*3.9,.09,0.); r=3.3*in_; a=.55*flick*in_*(1.+3.*exp(-t*1.8)); flat_=position.xy; }
          else if(k<1.5){ p=vec3(sd*4.4,3.92,0.); r=2.1+2.6*exp(-t*2.2); a=(.34+2.*exp(-t*2.4))*flick*in_; }
          else if(k<2.5){ float q=t-.30-.13*aT.y, x=(aT.y-2.)*1.35; if(q>0.&&aT.y+.5<n){ p=vec3(x,4.42+.55*(x/4.4)*(x/4.4),0.); r=.75+1.5*exp(-q*4.); a=.5+3.4*exp(-q*4.); } }
          else if(k<3.5){ float q=t-.12-aT.y*(.55-.2*fin); if(q>0.&&(aT.y<.5||fin>.5)){ p=vec3(0.,.12,0.); r=1.+(10.+4.*fin)*(1.-exp(-q*2.1)); a=3.6*exp(-q*2.); flat_=position.xy; } }
          else if(k<4.5){ float q=t-aR.x*.35, L=1.3+1.5*aR.y; if(q>0.&&q<L){ float e=1.-exp(-q*2.4), an=aR.z*6.283+q*(2.+3.*aR.w)*sd; p=vec3(sd*4.4+cos(an)*(.5+1.7*e*aR.w)-sd*e*1.2*aR.y,3.7+(aR.y*2.6-.5)*e+q*.25-.35*q*q*aR.w,sin(an)*(.5+1.7*e)); r=.07+.08*aR.x; a=6.*(1.-q/L)*(.6+.4*sin(uTime*24.+aR.z*40.))*(1.+.6*fin); } }
          else { float q=t-.45-aR.x*.7, L=2.3+aR.y; if(q>0.&&q<L){ float e=1.-exp(-q*.85); p=vec3((aR.z-.5)*8.4*(1.-.3*e)+.5*sin(q*4.+aR.w*20.),4.2-2.6*smoothstep(0.,1.2,q)+1.5*aR.w+.25*sin(q*6.+aR.x*30.),-(52.+16.*aR.y)*e); r=.10+.08*aR.w; a=6.*smoothstep(0.,.2,q)*(1.-smoothstep(L-.8,L,q)); vC=vec3(1.,.72,.26); } } }
        if(a<=0.){ gl_Position=vec4(2.,2.,2.,1.); vC=vec3(0.); return; } vec3 transformed=p+vec3(flat_.x*r,S.y,-S.x-flat_.y*r);
        #include <project_vertex>
        if(flat_==vec2(0.)) gl_Position+=projectionMatrix*vec4(position.xy*r,0.,0.); vC*=a*exp(mvPosition.z*.012); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vK; void main(){ float d=length(vU); if(d>1.) discard; float a=vK>2.5&&vK<3.5?smoothstep(.62,.90,d)*smoothstep(1.,.93,d):vK>3.5?pow(1.-d,1.6)*1.4:pow(1.-d,2.4); gl_FragColor=vec4(vC*a,1.); }` })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'mile_light'; group.add(m); return m; })();
  // lit[n] = seconds since lantern n was lit, or -1
  const lit = new Float32Array(6).fill(-1), leg = { from: 0, to: GAUNTLETS[0].start * TILE, boss: 0, tile: GAUNTLETS[0].start, set: false }; let pulse = 0, was = -1;
  const place = new Float32Array(6).fill(1e9); let key = -1, kWas = -1;
  const setLeg = (from, to, boss, told) => { for (let n = 1; n < 6; n++) place[n] = lanternAt(n, from, to); leg.from = from; leg.to = to; leg.boss = typeof boss === 'string' ? IDS.indexOf(boss) : boss; leg.tile = Math.round(to / TILE); leg.set = told; lit.fill(-1); was = -1; sets.omen(IDS[leg.boss] || '', leg.tile - OMEN, leg.tile); dirty = true; };
  // the sim says how far he is (journey.k) towards which boss (journey.next). In a ravine k stands still and the boss moves further off: what is not yet lit moves with him
  const findLeg = (s, j) => { if (!leg.set && j && j.k !== undefined) { if (j.k > 0 && j.k < 1 && j.k !== kWas) { const n = j.next, a = n ? GAUNTLETS[n - 1].start + GAUNTLETS[n - 1].len : 0, L = (GAUNTLETS[n].start - a) * TILE, to = Math.round((s + (1 - j.k) * L) / TILE) * TILE, id = (j.loop || 0) * 3 + n;
      if (id !== key || leg.boss !== n) { key = id; setLeg(to - L, to, n, false); } else if (to !== leg.to) { const d = to - leg.to; for (let i = 1; i < 6; i++) if (lit[i] < 0) place[i] += d; leg.from += d; leg.to = to; leg.tile = Math.round(to / TILE); sets.omen(IDS[n], leg.tile - OMEN, leg.tile); dirty = true; } } kWas = j.k; return; } if (leg.set && s < leg.to + 1) return; if (!leg.set && s >= leg.from - 1 && s < leg.to + 1) return; let from = 0; for (let k = 0; k < GAUNTLETS.length; k++) { const a = GAUNTLETS[k].start * TILE; if (s < a) { setLeg(from, a, k, false); return; } from = a + GAUNTLETS[k].len * TILE; } if (leg.boss >= 0) setLeg(from, 1e9, -1, false); }; // without the engine's call: the first round of the programme
  const lanterns = (dt, st) => {
    const j = st.journey; pulse = 0; if (leg.boss >= 0) for (let n = 1; n < 6; n++) { const s = place[n], on = st.s > s - 16 || j && j.lantern >= n && s - st.s < 60; if (on && lit[n] < 0) lit[n] = st.s > s + 6 ? 99 : 0; else if (lit[n] >= 0) lit[n] += dt; const t = lit[n]; if (t >= 0 && t < 3) pulse = Math.max(pulse, (n > 4 ? 1.7 : 1.1) * ss(0, .35, t) * Math.exp(-t * 1.5)); }
    for (let i = 0; i < 3; i++) slot[i].w = 0; let any = false; if (leg.boss >= 0 && !market) for (let n = 1, c = 0; n < 6 && c < 3; n++) { const s = place[n]; if (s < st.s - 14 || s > st.s + 190) continue; c++; any = true; slot[n % 3].set(s, levelOf(Math.floor(s / TILE)) + (up && inRoad(Math.floor(s / TILE)) ? ROAD_Y : 0), lit[n], n); post?.one(0, slot[n % 3].y, s); }
    if (warm > 0) { any = true; slot[0].set(st.s + 14, 0, .5, 5); post?.one(0, 0, st.s + 14); } lamps.visible = any; light.visible = any && (slot[0].z >= 0 || slot[1].z >= 0 || slot[2].z >= 0);
  };

  // ---------- petal trails: blossom, maple, moonlight. They hang where he ran, and curl off his path ----------
  const trail = (() => { const R = rng(8), petal = new THREE.PlaneGeometry(1, 1, 1, 2), n = 190, u = { uStyle: { value: 0 }, uA: { value: 0 } }; for (let i = 0, p = petal.attributes.position; i < p.count; i++) p.setZ(i, p.getY(i) ** 2 * .5);
    const m = new THREE.Mesh(instanced(petal, n, { aP: [4, (i, o) => { for (let j = 0; j < 4; j++) o[j] = R(); }] }), fx(u, `attribute vec4 aP; uniform float uT,uStyle,uSide; uniform vec4 uChef; uniform vec2 uPast[${PAST}]; varying vec2 vU; varying float vA,vR; vec2 pastAt(float b){ float f=clamp(b,0.,${PAST - 1}.-.001); int i=int(f); return mix(uPast[i],uPast[min(i+1,${PAST - 1})],fract(f)); }
      void main(){ float L=5.5, z0=uChef.z+.35+L, z=z0-mod(z0-aP.x*L,L), b=z-uChef.z, e=b/L; vec2 h=pastAt(b); float r=aP.w, an=aP.y*6.283+b*(uStyle>1.5?1.5:.9)+uT*.8, R=.10+.42*aP.z*(.35+e); vec3 w=vec3(h.x+cos(an)*R,h.y+.75+sin(an)*R*1.1+(aP.z-.5)*.55+(uStyle>1.5?.35*e:-.55*e*e),z); w.y=max(w.y,.05);
        float a1=r*30.+uT*(1.5+2.*r), a2=aP.y*20.+uT*1.3; mat3 A=mat3(cos(a2),0.,-sin(a2),0.,1.,0.,sin(a2),0.,cos(a2)), B=mat3(1.,0.,0.,0.,cos(a1),sin(a1),0.,-sin(a1),cos(a1)); float sz=(uStyle<.5?.135:uStyle<1.5?.175:.12)*(.7+.6*r)*(1.-.45*e); vec4 mvPosition=viewMatrix*vec4(w+(uStyle>1.5?vec3(0.):A*B*(position*sz)),1.); if(uStyle>1.5) mvPosition.xy+=position.xy*sz*(1.1+.5*sin(uT*9.+r*40.));
        vU=uv*2.-1.; vR=r; vA=smoothstep(.0,.5,b)*(1.-smoothstep(.55,1.,e))*smoothstep(1.,5.,uChef.w)*smoothstep(1.2,2.6,-mvPosition.z);
        #include <project_vertex>
      }`, `varying vec2 vU; varying float vA,vR; uniform float uStyle,uA; void main(){ vec2 q=vU; float a; vec3 c;
        if(uStyle<.5){ float w=.62*sqrt(max(0.,1.-q.y*q.y))*(.75+.35*q.y), notch=smoothstep(.0,.22,abs(q.x)+(.88-q.y)); a=smoothstep(w+.05,w-.05,abs(q.x))*notch; c=mix(vec3(1.25,.38,.58),vec3(1.35,.86,.95),smoothstep(-.8,.7,q.y)); }
        else if(uStyle<1.5){ float an=atan(q.x,q.y), l=length(q), pt=.46+.46*pow(abs(cos(an*2.5)),1.5); a=smoothstep(pt+.05,pt-.05,l); c=mix(vec3(1.5,.55,.08),vec3(1.2,.12,.04),smoothstep(.1,.8,l+vR*.3)); }
        else { float l=length(q); a=clamp(.055/(abs(q.x*q.y)*5.+.045)*(1.-l),0.,1.)*step(l,1.); c=mix(vec3(.75,1.05,1.9),vec3(1.7,1.75,2.),1.-l); }
        a*=vA*uA; if(a<.01) discard; gl_FragColor=vec4(c,a); }`)); m.frustumCulled = false; m.renderOrder = 961; m.name = 'petal_trail'; m.visible = false; group.parent.add(m); return { m, u }; })();
  const TRAILS = { blossom: 1, maple: 2, moon: 3 };

  // ---------- turning the light ----------
  let warm = 10, dirty = true, market = false, chill = 0, kept = null, keptK = 0;
  const turn = (dt, st) => { const n = st.journey?.loop || 0, want = market ? MARKET : n > 0 ? LOOPS[1 + (n - 1) % 3] : null; if (want && LOOK.set !== want) { LOOK.set = want; LOOK.k = market ? 1 : 0; LOOK.run = 3; } const goal = want ? want.k : 0; if (LOOK.k !== goal) { LOOK.k = market || Math.abs(goal - LOOK.k) < .002 ? goal : LOOK.k + Math.sign(goal - LOOK.k) * Math.min(Math.abs(goal - LOOK.k), dt * .25); LOOK.run = 3; } if (!LOOK.k && LOOK.set) LOOK.set = null; if (LOOK.set) A.uStrange.value.setRGB(1, 1, 1).lerp(LOOK.set.petal, LOOK.k); else A.uStrange.value.setRGB(1, 1, 1); };
  return {
    roadAt, omenAt, span, mine, lit, leg, light, place, get market() { return market; }, get pulse() { return pulse; }, get chill() { return chill; }, get warming() { return warm > 0; },
    street: i => street[((i % 3) + 3) % 3], marketAt: i => sets.lay('kitchen', i), setLeg: (from, to, boss) => setLeg(from, to, boss, true),
    setMarket(on) { if (market === !!on) return; market = !!on; dirty = true; if (on) { kept = LOOK.set; keptK = LOOK.k; } else { LOOK.set = kept; LOOK.k = keptK; LOOK.run = 3; } },
    clear() { leg.set = false; key = kWas = -1; place.fill(1e9); leg.from = 0; leg.to = -9; lit.fill(-1); road.a.fill(-1); road.b.fill(-2); ramp.s = NaN; dirty = true; },
    begin(dt, st) {                                                 // before the tiles are laid; true when they must be laid again
      for (let i = 0; i < mine.length; i++) mine[i].n = mine[i].h = 0; step = dt; chefS = st.s; up = !!st.high?.on || st.y > 3.4; findLeg(st.s, st.journey);
      const T = st.platforms; if (T) for (let i = 0; i < T.length; i++) { const p = T[i]; if (p.kind !== 'plat_high' && p.kind !== 'plat_high_ramp' && p.kind !== 'plat_high_lift') continue; const a = Math.floor((p.s + .1) / TILE), b = Math.floor((p.s + p.len - .1) / TILE); let had = false; for (let k = 0; k < ROADS; k++) if (road.a[k] === a && road.b[k] === b) had = true; if (!had) { road.a[road.n] = a; road.b[road.n] = b; road.n = (road.n + 1) % ROADS; dirty = true; } }
      turn(dt, st); lanterns(dt, st); roll(st); const cold = IDS[leg.boss] === 'pot' && st.s > leg.to - OMEN * TILE ? ss(leg.to - OMEN * TILE, leg.to - 20, st.s) : sets.at.id === 'pot' && st.boss ? 1 : 0; chill += (cold - chill) * (1 - Math.exp(-dt * 1.2)); if (chill < .002) chill = 0; A.uChill.value = chill * .8;
      const k = typeof st.trail === 'string' ? TRAILS[st.trail] || 0 : st.trail || 0; trail.m.visible = k > 0 || warm > 0; if (k) trail.u.uStyle.value = k - 1; trail.u.uA.value += ((k ? .95 : 0) - trail.u.uA.value) * (1 - Math.exp(-dt * 4));
      if (warm > 0) { const y = cur(); for (let x = -3; x < 4; x += 3) lay(roof, x, y + 4.2, st.s + 12, 8, 0); lay(beam, 0, y + 4.2, st.s + 12, 8, 0); lay(roofFar, 0, y + 4.2, st.s + 20, 8, 0); lay(cable, 0, y + 3, st.s + 12, 8, 0); if (loose && !loose.n) { M.makeTranslation(-5, y + .5, -st.s - 9).toArray(loose.a.array); loose.n = 1; loose.h = st.s; } if (--warm === 0) dirty = true; }
      const d = dirty; dirty = false; return d;
    },
    end() { for (let i = 0; i < mine.length; i++) mine[i].done(); },
  };
}
