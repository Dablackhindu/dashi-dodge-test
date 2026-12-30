// What falls: blossom petals, green leaves, red maple leaves, snow. In the air they part round the chef and whirl in his wake;
// on the path they lie in drifts and are kicked up where his feet went. All worked out in the shader, no memory needed.
import * as THREE from 'three';
import { U, PAST, WIND, HAZE, rng, instanced, fx, mesh, canvasTexture } from './shared.js';
const CELL = 256;
function atlas() { // four shapes side by side: petal, leaf, maple leaf, snowflake
  return canvasTexture(CELL * 4, CELL, g => {
    const at = i => { g.setTransform(1, 0, 0, 1, CELL * (i + .5), CELL / 2); };
    at(0); let G = g.createLinearGradient(0, -110, 0, 110); G.addColorStop(0, '#fff3f4'); G.addColorStop(.55, '#ffcfd8'); G.addColorStop(1, '#f58ba6'); g.fillStyle = G; g.beginPath(); g.moveTo(0, 108); g.bezierCurveTo(-62, 66, -100, -40, -46, -104); g.quadraticCurveTo(-18, -104, 0, -74); g.quadraticCurveTo(18, -104, 46, -104); g.bezierCurveTo(100, -40, 62, 66, 0, 108); g.fill(); g.strokeStyle = 'rgba(240,120,150,.35)'; g.lineWidth = 3; for (const a of [-.32, -.12, .12, .32]) { g.beginPath(); g.moveTo(0, 96); g.quadraticCurveTo(a * 170, 10, a * 150, -76); g.stroke(); }
    at(1); G = g.createLinearGradient(-60, -100, 60, 100); G.addColorStop(0, '#a8d94a'); G.addColorStop(1, '#3f9a36'); g.fillStyle = G; g.beginPath(); g.moveTo(0, -116); g.bezierCurveTo(70, -66, 66, 34, 0, 104); g.bezierCurveTo(-66, 34, -70, -66, 0, -116); g.fill(); g.strokeStyle = 'rgba(230,255,190,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -104); g.lineTo(0, 116); g.stroke(); g.lineWidth = 2; for (let i = -3; i < 4; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, i * 24 + 8); g.lineTo(s * 40, i * 24 - 18); g.stroke(); }
    at(2); g.translate(0, 26); const tip = [[-90, 34], [-58, 86], [-28, 112], [28, 112], [58, 86], [90, 34]]; g.fillStyle = '#e2401c'; g.beginPath(); // seven-fingered maple
    const F = 7; for (let i = 0; i < F; i++) { const a = -Math.PI / 2 + (i - 3) * .62, l = [66, 92, 112, 122, 112, 92, 66][i], w = .20, x = (r, t) => Math.cos(t) * r, y = (r, t) => Math.sin(t) * r; if (!i) g.moveTo(x(26, a - .5), y(26, a - .5)); else g.lineTo(x(34, a - .31), y(34, a - .31)); g.quadraticCurveTo(x(l * .66, a - w), y(l * .66, a - w), x(l, a), y(l, a)); g.quadraticCurveTo(x(l * .66, a + w), y(l * .66, a + w), x(34, a + .31), y(34, a + .31)); } g.lineTo(0, 14); g.closePath(); G = g.createRadialGradient(0, 0, 6, 0, 0, 120); G.addColorStop(0, '#ff9a2c'); G.addColorStop(.5, '#ee4a1e'); G.addColorStop(1, '#c81e18'); g.fillStyle = G; g.fill(); g.strokeStyle = '#a3261a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(4, 50, -8, 88); g.stroke();
    at(3); G = g.createRadialGradient(0, 0, 0, 0, 0, 104); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.45, 'rgba(255,255,255,.95)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.fill();
  });
}
const KIND = /* glsl */`
uniform float uSeason,uChill; // each piece turns to the next season at its own moment, so the change sweeps through softly
float kindOf(float r){ float s=clamp(uSeason,0.,3.), i=floor(s); return fract(r*5.31+.13)<uChill?3.:min(i+step(r*.96+.02,s-i),3.); }`;
const PASTG = /* glsl */`
uniform float uSide; uniform vec4 uChef; uniform vec2 uPast[${PAST}];
vec2 pastAt(float b){ float f=clamp(b,0.,${PAST - 1}.-.001); int i=int(f); return mix(uPast[i],uPast[min(i+1,${PAST - 1})],fract(f)); }`;
const FRAG = /* glsl */`
varying vec2 vU; varying float vA,vL,vK,vD; varying vec3 vV; uniform sampler2D uAtlas; uniform float uNight; uniform vec3 uStrange; ${HAZE}
void main(){ vec4 t=texture2D(uAtlas,vec2((vU.x+vK)*.25,vU.y)); float snow=step(2.5,vK), a=mix(smoothstep(.35,.6,t.a),t.a,snow)*vA; if(a<.01)discard;
  vec3 light=uSunCol*(.30+.95*vL)+uSky*.46; vec3 sc=(uSunCol*.45+uSky*.80)*mix(1.05,1.7,uNight); sc=mix(sc,vec3(dot(sc,vec3(.33))),.55); vec3 c=mix(t.rgb*light*1.12,sc,snow)*uStrange; c+=t.rgb*t.rgb*uGlow*pow(max(dot(vV,uSun),0.),5.)*.75*(1.-snow); // lit from behind
  float f; c=lit(c,vD,vV,f); gl_FragColor=vec4(c,a); }`;
