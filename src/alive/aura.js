// Quiet signs of each power around the chef: a blue pot-lid bubble, violet rings drawing in, slow teal ripples, warm glow for the dash.
import * as THREE from 'three';
import { U, quad, fx, mesh } from './shared.js';
export function buildAura({ group, burst }) {
  const u = { uMag: { value: 0 }, uSlow: { value: 0 }, uDash: { value: 0 }, uMulti: { value: 0 }, uFort: { value: 0 }, uHeld: { value: new THREE.Vector4() }, uShield: { value: 0 } };
  const ground = mesh(group, quad(9, 9).rotateX(-Math.PI / 2), fx(u, `varying vec2 vU; varying vec3 vW; uniform vec4 uHeld; void main(){ vU=(uv*2.-1.)*4.5; vec3 w=vec3(uHeld.x,.045,uHeld.z)+position; vW=w; vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `
    varying vec2 vU; uniform float uT,uMag,uSlow,uDash,uMulti,uFort; uniform sampler2D uMap;
    float ring(float r,float at,float w){ return exp(-pow((r-at)/w,2.)); }
    void main(){ float r=length(vU), a=atan(vU.y,vU.x), br=.45+.9*texture2D(uMap,vec2(a*.318,.3+r*.03)).a; vec3 c=vec3(0.);
      float m=fract(uT*.9); c+=vec3(.55,.22,1.25)*uMag*br*(ring(r,2.6*(1.-m)+.5,.07)*m*(1.6-m)+ring(r,2.6*(1.-fract(m+.5))+.5,.07)*fract(m+.5)*(1.6-fract(m+.5)));
      float s=fract(uT*.35); c+=vec3(.10,.85,.78)*uSlow*br*(ring(r,4.2*s,.10+.1*s)*(1.-s)+ring(r,4.2*fract(s+.5),.16)*(1.-fract(s+.5)))*.9;
      c+=vec3(1.5,.50,.10)*uDash*exp(-r*r*1.1)*.55; c+=vec3(1.3,.40,.75)*uMulti*ring(r,.85+.05*sin(uT*3.),.05)*br*.6; c+=vec3(.35,1.05,.45)*uFort*ring(r,.95,.06)*br*.6; float q=max(c.r,max(c.g,c.b)); if(q<.003)discard; gl_FragColor=vec4(c,1.); }`, { blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 935, 'ground');
  const shell = mesh(group, new THREE.SphereGeometry(1.12, 40, 24), fx(u, `varying vec3 vN,vV; uniform vec4 uHeld; uniform float uT; void main(){ vec3 p=position; p*=1.+.012*sin(uT*3.+position.y*5.); vec3 w=uHeld.xyz+vec3(0.,.95*uHeld.w,0.)+p*vec3(1.,uHeld.w,1.); vN=normal; vV=cameraPosition-w; vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `varying vec3 vN,vV; uniform float uShield,uT; uniform sampler2D uMap; uniform vec3 uSun; void main(){ vec3 n=normalize(vN), v=normalize(vV); float f=pow(1.-abs(dot(n,v)),3.2), s=texture2D(uMap,vec2(atan(n.x,n.z)*.318,n.y*.4-uT*.05)).a; vec3 c=vec3(.22,.60,1.5)*f*(.55+.5*s)+vec3(1.)*pow(max(dot(reflect(-v,n),uSun),0.),50.)*.8; gl_FragColor=vec4(c*uShield,1.); }`, { blending: THREE.AdditiveBlending, side: THREE.FrontSide }), 965, 'shield');
  const lvl = { magnet: 0, slow: 0, dash: 0, multi: 0, fortune: 0, shield: 0 }; let em = 0, was = {};
  const on = (P, k) => { const p = P?.[k]; return !!(p && (p === true || p.on || p.t > 0 || typeof p === 'number' && p > 0)); };
  return { lvl, update(dt, st, real) {
    let any = false; for (const k in lvl) { const to = on(st.powers, k) ? 1 : 0, p = st.powers?.[k], end = to && p.t > 0 && p.t < 1.2 ? .55 + .45 * Math.sin(real * 16) : 1; lvl[k] += (to * end - lvl[k]) * (1 - Math.exp(-dt * 9)); if (lvl[k] < .004) lvl[k] = 0; any = any || lvl[k] > 0; }
    u.uMag.value = lvl.magnet; u.uSlow.value = lvl.slow; u.uDash.value = lvl.dash; u.uMulti.value = lvl.multi; u.uFort.value = lvl.fortune; u.uShield.value = lvl.shield; shell.visible = lvl.shield > 0; ground.visible = any;
    const low = st.action === 'slide' ? .62 : 1; u.uHeld.value.set(st.x, st.y, -st.s, u.uHeld.value.w + (low - u.uHeld.value.w) * (1 - Math.exp(-dt * 14)));
    em += dt; if (em > .045) { em = 0; const x = st.x, y = st.y, z = -st.s; if (lvl.dash > .3) { burst.fire('dash', x, y, z); burst.fire('dash', x, y, z); } if (st.action === 'slide') burst.fire('slide', x, y, z); const r = Math.random(); if (lvl.multi > .3 && r < .4) burst.fire('mote', x, y, z, 1.5, .75, .85); if (lvl.fortune > .3 && r > .5) burst.fire('mote', x, y, z, .6, 1.4, .6); if (lvl.magnet > .3 && r > .7) burst.fire('mote', x, y, z, .9, .5, 1.6); }
  } };
}
