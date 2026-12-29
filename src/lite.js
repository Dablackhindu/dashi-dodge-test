// "Picture: faster" for laptops and phones: every texture is halved each way as it loads, before it reaches the graphics card (a quarter of the memory).
// game.js calls lite(q) once, before anything loads. It wraps the two loaders the game uses, so no loading code has to know. On 'high' it does nothing at all.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const SMALL = 256, done = new WeakSet(), MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'];
let on = false;
export function lite(q) {
  if (q !== 'low' || on) return; on = true;
  const g = GLTFLoader.prototype.loadAsync, t = THREE.TextureLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync = async function (...a) { const r = await g.apply(this, a), all = new Set(); r.scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k of MAPS) if (m[k]) all.add(m[k]); }); for (const x of all) await halve(x); return r; };
  THREE.TextureLoader.prototype.loadAsync = async function (...a) { return halve(await t.apply(this, a)); };
}
// Halve one texture in place. Anything odd is left as it was: a big texture is better than none.
export async function halve(tex) {
  const src = tex?.source, img = src?.data; if (!img || done.has(src) || !(img.width > SMALL && img.height > SMALL)) return tex; done.add(src);
  const w = img.width >> 1, h = img.height >> 1;
  try {
    let out = null;
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) { out = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (out.width !== w) { out.close(); out = null; } }
    out ||= shrink(img, w, h); src.data = out; tex.needsUpdate = true; img.close?.();
  } catch (e) { console.warn('[lite] kept a texture at full size:', e.message); }
  return tex;
}
function shrink(img, w, h) {
  const d = raw(img); if (d) { // plain average of each four pixels, every channel by itself: some of our maps carry data in all four, and leaves keep the colour of their clear pixels
    const W = img.width * 4, o = new ImageData(w, h), p = o.data; let k = 0;
    for (let y = 0; y < h; y++) { let i = y * 2 * W; for (let x = 0; x < w; x++, i += 8) for (let c = 0; c < 4; c++) p[k++] = (d[i + c] + d[i + c + 4] + d[i + c + W] + d[i + c + W + 4] + 2) >> 2; } return o;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return c;
}
let gl = null; // a canvas would multiply colour by alpha and lose it, so the exact pixels are read back through a tiny graphics context
function raw(img) {
  gl ||= document.createElement('canvas').getContext('webgl2', { antialias: false, depth: false }); if (!gl) return null;
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  let d = null; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { d = new Uint8Array(img.width * img.height * 4); gl.readPixels(0, 0, img.width, img.height, gl.RGBA, gl.UNSIGNED_BYTE, d); if (gl.getError()) d = null; }
  gl.deleteFramebuffer(f); gl.deleteTexture(t); return d;
}
// Give the little context back once everything is loaded.
export function liteDone() { gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; }