export function buildDrift({ group, q }) {
  const low = q === 'low', R = rng(12), tex = atlas(), A = { uAtlas: { value: tex } };
  const petal = new THREE.PlaneGeometry(1, 1, 2, 3); for (let i = 0, P = petal.attributes.position; i < P.count; i++) P.setZ(i, P.getX(i) ** 2 * .9 - P.getY(i) ** 2 * .5);
  const flat = new THREE.PlaneGeometry(1, 1, 1, 2); for (let i = 0, P = flat.attributes.position; i < P.count; i++) P.setZ(i, P.getX(i) ** 2 * .35 + P.getY(i) ** 2 * .3);
  const uv0 = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, .02 + u.getX(i) * .96); return g; }; uv0(petal); uv0(flat);

  // in the air. A box of air travels with him; the pieces themselves stay where the wind takes them.
  mesh(group, instanced(petal, low ? 420 : 1300, { aP: [4, (i, o) => { o[0] = R() * 30; o[1] = R() * 13; o[2] = R() * 56; o[3] = R(); }] }), fx({ ...A, uFast: { value: 0 } }, `
    attribute vec4 aP; varying vec2 vU; varying float vA,vL,vK,vD; varying vec3 vV; uniform vec3 uSun; ${WIND}${KIND}${PASTG}
    void main(){ float r=aP.w, k=kindOf(fract(r*7.13)), sn=step(2.5,k), ph=uT*(1.4+r)+r*47.; vec3 box=vec3(30.,13.,56.);
      vec3 p=aP.xyz+vec3(-uT*(.75+.5*r),-uT*mix(.62+.5*r,1.0+.5*r,sn),uT*.35)+vec3(sin(ph*.7),.18*sin(ph*1.4),cos(ph*.6))*mix(.42,.14,sn); p.x-=uGust*1.5;
      vec3 c=vec3(-3.*uSide,box.y*.5-.4,uChef.z-mix(20.,6.,uSide)), d=mod(p-c+box*.5,box)-box*.5, w=c+d; vec3 e=1.-smoothstep(vec3(.42),vec3(.5),abs(d)/box); vA=e.x*e.z*smoothstep(-.1,.5,w.y)*smoothstep(12.6,11.,w.y);
      w+=windAt(w)*vec3(.35,.5,.3);
      // round him: pushed aside in front, thrown up and whirled behind
      float b=w.z-uChef.z; vec2 h=pastAt(b); vec3 rel=w-vec3(b>0.?h.x:uChef.x,b>0.?h.y+.9:uChef.y+.9,0.); float l=length(rel.xy), sp=uChef.w/11.;
      float in_=smoothstep(2.1,.2,l), fr=in_*smoothstep(-2.6,-.1,b)*(1.-smoothstep(-.1,1.2,b)), wk=in_*smoothstep(-.4,1.4,b)*(1.-smoothstep(3.,8.,b))*sp; vec2 out_=rel.xy/max(l,.25);
      w.xy+=out_*(fr*1.0+wk*.8)*(.5+sp*.5); float an=b*1.7-uT*5.+r*6.28; w+=vec3(cos(an),.45+.5*sin(an*1.3),.7)*wk*.55; w.y=max(w.y,.05);
      float a1=ph*.9+wk*6.*r, a2=r*40.+uT*(.7+r)+wk*4., a3=.9*sin(ph*.8); mat3 A=mat3(cos(a2),0.,-sin(a2),0.,1.,0.,sin(a2),0.,cos(a2)), B=mat3(1.,0.,0.,0.,cos(a1),sin(a1),0.,-sin(a1),cos(a1)), C=mat3(cos(a3),sin(a3),0.,-sin(a3),cos(a3),0.,0.,0.,1.); mat3 M=A*C*B;
      float sz=(k<.5?.115:k<1.5?.15:k<2.5?.20:.115)*(.75+.6*fract(r*13.)); vec4 mvPosition=viewMatrix*vec4(w,1.);
      if(sn>.5) mvPosition.xy+=position.xy*sz; else mvPosition=viewMatrix*vec4(w+M*(position*sz),1.);
      vec3 n=M*normalize(vec3(-position.x*1.6,position.y,1.)); vL=sn>.5?1.:abs(dot(n,uSun)); vU=uv; vK=k; vD=-mvPosition.z; vV=normalize(w-cameraPosition); vA*=smoothstep(1.6,3.6,vD);
      #include <project_vertex>
    }`, FRAG), 960, 'petals');

  // on the ground: thick along the edges, thin where people walk, gone where the ravine water runs (they ride the stream instead)
  mesh(group, instanced(flat, low ? 700 : 2600, { aP: [4, (i, o) => { const e = R(); o[0] = e < .52 ? (R() < .5 ? -1 : 1) * (5.35 - R() ** 1.7 * 2.6) : (R() - .5) * 10.4; o[1] = R() * 60; o[2] = R(); o[3] = R(); }] }), fx(A, `
    attribute vec4 aP; varying vec2 vU; varying float vA,vL,vK,vD; varying vec3 vV; uniform vec3 uSun; uniform float uRavine; uniform vec2 uEdge; uniform sampler2D uMap; ${WIND}${KIND}${PASTG}
    void main(){ float r=aP.w, k=kindOf(aP.z), sn=step(2.5,k); float flow=uRavine*uT*(1.1+.5*r); float zb=uChef.z+mix(7.,22.,uSide), z=zb-mod(zb-aP.y-flow,60.); vec3 w=vec3(aP.x,.022+.012*r,z);
      float ch=smoothstep(.42,.60,abs(abs(w.x)-3.)*.4+.02); float wet=max(step(4.55,abs(w.x)),step(abs(abs(w.x)-1.5),.14)); w.y=mix(w.y,mix(w.y,-.185,wet),uRavine); w.x+=uRavine*wet*.10*sin(z*1.3+uT+r*9.);
      float n=texture2DLodEXT_(uMap,w.xz*.045).r; float b=z-uChef.z; vec2 h=pastAt(b); float dx=w.x-h.x, side=dx<0.?-1.:1., near=smoothstep(1.35,.15,abs(dx))*(1.-smoothstep(.15,.8,h.y));
      float sp=clamp(uChef.w/11.,0.,1.3), t=clamp(b/(3.2+2.8*r),0.,1.)*step(0.,b), lift=near*sp*step(.18,fract(r*31.)); w.y+=lift*(1.1+.9*r)*4.*t*(1.-t)*mix(1.,.5,sn); w.x+=side*lift*(.5+.8*r)*(1.-(1.-t)*(1.-t)); w.z+=lift*t*.6;
      float g=uGust*step(.6,r)*(1.-wet*uRavine); w.x-=g*1.2*r; w.y+=g*.35*abs(sin(uT*6.+r*30.)); float spin=r*40.+lift*t*(5.+9.*r), tl=lift*sin(t*3.14159)*(2.+4.*r)+(r-.5)*.35+g; 
      mat3 A=mat3(cos(spin),0.,-sin(spin),0.,1.,0.,sin(spin),0.,cos(spin)), B=mat3(1.,0.,0.,0.,sin(tl),-cos(tl),0.,cos(tl),sin(tl)); mat3 M=A*B; float sz=(k<.5?.125:k<1.5?.15:k<2.5?.205:.22)*(.8+.5*fract(r*17.));
      vec3 lp=position*sz; if(sn>.5) lp.z*=.2; vec4 mvPosition=viewMatrix*vec4(w+M*lp,1.); vec3 nn=M*vec3(0.,0.,1.); vL=.35+.65*abs(dot(nn,uSun)); vU=uv; vK=k; vD=-mvPosition.z; vV=normalize(w-cameraPosition);
      float dens=smoothstep(.22,.55,n+.22*smoothstep(2.5,5.,abs(w.x))); vA=step(fract(r*53.),dens)*(1.-smoothstep(38.,50.,vD))*smoothstep(2.,3.2,vD)*mix(1.,smoothstep(.0,.25,lift)*step(.02,t)*.9,sn)*mix(1.,wet*.9+.25,uRavine);
      vA*=smoothstep(0.,2.,z-zb+60.)*uEdge.y*smoothstep(uEdge.x+.2,uEdge.x-.6,-w.z); if(vA<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
      #include <project_vertex>
    }`.replace('texture2DLodEXT_(uMap,w.xz*.045)', 'textureLod(uMap,w.xz*.045,2.)'), FRAG, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 930, 'fallen');
  return {};
}
