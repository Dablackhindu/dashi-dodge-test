// Sky, sun, soft cloud, and six ranges of wooded hills with mist lying between them. One full-screen pass, drawn last.
import * as THREE from 'three';
import { U, FINE, mesh, instanced, quad, rng, fx, HAZE, WIND } from './shared.js';
const VERT = 'varying vec3 vRay; uniform mat4 uInvP,uCamW; void main(){ vec4 v=uInvP*vec4(position.xy,1.,1.); vRay=mat3(uCamW)*(v.xyz/v.w); gl_Position=vec4(position.xy,1.,1.); }';
const FRAG = /* glsl */`
precision highp float; varying vec3 vRay; uniform sampler2D uMap; uniform float uT,uSeason,uNight,uRavine; uniform vec3 uEye;
${HAZE} uniform vec3 uZen;
vec3 leafCol(float n){ // the woods on the hills, by season
  vec3 a=mix(vec3(.86,.42,.50),vec3(.50,.52,.34),smoothstep(.50,.66,n)), b=mix(vec3(.18,.40,.16),vec3(.38,.54,.20),n), c=mix(vec3(.80,.22,.08),vec3(.92,.52,.12),n), d=mix(vec3(.78,.85,.95),vec3(.42,.50,.58),smoothstep(.55,.72,n));
  float s=uSeason; return s<1.?mix(a,b,s):s<2.?mix(b,c,s-1.):mix(c,d,clamp(s-2.,0.,1.)); }
void main(){
  vec3 rd=normalize(vRay); float e=max(rd.y,0.), s=max(dot(rd,uSun),0.), az=atan(rd.x,-rd.z);
  vec3 c=mix(uHaze*1.02,uSky,smoothstep(0.,.16,e)); c=mix(c,uZen,smoothstep(.10,.85,e));
  c+=uGlow*(.30*s*s*s+.55*pow(s,9.)+.8*pow(s,60.));
  // cloud: long soft brush strokes, bright at the edge that faces the sun
  vec2 q=rd.xz/(e+.22); float a=texture2D(uMap,q*vec2(.055,.10)+uT*vec2(.0011,.0004)).r, b=texture2D(uMap,q*vec2(.15,.26)-uT*vec2(.0017,.0002)+a*.12).g, k=smoothstep(.52,.80,a*.62+b*.38)*smoothstep(.02,.16,e);
  float ed=texture2D(uMap,q*vec2(.055,.10)+uT*vec2(.0011,.0004)+uSun.xz*.02).r; vec3 cl=mix(uSky*.86+uZen*.10,uSunCol*1.18+uGlow*.12,clamp(.55+(a-ed)*4.+.45*s*s,0.,1.)); c=mix(c,cl,k*mix(.62,.30,uNight));
  if(uNight>.01){ vec2 g=vec2(az*60.,rd.y*70.), id=floor(g); float r=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5); vec2 o=fract(g)-.5-(vec2(r,fract(r*57.))-.5)*.6; c+=uNight*smoothstep(.02,.35,e)*(1.-k)*step(.86,r)*smoothstep(.10,.02,length(o))*(.7+.5*sin(uT*(1.+r*2.)+r*90.))*vec3(.9,.93,1.); }
  c+=uSunCol*(smoothstep(.9988,.9994,dot(rd,uSun))*mix(5.5,2.2,uNight));
  // hills, near to far; each range a little higher, paler and slower to move past
  float aa=abs(az), ct=aa>.42?cos(aa)/max(sin(aa),.05):2.239-6.014*(aa-.42), sd=sign(az), open_=smoothstep(.03,.55,aa), D=95.;
  if(rd.y<.42&&rd.y>-.25) for(int i=0;i<6;i++,D*=1.62){ // D: how far to the side this range stands. ct: how far ahead of him we are looking
    float f=float(i), x=(ct-uEye.z/D)*(1.55-.08*f)+f*3.7+sd*9.1, h=.016+f*(.018+.010*open_)+(.09+.022*f)*(texture2D(uMap,vec2(x*.13,.13+f*.17)).b-.15)*open_+.013*texture2D(uMap,vec2(x*1.1,f*.31)).a*open_+.0045*texture2D(uMap,vec2(x*5.,f*.23)).a*(1.-f*.13)*open_;
    h+=uRavine*(.05-.006*f)*smoothstep(.06,.5,abs(az)); float d=h-rd.y; if(d<0.)continue;
    float n=texture2D(uMap,vec2(x*2.6,rd.y*9.+f*.4)).a*.6+texture2D(uMap,vec2(x*.7,rd.y*3.)).r*.4; vec3 w=leafCol(n)*(.42+.52*n)*(uSky*.55+uSunCol*.42);
    w=mix(w,uHaze+uGlow*(.3*s*s+.45*pow(s,9.)),.40+.085*f); // air between
    w=mix(w,uHaze*1.06+uGlow*(.32*s*s+.45*pow(s,9.)),smoothstep(.0,.075+.02*f,d)*(.62+.3*texture2D(uMap,vec2(x*.4+uT*.0012,f*.3)).g)); // mist in the valleys
    c=mix(c,w,smoothstep(0.,.0016,d)); break; }
  if(rd.y<0.) c=mix(c,uHaze+uGlow*(.3*s*s+.45*pow(s,9.)),smoothstep(0.,-.05,rd.y));
  gl_FragColor=vec4(c,${FINE ? '0.' : '1.'});
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function buildSky({ group, q }) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const u = { ...U, uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() } };
  const m = mesh(group, g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false }), 900, 'sky'); // after the solid things: hidden sky costs nothing
  m.onBeforeRender = (r, s, cam) => { u.uInvP.value.copy(cam.projectionMatrixInverse); u.uCamW.value.copy(cam.matrixWorld); u.uEye.value.setFromMatrixPosition(cam.matrixWorld); };

  // light shafts: long soft sheets lying along the sun between the trees, always ahead, never across the near path
  const R = rng(5), n = q === 'low' ? 10 : 22, STEP_ = 7.5;
  mesh(group, instanced(quad(1, 1).translate(0, .5, 0), n, { aP: [4, (i, o) => { o[0] = (R() < .5 ? -1 : 1) * (1.2 + R() * 7.5); o[1] = i * STEP_; o[2] = 1.1 + R() * 2.2; o[3] = R(); }] }), fx({ uLen: { value: n * STEP_ } }, `
    attribute vec4 aP; varying vec2 vU; varying float vA,vS; uniform float uT,uLen,uSide; uniform vec3 uSun; uniform vec4 uChef;
    void main(){ float from=mix(16.,-34.,uSide), d=mod(aP.y+uChef.z-from,uLen)+from; // from the side they stand behind the path, among the backdrop trees
      vec3 ax=normalize(vec3(uSun.x*1.3,max(uSun.y,.35),-.16-.35*uSide)), b=vec3(mix(aP.x,-abs(aP.x)*1.7-5.5,uSide),-.2,uChef.z-d), sd=normalize(cross(ax,cameraPosition-b));
      float far=length(cameraPosition-b); vU=vec2(position.x*2.,position.y); vS=aP.w; vA=(1.-.85*uSide)*smoothstep(from,from+18.,d)*(1.-smoothstep(from+uLen-38.,from+uLen-6.,d))*smoothstep(8.,17.,far)*(.6+.4*sin(uT*(.15+aP.w*.13)+aP.w*40.));
      vec3 w=b+ax*position.y*15.+sd*position.x*aP.z*(1.+position.y*.8); vec4 mvPosition=viewMatrix*vec4(w,1.);
      #include <project_vertex>
    }`, `
    varying vec2 vU; varying float vA,vS; uniform vec3 uGlow; uniform float uT,uNight; uniform sampler2D uMap;
    void main(){ float s=1.-abs(vU.x); s=s*s*(3.-2.*s); float n=texture2D(uMap,vec2(vU.x*.10+vS*3.+uT*.003,vU.y*.03+vS)).r; float a=s*smoothstep(.2,.75,n)*smoothstep(0.,.14,vU.y)*(1.-smoothstep(.45,1.,vU.y))*vA*mix(.15,.08,uNight); gl_FragColor=vec4(uGlow*a,${FINE ? '0.' : '1.'}); }`, { blending: THREE.AdditiveBlending, premultipliedAlpha: FINE }), 940, 'shafts');

  // birds: loose lines far over the hills
  const bird = new THREE.BufferGeometry(), V = [], F = []; for (const s of [-1, 1]) for (const v of [[0, 0, .22], [0, 0, -.2], [s * .55, 0, .2], [0, 0, -.2], [s * .55, 0, -.1], [s * .55, 0, .2], [s * .55, 0, .2], [s * .55, 0, -.1], [s * 1.25, 0, -.18]]) { V.push(...v); F.push(Math.abs(v[0])); }
  for (const v of [[-.07, 0, .1], [.07, 0, .1], [0, .02, .42], [-.07, 0, .1], [.07, 0, .1], [0, 0, -.5]]) { V.push(...v); F.push(0); } bird.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); bird.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1));
  const per = 9, flocks = 4; // two far ahead, two over the hills to the left, where the side camera looks
  mesh(group, instanced(bird, per * flocks, { aP: [4, (i, o) => { const k = Math.floor(i / flocks); o[0] = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 2.4 + R() - .5; o[1] = (R() - .5) * 2.2; o[2] = -Math.ceil(k / 2) * 2.2; o[3] = R(); }], aG: [1, (i, o) => { o[0] = i % flocks; }] }), fx({}, `
    attribute vec4 aP; attribute float aF,aG; varying float vH; uniform float uT; uniform vec4 uChef;
    void main(){ float dir=mod(aG,2.)<.5?1.:-1., x=mod(uT*(5.+aG)+aG*97.+60.,300.)-150.; float lf=step(1.5,aG); vec3 c=lf<.5?vec3(dir*x,34.+aG*7.+3.*sin(uT*.09+aG*2.),uChef.z-125.-aG*25.):vec3(-88.-aG*14.,17.+aG*4.+2.*sin(uT*.09+aG*2.),uChef.z-15.+dir*x*.7);
      float ph=uT*(5.2+aP.w)+aP.w*40., gl=smoothstep(-.2,.45,sin(uT*.42+aP.w*9.+aG)), fl=(sin(ph)*.75+.12)*gl+.16*(1.-gl); vec3 p=position; p.y+=aF*fl; p.x*=1.-.16*abs(fl); p*=1.35;
      vec3 o_=vec3(dir*(p.z+aP.z),p.y+aP.y+sin(ph)*.06,p.x+aP.x); if(lf>.5) o_=vec3(-o_.z,o_.y,o_.x); vec3 w=c+o_; vH=.5+.5*fl; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, `
    varying float vH; uniform vec3 uHaze,uZen; void main(){ gl_FragColor=vec4(mix(uZen*.22,uHaze,.30+.15*vH),1.); }`, { transparent: false, depthWrite: true }), 5, 'birds');
  return { mesh: m };
}
