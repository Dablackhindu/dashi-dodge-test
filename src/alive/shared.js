// Values every alive layer shares by reference: time, wind, sun, haze, the chef's last few metres. Plus small shader helpers.
import * as THREE from 'three';
// THE LOOK SWITCH (stage 4, job 1A). ?look=2 = the richer, shinier picture, anything else = the picture as it was. To make look 2 the default: test for !== '1' instead.
export const FINE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === '2';
export const PAST = 9; // where the chef was, one sample a metre: x in .x, how close to the ground in .y
export const U = {
  uT: { value: 0 }, uGust: { value: 0 }, uSeason: { value: 0 }, uRavine: { value: 0 },
  uSun: { value: new THREE.Vector3(0.16, 0.42, -0.89).normalize() }, uSunCol: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uZen: { value: new THREE.Color() },
  uNight: { value: 0 }, uChef: { value: new THREE.Vector4() }, uPast: { value: Array.from({ length: PAST }, () => new THREE.Vector2()) }, uMap: { value: null }, uSide: { value: 0 }, uEdge: { value: new THREE.Vector2(1e9, 1) }, uChill: { value: 0 }, uStrange: { value: new THREE.Color(1, 1, 1) }, // chill: share of what falls that is snow already; strange: the loop's tint
  // where the ground next changes level, and 1 while it is not moving
};
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const sat = v => v < 0 ? 0 : v > 1 ? 1 : v, smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- light by time of day and season
// dawn gold (the target picture), clear day, sunset, lantern dusk. After the fourth it starts again.
const C = h => new THREE.Color(h), hdr = (h, k) => C(h).multiplyScalar(k);
const DAY = [
  { zen: hdr('#5fa4f2', 1), sky: hdr('#e9f0f8', 1), haze: hdr('#fbe9cf', 1), glow: hdr('#ffe9b4', 1.05), sun: hdr('#ffe6bd', 1), el: .44, az: .17, night: 0 },
  { zen: hdr('#3d92f4', 1), sky: hdr('#c4e6ff', 1), haze: hdr('#dcf0fb', 1), glow: hdr('#fff3cf', 1.0), sun: hdr('#fff0d2', 1), el: .62, az: .30, night: 0 },
  { zen: hdr('#7a62c0', .8), sky: hdr('#ffa071', 1), haze: hdr('#ffab84', .95), glow: hdr('#ff9a48', 1.35), sun: hdr('#ff9e58', 1), el: .24, az: -.14, night: .25 },
  { zen: hdr('#1a2c70', .5), sky: hdr('#5b78c8', .55), haze: hdr('#6c8bcb', .46), glow: hdr('#b9ccff', .5), sun: hdr('#a9b6ff', .6), el: .5, az: .22, night: 1 },
];
const TINT = [ // blossom, summer green, red maple, snow : haze tint, glow tint, how much
  { haze: C('#fff0ea'), glow: C('#fff3d4'), k: .42 }, { haze: C('#e2f3cf'), glow: C('#fff6c0'), k: .38 }, { haze: C('#ffcf9a'), glow: C('#ffcb80'), k: .42 }, { haze: C('#e3ecfb'), glow: C('#fff4ea'), k: .62 },
];
const tA = new THREE.Color(), tB = new THREE.Color(), KEY = ['zen', 'sky', 'haze', 'glow', 'sun'];
export const LIGHT = { zen: new THREE.Color(), sky: new THREE.Color(), haze: new THREE.Color(), glow: new THREE.Color(), sun: new THREE.Color(), el: 0, az: 0, night: 0, dir: new THREE.Vector3() };
// a boss gauntlet leans the light towards its own colours: k = how far, set = its numbers (see bossets.js)
export const MOOD = { k: 0, id: '', set: null }, LAST = { season: 0, time: 0 };
// a later loop, or the night market, does the same but stays: run = frames for which the sky still has to follow (see journeyset.js)
export const LOOK = { k: 0, set: null, run: 0 };
export function mixLight(season, time) {
  LAST.season = season; LAST.time = time;
  const d = ((time % 4) + 4) % 4, i = Math.floor(d), f = d - i, a = DAY[i], b = DAY[(i + 1) % 4], s = Math.min(3, Math.max(0, season)), j = Math.min(2, Math.floor(s)), g = s - j, p = TINT[j], q = TINT[j + 1], L = LIGHT;
  for (const k of KEY) L[k].lerpColors(a[k], b[k], f); for (const k of ['el', 'az', 'night']) L[k] = a[k] + (b[k] - a[k]) * f;
  const k = p.k + (q.k - p.k) * g; tint(L.haze, tA.lerpColors(p.haze, q.haze, g), k); tint(L.sky, tA, k * .6); tint(L.glow, tB.lerpColors(p.glow, q.glow, g), k * .8); if (LOOK.k > 0 && LOOK.set) { const A = LOOK.set.a; for (const n of KEY) L[n].lerp(A[n], LOOK.k); L.night += (LOOK.set.night - L.night) * LOOK.k; } if (MOOD.k > 0) { const A = MOOD.set.a; for (const n of KEY) L[n].lerp(A[n], MOOD.k); L.night += (MOOD.set.night - L.night) * MOOD.k; }
  L.dir.set(Math.sin(L.az) * Math.cos(L.el), Math.sin(L.el), -Math.cos(L.az) * Math.cos(L.el)); return L;
}
// the same steps as relight() in alive.js, run while a mood is on
let moodOn = false;
export function moodLight(scene) {
  if (!MOOD.k && !moodOn && !LOOK.run) return; moodOn = MOOD.k > 0; if (LOOK.run > 0) LOOK.run--;
  const season = LAST.season, L = mixLight(season, LAST.time), white = Math.max(0, season - 2) * (1 - L.night); L.glow.multiplyScalar(1 - .6 * white); L.haze.multiplyScalar(1 - .3 * white);
  U.uNight.value = L.night; U.uSunCol.value.copy(L.sun); U.uGlow.value.copy(L.glow); U.uHaze.value.copy(L.haze); U.uSky.value.copy(L.sky); U.uZen.value.copy(L.zen);
  if (scene.fog) { scene.fog.color.copy(L.haze); scene.fog.density = .0036 + .0012 * L.night + .0008 * Math.max(0, season - 2) + (MOOD.set ? MOOD.set.fog * MOOD.k : 0); }
  fogData[4] = L.glow.r; fogData[5] = L.glow.g; fogData[6] = L.glow.b; fogData[12] = L.haze.r * 1.04; fogData[13] = L.haze.g * 1.04; fogData[14] = L.haze.b * 1.04;
}
const tint = (c, t, k) => { c.r *= 1 + (t.r - 1) * k; c.g *= 1 + (t.g - 1) * k; c.b *= 1 + (t.b - 1) * k; };

