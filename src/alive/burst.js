// Every short effect in one pool and one draw call: dust, coin glints, gold for a death, petals, close-call strokes, shield shards, purge salt.
// Pieces are written once when they are born; the shader flies them.
import * as THREE from 'three';
import { U, HAZE, quad, instanced, fx, mesh, rng } from './shared.js';
const SOFT = 0, GLINT = 1, PETAL = 2, STROKE = 3, FLECK = 4, RING = 5;
export function buildBurst({ group, q }) {
  const N = q === 'low' ? 420 : 900, R = rng(99), g = instanced(quad(), N), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const aP = at('aP', 4), aV = at('aV', 4), aC = at('aC', 4), aS = at('aS', 4), all = [aP, aV, aC, aS]; for (let i = 0; i < N; i++) aP.array[i * 4 + 3] = -1e4; // aP xyz birth | aV xyz drag | aC rgb glow | aS size life shape gravity
  mesh(group, g, fx({}, `
    attribute vec4 aP,aV,aC,aS; varying vec2 vU; varying float vA,vK,vG,vR; varying vec3 vC; uniform float uT; uniform vec4 uChef;
    void main(){ float t=uT-aP.w, k=t/aS.y; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      float d=max(aV.w,.01), e=(1.-exp(-d*t))/d; vec3 w=aP.xyz+aV.xyz*e-vec3(0.,.5*aS.w*t*t,0.); w.y=max(w.y,.03); vK=aS.z; vC=aC.rgb; vG=aC.w; vU=uv*2.-1.; vR=fract(aP.w*91.7+aP.x*17.3); vec4 mvPosition;
      if(vK>4.5){ w=aP.xyz+vec3(position.x,0.,position.y)*aS.x*(.15+e); vA=(1.-k)*(1.-k); mvPosition=viewMatrix*vec4(w,1.); }
      else if(vK>2.5&&vK<3.5){ vec3 dir=normalize(aV.xyz+1e-4), sd=normalize(cross(dir,cameraPosition-w)); w+=dir*position.y*aS.x*26.*(.3+.7*smoothstep(0.,.25,k))+sd*position.x*aS.x*.62; vA=smoothstep(0.,.12,k)*(1.-smoothstep(.45,1.,k)); mvPosition=viewMatrix*vec4(w,1.); }
      else { float s=aS.x, a=vR*6.28+t*(vK>1.5?7.*(vR-.5):.6); if(vK<.5){ s*=1.+2.2*sqrt(k); vA=smoothstep(0.,.08,k)*pow(1.-k,1.5); } else if(vK<1.5){ s*=(.5+.5*sin(t*22.+vR*40.))*(1.-k*.6)+.25; vA=1.-smoothstep(.6,1.,k); a=0.; } else vA=1.-smoothstep(.7,1.,k);
        vec2 p=position.xy*s; if(vK>1.5) p.x*=.35+.65*abs(sin(t*(5.+4.*vR)+vR*20.)); float c=cos(a), n=sin(a); mvPosition=viewMatrix*vec4(w,1.); mvPosition.xy+=mat2(c,n,-n,c)*p; }
      #include <project_vertex>
    }`, `
    varying vec2 vU; varying float vA,vK,vG,vR; varying vec3 vC; uniform sampler2D uMap; uniform float uT; ${HAZE}
    void main(){ float r=length(vU), a; vec3 c=vC;
      if(vK<.5){ float n=texture2D(uMap,vU*.16+vR*7.).r; a=smoothstep(1.,.15,r+(.5-n)*.7)*.55; c*=uSunCol*(.62+.35*vU.y+.2*n)+uSky*.42; }
      else if(vK<1.5){ float s=max(0.,1.-r), x=max(0.,1.-abs(vU.x)*9.)*s, y=max(0.,1.-abs(vU.y)*9.)*s; a=clamp(x+y+s*s*s*.9,0.,1.); c*=1.+1.6*s; }
      else if(vK<2.5){ vec2 p=vU; p.x*=1.+.35*p.y; a=smoothstep(1.,.86,length(p*vec2(1.35,1.))); c*=uSunCol*.8+uSky*.45; }
      else if(vK<3.5){ float w=1.-abs(vU.y); float n=texture2D(uMap,vec2(vU.x*.35+vR*5.,vU.y*.10+vR)).a; float e=sqrt(max(0.,1.-vU.y*vU.y))*(.62+.38*vU.y); a=smoothstep(e,e*.55,abs(vU.x))*smoothstep(.20,.50,n+w*.35)*smoothstep(0.,.25,w); } // a dry brush stroke
      else if(vK<4.5){ a=step(abs(vU.x)+abs(vU.y)*.8,.8); c*=.75+.9*step(0.,vU.x+vU.y*.4); }
      else { a=smoothstep(.60,.90,r)*smoothstep(1.,.93,r); a*=.55+.6*texture2D(uMap,vec2(atan(vU.y,vU.x)*.32,vR)).a; }
      a*=vA; if(a<.004)discard; gl_FragColor=vec4(c*a,a*(1.-vG)); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }), 970, 'burst');
  let head = 0, lo = N, hi = -1; const put = (x, y, z, vx, vy, vz, drag, r, gr, b, glow, size, life, shape, grav, delay = 0) => {
    const i = head * 4; aP.array[i] = x; aP.array[i + 1] = y; aP.array[i + 2] = z; aP.array[i + 3] = U.uT.value + delay; aV.array[i] = vx; aV.array[i + 1] = vy; aV.array[i + 2] = vz; aV.array[i + 3] = drag; aC.array[i] = r; aC.array[i + 1] = gr; aC.array[i + 2] = b; aC.array[i + 3] = glow; aS.array[i] = size; aS.array[i + 1] = life; aS.array[i + 2] = shape; aS.array[i + 3] = grav;
    if (head < lo) lo = head; if (head > hi) hi = head; head = (head + 1) % N; };
  const n = k => q === 'low' ? Math.ceil(k * .5) : k, r = () => R() * 2 - 1, P = { v: 0 }; // P.v: his speed, so things thrown off him travel with him
  const fxs = {
    dust(x, y, z, k = 1) { for (let i = n(12 * k); i--;) { const a = R() * 6.28, s = 1.2 + R() * 1.6; put(x + Math.cos(a) * .2, .08 + R() * .08, z + Math.sin(a) * .2, Math.cos(a) * s, .3 + R() * .7, Math.sin(a) * s * .7 - P.v * .55, 3.2, .92, .84, .74, 0, .26 + R() * .2, .55 + R() * .35, SOFT, -.2); } },
    slide(x, y, z) { for (let i = 0; i < 2; i++) put(x + r() * .3, .06, z + .3, r() * .9 + (i ? .8 : -.8), .5 + R() * .5, -P.v * .35, 3, .92, .84, .74, 0, .2 + R() * .16, .5 + R() * .25, SOFT, -.2); if (R() < .5) put(x + r() * .25, .05, z + .2, r() * 2, 1.4 + R(), -P.v * .5, 1, 1, .72, .30, .6, .05, .35, GLINT, 6); },
    coin(x, y, z) { for (let i = n(7); i--;) { const a = R() * 6.28, s = 1.2 + R() * 1.7; put(x, y, z, Math.cos(a) * s, Math.sin(a) * s + .8, -P.v * .9, 2.2, 1.7, 1.15, .36, .85, .12 + R() * .12, .32 + R() * .22, GLINT, 3); } put(x, y, z, 0, 0, -P.v, .01, 1.5, 1.1, .5, 1, .62, .2, GLINT, 0); },
    gold(x, y, z) { put(x, .06, z, 1, 0, 0, 1.6, 1.7, 1.05, .30, .7, 5.2, .75, RING, 0); for (let i = n(80); i--;) { const a = R() * 6.28, u = r(), h = Math.sqrt(1 - u * u), s = 2.4 + R() * 5; put(x, y, z, Math.cos(a) * h * s, Math.abs(u) * s * .9 + 1, Math.sin(a) * h * s * .8 - P.v * .3, 2.1, 1.75, 1.05 + R() * .3, .28, .55, .035 + R() * .07, .8 + R() * .9, R() < .7 ? FLECK : GLINT, 4.5); } for (let i = n(16); i--;) { const a = R() * 6.28, s = 5 + R() * 4; put(x, y, z, Math.cos(a) * s, Math.sin(a) * s * .8 + 1, 0, 3.4, 1.7, 1.02, .30, .6, .07 + R() * .04, .42 + R() * .2, STROKE, 0); } },
    petals(x, y, z) { const s_ = U.uSeason.value, c = s_ < .5 ? [1, .68, .76] : s_ < 1.5 ? [.50, .80, .26] : s_ < 2.5 ? [.95, .30, .10] : [.95, .97, 1]; for (let i = n(70); i--;) { const a = R() * 6.28, s = 2 + R() * 4.5, b = .8 + R() * .35; put(x + Math.cos(a) * .4, y - .4 + R() * 1.2, z + Math.sin(a) * .4, Math.cos(a) * s, 1.5 + R() * 3.4, Math.sin(a) * s - P.v * .7, 1.5, c[0] * b, c[1] * b, c[2] * b, 0, .13 + R() * .10, 1.3 + R() * 1.1, PETAL, 1.9); } },
    near(x, y, z) { for (let i = n(12); i--;) { const s_ = R() < .5 ? -1 : 1; put(x + s_ * (.55 + R() * .8), y + r() * .75, z - 2.5 - R() * 3.5, 0, 0, 1.2 + R() * 2, .4, 1.25, 1.18, 1.0, .5, .075 + R() * .06, .30 + R() * .16, STROKE, 0, R() * .05); } },
    dash(x, y, z) { put(x + r() * .8, .25 + R() * 1.7, z + .4, 0, 0, .8, .5, 1.6, .55 + R() * .3, .14, .7, .06 + R() * .05, .26 + R() * .1, STROKE, 0); },
    power(x, y, z) { put(x, .06, z, 1, 0, 0, 2.6, 1.4, 1.3, 1.0, .8, 4.4, .5, RING, 0); for (let i = n(22); i--;) { const a = i / 22 * 6.28; put(x + Math.cos(a) * .7, .2, z + Math.sin(a) * .7, -Math.sin(a) * 1.4, 2.2 + R() * 1.6, Math.cos(a) * 1.4 - P.v * .95, 1.4, 1.5, 1.35, .9, .85, .10 + R() * .1, .5 + R() * .35, GLINT, 0); } },
    shield(x, y, z) { put(x, .06, z, 1, 0, 0, 2, .45, .8, 1.7, .7, 4.4, .5, RING, 0); for (let i = n(34); i--;) { const a = R() * 6.28, u = r(), h = Math.sqrt(1 - u * u), s = 2 + R() * 3.5; put(x + Math.cos(a) * h * .8, y + u * .9, z + Math.sin(a) * h * .8, Math.cos(a) * h * s, u * s + 1, Math.sin(a) * h * s - P.v * .5, 1.8, .55, .95, 1.7, .5, .06 + R() * .09, .6 + R() * .5, FLECK, 5); } },
    purge(x, y, z) { put(x, .07, z - 2, 1, 0, 0, 1.1, .85, 1.1, 1.5, .75, 13, .85, RING, 0); for (let i = n(46); i--;) { const a = -Math.PI * R(), s = 5 + R() * 9; put(x, .5, z, Math.cos(a) * s * .7, .8 + R() * 2.6, Math.sin(a) * s - P.v, 1.3, 1.15, 1.25, 1.4, .4, .035 + R() * .05, .7 + R() * .5, FLECK, 4); } },
    ink(x, y, z) { put(x, .08, z, 1, 0, 0, 1.6, .03, .02, .05, 0, 2.8, .5, RING, 0); for (let i = n(26); i--;) { const a = R() * 6.28, s = 1.5 + R() * 4; put(x + Math.cos(a) * .3, y + r() * .5, z + Math.sin(a) * .2, Math.cos(a) * s, 1 + R() * 3.4, Math.sin(a) * s * .7 - P.v * .3, 1.4, .035, .025, .05, 0, .06 + R() * .13, .55 + R() * .5, FLECK, 8); } for (let i = n(8); i--;) put(x + r() * .5, y + r() * .5, z, r() * 1.6, .6 + R() * 1.4, -P.v * .2, 2.4, .05, .04, .08, 0, .5 + R() * .35, .5 + R() * .3, SOFT, -.2); },
    mote(x, y, z, cr, cg, cb) { const a = R() * 6.28; put(x + Math.cos(a) * .75, .15 + R() * 1.5, z + Math.sin(a) * .75, -Math.sin(a) * .9, .8 + R() * .5, Math.cos(a) * .9 - P.v * .96, .3, cr, cg, cb, .85, .09 + R() * .07, .45 + R() * .3, GLINT, 0); },
    splat(x, y, z, snow) { const c = snow ? [1, 1.04, 1.1] : [1.25, .40, .06]; put(x, y + .07, z, 1, 0, 0, 1.6, c[0], c[1], c[2], .2, 2.6, .4, RING, 0); for (let i = n(26); i--;) { const a = R() * 6.28, s = 1.4 + R() * 2.6; put(x, y + .1, z, Math.cos(a) * s, 1.4 + R() * 2.6, Math.sin(a) * s, .9, c[0], c[1] * (.8 + R() * .5), c[2], .1, .05 + R() * .07, .4 + R() * .3, FLECK, 9); } },
    thud(x, y, z) { put(x, y + .06, z, 1, 0, 0, 1.4, 1, .86, .62, .2, 3.4, .45, RING, 0); for (let i = n(22); i--;) { const a = R() * 6.28, s = 1.6 + R() * 2.2; put(x + Math.cos(a) * .5, y + .12, z + Math.sin(a) * .3, Math.cos(a) * s, .5 + R() * 1.1, Math.sin(a) * s * .7, 2.8, .92, .82, .68, 0, .30 + R() * .22, .55 + R() * .35, SOFT, -.2); } }, // something heavy lands
    puff(x, y, z) { for (let i = n(20); i--;) { const a = R() * 6.28, s = .8 + R() * 1.4; put(x + Math.cos(a) * .5, y + .2 + R() * .3, z + Math.sin(a) * .4, Math.cos(a) * s, .8 + R() * 1.8, Math.sin(a) * s * .6, 2.2, 1.02, .93, .78, .05, .48 + R() * .34, .8 + R() * .5, SOFT, -.5); } }, // look over here: a far character winds up
    splash(x, y, z) { for (let i = n(16); i--;) { const a = R() * 6.28, s = .8 + R() * 1.8; put(x, -.1, z, Math.cos(a) * s, 1.8 + R() * 2.2, Math.sin(a) * s - P.v * .5, .8, .85, .97, 1.05, .15, .05 + R() * .05, .45 + R() * .3, FLECK, 9); } put(x, -.12, z, 1, 0, 0, 2, .8, .9, .95, .3, 2.4, .7, RING, 0); },
  };
  return { fire(kind, x, y, z, a, b, c) { (fxs[kind] || fxs.power)(x, y, z, a, b, c); }, speed: P, has: k => k in fxs,
    flush() { if (hi < 0) return; for (const a of all) { a.clearUpdateRanges(); a.addUpdateRange(lo * 4, (hi - lo + 1) * 4); a.needsUpdate = true; } lo = N; hi = -1; }, pool: N };
}
