// The track and its scenery: paving, gates, lanterns, trees, banks, the bamboo ravine and the falling tower, with the sun, seasons and time of day.
// Pieces come from assets/world (tools/kit_*.py). Everything that repeats is one draw call per mesh. Tile layouts are made once; a new tile only copies numbers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildSets } from './alive/bossets.js';
import { buildJourney, lanternAt } from './alive/journeyset.js';
import { LOOK, FINE } from './alive/shared.js'; // FINE = the richer look, ?look=2

const TILE = 24, TAU = Math.PI * 2, DROP = 4.5, CLIMB = 2;      // the ravine lies 4.5 m lower; its far end steps up 2 m
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const url = n => new URL(`../assets/world/${n}`, import.meta.url).href;
const TILES = ['tile_steps_a', 'tile_steps_b', 'tile_steps_c', 'tile_ravine_a', 'tile_ravine_b'];
const SCENERY = [...TILES, 'torii_a', 'lantern_stone', 'tree_blossom', 'tree_maple', 'bank_l', 'bank_r', 'wall_stone', 'rocks_moss', 'bamboo_clump'];
const LOW = ['crate_fish', 'barrel_roll', 'basket_bamboo', 'pan_hot', 'board_knives', 'beam_noren', 'pole_bamboo', 'cart_noodle', 'lantern_fallen'];
const THINGS = ['../stage3/pick_spring', '../stage3/pick_twin', '../stage3/pick_dragon', ...LOW, ...LOW.map(k => k + '_old'), 'puddle_soy', 'puddle_soy_old', 'coin_dashi', 'pick_magnet', 'pick_shield', 'pick_dash', 'pick_slow', 'pick_multi', 'pick_fortune', 'pick_purge', 'lucky_cat', 'torii_gate_age', 'torii_gate_boss', 'shrine_small', 'barrel_sake', 'splat_fruit', 'splat_fruit_old', 'fruit_persimmon', 'fruit_snowball', 'prop_ladder', 'prop_branch',
  'sourced/steam_vent', 'sourced/bunting', 'sourced/fish_rack', 'sourced/maki_belt', 'sourced/bowls_topple', 'sourced/branch_fallen', 'sourced/teapot_pour', 'sourced/leaf_heap', 'sourced/snow_slump', 'sourced/umbrella_roll', 'sourced/cane_high', 'sourced/cane_low', 'sourced/splat_cucumber', 'sourced/stone_sink',
  ...['food_nigiri', 'food_maki', 'food_tempura', 'food_tuna', 'food_wasabi', 'token_sake', 'food_blossom', 'barrel_giant', 'drop_ladle', 'drop_steam', 'drop_noodles', 'pot_lid', 'pot_slam'].map(k => 'sourced/' + k)];
const isRavine = k => k.charCodeAt(5) === 114;                    // tile_r...
const BX = [5.35, 5.6, 7.4, 9, 12, 16, 21, 27, 34], BY = [-.03, 0, .14, .55, 1.9, 3.5, 5.2, 7.4, 9.6];
const bankY = x => { x = Math.abs(x); if (x <= BX[0]) return 0; for (let i = 1; i < BX.length; i++) if (x < BX[i]) return lerp(BY[i - 1], BY[i], (x - BX[i - 1]) / (BX[i] - BX[i - 1])); return 9.6; };

// ---------- light through the day: 0 golden morning, 1 clear noon, 2 rose dusk, 3 moonlit night ----------
const DAY = [
  { sun: [1.0, .80, .55], si: 7.2, dir: [.80, .88, -.72], glow: [.16, .44, -1], hor: [1.45, 1.02, .74], zen: [.62, .70, 1.02], low: [.62, .52, .38], fill: .85, fog: [1.0, .80, .62], near: 20, far: 150, env: .88, lamp: 1.6 },
  { sun: [1.0, .94, .82], si: 7.4, dir: [.72, 1.15, -.62], glow: [.24, .70, -1], hor: [1.05, 1.16, 1.22], zen: [.42, .68, 1.15], low: [.52, .56, .40], fill: .8, fog: [.82, .90, .92], near: 34, far: 160, env: .88, lamp: 1.6 },
  { sun: [1.0, .55, .38], si: 6.4, dir: [-.85, .66, -.72], glow: [-.13, .28, -1], hor: [1.35, .66, .62], zen: [.46, .38, .82], low: [.46, .34, .36], fill: .75, fog: [.92, .56, .56], near: 18, far: 145, env: .84, lamp: 3.4 },
  { sun: [.55, .70, 1.0], si: 3.0, dir: [.75, 1.0, -.60], glow: [.2, .55, -1], hor: [.26, .36, .62], zen: [.10, .16, .38], low: [.12, .16, .20], fill: .42, fog: [.15, .22, .40], near: 14, far: 140, env: .90, lamp: 6.0 },
];
const VEC = ['sun', 'dir', 'glow', 'hor', 'zen', 'low', 'fog'], NUM = ['si', 'fill', 'near', 'far', 'env', 'lamp'];

