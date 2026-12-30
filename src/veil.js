// THE BLINDFOLD (the owner: "once they get within a certain range of the character, then they become invisible"). What stands on his path dissolves in a fine grain as it comes near;
// a faint puff and a sound stay (game.js, veiled). bets.js decides when: the same two times are used here, so the picture and the rules agree.
//   const veil = createVeil();  veil.dress(object) while loading, before anything is compiled;  veil.update(sim, state, dt) every frame;  veil.set(object, r.veil) for each thing on the path
import { Vector4 } from 'three'; import { BETS } from './bets.js';
const CODE = `
#ifdef STANDARD
if (uVeil.x > 0.01) { vec3 vp = cameraPosition - vViewPosition * mat3(viewMatrix); float vd = -vp.z - uVeil.y, vk = uVeil.x * clamp((uVeil.z - vd) / (uVeil.z - uVeil.w), 0.0, 1.0) * clamp((vd + 5.0) / 1.5, 0.0, 1.0);
  if (abs(vp.x) < 4.7 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < vk * 1.01) discard; }
#endif
`;
export function createVeil() {
  const at = { value: new Vector4(0, 0, 9, 1) }, done = new WeakSet(); // how much, his place along the path, metres ahead of him where it starts to go, where it is gone
  const dye = m => { if (!m || !m.isMeshStandardMaterial || done.has(m)) return; done.add(m); const was = m.onBeforeCompile, key = m.customProgramCacheKey() + '-veil';
    m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uVeil = at; s.fragmentShader = 'uniform vec4 uVeil;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + CODE); }; m.customProgramCacheKey = () => key; m.needsUpdate = true; };
  const dark = o => { if (o.castShadow) { o.castShadow = false; o.userData.unlit = true; } }, lit = o => { if (o.userData.unlit) { o.castShadow = true; o.userData.unlit = false; } };
  return {
    dress(o) { o.traverse(m => { if (m.isMesh) Array.isArray(m.material) ? m.material.forEach(dye) : dye(m.material); }); }, has: m => done.has(m),
    set(o, v = 0) { const was = o.userData.veil || 0; if (v === was) return; o.userData.veil = v; if (v > 0.6 !== was > 0.6) o.traverse(v > 0.6 ? dark : lit); }, // no shadow gives it away
    update(sim, state, dt) { const on = sim.bet.step === 'on' && sim.bet.id === 'blind', v = at.value, w = Math.max(1, sim.speed); v.x += Math.max(-dt * 3, Math.min(dt * 3, (on ? 1 : 0) - v.x)); v.y = state.s; v.z = BETS.blind.from * w + 0.6; v.w = BETS.blind.gone * w + 0.6; },
    clear() { at.value.x = 0; },
  };
}
