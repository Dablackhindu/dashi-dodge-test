// Numbers, gauges and menus over the picture. Fonts, painted backgrounds and every call-out live in lettering.js.
// English only: no Japanese lettering anywhere until a Japanese reader has checked it, so big moments get a brush-ink ring instead.
import { DISHES } from './cook.js'; import { SKILLS } from './skills.js'; import { createBell, POWER_MOVE } from './bell.js'; import { LETTER_CSS, PLUS, createCalls, fontsReady } from './lettering.js';
const CSS = `${LETTER_CSS()}
#hud,#hud *{box-sizing:border-box;margin:0}
#hud{position:fixed;inset:0;pointer-events:none;color:var(--paper);font:700 20px/1.2 var(--text);user-select:none;-webkit-user-select:none}
#hud .play,#hud .screen,#hud .hint,#hud .move,#hud .marker,#hud .edge,#hud .shock,#hud .meter,#hud .age,#hud .pw{will-change:transform,opacity}
#hud.warm .play,#hud.warm .screen,#hud.warm .hint,#hud.warm .move,#hud.warm .marker,#hud.warm .edge,#hud.warm .shock,#hud.warm .pw{opacity:1!important;visibility:visible!important;display:block!important}#hud.warm .title{z-index:9}
#hud>.cover{position:absolute;inset:0;z-index:8;background:#f3cdb9;opacity:.985;display:none}#hud.warm>.cover{display:block}
#hud .play{position:absolute;inset:0;opacity:0;transition:opacity .4s}#hud .play.on{opacity:1}
#hud .out{text-shadow:0 0 3px var(--ink),0 0 3px var(--ink),0 2px 6px rgba(43,32,48,.75)}
#hud .age{position:absolute;left:26px;top:22px;width:124px;height:124px}
#hud .age svg{position:absolute;inset:0}
#hud .age .n{position:absolute;left:0;right:0;top:27px;height:52px;overflow:hidden;text-align:center;font:400 58px/52px var(--show);color:var(--ink)}#hud .age .n i{display:block;font-style:normal}
#hud .age .l{position:absolute;inset:80px 0 auto;text-align:center;font-size:14px;color:var(--ink)}
#hud .age.pop{animation:pop .5s}@keyframes pop{30%{transform:scale(1.22) rotate(-4deg)}}
#hud .cost{position:absolute;left:158px;top:30px;font-size:17px;padding:8px 20px 9px;background:var(--seal) center/100% 100%;white-space:nowrap;text-shadow:none!important}#hud .cost b{font:400 29px/1 var(--show);color:#ffe08a;margin-left:4px}
#hud .cost.last b{color:#fff;margin:0}
#hud .pips{position:absolute;left:164px;top:90px;display:flex;gap:7px}
#hud .pips i{width:20px;height:20px;border-radius:50% 50% 50% 14%;transform:rotate(-45deg);background:rgba(43,32,48,.5);border:2px solid rgba(253,244,227,.75);transition:background .15s,transform .15s}
#hud .pips i.on{background:#ff9fb5;border-color:#fff;transform:rotate(-45deg) scale(1.15)}
#hud .score{position:absolute;right:16px;top:12px;text-align:right;padding:14px 30px 14px 44px;background:var(--b-ink) center/112% 118%}
#hud .score .n{font-size:64px;line-height:.95;color:#ffd95e;white-space:pre;transform-origin:100% 50%}#hud .score .n i{display:inline-block;font-style:normal;width:.45em;text-align:center}#hud .score .n i.t{width:.17em}
#hud .score .r{font-size:22px;margin-top:7px;display:flex;gap:18px;justify-content:flex-end;align-items:center}
#hud .score .r span{display:inline-flex;gap:7px;align-items:center}
#hud .coin{width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at 38% 34%,#ffe9a0,#f2b233 58%,#b87412);box-shadow:0 0 0 2px var(--ink)}
#hud .star{width:20px;height:20px}
#hud .powers{position:absolute;left:28px;bottom:28px;display:flex;gap:12px}
#hud .pw{position:relative;width:66px;height:66px;display:none}#hud .pw.on{display:block}
#hud .pw svg{position:absolute;inset:0}#hud .pw .ring{transition:none}
#hud .pw b{position:absolute;right:-3px;bottom:-4px;font:400 21px/1.1 var(--show);background:var(--ink);border-radius:10px;padding:2px 7px}
#hud .meter{position:absolute;left:auto;top:auto;right:0;bottom:0}
#hud .marker{position:absolute;inset:auto;left:50%;top:14.5%;height:10.4vh;width:16.64vh;margin-left:-8.32vh;opacity:0}
#hud .edge{position:absolute;right:0;top:0;bottom:0;width:8vw;opacity:0;background:linear-gradient(to left,rgba(255,196,64,.85),rgba(255,170,40,.28) 45%,transparent)}
#hud .shock{position:absolute;right:calc(17vh - 60vh);bottom:calc(14vh - 60vh);width:120vh;height:120vh;border-radius:50%;border:1.6vh solid #ffcf5a;opacity:0}#hud .shock.go{animation:shock .7s cubic-bezier(.15,.7,.4,1)}@keyframes shock{0%{opacity:.95;transform:scale(.08)}60%{opacity:.4}100%{opacity:0;transform:scale(1)}}
#hud .move{position:absolute;left:0;right:0;top:2.5%;text-align:center;opacity:0}
#hud .move .w{position:relative;display:inline-block;font-family:var(--show);font-weight:400;font-size:min(12vh,13vw);line-height:1.02;padding:0 .3em;color:#ffc93f;-webkit-text-stroke:.16em var(--ink);paint-order:stroke fill;text-shadow:.03em .03em 0 var(--paper),-.03em -.03em 0 var(--paper),.03em -.03em 0 var(--paper),-.03em .03em 0 var(--paper)}
#hud .move .w span{display:block;will-change:transform,opacity}#hud .move .a{clip-path:polygon(0 -20%,100% -20%,100% 40%,78% 58%,64% 36%,47% 62%,31% 40%,16% 60%,0 46%)}#hud .move .b{position:absolute;inset:0;padding:0 .3em;clip-path:polygon(0 46%,16% 60%,31% 40%,47% 62%,64% 36%,78% 58%,100% 40%,100% 130%,0 130%)}
#hud .move kbd{display:block;width:max-content;margin:.1vh auto 0;font-size:3.7vh;font-weight:900}
#hud .move.go{animation:move 1.2s linear}@keyframes move{0%{opacity:0;transform:scale(2.7) rotate(-9deg)}9%{opacity:1;transform:scale(.93) rotate(-3deg)}13%{transform:translate(7px,-5px) rotate(-3.6deg)}17%{transform:translate(-6px,4px) rotate(-2.5deg)}21%{transform:translate(4px,2px) rotate(-3.3deg)}26%{transform:rotate(-3deg)}82%{opacity:1;transform:scale(1.03) rotate(-3deg)}100%{opacity:0;transform:scale(1.12) rotate(-3deg)}}
#hud .move.crack{animation:crack .62s ease-out}#hud .move.crack kbd{visibility:hidden}#hud .move.crack .a{animation:crackA .62s cubic-bezier(.3,0,.8,.6)}#hud .move.crack .b{animation:crackB .62s cubic-bezier(.3,0,.8,.6)}
@keyframes crack{0%,70%{opacity:1;transform:rotate(-3deg)}100%{opacity:0;transform:rotate(-3deg)}}@keyframes crackA{0%,18%{transform:none}100%{transform:translate(-1.3em,-.7em) rotate(-13deg)}}@keyframes crackB{0%,18%{transform:none}100%{transform:translate(1.3em,.55em) rotate(12deg)}}
@media (prefers-reduced-motion:reduce){#hud .move.go{animation:calm 1.2s linear}#hud .move.crack,#hud .move.crack .a,#hud .move.crack .b,#hud .shock.go{animation:none}@keyframes calm{0%,100%{opacity:0}15%,80%{opacity:1}}}
@keyframes ready{50%{transform:scale(1.09)}}
#hud kbd{font:inherit;font-size:.86em;background:var(--paper);color:var(--ink);border-radius:7px;padding:1px 10px 3px;text-shadow:none;box-shadow:0 2px 0 rgba(43,32,48,.65)}
#hud .hint{position:absolute;left:var(--hx,50%);bottom:2.2%;transform:translate(-50%,8px);padding:16px 38px 18px;font-size:21px;color:var(--ink);background:var(--strip) center/100% 100%;opacity:0;transition:opacity .3s,transform .3s;text-align:center;width:max-content;max-width:var(--hw,min(760px,94vw))}
#hud .hint.up{top:176px;bottom:auto}@media(max-height:620px){#hud .hint.up{top:92px}}
#hud:not(.touch) .onhand,#hud.touch .onkeys{display:none!important}
#hud .pz{position:absolute;right:16px;top:150px;width:54px;height:54px;padding:0;display:none;background:none}#hud .pz svg{display:block;width:100%;height:100%}#hud.touch .play.on .pz{display:block;pointer-events:auto}#hud.paused .pz{display:none!important}#hud.touch .chain{right:86px}
#hud.paused .rite{opacity:0!important;visibility:hidden!important;transition:none!important}
#hud .hint.on{opacity:1;transform:translate(-50%,0)}#hud .hint kbd{background:var(--ink);color:var(--paper)}
#hud .screen{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s}#hud .screen.on{opacity:1;visibility:visible}
#hud .card{pointer-events:auto;position:absolute;background:var(--sheet) center/100% 100%;color:var(--ink);padding:34px 40px;filter:drop-shadow(0 12px 18px rgba(43,32,48,.4))}
#hud .title{background:linear-gradient(90deg,transparent 45%,rgba(43,32,48,.66) 74%)}
#hud .title .in{position:absolute;right:6vw;top:50%;transform:translateY(-50%);width:min(520px,44vw)}
#hud h1{font:400 clamp(74px,11.4vw,210px)/.8 var(--show);color:#ff5432;-webkit-text-stroke:.09em var(--ink);paint-order:stroke fill;text-shadow:.03em .03em 0 var(--paper),-.03em -.03em 0 var(--paper),.03em -.03em 0 var(--paper),-.03em .03em 0 var(--paper),0 .08em .14em rgba(43,32,48,.6);transform:rotate(-4deg);transform-origin:0 50%}
#hud .sub{font-size:clamp(18px,1.55vw,25px);font-weight:700;margin:30px 0 24px;line-height:1.35}
#hud .ctl{display:grid;grid-template-columns:auto 1fr;gap:9px 16px;font-size:18px;align-items:center;margin-bottom:28px}
#hud .go{font:400 40px/1.1 var(--show)}#hud .go kbd{font-size:.8em}#hud .go.ok{animation:ready 1.5s ease-in-out infinite;transform-origin:left}
#hud .best{font-size:18px;margin-top:12px}#hud .credits{position:absolute;left:18px;bottom:12px;max-width:min(560px,46vw);font-size:12px;line-height:1.4}
#hud .pause{background:rgba(43,32,48,.45)}#hud .pause .card{left:50%;top:50%;transform:translate(-50%,-50%);width:min(430px,92vw);text-align:center;background-image:var(--wood);color:var(--paper);padding:38px 46px 42px}#hud .pause .card::before,#hud .pause .card::after{content:"";position:absolute;bottom:calc(100% - 14px);height:60vh;width:9px;left:62px;background:repeating-linear-gradient(-35deg,#d9b36a 0 5px,#8f6a2f 5px 8px);border:solid var(--ink);border-width:0 2px}#hud .pause .card::after{left:auto;right:62px}#hud .pause button{color:var(--paper)}
#hud h2{font:400 54px/1 var(--show);margin-bottom:14px}#hud .pause h2{color:#ffd95e;-webkit-text-stroke:.14em var(--ink);paint-order:stroke fill}
#hud button{display:block;width:100%;position:relative;font:inherit;font-size:21px;color:var(--ink);background:none;border:0;padding:12px 24px;cursor:pointer;text-align:center}
#hud button.sel,#hud .pause button.sel{background:var(--row) center/106% 116% no-repeat;color:#fff;transform:scale(1.05)}#hud button.sel::before{content:"";position:absolute;left:-6px;top:50%;width:17px;height:17px;margin-top:-9px;border-radius:50%;background:radial-gradient(circle at 38% 34%,#ffe9a0,#f2b233 58%,#b87412);box-shadow:0 0 0 3px var(--ink)}#hud button:focus-visible{outline:3px solid var(--gold)}
#hud .shrine .card{right:4vw;top:50%;transform:translateY(-50%);width:min(470px,44vw)}
#hud .shrine button{text-align:left;display:grid;grid-template-columns:1fr auto;gap:1px 12px;margin-bottom:6px}
#hud .shrine button small{grid-column:1/3;font-weight:600;font-size:16px}#hud .shrine .note{font-size:17px;color:var(--red);margin-top:8px}#hud .shrine .note:empty{display:none}#hud .shrine .card{padding-bottom:20px}#hud .shrine button:last-of-type{margin-bottom:0}
#hud .shrine p{font-size:18px;font-weight:700;margin-bottom:12px}
#hud .sum .card{right:5vw;top:50%;transform:translateY(-50%);width:min(470px,44vw)}
#hud .sum .big{font-size:96px;color:#ffc93f}#hud .sum dd{font:400 27px/1 var(--show)}#hud .sum .delta{font-size:20px;color:var(--red);margin:4px 0 16px}
#hud .sum dl{display:grid;grid-template-columns:1fr auto;gap:7px 20px;font-size:20px;margin-bottom:16px}#hud .sum dt{font-weight:600}#hud .sum dd{text-align:right}
#hud .sum .new{font-size:18px;font-weight:700;padding:10px 0 14px;border-top:2px solid rgba(43,32,48,.16)}#hud .sum .new:empty{display:none}
#hud .sum .left{text-align:center;font-size:16px;font-weight:600;margin-top:10px}
@media(max-height:620px){#hud .play,#hud .screen .card,#hud .title .in{zoom:.72}#hud .hint{font-size:16px;padding:10px 26px 11px}#hud .sum .card,#hud .shrine .card{zoom:.6}}
@media(orientation:portrait) and (max-width:700px){#hud .age{left:12px;top:12px}#hud .cost{left:12px;top:142px;padding:6px 16px 7px;font-size:15px}#hud .cost b{font-size:24px}#hud .pips{left:166px;top:150px;gap:5px}#hud .score{right:6px;padding:12px 18px 12px 26px}#hud .score .n{font-size:50px}#hud .score .r{font-size:18px;gap:12px}#hud .move{top:24%}#hud .hint{font-size:17px;padding:14px 28px 15px}#hud .pz{right:9px;top:117px;width:50px;height:50px}#hud .chain{top:122px}#hud:has(.hint.up.on) .call{top:33%}#hud:has(.hint.up.on) .move{top:32%}
#hud .title{background:linear-gradient(0deg,rgba(43,32,48,.8) 30%,transparent 78%)}#hud .title .in{left:7vw;right:7vw;width:auto;top:auto;bottom:92px;transform:none}#hud h1{font-size:25vw}#hud .sub{margin:22px 0 16px}#hud .ctl{font-size:16px;margin-bottom:18px}#hud .go{font-size:33px}#hud .credits{max-width:none;right:18px;font-size:11px}
#hud .shrine .card,#hud .sum .card{left:3vw;right:3vw;top:auto;bottom:3vh;transform:none;width:auto;padding:30px 34px}#hud .sum .big{font-size:76px}#hud button{padding:14px 20px}}
@media(prefers-reduced-motion:reduce){#hud *{animation-duration:.01s!important}}`;
const ICON = {
  magnet: ['#d8391f', '<path d="M22 44V31a11 11 0 0 1 22 0v13" stroke-width="8"/><path d="M18 44h8M40 44h8" stroke="#2b2030" stroke-width="5"/>'],
  shield: ['#2f7f9e', '<path d="M33 17l14 5v11c0 9-6 14-14 18-8-4-14-9-14-18V22z" fill="#fdf4e3" stroke="none"/>'],
  dash: ['#e98a1c', '<path d="M19 22l11 11-11 11M34 22l11 11-11 11" stroke-width="6"/>'],
  spring: ['#c9558a', '<path d="M20 18h26M20 48h26M22 24l22 5-22 5 22 5-22 5" stroke-width="4.5"/>'],
  twin: ['#00a5a8', '<path d="M24 24a5 5 0 1 0 .1 0M42 24a5 5 0 1 0 .1 0M16 48c0-14 16-14 16 0M34 48c0-14 16-14 16 0" stroke-width="4.5"/>'],
  dragon: ['#e98a1c', '<path d="M14 44c4-20 14 6 20-10 3-10 12-12 18-6l-6 4 6 4M44 26v1" stroke-width="5"/>'],
  multi: ['#c98a12', '<circle cx="27" cy="36" r="10" stroke-width="5"/><circle cx="40" cy="28" r="10" fill="#fdf4e3" stroke="none"/>'],
  purge: ['#3f8f5b', '<path d="M18 46C28 40 40 30 47 18M24 49c8-3 16-9 22-17" stroke-width="5"/>'],
};
const num = v => Math.floor(v).toLocaleString('en-GB');
export function createHud(root = document.body) {
  const st = document.createElement('style'); st.textContent = CSS + `
#hud .kitch{position:absolute;will-change:transform;left:22px;bottom:22px;display:flex;flex-direction:column;gap:9px;align-items:flex-start}
#hud .plate{display:flex;gap:7px;padding:7px 12px;border-radius:40px;background:#fdf4e3;border:3px solid #2b2030;box-shadow:0 4px 0 rgba(43,32,48,.45)}#hud .plate i{width:34px;height:34px;border-radius:50%;border:3px dashed rgba(43,32,48,.35)}
#hud .plate i:not([class=""]):not(:not([class])){border:3px solid #2b2030;transform:scale(1.1)}#hud .plate .nigiri{background:linear-gradient(#ff8a5c 52%,#fff6e6 52%)}#hud .plate .maki{background:radial-gradient(#ff8a5c 24%,#fff6e6 26% 56%,#24382c 58%)}#hud .plate .tempura{background:linear-gradient(120deg,#f0b04a 66%,#ff6a4d 66%)}#hud .plate .tuna{background:repeating-linear-gradient(120deg,#d83a4a 0 8px,#ff8f97 8px 11px)}#hud .plate .wasabi{background:radial-gradient(circle at 40% 35%,#c2ea86,#8ccb4a 60%)}
#hud .dish{display:none;font:700 19px/1 var(--text);color:#fdf4e3;background:#2b2030;border-radius:9px;padding:7px 12px}#hud .dish.on{display:block}#hud .dish::after{content:attr(data-t);margin-left:8px;color:#ffc93f}
#hud .sk{display:flex;gap:7px}#hud .sk>div{display:none;align-items:center;gap:8px;font:700 17px/1 var(--text);color:#fff;padding:7px 11px;border-radius:9px;border:3px solid #2b2030}#hud .sk>div[class]:not([class=""]){display:flex}#hud .sk .blade{background:#d8391f}#hud .sk .broth{background:#b9640c}#hud .sk .wind{background:#2f7a49}#hud .sk s{text-decoration:none;color:#ffe08a}
#hud .gates .card{left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,92vw);text-align:center}#hud .gates button{display:grid;grid-template-columns:1fr auto;gap:18px;text-align:left}#hud .gates button small{font-size:17px;align-self:center}@media(max-width:600px){#hud .gates button{grid-template-columns:1fr;gap:2px}}
#hud.fight .call.slam{left:1vw;right:62vw;top:25%;zoom:.55}
@media(max-width:900px){#hud .kitch{left:10px;bottom:10px;zoom:.72}#hud .sk{flex-direction:column}#hud.scrolling .cost,#hud.scrolling .pips{opacity:0}}`; document.head.append(st);
  const el = document.createElement('div'); el.id = 'hud'; const C = 2 * Math.PI * 52, tick = a => { const q = (a - 25) / 45 * Math.PI * 1.5 - Math.PI * 1.25; return `<path d="M${62 + Math.cos(q) * 45} ${62 + Math.sin(q) * 45}L${62 + Math.cos(q) * 59} ${62 + Math.sin(q) * 59}" stroke="#2b2030" stroke-width="3"/>`; };
  el.innerHTML = `
  <div class="play">
    <div class="age"><svg viewBox="0 0 124 124" aria-hidden="true"><circle cx="62" cy="62" r="60" fill="#fdf4e3"/><g fill="none" stroke-width="10" stroke-linecap="round" transform="rotate(135 62 62)"><circle cx="62" cy="62" r="52" stroke="rgba(43,32,48,.14)" stroke-dasharray="${C * 0.75} ${C}"/><circle class="arc" cx="62" cy="62" r="52" stroke="#d8391f" stroke-dasharray="0 ${C}"/></g>${tick(35)}${tick(55)}</svg><div class="n">25</div><div class="l">years old</div></div>
    <div class="cost">Next hit <b>+1</b></div><div class="pips" aria-label="Close calls in a row"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="score out"><div class="n lt">0</div><div class="r"><span><i class="coin"></i><b class="c">0</b></span><span><svg class="star" viewBox="0 0 24 24"><path d="M12 1.5l3.1 7 7.4.7-5.6 5 1.7 7.4L12 17.700l-6.600 3.900 1.700-7.400-5.600-5 7.400-.7z" fill="#9fe0ff" stroke="#2b2030" stroke-width="1.600"/></svg><b class="x">0</b> XP</span></div></div>
    <button type="button" class="pz" tabindex="-1" aria-label="Pause"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#2b2030" stroke="#fdf4e3" stroke-width="3"/><path d="M20 17v20M34 17v20" stroke="#fdf4e3" stroke-width="7" stroke-linecap="round"/></svg></button>
    <div class="powers">${Object.entries(ICON).map(([k, [c, g]]) => `<div class="pw" data-k="${k}"><svg viewBox="0 0 66 66"><circle cx="33" cy="33" r="31" fill="${c}" stroke="#2b2030" stroke-width="3"/><g fill="none" stroke="#fdf4e3" stroke-linecap="round" stroke-linejoin="round">${g}</g><circle class="ring" cx="33" cy="33" r="27.500" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="173 173" transform="rotate(-90 33 33)"/></svg><b></b></div>`).join('')}</div>
    <div class="kitch"><div class="plate"><i></i><i></i><i></i></div><div class="dish"></div><div class="sk"><div></div><div></div><div></div></div></div>
    <div class="edge"></div><div class="shock"></div><canvas class="marker" width="320" height="200" aria-hidden="true"></canvas>
    <div class="move"><div class="w"><span class="a">${POWER_MOVE}</span><span class="b" aria-hidden="true">${POWER_MOVE}</span></div><kbd>E</kbd></div>
    <canvas class="meter" role="img" aria-label="${POWER_MOVE} bell"></canvas></div>
  <div class="hint" role="status"></div>
  <div class="screen title on"><div class="in"><h1>Dashi<br>Dodge</h1><p class="sub out">Run the torii path. A hit will not stop you. It makes you older.</p>
    <div class="ctl out onhand"><span><kbd>Swipe left or right</kbd></span><span>Change lane</span><span><kbd>Swipe up</kbd></span><span>Jump</span><span><kbd>Swipe down</kbd></span><span>Slide, or drop fast from a jump</span><span><kbd>Tap the bell</kbd></span><span>Pathbreaker, once it is full</span></div>
    <div class="ctl out onkeys"><span><kbd>A</kbd> <kbd>D</kbd></span><span>Change lane (or arrows)</span><span><kbd>Space</kbd></span><span>Jump</span><span><kbd>S</kbd></span><span>Slide, or drop fast from a jump</span></div>
    <p class="go out">Sweeping the steps&hellip;</p><p class="best out"></p></div><p class="credits out">Voice: Vilaa2404 (CC BY 4.0). Taiko: whatsanickname4u, played by Dave Thayer (CC BY 3.0). Clappers: OtoLogic (CC BY 4.0). Recordings edited. Lettering: Takota by Khurasan, Quicksand by Andrew Paglinawan (SIL OFL).</p></div>
  <div class="screen pause" role="dialog" aria-label="Paused"><div class="card"><h2>Paused</h2><div class="menu"></div></div></div>
  <div class="screen gates" role="dialog" aria-label="Where to start"><div class="card"><h2>Where from?</h2><div class="menu"></div></div></div>
  <div class="screen sum" role="dialog" aria-label="Your run"><div class="card"><div>Score</div><div class="big lt">0</div><div class="delta"></div><dl></dl><div class="new"></div><div class="menu"></div><div class="left"></div></div></div>`;
  el.classList.toggle('touch', !!globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches); root.append(el); // same test as input.js: a phone never sees keyboard keys, not even while loading
  const $ = s => el.querySelector(s), last = {}, arc = $('.arc'), pips = [...el.querySelectorAll('.pips i')], pw = {}; for (const d of el.querySelectorAll('.pw')) pw[d.dataset.k] = { d, ring: d.querySelector('.ring'), n: d.querySelector('b'), was: -1 };
  const plate = [...el.querySelectorAll('.plate i')], dish = $('.dish'), slot = [...el.querySelectorAll('.sk>div')], skId = ['', '', ''], skLv = [0, 0, 0];
  const N = { age: $('.age .n'), ageBox: $('.age'), cost: $('.cost'), score: $('.score .n'), coins: $('.c'), xp: $('.x'), meter: $('.meter'), shock: $('.shock'), move: $('.move'), moveKey: $('.move kbd'), hint: $('.hint') };
  const calls = createCalls($('.play').parentNode, () => { if (N.move.classList.contains('go')) word(''); }); el.insertBefore(calls.el, N.hint); let ageWas = 25, scoreWas = '', cells = [];
  const bell = createBell(N.meter, $('.marker'), $('.edge'), p => api.ontoll?.(p)), KEY = { keys: 'E', mouse: 'E', pad: 'Y', touch: 'Tap' };
  const word = c => { N.move.classList.remove('go', 'crack'); void N.move.offsetWidth; if (c) N.move.classList.add(c); };
  const screens = { title: $('.title'), pause: $('.pause'), gates: $('.gates'), sum: $('.sum') }; let items = [], box = null, sel = 0, th;
  const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } }, again = e => { e.classList.remove('go', 'pop'); void e.offsetWidth; };
  const mark = () => { for (let i = 0; i < box.children.length; i++) { box.children[i].classList.toggle('sel', i === sel); box.children[i].setAttribute('aria-current', i === sel); } };
  const menu = (where, list, at = 0, pick) => { box = where; items = list; sel = at; box.replaceChildren(...list.map(([html, f], i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.innerHTML = html; b.onpointerenter = () => { if (sel !== i) { sel = i; pick?.(i); mark(); } }; b.onclick = () => { sel = i; pick?.(i); f(); }; return b; })); mark(); };
  const RUN = '<span class="onkeys">Press <kbd>Space</kbd> to run</span><span class="onhand">Tap to run</span>'; $('.pz').onpointerdown = () => api.onpause?.(); // on the press itself: Chrome can swallow the click of a tap that follows a swipe
  // a hint sits between the plate and the bell. Where there is no room for it (a phone held upright) it goes to the top, over the sky
  const fit = () => {
    const h = N.hint, k = $('.kitch').getBoundingClientRect(), b = N.meter.getBoundingClientRect(), W = innerWidth, big = bell.state.phase !== 'fill', l = k.right + 14, r = b.left + b.width * (big ? .06 : .58) - 14, up = r - l < 340;
    h.classList.toggle('up', up); if (up) { h.style.setProperty('--hx', '50%'); h.style.setProperty('--hw', '94vw'); if (calls.scroll?.open) calls.scroll.tuck(); return; }
    h.style.setProperty('--hx', '0px'); h.style.setProperty('--hw', Math.min(760, r - l) + 'px'); const w = h.offsetWidth / 2; h.style.setProperty('--hx', Math.max(l + w, Math.min(r - w, W / 2)) + 'px');
  }, refit = () => { if (N.hint.classList.contains('on')) fit(); };
  const api = {
    el, get screen() { return Object.keys(screens).find(k => screens[k].classList.contains('on')) || ''; },
    loading(t) { $('.go').textContent = t; }, goFor(page) { const g = $('.go'); if (g.classList.contains('ok')) g.innerHTML = page ? `<span class="onkeys">Press <kbd>Space</kbd> for ${page}</span><span class="onhand">Tap to run</span>` : RUN; },
    touch(b) { el.classList.toggle('touch', b); }, onpause: null,
    ready(best) { const g = $('.go'); g.innerHTML = RUN; g.classList.add('ok'); $('.best').textContent = best ? 'Best score ' + num(best) : ''; },
    show(name) { el.classList.toggle('paused', name === 'pause'); for (const k in screens) screens[k].classList.toggle('on', k === name); $('.play').classList.toggle('on', name !== 'title' && name !== 'sum' && name !== 'gates'); if (!name || name === 'title') items = []; if (name) N.hint.classList.remove('on'); },
    calls, // every word, stamp, ring and sweep over the game
    // the painted beats. Swap in checked characters here later: stamp(beat) is the only door.
    stamp(beat) {
      if (beat === 'hit') calls.stamp('ink', 1.15, 800); else if (beat === 'end') calls.stroke(); else if (beat === 'near') calls.slash(); else if (beat === 'power' || beat === 'cat') calls.ring(); else if (beat === 'shield') calls.shatter();
      else if (beat === 'gauntlet') calls.sweep('red'); else if (beat === 'stage') { calls.sweep('gold'); calls.stamp('gold', 1.1); } else if (beat === 'bell') calls.sweep('gold', true); else if (beat === 'gate') calls.stamp('red', 1.2); else calls.stamp('gold');
    },
    // the bell is full: ring, shock ring and the name of the move. When it is used the name cracks in two with the bell.
    bell, ontoll: null, get hinting() { return N.hint.classList.contains('up') && N.hint.classList.contains('on'); }, bellFull(device) { bell.full(); refit(); again(N.shock); if (!bell.state.calm) N.shock.classList.add('go'); N.moveKey.textContent = KEY[device] || 'E'; calls.hold('move'); word('go'); }, bellFire() { bell.fire(); calls.hold('move'); word('crack'); },
    unhint() { clearTimeout(th); N.hint.classList.remove('on'); },
    hint(html, ms = 4200) { clearTimeout(th); N.hint.innerHTML = html; fit(); N.hint.classList.add('on'); th = setTimeout(() => N.hint.classList.remove('on'), ms); },
    clear() { clearTimeout(th); calls.clear(); N.hint.classList.remove('on'); again(N.shock); word(''); bell.reset(); },
    // paint every panel and letter once behind the loading screen, or the first one shown costs half a second
    async warm(sim, steps = []) {
      await fontsReady(); bell.letters?.(); const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 +.,?!'; api.gates([[abc, abc, () => {}]]); api.summary({ score: 1234567890, was: 5, dist: 9, age: 61, coins: 2, near: 3, xp: 4, line: abc }, [['Run again', () => {}]]); api.pause([[abc, () => {}]]); api.hint(abc + '<kbd>' + abc + '</kbd>'); for (const k of ['hit', 'learn', 'stage', 'end']) { calls.clear(); calls.call(k, abc, abc); } calls.coin(99); calls.badge(abc); for (const b of ['hit', 'end', 'near', 'power', 'shield', 'stage', 'gate']) api.stamp(b);
      // Chrome builds a new paint recipe (up to 270 ms) the first time a panel is drawn in a new way. So all is drawn exactly as in play, under a cover that is
      // not quite solid (Chrome skips what a solid one hides), and once more in its settled state, when its own movement is over and it is painted into its parent.
      const cover = document.createElement('div'); cover.className = 'cover'; el.append(cover); const settle = () => { for (const a of el.getAnimations({ subtree: true })) { const t = a.effect.getComputedTiming(); if (t.iterations === Infinity || t.duration > 1e5) continue; if (a.effect.target.parentNode === calls.el) a.currentTime = t.delay + t.duration * .4; else a.finish(); } };
      api.show('title'); el.classList.add('warm'); const fake = { meter: 1, eventReady: true, asked: false }; api.bellFull('keys'); const next = () => new Promise(f => requestAnimationFrame(() => setTimeout(f, 4))); for (let i = 0; i < 5; i++) { N.age.textContent = '3456789'[i] + '8'; api.score('0123456789,'.slice(i * 2)); N.xp.textContent = N.coins.textContent = '0123456789,'.slice(i * 2); await next(); } for (let i = 0; i < 16; i++) { if (i === 11) api.bellFire(); fake.eventReady = i % 5 < 3; fake.asked = i % 5 === 4; bell.update(i === 8 ? 9 : 0.12, fake, ['keys', 'pad', 'touch'][i % 3]); await next(); } { const a = sim.age; for (const v of [25, 26, 28, 69, 25]) { sim.age = v; api.update(sim); again(N.ageBox); if (v > 25) N.ageBox.classList.add('pop'); await next(); settle(); await next(); } sim.age = a; ageWas = 25; } // the age figures rolling over, as at the first hit
      for (const f of steps) { for (let n = f()?.frames || 1; n > 0; n--) await next(); settle(); await next(); } /* a step may ask for that many real frames, so its movement is played, not only its end */ el.classList.remove('warm'); cover.remove(); for (const k in last) delete last[k]; api.clear(); await next();
    },
    // the plate, a dish and three skills, shown for the warm-up only
    larder(v) { for (let i = 0; i < 3; i++) { plate[i].className = v ? [['nigiri', 'maki', 'tempura'], ['tuna', 'wasabi', 'maki']][v - 1][i] : ''; slot[i].className = v ? ['blade', 'broth', 'wind'][i] : ''; slot[i].innerHTML = v ? Object.values(SKILLS).slice(i * 3, i * 3 + 3).map(k => `<b>${k.name}</b>`).join(' ') + '<s>III</s>' : ''; skId[i] = ''; skLv[i] = 0; } dish.textContent = v ? 'Golden nigiri' : ''; dish.classList.toggle('on', !!v); for (const k in pw) pw[k].d.classList.toggle('on', !!v); },
    gates(list) { menu($('.gates .menu'), list.map(([a, b, f]) => [`<span>${a}</span><small>${b}</small>`, f])); api.show('gates'); },
    pause(list, at) { menu($('.pause .menu'), list, at); api.show('pause'); },
    get at() { return sel; }, nav(d) { if (items.length) { sel = (sel + d + items.length) % items.length; mark(); } }, confirm() { items[sel]?.[1](); },
    summary(d, list) { $('.big').textContent = num(d.score); $('.delta').textContent = d.score > d.was ? (d.was ? `New best, ${num(d.score - d.was)} more than before` : 'Your first score') : `Best is ${num(d.was)}`; $('.sum dl').innerHTML = [['Distance', num(d.dist) + ' m'], ['Reached age', d.age], ['Coins', num(d.coins)], ['Close calls', d.near], ['XP left', num(d.xp)]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('.sum .new').textContent = d.line || ''; menu($('.sum .menu'), list); api.show('sum'); },
    // each figure has its own fixed place, so the score never jitters while it runs
    score(s) { if (s.length !== cells.length) { N.score.replaceChildren(...cells = [...s].map(c => { const i = document.createElement('i'); if (c === ',') i.className = 't'; return i; })); scoreWas = ''; } for (let i = 0; i < s.length; i++) if (s[i] !== scoreWas[i]) { cells[i].textContent = s[i]; cells[i].className = s[i] === ',' ? 't' : ''; } scoreWas = s; },
    pop() { if (!calls.calm) N.score.animate([{ transform: 'scale(1.16)' }, { transform: 'none' }], 180); },
    left(t, held) { set('left', held ? -1 : Math.ceil(t), v => { $('.sum .left').textContent = v < 0 ? 'Take your time' : `Running again in ${v}`; }); },
    update(sim) {
      set('age', sim.age, v => { if (v > ageWas && v - ageWas < 20 && !calls.calm) { const n = v - ageWas; N.age.innerHTML = Array.from({ length: n + 1 }, (_, i) => `<i>${ageWas + i}</i>`).join(''); for (const e of N.age.children) e.animate([{ transform: 'none' }, { transform: `translateY(${-100 * n}%)` }], { duration: 160 + n * 90, easing: 'cubic-bezier(.3,0,.2,1.25)', fill: 'forwards' }); } else N.age.textContent = v; ageWas = v; arc.style.strokeDasharray = `${C * 0.75 * Math.max(0.004, (v - 25) / 45)} ${C}`; again(N.ageBox); if (v > 25) N.ageBox.classList.add('pop'); });
      const cost = sim.deaths + 1, end = sim.age + cost >= 70; set('cost', end ? -cost : cost, () => { N.cost.classList.toggle('last', end); N.cost.innerHTML = end ? '<b>Last life</b>' : `Next hit <b>${PLUS}${cost}</b>`; });
      set('streak', sim.streak, v => { for (let i = 0; i < 5; i++) pips[i].classList.toggle('on', i < v); });
      set('score', Math.floor(sim.score), v => { api.score(num(v)); }); set('coins', sim.coinsGot, v => { N.coins.textContent = num(v); }); set('xp', Math.floor(sim.xp), v => { N.xp.textContent = num(v); });
      const ck = sim.cook, sk = sim.sk; if (ck) { const P = ck.plate; if (P[0] !== last.p0 || P[1] !== last.p1 || P[2] !== last.p2) for (let i = 0; i < 3; i++) { last['p' + i] = P[i]; plate[i].className = P[i]; } set('dish', ck.dish, v => { dish.textContent = v ? DISHES[v].name : ''; dish.classList.toggle('on', !!v); refit(); }); set('dishT', ck.dish && ck.left > 0 ? Math.ceil(ck.left) : 0, v => { dish.dataset.t = v ? v + ' s' : ''; }); }
      if (sk) for (let i = 0; i < 3; i++) { const id = sk.slots[i], v = id ? sk.lv[id] : 0; if (skId[i] !== id || skLv[i] !== v) { skId[i] = id; skLv[i] = v; const e = slot[i]; e.className = id ? SKILLS[id].style : ''; e.innerHTML = id ? `<b>${SKILLS[id].name}</b><s>${'I'.repeat(v)}</s>` : ''; refit(); } }
      set('fight', !!sim.boss.state, v => el.classList.toggle('fight', v));
      for (const k in pw) { const p = sim.powers[k]; if (!p) continue; const w = pw[k], v = p.on ? (p.t > 0 ? Math.ceil(p.t / p.full * 60) : 60) + p.n * 100 : -1; if (v !== w.was) { w.was = v; w.d.classList.toggle('on', p.on); if (p.on) { w.ring.style.strokeDashoffset = 173 - 173 * (v % 100) / 60; w.n.textContent = p.n > 1 ? 'x' + p.n : ''; w.n.style.display = p.n > 1 ? '' : 'none'; } } }
    },
  };
  return api;
}