// ---------- one shader for all scenery: leaf shade, fallen petals and leaves, snow, season tint ----------
const U = { tScatter: { value: null }, tDetail: { value: null }, tMoss: { value: null }, tSky: { value: null }, uPetal: { value: 1 }, uLeaf: { value: 0 }, uSnow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSunDir: { value: new THREE.Vector3(.3, .6, -1).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uShade: { value: 1 }, uTime: { value: 0 }, uSeason: { value: 0 }, uLamp: { value: 1 }, uShow: { value: 1 }, uBare: { value: new THREE.Vector3(0, 0, 0) } };
const VERT = `varying vec3 vWp; varying vec3 vWn;`;
const WPOS = `{ vec4 q=vec4(transformed,1.); vec3 wn=objectNormal;
#ifdef USE_BATCHING
q=batchingMatrix*q; wn=mat3(batchingMatrix)*wn;
#endif
#ifdef USE_INSTANCING
q=instanceMatrix*q; wn=mat3(instanceMatrix)*wn;
#endif
vWp=(modelMatrix*q).xyz; vWn=normalize(mat3(modelMatrix)*wn); }`;
const FRAG = `varying vec3 vWp; varying vec3 vWn; uniform sampler2D tScatter; uniform float uPetal,uLeaf,uSnow,uShade,uTime,uShow; uniform vec3 uTint,uSunDir,uSunCol; uniform sampler2D tDetail,tMoss,tSky; float gSnow; float gLit; float gWet; float gStone;
float leafShade(vec3 w){ vec2 p=w.xz-uSunDir.xz/max(uSunDir.y,.2)*w.y; vec2 a=vec2(sin(uTime*.7+p.y*.15),cos(uTime*.53+p.x*.2))*.05;
  float s=texture2D(tScatter,(p+a)*.071).b*.72+texture2D(tScatter,(p.yx-a)*.123+.37).b*.42; return mix(1.,1.-smoothstep(.44,.60,s)*.62,uShade); }`;
const GROUND = (o) => `{
  ${o.rock ? 'diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.6,.1))*vec3(1.06,1.02,.92)*1.25,.72*(1.-smoothstep(.0,.03,diffuseColor.g-diffuseColor.r)));' : ''}
  float up=clamp(vWn.y,0.,1.); vec2 g=vWp.xz; float nz=texture2D(tScatter,g*.043+.2).b;
  float green=smoothstep(.0,.05,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)*1.04); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*uTint,green);
  ${o.path ? `{ float big=texture2D(tScatter,g*.0117+.13).b, mid=texture2D(tScatter,g.yx*.027+.61).b; gStone=1.-green; float inPath=1.-smoothstep(4.6,5.0,abs(vWp.x));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.80*vec3(1.05,.99,.90),gStone); diffuseColor.rgb*=.84+.36*big; diffuseColor.rgb*=mix(vec3(1.06,1.,.92),vec3(1.0,1.,.98),mid);             // no two stretches of path share a tone
    gWet=smoothstep(${FINE ? '.43,.60' : '.50,.66'},mid*.7+big*.3)*gStone*inPath*${o.wet ?? 1}.; diffuseColor.rgb*=1.-${FINE ? '.44' : '.30'}*gWet; }` : ''}
  ${o.bank ? 'float mk=1.-smoothstep(14.,40.,length(vViewPosition)); vec3 md=texture2D(tMoss,g*.62).rgb; diffuseColor.rgb*=mix(1.,.30+1.36*md.b,mk);' : ''}
  float fl=smoothstep(.72,.92,up)*${(o.fall ?? 1).toFixed(2)};
  if(fl>.01){ vec2 r=mat2(.8,-.6,.6,.8)*g; float n2=texture2D(tScatter,g*.031+.7).b, side=smoothstep(2.6,5.2,abs(vWp.x));
    if(uPetal>.01){ vec2 a=texture2D(tScatter,g*.36).rg,b=texture2D(tScatter,r*.41+.31).rg; float m=smoothstep(.2,.42,a.x)*step(n2*1.05+.12-.30*side,uPetal*.46), k=smoothstep(.2,.42,b.x)*step(nz*1.1+.2-.36*side,uPetal*.40); vec3 pc=mix(vec3(.60,.32,.36),vec3(.86,.62,.66),max(a.x*m,b.x*k)); diffuseColor.rgb=mix(diffuseColor.rgb,pc,max(m,k)*fl); }
    if(uLeaf>.01){ vec2 a=texture2D(tScatter,g*.1667+.5).rg,b=texture2D(tScatter,r*.17+.11).rg; float m=smoothstep(.2,.42,a.y)*step(n2*1.05+.10-.30*side,uLeaf*.48), k=smoothstep(.2,.42,b.y)*step(nz*1.1+.2-.36*side,uLeaf*.42); float t=max(a.y*m,b.y*k); vec3 lc=mix(vec3(.50,.035,.02),vec3(.92,.36,.05),smoothstep(.5,1.,t)); diffuseColor.rgb=mix(diffuseColor.rgb,lc,max(m,k)*fl); } }
  gSnow=0.; if(uSnow>.01){ float tr=${o.path ? '.40*(1.-smoothstep(3.6,5.0,abs(vWp.x)))' : '0.'}; float d=texture2D(tScatter,g*.29).b; gSnow=smoothstep(.46,.72,up*.95-.30*nz-.26*d-tr+uSnow*.42)*uSnow; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.755,.83)*(.88+.16*d),gSnow); }
}`;
const LIT = `gLit=leafShade(vWp); reflectedLight.directDiffuse*=gLit; reflectedLight.directSpecular*=gLit;`;
const SHOW = `if(uShow<.999&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)>uShow)discard;`;
function dress(m, o = {}) {
  if (m.userData.dressed) return m; m.userData.dressed = true; const key = JSON.stringify(o);
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = o.path ? 16 : 8;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <project_vertex>', '#include <project_vertex>\n' + WPOS);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.show ? SHOW : '') + GROUND(o)).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LIT)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.path ? `roughnessFactor=mix(roughnessFactor,roughnessFactor*${FINE ? '.26' : '.50'},gWet);` : ''}roughnessFactor=mix(roughnessFactor,.75,gSnow);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gSnow;');
    if (o.path) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float dc=length(vViewPosition), k=(1.-smoothstep(9.,26.,dc))*(1.-gSnow)*mix(.35,1.,gStone)${FINE ? '*(1.-.65*gWet)' : ''}; if(k>.01){ vec2 q=vWp.xz*vec2(1.25,-1.25); vec2 a=texture2D(tDetail,q).rg*2.-1., b=texture2D(tDetail,q.yx*2.7+.37).rg*2.-1.; b=b.yx; vec2 d=a*.55+b*.40; normal=normalize(normal+k*(viewMatrix*vec4(d.x,0.,-d.y,0.)).xyz); } }`);
    if (o.bank) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float k=(1.-smoothstep(10.,30.,length(vViewPosition)))*(1.-gSnow); if(k>.01){ vec2 d=texture2D(tMoss,vWp.xz*.62).rg*2.-1.; normal=normalize(normal+k*.8*(viewMatrix*vec4(d.x,0.,d.y,0.)).xyz); } }`);
    if (o.path && !o.wet0) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float sk=texture2D(tSky,vec2(vWp.x/28.+.5,1.-fract(-vWp.z/12.))).r; sk=mix(1.,sk,.85); reflectedLight.indirectDiffuse*=sk; reflectedLight.indirectSpecular*=sk; }`);
    if (FINE && o.path) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=1.+.6*gWet; material.specularColorBlended*=1.+.6*gWet;'); // a film of water throws back more than dry stone
    if (FINE && o.path) f = f.replace(LIT, LIT + ' reflectedLight.directSpecular*=1.-.65*gWet;'); // the wet stone mirrors the sky; the sun itself must not burn a white patch into the path
    if (o.coat) f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
{ float red=smoothstep(.03,.16,diffuseColor.r-max(diffuseColor.g,diffuseColor.b)), blk=1.-smoothstep(.02,.07,max(diffuseColor.r,diffuseColor.g)); material.clearcoat*=max(red,blk*.8)*(1.-gSnow); material.clearcoatF0=vec3(.05); }`); // lacquer lies on the red and the black, not on the stone feet
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'dashi' + key; return m;
}
// Look 2: the same material with a clear coat of lacquer over it.
const coats = new Map(), lacquer = (m, coat, coatRough, rough) => {
  if (coats.has(m)) return coats.get(m); const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.defines = { STANDARD: '', PHYSICAL: '' };
  p.clearcoat = coat; p.clearcoatRoughness = coatRough; p.roughness = m.roughness * rough; coats.set(m, p); coats.set(p, p); return p;
};
// Leaves and blossom: each card turns over at its own moment when the season changes, bends in the wind and lets the sun through.
function foliage(map, back = false) { // back = trees more than 58 m ahead in look 2: hard edges, so they count as solid and may go soft with the distance
  const m = new THREE.MeshStandardMaterial({ map, roughness: .85, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: !back }); m.name = 'M_foliage'; map.anisotropy = 4;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 _centre; attribute vec3 _rnd; uniform float uSeason,uTime; uniform vec3 uBare; varying float vAo,vCell,vHue;\n${VERT}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
float tr=0.; vec3 org=vec3(0.);
#ifdef USE_INSTANCING
org=instanceMatrix[3].xyz;
#endif
tr=fract(sin(dot(org.xz,vec2(.731,.417)))*437.5); float th=.12+.76*fract(_rnd.x*.8+tr*.3), n=floor(uSeason-th+1.), cd=abs(uSeason-th+1.-floor(uSeason-th+1.+.5)); n=clamp(n,0.,3.);
float grow=(uSeason<.02||uSeason>2.98)?1.:smoothstep(.0,.09,cd); if(n>2.5) grow*=step(_rnd.z,.62);
float blown=0.; if(uBare.z>0.&&org.x<-5.&&org.z<uBare.x&&org.z>uBare.y){ blown=clamp(uBare.z*1.7-_rnd.z*.7,0.,1.); grow*=1.-blown; }
vMapUv.x=(n+fract(vMapUv.x*4.))*.25; vAo=_rnd.y; vCell=n; vHue=fract(tr*7.3)*.7+_rnd.x*.3;`)
      .replace('#include <begin_vertex>', `vec3 transformed=_centre+(position-_centre)*grow; { float w=sin(uTime*1.1+org.x*.4+org.z*.3+_centre.x*.35)*.5+sin(uTime*2.3+_centre.z*.9+_rnd.x*6.)*.25; transformed+=vec3(w,.35*w,.6*w)*.10*clamp(_centre.y*.18,0.,1.); transformed+=vec3(-2.6,1.2,-1.4)*blown*blown; }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + WPOS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo,vCell,vHue;\n' + FRAG)
      .replace('#include <map_fragment>', `#include <map_fragment>
gSnow=0.; if(vCell<.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.80,.84),.28)*mix(vec3(1.,.92,.95),vec3(1.05,1.02,1.0),vHue); else if(vCell<1.5) diffuseColor.rgb*=mix(vec3(.58,.80,.66),vec3(1.0,.95,.70),vHue); else if(vCell<2.5) diffuseColor.rgb*=mix(vec3(.85,.62,.7),vec3(1.12,1.25,1.),vHue);
diffuseColor.rgb*=vAo;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;')
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(cameraPosition-vWp); float t=pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),3.); outgoingLight+=diffuseColor.rgb*uSunCol*(.10+.42*t)*vAo*(vCell>2.5?.3:1.); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dashi-leaf' + (back ? '-back' : ''); return m;
}
// Small plants, made here from plain blades: no see-through cards.
function plantGeo(kind, R) {
  const P = [], N = [], C = [], I = []; const blade = (a, len, w, lean, seg, c0, c1, cup, off) => {
    const dx = Math.cos(a), dz = Math.sin(a), b = P.length / 3;
    for (let i = 0; i <= seg; i++) { const t = i / seg, r = off + lean * len * t * t * .9, y = len * (t - lean * .45 * t * t), hw = w * (kind === 'grass' ? 1 - t * .92 : Math.sin(Math.PI * Math.min(.985, .10 + t * .9)) ** .8);
      for (const s of kind === 'grass' ? [-1, 1] : [-1, 0, 1]) { P.push(dx * r - dz * hw * s, y + cup * hw * Math.abs(s), dz * r + dx * hw * s); N.push(dx * .35, .9, dz * .35); const k = lerp(.45, 1, t) * (s ? 1 : .82); C.push(lerp(c0[0], c1[0], t) * k, lerp(c0[1], c1[1], t) * k, lerp(c0[2], c1[2], t) * k); } }
    const n = kind === 'grass' ? 2 : 3; for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const q = b + i * n + j; I.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
  };
  if (kind === 'grass') for (let i = 0; i < 16; i++) blade(R() * TAU, .14 + R() * .20, .011, .3 + R() * .7, 3, [.10, .20, .02], [.38, .52, .10], 0, R() * .10);
  if (kind === 'hosta') for (let i = 0; i < 13; i++) blade(i * 2.4 + R() * .4, .42 + R() * .28, .10 + R() * .05, .55 + R() * .5, 6, [.04, .12, .03], [.16, .34, .09], .55, .03);
  if (kind === 'fern') for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + R() * .4, L = .6 + R() * .3; blade(a, L, .012, .8, 6, [.08, .14, .03], [.2, .34, .07], 0, 0); for (let k = 2; k < 13; k++) { const t = k / 13, r = .8 * L * t * t * .9, y = L * (t - .36 * t * t); for (const s of [-1, 1]) { const b = P.length / 3, l = .20 * Math.sin(Math.PI * Math.min(.97, t + .12)), ax = Math.cos(a), az = Math.sin(a), px = -az * s, pz = ax * s, x = ax * r, z = az * r, c = lerp(.6, 1, t); P.push(x, y, z, x + ax * .045 + px * l * .4, y + .02, z + az * .045 + pz * l * .4, x + ax * .07 + px * l, y - l * .25, z + az * .07 + pz * l, x - ax * .02 + px * l * .4, y + .005, z - az * .02 + pz * l * .4); for (let q = 0; q < 4; q++) { N.push(ax * .3, .92, az * .3); C.push(.16 * c, .36 * c, .07 * c); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

// ---------- repeated pieces ----------
class Kind {                                                      // one kind of scenery: all its meshes share one matrix list
  constructor(group, name, parts, cap, cast) {
    this.name = name; this.cap = cap; this.n = this.h = 0; this.was = this.wasN = -1; this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); this.a.setUsage(THREE.DynamicDrawUsage);
    this.im = parts.map(p => { const i = new THREE.InstancedMesh(p.geometry, p.material, 1); i.instanceMatrix = this.a; i.count = 0; i.frustumCulled = false; i.castShadow = cast && !/_glow/.test(p.material.name); i.receiveShadow = !/foliage/.test(p.material.name); i.name = name; group.add(i); return i; });
  }
  add(src, dz, dy, sy, sc, left = 1, left2 = 1) {                                      // copy a ready-made list, moved to its tile
    const k = src.length / 16, d = this.a.array; let o = this.n * 16; if (this.n + k > this.cap) return; this.h = (this.h * 31 + dz * 7.13 + dy * 911.7 + sc * 377.1 + left * 53.3 + left2 * 91.9 + sy * 17.7 + k) % 1e9;
    d.set(src, o); for (let i = 0; i < k; i++, o += 16) { d[o + 14] -= dz; d[o + 13] = d[o + 13] * sy + dy; const g = (left !== 1 && d[o + 12] < -5.6 && d[o + 14] < HOLE.a && d[o + 14] > HOLE.b || left2 !== 1 && d[o + 12] < -5.6 && d[o + 14] < HOLE.c && d[o + 14] > HOLE.d) ? sc * Math.min(left, left2) : sc; if (g !== 1) for (let j = 0; j < 11; j++) d[o + j] *= g; }
    this.n += k;
  }
  slope(x, y, s, dx, dy, L) { const o = this.n * 16, d = this.a.array; if (this.n >= this.cap) return; this.one(x, y, s); d[o + 8] = -dx / L; d[o + 9] = -dy / L; } // the same piece leaning: over its length L it moves dx across and dy up; its posts stay upright
  one(x, y, s, sc = 1, sy = sc, flip = 1) {                            // one upright piece, placed this frame (platforms)
    if (this.n >= this.cap) return; const d = this.a.array, o = this.n++ * 16; d.fill(0, o, o + 16); d[o] = sc * flip; d[o + 5] = sy; d[o + 10] = sc * flip; d[o + 12] = x; d[o + 13] = y; d[o + 14] = -s; d[o + 15] = 1; this.h = (this.h * 31 + x * 3.7 + y * 911.7 + s * 7.13 + sy * 17.7 + flip) % 1e9;
  }
  done() { const v = this.n > 0; for (const i of this.im) { i.count = this.n; i.visible = v; } if (v && (this.h !== this.was || this.n !== this.wasN)) { this.was = this.h; this.wasN = this.n; this.a.clearUpdateRanges(); this.a.addUpdateRange(0, this.n * 16); this.a.needsUpdate = true; } }
}
const HOLE = { a: 0, b: 0, c: 0, d: 0 }, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SV = new THREE.Vector3();
class Layout {                                                    // what stands on a tile, as plain numbers
  constructor() { this.l = {}; }
  put(kind, x, y, s, ry = 0, sc = 1, sy = sc, rx = 0, rz = 0) { M4.compose(V.set(x, y, -s), Q.setFromEuler(E.set(rx, ry, rz)), SV.set(sc, sy, sc)); (this.l[kind] ||= []).push(...M4.elements); }
  done() { this.e = Object.entries(this.l).map(([k, a]) => [k, new Float32Array(a)]); return this; }
}
const sides = [-1, 1];
// open: '' | 'in' | 'mid' | 'out' = the right side lies low there, so the side camera can see in (see bank_r_in and friends)
function banks(L, R, hs, open) { for (const sd of sides) { if (open && sd > 0) { L.put('bank_r_' + open, 0, 0, 0, 0, 1, hs); continue; } const own = R() < .5, n = (sd < 0) === own ? 'bank_l' : 'bank_r', flip = (n === 'bank_l') !== (sd < 0); L.put(n, 0, 0, flip ? TILE : 0, flip ? Math.PI : 0, 1, hs); } }
const lowAt = (open, s) => !open ? 1 : open === 'mid' ? .05 : lerp(.05, 1, ss(13, 23.5, open === 'in' ? TILE - s : s)); // how much of the bank's height is left
function openSide(L, R, open, hs, ravine) {                       // the right side of a side-view tile: meadow, stones and ferns under 0.8 m; the wood goes on behind the camera
  const y = (x, s) => bankY(x) * hs * lowAt(open, s);
  for (let k = 0; k < 5; k++) { const x = 24.5 + R() * 6, s = 2 + k * 4.6 + R() * 3; L.put(ravine ? 'bamboo_clump_far' : R() < .6 ? 'tree_blossom_far' : 'tree_maple_far', x, y(x, s) - .4, s, R() * TAU, ravine ? 1.4 : 1.35 + R() * .4); }
  for (let k = 0; k < 10; k++) { const x = 6.8 + R() * 9, s = R() * TILE; L.put('rock_' + (4 + (R() * 4 | 0)), x, y(x, s) - .06, s, R() * TAU, .45 + R() * .7, .35 + R() * .35); }
  for (let k = 0; k < 22; k++) { const x = 6.4 + R() * 9, s = R() * TILE; L.put(R() < .5 ? 'hosta' : 'fern', x, y(x, s) - .02, s, R() * TAU, .55 + R() * .45); }
  for (let k = 0; k < 260; k++) { const x = 5.5 + R() ** 1.4 * 11, s = R() * TILE; L.put('grass', x, y(x, s) - .02, s, R() * TAU, .9 + R() * 1.0); }
}
function corridorLayout(seed, shrine, open = '') {
  const R = rng(seed * 7717 + 13), L = new Layout(); banks(L, R, 1, open);
  if (!open) { L.put('torii_a', 0, 0, 6); L.put('torii_a', 0, 0, 18); } // side stretches have no path gates: he climbs there
  if (open) {                                                      // the far side seen square on: a second wood higher up and a line of lanterns climbing through it
    openSide(L, R, open, 1, false);
    for (let k = 0; k < 5; k++) { const x = 23 + R() * 9; L.put(R() < .6 ? 'tree_blossom_far' : 'tree_maple_far', -x, bankY(x) - .5, 1 + k * 4.8 + R() * 3, R() * TAU, 1.5 + R() * .5); }
    for (let k = 0; k < 4; k++) { const x = 11.8 + ((seed * 3 + k) % 4) * 1.7; L.put('lantern_stone', -x, bankY(x) - .12, 1.5 + k * 6 + R() * 2, R() * .5, 1.05); }
    for (let k = 0; k < 14; k++) { const x = 8 + R() * 8; L.put(R() < .5 ? 'hosta' : 'fern', -x, bankY(x), R() * TILE, R() * TAU, .9 + R() * .9); }
  }
  for (const sd of sides) {
    if (open && sd > 0) continue; const wall = R() < .42, by = x => bankY(x);
    for (const s of [3, 9, 15, 21]) if (!(shrine && sd > 0 && s > 6 && s < 18)) L.put('lantern_stone', sd * (open ? 7.7 : 6.12 + R() * .08), open ? by(7.7) - .06 : -.01, s, (R() - .5) * .22 + (R() < .5 ? Math.PI / 2 : 0), 1.08 + R() * .12);
    if (wall && !open) for (let k = 0; k < 4; k++) L.put('wall_stone', sd * 8.3, .02, 3 + k * 6, sd * -Math.PI / 2 + (R() < .5 ? 0 : 0), 1, .85 + R() * .2);
    for (const s of [3.5 + R() * 2, 12 + (R() - .5) * 2, 19.5 + R() * 2]) { const x = (open ? 12.2 : 9.4) + R() * 1.5; if (shrine && sd > 0 && s > 7 && s < 17) continue; L.put(R() < .62 ? 'tree_blossom' : 'tree_maple', sd * x, by(x) - .1, s, (sd > 0 ? Math.PI : 0) + (R() - .5) * 1.1, 1.18 + R() * .28, 1.22 + R() * .34); }
    for (let k = 0; k < 4; k++) { const x = 14.5 + R() * 13; L.put(R() < .6 ? 'tree_blossom_far' : 'tree_maple_far', sd * x, by(x) - .4, 2 + k * 6 + R() * 4, R() * TAU, 1.35 + R() * .5, 1.35 + R() * .6); }
    for (let k = 0; k < 7; k++) { const x = (open ? 7.6 : 7) + R() * R() * 9; if (wall && !open && x < 9.2) continue; L.put('rock_' + (R() * 8 | 0), sd * x, by(x) - .05, R() * TILE, R() * TAU, .5 + R() * 1.3); }
    for (let k = 0; k < 10; k++) { const x = (open ? 7.2 : 6.7) + R() * 2.4; if (wall && !open && x > 7.8) continue; L.put(R() < .55 ? 'hosta' : 'fern', sd * x, by(x), R() * TILE, R() * TAU, .7 + R() * .8); }
    for (let k = 0; k < 170; k++) { const x = 5.5 + R() * R() * 4.2; if (wall && !open && x > 7.9) continue; L.put('grass', sd * x, by(x) - .02, R() * TILE, R() * TAU, .7 + R() * .8); }
  }
  return L.done();
}
function ravineLayout(seed, open = '') {
  const R = rng(seed * 9151 + 5), L = new Layout(), hs = 1.75, by = x => bankY(x) * hs; banks(L, R, hs, open); if (open) { openSide(L, R, open, hs, true); for (let k = 0; k < 7; k++) { const x = 21 + R() * 10; L.put(k % 2 ? 'tree_maple_far' : 'bamboo_clump_far', -x, by(x) - .6, 1 + k * 3.3 + R() * 2, R() * TAU, k % 2 ? 1.5 : 1.3); } }
  for (const sd of sides) {
    if (open && sd > 0) continue;
    for (let k = 0; k < 12; k++) { const x = (open ? 8.4 : 7.3) + (k % 3) * 2.5 + R() * 1.6; L.put('bamboo_clump', sd * x, by(x) - .25, (k + R() * .8) * 2, R() * TAU, .9 + R() * .3, .85 + R() * .4); }
    for (let k = 0; k < 9; k++) { const x = (open ? 7 : 5.75) + R() * R() * 3.5, sc = 1.1 + R() * 1.5; L.put('rock_' + (R() * 8 | 0), sd * (x + sc * .32), by(x) - .22, R() * TILE, R() * TAU, sc, sc * (.7 + R() * .6)); }
    for (let k = 0; k < 8; k++) { const x = 10 + R() * 5; L.put('rock_' + (R() * 4 | 0), sd * x, by(x) - .4, R() * TILE, R() * TAU, 2 + R() * 2.2); }
    for (let k = 0; k < 14; k++) { const x = 6.2 + R() * 3; L.put(R() < .35 ? 'hosta' : 'fern', sd * x, by(x), R() * TILE, R() * TAU, .8 + R() * .9); }
    for (let k = 0; k < 90; k++) { const x = 5.6 + R() * 3; L.put('grass', sd * x, by(x) - .02, R() * TILE, R() * TAU, .8 + R() * .8); }
  }
  return L.done();
}

// ---------- soft light from the sky, as an environment for every material ----------
function skyLight(renderer, scene, L) {
  if (!renderer) { const h = new THREE.HemisphereLight(0xffeedd, 0x6b6a48, 1.6); scene.add(h); return () => { h.intensity = 1.7 * L.env; }; }
  const u = { hor: { value: L.hor }, zen: { value: L.zen }, low: { value: L.low }, sun: { value: L.dir }, sc: { value: L.sun }, fill: { value: 1 } };
  const dome = new THREE.Scene(); dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u, toneMapped: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 hor,zen,low,sun,sc;uniform float fill;void main(){vec3 r=normalize(d);vec3 c=r.y>0.?mix(hor,zen,1.-exp(-r.y*2.6)):mix(hor*.6,low,1.-exp(r.y*6.));float s=max(dot(r,normalize(sun)),0.);
      c+=sc*(pow(s,6.)*.22+pow(s,50.)*1.1);c+=vec3(1.,.93,.86)*fill*pow(max(dot(r,normalize(vec3(-.25,.5,.9))),0.),2.);gl_FragColor=vec4(c,1.);}` })));
  const pm = new THREE.PMREMGenerator(renderer); let rt = null;
  if (FINE) { // a sky worth reflecting: warm towards the sun, cool behind, a small strong sun, bright cloud and a dark line of trees at both sides, so shiny things show a shape
    dome.children[0].material.fragmentShader = `varying vec3 d;uniform vec3 hor,zen,low,sun,sc;uniform float fill;
      float n2(vec2 p){return .5+.25*sin(p.x*2.1+1.7*sin(p.y*1.3))+.25*sin(p.y*3.3+p.x*1.1+2.*sin(p.x*.9));}
      void main(){vec3 r=normalize(d),S=normalize(sun);float e=r.y,s=max(dot(r,S),0.),az=.5+.5*dot(normalize(r.xz+1e-5),normalize(S.xz));
      vec3 h=hor*mix(vec3(.66,.80,1.02),vec3(1.22,1.02,.80),az*az),z=zen*mix(vec3(.80,.90,1.08),vec3(1.05,1.,.95),az);
      vec3 c=e>0.?mix(h,z,1.-exp(-e*2.6)):mix(h*.6,low,1.-exp(e*6.));
      vec2 q=r.xz/(max(e,0.)+.25);c+=(hor*.55+sc*.35)*smoothstep(.52,.86,n2(q*1.4))*smoothstep(.05,.3,e)*(.35+.65*az);
      float a=atan(r.x,-r.z),side=smoothstep(.25,.75,abs(r.x)),top=.30+.10*sin(a*7.)+.05*sin(a*19.+1.);c=mix(c,low*.55+hor*.10,side*.75*(1.-smoothstep(top-.05,top+.05,e))*smoothstep(-.12,.02,e));
      c+=sc*(pow(s,8.)*.40+pow(s,90.)*5.5+pow(s,700.)*16.);
      c+=vec3(1.,.93,.86)*fill*pow(max(dot(r,normalize(vec3(-.25,.5,.9))),0.),2.);gl_FragColor=vec4(c,1.);}`;
    const size = L.low_ ? 128 : 256, pool = [], fresh = pm._allocateTarget.bind(pm); let flip = 0; pm._allocateTarget = () => pool[flip ^= 1] ||= fresh(); // two pictures used in turn: nothing is made or thrown away in play
    return () => { u.fill.value = L.fill; const was = renderer.getRenderTarget(), n = pm.fromScene(dome, 0, .1, 50, { size }); renderer.setRenderTarget(was); scene.environment = n.texture; };
  }
  return () => { u.fill.value = L.fill; const was = renderer.getRenderTarget(), n = pm.fromScene(dome, 0, .1, 50, { size: 64 }); renderer.setRenderTarget(was); scene.environment = n.texture; rt?.dispose(); rt = n; };
}

