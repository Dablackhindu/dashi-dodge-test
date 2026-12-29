// Picture finishing: 4x MSAA scene, soft glow, then one pass for tone, colour and edges of the frame, then SMAA.
// Anti-aliasing is always on, in both picture settings.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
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
export function createPost(renderer, scene, camera, q) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  const base = new ScenePass(scene, camera, q === 'low' ? 2 : 4), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.9), fin = new ShaderPass(Finish), smaa = new SMAAPass(); fin.material.toneMapped = false;
  [base, bloom, fin, smaa].forEach(p => composer.addPass(p));
  return {
    composer, bloom, base, finish: fin.uniforms,
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); fin.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)); },
    render(dt) { fin.uniforms.toneMappingExposure.value = renderer.toneMappingExposure; composer.render(dt); },
  };
}
