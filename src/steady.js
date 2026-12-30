// Nobody ever plays with a part missing.
// steady() makes every download patient: a few at a time, a lost or stuck one is asked for again. whole() is the gate: the game does not start until everything is here.
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { LIGHT } from '../assets_phone/list.js';
const AT_ONCE = 8, WAITS = [400, 1000, 2000, 4000, 8000, 8000, 8000, 8000, 8000, 8000], STUCK = 30000, SILENT = 120000, KEY = 'dashi-again';
const SMALLER = /\/assets\/(?=[^?#]*\.(?:glb|webp|png|jpg)(?:[?#]|$))/; // weaker machines fetch the ready-made half-size copies (tools/make_light.py): a third of the download and a quarter of the memory
export const loads = { asked: 0, done: 0, again: 0, lost: [] };
let on = false, small = false, busy = 0, say = () => {}; const queue = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const take = f => { if (busy < AT_ONCE) { busy++; f(); } else queue.push(f); }, leave = () => { const f = queue.shift(); if (f) f(); else busy--; };
const online = () => navigator.onLine === false ? new Promise(r => addEventListener('online', r, { once: true })) : null; // unplugged: wait, and do not count it as a try
const fresh = (url, n) => n ? url + (url.includes('?') ? '&' : '?') + 'again=' + n : url, name = url => String(url).split(/[?#]/)[0].split('/').pop();
function worry() { loads.again++; if (loads.again === 3) say('The connection is slow. Still fetching the game\u2026'); }
// one file, as often as it takes. ask(url, ok, step, bad) does the asking
function patient(url, ask, ok, bad) {
  const own = /^(blob|data):/.test(url), most = own ? 4 : WAITS.length; loads.asked++;
  const go = n => { let over = false, moving = false, last = performance.now(); const end = f => (...a) => { if (over) return; over = true; clearInterval(dog); f(...a); };
    const fail = end(async e => { if (n >= most) { loads.lost.push(own ? 'a picture inside a model' : name(url)); leave(); bad(e); return; } worry(); leave(); await sleep(WAITS[n]); await online(); take(() => go(n + 1)); });
    const dog = setInterval(() => { if (performance.now() - last > (moving ? STUCK : SILENT)) fail(new Error('stuck')); }, 2000);
    ask(own ? url : fresh(url, n), end(r => { loads.done++; leave(); ok(r); }), () => { moving = true; last = performance.now(); }, fail); }; // pictures tell nothing while they come in, so they get longer
  take(() => go(0));
}
export function steady(tell, q, phone) {
  if (on) return; on = true; small = q === 'low'; if (phone) followPictures();
  const swap = u => { if (!small && !phone) return u; u = new URL(u, document.baseURI).href; if (!phone) return u.replace(SMALLER, '/assets_light/'); const m = /\/assets\/([^?#]+)/.exec(u), n = m && m[1].replace(/\.ogg$/, '.m4a'); return m && LIGHT.has(n) ? u.replace('/assets/' + m[1], '/assets_phone/' + n) : u; }; // phones: tools/make_phone.py, a fifth of the size, and sound every iPhone can unpack say = tell || say;
  for (const L of [THREE.FileLoader, THREE.ImageLoader, THREE.ImageBitmapLoader]) { const plain = L.prototype.load; // every model and picture goes through one of these three
    L.prototype.load = function (url, ok, step, bad) { patient(swap(String(url ?? '')), (u, yes, tick, no) => plain.call(this, u, yes, e => { tick(); step?.(e); }, no), r => ok?.(r), e => bad?.(e)); }; }
  const plain = globalThis.fetch; // the sounds are fetched by hand
  globalThis.fetch = function (what, o) { const url = String(what?.url || what); if (!/\/assets\/audio\//.test(url)) return plain.call(globalThis, what, o);
    return new Promise((yes, no) => patient(swap(url), (u, good, tick, fail) => { plain.call(globalThis, u, o).then(async r => { tick(); if (!r.ok) throw new Error(name(url) + ' ' + r.status); good(new Response(await r.arrayBuffer(), { status: 200, headers: r.headers })); }).catch(fail); }, yes, no)); };
}
// parts = { name: true when it is really there }. Comes back only when nothing is missing: otherwise it loads the page again by itself, and after three times asks the player.
export async function whole(parts, last) {
  while (last && loads.asked > loads.done + loads.lost.length) await sleep(100); // the last gate also waits for anything still on its way
  const gaps = [...Object.keys(parts).filter(k => !parts[k]), ...loads.lost]; let n = 3; try { n = +sessionStorage.getItem(KEY) || 0; if (!gaps.length) sessionStorage.removeItem(KEY); } catch { /* storage is off: ask straight away */ }
  if (!gaps.length) return; console.error('[steady] not starting, missing: ' + gaps.join(', '));
  if (n < 3) { say('Part of the game did not arrive. Trying again\u2026'); try { sessionStorage.setItem(KEY, n + 1); } catch { /* as above */ } await sleep(2500); await online(); location.reload(); }
  else { say('Part of the game did not arrive. Check the connection, then press any key or tap to try again.'); try { sessionStorage.removeItem(KEY); } catch { /* as above */ } const again = () => location.reload(); addEventListener('keydown', again); addEventListener('pointerdown', again); }
  return new Promise(() => {});
}
// Phones only: every picture is held twice, once by the page and once by the graphics chip. After loading, each one that has reached the chip is dropped from the page.
// Nothing can be sent a second time after that, so if a phone takes the graphics away (the game left in the background), the page loads again: guard() in smooth.js.
const pics = new Map(), MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap']; // picture -> the textures that use it and have not been sent yet
function follow(of, f) { const was = of.loadAsync; of.loadAsync = async function (...a) { const r = await was.apply(this, a); f(r); return r; }; }
function mark(t) { if (!t?.isTexture) return; const s = t.source; pics.has(s) || pics.set(s, new Set()); pics.get(s).add(t); t.onUpdate = () => { pics.get(s)?.delete(t); t.onUpdate = null; }; }
function followPictures() { follow(GLTFLoader.prototype, r => { r.scene.traverse(o => [].concat(o.material || []).forEach(m => MAPS.forEach(k => mark(m[k])))); r.parser = null; }); follow(THREE.TextureLoader.prototype, mark); }
export function dropPictures() {
  let n = 0, left = 0; for (const [s, waiting] of pics) { if (waiting.size) { left++; continue; } const img = s.data, c = document.createElement('canvas'); c.width = c.height = 1; s.data = c; img?.close?.(); n++; }
  pics.clear(); return loads.pictures = { dropped: n, kept: left };
}
