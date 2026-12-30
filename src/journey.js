// Journey scroll: a painted handscroll that unrolls at the top for two seconds, shows how far the run has come and what is next, then rolls up.
// ---- FOR THE INTEGRATOR (game.js) ----
//   import { createJourney } from './journey.js';
//   const journey = createJourney(hud.el, { calm: () => hud.calls.calm });
//   journey.set({ stops: [{ s: 0, kind: 'start' }, { s: 240, kind: 'lantern', name: 'Lantern' }, { s: 600, kind: 'shrine', name: 'Shrine' }, { s: 1200, kind: 'boss', name: 'The Pot King' }], best: 900, truth: sim.journey }); // when the leg changes; metres of the programme
//   journey.unroll(sim.s);            // at each lantern, gate and shrine
//   journey.hold('pause') / journey.hold('sum') / journey.hold('')   // stays open while paused and on the end card; '' lets it roll up
//   journey.move(sim.s);              // every frame, costs nothing while it is rolled up
//   journey.clear();                  // on restart and on the title
// kinds: start, lantern, shrine, gate, high, boss.
import { INK, PAPER, RED, GOLD } from './lettering.js';
const pic = s => `<svg viewBox="0 0 44 44" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${s}</svg>`;
const PIC = {
  start: pic(`<circle cx="22" cy="24" r="7" fill="${INK}"/>`),
  lantern: pic(`<path d="M22 3v6"/><path d="M14 11h16l4 11-4 12H14l-4-12z" fill="${GOLD}"/><path d="M11 18h22M11 27h22" stroke-width="1.8"/><path d="M15 9h14v4H15zM15 33h14v4H15z" fill="${INK}"/><path d="M22 37v5" stroke="${RED}"/>`),
  shrine: pic(`<path d="M10 23h24v15H10z" fill="${PAPER}"/><path d="M3 23C12 20 18 12 22 5c4 7 10 15 19 18z" fill="#3f8f5b"/><path d="M18 38V28h8v10" fill="${RED}"/><path d="M6 39h32"/>`),
  gate: pic(`<path d="M11 13h5l-1 27h-5zM28 13h5l1 27h-5z" fill="${RED}"/><path d="M8 19h28v4H8z" fill="${RED}"/><path d="M3 6c12 3 26 3 38 0l-2 8H5z" fill="${RED}"/>`),
  high: pic(`<path d="M4 38h9V29h9V20h9V11h10" stroke-width="5"/><path d="M28 5l13 6-9 9" fill="#96F028"/>`),
  boss: pic(`<path d="M8 16L4 3l11 8M36 16l4-13-11 8" fill="${GOLD}"/><path d="M8 14c8-6 20-6 28 0 3 14-3 25-14 27C11 39 5 28 8 14z" fill="${RED}"/><path d="M12 19l8 4M32 19l-8 4" stroke-width="3.6"/><path d="M14 31h16l-2 4H16z" fill="${PAPER}"/>`),
};
PIC.barrels = pic(`<path d="M10 8h24c5 9 5 19 0 28H10C5 27 5 17 10 8z" fill="${GOLD}"/><path d="M7 15h30M7 29h30" stroke-width="4"/><path d="M14 19l3 4 3-4 4 4 3-4 3 4" fill="${PAPER}"/>`); PIC.kitchen = pic(`<path d="M5 16C10 6 34 6 39 16z" fill="${RED}"/><path d="M9 17h26v14H9z" fill="${GOLD}"/><circle cx="15" cy="35" r="6" fill="${PAPER}"/><circle cx="30" cy="35" r="6" fill="${PAPER}"/><path d="M15 23l6 3M29 23l-6 3"/>`); PIC.pot = pic(`<path d="M6 17h32c2 14-4 22-16 22S4 31 6 17z" fill="#5a6078"/><path d="M5 16C10 9 34 9 39 16zM22 9V5" fill="${RED}"/><path d="M13 23l7 3M31 23l-7 3M15 32h14" stroke="${PAPER}"/>`);
const SAY = { lantern: 'Lantern', shrine: 'Shrine', gate: 'Gate', high: 'High road', boss: 'Boss', start: 'Start' };
const wave = p => 33 + Math.sin(p * 11 + .6) * 7, num = v => Math.max(0, Math.round(v)).toLocaleString('en-GB');
const line = (from, to) => { let d = ''; for (let i = 0; i <= 60; i++) { const p = from + (to - from) * i / 60; d += `${i ? 'L' : 'M'}${(p * 1000).toFixed(1)} ${wave(p).toFixed(1)}`; } return d; };
const CSS = `
#hud .journey{position:absolute;left:50%;top:8px;width:min(920px,calc(100vw - 760px));min-width:430px;height:94px;margin-left:calc(min(920px,max(430px,100vw - 760px))/-2);visibility:hidden;filter:drop-shadow(0 6px 8px rgba(43,32,48,.42))}
#hud .journey.on{visibility:visible}
#hud .journey .sheet{position:absolute;inset:7px 8px;background:linear-gradient(180deg,#a8261a 0 6px,#f2b233 6px 8px,transparent 8px calc(100% - 8px),#f2b233 calc(100% - 8px) calc(100% - 6px),#a8261a calc(100% - 6px)),repeating-linear-gradient(88deg,rgba(168,128,62,.10) 0 1px,transparent 1px 7px),${PAPER};border:solid ${INK};border-width:3px 0}
#hud .journey .way{position:absolute;inset:0 36px}
#hud .journey .way>svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
#hud .journey .way>svg path{vector-effect:non-scaling-stroke;fill:none;stroke-linecap:round}
#hud .journey .st{position:absolute;width:42px;height:42px;margin:-25px 0 0 -21px}#hud .journey .st svg{width:100%;height:100%;overflow:visible}
#hud .journey .st.gone{opacity:.42}#hud .journey .st.next{transform:scale(1.26)}#hud .journey .st.boss{width:52px;height:52px;margin:-31px 0 0 -26px}
#hud .journey .st.last{margin-left:-62px}#hud .journey .st.start{width:22px;height:22px;margin:-12px 0 0 -11px}
#hud .journey .seal{position:absolute;left:50%;top:50%;margin:-13px 0 0 -37px;width:74px;height:26px;border:3px solid ${RED};border-radius:5px;font:400 17px/20px var(--show);text-align:center;color:${RED};background:rgba(253,244,227,.86);transform:rotate(-14deg)}#hud .journey.on .seal{animation:seal .34s .42s cubic-bezier(.3,1.5,.5,1) backwards}@keyframes seal{0%{opacity:0;transform:scale(2.6) rotate(-30deg)}}#hud .journey .st.gone:has(.seal){opacity:1}
#hud .journey .best{position:absolute;top:5px;width:0;height:36px;border-left:3px dashed ${RED}}
#hud .journey .me{position:absolute;left:0;top:0;width:100%;height:0;will-change:transform}#hud .journey .me svg{position:absolute;left:-19px;top:-33px;width:38px;height:38px;overflow:visible}
#hud .journey .cap{position:absolute;left:0;right:0;bottom:9px;text-align:center;font:700 17px/1 var(--text);color:${INK};white-space:nowrap}#hud .journey .cap b{font:400 21px/1 var(--show);color:${RED}}
#hud .journey .rod{position:absolute;top:-3px;bottom:-3px;width:18px;border-radius:5px;border:3px solid ${INK};background:linear-gradient(90deg,#7d150e,#e2553f 34%,#c92f18 60%,#6b110b)}
#hud .journey .rod::before,#hud .journey .rod::after{content:"";position:absolute;left:-1px;right:-1px;height:12px;background:linear-gradient(90deg,#b87412,#ffe9a0 40%,#b87412);border:3px solid ${INK};border-radius:4px}
#hud .journey .rod::before{top:-8px}#hud .journey .rod::after{bottom:-8px}#hud .journey .rod.l{left:0}#hud .journey .rod.r{right:0}
@media(max-width:1250px){#hud .journey{width:min(700px,94vw);min-width:0;margin-left:calc(min(700px,94vw)/-2);top:176px;height:84px}#hud .journey.sum{top:12px}#hud .journey .way{inset:0 30px}
#hud .journey .st{width:31px;height:31px;margin:-19px 0 0 -15px}#hud .journey .st.boss{width:40px;height:40px;margin:-25px 0 0 -20px}#hud .journey .cap{font-size:15px}#hud .journey .cap b{font-size:18px}#hud .journey .best{height:26px}}
@media(orientation:landscape),(min-width:901px){#hud .journey.sum{left:2vw;top:12px;margin-left:0;min-width:0;width:min(920px,calc(91vw - min(470px,44vw)))}}
@media(max-height:620px){#hud .journey{zoom:.74}}
@media(max-width:1250px) and (max-height:620px){#hud .journey{top:12px;width:44vw;margin-left:-22vw}}`;
export function createJourney(root, { calm = () => false, busy = () => 0, seconds = 2 } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.className = 'journey'; el.setAttribute('role', 'img');
  el.innerHTML = `<div class="sheet"><div class="way"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="${line(0, 1)}" stroke="#c8ab74" stroke-width="7" stroke-dasharray="1 12"/><path class="done" stroke="${RED}" stroke-width="7"/></svg><div class="stops"></div><div class="me">${pic(`<path d="M9 23c0 11 6 17 13 17s13-6 13-17z" fill="#f0bd92"/><path d="M15 29v2M29 29v2" stroke-width="3.4"/><path d="M7 15h30v9H7z" fill="${PAPER}"/><path d="M10 15C5 5 16 1 22 4c6-3 17 1 12 11z" fill="#fff"/><circle cx="22" cy="19.5" r="3" fill="${RED}" stroke="none"/>`)}</div></div><div class="cap"></div></div><div class="rod l"></div><div class="rod r"></div>`;
  root.append(el); const q = s => el.querySelector(s), sheet = q('.sheet'), me = q('.me'), done = q('.done'), cap = q('.cap'), L = q('.rod.l'), R = q('.rod.r'), box = q('.stops');
  let stops = [], els = [], best = 0, held = '', open = false, timer = 0, wait = 0, p0 = -1, next = -2, near = -1, run = 0, truth = null;
  const at = s => { const a = stops[0]?.s ?? 0, b = stops[stops.length - 1]?.s ?? 1; return Math.min(1, Math.max(0, (s - a) / Math.max(1, b - a))); };
  const roll = out => { // paper is uncovered from the middle, the two rods ride its edges
    const n = ++run, half = el.clientWidth / 2 - 9, slow = calm(), ms = slow ? 160 : out ? 420 : 300, o = { duration: ms, easing: out ? 'cubic-bezier(.2,.9,.25,1.04)' : 'cubic-bezier(.6,0,.8,.4)', fill: 'both' };
    for (const e of [el, sheet, L, R]) e.getAnimations().forEach(a => a.cancel()); const play = (e, a, b) => e.animate(out ? [a, b] : [b, a], o); let last;
    if (slow) last = play(el, { opacity: 0 }, { opacity: 1 });
    else { play(sheet, { clipPath: 'inset(-24px 50%)' }, { clipPath: 'inset(-24px 0%)' }); play(L, { transform: `translateX(${half}px)` }, { transform: 'none' }); play(R, { transform: `translateX(${-half}px)` }, { transform: 'none' }); last = play(el, { opacity: 0, transform: 'translateY(-60%)' }, { opacity: 1, transform: 'none' }); }
    if (!out) last.onfinish = () => { if (n === run) { el.classList.remove('on', 'sum'); root.classList.remove('scrolling'); } };
  };
  const show = () => { clearTimeout(timer); if (open) return; open = true; el.classList.add('on'); root.classList.add('scrolling'); roll(true); };
  const hide = () => { clearTimeout(timer); if (!open || held) return; open = false; roll(false); };
  const api = {
    el, get open() { return open; },
    set(d) {
      // The rules (sim.journey) light lantern n when n sixths of the leg are run, where its post stands: every 80 m in the first leg, the fifth just before the boss gate. That is the truth here, whatever place was handed in.
      const S = [...d.stops].sort((a, b) => a.s - b.s), a0 = S[0]?.s ?? 0, b0 = S[S.length - 1]?.s ?? 1, all = S.filter(k => k.kind === 'lantern').length; let n = 0; truth = d.truth || null;
      stops = S.map(k => k.kind === 'lantern' ? { ...k, s: a0 + (b0 - a0) * ++n / (all + 1), last: n === all } : k).sort((a, b) => a.s - b.s || (a.kind === 'boss') - (b.kind === 'boss')); best = d.best || 0; p0 = near = -1; next = -2;
      box.innerHTML = stops.map(k => { const p = at(k.s); return `<div class="st ${k.kind}${k.last ? ' last' : ''}" style="left:${p * 100}%;top:${wave(p)}%">${PIC[k.id] || PIC[k.kind] || PIC.lantern}${k.beaten ? `<i class="seal">Beaten</i>` : ''}</div>`; }).join('') + (stops.length && best > stops[0].s && best < stops[stops.length - 1].s ? `<div class="best" style="left:${at(best) * 100}%"></div>` : ''); els = [...box.children];
    },
    move(s, force) {
      if (!open && !force || !stops.length) return; if (truth) s = stops[0].s + truth.k * (stops[stops.length - 1].s - stops[0].s); const p = Math.round(at(s) * 500) / 500;
      if (p !== p0) { p0 = p; me.style.transform = `translate(${p * 100}%,${(wave(p) / 100 * me.parentNode.clientHeight).toFixed(1)}px)`; done.setAttribute('d', line(0, p)); }
      let n = -1; for (let i = 0; i < stops.length; i++) if (stops[i].s > s && !stops[i].last) { n = i; break; } const far = n < 0 ? 0 : Math.ceil((stops[n].s - s) / 10) * 10;
      if (n !== next) for (let i = 0; i < stops.length; i++) { els[i].classList.toggle('gone', n < 0 || i < n); els[i].classList.toggle('next', i === n); }
      if (n !== next || far !== near) { next = n; near = far; const k = stops[n]; cap.innerHTML = k ? `<b>${k.name || SAY[k.kind]}</b> in ${num(far)} m` : '<b>The end of the road</b>'; el.setAttribute('aria-label', cap.textContent); }
    },
    unroll(s, secs = seconds) { const w = held ? 0 : Math.max(busy(), root.classList.contains('offer') ? 300 : 0); /* a bet sign has the place */ if (w > 0) { clearTimeout(wait); wait = setTimeout(() => api.unroll(s, secs), w + 60); return; } show(); api.move(s, true); if (!held) timer = setTimeout(hide, secs * 1000); },
    tuck() { if (!open || held) return; clearTimeout(timer); run++; open = false; el.classList.remove('on', 'sum'); root.classList.remove('scrolling'); }, // a big message needs the place
    hold(why, s) { held = why || ''; el.classList.toggle('sum', held === 'sum'); if (held) { show(); if (s !== undefined) api.move(s, true); } else hide(); },
    clear() { held = ''; clearTimeout(timer); clearTimeout(wait); run++; open = false; el.classList.remove('on', 'sum'); root.classList.remove('scrolling'); },
  };
  return api;
}