export async function buildWorld(scene, q = 'high') {
  const group = new THREE.Group(); group.name = 'world'; scene.add(group); const renderer = scene.userData.renderer, load = new GLTFLoader(), tl = new THREE.TextureLoader();
  const get = n => load.loadAsync(url(n + '.glb')).then(g => g, () => null), src = {}, missing = [], platforms = Promise.all([get('platforms_corridor'), get('platforms_ravine')]), breaks = Promise.all([get('cedar_event'), get('wheel_event')]);
  const [scatter, leafTex, detail, moss, skyMap, ...all] = await Promise.all([tl.loadAsync(url('scatter.webp')), tl.loadAsync(url('foliage.webp')), tl.loadAsync(url('path_detail.webp')), tl.loadAsync(url('moss_detail.webp')), tl.loadAsync(url('sky_seen.png')), get('tower_event'), ...[...SCENERY, ...THINGS].map(get)]);
  const tower = all.shift(); [...SCENERY, ...THINGS].forEach((n, i) => { if (all[i]) src[n] = all[i]; else missing.push(n); });
  if (missing.length) console.warn('[world] not built yet, left out or plain shapes used: ' + missing.join(', '));
  scatter.wrapS = scatter.wrapT = THREE.RepeatWrapping; scatter.anisotropy = 8; U.tScatter.value = scatter; detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 8; U.tDetail.value = detail; moss.wrapS = moss.wrapT = THREE.RepeatWrapping; moss.anisotropy = 8; U.tMoss.value = moss; skyMap.wrapT = THREE.RepeatWrapping; skyMap.generateMipmaps = false; skyMap.minFilter = THREE.LinearFilter; U.tSky.value = skyMap; leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.flipY = false;

  // ---- kinds of scenery ----
  const kinds = {}, leafMat = foliage(leafTex), glows = [];
  const parts = (n, ok) => { const r = []; src[n]?.scene.updateMatrixWorld(true); src[n]?.scene.traverse(m => { if (m.isMesh && ok(m.name)) { const g = m.geometry.clone().applyMatrix4(m.matrixWorld); r.push({ geometry: g, material: mat(m.material, n) }); } }); return r; };
  const mat = (m, n) => { if (m.name === 'M_foliage') return leafMat; if (/_glow/.test(m.name)) { if (!glows.includes(m)) { m.userData.base = m.emissiveIntensity; glows.push(m); } return m; } const coat = FINE && /torii|shrine_small/.test(n); return dress(coat ? lacquer(m, 1, .10, .82) : m, { ...(coat && { coat: 1 }), path: /^tile/.test(n) ? 1 : 0, wet0: /ravine/.test(n) ? 1 : 0, bank: /^bank/.test(n) ? 1 : 0, fall: /ravine/.test(n) ? 0 : /torii|bamboo/.test(n) ? .5 : 1, rock: /rocks/.test(n) ? 1 : 0 }); };
  const kind = (name, p, cap, cast) => { if (p.length) kinds[name] = new Kind(group, name, p, cap, cast); };
  const near = n => !/_lod1/.test(n), far = n => /_lod1/.test(n);
  if (FINE) { // coins and steel: polished
    src.coin_dashi?.scene.traverse(m => { if (m.isMesh && !/_glow/.test(m.material.name)) m.material = lacquer(m.material, .8, .12, .62); });
    for (const n of ['pan_hot', 'pan_hot_old', 'board_knives', 'board_knives_old', 'sourced/drop_ladle', 'sourced/pot_lid', 'sourced/teapot_pour']) src[n]?.scene.traverse(m => { if (m.isMesh && !/_glow/.test(m.material.name) && !m.material.userData.shone) { m.material.userData.shone = true; m.material.roughness *= .66; } });
  }
  for (const n of TILES) { kind(n, parts(n, near), 12, false); kind(n + '_far', parts(n, far), 12, false); }
  for (const [n, cap, cast] of [['torii_a', 24, true], ['lantern_stone', 130, true], ['tree_blossom', 90, false], ['tree_maple', 90, false], ['wall_stone', 90, true]]) { kind(n, parts(n, near), cap, cast); kind(n + '_far', parts(n, m => far(m) || (n === 'lantern_stone' && /light/.test(m))), n[1] === 'r' ? 260 : cap, false); }
  const BACK = {}; if (FINE) { const leafBack = foliage(leafTex, true); for (const n of ['tree_blossom', 'tree_maple']) { kind(n + '_back', parts(n, far).map(p => p.material === leafMat ? { geometry: p.geometry, material: leafBack } : p), 260, false); if (kinds[n + '_back']) BACK[n + '_far'] = n + '_back'; } }
  kind('bank_l', parts('bank_l', near), 24, false); kind('bank_r', parts('bank_r', near), 24, false); for (const [k, ok] of [['bamboo_clump', near], ['bamboo_clump_far', far]]) kind(k, parts('bamboo_clump', ok), 240, false);
  for (const open of ['in', 'mid', 'out']) kind('bank_r_' + open, parts('bank_r', near).map(p => { const g = p.geometry, a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * lowAt(open, -a.getZ(i))); g.computeVertexNormals(); return p; }), 12, false);
  for (let i = 0; i < 8; i++) kind('rock_' + i, parts('rocks_moss', n => n === 'rock_' + i), 90, false);
  const leaf = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), { fall: 0 }), PR = rng(5); for (const [n, cap] of [['grass', 4200], ['hosta', 170], ['fern', 240]]) kind(n, [{ geometry: plantGeo(n, PR), material: leaf }], cap, false);
  const FAR = { torii_a: 'torii_a_far', lantern_stone: 'lantern_stone_far', tree_blossom: 'tree_blossom_far', tree_maple: 'tree_maple_far', wall_stone: 'wall_stone_far', bamboo_clump: 'bamboo_clump_far' }, SMALL = { grass: 62, hosta: 80, fern: 80 };
  for (const k in FAR) if (!kinds[FAR[k]]) FAR[k] = k;
  { // the cut edge of the banks where the path steps up out of the ravine
    const P = [], C = [], I = [], R = rng(3); for (const sd of sides) for (let x = 5.3; x <= 34; x += .7) { const b = P.length / 3, y = bankY(x) + .05; for (let j = 0; j < 4; j++) { P.push(sd * x, y - j * 1.7, -.02 - (j ? R() * .35 : .1)); const k = .75 + R() * .5; C.push(...(j ? [.10 * k, .085 * k, .055 * k] : [.10 * k, .19 * k, .03 * k])); } if (x > 5.4) for (let j = 0; j < 3; j++) { const q = b - 4 + j; sd > 0 ? I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4) : I.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); kind('cut_edge', [{ geometry: g, material: dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { fall: 0 }) }], 2, false);
  }
  const kindList = Object.values(kinds);
  const NV = 7, corridor = Array.from({ length: NV }, (_, i) => corridorLayout(i + 1, false)), shrineTile = corridorLayout(3, true), ravine = Array.from({ length: 5 }, (_, i) => ravineLayout(i + 1));
  const OPEN = ['in', 'mid', 'out'], corridorSide = OPEN.map(o => [1, 2, 3, 4].map(i => corridorLayout(i + 20, false, o))), ravineSide = OPEN.map(o => [1, 2, 3].map(i => ravineLayout(i + 20, o)));
  const exitWall = new Layout(); for (const x of [-6, 0, 6]) exitWall.put('wall_stone', x, -CLIMB - .25, .05, 0, 1.02, 1.62); for (let i = 0; i < 10; i++) { const x = (i < 5 ? -1 : 1) * (6 + (i % 5) * 1.5); exitWall.put('rock_' + i % 8, x, -CLIMB - .4, -.2, i, 2, 2.6); } exitWall.put('cut_edge', 0, 0, 0); for (const sd of sides) for (let k = 0; k < 9; k++) { const x = 8.5 + k * 2.6; exitWall.put('rock_' + (k * 3 + (sd > 0 ? 1 : 0)) % 8, sd * x, bankY(x) - 2.4, -.5, k * 2, 3.2, 2.6 + k % 3 * .6); } exitWall.done();

  // ---- the side view's storeys: each span from the sim is built from modules, legs and end posts every frame ----
  const plat = {}, platList = []; { const [pc, pr] = await platforms; if (pc) src.platforms_corridor = pc; if (pr) src.platforms_ravine = pr;
    for (const f of ['platforms_corridor', 'platforms_ravine']) { const names = new Set(); src[f]?.scene.traverse(m => { if (/^plat_/.test(m.name)) names.add(m.name.replace(/_(edge|light)(_\d+)?$/, '')); }); for (const n of names) { const k = new Kind(group, n, parts(f, m => m === n || m === n + '_edge' || m === n + '_light'), n === 'plat_crumble' ? 90 : 48, true); plat[n] = k; platList.push(k); } } }
  const put = (k, x, y, s, sc, sy, flip) => plat[k]?.one(x, y, s, sc, sy, flip), hasPlat = !!(plat.plat_scaffold && plat.plat_bamboo);
  const LEN = { plat_ramp: 4, plat_scaffold: 4, plat_plank: 4, plat_crates: 2, plat_terrace: 4, plat_roof: 8, plat_stall: 6, plat_bridge: 8, plat_lift: 2.4, plat_crumble: 4, plat_awning: 3, plat_drum: 1.6, /* longer now: two laid over each other */ plat_canopy: 8, plat_bamboo: 4, plat_ledge: 5, plat_bucket: 1.6, plat_lily: 2.2 };
  const BUCKET = [[-1.05, .3], [.25, 3.6]]; // its two ropes, and the two frames of its hoist
  { // the pole the bucket runs along, tied under the arms of both frames, and the block each rope hangs from
    const wood = [.17, .10, .05], cord = [.55, .38, .17], iron = [.05, .045, .04], stuff = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { fall: 0 });
    const join = list => { const P = [], N = [], C = [], I = []; for (const [g, c] of list) { const b = P.length / 3, a = g.attributes.position; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); const k = .85 + .3 * ((i * 37 % 11) / 11); C.push(c[0] * k, c[1] * k, c[2] * k); } for (const i of g.index.array) I.push(b + i); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
    const pole = (r, len, s, y = 0) => new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2).translate(-.45, y, -s), RUN = LEN.plat_bucket * 4, beam = [[pole(.10, RUN * .75 + 2.1, RUN * .375 + .8), wood]];
    for (const e of BUCKET) for (const o of [-.16, -.08, 0, .08, .16]) beam.push([pole(.125, .07, e[1] + 1.2 + o), cord]);
    const block = [[pole(.15, .20, 1.2), iron], [new THREE.CylinderGeometry(.045, .06, .34, 10).translate(-.45, -.24, -1.2), cord]];
    for (const [n, g, cap] of [['plat_hoist_pole', join(beam), 8], ['plat_hoist_block', join(block), 16]]) { const k = new Kind(group, n, [{ geometry: g, material: stuff }], cap, true); plat[n] = k; platList.push(k); }
  }
  const spans = P => {
    for (let i = 0; i < platList.length; i++) platList[i].n = platList[i].h = 0;
    if (P) for (let q = 0; q < P.length; q++) {
      const p = P[q], L = LEN[p.kind]; if (p.kind === 'plat_high' || p.kind === 'plat_high_ramp' || p.kind === 'plat_high_lift') { jr.span(p, put); continue; } if (p.kind === 'plat_cedar') { const K = PART.cedar; if (K.obj && K.at !== p.s && !(part.on && part.id === 'cedar')) partAt(K, p.s, K.len); continue; } if (!L) continue; const n = Math.max(1, Math.round(p.len / L)), g = levelOf(Math.floor((p.s + .1) / TILE)), y = g + p.y, x = p.x, t = p.t ?? -1, two = p.y > 2.6, R = ((p.seed * 7919) % 97) / 97;
      for (let k = 0; k < n; k++) {
        const s = p.s + k * L; switch (p.kind) {
          case 'plat_scaffold': put('plat_scaffold', x, y, s); put('plat_scaffold_leg', x, y, s); if (two) put('plat_scaffold_leg', x, y - 1.8, s); break;
          case 'plat_bamboo': put('plat_bamboo', x, y, s); put('plat_bamboo_leg', x, y, s); if (two) put('plat_bamboo_leg', x, y - 1.8, s); break;
          case 'plat_plank': put('plat_plank', x, y, s); put('plat_plank_leg', x, y, s + 2); if (two) put('plat_plank_leg', x, y - 1.8, s + 2); break;
          case 'plat_bridge': put('plat_bridge', x, y, s); for (let e = k ? 1 : 0; e < 2; e++) { const a = s + e * 8 + (e && k === n - 1 ? -.22 : e ? 0 : .22); put('plat_plank_leg', x, y, a); if (two) put('plat_plank_leg', x, y - 1.8, a); } break;
          case 'plat_canopy': put('plat_canopy', x, y, s); put('plat_canopy_trunk', x, y, s + 4); break;
          case 'plat_crumble': {
            for (let j = 0; j < 5; j++) { const d = .55 + j * .05 + (j * 37 % 5) * .03, f = t < 0 ? 0 : Math.max(0, t - d), sh = t > 0 && !f ? Math.sin(t * 70 + j * 2) * .018 * Math.min(1, t * 4) : 0, dy = f * f * 11; if (dy < p.y + .8) put('plat_crumble', x + sh * 1.5 + f * .5 * (j % 2 ? 1 : -1), y + sh - dy, s + j * .8 + sh, 1, 1); }
            if (!k) put('plat_plank_leg', x, y - .06, s - .08); if (k === n - 1) put('plat_plank_leg', x, y - .06, s + 4.08); if (two) { if (!k) put('plat_plank_leg', x, y - 1.86, s - .08); if (k === n - 1) put('plat_plank_leg', x, y - 1.86, s + 4.08); } break; }
          case 'plat_lift': put('plat_lift_frame', x, g, s); if (!k) { const d = p.ds || s, h = y + (p.up || 0); put('plat_lift', x, h, d); put('plat_lift_rope', x, h + 2.86, d, 1, Math.max(.05, g + 7 - h - 2.86)); } break; // one deck, carried along with him
          case 'plat_bucket': if (!k) { const d = p.ds || s, h = y + (p.up || 0) - .05; put('plat_bucket', x, h + .05, d); for (const e of BUCKET) { put('plat_lift_rope', x, h, d + e[0], 1, g + 7 - h); put('plat_hoist_block', x, g + 6.97, d + e[0]); put('plat_lift_frame', x, g, s + e[1]); } put('plat_hoist_pole', x, g + 6.97, s); } break; // hangs on two ropes that run along a pole, held by two frames behind it
          case 'plat_ramp': { const dx = (p.x1 - p.x) / n, dy = (p.y1 - p.y) / n, X = p.x + dx * k, Y = y + dy * k; plat.plat_plank?.slope(X, Y, s, dx, dy, p.len / n); if (Y - g > .5) { put('plat_plank_leg', X, Y, s + .1); if (Y - g > 2.1) put('plat_plank_leg', X, Y - 1.8, s + .1); } put('plat_post', X - 1.13, Y, s + .3); if (k === n - 1) put('plat_post', p.x1 - 1.13, g + p.y1 + .05, p.s + p.len - .3); break; } // planks that lean down to the path, a post at every joint
          case 'plat_lily': put('plat_lily', x, y - (p.dip && p.y > .2 ? p.dip : 0), s); break;
          case 'plat_awning': case 'plat_drum': { const b = t >= 0 && t < .9 ? Math.exp(-t * 5) * Math.cos(t * 26) : 0; put(p.kind, x, y - (p.kind === 'plat_drum' ? .04 : .14) * b, n > 1 ? p.s + k * (p.len - L) / (n - 1) : s); break; }
          default: put(p.kind, x, y, s);
        }
      }
      if ((p.kind === 'plat_scaffold' || p.kind === 'plat_plank' || p.kind === 'plat_bamboo' || p.kind === 'plat_bridge' || p.kind === 'plat_canopy') && p.len >= 4) { put('plat_post', x - 1.13, y, p.s + .3); put('plat_post', x - 1.13, y, p.s + p.len - .3); }
    }
    for (let i = 0; i < platList.length; i++) platList[i].done();
  };

  // ---- sun and sky light ----
  const light = {}; for (const k of VEC) light[k] = k === 'dir' || k === 'glow' ? new THREE.Vector3() : new THREE.Color(); for (const k of NUM) light[k] = 0;
  const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(q === 'low' ? 1024 : 4096); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 24, bottom: -12, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  light.low_ = q === 'low'; const relight = skyLight(renderer, scene, light), ownFog = scene.fog ? null : (scene.fog = new THREE.Fog(0xffd0a0, 20, 150)), ownBack = scene.background ? null : (scene.background = new THREE.Color());
  // Look 2: five lamps (three on 'faster') that walk along with him, each standing in a lantern beside the path. A lamp is dark at the moment it moves on to its next lantern, so none is ever switched on or off.
  const lamps = Array.from({ length: !FINE ? 0 : q === 'low' ? 3 : 5 }, (_, i) => { const l = new THREE.PointLight(0xffa552, 0, 8.5, 2); l.name = 'lamp_' + i; scene.add(l); return l; }), LAMP = { n: new Int32Array(128).fill(-1), p: new Float32Array(128 * 3), y: 1.25 }, STEP6 = 6, SPAN = lamps.length * STEP6;
  if (FINE) { const g = kinds.lantern_stone?.im.find(i => /_glow/.test(i.material.name))?.geometry; if (g) { g.computeBoundingBox(); LAMP.y = (g.boundingBox.min.y + g.boundingBox.max.y) / 2; } }
  const noteLamps = (a, s0, dy) => { for (let o = 0; o < a.length; o += 16) { const x = a[o + 12]; if (Math.abs(x) > 9) continue; const s = s0 - a[o + 14], n = Math.floor(s / STEP6), i = (n & 63) * 2 + (x > 0 ? 1 : 0); LAMP.n[i] = n; LAMP.p[i * 3] = x; LAMP.p[i * 3 + 1] = a[o + 13] + dy + LAMP.y * a[o + 5]; LAMP.p[i * 3 + 2] = s; } };
  const walkLamps = (st, cur) => {
    const first = Math.ceil((st.s - 7) / STEP6), L = lamps.length; for (let j = 0; j < L; j++) {
      const n = first + (((j - first) % L) + L) % L, at = (n * STEP6 - (st.s - 7)) / SPAN, l = lamps[j]; let i = (n & 63) * 2 + (n & 1); if (LAMP.n[i] !== n) i ^= 1;
      if (LAMP.n[i] !== n) { l.intensity = 0; continue; } const x = LAMP.p[i * 3]; l.position.set(x - Math.sign(x) * .9, LAMP.p[i * 3 + 1] - cur, -LAMP.p[i * 3 + 2]); l.intensity = (2.5 + 2.6 * light.lamp) * ss(0, .14, at) * (1 - ss(.78, 1, at));
    }
  };
  scene.userData.light = light;                                   // for the sky: sun direction and colours at this moment
  let day = -9, lit = -9, seasonK = 0, moodWas = 0, moodLit = 0, sets = null, jr = null, lookWas = 0, lookLit = 0, lookSet = null, coldWas = 0, pulseWas = 0;
  const bright = () => { const n = U.uSnow.value; sun.intensity = light.si * (1 - .62 * n); scene.environmentIntensity = light.env * (FINE ? .9 : 1) * (1 - .42 * n * ss(.5, 1.2, light.hor.g + light.zen.g)); }; // snow throws back a lot of light
  const setTime = k => {
    k = ((k % 4) + 4) % 4; const mood = sets?.mood, mk = mood?.k || 0; const lk = LOOK.set ? LOOK.k : 0; if (k === day && mk === moodWas && lk === lookWas && LOOK.set === lookSet) return; day = k; moodWas = mk; const newLook = LOOK.set !== lookSet; lookWas = lk; lookSet = LOOK.set; const a = DAY[Math.floor(k)], b = DAY[(Math.floor(k) + 1) % 4], t = ss(0, 1, k % 1);
    for (const n of VEC) for (let i = 0; i < 3; i++) light[n][n === 'dir' || n === 'glow' ? 'xyz'[i] : 'rgb'[i]] = lerp(a[n][i], b[n][i], t); for (const n of NUM) light[n] = lerp(a[n], b[n], t); if (lk > 0) { const w = LOOK.set.w; for (const n in w) if (w[n].isColor) light[n].lerp(w[n], lk); else light[n] = lerp(light[n], w[n], lk); } if (mk > 0) { const w = mood.set.w; for (const n in w) if (w[n].isColor) light[n].lerp(w[n], mk); else light[n] = lerp(light[n], w[n], mk); } light.dir.normalize(); light.glow.normalize();
    sun.color.copy(light.sun); bright(); U.uSunDir.value.copy(light.dir); U.uSunCol.value.copy(light.sun).multiplyScalar(light.si * .20); U.uLamp.value = light.lamp;
    if (ownFog && scene.fog === ownFog) { ownFog.color.copy(light.fog); ownFog.near = light.near; ownFog.far = light.far; } if (ownBack && scene.background === ownBack) ownBack.copy(light.fog);
    for (const g of glows) g.emissiveIntensity = g.userData.base * light.lamp * .5;
    if (Math.abs(k - lit) > .06 || (k % 1 === 0 && k !== lit) || Math.abs(mk - moodLit) > .16 || (mk !== moodLit && (mk === 0 || mk === mood.set.k)) || newLook && Math.abs(lk - lookLit) > .01 || Math.abs(lk - lookLit) > .12 || (lk !== lookLit && (lk === 0 || lk === LOOK.set.k))) { lit = k; moodLit = mk; lookLit = lk; relight(); }
  };
  const TINT = [[1.02, 1, .92], [.80, 1.02, .82], [1.35, .92, .55], [.8, .9, 1]], setSeason = k => {
    k = clamp(k, 0, 3); seasonK = k; const i = Math.min(2, Math.floor(k)), t = k - i; U.uSeason.value = k; U.uPetal.value = 1 - ss(.1, .9, k); U.uLeaf.value = ss(1.2, 1.95, k) * (1 - ss(2.3, 2.9, k)); U.uSnow.value = Math.max(ss(2.2, 3, k), .5 * coldWas); for (let c = 0; c < 3; c++) U.uTint.value['rgb'[c]] = lerp(TINT[i][c], TINT[i + 1][c], t); U.uShade.value = 1 - .55 * ss(2.3, 3, k); bright();
  };
  setTime(0); setSeason(0);

  // ---- the three boss gauntlets: their own scenery, crowd, vapour and light (alive/bossets.js) ----
  sets = buildSets({ src, kinds, add: kind, dress, glows, bankY, Layout, Kind, group, light, U, FAR, SMALL, levelOf: i => levelOf(i) }); kindList.push(...sets.mine);
  jr = buildJourney({ kinds, sets, dress, bankY, Layout, Kind, group, U, levelOf: i => levelOf(i), cur: () => cur });

  // ---- heights: each tile has a level; the whole world rides up or down past the chef when the path drops or climbs ----
  const RING = 32, lvIdx = new Int32Array(RING).fill(-1), lvY = new Float32Array(RING), lvRav = new Uint8Array(RING), order = [];
  const levelOf = i => { const k = ((i % RING) + RING) % RING; return lvIdx[k] === i ? lvY[k] : cur; }; let cur = 0, from = 0, to = 0, rideT = 9, ready = false;
  const sig = new Int32Array(64).fill(-7), sigR = new Int8Array(64).fill(-1); let lodAt = -99;
  // the event: tiles that are changing are drawn twice, the old path sinking and the ravine growing
  const ev = { on: false, s: 0, i: 0, t: 0, obj: null, mix: null, act: null, len: 2.5, hit: 1.42, mat: null }, SINK = 2.6;
  const drawn = (kind, L, i, dy, grow, sink) => {
    const s0 = i * TILE, ravin = isRavine(kind), S = drawn.s, floor = kinds[kind] || kinds[ravin ? 'tile_ravine_a' : 'tile_steps_a'];
    if (floor && !(sink > 0 && i === ev.i)) (s0 - S > 34 && kinds[floor.name + '_far'] || floor).add(FLOOR, s0, dy, 1, 1);
    for (let n = 0; n < L.e.length; n++) { const [k, a] = L.e[n], d = s0 - S; if (SMALL[k] && (d > SMALL[k] || sink > 0 || grow < 1)) continue; let nm = d > 44 && FAR[k] || k; if (FINE) { if (d > 58 && BACK[nm]) nm = BACK[nm]; if (k === 'lantern_stone' && grow === 1 && d < 60) noteLamps(L.e[n][1], s0, dy); } const K = kinds[nm]; if (!K) continue; const g = grow < 1 && !/^bank/.test(k) ? grow : 1; if (g > .02) K.add(a, s0, dy, 1, g, ev.on && (i === ev.i || i === ev.i - 1) && !/^(bank|cut)/.test(k) ? .001 : 1, ev.on && /^(tree|bamboo)/.test(k) && ev.t < 2 ? 1 - .999 * ss(.25, .75, ev.w) : 1); }
  };
  const FLOOR = new Float32Array(new THREE.Matrix4().elements);
  const byIndex = (a, b) => a.index - b.index;
  const levels = tiles => {
    order.length = 0; for (let n = 0; n < tiles.length; n++) if (tiles[n].index >= 0) order.push(tiles[n]); order.sort(byIndex);
    for (let n = 0; n < order.length; n++) { const t = order[n], i = t.index, k = i % RING, r = isRavine(t.kind) ? 1 : 0; const p = (i - 1 + RING) % RING; let y = lvIdx[k] === i && lvRav[k] === r ? lvY[k] : null; if (y === null || (n && lvIdx[p] === i - 1)) { if (lvIdx[p] === i - 1 && i > 0 && n) y = lvY[p] + (r === lvRav[p] ? 0 : r ? -DROP : CLIMB); else if (y === null) y = 0; } lvIdx[k] = i; lvY[k] = y; lvRav[k] = r; }
  };
  const laid = (L, i, y) => { const d = i * TILE - drawn.s; for (let n = 0; n < L.e.length; n++) { const [k, a] = L.e[n]; if (SMALL[k] && d > SMALL[k]) continue; kinds[d > 44 && FAR[k] || k]?.add(a, i * TILE, y, 1, 1); } }; // signs laid over a tile
  const rebuild = st => {
    for (let n = 0; n < kindList.length; n++) kindList[n].n = kindList[n].h = 0; drawn.s = st.s; if (FINE) LAMP.n.fill(-1);
    for (let n = 0; n < order.length; n++) {
      const t = order[n], i = t.index, r = isRavine(t.kind), y = levelOf(i), h = Math.imul(i + 3, 0x9E3779B1) >>> 8; if ((i + 1) * TILE < st.s - 12 - 30 * (st.view?.k || 0)) continue;
      if (jr.market) { drawn('tile_steps_b', jr.marketAt(i), i, cur, 1, 0); continue; } // the night market behind the stall
      const side = t.view === 'side', o = side ? n && order[n - 1].view !== 'side' ? 0 : n + 1 < order.length && order[n + 1].view !== 'side' ? 2 : 1 : 0, boss = r ? null : sets.of(t);
      const cl = boss ? boss : !side && !r && jr.roadAt(t) ? jr.street(i) : side ? corridorSide[o][i % 4] : t.feature === 'shrine_small' ? shrineTile : corridor[(i * 3 + (h % 2)) % NV], rl = side ? ravineSide[o][i % 3] : ravine[h % 5];
      if (r && ev.on && i >= ev.i) {                               // this tile is changing
        const p = ev.t - ev.hit - (i - ev.i) * .16, sink = clamp(p / 1.15, 0, 1), old = y + DROP - 16 * sink * sink;
        if (sink < 1) drawn(ev.kinds[i % RING] || 'tile_steps_a', cl, i, old, 1 - sink * .85, 1e-6 + sink); if (p > -.1) drawn(t.kind, rl, i, y - 1.5 * (1 - ss(0, .7, p)), ss(.1, 1.2, p), 0); continue;
      }
      drawn(t.kind, r ? rl : cl, i, y, 1, 0); if (!r && !boss) { const L = jr.omenAt(t); if (L) laid(L, i, y); }
      if (!r && n && isRavine(order[n - 1].kind)) for (const [k, a] of exitWall.e) kinds[k]?.add(a, i * TILE, y, 1, 1);
    }
    sets.warmKinds(); for (let n = 0; n < kindList.length; n++) kindList[n].done();
  };

  // ---- things that break ----
  // many loose pieces, drawn in one go per material: the clip moves plain nodes, their places are copied over each frame
  const loosePieces = g => {
    g.updateMatrixWorld(true); const sets = new Map(), all = []; g.traverse(m => { if (m.isMesh) all.push(m); });
    for (const m of all) { const k = m.material; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m); }
    const batches = []; for (const [k, list] of sets) {
      let v = 0, n = 0; for (const m of list) { v += m.geometry.attributes.position.count; n += m.geometry.index.count; } const b = new THREE.BatchedMesh(list.length, v, n, k), nodes = [];
      for (const m of list) { const q = m.geometry.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); b.addInstance(b.addGeometry(q)); const o = new THREE.Object3D(); o.name = m.name; o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); m.parent.add(o); for (const c of [...m.children]) o.add(c); m.removeFromParent(); nodes.push(o); }
      b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = false; b.castShadow = k.name !== 'M_path'; b.receiveShadow = true; b.name = 'tower_' + k.name; g.add(b); batches.push([b, nodes]);
    }
    const inv = new THREE.Matrix4(), mm = new THREE.Matrix4(); const pose = () => { g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert(); for (const [b, nodes] of batches) for (let i = 0; i < nodes.length; i++) b.setMatrixAt(i, mm.multiplyMatrices(inv, nodes[i].matrixWorld)); }; pose(); return { batches, pose };
  };
  // ---- the falling tower ----
  if (tower) {
    const g = tower.scene; g.visible = false; g.traverse(o => { if (o.material?.name === 'M_tower' && !o.material.userData.dark) { o.material.userData.dark = true; o.material.color.multiplyScalar(.55); } }); group.add(g); ev.obj = g; ev.paths = [];
    g.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (m.material.name === 'M_path') ev.paths.push(m); else mat(m.material, 'tower'); });
    Object.assign(ev, loosePieces(g)); ev.paths = ev.batches.filter(([b]) => b.name === 'tower_M_path').map(([b]) => b);
    ev.mix = new THREE.AnimationMixer(g); const c = tower.animations.find(a => a.name === 'fall') || tower.animations[0]; if (c) { ev.act = ev.mix.clipAction(c); ev.act.setLoop(THREE.LoopOnce); ev.act.clampWhenFinished = true; ev.len = c.duration; }
  }
  // ---- the cedar and the water wheel: the clip's first frame is the clean state, its last frame the broken one ----
  // cedar: its trunk is plat_cedar, so give playPart the s of that span. wheel: rolls ahead of him at his own speed for three seconds.
  const PART = { cedar: { hit: 2.2, keep: 62 }, wheel: { hit: .9, keep: 95, roll: 12, till: 3.9, r: 2.6 } }, part = { on: false, id: '', s: 0, t: 0 };
  { const [c, w] = await breaks; for (const [id, src] of [['cedar', c], ['wheel', w]]) { const K = PART[id]; if (!src) { missing.push(id + '_event'); continue; }
    const g = K.obj = src.scene; g.visible = false; g.traverse(m => { if (!m.isMesh) return; if (m.material.name === 'M_twig') { m.material.alphaTest = .45; m.material.color.setRGB(.55, .74, .72); m.material.transparent = false; m.material.depthWrite = true; m.material.side = THREE.DoubleSide; } dress(m.material, { fall: id === 'wheel' ? 0 : .5 }); }); group.add(g); Object.assign(K, loosePieces(g));
    K.mix = new THREE.AnimationMixer(g); K.act = K.mix.clipAction(src.animations[0]); K.act.setLoop(THREE.LoopOnce); K.act.clampWhenFinished = true; K.len = src.animations[0].duration; K.act.play(); K.mix.update(0); K.at = NaN; K.more = 0;
    if (K.roll) { K.hub = null; g.traverse(o => { if (o.name === 'whl_hub') K.hub = o; }); K.mine = K.batches.map(([, nodes]) => nodes.map(o => /^whl/.test(o.name))); } K.pose(); } }
  const partAt = (K, s, t) => { K.at = s; K.more = 0; K.obj.visible = true; K.obj.position.set(0, levelOf(Math.floor((s + .1) / TILE)), -s); K.act.reset().play(); K.mix.update(t); K.pose(); };
  const playPart = (id, s) => { const K = PART[id]; if (!K?.obj) return false; part.on = true; part.id = id; part.s = s; part.t = 0; partAt(K, s, 0); return true; };
  const partsOff = () => { part.on = false; for (const id in PART) if (PART[id].obj) { PART[id].obj.visible = false; PART[id].at = NaN; } };
  const PM = new THREE.Matrix4(), PT = new THREE.Matrix4(), PC = new THREE.Vector3();
  const partTick = (dt, st) => {
    for (const id in PART) { const K = PART[id]; if (K.at === K.at && st.s > K.at + K.keep) { K.obj.visible = false; K.at = NaN; if (part.id === id) part.on = false; } }
    if (!part.on) return; const K = PART[part.id], was = part.t; part.t += dt; if (was >= K.len) return; K.mix.update(dt); K.pose(); if (!K.roll) return;
    if (part.t > K.hit) K.more += (Math.max(9, (st.speed || K.roll) * 1.12) - K.roll) * Math.min(dt, Math.max(0, K.till - was)); // his real speed, on top of the baked one
    if (!K.more) return; PC.copy(K.hub.position); PM.makeTranslation(PC.x, PC.y, PC.z - K.more); if (part.t < K.till) PM.multiply(PT.makeRotationX(-K.more / K.r)); PM.multiply(PT.makeTranslation(-PC.x, -PC.y, -PC.z));
    for (let b = 0; b < K.batches.length; b++) { const [B, nodes] = K.batches[b]; for (let i = 0; i < nodes.length; i++) if (K.mine[b][i]) { B.getMatrixAt(i, PT); B.setMatrixAt(i, PT.premultiply(PM)); } }
  };

  // dust: soft round puffs that roll out from where the tower lands and hang for a moment
  const dust = (() => {
    const n = q === 'low' ? 24 : 46, R = rng(77), a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const k = i / n, x = lerp(-9, 5.5, R()), s = k < .6 ? 1 + R() * 8 : 4 + R() * 20; a.set([x, .3 + R() * 1.5, -s, 1.3 + R() * 2.4], i * 4); b.set([(R() - .3) * 3.2, .8 + R() * 2.4, (R() - .35) * 3, k < .6 ? R() * .22 : (s - 3) / 17], i * 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    const u = { ...U, uT: { value: -1 }, uCol: { value: new THREE.Color() } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `attribute vec4 aA,aB; uniform float uT; varying vec2 vU; varying float vK,vN; void main(){ float t=max(0.,uT-aB.w),e=1.-exp(-t*1.6); vU=position.xy; vN=aB.x; vK=smoothstep(0.,.12,t)*(1.-smoothstep(.35,1.55,t)); vec3 transformed=aA.xyz+aB.xyz*e; float r=vK<=0.?0.:aA.w*(.45+.95*e);
        #include <project_vertex>
        gl_Position+=projectionMatrix*vec4(position.xy*r,0.,0.); }`,
      fragmentShader: `uniform sampler2D tScatter; uniform vec3 uCol; varying vec2 vU; varying float vK,vN; void main(){ float d=dot(vU,vU); if(d>1.) discard; float n=texture2D(tScatter,vU*.16+vN).b; float a=(1.-smoothstep(.1,1.,d+n*.55-.2))*vK*.50; gl_FragColor=vec4(uCol*(.80+.28*vU.y),a); }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; group.add(m);
    return { mesh: m, tick(t, s = ev.s, y = levelOf(ev.i - 1)) { m.visible = t > -.05 && t < 3.6; if (!m.visible) return; u.uT.value = t; m.position.set(0, y, -s); u.uCol.value.copy(light.fog).lerp(light.sun, .25).multiplyScalar(.80 * Math.min(1, light.si / 5.5)); } };
  })();
  ev.kinds = new Array(RING).fill('');
  const playEvent = s => {
    ev.on = true; ev.s = s; ev.i = Math.round(s / TILE); ev.t = 0; ev.w = 0; HOLE.a = -s + 4.8; HOLE.b = -s - 7.5; HOLE.c = -s + 48; HOLE.d = -s - 48; U.uBare.value.set(-s + 48, -s - 48, .001); if (!ev.obj) return;
    const k = src[ev.kinds[ev.i % RING] || 'tile_steps_a']; let m = null; k?.scene.traverse(o => { if (o.isMesh) m = o.material; }); if (m) for (const p of ev.paths) p.material = m;
    ev.obj.position.set(0, levelOf(ev.i - 1), -ev.i * TILE); ev.obj.visible = true; if (ev.act) { ev.mix.stopAllAction(); ev.act.reset().play(); ev.mix.update(0); ev.pose(); }
  };

  // ---- obstacles, pickups, special gates and shrines: a pool for each kind ----
  const pool = {}, live = [];
  const make = name => {
    const g = src[name]; if (!g) return null; const o = new THREE.Group(), inner = SkeletonUtils.clone(g.scene), u = o.userData; u.kind = name; u.inner = inner; o.add(inner); u.big = /^torii|^shrine/.test(name);
    inner.traverse(m => { if (m.isMesh) { if (/_lod1/.test(m.name)) m.visible = false; m.castShadow = !/_glow/.test(m.material.name) && !/^(puddle|splat)/.test(name); m.receiveShadow = true; if (u.big) m.material = mat(m.material, name); } if (/^spin/.test(m.name)) u.spin = m; });
    if (name === 'shrine_small') { inner.scale.setScalar(.84); inner.position.x = .95; }
    if (g.animations.length) { u.mix = new THREE.AnimationMixer(inner); for (const a of g.animations) u.mix.clipAction(a).play(); }
    u.x0 = inner.position.y; o.visible = false; group.parent.add(o); return o;
  };
  for (const n of THINGS) { pool[n] = []; if (src[n] && n !== 'coin_dashi') for (let i = 0; i < (/^torii|shrine|cat/.test(n) ? 1 : 3); i++) pool[n].push(make(n)); }
  const spawn = (kind, old) => { const name = old && src[kind + '_old'] ? kind + '_old' : kind; if (!src[name]) return null; const o = pool[name].pop() || make(name); o.visible = true; o.userData.lz = NaN; live.push(o); return o; };
  const release = o => { const i = live.indexOf(o); if (i >= 0) { live[i] = live[live.length - 1]; live.pop(); } o.visible = false; pool[o.userData.kind].push(o); };

  const heightAt = group.userData.heightAt = s => levelOf(Math.floor(s / TILE)) - cur;       // how far the ground at s is above or below the chef's own ground
  const snap = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3(), fwd = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const update = (dt, st) => {
    U.uTime.value = st.time ?? (U.uTime.value + dt); const T = st.tiles; let dirty = !ready;
    if (T) for (let n = 0; n < T.length; n++) { const rv = isRavine(T[n].kind), r = (rv ? 1 : 0) + (T[n].view === 'side' ? 2 : 0); if (sig[n] !== T[n].index || sigR[n] !== r) { if (sig[n] > T[n].index + 3) { lvIdx.fill(-1); cur = from = to = 0; rideT = 9; ev.on = false; partsOff(); sets.clear(); jr.clear(); U.uBare.value.z = 0; if (ev.obj) ev.obj.visible = false; } sig[n] = T[n].index; sigR[n] = r; dirty = true; } if (!rv && T[n].index >= 0) ev.kinds[T[n].index % RING] = T[n].kind; }
    if (ev.on && !st.event && ev.s > st.s && st.s > .3) { ev.on = false; U.uBare.value.z = 0; if (ev.obj) ev.obj.visible = false; dirty = true; } // only the loading screen's warm-up: a real run has no event yet
    if (dirty && T) { levels(T); ready = true; const l = levelOf(Math.max(0, Math.floor((st.s + 1) / TILE))); if (rideT > 5 && !ev.on && st.s < 1) cur = from = to = l; }
    if (jr.begin(dt, st)) dirty = true; if (sets.follow(dt, st) || sets.warming) dirty = true; if (sets.mood.k !== moodWas || (LOOK.set ? LOOK.k : 0) !== lookWas || LOOK.set !== lookSet) setTime(day);
    if (Math.abs(jr.chill - coldWas) > .01 || (!jr.chill && coldWas)) { coldWas = jr.chill; U.uSnow.value = Math.max(ss(2.2, 3, seasonK), .5 * coldWas); bright(); }
    if (jr.pulse > .005 || pulseWas > 0) { pulseWas = jr.pulse > .005 ? jr.pulse : 0; for (let n = 0; n < glows.length; n++) glows[n].emissiveIntensity = glows[n].userData.base * light.lamp * .5 * (1 + pulseWas); } // every lamp along the path swells when a milestone is lit
    // ride the drop and the climb
    const l = levelOf(Math.max(0, Math.floor((st.s + .82) / TILE))); if (l !== to && !(ev.on && ev.i * TILE > st.s + 1)) { from = cur; to = l; rideT = 0; }
    if (rideT < 5) { rideT += dt; const k = clamp(rideT / 1.05, 0, 1), was = cur; cur = to < from ? lerp(from, to, k * k * (1.6 - .6 * k)) : lerp(from, to, ss(0, .75, k)); if (k >= 1) { cur = to; rideT = 9; } }
    group.position.y = -cur; if (FINE) walkLamps(st, cur);
    if (ev.on) { ev.w += dt; U.uBare.value.z = clamp(ev.w / .7, .001, 1); }
    if (ev.on && ev.t === 0 && ev.s - .8 - st.s > Math.max(28, 2.75 * (st.speed || 8))) dirty = true; // hold the fall until it is close enough to see, but leave time for the path to settle
    else if (ev.on) { ev.t += dt; U.uShow.value = 1; if (ev.obj) { if (ev.obj.visible && ev.t - dt < ev.len + .1) { ev.mix.update(dt); ev.pose(); } if (st.s > ev.s + 40) ev.obj.visible = false; } dirty = dirty || ev.t < ev.hit + 3.2; if (ev.t > ev.hit + 3.2 && st.s > ev.s + 60) { ev.on = false; U.uBare.value.z = 0; } }
    partTick(dt, st); if (part.on) { const K = PART[part.id]; dust.tick(part.t - K.hit, part.s, K.obj.position.y); } else dust.tick(ev.on ? ev.t - ev.hit : -1);
    if (Math.abs(st.s - lodAt) > 8) { lodAt = st.s; dirty = true; } if (dirty && T) rebuild(st); sets.crowdTick(dt, st, order); if (hasPlat) spans(st.platforms); jr.end();
    for (let n = 0; n < live.length; n++) { const o = live[n], u = o.userData, z = o.position.z; u.inner.position.y = u.x0 + heightAt(-z); if (u.spin && u.lz === u.lz) u.spin.rotation.x += (z - u.lz) * 1.9; u.lz = z; if (u.mix && -z - st.s < 60) u.mix.update(dt); }
    // the sun follows the chef in whole shadow-map steps, so shadows never shimmer
    const step = 36 / sun.shadow.mapSize.x; fwd.copy(light.dir).negate(); right.crossVectors(fwd, Y).normalize(); upv.crossVectors(right, fwd); snap.set(0, 0, -st.s - 6); const a = Math.round(snap.dot(right) / step) * step, b = Math.round(snap.dot(upv) / step) * step, c = snap.dot(fwd); snap.set(0, 0, 0).addScaledVector(right, a).addScaledVector(upv, b).addScaledVector(fwd, c); sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(light.dir, 45);
  };
  return { platforms: hasPlat, group, update, spawn, release, setSeason, setTime, playEvent, playPart, clearParts: partsOff, bossSet: (id, from, to) => id ? sets.dress(id, from, to) : (sets.clear(), true), get bossAt() { return sets.at; }, leg: (from, to, boss) => jr.setLeg(from, to, boss), lanternAt, stall: on => jr.setMarket(on), stallView: { chef: [3.1, 0, 0], eye: [1.1, 1.75, 4.6], look: [2.3, 1.75, -5], width: 74 }, journey: jr, partHit: { cedar: PART.cedar.hit, wheel: PART.wheel.hit }, get part() { return part; }, heightAt, light, sun, get eventTime() { return ev.on ? ev.t : -1; }, get kinds() { return kinds; }, uniforms: U };
}
