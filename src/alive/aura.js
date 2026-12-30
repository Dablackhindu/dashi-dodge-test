// Quiet signs of each power around the chef: a blue pot-lid bubble, violet rings drawing in, slow teal ripples, warm glow for the dash.
import * as THREE from 'three';
import { U, quad, instanced, fx, mesh } from './shared.js';
export function buildAura({ group, burst }) {
  const u = { uMag: { value: 0 }, uSlow: { value: 0 }, uDash: { value: 0 }, uMulti: { value: 0 }, uFort: { value: 0 }, uHeld: { value: new THREE.Vector4(0, .9, 0, 1.12) }, uShield: { value: 0 } };
  const ground = mesh(group, quad(9, 9).rotateX(-Math.PI / 2), fx(u, `varying vec2 vU; varying vec3 vW; uniform vec4 uHeld; void main(){ vU=(uv*2.-1.)*4.5; vec3 w=vec3(uHeld.x,.045,uHeld.z)+position; vW=w; vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `
    varying vec2 vU; uniform float uT,uMag,uSlow,uDash,uMulti,uFort; uniform sampler2D uMap;
    float ring(float r,float at,float w){ return exp(-pow((r-at)/w,2.)); }
    void main(){ float r=length(vU), a=atan(vU.y,vU.x), br=.45+.9*texture2D(uMap,vec2(a*.318,.3+r*.03)).a; vec3 c=vec3(0.);
      float m=fract(uT*.9); c+=vec3(.55,.22,1.25)*uMag*br*(ring(r,2.6*(1.-m)+.5,.07)*m*(1.6-m)+ring(r,2.6*(1.-fract(m+.5))+.5,.07)*fract(m+.5)*(1.6-fract(m+.5)));
      float s=fract(uT*.35); c+=vec3(.10,.85,.78)*uSlow*br*(ring(r,4.2*s,.10+.1*s)*(1.-s)+ring(r,4.2*fract(s+.5),.16)*(1.-fract(s+.5)))*.9;
      c+=vec3(1.5,.50,.10)*uDash*exp(-r*r*1.1)*.55; c+=vec3(1.3,.40,.75)*uMulti*ring(r,.85+.05*sin(uT*3.),.05)*br*.6; c+=vec3(.35,1.05,.45)*uFort*ring(r,.95,.06)*br*.6; float q=max(c.r,max(c.g,c.b)); if(q<.003)discard; gl_FragColor=vec4(c,1.); }`, { blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 935, 'ground');
  const shell = mesh(group, new THREE.SphereGeometry(1, 40, 24), fx(u, `varying vec3 vN,vV; uniform vec4 uHeld; uniform float uT; void main(){ vec3 p=position; p*=1.+.012*sin(uT*3.+position.y*5.); vec3 w=uHeld.xyz+p*uHeld.w; /* centre: his hips. w: how far his furthest hand or foot reaches */ vN=normal; vV=cameraPosition-w; vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `varying vec3 vN,vV; uniform float uShield,uT; uniform sampler2D uMap; uniform vec3 uSun; void main(){ vec3 n=normalize(vN), v=normalize(vV); float f=pow(1.-abs(dot(n,v)),3.2), s=texture2D(uMap,vec2(atan(n.x,n.z)*.318,n.y*.4-uT*.05)).a; vec3 c=vec3(.22,.60,1.5)*f*(.55+.5*s)+vec3(1.)*pow(max(dot(reflect(-v,n),uSun),0.),50.)*.8; gl_FragColor=vec4(c*uShield,1.); }`, { blending: THREE.AdditiveBlending, side: THREE.FrontSide }), 965, 'shield');
  // Everything he wears hangs on his drawn body, not on the simulation: state.body is the world place of his hips bone, set after the chef has moved this frame. No lag.
  const LIMBS = ['head_end', 'Head', 'LeftHand', 'RightHand', 'LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'LeftForeArm', 'RightForeArm'], PAD = [.15, .29, .22, .22, .18, .18, .18, .18, .15, .15], centre = new THREE.Vector3(0, .9, 0), lp = new THREE.Vector3(); let limbs = null, size = 1.12;
  const wear = (dt, st) => {
    if (st.body) centre.copy(st.body); else centre.set(st.x, st.y + .9, -st.s);
    if (!limbs) { const c = group.parent?.getObjectByName('chef'); if (c?.getObjectByName('Hips')) limbs = LIMBS.map(n => c.getObjectByName(n)); }
    let need = 1.02; if (limbs) for (let i = 0; i < limbs.length; i++) if (limbs[i]) { const d = lp.setFromMatrixPosition(limbs[i].matrixWorld).distanceTo(centre) + PAD[i]; if (d > need) need = d; }
    need = Math.min(need, 1.7); size += (need - size) * (1 - Math.exp(-dt * 6)); if (size < need) size = need; // grows at once when he stretches, settles back gently
  };
  const lvl = { magnet: 0, slow: 0, dash: 0, multi: 0, fortune: 0, shield: 0 }; let em = 0, was = {};
  const on = (P, k) => { const p = P?.[k]; return !!(p && (p === true || p.on || p.t > 0 || typeof p === 'number' && p > 0)); };
  return { lvl, centre, get radius() { return size; }, update(dt, st, real) {
    let any = false; for (const k in lvl) { const to = on(st.powers, k) ? 1 : 0, p = st.powers?.[k], end = to && p.t > 0 && p.t < 1.2 ? .55 + .45 * Math.sin(real * 16) : 1; lvl[k] += (to * end - lvl[k]) * (1 - Math.exp(-dt * 9)); if (lvl[k] < .004) lvl[k] = 0; any = any || lvl[k] > 0; }
    u.uMag.value = lvl.magnet; u.uSlow.value = lvl.slow; u.uDash.value = lvl.dash; u.uMulti.value = lvl.multi; u.uFort.value = lvl.fortune; u.uShield.value = lvl.shield; shell.visible = lvl.shield > 0; ground.visible = any;
    wear(dt, st); u.uHeld.value.set(centre.x, centre.y, centre.z, size);
    em += dt; if (em > .045) { em = 0; const x = centre.x, y = Math.max(0, centre.y - .9), z = centre.z; if (lvl.dash > .3) { burst.fire('dash', x, y, z); burst.fire('dash', x, y, z); } if (st.action === 'slide') burst.fire('slide', x, y, z); const r = Math.random(); if (lvl.multi > .3 && r < .4) burst.fire('mote', x, y, z, 1.5, .75, .85); if (lvl.fortune > .3 && r > .5) burst.fire('mote', x, y, z, .6, 1.4, .6); if (lvl.magnet > .3 && r > .7) burst.fire('mote', x, y, z, .9, .5, 1.6); }
  } };
}

// ================================================================ stage 4: glow and steam worn by the chef (drawn by ride.js)
// Nothing here may lie over the path ahead. Every piece asks `open_()`: follow the sight line through it down to his path; if it lands more than 5 m
// before him the piece thins out, at 8 m it is gone. So the rule holds in every camera, whatever the numbers below are.
const OPEN = /* glsl */`
uniform vec4 uFeet; // x, height of the path he is on, z, his height above it
float open_(vec3 w){ float dy=cameraPosition.y-w.y; if(dy<.02) return 0.; vec3 g=cameraPosition+(w-cameraPosition)*((cameraPosition.y-uFeet.y)/dy); return 1.-smoothstep(5.,8.,uFeet.z-g.z); }`;
const NOISE = /* glsl */`float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`;

// A light on his edges, a soft halo behind him and a warm pool under him. add(r, g, b, k) any number of times a frame, then update().
export function buildGlow({ group, chef }) {
  const u = { uFeet: { value: new THREE.Vector4() }, uCol: { value: new THREE.Color() }, uK: { value: 0 }, uWipe: { value: -9 }, uAt: { value: new THREE.Vector3() }, uB: { value: 0 } }, parts = [], body = [];
  const skin = !chef.stub && chef.object?.getObjectByProperty?.('isSkinnedMesh', true);
  if (skin) { // his own meshes once more, a finger thicker, only the edges lit: the body, and the big things he carries (from behind he is mostly backpack)
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec3 vN,vV; varying float vH; ${OPEN}
#include <common>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
 transformed+=normalize(objectNormal)*.010;
#include <skinning_vertex>
 vec4 wp=modelMatrix*vec4(transformed,1.); vH=wp.y-uFeet.y-uFeet.w; vN=normalize(transformedNormal);
#include <project_vertex>
 vV=-mvPosition.xyz; }`, fragmentShader: `varying vec3 vN,vV; varying float vH; uniform vec3 uCol; uniform float uK,uWipe,uB; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); float e=pow(f,2.)*1.7+.07; float w=exp(-pow((vH-uWipe)/.13,2.)); vec3 c=uCol*e*uK+mix(uCol,vec3(1.4,1.3,1.1),.6)*w*(.5+1.6*f); gl_FragColor=vec4(c,1.); }` });
    const g = new THREE.SkinnedMesh(skin.geometry, m); g.name = 'alive_rim'; g.position.copy(skin.position); g.quaternion.copy(skin.quaternion); g.scale.copy(skin.scale); g.bind(skin.skeleton, skin.bindMatrix); g.frustumCulled = false; g.castShadow = g.receiveShadow = false; g.renderOrder = 930; skin.parent.add(g); parts.push(g); body.push(g);
    const big = []; chef.object.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o !== g && o.geometry?.attributes.normal) { o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.getWorldScale(new THREE.Vector3()).x; if (r > .12) big.push([r, o]); } }); big.sort((a, b) => b[0] - a[0]);
    for (const [, o] of big.slice(0, 9)) { const e = new THREE.Mesh(o.geometry, m); e.name = 'alive_rim'; e.frustumCulled = false; e.renderOrder = 930; o.add(e); parts.push(e); body.push(e); }
  }
  parts.push(mesh(group, quad(3.4, 3.4), fx(u, `varying vec2 vU; varying vec3 vW; uniform vec3 uAt; void main(){ vU=uv*2.-1.; vec4 mvPosition=viewMatrix*vec4(uAt,1.); mvPosition.xy+=position.xy; mvPosition.z-=.6; vW=uAt+(vec4(position.xy,0.,0.)*viewMatrix).xyz;
      #include <project_vertex>
    }`, `varying vec2 vU; varying vec3 vW; uniform vec3 uCol; uniform float uK; ${OPEN} void main(){ float r=length(vU); float a=pow(max(0.,1.-r),2.2)*uK*.30*open_(vW); if(a<.003)discard; gl_FragColor=vec4(uCol*a,1.); }`, { blending: THREE.AdditiveBlending }), 925, 'halo'));
  parts.push(mesh(group, quad(4, 4).rotateX(-Math.PI / 2), fx(u, `varying vec2 vU; ${OPEN} void main(){ vU=uv*2.-1.; vec4 mvPosition=viewMatrix*vec4(vec3(uFeet.x,uFeet.y+.05,uFeet.z)+position,1.);
      #include <project_vertex>
    }`, `varying vec2 vU; uniform vec3 uCol; uniform float uK; void main(){ float r=length(vU); float a=pow(max(0.,1.-r),1.8)*uK*.24; if(a<.003)discard; gl_FragColor=vec4(uCol*a,1.); }`, { blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 934, 'pool'));
  let r = 0, g = 0, b = 0, k = 0, wipe = -9; for (const p of parts) p.visible = false;
  return { u, feet: u.uFeet.value, at: u.uAt.value, parts, body, add(R, G, B, K) { r += R * K; g += G * K; b += B * K; k += K; }, wipe(h) { wipe = h; },
    update(warm) { const on = warm || k > .004 || wipe > -1; u.uK.value = Math.min(k, 2.2); if (k > 0) u.uCol.value.setRGB(r / k, g / k, b / k); u.uWipe.value = wipe; for (const p of parts) p.visible = on; r = g = b = k = 0; wipe = -9; } };
}

// Full Boil: two jets of steam from beside his head, blown back and down past his shoulders, and small broth bubbles. More of both, and hotter, with time.
export function buildBoil({ group, glow, burst, calm = () => false }) {
  const N = 44, u = { uFeet: glow.u.uFeet, uAt: { value: new THREE.Vector3() }, uB: { value: 0 }, uAmt: { value: 0 }, uHot: { value: 0 }, uVx: { value: 0 } };
  const R = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const steam = mesh(group, instanced(quad(), N, { aR: [4, (i, o) => { o[0] = R(i, 1); o[1] = (i % 32) / 32; o[2] = i % 2 ? 1 : -1; o[3] = i < 32 ? 0 : 1; }], aQ: [2, (i, o) => { o[0] = R(i, 2); o[1] = R(i, 3); }] }), fx(u, `
    attribute vec4 aR; attribute vec2 aQ; varying vec2 vU; varying float vA,vS,vR,vK; varying vec3 vW; uniform vec3 uAt; uniform float uB,uAmt,uHot,uVx; ${OPEN}
    void main(){ float len=mix(.62+.25*aQ.x,.45+.3*aQ.x,aR.w), k=fract(uB/len+aR.x), age=k*len; vU=uv*2.-1.; vS=aR.w; vR=aQ.y; vK=k; vec3 w=uAt; float s;
      if(aR.w<.5){ w+=vec3(aR.z*(.30+(.55+.35*aQ.y)*sqrt(k)),-.06+.16*aQ.x*sin(k*3.1)-.25*k,.05+1.15*k*k); s=(.10+.56*sqrt(k))*(.75+.45*uHot); vA=smoothstep(0.,.10,k)*pow(1.-k,1.2)*step(aR.y,uAmt)*(.42+.28*uHot); }
      else { float a=aQ.y*6.283; w=vec3(uAt.x+cos(a)*(.46+.2*aQ.x),uFeet.y+uFeet.w+.25+.95*k+.3*aQ.x,uAt.z+.12+abs(sin(a))*.35); s=(.035+.05*aQ.x)*(.5+.7*k); vA=smoothstep(0.,.15,k)*(1.-smoothstep(.86,.97,k))*step(aQ.x*.9,uHot+.25)*min(1.,uAmt*3.); s*=1.+.9*smoothstep(.86,.97,k); }
      w.x-=uVx*age*mix(.42,.12,aR.w); vW=w; float t=vR*6.28+age*(vR-.5)*2.4, c=cos(t), n=sin(t); vec4 mvPosition=viewMatrix*vec4(w,1.); mvPosition.xy+=mat2(c,n,-n,c)*position.xy*s*2.; vA*=smoothstep(.7,1.8,-mvPosition.z);
      #include <project_vertex>
    }`, `
    varying vec2 vU; varying float vA,vS,vR,vK; varying vec3 vW; uniform float uHot; uniform vec3 uSunCol,uSky; ${OPEN} ${NOISE}
    void main(){ if(vA<.004)discard; float r=length(vU), a; vec3 c;
      if(vS<.5){ float n=n1(vU*1.7+vR*37.)*.65+n1(vU*4.1-vR*19.)*.35; a=smoothstep(1.,.10,r+(.55-n)*.75)*vA; c=uSunCol*.62+uSky*.48; c=mix(vec3(max(.52,dot(c,vec3(.3,.6,.1)))),c,.3)*(.86+.22*n); /* steam is near white, by night too */ c=mix(c,vec3(1.75,.86,.26),(1.-smoothstep(0.,.30,vK))*(.25+.35*uHot)); a*=open_(vW); gl_FragColor=vec4(c*a,a); }
      else { float e=smoothstep(.62,.9,r)*smoothstep(1.,.92,r), g=exp(-pow(length(vU-vec2(-.35,.38))/.22,2.)); a=(e*.85+g+.16*step(r,.95))*vA*open_(vW); c=vec3(1.9,1.02,.30)*(.8+.5*uHot); gl_FragColor=vec4(c*a,a*.35); } }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }), 968, 'steam'); steam.visible = false;
  let amt = 0, hot = 0, was = false, lx = 0, vx = 0;
  return { mesh: steam, get level() { return amt; }, get heat() { return hot; },
    update(dt, st, boil, head, warm) {
      const on = !!boil?.on, t = on ? boil.t || 0 : 0; if (on !== was) { was = on; if (st.mode !== 'title') { if (on) burst('power', st.x, st.y + .9, st.s); else if (amt > .2) burst('puff', st.x, st.y + .5, st.s); } }
      amt += ((on ? .5 + .5 * Math.min(1, t / 30) : 0) - amt) * (1 - Math.exp(-dt * (on ? 3 : 7))); hot += ((on ? Math.min(1, t / 45) : 0) - hot) * (1 - Math.exp(-dt * 4)); if (!on && amt < .01) amt = hot = 0;
      const v = dt > 0 ? (st.x - lx) / dt : 0; lx = st.x; vx += (Math.max(-14, Math.min(14, v)) - vx) * (1 - Math.exp(-dt * 12)); steam.visible = warm || amt > 0; if (!steam.visible) return;
      u.uB.value += dt * (1 + .5 * hot); u.uAt.value.copy(head); u.uAmt.value = amt * (calm() ? .55 : 1); u.uHot.value = hot; u.uVx.value = vx;
      const beat = 1 + (calm() ? 0 : .16) * Math.sin(u.uB.value * (7 + 7 * hot)); glow.add(1.55 + .25 * hot, .52 + .42 * hot, .10 + .22 * hot, amt * (.55 + .75 * hot) * beat);
    },
    clear() { amt = hot = 0; was = false; steam.visible = false; } };
}