// ---------------------------------------------------------------- haze that glows towards the sun, on every material with fog
// aliveFog: [0] sun direction in view space, strength  [1] glow colour, low mist  [2] world up in view space, camera height  [3] mist colour, camera's place across the path
export const fogData = new Float32Array(16);
export function patchFog() {
  const K = THREE.ShaderChunk; if (K.fog_fragment.includes('aliveFog')) return;
  for (const n in THREE.ShaderLib) { const u = THREE.ShaderLib[n].uniforms; if (u?.fogColor) u.aliveFog = { value: fogData }; }
  K.fog_pars_vertex += '\n#ifdef USE_FOG\n varying vec3 vAliveView;\n#endif\n'; K.fog_vertex += '\n#ifdef USE_FOG\n vAliveView = mvPosition.xyz;\n#endif\n';
  K.fog_pars_fragment += '\n#ifdef USE_FOG\n varying vec3 vAliveView; uniform vec4 aliveFog[4];\n#endif\n';
  const was = K.fog_fragment; K.fog_fragment = was.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `
    float aD = length( vAliveView ); vec3 aV = vAliveView / max( aD, 1e-3 ); float aS = max( dot( aV, aliveFog[0].xyz ), 0. ), aH = aliveFog[2].w + dot( vAliveView, aliveFog[2].xyz );
    float aF = max( fogFactor, .94 * smoothstep( 85., 165., aD ) ); float aR = length( vec2( vAliveView.x + aliveFog[3].w, ( aH - 3.2 ) * 1.3 ) ) / ( aD * .115 ); aF = max( aF, .93 * smoothstep( 50., 112., aD ) * exp( -aR * aR ) ); // round the middle of the corridor the last gates melt sooner, so it ends in light and not in a pale box
    // clear air near and mid, the far end alone melts away
    vec3 aC = fogColor + aliveFog[1].rgb * aliveFog[0].w * ( .10 * aS * aS + .40 * pow( aS, 14. ) );
    float aM = aliveFog[1].w * exp( -max( aH, 0. ) * .55 ) * smoothstep( 45., 130., aD ); // low mist gathers in the distance, never at your feet
    gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( aC, aliveFog[3].rgb, aM * .5 ), max( aF, aM ) );`);
  // Look 2: solid things more than 68 m from the camera and off the path write how far away they are into alpha (1 = sharp). post.js softens only those. Anything drawn over them later puts alpha back, so marks, petals and the chef stay sharp.
  if (FINE) K.fog_fragment += `
#if defined(USE_FOG) && defined(OPAQUE)
  gl_FragColor.a = 1. - smoothstep( 68., 130., length( vAliveView ) ) * max( smoothstep( 5., 7., abs( vAliveView.x + aliveFog[3].w ) ), smoothstep( 7., 10., aliveFog[2].w + dot( vAliveView, aliveFog[2].xyz ) ) );
#endif`;
  if (K.fog_fragment === was) console.warn('[alive] three changed fog_fragment: plain fog only');
}

