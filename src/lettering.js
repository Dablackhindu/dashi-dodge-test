// Lettering: the two fonts, the painted paper, wood and brush strokes, and every call-out. English letters only.
// ONE STYLE TABLE: a call-out's colour, movement, size, rank and time are here and nowhere else.
//   fill = letters, move = how it arrives (MOVES), size = % of the picture's height, rank = the bigger one wins, ms = how long, back = what is painted behind it
export const INK = '#2b2030', PAPER = '#fdf4e3', RED = '#d8391f', GOLD = '#ffc93f';
export const CALLS = {
  near:    { fill: '#ffb9c8', move: 'streak', size: 6.2, rank: 1, ms: 720, back: 'ink' },
  note:    { fill: PAPER, move: 'rise', size: 6.5, rank: 2, ms: 1500, back: 'ink' },
  place:   { fill: '#c9efb4', move: 'banner', size: 8, rank: 3, ms: 1900, back: 'ink' },
  back:    { fill: GOLD, move: 'snap', size: 8, rank: 4, ms: 1300 },
  steal:   { fill: '#c7b8f2', move: 'snap', size: 9.5, rank: 4, ms: 1700 },
  power:   { fill: GOLD, move: 'burst', size: 10, rank: 4, ms: 1200 }, // its fill is the power's own colour (POWER_FILL)
  shield:  { fill: '#9fe0ff', move: 'split', size: 9.5, rank: 5, ms: 900 },
  streak:  { fill: GOLD, move: 'stack', size: 8.4, rank: 5, ms: 1500 },
  gauntlet:{ fill: PAPER, move: 'banner', size: 10, rank: 6, ms: 1700, back: 'red' },
  clear:   { fill: GOLD, move: 'burst', size: 11, rank: 6, ms: 1800 },
  betwin:  { fill: GOLD, move: 'burst', size: 11, rank: 6, ms: 1900 }, // bets_view.js: a bet won, a bet lost
  betlose: { fill: '#ffb3a1', move: 'banner', size: 8, rank: 5, ms: 2100, back: 'ink' },
  learn:   { fill: PAPER, move: 'plaque', size: 6.4, rank: 6, ms: 2300, back: 'wood' },
  stage:   { fill: GOLD, move: 'banner', size: 11, rank: 7, ms: 2200, back: 'ink' },
  hit:     { fill: '#ff4a2a', move: 'slam', size: 13, rank: 8, ms: 1400, back: 'ink' },
  move:    { rank: 9, ms: 950 }, // PATHBREAKER: drawn by hud.js, the biggest of all
  end:     { fill: PAPER, move: 'bleed', size: 12, rank: 10, ms: 2700, back: 'blot' },
};
export const POWER_FILL = { magnet: '#ff6a4d', shield: '#8fdcff', dash: '#ff9d2e', slow: '#bba9ff', multi: '#ffd24a', fortune: '#ffe08a', purge: '#9fe39b', cat: '#ffc2d0' };
// Movement. Everything is transform and opacity, and every one is fully there within 0.15 s.
const R3 = 'rotate(-3deg)', out = (...f) => f;
const MOVES = {
  streak: { box: out({ opacity: 0, transform: 'translateX(-46%) skewX(-22deg)' }, { opacity: 1, transform: 'translateX(3%) skewX(-14deg)', offset: .15 }, { opacity: 1, transform: 'translateX(5%) skewX(-12deg)', offset: .7 }, { opacity: 0, transform: 'translateX(46%) skewX(-24deg)' }) },
  rise: { box: out({ opacity: 0, transform: 'translateY(30%)' }, { opacity: 1, transform: 'none', offset: .09 }, { opacity: 1, transform: 'none', offset: .85 }, { opacity: 0, transform: 'translateY(-20%)' }) },
  slam: { box: out({ opacity: 0, transform: 'scale(2.7) rotate(7deg)' }, { opacity: 1, transform: 'scale(.92) rotate(-4deg)', offset: .08 }, { transform: 'translate(9px,-6px) rotate(-5deg)', offset: .12 }, { transform: 'translate(-8px,5px) rotate(-2.5deg)', offset: .16 }, { transform: 'translate(5px,3px) rotate(-4.4deg)', offset: .2 }, { transform: R3, offset: .25 }, { opacity: 1, transform: 'scale(1.03) ' + R3, offset: .82 }, { opacity: 0, transform: 'scale(.9) translateY(18%) ' + R3 }) },
  burst: { box: null }, // from the chef: made when it is called, because he moves
  split: { box: out({ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(1)', offset: .1 }, { opacity: 1, offset: .6 }, { opacity: 0 }), a: out({ transform: 'none' }, { transform: 'none', offset: .24 }, { transform: 'translate(-.9em,-.42em) rotate(-13deg)' }), b: out({ transform: 'none' }, { transform: 'none', offset: .24 }, { transform: 'translate(.9em,.42em) rotate(12deg)' }) },
  stack: { box: out({ opacity: 1 }, { opacity: 1, offset: .84 }, { opacity: 0, transform: 'scale(1.12)' }), line: i => ({ f: out({ opacity: 0, transform: `translateX(${i ? 70 : -70}%) scale(1.5)` }, { opacity: 1, transform: `scale(.95) rotate(${i ? 1.5 : -3}deg)`, offset: .7 }, { opacity: 1, transform: `rotate(${i ? 1 : -2.5}deg)` }), ms: 150, wait: i * 90 }) },
  banner: { box: out({ opacity: 1 }, { opacity: 1, offset: .84 }, { opacity: 0, transform: 'translateX(9%)' }), back: { f: out({ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }), ms: 170 }, word: { f: out({ opacity: 0, transform: 'translateX(-16%)' }, { opacity: 1, transform: 'none' }), ms: 140 } },
  plaque: { box: out({ opacity: 0, transform: 'translateY(-90%) rotate(0)' }, { opacity: 1, transform: 'translateY(0) rotate(4deg)', offset: .065 }, { transform: 'rotate(-3deg)', offset: .18 }, { transform: 'rotate(2deg)', offset: .31 }, { transform: 'rotate(-1deg)', offset: .44 }, { opacity: 1, transform: 'none', offset: .86 }, { opacity: 0, transform: 'translateY(-90%)' }) },
  snap: { box: out({ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }), letter: (i, n) => ({ f: out({ opacity: 0, transform: `translate(${((i * 37) % 11 - 5) * .3}em,${((i * 53) % 9 - 4) * .22}em) rotate(${(i * 71) % 90 - 45}deg)` }, { opacity: 1, offset: .35, transform: `translate(${((i * 29) % 11 - 5) * .22}em,${((i * 41) % 9 - 4) * .18}em) rotate(${(i * 47) % 70 - 35}deg)` }, { opacity: 1, transform: 'scale(1.18)', offset: .8 }, { opacity: 1, transform: 'none' }), ms: 330, wait: 0 }) },
  bleed: { box: out({ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'scale(1)', offset: .05 }, { opacity: 1, transform: 'scale(1.035)', offset: .8 }, { opacity: 0, transform: 'scale(1.05)' }), back: { f: out({ opacity: .3, transform: 'scale(.25)' }, { opacity: .92, transform: 'scale(.8)', offset: .12 }, { opacity: .92, transform: 'scale(1.06)' }), ms: 2600 } },
};
const FADE = [{ opacity: 0 }, { opacity: 1, offset: .09 }, { opacity: 1, offset: .85 }, { opacity: 0 }];

// ---- painted once, as small SVG pictures ----
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, f1 = v => v.toFixed(1), url = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const svg = (w, h, s, more = 'preserveAspectRatio="none"') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${more}>${s}</svg>`;
// a dry-brush ring: many thin arcs that start and stop raggedly, like one stroke of a loaded brush
export const brushRing = (colour, n = 26) => { let p = ''; for (let i = 0; i < n; i++) { const r = 66 + i / n * 23 + rnd() * 1.5, a = -1.9 + rnd() * .35, b = a + 5.35 + rnd() * .75 - Math.abs(i / n - .45) * .8, c = (q, z) => f1(100 + Math.cos(q) * z) + ' ' + f1(100 + Math.sin(q) * z * .97), m = (a + b) / 2; p += `<path d="M${c(a, r)}A${f1(r)} ${f1(r * .97)} 0 0 1 ${c(m, r)}A${f1(r)} ${f1(r * .97)} 0 0 1 ${c(b, r + 1.5)}" stroke-width="${f1(.7 + rnd() * 1.9)}"/>`; } return `<svg viewBox="0 0 200 200" fill="none" stroke="${colour}" stroke-linecap="round" aria-hidden="true">${p}</svg>`; };
// one straight stroke: solid in the middle, bristles at both ends
const band = colour => { let p = ''; for (let i = 0; i < 34; i++) { const y = 8 + i * 5.5, m = Math.abs(i / 33 - .5) * 2, a = 8 + rnd() * 46 + m * m * 60, b = 992 - rnd() * 90 - m * m * 90; p += `<path d="M${f1(a)} ${f1(y + rnd() * 3)}Q500 ${f1(y - 7 + rnd() * 3)} ${f1(b)} ${f1(y + rnd() * 5)}" stroke-width="${f1(m > .9 ? 3 : 6.6 + rnd() * 1.6)}"/>`; } return url(svg(1000, 200, `<g fill="none" stroke="${colour}" stroke-linecap="round">${p}</g>`)); };
const torn = (w, h, amp, step) => { const p = []; for (let x = 12; x < w - 12; x += step * (.6 + rnd() * .8)) p.push([x, 6 + rnd() * amp]); for (let y = 12; y < h - 12; y += step * (.6 + rnd() * .8)) p.push([w - 6 - rnd() * amp, y]); for (let x = w - 12; x > 12; x -= step * (.6 + rnd() * .8)) p.push([x, h - 6 - rnd() * amp]); for (let y = h - 12; y > 12; y -= step * (.6 + rnd() * .8)) p.push([6 + rnd() * amp, y]); return p.map(q => q.map(f1).join(' ')).join('L'); };
const paper = (w, h, amp = 6, step = 13) => { const d = torn(w, h, amp, step); let s = ''; for (let i = 0; i < 26; i++) s += `<path d="M${f1(rnd() * w)} ${f1(rnd() * h)}l${f1(8 + rnd() * 22)} ${f1(rnd() * 5 - 2)}" stroke="#d9c39a" stroke-width=".8" opacity=".5"/>`; return url(svg(w, h, `<path d="M${d}Z" fill="${INK}" opacity=".45" transform="translate(2 4)"/><path d="M${d}Z" fill="#fffaf0"/><path d="M${d}Z" fill="${PAPER}" stroke="#e6cfa2" stroke-width="3" transform="translate(${w * .012} ${h * .012}) scale(.976)"/>${s}`)); };
const wood = (w, h) => { let s = ''; for (let i = 0; i < 20; i++) { const y = 14 + rnd() * (h - 28); s += `<path d="M10 ${f1(y)}C${f1(w * .3)} ${f1(y - 6 + rnd() * 12)} ${f1(w * .6)} ${f1(y - 6 + rnd() * 12)} ${w - 10} ${f1(y + rnd() * 5)}" stroke="#4b2414" stroke-width="${f1(.6 + rnd() * 1.8)}" opacity="${f1(.25 + rnd() * .4)}"/>`; } const nail = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="${INK}"/><circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.7" fill="#d9a441"/>`; const d = torn(w, h, 3, 22); return url(svg(w, h, `<path d="M${d}Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M${d}Z" fill="#8a4a28"/><g fill="none">${s}</g><path d="M${d}Z" fill="none" stroke="#c98450" stroke-width="2.5" transform="translate(${w * .018} ${h * .03}) scale(.964 .94)"/>${nail(20, 20)}${nail(w - 20, 20)}${nail(20, h - 20)}${nail(w - 20, h - 20)}`)); };
const blot = () => { const lobes = [], N = 46; for (let i = 0; i < N; i++) { const a = i / N * 6.283, r = 1 - (i % 2) * (.07 + rnd() * .1) + (rnd() < .16 ? .12 : 0); lobes.push(f1(300 + Math.cos(a) * 265 * r) + ' ' + f1(100 + Math.sin(a) * 82 * r)); } let s = ''; for (let i = 0; i < 16; i++) { const a = rnd() * 6.283; s += `<circle cx="${f1(300 + Math.cos(a) * 285)}" cy="${f1(100 + Math.sin(a) * 92)}" r="${f1(1 + rnd() * 5)}"/>`; } return url(svg(600, 200, `<g fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"><path d="M${lobes.join('L')}Z"/>${s}</g>`)); };
const slash = () => { let p = ''; for (let i = 0; i < 12; i++) p += `<path d="M${f1(2 + i * 4 + rnd() * 5)} ${f1(10 + rnd() * 120 + i * 12)}Q${f1(30 + i * 5)} 300 ${f1(4 + i * 3 + rnd() * 5)} ${f1(590 - rnd() * 110 - i * 13)}" stroke-width="${f1(2.5 + rnd() * 4)}"/>`; return url(svg(100, 600, `<g fill="none" stroke="${RED}" stroke-linecap="round">${p}</g>`)); };
const seal = () => url(svg(200, 60, `<path d="M${torn(200, 60, 2.5, 9)}Z" fill="${RED}" stroke="${INK}" stroke-width="3"/><path d="M12 12H188V48H12Z" fill="none" stroke="${PAPER}" stroke-width="1.6" opacity=".75"/>`));

const at = p => new URL('../assets/fonts/' + p, import.meta.url).href;
export const LETTER_CSS = () => `
@font-face{font-family:"Dashi Display";src:url("${at('Takota.ttf')}");font-display:block}
@font-face{font-family:"Dashi Text";src:url("${at('Quicksand_Bold.otf')}");font-weight:100 900;font-display:block}
#hud{--ink:${INK};--paper:${PAPER};--red:${RED};--gold:#f2b233;--show:"Dashi Display","Dashi Text",sans-serif;--text:"Dashi Text",system-ui,sans-serif;--sheet:${paper(400, 420, 7, 14)};--strip:${paper(600, 90, 5, 12)};--row:${band(RED)};--wood:${wood(420, 380)};--board:${wood(560, 130)};--seal:${seal()};--b-ink:${band(INK)};--b-red:${band('#c92f18')};--b-gold:${band('#f2b233')};--blot:${blot()};--slash:${slash()}}
#hud .fx{position:absolute;inset:0;overflow:hidden}
#hud .fx>*{position:absolute;opacity:0;will-change:transform,opacity}
#hud .call{left:0;right:0;top:3.4%;text-align:center;transform-origin:50% 50%;font-size:9vh}
#hud .call.plaque{transform-origin:50% -60%}
#hud .call .in{position:relative;display:inline-block;padding:.08em .5em .12em;white-space:nowrap}
#hud .call .bk{position:absolute;z-index:-1;inset:-.12em -.9em -.16em;background:center/100% 100% no-repeat;transform-origin:0 50%}
#hud .call .bk.red{background-image:var(--b-red)}#hud .call .bk.ink{background-image:var(--b-ink)}#hud .call .bk.blot{background-image:var(--blot);inset:-.5em -1em;transform-origin:50% 50%}
#hud .call .bk.wood{background-image:var(--board);inset:-.2em -.35em -.3em}#hud .call .bk.wood::before,#hud .call .bk.wood::after{content:"";position:absolute;bottom:92%;height:26vh;width:.13em;background:repeating-linear-gradient(-35deg,#d9b36a 0 5px,#8f6a2f 5px 8px);left:14%;border:solid ${INK};border-width:0 2px}#hud .call .bk.wood::after{left:auto;right:14%}
#hud .lt,#hud .call .w{font-family:var(--show);font-weight:400;-webkit-text-stroke:.17em var(--ink);paint-order:stroke fill;stroke-linejoin:round;line-height:1.02;text-shadow:.035em .035em 0 var(--paper),-.035em -.035em 0 var(--paper),.035em -.035em 0 var(--paper),-.035em .035em 0 var(--paper),0 .1em .16em rgba(43,32,48,.45)}
#hud .call .w{position:relative;display:block}#hud .call .w span{display:inline-block;white-space:pre}#hud .call .w .ln{display:block}#hud .call .w .ln+.ln{margin-top:-.1em;font-size:1.12em}
/* the font's own + is tiny and reads as a minus, so it is painted: two strokes in the letters' colour, ink round them */
#hud .plus{display:inline-block;width:.56em;height:.56em;margin:0 .1em 0 .06em;vertical-align:.02em;transform:rotate(-5deg);overflow:visible}
#hud .call .w .a{display:block;clip-path:polygon(-9% -30%,109% -30%,109% 40%,78% 58%,64% 36%,47% 62%,31% 40%,16% 60%,-9% 46%)}#hud .call .w .b{position:absolute;inset:0;clip-path:polygon(-9% 46%,16% 60%,31% 40%,47% 62%,64% 36%,78% 58%,109% 40%,109% 130%,-9% 130%)}
#hud .call .sm{display:block;font:700 max(17px,2.4vh)/1.15 var(--text);color:var(--paper);-webkit-text-stroke:.24em var(--ink);paint-order:stroke fill;margin-top:.3em;white-space:normal}
#hud .call .sm.br{width:max-content;max-width:88vw;margin:.4em auto 0;padding:.4em 1.7em .5em;background:var(--b-ink) center/100% 100% no-repeat} /* a small line with nothing painted behind the call gets its own dark brush */
#hud .badge{left:26px;top:158px;transform-origin:0 50%;padding:9px 24px 10px;background:var(--seal) center/100% 100%;font:400 max(24px,3.2vh)/1 var(--show);color:var(--paper);white-space:nowrap}
#hud .chain{right:26px;top:158px;font-size:44px;color:${GOLD};transform-origin:100% 50%}
#hud .ring{left:0;top:0;width:44vh;height:44vh;margin:-22vh}#hud .ring svg{position:absolute;inset:0;overflow:visible}
#hud .stamp{left:50%;top:11.5%;width:23vh;height:23vh;margin:-11.5vh}#hud .stamp svg{width:100%;height:100%}
#hud .sweep{left:-12vw;right:-12vw;top:-1%;height:20%;background:center/100% 100% no-repeat}#hud .sweep.full{top:-6%;height:112%}
/* the gold of PATHBREAKER stays on the top and the two edges: the path is never covered */
#hud .goldbox{inset:0;overflow:hidden;opacity:1}#hud .goldbox.full{-webkit-mask:linear-gradient(#000 12%,transparent 25%),linear-gradient(90deg,#000 1%,transparent 8%),linear-gradient(270deg,#000 1%,transparent 8%);mask:linear-gradient(#000 12%,transparent 25%),linear-gradient(90deg,#000 1%,transparent 8%),linear-gradient(270deg,#000 1%,transparent 8%)}#hud .goldbox .sweep{position:absolute;opacity:0;will-change:transform,opacity}
#hud .stroke{left:-6vw;right:-6vw;top:3%;height:30%;background:var(--b-ink) center/100% 100% no-repeat;transform-origin:0 50%}
#hud .slash{top:6%;bottom:6%;width:max(46px,7vw);background:var(--slash) center/100% 100% no-repeat}#hud .slash.l{left:0}#hud .slash.r{right:0}
@media (orientation:portrait){#hud .call{top:26%}#hud .badge{left:12px;top:184px;font-size:22px}#hud .stamp{top:32%}#hud .sweep{top:21%;height:22%}#hud .stroke{top:22%;height:21%}#hud .chain{top:146px;font-size:36px}}
@media (max-height:620px){#hud .call{top:7%}#hud .badge{top:118px;font-size:20px}#hud .chain{top:146px;font-size:34px}}
@media (max-height:620px) and (orientation:landscape){#hud .call .sm{font-size:15px}}`;

// one drawn path, not four shadow filters: those cost 170 ms at the first hit
export const PLUS = `<svg class="plus" viewBox="0 0 56 56" aria-hidden="true"><path d="M20 3L36 1V20L55 19L53 36L36 35L37 54L19 53L20 36L1 37L3 20L20 21Z" fill="currentColor" stroke="${INK}" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/></svg>`;
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'), plus = t => esc(t).replace(/\+/g, PLUS);
export function createCalls(root, onBig) {
  const fx = document.createElement('div'); fx.className = 'fx'; fx.setAttribute('aria-hidden', 'true');
  const seg = n => { let s = ''; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + .82) / n * 6.283, c = q => f1(100 + Math.cos(q) * 78) + ' ' + f1(100 + Math.sin(q) * 78); s += `<path d="M${c(a)}A78 78 0 0 1 ${c(b)}"/>`; } return s; };
  fx.innerHTML = `<div class="goldbox"><div class="sweep"></div></div><div class="stroke"></div><div class="slash l"></div><div class="slash r"></div><div class="stamp gold">${brushRing('#f2b233')}</div><div class="stamp ink">${brushRing(INK)}</div><div class="stamp red">${brushRing(RED)}</div><div class="ring gold">${brushRing('#ffd24a', 18)}</div><div class="ring bits"><svg viewBox="0 0 200 200" fill="none" stroke="#9fe0ff" stroke-width="9" stroke-linecap="round">${seg(9)}</svg></div><div class="chain lt"></div><div class="badge"></div><div class="call"></div>`;
  root.append(fx); const $ = s => fx.querySelector(s), box = $('.call'), badge = $('.badge'), chain = $('.chain'), sweep = $('.sweep'), stroke = $('.stroke'), sl = [$('.slash.l'), $('.slash.r')], ring = $('.ring.gold'), bits = $('.ring.bits'), bit = [...bits.querySelectorAll('path')], stamps = { gold: $('.stamp.gold'), ink: $('.stamp.ink'), red: $('.stamp.red') };
  const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), on = new Map(), chef = { x: .5, y: .6 }; let rank = 0, until = 0, gone = 0, coins = 0, coinT = 0, queue = [], qt = 0;
  // one big message at a time: small news shrinks to the badge at the left, big news waits its turn (up to six seconds)
  const later = () => { clearTimeout(qt); if (queue.length) qt = setTimeout(() => { if (performance.now() < until || offer()) return later(); const q = queue.shift(); if (performance.now() - q.at < 6000) api.call(...q.say); later(); }, Math.max(offer() ? 250 : 60, until - performance.now() + 40)); }, offer = () => root.classList.contains('offer'); // offer: a bet sign is up and keeps the top place
  const run = (e, f, ms, wait = 0, easing = 'linear', fill = wait ? 'backwards' : 'none') => { const a = e.animate(f, { duration: ms, delay: wait, easing, fill }); on.set(e, a); a.onfinish = () => { if (on.get(e) === a) on.delete(e); }; return a; }, one = (e, ...a) => { on.get(e)?.cancel(); return run(e, ...a); };
  const small = (text, colour = '') => { badge.innerHTML = plus(text); one(badge, api.calm ? FADE : [{ opacity: 0, transform: 'scale(1.8) rotate(-8deg)' }, { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: .1 }, { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: .82 }, { opacity: 0, transform: 'scale(.9) rotate(-3deg)' }], 1300); };
  const api = {
    el: fx, chef, calm: !!mq?.matches, scroll: null, get rank() { return performance.now() < until ? rank : 0; }, get left() { return Math.max(0, gone - performance.now()); }, // ms until the big place is empty again
    hold(kind) { api.scroll?.tuck(); rank = CALLS[kind].rank; until = performance.now() + CALLS[kind].ms; gone = until + 250; on.get(box)?.cancel(); },
    // the only door for words over the game. Returns true when it was shown big.
    call(kind, text, sub = '', fill = '') {
      const c = CALLS[kind], now = performance.now(); if (now < until && c.rank < rank || c.rank < 8 && offer()) { if (c.rank >= 6 && queue.length < 2) { queue.push({ at: now, say: [kind, text, sub, fill] }); later(); } else small(text.replace('|', ' ')); return false; }
      if (api.scroll?.open) { if (c.rank < 5) { small(text); return false; } api.scroll.tuck(); }
      rank = c.rank; until = now + c.ms * .8; gone = now + c.ms; onBig?.(); const calm = api.calm, mv = MOVES[c.move], lines = c.move === 'stack' ? text.split('|') : null, n = lines ? Math.max(...lines.map(l => l.length)) * 1.12 : text.length + (text[0] === '+' ? .6 : 0);
      const word = lines ? lines.map(l => `<span class="ln">${esc(l)}</span>`).join('') : c.move === 'split' ? `<span class="a">${esc(text)}</span><span class="b">${esc(text)}</span>` : c.move === 'snap' ? [...text].map(l => `<span>${plus(l)}</span>`).join('') : plus(text);
      box.className = 'call ' + c.move; box.style.fontSize = `min(${f1(c.size * .78)}vh,${f1(178 / (n + (c.back ? 2.6 : .6)))}vw)`; box.innerHTML = `<div class="in">${c.back ? `<div class="bk ${c.back}"></div>` : ''}<div class="w" style="color:${fill || c.fill}">${word}</div>${sub ? `<div class="sm${c.back ? '' : ' br'}">${esc(sub)}</div>` : ''}</div>`;
      if (calm) { one(box, FADE, c.ms); return true; }
      const w = box.querySelector('.w'), bk = box.querySelector('.bk');
      if (c.move === 'burst') one(box, [{ opacity: 0, transform: `translate(${f1((chef.x - .5) * 100)}vw,${f1((chef.y - .16) * 100)}vh) scale(.12)` }, { opacity: 1, transform: 'scale(1.22) rotate(-4deg)', offset: Math.min(.12, 145 / c.ms) }, { transform: 'scale(.96) rotate(-2deg)', offset: .2 }, { opacity: 1, transform: 'rotate(-2deg)', offset: .82 }, { opacity: 0, transform: 'scale(1.15) rotate(-2deg)' }], c.ms); else one(box, mv.box, c.ms);
      if (mv.a) { run(w.children[0], mv.a, c.ms, 0, 'ease-in'); run(w.children[1], mv.b, c.ms, 0, 'ease-in'); }
      if (mv.line) [...w.children].forEach((e, i) => { const l = mv.line(i); run(e, l.f, l.ms, l.wait); });
      if (mv.letter) [...w.children].forEach((e, i) => { const l = mv.letter(i, n); run(e, l.f, l.ms, 0, 'ease-out'); });
      if (mv.back && bk) run(bk, mv.back.f, mv.back.ms, 0, 'ease-out'); if (mv.word) run(w, mv.word.f, mv.word.ms, 0, 'ease-out');
      return true;
    },
    badge: small,
    // coins in a row: one gold number by the score that counts up and grows with the chain
    coin(k = 1) { const now = performance.now(); coins = now - coinT < 1100 ? coins + k : k; coinT = now; if (coins < 3) return; const z = 1 + Math.min(coins, 40) / 50; chain.innerHTML = plus('+' + coins); one(chain, api.calm ? FADE : [{ opacity: 1, transform: `scale(${(z * 1.3).toFixed(2)}) rotate(-5deg)` }, { opacity: 1, transform: `scale(${z.toFixed(2)})`, offset: .16 }, { opacity: 1, transform: `scale(${z.toFixed(2)})`, offset: .75 }, { opacity: 0, transform: `scale(${z.toFixed(2)}) translateY(-30%)` }], 900); },
    stamp(colour, big = 1, ms = 750) { const e = stamps[colour]; for (const k in stamps) on.get(stamps[k])?.cancel(); one(e, api.calm ? [{ opacity: 0 }, { opacity: .45, offset: .15 }, { opacity: 0 }] : [{ opacity: 0, transform: `scale(${1.9 * big}) rotate(-25deg)` }, { opacity: .85, transform: `scale(${big}) rotate(0)`, offset: .13 }, { opacity: .7, transform: `scale(${big * 1.02})`, offset: .6 }, { opacity: 0, transform: `scale(${big * 1.1})` }], ms); },
    ring() { if (api.calm) return; ring.style.left = chef.x * 100 + '%'; ring.style.top = chef.y * 100 + '%'; one(ring, [{ opacity: 1, transform: 'scale(.15)' }, { opacity: .95, transform: 'scale(.95) rotate(30deg)', offset: .4 }, { opacity: 0, transform: 'scale(1.75) rotate(60deg)' }], 560, 0, 'cubic-bezier(.15,.7,.4,1)'); },
    shatter() { if (api.calm) return; bits.style.left = chef.x * 100 + '%'; bits.style.top = chef.y * 100 + '%'; one(bits, [{ opacity: 1, transform: 'scale(.8)' }, { opacity: 1, offset: .5 }, { opacity: 0, transform: 'scale(1.1)' }], 620); bit.forEach((e, i) => { const a = (i + .41) / bit.length * 6.283; run(e, [{ transform: 'none' }, { transform: 'none', offset: .12 }, { transform: `translate(${f1(Math.cos(a) * 120)}px,${f1(Math.sin(a) * 120)}px)` }], 620, 0, 'ease-out'); }); },
    // a brush stroke right across. full = the whole picture (PATHBREAKER only), thin enough to see the path through, gone in half a second
    sweep(colour, full = false) { if (api.calm) return; sweep.className = full ? 'sweep full' : 'sweep'; sweep.parentNode.className = full ? 'goldbox full' : 'goldbox'; sweep.style.backgroundImage = `var(--b-${colour})`; const o = full ? .62 : .8; one(sweep, [{ opacity: o, transform: 'translateX(-112%) rotate(-4deg)' }, { opacity: o, transform: 'translateX(0) rotate(-4deg)', offset: .42 }, { opacity: 0, transform: 'translateX(70%) rotate(-4deg)' }], full ? 560 : 480, 0, 'ease-out'); },
    slash() { const f = api.calm ? [{ opacity: 0 }, { opacity: .6, offset: .2 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scaleY(.2)' }, { opacity: 1, transform: 'scaleY(1)', offset: .2 }, { opacity: 0, transform: 'scaleY(1.05)' }]; for (const e of sl) one(e, f, 420); },
    stroke() { one(stroke, api.calm ? [{ opacity: 0 }, { opacity: .7, offset: .1 }, { opacity: 0 }] : [{ opacity: .94, transform: 'scaleX(0) rotate(-5deg)' }, { opacity: .94, transform: 'scaleX(1) rotate(-5deg)', offset: .09 }, { opacity: .85, transform: 'scaleX(1) rotate(-5deg)', offset: .4 }, { opacity: 0, transform: 'scaleX(1.02) rotate(-5deg)' }], 1500); },
    clear() { for (const a of on.values()) a.cancel(); on.clear(); clearTimeout(qt); queue.length = 0; rank = gone = until = coins = coinT = 0; },
  };
  mq?.addEventListener?.('change', () => { api.calm = mq.matches; });
  return api;
}
export const fontsReady = () => Promise.all(['40px "Dashi Display"', '40px "Dashi Text"'].map(f => document.fonts.load(f, 'Aa0'))).catch(() => {});
