// The simplest picture, for a browser with graphics acceleration switched off: the processor draws everything, so light is worked out the short way.
// Same models, same paint, same game. Must run before anything is drawn: it swaps the lighting steps every material is built from.
import { ShaderChunk, NeutralToneMapping, BufferAttribute } from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
// fewer triangles in every model as it arrives; the path only within 4 thousandths of its size, because the world reads its height from it
function thin(g, part, slack) {
  const p = g?.attributes.position, n = (g?.index?.count ?? p?.count ?? 0) / 3; if (!p || n < 500 || g.userData.thin || p.isInterleavedBufferAttribute || !(p.array instanceof Float32Array)) return; g.userData.thin = true;
  const from = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), want = Math.max(260, Math.floor(n * part)) * 3, [to] = MeshoptSimplifier.simplify(from instanceof Uint8Array ? new Uint16Array(from) : from, p.array, 3, want, slack);
  if (to.length && to.length < from.length) g.setIndex(new BufferAttribute(to, 1));
}
export function plainLight(renderer) {
  const load = GLTFLoader.prototype.loadAsync; GLTFLoader.prototype.loadAsync = async function (url, step) { const g = await load.call(this, url, step), path = /tile_/.test(url), small = /coin|lamp|lantern|basket|crate|barrel/.test(url); if (MeshoptSimplifier.supported) { await MeshoptSimplifier.ready; g.scene.traverse(o => { if (o.isMesh) try { thin(o.geometry, path ? .3 : small ? .1 : .2, path ? .004 : small ? .06 : .03); } catch (e) { console.warn('[plain] kept as it was:', o.name, e.message); } }); } return g; };
  Object.assign(ShaderChunk, {
    normal_fragment_maps: '', roughnessmap_fragment: 'float roughnessFactor = 1.;', metalnessmap_fragment: 'float metalnessFactor = 0.;', aomap_fragment: '', lights_fragment_maps: '', lights_fragment_end: '',
    lights_fragment_begin: `vec3 plainSky = ambientLightColor + vec3(1.75, 1.6, 1.5);
      #if NUM_HEMI_LIGHTS > 0
        plainSky += getHemisphereLightIrradiance(hemisphereLights[0], normal) * 1.25;
      #endif
      reflectedLight.indirectDiffuse += diffuseColor.rgb * plainSky * RECIPROCAL_PI;
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * max(dot(normal, directionalLights[0].direction), 0.) * RECIPROCAL_PI;
      #endif`,
  });
  renderer.shadowMap.enabled = false; renderer.capabilities.getMaxAnisotropy = () => 1; renderer.toneMapping = NeutralToneMapping;
}
// straight to the screen, without the finishing steps. The same names as createPost(), so the game does not need to know.
export function plainPost(renderer, scene, camera) {
  const u = new Proxy({}, { get: (o, k) => o[k] ||= { value: { set() {}, copy() {}, setRGB() {}, setHex() {}, lerp() {}, lerpColors() {} } } });
  return { bloom: { strength: 0, threshold: 1, radius: 0 }, base: { rt: null }, finish: u, look2: null, plain: true, setSize() {}, render() { renderer.setRenderTarget(null); renderer.render(scene, camera); } };
}
