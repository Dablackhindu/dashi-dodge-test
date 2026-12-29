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
