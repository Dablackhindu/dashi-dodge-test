// Words, numbers and gauges over the picture. Cream paper, ink and vermilion. English only: no Japanese lettering
// anywhere until a Japanese reader has checked it, so big moments get a brush-ink ring instead (see stamp).
import { SKILLS } from './sim.js'; import { createBell, POWER_MOVE } from './bell.js';
const CSS = `
#hud,#hud *{box-sizing:border-box;margin:0}
#hud{--ink:#2b2030;--paper:#fdf4e3;--red:#d8391f;--gold:#f2b233;position:fixed;inset:0;pointer-events:none;color:var(--paper);font:800 20px/1.15 "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums}
#hud .play,#hud .screen,#hud .hint,#hud .says,#hud .near,#hud .stamp,#hud .move,#hud .marker,#hud .edge,#hud .shock,#hud .meter,#hud .age,#hud .pw{will-change:transform,opacity}
#hud.warm .play,#hud.warm .screen,#hud.warm .hint,#hud.warm .says,#hud.warm .near,#hud.warm .stamp,#hud.warm .move,#hud.warm .marker,#hud.warm .edge,#hud.warm .shock,#hud.warm .pw{opacity:.02!important;visibility:visible!important;display:block!important;transition:none!important}#hud.warm .title{opacity:1!important}
#hud .play{position:absolute;inset:0;opacity:0;transition:opacity .4s}#hud .play.on{opacity:1}
#hud .out{text-shadow:0 0 3px var(--ink),0 0 3px var(--ink),0 2px 6px rgba(43,32,48,.75)}
#hud .age{position:absolute;left:26px;top:22px;width:124px;height:124px}
#hud .age svg{position:absolute;inset:0}
#hud .age .n{position:absolute;inset:27px 0 auto;text-align:center;font-size:47px;font-weight:900;color:var(--ink);letter-spacing:-.03em}
#hud .age .l{position:absolute;inset:78px 0 auto;text-align:center;font-size:14px;color:var(--ink)}
#hud .age.pop{animation:pop .5s}@keyframes pop{30%{transform:scale(1.22) rotate(-4deg)}}
#hud .cost{position:absolute;left:162px;top:41px;font-size:21px}#hud .cost b{font-size:27px;color:#ffd16b}
#hud .cost.last b{color:#ff8a6b}
#hud .pips{position:absolute;left:162px;top:85px;display:flex;gap:7px}
#hud .pips i{width:20px;height:20px;border-radius:50% 50% 50% 14%;transform:rotate(-45deg);background:rgba(43,32,48,.5);border:2px solid rgba(253,244,227,.75);transition:background .15s,transform .15s}
#hud .pips i.on{background:#ff9fb5;border-color:#fff;transform:rotate(-45deg) scale(1.15)}
#hud .score{position:absolute;right:20px;top:14px;text-align:right;padding:9px 18px 11px 24px;border-radius:20px;background:rgba(43,32,48,.46)}
#hud .score .n{font-size:50px;font-weight:900;letter-spacing:-.02em;line-height:1}
#hud .score .r{font-size:22px;margin-top:7px;display:flex;gap:18px;justify-content:flex-end;align-items:center}
#hud .score .r span{display:inline-flex;gap:7px;align-items:center}
#hud .coin{width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at 38% 34%,#ffe9a0,#f2b233 58%,#b87412);box-shadow:0 0 0 2px var(--ink)}
#hud .star{width:20px;height:20px}
#hud .powers{position:absolute;left:28px;bottom:28px;display:flex;gap:12px}
#hud .pw{position:relative;width:66px;height:66px;display:none}#hud .pw.on{display:block}
#hud .pw svg{position:absolute;inset:0}#hud .pw .ring{transition:none}
#hud .pw b{position:absolute;right:-3px;bottom:-4px;font-size:16px;background:var(--ink);border-radius:10px;padding:2px 7px}
#hud .meter{position:absolute;left:auto;top:auto;right:0;bottom:0}
#hud .marker{position:absolute;inset:auto;left:50%;top:14.5%;height:10.4vh;width:16.64vh;margin-left:-8.32vh;opacity:0}
#hud .edge{position:absolute;right:0;top:0;bottom:0;width:8vw;opacity:0;background:linear-gradient(to left,rgba(255,196,64,.85),rgba(255,170,40,.28) 45%,transparent)}
#hud .shock{position:absolute;right:calc(17vh - 60vh);bottom:calc(14vh - 60vh);width:120vh;height:120vh;border-radius:50%;border:1.6vh solid #ffcf5a;opacity:0}#hud .shock.go{animation:shock .7s cubic-bezier(.15,.7,.4,1)}@keyframes shock{0%{opacity:.95;transform:scale(.08)}60%{opacity:.4}100%{opacity:0;transform:scale(1)}}
#hud .move{position:absolute;left:0;right:0;top:6%;text-align:center;opacity:0}
#hud .move .w{position:relative;display:inline-block;font-size:min(10vh,11vw);line-height:1.12;font-weight:900;letter-spacing:-.035em;padding:0 .3em;color:#ffc93f;-webkit-text-stroke:.15em var(--ink);paint-order:stroke fill;font-style:italic}
#hud .move .w span{display:block;will-change:transform,opacity}#hud .move .a{clip-path:polygon(0 -20%,100% -20%,100% 40%,78% 58%,64% 36%,47% 62%,31% 40%,16% 60%,0 46%)}#hud .move .b{position:absolute;inset:0;padding:0 .3em;clip-path:polygon(0 46%,16% 60%,31% 40%,47% 62%,64% 36%,78% 58%,100% 40%,100% 130%,0 130%)}
#hud .move kbd{display:block;width:max-content;margin:.1vh auto 0;font-size:3.7vh;font-weight:900}
#hud .move.go{animation:move 1.2s linear}@keyframes move{0%{opacity:0;transform:scale(2.7) rotate(-9deg)}9%{opacity:1;transform:scale(.93) rotate(-3deg)}13%{transform:translate(7px,-5px) rotate(-3.6deg)}17%{transform:translate(-6px,4px) rotate(-2.5deg)}21%{transform:translate(4px,2px) rotate(-3.3deg)}26%{transform:rotate(-3deg)}82%{opacity:1;transform:scale(1.03) rotate(-3deg)}100%{opacity:0;transform:scale(1.12) rotate(-3deg)}}
#hud .move.crack{animation:crack .62s ease-out}#hud .move.crack kbd{visibility:hidden}#hud .move.crack .a{animation:crackA .62s cubic-bezier(.3,0,.8,.6)}#hud .move.crack .b{animation:crackB .62s cubic-bezier(.3,0,.8,.6)}
@keyframes crack{0%,70%{opacity:1;transform:rotate(-3deg)}100%{opacity:0;transform:rotate(-3deg)}}@keyframes crackA{0%,18%{transform:none}100%{transform:translate(-1.3em,-.7em) rotate(-13deg)}}@keyframes crackB{0%,18%{transform:none}100%{transform:translate(1.3em,.55em) rotate(12deg)}}
@media (prefers-reduced-motion:reduce){#hud .move.go{animation:calm 1.2s linear}#hud .move.crack,#hud .move.crack .a,#hud .move.crack .b,#hud .shock.go{animation:none}@keyframes calm{0%,100%{opacity:0}15%,80%{opacity:1}}}
@keyframes ready{50%{transform:scale(1.09)}}
#hud kbd{font:inherit;font-size:.86em;background:var(--paper);color:var(--ink);border-radius:7px;padding:1px 10px 3px;text-shadow:none;box-shadow:0 2px 0 rgba(43,32,48,.65)}
#hud .says{position:absolute;left:50%;translate:-50% 0;width:max-content;max-width:80vw;padding:8px 26px 11px;border-radius:20px;background:rgba(43,32,48,.62);top:13%;text-align:center;font-size:34px;font-weight:900;opacity:0;transform:translateY(-8px);transition:opacity .2s,transform .2s}
#hud .says.on{opacity:1;transform:none}#hud .says.aside{left:80%;top:24%}#hud .says small{display:block;font-size:20px;margin-top:3px}
#hud .near{position:absolute;left:50%;top:auto;bottom:34%;font-size:25px;opacity:0;white-space:nowrap}#hud .near.go{animation:near .7s ease-out}
@keyframes near{0%{opacity:0;transform:translate(90px,10px) scale(.8)}20%{opacity:1;transform:translate(90px,0) scale(1.08)}70%{opacity:1}100%{opacity:0;transform:translate(90px,-34px)}}
#hud .stamp{position:absolute;left:50%;top:17.5%;width:330px;height:330px;margin:-165px;opacity:0;z-index:-1}
#hud .stamp.go{animation:stamp .75s cubic-bezier(.2,1.2,.4,1)}@keyframes stamp{0%{opacity:0;transform:scale(1.9) rotate(-25deg)}18%{opacity:.5;transform:scale(1) rotate(0)}65%{opacity:.4}100%{opacity:0;transform:scale(1.05)}}
#hud .hint{position:absolute;left:50%;bottom:2.2%;transform:translate(-50%,8px);padding:12px 26px;font-size:22px;border-radius:14px;color:var(--ink);background:var(--paper);box-shadow:0 5px 18px rgba(43,32,48,.35);opacity:0;transition:opacity .3s,transform .3s;text-align:center;max-width:min(760px,90vw)}
#hud .hint.on{opacity:1;transform:translate(-50%,0)}#hud .hint kbd{background:var(--ink);color:var(--paper)}
#hud .screen{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s}#hud .screen.on{opacity:1;visibility:visible}
#hud .card{pointer-events:auto;position:absolute;background:var(--paper);color:var(--ink);border-radius:20px;padding:30px 34px;box-shadow:0 16px 50px rgba(43,32,48,.42)}
#hud .title{background:linear-gradient(90deg,transparent 50%,rgba(43,32,48,.62) 74%)}
#hud .title .in{position:absolute;right:6vw;top:50%;transform:translateY(-50%);width:min(520px,44vw)}
#hud h1{font-weight:900;font-size:clamp(54px,7.6vw,132px);line-height:.88;letter-spacing:-.045em;color:var(--paper);text-shadow:0 .045em 0 var(--red),0 .075em .14em rgba(43,32,48,.7)}
#hud .sub{font-size:clamp(18px,1.55vw,25px);font-weight:700;margin:30px 0 24px;line-height:1.35}
#hud .ctl{display:grid;grid-template-columns:auto 1fr;gap:9px 16px;font-size:18px;align-items:center;margin-bottom:28px}
#hud .go{font-size:27px}#hud .go.ok{animation:ready 1.5s ease-in-out infinite;transform-origin:left}
#hud .best{font-size:18px;margin-top:12px;opacity:.95}
#hud .pause{background:rgba(43,32,48,.45)}#hud .pause .card{left:50%;top:50%;transform:translate(-50%,-50%);min-width:360px;text-align:center}
#hud h2{font-weight:900;font-size:38px;letter-spacing:-.02em;margin-bottom:14px}
#hud button{display:block;width:100%;font:inherit;font-size:21px;color:var(--ink);background:none;border:0;border-radius:12px;padding:11px 18px;cursor:pointer;text-align:center}
#hud button.sel{background:var(--red);color:var(--paper)}#hud button:focus-visible{outline:3px solid var(--gold)}
#hud .shrine .card{right:4vw;top:50%;transform:translateY(-50%);width:min(430px,42vw)}
#hud .shrine button{text-align:left;display:grid;grid-template-columns:1fr auto;gap:1px 12px;margin-bottom:6px}
#hud .shrine button small{grid-column:1/3;font-weight:600;font-size:16px}#hud .shrine .note{font-size:17px;color:var(--red);margin-top:8px}#hud .shrine .note:empty{display:none}#hud .shrine .card{padding-bottom:20px}#hud .shrine button:last-of-type{margin-bottom:0}
#hud .shrine p{font-size:18px;font-weight:700;margin-bottom:12px}
#hud .sum .card{right:5vw;top:50%;transform:translateY(-50%);width:min(440px,42vw)}
#hud .sum .big{font-size:72px;font-weight:900;letter-spacing:-.04em;line-height:1}#hud .sum .delta{font-size:20px;color:var(--red);margin:4px 0 16px}
#hud .sum dl{display:grid;grid-template-columns:1fr auto;gap:7px 20px;font-size:20px;margin-bottom:16px}#hud .sum dt{font-weight:600}#hud .sum dd{text-align:right}
#hud .sum .new{font-size:18px;font-weight:700;padding:10px 0 14px;border-top:2px solid rgba(43,32,48,.16)}#hud .sum .new:empty{display:none}
#hud .sum .left{text-align:center;font-size:16px;font-weight:600;margin-top:10px}
@media(max-height:620px){#hud .play,#hud .screen .card,#hud .title .in{zoom:.72}}
@media(prefers-reduced-motion:reduce){#hud *{animation-duration:.01s!important}#hud .near.go,#hud .stamp.go{animation-duration:.7s!important}}`;
// A dry-brush ring: many thin arcs that start and stop raggedly, like one stroke of a loaded brush.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const brush = (colour, n = 26) => { let p = ''; for (let i = 0; i < n; i++) { const r = 66 + i / n * 23 + rnd() * 1.5, a = -1.9 + rnd() * 0.35, b = a + 5.35 + rnd() * 0.75 - Math.abs(i / n - 0.45) * 0.8, c = (q, z) => (100 + Math.cos(q) * z).toFixed(1) + ' ' + (100 + Math.sin(q) * z * 0.97).toFixed(1), m = (a + b) / 2; p += `<path d="M${c(a, r)}A${r.toFixed(1)} ${(r * 0.97).toFixed(1)} 0 0 1 ${c(m, r)}A${r.toFixed(1)} ${(r * 0.97).toFixed(1)} 0 0 1 ${c(b, r + 1.5)}" stroke-width="${(0.7 + rnd() * 1.9).toFixed(1)}"/>`; } return `<svg viewBox="0 0 200 200" fill="none" stroke="${colour}" stroke-linecap="round" aria-hidden="true">${p}</svg>`; };
const ICON = {
  magnet: ['#d8391f', '<path d="M22 44V31a11 11 0 0 1 22 0v13" stroke-width="8"/><path d="M18 44h8M40 44h8" stroke="#2b2030" stroke-width="5"/>'],
  shield: ['#2f7f9e', '<path d="M33 17l14 5v11c0 9-6 14-14 18-8-4-14-9-14-18V22z" fill="#fdf4e3" stroke="none"/>'],
  dash: ['#e98a1c', '<path d="M19 22l11 11-11 11M34 22l11 11-11 11" stroke-width="6"/>'],
  slow: ['#6a5aa8', '<path d="M22 18h22M22 48h22M25 19c0 9 16 19 16 28M41 19c0 9-16 19-16 28" stroke-width="4.5"/>'],
  multi: ['#c98a12', '<circle cx="27" cy="36" r="10" stroke-width="5"/><circle cx="40" cy="28" r="10" fill="#fdf4e3" stroke="none"/>'],
  purge: ['#3f8f5b', '<path d="M18 46C28 40 40 30 47 18M24 49c8-3 16-9 22-17" stroke-width="5"/>'],
};
const num = v => Math.floor(v).toLocaleString('en-GB');
export function createHud(root = document.body) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const el = document.createElement('div'); el.id = 'hud'; const C = 2 * Math.PI * 52, tick = a => { const q = (a - 25) / 45 * Math.PI * 1.5 - Math.PI * 1.25; return `<path d="M${62 + Math.cos(q) * 45} ${62 + Math.sin(q) * 45}L${62 + Math.cos(q) * 59} ${62 + Math.sin(q) * 59}" stroke="#2b2030" stroke-width="3"/>`; };
  el.innerHTML = `
  <div class="play">
    <div class="age"><svg viewBox="0 0 124 124" aria-hidden="true"><circle cx="62" cy="62" r="60" fill="#fdf4e3"/><g fill="none" stroke-width="10" stroke-linecap="round" transform="rotate(135 62 62)"><circle cx="62" cy="62" r="52" stroke="rgba(43,32,48,.14)" stroke-dasharray="${C * 0.75} ${C}"/><circle class="arc" cx="62" cy="62" r="52" stroke="#d8391f" stroke-dasharray="0 ${C}"/></g>${tick(35)}${tick(55)}</svg><div class="n">25</div><div class="l">years old</div></div>
    <div class="cost out">Next hit <b>+1</b></div><div class="pips" aria-label="Close calls in a row"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="score out"><div class="n">0</div><div class="r"><span><i class="coin"></i><b class="c">0</b></span><span><svg class="star" viewBox="0 0 24 24"><path d="M12 1.5l3.1 7 7.4.7-5.6 5 1.7 7.4L12 17.700l-6.600 3.900 1.700-7.400-5.600-5 7.400-.7z" fill="#9fe0ff" stroke="#2b2030" stroke-width="1.600"/></svg><b class="x">0</b> XP</span></div></div>
    <div class="powers">${Object.entries(ICON).map(([k, [c, g]]) => `<div class="pw" data-k="${k}"><svg viewBox="0 0 66 66"><circle cx="33" cy="33" r="31" fill="${c}" stroke="#2b2030" stroke-width="3"/><g fill="none" stroke="#fdf4e3" stroke-linecap="round" stroke-linejoin="round">${g}</g><circle class="ring" cx="33" cy="33" r="27.500" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="173 173" transform="rotate(-90 33 33)"/></svg><b></b></div>`).join('')}</div>
    <div class="edge"></div><div class="shock"></div><canvas class="marker" width="320" height="200" aria-hidden="true"></canvas>
    <div class="move"><div class="w"><span class="a">${POWER_MOVE}</span><span class="b" aria-hidden="true">${POWER_MOVE}</span></div><kbd>E</kbd></div>
    <canvas class="meter" role="img" aria-label="${POWER_MOVE} bell"></canvas>
    <div class="stamp gold">${brush('#f2b233')}</div><div class="stamp ink">${brush('#2b2030')}</div><div class="stamp red">${brush('#d8391f')}</div><div class="says out"></div><div class="near out"></div></div>
  <div class="hint" role="status"></div>
  <div class="screen title on"><div class="in"><h1>Dashi<br>Dodge</h1><p class="sub out">Run the torii path. A hit will not stop you. It makes you older.</p>
    <div class="ctl out"><span><kbd>A</kbd> <kbd>D</kbd></span><span>Change lane (or arrows)</span><span><kbd>Space</kbd></span><span>Jump</span><span><kbd>S</kbd></span><span>Slide, or drop fast from a jump</span></div>
    <p class="go out">Sweeping the steps&hellip;</p><p class="best out"></p></div></div>
  <div class="screen pause" role="dialog" aria-label="Paused"><div class="card"><h2>Paused</h2><div class="menu"></div></div></div>
  <div class="screen shrine" role="dialog" aria-label="Shrine"><div class="card"><h2>A quiet shrine</h2><p class="have"></p><div class="menu"></div><div class="note" role="status"></div></div></div>
  <div class="screen sum" role="dialog" aria-label="Your run"><div class="card"><div>Score</div><div class="big">0</div><div class="delta"></div><dl></dl><div class="new"></div><div class="menu"></div><div class="left"></div></div></div>`;
  root.append(el);
  const $ = s => el.querySelector(s), last = {}, arc = $('.arc'), pips = [...el.querySelectorAll('.pips i')], pw = {}; for (const d of el.querySelectorAll('.pw')) pw[d.dataset.k] = { d, ring: d.querySelector('.ring'), n: d.querySelector('b'), was: -1 };
  const N = { age: $('.age .n'), ageBox: $('.age'), cost: $('.cost'), score: $('.score .n'), coins: $('.c'), xp: $('.x'), meter: $('.meter'), shock: $('.shock'), move: $('.move'), moveKey: $('.move kbd'), says: $('.says'), near: $('.near'), stamp: { gold: $('.stamp.gold'), ink: $('.stamp.ink'), red: $('.stamp.red') }, hint: $('.hint') };
  const bell = createBell(N.meter, $('.marker'), $('.edge'), p => api.ontoll?.(p)), KEY = { keys: 'E', mouse: 'E', pad: 'Y', touch: 'Tap' };
  const word = c => { N.move.classList.remove('go', 'crack'); void N.move.offsetWidth; if (c) N.move.classList.add(c); };
  const screens = { title: $('.title'), pause: $('.pause'), shrine: $('.shrine'), sum: $('.sum') }; let items = [], box = null, sel = 0, ts, th;
  const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } }, again = e => { e.classList.remove('go', 'pop'); void e.offsetWidth; };
  const mark = () => { for (let i = 0; i < box.children.length; i++) box.children[i].classList.toggle('sel', i === sel); };
  const menu = (where, list, at = 0, pick) => { box = where; items = list; sel = at; box.replaceChildren(...list.map(([html, f], i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.innerHTML = html; b.onpointerenter = () => { if (sel !== i) { sel = i; pick?.(i); mark(); } }; b.onclick = () => { sel = i; pick?.(i); f(); }; return b; })); mark(); };
  const api = {
    el, get screen() { return Object.keys(screens).find(k => screens[k].classList.contains('on')) || ''; },
    loading(t) { $('.go').textContent = t; }, ready(best) { const g = $('.go'); g.innerHTML = 'Press <kbd>Space</kbd> to run'; g.classList.add('ok'); $('.best').textContent = best ? 'Best score ' + num(best) : ''; },
    show(name) { for (const k in screens) screens[k].classList.toggle('on', k === name); $('.play').classList.toggle('on', name !== 'title' && name !== 'sum'); if (!name || name === 'title') items = []; if (name) N.hint.classList.remove('on'); },
    // a brush-ink ring for the big beats. Swap in checked characters here later: stamp(beat) is the only door.
    stamp(beat) { const c = beat === 'hit' || beat === 'end' ? 'ink' : beat === 'near' ? 'red' : 'gold'; for (const k in N.stamp) again(N.stamp[k]); N.stamp[c].classList.add('go'); },
    says(t, small = '', ms = 1500, aside = false) { clearTimeout(ts); N.says.classList.toggle('aside', aside); N.says.textContent = t; if (small) { const s = document.createElement('small'); s.textContent = small; N.says.append(s); } N.says.classList.add('on'); ts = setTimeout(() => N.says.classList.remove('on'), ms); },
    // the bell is full: ring, shock ring and the name of the move. When it is used the name cracks in two with the bell.
    bell, ontoll: null, bellFull(device) { bell.full(); again(N.shock); if (!bell.state.calm) N.shock.classList.add('go'); N.moveKey.textContent = KEY[device] || 'E'; N.says.classList.remove('on'); word('go'); }, bellFire() { bell.fire(); word('crack'); },
    near(t) { N.near.textContent = t; again(N.near); N.near.classList.add('go'); },
    unhint() { clearTimeout(th); N.hint.classList.remove('on'); },
    hint(html, ms = 4200) { clearTimeout(th); N.hint.innerHTML = html; N.hint.classList.add('on'); th = setTimeout(() => N.hint.classList.remove('on'), ms); },
    clear() { clearTimeout(ts); clearTimeout(th); N.says.classList.remove('on'); N.hint.classList.remove('on'); again(N.near); for (const k in N.stamp) again(N.stamp[k]); again(N.shock); word(''); bell.reset(); },
    // paint every panel and letter once behind the loading screen, or the first one shown costs half a second
    async warm(sim) {
      const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 +.,?!'; api.shrine(sim, () => {}); api.summary({ score: 1234567890, was: 5, dist: 9, age: 61, coins: 2, near: 3, xp: 4, line: abc }, [['Run again', () => {}]]); api.pause([[abc, () => {}]]); api.hint(abc + '<kbd>' + abc + '</kbd>'); api.says(abc, abc); api.near(abc); N.near.classList.remove('go');
      api.show('title'); el.classList.add('warm'); const fake = { meter: 1, eventReady: true, asked: false }; api.bellFull('keys'); const next = () => new Promise(f => requestAnimationFrame(() => setTimeout(f, 30))); for (let i = 0; i < 5; i++) { N.age.textContent = '3456789'[i] + '8'; N.score.textContent = N.xp.textContent = N.coins.textContent = '0123456789,'.slice(i * 2); await next(); } for (let i = 0; i < 16; i++) { if (i === 11) api.bellFire(); fake.eventReady = i % 5 < 3; fake.asked = i % 5 === 4; bell.update(i === 8 ? 9 : 0.12, fake, ['keys', 'pad', 'touch'][i % 3]); await next(); } el.classList.remove('warm'); for (const k in last) delete last[k]; api.clear(); await next();
    },
    pause(list, at) { menu($('.pause .menu'), list, at); api.show('pause'); },
    nav(d) { if (items.length) { sel = (sel + d + items.length) % items.length; mark(); } }, confirm() { items[sel]?.[1](); },
    shrine(sim, f) {
      const h = sim.shrine, row = (a, b, c) => `<span>${a}</span><span>${b}</span><small>${c}</small>`, list = []; h.nameOf = null;
      for (let i = 0; i < h.n; i++) { const k = SKILLS[h.offers[i]]; list.push([row(k.name, k.xp + ' XP', k.does + (k.young ? '. Only learned before 35' : '')), f]); }
      list.push([row(h.sure ? 'Sure? Press again' : 'Give five years', '+5 years', h.n ? 'Learn ' + SKILLS[h.offers[0]].name.toLowerCase() + ' for free' : `Fill the ${POWER_MOVE} bell`), f], [row('Run on', '', 'Keep what you have'), f]);
      menu($('.shrine .menu'), list, h.sel, i => { if (h.sel !== i) { h.sel = i; h.sure = false; h.note = ''; api.shrineNote(sim); } });
      $('.have').textContent = `You have ${num(sim.xp)} XP. Skills last the whole run.`; api.shrineNote(sim); if (api.screen !== 'shrine') api.show('shrine');
    },
    shrineNote(sim) { const n = sim.shrine.note; $('.shrine .note').textContent = n === 'noXp' ? 'Not enough XP. Close calls earn it.' : n === 'tooOld' ? 'That can only be learned before 35.' : n === 'noRoom' ? 'You do not have five years to give.' : ''; },
    summary(d, list) { $('.big').textContent = num(d.score); $('.delta').textContent = d.score > d.was ? (d.was ? `New best, ${num(d.score - d.was)} more than before` : 'Your first score') : `Best is ${num(d.was)}`; $('.sum dl').innerHTML = [['Distance', num(d.dist) + ' m'], ['Reached age', d.age], ['Coins', num(d.coins)], ['Close calls', d.near], ['XP left', num(d.xp)]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('.sum .new').textContent = d.line || ''; menu($('.sum .menu'), list); api.show('sum'); },
    left(t, held) { set('left', held ? -1 : Math.ceil(t), v => { $('.sum .left').textContent = v < 0 ? 'Take your time' : `Running again in ${v}`; }); },
    update(sim) {
      set('age', sim.age, v => { N.age.textContent = v; arc.style.strokeDasharray = `${C * 0.75 * Math.max(0.004, (v - 25) / 45)} ${C}`; again(N.ageBox); if (v > 25) N.ageBox.classList.add('pop'); });
      const cost = sim.deaths + 1, end = sim.age + cost >= 70; set('cost', end ? -cost : cost, () => { N.cost.classList.toggle('last', end); N.cost.innerHTML = end ? '<b>Last life</b>' : `Next hit <b>+${cost}</b>`; });
      set('streak', sim.streak, v => { for (let i = 0; i < 5; i++) pips[i].classList.toggle('on', i < v); });
      set('score', Math.floor(sim.score), v => { N.score.textContent = num(v); }); set('coins', sim.coinsGot, v => { N.coins.textContent = num(v); }); set('xp', Math.floor(sim.xp), v => { N.xp.textContent = num(v); });

      for (const k in pw) { const p = sim.powers[k], w = pw[k], v = p.on ? (p.t > 0 ? Math.ceil(p.t / p.full * 60) : 60) + p.n * 100 : -1; if (v !== w.was) { w.was = v; w.d.classList.toggle('on', p.on); if (p.on) { w.ring.style.strokeDashoffset = 173 - 173 * (v % 100) / 60; w.n.textContent = p.n > 1 ? 'x' + p.n : ''; w.n.style.display = p.n > 1 ? '' : 'none'; } } }
    },
  };
  return api;
}
