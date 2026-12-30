// He grows older: a glow runs up him from feet to hat, light rises round him, and the name of the new phase stands above his head for 2.5 seconds.
//   const age = await buildAge({ group, camera, glow, burst, calm });  age.show('adult');  age.update(dt, st, head, warm)
// The names live in this ONE table. the owner has not confirmed the first two yet (30 Dec). rgb: the colour of the light.
import * as THREE from 'three';
import { quad, instanced, fx, mesh } from './shared.js';
export const AGE_NAMES = {
  young: { name: 'YOUNG CHEF', rgb: [.75, 1.55, .55] },
  adult: { name: 'HEAD CHEF', rgb: [1.7, 1.02, .28] },
  old: { name: 'OLD MASTER', rgb: [.95, .92, 1.6] },
};
export const STAY = 2.5; // seconds the name is held
const KEYS = Object.keys(AGE_NAMES), PX = 1024, ROW = 224, FONT = 150, INK = '#2b2030', PAPER = '#fdf4e3', GOLD = '#ffc93f';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

export async function buildAge({ group, camera, glow, burst, calm = () => false }) {
  try { const f = new FontFace('Dashi Age', `url("${new URL('../../assets/fonts/Quicksand_Bold.otf', import.meta.url).href}")`); await f.load(); document.fonts.add(f); } catch (e) { console.warn('[age] font', e?.message || e); }
  // all three names on one picture, painted once. The plain round font, not the brush one: at phone size the brush D reads as a P (HEAP CHEF)
  const cv = document.createElement('canvas'); cv.width = PX; cv.height = ROW * 3; const c = cv.getContext('2d'), wide = []; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.font = `${FONT}px "Dashi Age","Dashi Text",sans-serif`; const cap = (() => { const m = c.measureText('H'); return m.actualBoundingBoxAscent; })();
  KEYS.forEach((k, i) => {
    const t = AGE_NAMES[k].name; let f = FONT; c.font = `${f}px "Dashi Age","Dashi Text",sans-serif`; c.letterSpacing = '8px'; const w0 = c.measureText(t).width, fit = Math.min(1, (PX - 60) / w0), y = ROW * (i + .5) + cap * fit / 2; f *= fit; c.font = `${f}px "Dashi Age","Dashi Text",sans-serif`; wide.push(w0 * fit + 44);
    c.strokeStyle = PAPER; c.lineWidth = 40; c.strokeText(t, PX / 2, y); c.strokeStyle = INK; c.lineWidth = 29; c.strokeText(t, PX / 2, y); const g = c.createLinearGradient(0, y - cap * fit, 0, y); g.addColorStop(0, '#fff0b8'); g.addColorStop(.55, GOLD); g.addColorStop(1, '#f2a22c'); c.strokeStyle = c.fillStyle = g; c.lineWidth = 7; c.strokeText(t, PX / 2, y); c.fillText(t, PX / 2, y); // a little fatter than the font: it is read at a glance
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.repeat.set(1, 1 / 3);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(PX / ROW, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false })); sign.name = 'age_name'; sign.renderOrder = 2000; sign.frustumCulled = false; sign.visible = false; group.add(sign);
  // light rising round him: thin upright strokes, gone before they reach the line of the path ahead
  const u = { uFeet: glow.u.uFeet, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uB: { value: 0 } }, R = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };
  const rise = mesh(group, instanced(quad(), 30, { aR: [4, (i, o) => { o[0] = i / 30 * 6.283 + R(i, 1) * .2; o[1] = .55 + .55 * R(i, 2); o[2] = R(i, 3); o[3] = .5 + R(i, 4); }] }), fx(u, `
    attribute vec4 aR; varying vec2 vU; varying float vA; varying vec3 vW; uniform float uB; uniform vec4 uFeet; void main(){ float k=fract(uB*1.15*aR.w+aR.z), h=.45+.5*aR.w; vU=uv*2.-1.; vA=smoothstep(0.,.15,k)*(1.-smoothstep(.55,1.,k)); vec3 b=vec3(uFeet.x+cos(aR.x)*aR.y,uFeet.y+uFeet.w+k*1.5,uFeet.z+sin(aR.x)*aR.y), sd=normalize(cross(vec3(0.,1.,0.),cameraPosition-b)); vec3 w=b+sd*position.x*.075+vec3(0.,(position.y+.5)*h,0.); vW=w; vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `varying vec2 vU; varying float vA; varying vec3 vW; uniform vec3 uCol; uniform float uA; uniform vec4 uFeet; void main(){ float dy=cameraPosition.y-vW.y; if(dy<.02)discard; vec3 g=cameraPosition+(vW-cameraPosition)*((cameraPosition.y-uFeet.y)/dy); float o=1.-smoothstep(5.,8.,uFeet.z-g.z); float x=max(0.,1.-abs(vU.x)), y=1.-abs(vU.y); float a=(x*x*x+.4*x)*smoothstep(0.,.6,y)*vA*uA*o; if(a<.003)discard; gl_FragColor=vec4(uCol*a*1.5,1.); }`, { blending: THREE.AdditiveBlending }), 966, 'rise'); rise.visible = false;

  let t = 99, now = 'adult', y = 0, fresh = true, on = 0; const v = new THREE.Vector3(), rgb = [0, 0, 0];
  const set = k => { now = k; const i = KEYS.indexOf(k); tex.offset.set(0, 1 - (i + 1) / 3); const c = AGE_NAMES[k].rgb; rgb[0] = c[0]; rgb[1] = c[1]; rgb[2] = c[2]; u.uCol.value.setRGB(c[0], c[1], c[2]); };
  set('adult');
  function place(st, head) { // upright to the camera, above his head, and from behind not over the next 14 m of his path (the owner, 30 Dec: lower and a bit bigger there)
    const e = camera.matrixWorldInverse.elements, H = innerHeight || 800, W = innerWidth || 800, tan = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1);
    const hx = head.x, hy = head.y, hz = head.z, vx = e[0] * hx + e[4] * hy + e[8] * hz + e[12], vy = e[1] * hx + e[5] * hy + e[9] * hz + e[13], d = Math.max(.5, -(e[2] * hx + e[6] * hy + e[10] * hz + e[14]));
    // size in the picture: capitals 4.4% of its height, 5.6% from behind (less on a phone held upright), never under 21 dots, never wider than 62% of it
    const i = KEYS.indexOf(now), from = 1 - (st.view?.k || 0), capPx = clamp(Math.min(H, W * 1.35) * (.044 + .012 * from), 21, 46 + 14 * from), full = Math.min(capPx * ROW / cap, .62 * W / wide[i] * ROW), dot = 2 * d * tan / H, h = full * dot, letters = h * cap / ROW;
    const pz = -(st.s + 25 - 11 * from), py = glow.feet.y, pd = -(e[2] * st.x + e[6] * py + e[10] * pz + e[14]), pr = pd > 1 ? (e[1] * st.x + e[5] * py + e[9] * pz + e[13]) / pd : -9, px = pd > 1 ? (e[0] * st.x + e[4] * py + e[8] * pz + e[12]) / pd : 9;
    let low = vy + .30; const line = (pr + 10 * 2 * tan / H) * d; if (line > low) low += (line - low) * (1 - ease(Math.abs(px - vx / d), .25, .6)); low = Math.min(low, tan * d * .74 - letters); // 'low' is the foot of the letters
    y = fresh ? low : y + (low - y) * on; fresh = false; const a = ease(t, 0, .16), pop = calm() ? 1 : .55 + .45 * a + .16 * Math.sin(Math.PI * clamp((t - .06) / .3, 0, 1)), out = 1 - ease(t, STAY - .35, STAY);
    v.set(vx, y + letters / 2 + (1 - out) * .12, -d).applyMatrix4(camera.matrixWorld); sign.position.copy(v); sign.quaternion.setFromRotationMatrix(camera.matrixWorld); sign.scale.setScalar(Math.max(.001, h * pop)); sign.material.opacity = Math.max(.001, a * out);
  }
  return { sign, rise, names: AGE_NAMES, get on() { return t < STAY; }, get t() { return t; },
    show(k, st) { if (!AGE_NAMES[k]) return; set(k); t = 0; fresh = true; if (st) { burst('power', st.x, st.y + .9, st.s); } },
    update(dt, st, head, warm) {
      if (t < STAY) { t += dt; const k = ease(t, 0, .18) * (1 - ease(t, 1.1, STAY)); glow.add(rgb[0], rgb[1], rgb[2], 1.15 * k); if (t < .95) glow.wipe(-.2 + 2.5 * ease(t, .02, .9)); u.uA.value = calm() ? .4 * k : k; u.uB.value += dt; }
      on = 1 - Math.exp(-dt * 10); sign.visible = rise.visible = warm || t < STAY; if (sign.visible) place(st, head);
    },
    clear() { t = 99; sign.visible = rise.visible = false; } };
}
