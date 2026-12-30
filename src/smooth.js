// Smooth on every machine. Three pictures: 'high' for a real graphics card, 'low' for chips built into the processor, 'plain' when the browser has its graphics switched off and the processor draws everything.
// pick() chooses one, tune() measures it behind the loading screen and steps down until it runs freely, watch() keeps an eye on it during a run. The card helps a player switch the browser's graphics on: no page may do that for them.
import { suits } from './save.js';
const LADDER = {
  high: [1, .85, .72, .6].map(scale => ({ scale })),
  low: [[1080, 0], [900, 0], [720, 0], [720, 1], [600, 2], [480, 2], [400, 2]].map(([lines, lean]) => ({ lines, lean })), // lean 1: no glow, 2: no edge smoothing either
  plain: [432, 360, 300, 240].map(lines => ({ lines })),
};
const MODES = ['high', 'low', 'plain'], ROOM = { high: 11, low: 11, plain: 30 }, WEEK = 6048e5, sleep = ms => new Promise(r => setTimeout(r, ms));
const kept = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* storage is off */ } } };
// an iPad calls itself a Mac, but a Mac has no touch screen
const phoneLike = n => !!n.userAgentData?.mobile || /iphone|ipad|ipod|android/i.test(`${n.platform || ''} ${n.userAgent || ''}`) || /mac/i.test(n.platform || '') && n.maxTouchPoints > 1;
export function chip() {
  let name = null; try { const c = document.createElement('canvas').getContext('webgl2'); if (c) { const e = c.getExtension('WEBGL_debug_renderer_info'); name = String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)); c.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { /* none */ }
  const n = navigator; return { name, phone: phoneLike(n), state: name === null ? 'none' : /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name) ? 'off' : suits(name, `${n.userAgentData?.platform || ''} ${n.platform || ''} ${n.userAgent || ''}`, !!n.userAgentData?.mobile) === 'low' ? 'weak' : 'strong' };
}
export function pick(save, opt, test) {
  const card = chip(), d = save.data, own = opt.has('plain') || opt.has('q'), was = d.slow?.[card.name];
  // the page died while it was open (out of memory): one picture simpler this time
  let down = +kept.get('dashi-down') || 0; const died = kept.get('dashi-open'); if (died !== null && !own) kept.set('dashi-down', down = Math.max(down, Math.min(2, +died + 1)));
  let i = opt.has('plain') ? 2 : opt.has('q') ? (opt.get('q') === 'low' ? 1 : 0) : card.state === 'off' ? 2 : d.picked || d.quality === 'low' ? (d.quality === 'low' ? 1 : 0) : card.state === 'weak' ? 1 : 0;
  if (!own) { i = Math.max(i, down); if (!d.picked && was && Date.now() - was[1] < WEEK) i = Math.max(i, was[0]); }
  const alive = () => kept.set('dashi-open', document.hidden ? null : i); if (!own) { alive(); document.addEventListener('visibilitychange', alive); addEventListener('pagehide', () => kept.set('dashi-open', null)); } // holds which picture was open
  if (card.phone) i = Math.max(1, i); if (opt.has('phone')) card.phone = opt.get('phone') === '1'; // the full files do not fit in a phone, whatever picture is chosen. ?phone=1 and ?phone=0 are for tests
  const m = { mode: MODES[i], card, open: false, level: 0, steps: [], cost: 0, get at() { return LADDER[m.mode][m.level]; }, get plain() { return m.mode === 'plain'; },
    // dots of the picture for each dot of the page
    ratio(h, screen) { const a = m.at; return a.scale ? Math.min(2, Math.max(1, screen)) * a.scale : m.plain ? a.lines / h : Math.min(1, a.lines / h); },
    apply() { const p = m.post?.composer?.passes; if (p) { p[1].enabled = !(m.at.lean >= 1); p[3].enabled = !(m.at.lean >= 2); } m.size?.(); },
    step(by, why) { m.level += by; m.steps.push(why + ' ' + m.level); m.apply(); },
    async tune(renderer, draw) {
      if (test || opt.has('manual') || document.hidden) return; const gl = renderer.getContext(), dot = new Uint8Array(4), L = LADDER[m.mode];
      const once = () => { const a = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); return performance.now() - a; }; // reading one dot back waits until the picture is really finished
      if (m.mode === 'low') { const l = m.level; m.level = L.length - 1; m.apply(); once(); m.level = l; m.apply(); } // the leanest one once, so a change during a run has nothing left to prepare
      const measure = async () => { once(); const v = []; for (let k = 0; k < 9; k++) { await sleep(0); v.push(once()); } return v.sort((a, b) => a - b)[2]; }; // the third quickest of nine: another program that is busy for a moment does not count
      for (m.cost = await measure(); m.cost > ROOM[m.mode] && m.level < L.length - 1;) { const by = m.cost > ROOM[m.mode] * 2.5 && m.level < L.length - 2 ? 2 : 1; m.step(by, 'tuned'); const now = await measure(); if (now > m.cost * .9) { m.step(-by, 'no quicker, back to'); break; } m.cost = now; } // a smaller picture that is no quicker is only uglier
      if (m.cost > ROOM[m.mode] * (m.mode === 'low' ? 1.5 : 2) && !m.plain && !own && !d.picked) { save.set('slow', { ...d.slow, [card.name]: [MODES.indexOf(m.mode) + 1, Date.now()] }); location.reload(); await new Promise(() => {}); }
    },
    n: 0, late: 0, tried: 0, still: false,
    watch(dt) { // every 120 frames of a run
      m.n++; if (dt > (m.plain ? .045 : .025)) m.late++; if (m.n < 120) return; const share = m.late / m.n; m.n = m.late = 0; if (m.still || test) return;
      if (m.tried) { if (share > m.tried * .8) { m.step(-1, 'no help, back to'); m.still = true; } m.tried = 0; } // smaller was no faster: the screen or something else sets the pace
      else if (share > (m.mode === 'high' ? .25 : .12) && m.level < LADDER[m.mode].length - 1) { m.tried = share; m.step(1, 'in a run'); }
    },
    rest(late) { if (m.mode === 'high' && late && !m.still && m.level < LADDER.high.length - 1) m.step(1, 'between runs'); },
    guard(canvas) { canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (test || own) return; const n = (+kept.get('dashi-lost') || 0) + 1; kept.set('dashi-lost', n); if (n > 1) kept.set('dashi-down', Math.min(2, i + 1)); kept.set('dashi-open', null); setTimeout(() => location.reload(), 600); }); },
    help(why) { return help(m, why); }, badge: null,
    title(on) { if (card.state !== 'off' || m.badge && !m.badge.hidden === on) return; if (!m.badge) { if (!on) return; m.badge = document.createElement('button'); m.badge.className = 'dd-on'; m.badge.textContent = 'Turn on full graphics'; m.badge.onclick = e => { e.stopPropagation(); m.help('off'); }; for (const t of ['pointerdown', 'pointerup', 'touchstart']) m.badge.addEventListener(t, e => e.stopPropagation()); style(); document.body.append(m.badge); } m.badge.hidden = !on; },
    welcome() { if (card.state === 'off') { if (!d.wasOff) save.set('wasOff', true); return; } if (!d.wasOff) return; save.set('wasOff', false); style(); const p = document.createElement('div'); p.className = 'dd-on yes'; p.setAttribute('role', 'status'); p.textContent = 'Full graphics are on'; document.body.append(p); setTimeout(() => p.remove(), 6000); },
  };
  return m;
}
// the game stopped while starting: once more with a simpler picture, then say so
export function rescue(e) {
  const n = Math.max(+kept.get('dashi-down') || 0, +kept.get('dashi-open') || 0); console.error(e); if (n < 2 && !/[?&](q|plain|test)\b/.test(location.search)) { kept.set('dashi-down', n + 1); kept.set('dashi-open', null); setTimeout(() => location.reload(), 800); return 'Trying a simpler picture\u2026'; }
  kept.set('dashi-down', null); return 'The game could not start: ' + e.message;
}
// ---- the card ----
const WHERE = ua => /firefox\//i.test(ua) ? { fox: true, go: 'about:preferences' } : /edg\//i.test(ua) ? { go: 'edge://settings/system/manageSystem', again: 'Restart' } : /chrome\//i.test(ua) && !/opr\/|vivaldi|yabrowser|samsungbrowser|android/i.test(ua) ? { go: 'chrome://settings/system', again: 'Relaunch' } : null;
let styled = false; function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = `
.dd-help{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:16px;overflow:auto;background:#2b203099;font:17px/1.45 "Dashi Text",system-ui,sans-serif;color:#2b2030}
.dd-help>div{box-sizing:border-box;width:min(560px,100%);background:#fdf4e3;border:3px solid #2b2030;border-radius:14px;padding:24px 26px 22px;box-shadow:0 10px 0 #2b203055}
.dd-help h2{font:400 34px/1.05 "Dashi Display",system-ui,sans-serif;color:#d8391f;margin:0 0 8px;text-wrap:balance}.dd-help p{margin:0 0 14px}
.dd-help ol{margin:0 0 18px;padding:0;list-style:none;counter-reset:n;display:grid;gap:12px}.dd-help li{counter-increment:n;display:grid;grid-template-columns:30px 1fr;gap:12px;align-items:start}
.dd-help li::before{content:counter(n);width:30px;height:30px;border-radius:50%;background:#2b2030;color:#fdf4e3;display:grid;place-items:center;font-weight:700}
.dd-help code{display:block;margin-top:6px;font:15px/1.3 ui-monospace,Consolas,monospace;background:#fff;border:1.5px solid #2b203044;border-radius:7px;padding:7px 10px;user-select:all;overflow-wrap:anywhere}
.dd-help .sw{display:flex;align-items:center;gap:10px;margin-top:6px;background:#fff;border:1.5px solid #2b203044;border-radius:7px;padding:8px 10px;font-size:15px}.dd-help .sw i{flex:none;margin-left:auto;width:36px;height:20px;border-radius:10px;background:#0b57d0;position:relative;animation:dd-sw 3s infinite}.dd-help .sw i::after{content:"";position:absolute;top:3px;left:19px;width:14px;height:14px;border-radius:50%;background:#fff;animation:dd-kn 3s infinite}
@keyframes dd-sw{0%,30%{background:#8a8a8f}45%,100%{background:#0b57d0}}@keyframes dd-kn{0%,30%{left:3px}45%,100%{left:19px}}@media(prefers-reduced-motion:reduce){.dd-help .sw i,.dd-help .sw i::after{animation:none}}
.dd-help footer{display:flex;flex-wrap:wrap;gap:10px}.dd-help button,.dd-on{font:700 17px/1.2 "Dashi Text",system-ui,sans-serif;min-height:46px;padding:10px 18px;border-radius:10px;border:2.5px solid #2b2030;background:#fdf4e3;color:#2b2030;cursor:pointer}
.dd-help button.go{background:#d8391f;color:#fff}.dd-help button:focus-visible,.dd-on:focus-visible{outline:3px solid #0b57d0;outline-offset:2px}.dd-help small{display:block;margin-top:14px;font-size:14px;color:#5a4c62}
.dd-on{position:fixed;z-index:60;left:max(20px,env(safe-area-inset-left));top:max(20px,env(safe-area-inset-top))}.dd-on.yes{background:#2f7a4d;color:#fff;display:grid;place-items:center;cursor:default}.dd-on[hidden]{display:none}`; document.head.append(s); }
function help(m, why) {
  style(); document.querySelector('.dd-help')?.remove(); const w = WHERE(navigator.userAgent), none = why === 'none', box = document.createElement('div'); box.className = 'dd-help'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Turn on full graphics');
  const sw = '<span class="sw">Use graphics acceleration when available<i></i></span>', steps = !w ? ['Open your browser\u2019s settings and search for <b>acceleration</b>.', 'Turn on hardware or graphics acceleration.', 'Close the browser, open it again and come back here.']
    : [`Open a new tab, paste this address and press Enter.<code>${w.go}</code>`, ...(w.fox ? ['Under Performance, untick \u201cUse recommended performance settings\u201d.', 'Tick \u201cUse hardware acceleration when available\u201d, then close Firefox and open it again.'] : ['Turn this on. If it is already on, turn it off and on again.' + sw, `Press <b>${w.again}</b>. If the game does not come back by itself, open your link again.`])];
  box.innerHTML = `<div><h2>Your browser has its graphics switched off</h2><p>${none ? 'Dashi Dodge cannot be drawn without them.' : 'You can play now, but the picture will be simple and choppy. With them on, it is sharp and smooth.'} It takes about a minute.</p><ol>${steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol><footer>${w ? '<button class="go copy">Copy the address</button>' : ''}<button class="play">${none ? 'Try again' : 'Play anyway'}</button></footer><small>Still off afterwards? Your computer\u2019s graphics driver may need an update.</small></div>`;
  return new Promise(done => {
    const copy = box.querySelector('.copy'), play = box.querySelector('.play'), shut = () => { clearInterval(pad); setTimeout(() => { m.open = false; }, 200); /* the press that closed it must not start a run */ removeEventListener('keydown', key, true); box.remove(); done(); };
    if (copy) copy.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(w.go); ok = true; } catch { const r = document.createRange(); r.selectNodeContents(box.querySelector('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch { /* they can still copy it by hand */ } } copy.textContent = ok ? 'Copied. Now open a new tab' : 'Select the address above'; };
    play.onclick = () => none ? location.reload() : shut();
    const key = e => { e.stopImmediatePropagation(); if (e.key === 'Escape' && !none) shut(); }; addEventListener('keydown', key, true); // the game underneath hears nothing
    for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keyup']) box.addEventListener(t, e => e.stopPropagation()); document.body.append(box); (copy || play).focus(); m.open = true;
    // a controller: left and right choose, A presses, B closes. Buttons held when the card opens do not count
    let was = null; const pad = setInterval(() => { const g = [...navigator.getGamepads?.() || []].find(x => x?.connected); if (!g) return; const b = i => !!g.buttons[i]?.pressed, now = [b(0), b(1), b(14) || g.axes[0] < -.6, b(15) || g.axes[0] > .6], hit = i => was && now[i] && !was[i]; if (hit(2)) (copy || play).focus(); if (hit(3)) play.focus(); if (hit(1) && !none) { shut(); return; } if (hit(0)) (box.contains(document.activeElement) && document.activeElement.click ? document.activeElement : play).click(); was = now; }, 30);
  });
}
