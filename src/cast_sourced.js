// The five characters that came ready rigged and animated (assets/cast/sourced, CC0, see qa/CAST_CREDITS.md).
// They play their own clips; MAP says which piece of which clip stands for each of the contract's phases. Same calls as Actor in cast.js.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// name: [clip, from, to, seconds it takes, loops]. Things leave the hand 0.10 s into throw, so wind ends 0.10 s before the clip's own release.
export const MAP = {
  gardener: { height: 1.66, idle: ['idle', 0, 1.07, 2.1, 1], spot: ['pickup', 0, 1.3, .8], wind: ['throw', 0, .55, 1], throw: ['throw', .55, 1.3, .75], react: ['hit', 0, .67, 1], react_hit: ['cheer', 0, 1.67, 1.67, 1] },
  cutter: { height: 1.66, idle: ['idle', 0, 1.07, 2.1, 1], spot: ['cheer', 0, 1.2, .8], wind: ['chop', 0, .6, 1], throw: ['chop', .6, 1.35, .75], wind_high: ['cut', 0, .3, 1], throw_high: ['cut', .3, 1.05, .75], react: ['hit', 0, .67, 1], react_hit: ['cheer', 0, 1.67, 1.67, 1] },
  boar: { height: 1.1, idle: ['idle', 0, 3.33, 3.33, 1], spot: ['headbutt', 0, 1, .8], wind: ['headbutt', 0, .36, 1], run: ['run', 0, .5, .5, 1] },
  kappa: { height: 1.4, idle: ['idle', 0, 1, 1.4, 1], spot: ['rise', 0, .33, .8], wind: ['throw', 0, .24, 1], throw: ['throw', .24, .83, .6], react: ['duck', 0, 1.67, 1.67], react_hit: ['wave', 0, 1.67, 1.67] },
  koi: { height: 1, idle: ['swim', 0, 2.29, 2.29, 1], leap: ['leap', 0, 1, 1] },
};
// all skinned parts become one mesh; plain colours move into the vertices, so a body is one draw call
function join(scene) {
  const parts = []; scene.traverse(o => { if (o.isSkinnedMesh) parts.push(o); }); const first = parts[0], mapped = !!first.material.map; if (parts.length > 1) {
    const geo = parts.map(p => { const g = p.geometry.clone(), n = g.attributes.position.count; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k) && !(mapped && k === 'uv')) g.deleteAttribute(k);
      if (!mapped) { const c = new Float32Array(n * 3), m = p.material.color; for (let i = 0; i < n; i++) { c[i * 3] = m.r; c[i * 3 + 1] = m.g; c[i * 3 + 2] = m.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } return g; });
    const one = mergeGeometries(geo); if (one) { first.geometry = one; first.material = first.material.clone(); if (!mapped) { first.material.color.set(0xffffff); first.material.vertexColors = true; } for (const p of parts.slice(1)) p.removeFromParent(); }
  }
  scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.roughness = .85; if (o.material.map) o.material.map.anisotropy = 4; } });
}
export function sourcedKind(gltf, who) {
  join(gltf.scene); const clips = {}, by = {}; for (const a of gltf.animations) by[a.name] = a;
  for (const n in MAP[who]) { const m = MAP[who][n]; if (Array.isArray(m)) clips[n] = { name: n, src: m[0], from: m[1], to: Math.min(m[2], by[m[0]].duration), len: m[3], loop: !!m[4] }; }
  return { who, sourced: true, rig: { height: MAP[who].height }, clips, anims: by, scene: gltf.scene };
}
// The boar: a chunky carved body in loose parts (assets/stage3/boar_new.glb), moved by hand here. Same calls as Sourced. He faces +z.
export class Boar {
  constructor(kind) {
    this.kind = kind; this.object = new THREE.Group(); this.object.rotation.order = 'YXZ'; const b = this.body = kind.model.clone(); b.scale.setScalar(.78); this.object.add(b); this.p = {}; for (const n of ['body', 'head', 'jaw', 'tail', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br']) this.p[n] = b.getObjectByName(n);
    this.clip = null; this.t = 0; this.yaw = this.want = this.tilt = 0; this.target = new THREE.Vector3(); this.fresh = true; this.r = 0; this.w = 0; this.c = Math.random() * 9;
  }
  has(n) { return !!this.kind.clips[n]; }
  play(n, fade, at = 0) { const c = this.kind.clips[n] || this.kind.clips.idle; if (c === this.clip) return; this.clip = c; this.t = at; this.fresh = false; }
  update(dt, own = true) {
    if (!this.clip) return; if (own) this.t += dt; this.c += dt; const n = this.clip.name, e = 1 - Math.exp(-dt * 12), P = this.p; this.r += ((n === 'run' ? 1 : 0) - this.r) * e; this.w += ((n === 'wind' || n === 'spot' ? 1 : 0) - this.w) * e;
    const g = this.c * 19, r = this.r, w = this.w, paw = Math.sin(this.c * 13), S = Math.sin; this.body.position.y = r * Math.abs(S(g / 2)) * .16; this.body.rotation.x = r * S(g / 2) * .09 - w * .05; this.body.position.z = -w * .22 * Math.min(1, this.t * 2);
    P.leg_fl.rotation.x = r * S(g) * .95 + w * (.35 + .5 * paw); P.leg_fr.rotation.x = r * S(g + .5) * .95; P.leg_bl.rotation.x = r * S(g + 2.9) * .95 - w * .2; P.leg_br.rotation.x = r * S(g + 3.4) * .95 - w * .2;
    if (P.head) P.head.rotation.set(w * .42 + r * (.2 + .08 * S(g)) + (1 - r) * .05 * S(this.c * 2), (1 - r - w) * .3 * S(this.c * .9), w * .06 * S(this.c * 30)); if (P.jaw) P.jaw.rotation.x = .1 + w * .25 + r * .16; if (P.tail) P.tail.rotation.set(-r * .7, .5 * S(this.c * 12), 0);
    let d = (this.want - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.yaw += d * (1 - Math.exp(-9 * dt)); this.object.rotation.set(-this.tilt, this.yaw, 0);
  }
  place(x, y, z) { this.object.position.set(x, y, z); }
}
export const boarKind = gltf => { gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); const clips = {}; for (const n of ['idle', 'spot', 'wind', 'run', 'react']) clips[n] = { name: n, len: 1, loop: n === 'idle' || n === 'run' }; return { who: 'boar', sourced: true, rig: { height: 1.1 }, clips, model: gltf.scene }; };
// Straw hat and rake for the gardener, headcloth and billhook for the cutter; the bought hood and axe go.
export function dress(kind, hat, tool, who) {
  const drop = [], head = kind.scene.getObjectByName('head'), hand = kind.scene.getObjectByName('handslotr') || kind.scene.getObjectByName('handslot.r'); kind.scene.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) drop.push(o); }); for (const o of drop) o.visible = false;
  for (const [m, at, y, k] of [[hat, head, who === 'cutter' ? .56 : .74, who === 'cutter' ? 1.34 : 1.12], [tool, hand, 0, 1]]) if (m && at) { const s = m.scene; s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); s.position.y = y; s.scale.setScalar(k); at.add(s); }
}
export class Sourced {
  constructor(kind) {
    this.kind = kind; this.object = new THREE.Group(); this.body = clone(kind.scene); this.object.add(this.body); this.mix = new THREE.AnimationMixer(this.body); this.act = {}; this.names = Object.keys(kind.anims); this.w = {}; this.at = {};
    for (const n of this.names) { const a = this.mix.clipAction(kind.anims[n]); a.play(); a.setEffectiveWeight(0); this.act[n] = a; this.w[n] = 0; this.at[n] = 0; }
    this.clip = null; this.t = 0; this.fade = .14; this.yaw = 0; this.want = 0; this.target = new THREE.Vector3(); this.fresh = true; this.tilt = 0; this.object.rotation.order = 'YXZ';
  }
  has(n) { return !!this.kind.clips[n]; }
  play(n, fade = .14, at = 0) { const c = this.kind.clips[n] || this.kind.clips.idle; if (c === this.clip) return; if (this.fresh) for (const k of this.names) this.w[k] = k === c.src ? 1 : 0; this.clip = c; this.t = at; this.fade = Math.max(.1, fade); this.fresh = false; }
  update(dt, own = true) {
    const c = this.clip; if (!c) return; if (own) this.t += dt; let k = this.t / c.len; k = c.loop ? k - Math.floor(k) : Math.min(1, Math.max(0, k)); this.at[c.src] = c.from + (c.to - c.from) * k; let sum = 0;
    for (const n of this.names) { this.w[n] = n === c.src ? Math.min(1, this.w[n] + dt / this.fade) : Math.max(0, this.w[n] - dt / this.fade); sum += this.w[n]; }
    for (const n of this.names) { const a = this.act[n]; a.setEffectiveWeight(this.w[n] / (sum || 1)); a.time = this.at[n]; } this.mix.update(0);
    let d = (this.want - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.yaw += d * (1 - Math.exp(-9 * dt)); this.object.rotation.set(-this.tilt, this.yaw, 0);
  }
  place(x, y, z) { this.object.position.set(x, y, z); }
}
