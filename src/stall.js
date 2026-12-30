// The night stall: goods on hooks, tried on the live chef, paid for with coins. Takes the place of the plain Shop list.
// ---- FOR THE INTEGRATOR ----
// game.js:
//   import { createStall, looksShelf } from './stall.js';
//   const stall = createStall({ hud, coins: () => shop.coins, shelves: [upgradeShelf, looksShelf(shop, wearOn(chef))], calm: () => hud.calls.calm, onClose: () => menus.title() });
//   In the words handler, BEFORE menus.word(w, mode):   if (stall.word(w)) return;
//   In the frame, right AFTER rig.title(clock, state):  if (stall.on) stall.pose(camera, chef.object, dt);
//   On start of a run:                                  stall.close();
// menus.js: where the Shop tab calls open('shop') (twice), call the new option onShop() instead; delete build.shop.
// A shelf is { name, items: () => [item], pick: id => 'bought' | 'worn' | 'poor' | 'full' | '', tryOn(item), restore() }; tryOn and restore may be left out.
// An item is { id, name, say, price, colour, shape: 'board' | 'band' | 'charm', sign (a short svg path in a 40 box), picture (svg or img, instead), level, max, owned, on, view: 'back' | 'front' }.
import { INK, PAPER, RED, GOLD } from './lettering.js'; import { emit } from './bus.js';
const num = v => Math.floor(v).toLocaleString('en-GB'), url = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
export const looksShelf = (shop, wear = () => {}) => ({ name: 'Looks', items: () => shop.list().map(k => ({ shape: 'board', view: 'back', say: 'A new face for your board.', ...k, colour: k.chip || k.colour, tint: k.colour })), pick: id => shop.pick(id), tryOn: k => wear({ ...k, colour: k.tint }), restore: () => shop.dress() });
const awning = url(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="110" viewBox="0 0 160 110"><g stroke="${INK}" stroke-width="5"><path d="M0-9H80V72a40 32 0 0 1-80 0Z" fill="#c92f18"/><path d="M80-9h80V72a40 32 0 0 1-80 0Z" fill="${PAPER}"/></g><path d="M0 60H160V70H0Z" fill="${INK}" opacity=".16"/><path d="M12 0V62M24 0V58" stroke="#ff7a5c" stroke-width="3" opacity=".5"/><path d="M92 0V62" stroke="#fff" stroke-width="4"/></svg>`);
const planks = url(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="200" viewBox="0 0 240 200"><path d="M0 0h240v200H0z" fill="#3a2238"/><g stroke="#241629" stroke-width="4"><path d="M0 0V200M60 0V200M120 0V200M180 0V200"/></g><g stroke="#57334b" stroke-width="2" fill="none"><path d="M18 0C24 60 12 120 20 200M44 0c-5 70 4 130-2 200M80 0c6 50-6 130 3 200M104 0c-4 60 5 120 0 200M140 0c6 80-6 120 2 200M164 0c-3 60 4 150 0 200M202 0c5 60-6 130 1 200M226 0c-6 80 4 110 0 200"/></g></svg>`);
const counter = url(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="220" viewBox="0 0 600 220" preserveAspectRatio="none"><path d="M0 0h600v220H0z" fill="#8a4a28"/><path d="M0 0h600v20H0z" fill="#c07a45"/><path d="M0 20h600v7H0z" fill="${INK}"/><g fill="none" stroke="#5d2f1a" stroke-width="2.4"><path d="M0 58c150-14 260 16 600 0M0 96c200 14 380-12 600 4M0 140c120-10 330 14 600-4M0 186c220 10 360-10 600 2M210 118c30-14 90-14 120 0-30 14-90 14-120 0"/></g></svg>`);
const gloss = 'fill="#fff" opacity=".32" stroke="none"';
const SHAPE = {
  board: k => `<path d="M33 8a7 7 0 0 1 14 0v14h9q8 0 8 8v66q0 10-10 10H26q-10 0-10-10V30q0-8 8-8h9z" fill="${k.colour}"/><circle cx="40" cy="11" r="3.4" fill="${INK}"/><path d="M27 36v56M40 34v62M53 36v56" stroke="${INK}" stroke-width="1.8" opacity=".28"/><path d="M22 32q0-4 5-4h4v68h-4q-5 0-5-4z" ${gloss}/>`,
  band: k => `<path d="M40 6v14" /><path d="M10 40c4-26 56-26 60 0 1 17-8 24-30 24S9 57 10 40z" fill="${INK}"/><path d="M8 38c14 10 50 10 64 0v18c-14 11-50 11-64 0z" fill="${k.colour}"/><circle cx="40" cy="54" r="7" fill="${PAPER}"/><path d="M62 60l13 36-12-5-7 9-3-37z" fill="${k.colour}"/>`,
  charm: k => `<path d="M40 4v16M31 24c-10-12 4-18 9-5 5-13 19-7 9 5z" fill="none" stroke="${PAPER}" stroke-width="4"/><path d="M22 28h36l10 14v56q0 8-8 8H20q-8 0-8-8V42z" fill="${k.colour}"/><path d="M12 44h56" /><path d="M20 52h40v44H20z" fill="${PAPER}"/><g transform="translate(20 54)" fill="none" stroke-width="4.6">${k.sign ? `<path d="${k.sign}"/>` : '<circle cx="20" cy="20" r="11"/>'}</g><path d="M17 48h5v50h-5z" ${gloss}/>`,
};
const draw = k => k.picture || `<svg viewBox="0 0 80 112" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${(SHAPE[k.shape] || SHAPE.charm)(k)}</svg>`;
const lamp = `<svg viewBox="0 0 100 150" stroke="${INK}" stroke-width="5" stroke-linejoin="round" aria-hidden="true"><path d="M50 0v22" fill="none"/><path d="M26 34h48c26 22 26 60 0 82H26C0 94 0 56 26 34z" fill="#ff7a3c"/><path d="M38 34c-14 22-14 60 0 82h24c14-22 14-60 0-82z" fill="#ffd27a" stroke="none"/><path d="M12 56h76M8 75h84M12 95h76" fill="none" stroke-width="2.4"/><path d="M28 22h44v12H28zM28 116h44v11H28z" fill="${INK}"/><path d="M50 127v22" stroke="${RED}" stroke-width="7"/></svg>`;
const CSS = `
#hud .stall{--g:min(14vh,8.6vw);--edge:59vw;--top:104px;--foot:23vh;overflow:hidden;background:none}
#hud.stalling .play,#hud.stalling .title,#hud.stalling .meta{visibility:hidden!important}
#hud .stall .dusk{position:absolute;inset:0 0 0 var(--edge);background:radial-gradient(ellipse at 50% 46%,transparent 40%,rgba(43,32,48,.62) 100%),linear-gradient(180deg,rgba(43,32,48,.4),transparent 40%)}
#hud .stall .wall{pointer-events:auto;position:absolute;left:0;top:0;width:var(--edge);bottom:var(--foot);background:linear-gradient(180deg,rgba(20,10,24,.75),transparent 34%),radial-gradient(ellipse at 50% 60%,rgba(255,170,80,.30),transparent 70%),${planks};padding:calc(var(--top) + 34px) 2.6vw 0;display:flex;flex-direction:column}
#hud .stall .post{position:absolute;top:0;bottom:0;width:30px;background:linear-gradient(90deg,#6b110b,#d8391f 35%,#a8261a 65%,#5a0e09);border:solid ${INK};border-width:0 4px}#hud .stall .post.a{left:calc(var(--edge) - 15px)}#hud .stall .post.b{right:-6px}
#hud .stall .awn{position:absolute;left:-10px;right:-10px;top:0;height:var(--top);background:${awning} 0 0/auto 100% repeat-x;filter:drop-shadow(0 9px 5px rgba(20,10,24,.55))}
#hud .stall .lamp{position:absolute;top:calc(var(--top) - 22px);width:min(8vh,84px);transform-origin:50% 0;animation:swayL 3.6s ease-in-out infinite;filter:drop-shadow(0 0 22px rgba(255,160,60,.75))}#hud .stall .lamp svg{display:block;width:100%}#hud .stall .lamp.a{left:calc(var(--edge) + 3vw)}#hud .stall .lamp.b{right:3vw;animation-delay:-1.4s}
@keyframes swayL{0%,100%{transform:rotate(-2.4deg)}50%{transform:rotate(2.4deg)}}
#hud .stall .shelves{display:flex;gap:14px;align-items:center;margin-bottom:2.4vh}
#hud .stall .shelves button{width:auto;font:400 min(38px,4vh)/1 var(--show);color:var(--paper);padding:12px 32px 14px;background:var(--board) center/100% 100%;opacity:.72;transform:none}
#hud .stall .shelves button.open{opacity:1;color:#ffd95e}#hud .stall .shelves button.sel{background:var(--row) center/106% 116% no-repeat;color:#fff;opacity:1}#hud .stall button.sel::before{display:none}
#hud .stall .shelves{flex:none}#hud .stall .hooks{position:relative;isolation:isolate;flex:1;min-height:0;align-content:start;overflow:hidden auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:none;padding-bottom:26px;display:grid;grid-template-columns:repeat(4,1fr);row-gap:1.4vh}
#hud .stall .hooks.below{-webkit-mask-image:linear-gradient(#000 calc(100% - 44px),transparent);mask-image:linear-gradient(#000 calc(100% - 44px),transparent)}
#hud .stall .more{position:absolute;left:50%;bottom:-15px;z-index:3;transform:translateX(-50%);width:auto;display:flex;gap:9px;align-items:center;font:700 min(20px,2.7vh)/1 var(--text);color:${INK};background:#ffc93f;border:3px solid ${INK};border-radius:20px;padding:6px 18px 7px;white-space:nowrap;touch-action:none}#hud .stall .more.none{display:none}
#hud .stall .more svg{width:17px;height:17px;animation:nod 1.1s ease-in-out infinite}#hud .stall .more.up svg{scale:1 -1}@keyframes nod{50%{transform:translateY(3px)}}
@media(min-height:621px) and (orientation:landscape){#hud .stall.beaded{--g:min(11.4vh,8.6vw)}}
#hud .stall .cell{position:relative;padding:0}
#hud .stall .cell::before{content:"";position:absolute;left:0;right:0;top:0;height:13px;background:linear-gradient(180deg,#ff7a5c,#c92f18 45%,#7d150e);border:solid ${INK};border-width:3px 0;z-index:0}
#hud .stall .good{display:block;padding:0;background:none;color:var(--paper);transform:none;font-size:min(24px,2.4vh);text-align:center}#hud .stall .good.sel{background:none;transform:none}
#hud .stall .good:focus-visible{outline:none}
#hud .stall .hang{display:block;position:relative;width:max-content;margin:0 auto;padding-top:calc(var(--g)*.22);transform-origin:50% 0;transition:transform .16s}
#hud .stall .hang::before{content:"";position:absolute;left:50%;top:5px;width:12px;height:calc(var(--g)*.24);margin-left:-3px;border:5px solid #d9b46a;border-left:0;border-top:0;border-radius:0 0 12px 0;filter:drop-shadow(0 0 0 ${INK})}
#hud .stall .hang>svg,#hud .stall .hang>img{display:block;height:var(--g);width:auto;margin:auto;filter:drop-shadow(0 8px 5px rgba(20,10,24,.55))}
#hud .stall .sel .hang{transform:scale(1.13)}#hud .stall .sel .hang>svg{animation:swing 1.1s ease-out;transform-origin:50% 0;filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 14px rgba(255,201,63,.95))}
@keyframes swing{0%{transform:rotate(0)}18%{transform:rotate(9deg)}42%{transform:rotate(-6deg)}66%{transform:rotate(3deg)}100%{transform:none}}
#hud .stall .is-poor .hang>svg{opacity:.62}
#hud .stall .tag{position:absolute;right:calc(var(--g)*-.24);bottom:calc(var(--g)*.1);z-index:1;background:var(--paper);color:var(--ink);border:3px solid var(--ink);border-radius:4px 12px 12px 4px;padding:3px 11px 4px;font:400 min(24px,2.7vh)/1 var(--show);transform:rotate(-6deg);white-space:nowrap}
#hud .stall .tag.own{background:#3f8f5b;color:#fff}#hud .stall .tag.on{background:var(--red);color:#fff}
#hud .stall .nm{display:block;margin-top:1.4vh;font-weight:700;text-shadow:0 0 4px var(--ink),0 2px 3px var(--ink)}#hud .stall .sel .nm{color:#ffd95e}
#hud .stall .beads{display:flex;justify-content:center;gap:7px;margin-top:7px;height:17px}#hud .stall .beads i{width:17px;height:17px;border-radius:50%;border:3px solid var(--ink);background:#6d5566}#hud .stall .beads i.f{background:radial-gradient(circle at 38% 34%,#ffe9a0,#f2b233 60%,#b87412)}
#hud .stall .front{pointer-events:auto;position:absolute;left:0;right:0;bottom:0;height:var(--foot);background:${counter} 0 0/100% 100%;border-top:4px solid ${INK};box-shadow:0 -10px 16px rgba(20,10,24,.4);display:grid;grid-template-columns:1fr auto auto;gap:0 30px;align-items:center;padding:calc(var(--foot)*.12) 3vw 0}
#hud .stall .what{min-width:0;background:var(--strip) center/100% 100%;color:var(--ink);padding:14px 40px 16px 5%;align-self:center;min-height:62%;display:grid;align-content:center}
#hud .stall .what h3{font:400 min(50px,5.2vh)/1 var(--show);color:var(--red);margin-bottom:5px}#hud .stall .what p{font-size:min(23px,2.4vh);line-height:1.2}#hud .stall .what .n{color:var(--red);font-weight:700}
#hud .stall .buy{width:auto;min-width:230px;font:400 min(46px,4.8vh)/1 var(--show);color:#fff;background:var(--b-red) center/112% 128% no-repeat;padding:22px 44px 24px;transform:none;-webkit-text-stroke:.14em var(--ink);paint-order:stroke fill}#hud .stall .buy.no{background-image:var(--b-ink);color:#cbb9a8}
#hud .stall .side{display:grid;gap:8px;justify-items:center}#hud .stall .purse{display:flex;gap:10px;align-items:center;font:400 min(38px,4vh)/1 var(--show);color:#ffd95e;-webkit-text-stroke:.14em var(--ink);paint-order:stroke fill;white-space:nowrap}
#hud .stall .purse i{width:30px;height:30px;border-radius:50%;border:4px solid var(--ink);background:radial-gradient(circle at 38% 34%,#ffe9a0,#f2b233 58%,#b87412)}
#hud .stall .shut{width:auto;color:var(--paper);background:var(--board) center/100% 100%;padding:10px 32px 12px;font-size:21px;transform:none}#hud .stall .shut.sel{background:var(--row) center/106% 116% no-repeat;color:#fff}
#hud .stall .sold{position:absolute;left:50%;top:52%;z-index:2;font:400 min(38px,4.4vh)/1 var(--show);color:#fff;background:var(--seal) center/100% 100%;padding:9px 20px 11px;transform:translate(-50%,-50%) rotate(-9deg);animation:sold .34s cubic-bezier(.2,1.6,.4,1)}@keyframes sold{0%{opacity:0;transform:translate(-50%,-50%) scale(2.4) rotate(6deg)}}
#hud.calm .stall *{animation:none!important;transition:none!important}
@media(orientation:portrait) and (max-width:900px){#hud .stall{--edge:100vw;--top:58px;--foot:196px;--g:min(9.6vh,17vw)}#hud .stall .dusk{inset:0}
#hud .stall .wall{top:39vh;border-top:5px solid ${INK};padding:14px 10px 0}#hud .stall .post.a{left:-14px;bottom:auto;height:39vh}#hud .stall .post.b{right:-14px;bottom:auto;height:39vh}#hud .stall .lamp{width:44px;top:40px}#hud .stall .lamp.a{left:9vw}#hud .stall .lamp.b{right:9vw}
#hud .stall .shelves{margin-bottom:12px;gap:8px;justify-content:center}#hud .stall .shelves button{font-size:23px;padding:10px 20px 12px}#hud .stall .hooks{row-gap:8px}#hud .stall .nm{display:none}#hud .stall .beads{gap:4px;margin-top:8px}#hud .stall .beads i{width:11px;height:11px;border-width:2px}
#hud .stall .sold{font-size:21px;padding:7px 12px 8px}#hud .stall .tag{font-size:17px;padding:2px 7px 3px;right:-14px;bottom:calc(var(--g)*-.12);border-width:2px}#hud .stall .front{grid-template-columns:1fr auto;grid-template-rows:1fr auto;padding:20px 12px 12px;gap:8px 10px}#hud .stall .what{grid-column:1/3;align-self:stretch;padding:9px 22px 10px}#hud .stall .what h3{font-size:27px;margin-bottom:2px}#hud .stall .what p{font-size:16px}
#hud .stall .buy{min-width:0;width:100%;font-size:27px;padding:13px 10px 15px;grid-row:2;grid-column:1}#hud .stall .side{grid-row:2;grid-column:2;grid-auto-flow:column;gap:10px}#hud .stall .purse{position:absolute;right:14px;top:calc(152px - 61vh);font-size:27px}#hud .stall .purse i{width:22px;height:22px;border-width:3px}#hud .stall .shut{padding:12px 22px 14px;font-size:18px}}
@media(max-height:620px) and (orientation:landscape){#hud .stall{--top:52px;--foot:25vh}#hud .stall .wall{padding-top:62px}#hud .stall .shelves{margin-bottom:8px}#hud .stall .shelves button{font-size:19px;padding:7px 18px 9px}#hud .stall .nm{display:none}#hud .stall .what{padding:6px 26px}#hud .stall .what h3{font-size:22px;margin:0}#hud .stall .what p{font-size:14px}#hud .stall .buy{min-width:0;font-size:22px;padding:10px 24px}#hud .stall .shut{padding:5px 18px 7px;font-size:15px}#hud .stall .purse{font-size:20px}#hud .stall .purse i{width:18px;height:18px;border-width:3px}#hud .stall .side{gap:3px}#hud .stall .tag{font-size:15px}}`;
export function createStall({ hud, coins, shelves, calm = () => false, onClose = () => {} }) {
  const root = hud.el, style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.className = 'screen stall'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Night stall');
  el.innerHTML = `<div class="dusk"></div><div class="wall"><div class="shelves"></div><div class="hooks"></div><button type="button" class="more none" tabindex="-1"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l7 7 7-7"/></svg><span></span></button></div><div class="post a"></div><div class="post b"></div><div class="lamp a">${lamp}</div><div class="lamp b">${lamp}</div><div class="awn"></div><div class="front"><div class="what" role="status"><h3></h3><p></p></div><button type="button" class="buy" tabindex="-1"></button><div class="side"><div class="purse"><i></i><span></span></div><button type="button" class="shut" tabindex="-1">Back</button></div></div>`;
  root.append(el); const q = s => el.querySelector(s), hooks = q('.hooks'), tabs = q('.shelves'), buy = q('.buy'), shut = q('.shut'), more = q('.more');
  let on = false, shelf = 0, sel = 0, zone = 'goods', items = [], note = '', sold = '', turn = .5, clock = 0, shown = 0, keyAt = 0, cam = null, near0 = 0; const COLS = 4;
  // more goods than fit: the shelf scrolls, and a sign on the counter's edge counts what is still hidden
  const look = () => { const H = hooks.clientHeight, y = hooks.scrollTop; if (!on || !H) return; let n = 0; items.forEach((_, i) => { const c = hooks.children[i]; if (c.offsetTop + c.offsetHeight * .75 > y + H) n++; }); const up = !n && y > 8; more.classList.toggle('none', !n && !up); more.classList.toggle('up', up); hooks.classList.toggle('below', n > 0); more.lastChild.textContent = n ? `${n} more below` : 'More above'; };
  const slide = top => hooks.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' }), reveal = () => { const c = hooks.children[sel]; if (!c) return; const y = hooks.scrollTop, lo = c.offsetTop - 4, hi = c.offsetTop + c.offsetHeight + 26 - hooks.clientHeight; if (y > lo) slide(lo); else if (y < hi) slide(hi); };
  hooks.onscroll = look; addEventListener('resize', look); more.onclick = () => slide(more.classList.contains('up') ? 0 : hooks.scrollTop + hooks.clientHeight * .75); hooks.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') e.stopPropagation(); }); // a finger on the shelf scrolls it, it does not steer
  const move = d => emit('menuMove', { dir: d, place: 'stall' }), yes = () => emit('menuConfirm', { place: 'stall' });
  const stateOf = k => k.on ? 'on' : k.max && k.level >= k.max ? 'full' : k.owned && !k.max ? 'own' : k.price > coins() ? 'poor' : 'buy';
  const tagOf = (k, s) => s === 'on' ? '<span class="tag on">On</span>' : s === 'full' ? '<span class="tag own">Full</span>' : s === 'own' ? '<span class="tag own">Yours</span>' : `<span class="tag">${k.price ? num(k.price) : 'Free'}</span>`;
  const mark = () => {
    [...hooks.children].forEach((c, i) => { const b = c.firstChild, y = zone === 'goods' && i === sel; if (b) { b.classList.toggle('sel', y); b.setAttribute('aria-current', y); } }); [...tabs.children].forEach((b, i) => { b.classList.toggle('open', i === shelf); b.classList.toggle('sel', zone === 'tabs' && i === shelf); }); shut.classList.toggle('sel', zone === 'back');
    const k = items[sel]; if (!k) return; const s = stateOf(k); q('h3').textContent = k.name; q('.what p').innerHTML = note ? `<span class="n">${note}</span>` : k.say || ''; q('.purse span').textContent = num(coins());
    buy.textContent = { on: 'Wearing', full: 'Full', own: 'Wear it', poor: num(k.price), buy: k.price ? `Buy for ${num(k.price)}` : 'Take it' }[s]; buy.classList.toggle('no', s === 'poor' || s === 'full' || s === 'on');
  };
  const fill = () => {
    items = shelves[shelf].items(); el.classList.toggle('beaded', items.some(k => k.max)); sel = Math.min(sel, Math.max(0, items.length - 1));
    hooks.replaceChildren(...Array.from({ length: Math.ceil(items.length / COLS) * COLS }, (_, i) => {
      const c = document.createElement('div'); c.className = 'cell'; const k = items[i]; if (!k) return c; const s = stateOf(k), b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'good is-' + s;
      b.innerHTML = `<span class="hang">${draw(k)}${tagOf(k, s)}${sold === k.id ? '<span class="sold">Sold</span>' : ''}</span><span class="nm">${k.name}</span>${k.max ? `<span class="beads">${Array.from({ length: k.max }, (_, n) => `<i class="${n < k.level ? 'f' : ''}"></i>`).join('')}</span>` : ''}`; b.setAttribute('aria-label', `${k.name}, ${s === 'buy' || s === 'poor' ? num(k.price) + ' coins' : s}`);
      b.onpointerenter = e => { if (e.pointerType === 'mouse' && performance.now() - keyAt > 600) go(i); }; b.onclick = e => { if (e.pointerType === 'mouse' || sel === i && zone === 'goods') { go(i); press(); } else { go(i); reveal(); } }; c.append(b); return c; })); mark(); look();
  };
  const go = i => { if (i === sel && zone === 'goods') return; move(Math.sign(i - sel) || 1); sel = i; zone = 'goods'; note = sold = ''; tryOn(); mark(); };
  const tryOn = () => { const h = shelves[shelf]; h.restore?.(); if (items[sel]) h.tryOn?.(items[sel]); };
  const to = i => { if (i === shelf && zone !== 'tabs') return; if (i !== shelf) { move(Math.sign(i - shelf)); shelves[shelf].restore?.(); shelf = i; sel = 0; note = sold = ''; hooks.scrollTop = 0; fill(); tryOn(); } mark(); };
  const press = () => {
    yes(); if (zone === 'back') return close(); if (zone === 'tabs') { zone = 'goods'; mark(); return; } const k = items[sel]; if (!k) return; const r = shelves[shelf].pick(k.id); sold = r === 'bought' ? k.id : '';
    note = r === 'poor' ? `You need ${num(k.price - coins())} more coins` : r === 'bought' ? 'Yours for good' : r === 'full' ? 'This is as good as it gets' : ''; fill(); tryOn();
  };
  function close() { if (!on) return; on = false; if (cam) { cam.clearViewOffset(); cam.near = near0; cam.updateProjectionMatrix(); cam = null; } shelves[shelf].restore?.(); el.classList.remove('on'); root.classList.remove('stalling'); onClose(); }
  shelves.forEach((h, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = h.name; b.onclick = () => { yes(); zone = 'goods'; to(i); }; tabs.append(b); });
  buy.onclick = () => { zone = 'goods'; press(); }; shut.onclick = () => { zone = 'back'; press(); }; shut.onpointerenter = e => { if (e.pointerType === 'mouse' && zone !== 'back') { move(1); zone = 'back'; mark(); } };
  const rect = { x: 0, y: 0, w: 1, h: 1 };
  return {
    el, close, get on() { return on; }, refresh: () => on && fill(),
    open(at = 0) { on = true; shelf = at; sel = 0; zone = 'goods'; note = sold = ''; shown = 0; fill(); tryOn(); el.classList.add('on'); root.classList.add('stalling'); hooks.scrollTop = 0; look(); },
    // True when the press was used here.
    word(w) {
      if (!on) return false; if (w === 'mute') return false; if (w === 'pause' || w === 'duck') { yes(); close(); return true; } if (w === 'enter' || w === 'space') { press(); return true; }
      const n = items.length, was = zone; note = sold = '';
      if (zone === 'tabs') { if (w === 'left' || w === 'right') to((shelf + (w === 'left' ? -1 : 1) + shelves.length) % shelves.length); else if (w === 'down') zone = 'goods'; }
      else if (zone === 'back') { if (w === 'up' || w === 'left') zone = 'goods'; }
      else if (w === 'left' || w === 'right') go((sel + (w === 'left' ? -1 : 1) + n) % n);
      else if (w === 'up') { if (sel >= COLS) go(sel - COLS); else zone = 'tabs'; } else if (w === 'down') { if (Math.floor(sel / COLS) < Math.floor((n - 1) / COLS)) go(Math.min(n - 1, sel + COLS)); else zone = 'back'; }
      if (zone !== was) move(w === 'up' || w === 'left' ? -1 : 1); mark(); keyAt = performance.now(); if (zone === 'goods') reveal(); return true;
    },
    // Puts the chef, live, in the open side of the stall. The camera walks round him: behind for things on his back, in front for the rest.
    pose(camera, who, dt) {
      clock += dt; const tall = innerHeight > innerWidth && innerWidth <= 900, W = innerWidth, H = innerHeight, k = items[sel];
      if (tall) { rect.x = .5; rect.w = .8; rect.y = (58 + H * .39) / 2 / H; rect.h = (H * .39 - 58) / H; } else { rect.x = .795; rect.w = .37; const a = H <= 620 ? 52 : 104, b = H * (H <= 620 ? .75 : .77); rect.y = (a + b) / 2 / H; rect.h = (b - a) / H; }
      const want = (k?.view === 'back' ? .5 : Math.PI - .45) + (calm() ? 0 : Math.sin(clock * .7) * .22); if (!shown) { turn = want; shown = 1; } else turn += (want - turn) * Math.min(1, dt * 5);
      if (tall) { // a small window high on a tall screen: stand close, level with him, and shift the lens, so nothing on the street comes between
        const as = W / H, D = 4.6, half = Math.max(1.75 / (2 * rect.h * .8), 1.3 / (2 * as * rect.w * .9)), p = who.position; if (!cam) { cam = camera; near0 = camera.near; }
        camera.position.set(p.x + Math.sin(turn) * D, p.y + .9, p.z + Math.cos(turn) * D); camera.rotation.set(0, turn, 0); camera.up.set(0, 1, 0); camera.fov = 2 * Math.atan(half / D) * 180 / Math.PI; camera.near = D - 1.5; camera.setViewOffset(W, H, (.5 - rect.x) * W, (.5 - rect.y) * H, W, H); return;
      }
      if (cam) { cam.clearViewOffset(); cam.near = near0; cam = null; }
      camera.fov = 30; const t = Math.tan(Math.PI / 12), as = W / H, D = Math.max(1.75 / (2 * t * rect.h * .8), 1.3 / (2 * t * as * rect.w * .9)), nx = rect.x * 2 - 1, ny = 1 - rect.y * 2, s = Math.sin(turn), c = Math.cos(turn), off = nx * t * as * D, p = who.position;
      camera.position.set(p.x + s * D - c * off, p.y + .9 - ny * t * D, p.z + c * D + s * off); camera.rotation.set(0, turn, 0); camera.up.set(0, 1, 0); camera.aspect = as; camera.updateProjectionMatrix();
    },
  };
}
