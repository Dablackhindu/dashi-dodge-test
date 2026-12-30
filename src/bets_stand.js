// THE STAND in the world: a plain wooden stall frame with a cloth, one lane wide (never a shrine gate). He runs through it to say yes and past it to say no. At a DOUBLE OR DUST lantern the same
// gate says "Take it"; in the side view a paper lantern hangs there and he jumps for it. Two draw calls, nothing made per frame. The words he must read are on the big sign (bets_view.js); this shows WHERE.
// ---- FOR THE INTEGRATOR (game.js) ----
//   import { createBetsStand } from './bets_stand.js';
//   const stand = await createBetsStand(scene, s => world.heightAt?.(s) || 0);     // while loading
//   stand.update(sim, dt);     // every frame, beside bets.update(sim, dt)
//   stand.clear();             // beside bets.clear()
//   stand.show(true / false)   // for the shader warm-up: puts one in front of the camera at s = 12
import * as THREE from 'three'; import './bend.js'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { PIC, BETS } from './bets_view.js'; import { LANE } from './plan.js';
const ROWS = [...Object.keys(BETS), 'bank'], W = 768, H = 192, N = ROWS.length; // one strip of the picture for each bet, and one for the lantern
const image = html => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/svg+xml,' + encodeURIComponent(html.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="176" height="176" ')); });
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export async function createBetsStand(scene, heightAt = () => 0) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * N; const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (let i = 0; i < N; i++) { const id = ROWS[i], y = i * H, img = await image(PIC[id === 'bank' ? 'coin' : id]); c.fillStyle = '#2b2030'; c.fillRect(0, y, W, H); c.fillStyle = id === 'bank' ? '#2a7346' : '#ffc93f'; c.fillRect(0, y + 8, W, H - 16); for (const x of [6, W - 182]) { c.fillStyle = '#fdf4e3'; c.beginPath(); c.arc(x + 88, y + H / 2, 84, 0, 7); c.fill(); if (img) c.drawImage(img, x + 18, y + 26, 140, 140); } const t = id === 'bank' ? 'Take it' : BETS[id].name; let s = 104; c.font = `400 ${s}px "Dashi Display",sans-serif`; s = Math.min(s, s * 380 / c.measureText(t).width); c.font = `400 ${s}px "Dashi Display",sans-serif`; c.lineWidth = 20; c.strokeStyle = '#2b2030'; c.strokeText(t, W / 2, y + H / 2 + 4); c.fillStyle = '#fff'; c.fillText(t, W / 2, y + H / 2 + 4); }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const box = (w, h, d, x, y, z, hex) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex), half = LANE * .43; // the posts stand on the lines between the lanes, so nothing of it is in the next lane
  const frame = mergeGeometries([box(.17, 3.2, .17, -half, 1.6, 0, '#a06a3c'), box(.17, 3.2, .17, half, 1.6, 0, '#a06a3c'), box(.27, .3, .27, -half, .15, 0, '#2b2030'), box(.27, .3, .27, half, .15, 0, '#2b2030'), box(half * 2 + .7, .17, .22, 0, 3.26, 0, '#6b4226'), box(half * 2 + .5, .12, .16, 0, 3.08, 0, '#a06a3c'), ...[-1, 1].map(k => box(.3, .42, .3, k * (half + .02), 2.72, .02, '#ffd98a'))]);
  const cloth = new THREE.PlaneGeometry(half * 2 - .1, .82, 8, 1).translate(0, 2.62, .02), mat = new THREE.PlaneGeometry(half * 2 - .3, .68).rotateX(-Math.PI / 2).translate(0, .035, .9), both = mergeGeometries([cloth, mat]); for (const g of [cloth, mat]) g.dispose();
  const uv = both.attributes.uv, v0 = Float32Array.from({ length: uv.count }, (_, i) => uv.getY(i)); let row = -1; const pick = i => { if (row === i) return; row = i; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - v0[k]) / N); uv.needsUpdate = true; };
  const o = new THREE.Group(), a = new THREE.Mesh(frame, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })), b = new THREE.Mesh(both, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false })); a.castShadow = true;
  const ball = tint(new THREE.SphereGeometry(.42, 14, 10).scale(1, 1.2, 1), '#ffc93f'), lamp = new THREE.Mesh(mergeGeometries([ball, tint(new THREE.CylinderGeometry(.22, .22, .12, 12).translate(0, .52, 0), '#2b2030'), tint(new THREE.CylinderGeometry(.22, .22, .12, 12).translate(0, -.52, 0), '#2b2030'), tint(new THREE.TorusGeometry(.43, .03, 6, 18).rotateX(Math.PI / 2), '#c92f18')].map(g => g.index ? g.toNonIndexed() : g)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); lamp.visible = false; // side view: a paper lantern he jumps through
  o.add(a, b, lamp); o.visible = false; scene.add(o); pick(0);
  let k = 0, at = 0;
  return {
    object: o,
    update(sim, dt) {
      const q = sim.bet; if (!q) return; const bank = q.step === 'on' && q.id === 'dust', on = (q.step === 'offer' || bank) && BETS[q.id] && q.s - sim.s < 70 && q.s - sim.s > -1;
      if (on && q.s !== at) { at = q.s; k = 0; pick(bank ? N - 1 : ROWS.indexOf(q.id)); a.visible = b.visible = !q.side; lamp.visible = !!q.side; }
      if (on) o.position.set(q.lane * LANE, heightAt(q.s) + (q.y || 0), -q.s); // it floats on the level he runs on
      k = Math.min(1, k + dt * 4); o.visible = at > 0 && at - sim.s > -3; if (o.visible) o.scale.y = k < 1 ? k * (2.2 - 1.2 * k) : 1; else at = 0;
    },
    show(v) { o.visible = v; if (v) { o.scale.y = 1; o.position.set(0, 0, -12); } }, clear() { at = 0; o.visible = false; },
  };
}
