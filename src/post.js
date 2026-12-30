// Picture finishing: 4x MSAA scene, soft glow, then one pass for tone, colour and edges of the frame, then SMAA.
// Anti-aliasing is always on, in both picture settings.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FINE } from './alive/shared.js'; // look 2: ?look=2
class ScenePass extends Pass {
  constructor(scene, camera, samples) { super(); this.scene = scene; this.camera = camera; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); this.needsSwap = true;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(30.)),1.);}' })); }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(r, write) { r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera); this.quad.material.uniforms.t.value = this.rt.texture; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r); }
  dispose() { this.rt.dispose(); this.quad.dispose(); }
}
const Finish = {
  uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, wash: { value: 0 }, hurt: { value: 0 }, grey: { value: 0 }, dim: { value: 0 }, time: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, black: { value: 0.035 }, sat: { value: 1.16 }, px: { value: new THREE.Vector2(1 / 1920, 1 / 1080) }, crisp: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float wash,hurt,grey,dim,time,black,sat,crisp; uniform vec3 tint; uniform vec2 px;
    #include <tonemapping_pars_fragment>
    vec3 at(vec2 u){ return sRGBTransferOETF(vec4(NeutralToneMapping(texture2D(tDiffuse,u).rgb*tint),1.)).rgb; }
    void main(){
      vec3 c=at(vUv), n=at(vUv+vec2(0.,px.y)), s=at(vUv-vec2(0.,px.y)), e4=at(vUv+vec2(px.x,0.)), w=at(vUv-vec2(px.x,0.));
      c=clamp(c+(c*4.-n-s-e4-w)*crisp*.25, min(c,min(min(n,s),min(e4,w))), max(c,max(max(n,s),max(e4,w))));   // stone, cloth and leaves a touch crisper, never a halo
      float l=dot(c,vec3(.2126,.7152,.0722));
      c+=vec3(-.004,.0,.016)*(1.-smoothstep(0.,.45,l));                 // cool shade
      c*=mix(vec3(1.),vec3(1.018,1.003,.985),smoothstep(.35,.95,l));       // warm light
      c=max(c-black,0.)/(1.-black); c=mix(c,c*c*(3.-2.*c),.22);
      l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat*(1.-grey*.55));
      vec2 p=vUv-.5; float e=dot(p,p); c*=1.-e*.2;
      c=mix(c,vec3(.86,.16,.09),hurt*smoothstep(.12,.5,e)*.75);           // only the edges, never the path
      c=mix(c,vec3(.99,.95,.88),wash); c*=1.-dim*.42;
      c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.4;
      gl_FragColor=vec4(c,1.);
    }`,
};
// ---------- look 2 ----------
// Film-style highlights (AgX) with the blacks, contrast and colour put back. Strong pure colours, which is what the four signals are, keep today's curve: AgX would bleach them.
const FinishFine = { uniforms: { ...Finish.uniforms, black: { value: .08 }, crisp: { value: .34 }, bend: { value: .6 }, lift: { value: 2.7 }, deep: { value: 2.1 }, rich: { value: 1.42 } }, vertexShader: Finish.vertexShader,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float wash,hurt,grey,dim,time,black,sat,crisp,bend,lift,deep,rich; uniform vec3 tint; uniform vec2 px;
    #include <tonemapping_pars_fragment>
    vec3 squash(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); }
    vec3 at(vec2 u){ return squash(max(texture2D(tDiffuse,u).rgb,0.)); }
    vec3 scurve(vec3 c,float k){ return mix(c,c*c*(3.-2.*c),k); }
    void main(){
      vec3 c=at(vUv), n=at(vUv+vec2(0.,px.y)), s=at(vUv-vec2(0.,px.y)), e4=at(vUv+vec2(px.x,0.)), w=at(vUv-vec2(px.x,0.));
      c=clamp(c+(c*4.-n-s-e4-w)*crisp*.25, min(c,min(min(n,s),min(e4,w))), max(c,max(max(n,s),max(e4,w))));
      vec3 h=c/max(1.-max(c.r,max(c.g,c.b)),.02)*tint; float hi=max(h.r,max(h.g,h.b)), pure=(hi-min(h.r,min(h.g,h.b)))/max(hi,1e-4);
      vec3 a=sRGBTransferOETF(vec4(AgXToneMapping(h*lift),1.)).rgb, m=sRGBTransferOETF(vec4(NeutralToneMapping(h),1.)).rgb;
      a=scurve(pow(max(a-black,0.)/(1.-black),vec3(deep)),bend); float l=dot(a,vec3(.2126,.7152,.0722)); a=mix(vec3(l),a,rich);   // fitted by numbers to today's shadows and middle tones; only the bright end is softer
      m=scurve(max(m-.035,0.)/.965,.22);
      c=clamp(mix(a,m,smoothstep(.62,.92,pure)),0.,1.);
      l=dot(c,vec3(.2126,.7152,.0722));
      c+=vec3(-.004,.0,.016)*(1.-smoothstep(0.,.45,l)); c*=mix(vec3(1.),vec3(1.022,1.003,.978),smoothstep(.35,.95,l));
      l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat*(1.-grey*.55));
      vec2 p=vUv-.5; float e=dot(p,p); c*=1.-e*.24;
      c=mix(c,vec3(.86,.16,.09),hurt*smoothstep(.12,.5,e)*.75);
      c=mix(c,vec3(.99,.95,.88),wash); c*=1.-dim*.42;
      c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.4;
      gl_FragColor=vec4(c,1.);
    }` };
// The far background goes a little soft. Alpha says how sharp each spot must stay (alive/shared.js writes it); everything within 60 m of the chef, the path and every mark has alpha 1 and is copied untouched.
const softFar = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){ vec4 c=texture2D(t,u); vec3 sum=min(c.rgb,vec3(30.)); float far=clamp(1.-c.a,0.,1.);
    if(far>.03){ float w=1.,rnd=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.),a=float(i)*2.39996323+rnd; vec4 s=texture2D(t,u+vec2(cos(a),sin(a))*r*far*4.2*px); float k=smoothstep(.02,.45,1.-s.a); sum+=min(s.rgb,vec3(8.))*k; w+=k; } sum/=w; }
    gl_FragColor=vec4(sum,1.); }` });
export function createPost(renderer, scene, camera, q) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  const base = new ScenePass(scene, camera, q === 'low' ? 2 : 4), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.9), fin = new ShaderPass(FINE ? FinishFine : Finish), smaa = new SMAAPass(); fin.material.toneMapped = false;
  [base, bloom, fin, smaa].forEach(p => composer.addPass(p));
  if (FINE && q !== 'low') { base.quad.material.dispose(); base.quad.material = softFar(); const f = base.setSize.bind(base); base.setSize = (w, h) => { f(w, h); base.quad.material.uniforms.px.value.set(h / 1080 / w, h / 1080 / h); }; }
  return {
    composer, bloom, base, finish: fin.uniforms,
    look2: FINE ? (night, cold) => { bloom.threshold = 1.05 + .45 * (1 - night); bloom.strength = .24 + .12 * night - .08 * cold * (1 - night); bloom.radius = .62; } : null,
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); fin.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)); },
    render(dt) { fin.uniforms.toneMappingExposure.value = renderer.toneMappingExposure; composer.render(dt); },
  };
}