// ---------------------------------------------------------------- drawing helpers
export const WIND = /* glsl */`
uniform float uT,uGust;
vec3 windAt(vec3 p){ float g=.5+.5*sin(p.x*.13+p.z*.07-uT*1.1+1.4*sin(p.z*.05+uT*.21)); g=g*g; return vec3(-.55-1.5*g-uGust*2.2, .25*sin(uT*.9+p.x*.6+p.z*.3)*g, .35+.6*sin(uT*.37+p.z*.09)); }`;
export const HAZE = /* glsl */`
uniform vec3 uSun,uSunCol,uGlow,uHaze,uSky;
vec3 lit(vec3 c,float d,vec3 v,out float f){ f=max(1.-exp(-d*d*1.4e-5),.94*smoothstep(85.,165.,d)); float s=max(dot(v,uSun),0.); return mix(c,uHaze+uGlow*(.10*s*s+.40*pow(s,14.)),f); }`;
export const quad = (w = 1, h = 1) => new THREE.PlaneGeometry(w, h);
export function instanced(geo, n, attrs = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.instanceCount = n;
  for (const k in attrs) { const [size, f] = attrs[k], a = new Float32Array(n * size), o = []; for (let i = 0; i < n; i++) { f(i, o); for (let j = 0; j < size; j++) a[i * size + j] = o[j]; } g.setAttribute(k, new THREE.InstancedBufferAttribute(a, size)); }
  return g;
}
// in our shaders '#include <project_vertex>' means: take mvPosition as it is, then bend and project it like the rest of the world
const tail = () => { const c = THREE.ShaderChunk.project_vertex, k = 'mvPosition = modelViewMatrix * mvPosition;'; return c.slice(c.indexOf(k) + k.length); };
export function fx(uniforms, vertexShader, fragmentShader, extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: vertexShader.replace('#include <project_vertex>', tail()), fragmentShader: fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'), transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });
}
export const mesh = (group, geo, mat, order, name) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.name = 'alive_' + name; group.add(m); return m; };
export function canvasTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function noiseMap(N = 256) { // four tiling cloud patterns, made once at load
  const R = rng(41), out = new Uint8Array(N * N * 4), sets = [[[4, .5], [8, .27], [16, .15], [32, .08]], [[5, .5], [10, .3], [20, .2]], [[3, .55], [7, .3], [17, .15]], [[12, .4], [24, .3], [48, .3]]];
  sets.forEach((oct, ch) => {
    const v = new Float32Array(N * N);
    for (const [c, w] of oct) { const g = Float32Array.from({ length: c * c }, R); for (let y = 0; y < N; y++) { const fy = y / N * c, y0 = Math.floor(fy), ty = (fy - y0) ** 2 * (3 - 2 * (fy - y0)); for (let x = 0; x < N; x++) { const fx_ = x / N * c, x0 = Math.floor(fx_), tx = (fx_ - x0) ** 2 * (3 - 2 * (fx_ - x0)), a = g[y0 * c + x0], b = g[y0 * c + (x0 + 1) % c], d = g[(y0 + 1) % c * c + x0], e = g[(y0 + 1) % c * c + (x0 + 1) % c]; v[y * N + x] += w * (a + (b - a) * tx + (d - a) * ty + (a - b - d + e) * tx * ty); } } }
    let lo = 9, hi = -9; for (const q of v) { if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < v.length; i++) out[i * 4 + ch] = (v[i] - lo) / (hi - lo) * 255;
  });
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
