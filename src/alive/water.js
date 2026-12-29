// The ravine stream: clear moving water between the stepping stones, foam at their edges, koi that slip aside as he comes. And steam from hot pans and the noodle cart.
import * as THREE from 'three';
import { U, HAZE, WIND, quad, instanced, fx, mesh, rng } from './shared.js';
export const WATER_Y = -0.2;
export function buildWater({ group, q }) {
  const low = q === 'low', R = rng(31), NT = 12, slots = Array.from({ length: NT }, () => new THREE.Vector2(1e4, 0)), S = { uSlots: { value: slots }, uShow: { value: 1 }, uFishY: { value: 0 }, uSpan: { value: new THREE.Vector2(1e9, -1e9) } };
  const g = new THREE.PlaneGeometry(24.6, 24, 4, 12).rotateX(-Math.PI / 2).translate(6.7, WATER_Y, -12) /* wide on the right, where side stretches are open; banks hide it elsewhere */, wet = mesh(group, instanced(g, NT, { aI: [1, (i, o) => { o[0] = i; }] }), fx(S, `
    attribute float aI; uniform vec2 uSlots[${NT}]; varying vec3 vW; varying float vD;
    void main(){ vec3 w=position; w.z-=uSlots[int(aI)].x; w.y+=uSlots[int(aI)].y; vW=w; vec4 mvPosition=viewMatrix*vec4(w,1.); vD=-mvPosition.z;
      #include <project_vertex>
    }`, `
    varying vec3 vW; varying float vD; uniform sampler2D uMap; uniform float uT,uNight,uShow; ${HAZE} uniform vec4 uChef; uniform vec3 uZen;
    void main(){ vec2 p=vW.xz; vec2 f=vec2(0.,-uT*1.25); // runs towards him
      float a=texture2D(uMap,(p+f)*vec2(.31,.11)).r, b=texture2D(uMap,(p+f*1.35)*vec2(.62,.21)+a*.12).a, c1=texture2D(uMap,(p+f*.8)*vec2(1.2,.40)).a;
      vec3 V=normalize(cameraPosition-vW), N=normalize(vec3((a-.5)*.55+(b-.5)*.5,1.,(b-.5)*.45+(c1-.5)*.4)); float fr=.06+.94*pow(1.-max(dot(V,N),0.),4.);
      float open_=smoothstep(5.8,6.8,p.x), sh=smoothstep(4.95,5.5,abs(p.x))*(1.-open_), lane=abs(abs(p.x)-1.5); // shallow at the banks, narrow between the stones
      vec3 deep=mix(vec3(.03,.20,.20),vec3(.06,.10,.24),uNight), pale=mix(vec3(.22,.55,.46),vec3(.18,.26,.50),uNight); vec3 c=mix(deep,pale,.35*a+.45*sh)*(uSky*.6+uSunCol*.6);
      float ca=pow(1.-abs(b-c1)*2.2,9.); c+=uSunCol*pale*ca*.35; c=mix(c,mix(uSky*.85,uZen*.8,.45)+uGlow*.08,fr*.6);
      c+=uSunCol*pow(max(dot(reflect(-V,N),uSun),0.),240.)*1.5*smoothstep(.45,.75,c1);
      float edge=smoothstep(.10,.34,lane)*step(abs(p.x),2.4)+smoothstep(4.62,4.40,abs(p.x))*step(2.6,abs(p.x))+smoothstep(5.0,5.25,abs(p.x))*(1.-open_); float foam=smoothstep(.64,.86,b*.55+c1*.45+edge*.13)*(.12+.88*edge)*.8; c=mix(c,vec3(dot(uSky*.55+uSunCol*.5,vec3(.33)))*vec3(.92,1.,.98),foam*.8);
      float w=length(p-uChef.xy*vec2(1.,0.)-vec2(0.,uChef.z)); float al=clamp(.48+fr*.4+foam*.5-sh*.25,0.,.96); al*=uShow; float hz; c=lit(c,vD,-V,hz); gl_FragColor=vec4(c,al); }`), 910, 'stream');

  // koi: a bent body in the shader, patches painted by noise
  const koi = new THREE.BufferGeometry(), P = [], I = [], T = []; const ring = 8, seg = 12;
  for (let i = 0; i <= seg; i++) { const t = i / seg, r = .5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .90 + .06)), .75) * (1 - .55 * t) + .02; for (let j = 0; j < ring; j++) { const a = j / ring * Math.PI * 2; P.push(Math.cos(a) * r * .34, Math.sin(a) * r * .40, t - .4); T.push(t, a); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring; I.push(a, a + ring, b, b, a + ring, b + ring); }
  const fin = (pts, t) => { const b = P.length / 3; for (const p of pts) { P.push(...p); T.push(t, 9); } for (let i = 1; i < pts.length - 1; i++) I.push(b, b + i, b + i + 1); };
  fin([[0, .02, .54], [-.17, .01, .86], [-.02, .015, .74], [.17, .01, .86]], 1); for (const s of [-1, 1]) fin([[s * .10, 0, -.18], [s * .32, -.01, .02], [s * .26, -.01, .10], [s * .09, 0, -.04]], .25);
  koi.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); koi.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); koi.setIndex(I);
  const lanes = [-4.85, -1.5, 1.5, 4.85], fish = mesh(group, instanced(koi, low ? 10 : 22, { aP: [4, (i, o) => { o[0] = lanes[i % 4]; o[1] = R() * 46; o[2] = .55 + R() * .35; o[3] = R(); }] }), fx(S, `
    uniform float uFishY; uniform vec2 uSpan; attribute vec4 aP; attribute vec2 aT; varying vec2 vT; varying vec3 vL; varying float vR,vD,vUp; uniform float uT; uniform vec4 uChef;
    void main(){ float r=aP.w, z=uChef.z+5.-mod(uChef.z+5.-aP.y-uT*(.35+.5*r),46.); float ph=uT*(6.+3.*r)+r*40.; float near=smoothstep(4.5,.5,length(vec2(aP.x-uChef.x,z-uChef.z+1.5)));
      vec3 p=position*aP.z; p.x+=sin(ph-aT.x*3.6)*.10*aT.x*aP.z*(1.+near); vec3 c=vec3(aP.x+sin(uT*.35+r*30.)*(abs(aP.x)>3.?.22:.05)+near*sign(aP.x-uChef.x)*.15,${(WATER_Y - 0.045).toFixed(3)}-.05*r,z); float h=cos(uT*.35+r*30.)*.10; p.xz=mat2(cos(h),sin(h),-sin(h),cos(h))*p.xz;
      vec3 w=c+p; w.y+=uFishY; if(-z<uSpan.x+.6||-z>uSpan.y-.6){ gl_Position=vec4(2.,2.,2.,1.); return; } vT=aT; vL=position; vR=r; vUp=position.y; vec4 mvPosition=viewMatrix*vec4(w,1.); vD=-mvPosition.z;
      #include <project_vertex>
    }`, `
    varying vec2 vT; varying vec3 vL; varying float vR,vD,vUp; uniform sampler2D uMap; ${HAZE}
    void main(){ float n=texture2D(uMap,vL.xz*vec2(.55,.32)+vR*9.).r; vec3 wh=vec3(1.,.96,.90), re=vec3(1.,.22,.05), go=vec3(1.,.62,.10), bk=vec3(.05,.05,.08); vec3 a=vR<.55?re:vR<.8?go:bk; vec3 c=mix(wh,a,smoothstep(.50,.56,n)); if(vR<.3) c=mix(c,bk,smoothstep(.66,.70,texture2D(uMap,vL.xz*.9+vR*3.).a)); if(vT.y>8.) c=mix(c,wh,.35);
      c*=uSunCol*(.65+1.1*max(vUp*3.,0.))+uSky*.5; float f; c=lit(c,vD,vec3(0.),f); gl_FragColor=vec4(c,1.); }`, { transparent: false, depthWrite: true }), 6, 'koi');

  // steam. Up to six hot things at once, each a rising curl
  const NE = 6, em = Array.from({ length: NE }, () => new THREE.Vector4(0, -99, 0, 0)), puffs = low ? 5 : 9;
  mesh(group, instanced(quad(), NE * puffs, { aP: [3, (i, o) => { o[0] = i % NE; o[1] = R(); o[2] = R(); }] }), fx({ uEm: { value: em } }, `
    attribute vec3 aP; varying vec2 vU; varying float vA,vR; uniform vec4 uEm[${NE}]; ${WIND}
    void main(){ vec4 e=uEm[int(aP.x)]; if(e.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } float k=fract(uT*(.42+.16*aP.z)+aP.y); float ct=step(1.4,e.y); vec3 w=e.xyz+vec3(0.,ct*k*.9,ct*k*.45)+vec3((aP.y-.5)*.8*e.w,k*(1.25+.6*aP.z),(aP.z-.5)*.5)+windAt(e.xyz)*k*k*.28; w.x+=sin(k*6.+aP.y*20.+uT)*.10*k;
      float a=aP.z*6.28+k*1.2, s=(.34+1.0*k)*(.6+.5*e.w); vec4 mvPosition=viewMatrix*vec4(w,1.); mvPosition.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s; vU=uv*2.-1.; vR=aP.y; vA=smoothstep(0.,.18,k)*(1.-smoothstep(.45,1.,k))*min(1.,e.w);
      #include <project_vertex>
    }`, `
    varying vec2 vU; varying float vA,vR; uniform sampler2D uMap; uniform float uT; ${HAZE}
    void main(){ float n=texture2D(uMap,vU*.17+vec2(vR*5.,-uT*.05)).r; float a=smoothstep(1.,.1,length(vU)+(.5-n)*.8)*vA*.62; if(a<.004)discard; gl_FragColor=vec4(uSky*.75+uSunCol*.6,a); }`), 950, 'steam');
  let ne = 0; const STEAM = { pan_hot: [0, .88, .8], cart_noodle: [-.55, 1.5, 1.05] };
  return {
    update(dt, st, lv) {
      let k = 0, any = false, a = 1e9, b = -1e9; const y = lv.y; S.uShow.value = lv.show; S.uFishY.value = y; const T = st.tiles; if (T) for (let i = 0; i < T.length && k < NT; i++) if (T[i].kind === 'tile_ravine_a' || T[i].kind === 'tile_ravine_b') { slots[k].y = y; slots[k++].x = T[i].s; a = Math.min(a, T[i].s); b = Math.max(b, T[i].s + 24); } any = k > 0 && lv.show > 0; S.uSpan.value.set(a, b); for (; k < NT; k++) slots[k].x = 1e4; wet.visible = fish.visible = any;
      ne = 0; const O = st.obstacles; if (O) for (let i = 0; i < O.length && ne < NE; i++) { const o = O[i], h = STEAM[o.kind]; if (!h) continue; const d = o.s - st.s; if (d < -5 || d > 62) continue; const e = em[ne++], x = o.x !== undefined ? o.x : o.lane * 3; e.set(x + h[0], h[1], -o.s + (o.kind === 'pan_hot' ? 0 : 1.0 /* over the counter's front edge, clear of the awning */), h[2] * (o.fade === undefined ? 1 : o.fade)); } for (let i = ne; i < NE; i++) em[i].w = 0;
    },
  };
}
