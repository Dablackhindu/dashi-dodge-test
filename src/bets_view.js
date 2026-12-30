// SIGNS FOR THE FIVE BETS (contract 4, section 5). A sign at the top while a stand comes up: what he can win, what he can lose, that running past
// is free. Then a small tag beside "Next hit" while the bet runs. Also the small age sign and the score x of an OLD MASTER.
// ---- FOR THE INTEGRATOR (game.js) ----
//   import { createBetsView } from './bets_view.js';
//   const bets = createBetsView(hud.el, { calls: hud.calls, names: AGE_NAMES });   // after hud.calls.scroll is made. AGE_NAMES from './alive/age.js': the one table of names
//   bets.update(sim, dt);      // every frame in play, straight after hud.update(sim)
//   bets.clear();              // on a new run and on the title, beside hud.clear()
//   ...bets.warm()             // a list of steps: spread it into the list warmWords() returns, so hud.warm paints them behind the cover
//   betOn, betPass, betBank, betWin, betLose, boilStart, boilEnd must reach the bus (tell(name, d)): this file listens there.
// It reads sim.bet {id, step, s, lane, stake, prize, price, from, to, k, bank, close}, sim.s, sim.lane, sim.stage, sim.age, sim.sk, sim.hunter.hits.
// As bets.js does it: prize is coins, or 'food', 'dragon', 'auto'; price is coins, or 'years', 'bell', or the id of the skill at stake.
// DOUBLE OR DUST: the next lantern pays prize = stake x (bank + 2), up to x6, where he gets it in any lane. While it runs, s and lane are the next
// lantern's (s -1 = not hung yet). side = the lantern hangs in the side view, so he jumps for it.
import { INK, PAPER, RED, GOLD } from './lettering.js'; import { SKILLS } from './skills.js'; import { scoreMul } from './sim.js'; import { bus } from './bus.js';
export const NEAR = 42, SECS = 4, FAR = 62; // the sign drops 4 seconds before the stand (or lantern), never nearer than 42 m nor further than 62
const mult = b => Math.min(6, (b.bank || 0) + 2), pays = b => plain(b.prize) || (b.stake || 20) * mult(b), next = b => pays(b) < (b.stake || 20) * mult(b) ? pays(b) : (b.stake || 20) * Math.min(6, mult(b) + 1);
const pic = (s, w = 2.6) => `<svg viewBox="0 0 44 44" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${s}</svg>`;
export const PIC = {
  coin: pic(`<circle cx="22" cy="22" r="17" fill="${GOLD}"/><circle cx="22" cy="22" r="11" fill="#ffe28a" stroke="#b87412" stroke-width="2"/><path d="M22 16v12" stroke="#b87412" stroke-width="4"/>`),
  boss: pic(`<path d="M8 16L4 3l11 8M36 16l4-13-11 8" fill="${GOLD}"/><path d="M8 14c8-6 20-6 28 0 3 14-3 25-14 27C11 39 5 28 8 14z" fill="${RED}"/><path d="M12 19l8 4M32 19l-8 4" stroke-width="3.6"/><path d="M14 31h16l-2 4H16z" fill="${PAPER}"/>`),
  dust: pic(`<path d="M12 14h20c10 8 9 26-10 26S2 22 12 14z" fill="${GOLD}"/><path d="M10 9h24v5H10z" fill="#e8a11d"/><path d="M11 23c2-4 5-6 8-6" stroke="#fff3c4" stroke-width="3.4"/><path d="M27 20l-4 6 5 3-3 6" stroke-width="2.2"/>`),
  blind: pic(`<circle cx="21" cy="22" r="16" fill="#f0bd92"/><path d="M5 17c10-3 22-3 32 0v9c-10 3-22 3-32 0z" fill="#fdf4e3"/><path d="M36 18l6-6M37 22l6 4" stroke-width="5"/><path d="M36 18l6-6M37 22l6 4" stroke="${PAPER}" stroke-width="2"/><path d="M15 32c4 3 8 3 12 0"/>`),
  hunted: pic(`<path d="M7 17L5 5l11 6h12l11-6-2 12c4 10-4 22-15 22S3 27 7 17z" fill="#7a5138"/><path d="M14 27h16v9H14z" fill="#c98e74"/><path d="M19 30v3M25 30v3" stroke-width="3"/><path d="M12 35c-6-2-6-8-5-11M32 35c6-2 6-8 5-11" stroke="${INK}" stroke-width="6"/><path d="M12 35c-6-2-6-8-5-11M32 35c6-2 6-8 5-11" stroke="${PAPER}" stroke-width="3"/><path d="M12 18l6 3M32 18l-6 3" stroke-width="3.4"/>`),
  trial: pic(`<path d="M3 15c12 5 26 5 38 0v9c-12 5-26 5-38 0z" fill="${INK}"/><path d="M18 24L9 40l8 1 6-14M26 24l9 16-8 1-6-14" fill="${INK}"/><path d="M16 15h12v12H16z" fill="${RED}"/><path d="M11 36l6 1M33 36l-6 1" stroke="${GOLD}"/>`), // a master's belt, not a gate: gates and shrines are never part of a bet
  dragon: pic(`<path d="M5 34c3-13 12-1 16-9s-5-11 3-15c7-3 14 1 15 7l-8 1 6 4c-3 3-7 2-9 6-4 9-13 3-15 11z" fill="#e98a1c"/><path d="M31 13v1" stroke-width="4"/><path d="M26 9l-3-6M32 8l1-5"/>`),
  food: pic(`<path d="M5 26c0-6 34-6 34 0v7c0 6-34 6-34 0z" fill="#fff6e6"/><path d="M3 24c2-12 32-16 38-3-10 6-28 8-38 3z" fill="#ff7d52"/><path d="M14 16l5 7M23 14l4 7M31 14l3 5" stroke="#ffd2b8" stroke-width="2.4"/>`),
  years: pic(`<path d="M9 5h26M9 39h26" stroke-width="5"/><path d="M12 6c0 9 8 11 8 16s-8 7-8 16h20c0-9-8-11-8-16s8-7 8-16z" fill="${PAPER}"/><path d="M15 37c1-6 6-6 7-9 1 3 6 3 7 9z" fill="${GOLD}" stroke-width="1.6"/>`),
  skill: pic(`<path d="M10 9h24v26H10z" fill="${PAPER}"/><path d="M6 5h32v6H6zM6 33h32v6H6z" fill="${RED}"/><path d="M16 17h12M16 22h12M16 27h7" stroke-width="2.4"/>`),
  smash: pic(`<path d="M22 3l5 11 12-4-6 10 9 7-12 2 1 12-9-8-9 8 1-12-12-2 9-7L5 10l12 4z" fill="#96F028"/>`),
  nobell: pic(`<path d="M22 6c9 0 11 7 11 15 0 6 2 9 5 12H6c3-3 5-6 5-12 0-8 2-15 11-15z" fill="#a8a2ad"/><path d="M18 38h8" stroke-width="4"/><path d="M6 6l32 33" stroke="${INK}" stroke-width="8"/><path d="M6 6l32 33" stroke="#ff5a3c" stroke-width="4"/>`),
};
const plain = v => typeof v === 'number' && v > 0 ? v : 0, word = v => typeof v === 'string' && v ? SKILLS[v]?.name || v : '';
const bestSkill = sim => { let id = '', n = 0; const k = sim.sk; if (k) for (const i of k.slots) if (i && (k.lv[i] || 0) > n) { n = k.lv[i]; id = i; } return id; };
// ONE TABLE for every word on the signs. win and lose give [big, small, picture, words before a number].
export const BETS = {
  boss: { name: 'Boss Bet', rule: 'Beat the boss with no hit', win: b => [plain(b.prize) || b.stake * (b.mult || 2), `coins back for your ${b.stake}`, 'coin'], lose: b => [plain(b.price) || b.stake, 'coins, on any hit', 'coin'], goal: 'No hits' },
  dust: { name: 'Double or Dust', rule: 'The pot grows at each lantern', win: b => [(b.stake || 20) * 6, 'coins. Stop when you like', 'coin', 'Up to'], lose: b => [b.stake || 20, 'coins, on any hit', 'coin'], goal: 'One hit smashes it' },
  blind: { name: 'Blindfold', rule: '250 m. Things fade as they get close', win: () => ['Rare food', 'all the way', 'food'], lose: () => ['Double', 'years for every hit', 'years'], risk: 'Risk', goal: 'Hits cost double' },
  hunted: { name: 'Hunted', rule: '400 m. A giant boar is after you', win: () => ['Noodle Dragon', 'if you get away', 'dragon'], lose: (b, sim) => [word(b.price) || word(bestSkill(sim)) || 'Best skill', 'your skill, on the 2nd hit', 'skill'], goal: 'Two hits and he has you' },
  trial: { name: 'Master\'s Trial', rule: '600 m. 10 close calls. No hit', win: () => ['Auto Pathbreaker', 'for the rest of the run', 'smash'], lose: () => ['No bell', 'for the rest of the run', 'nobell'], goal: 'No hits' },
};
const WON = { boss: (d, stake) => plain(d.prize) > stake ? ['Bet won', `+${plain(d.prize)} coins`] : ['Bet off', 'No fair fight, so your coins are back'], dust: d => ['Pot is yours', `+${plain(d.prize)} coins`], blind: d => ['Eyes open', plain(d.prize) > 1 ? `You ate ${d.prize} rare pieces` : 'You ran it blind'], hunted: () => ['You got away', 'The Noodle Dragon is yours'], trial: () => ['Trial won', 'Everything breakable smashes itself now'] };
const LOST = { boss: d => ['Bet lost', `${plain(d.price)} coins gone. There is a next boss`], dust: d => ['Dust!', `${plain(d.price)} coins gone. Another pot comes later`], blind: () => ['Eyes open', 'The blindfold is off'], hunted: d => ['He got you', `${word(d.price) || 'Your best skill'} is gone. Shrines teach more`], trial: () => ['Trial lost', 'No bell for the rest of this run'] };
const AGES = { young: 'Young chef', adult: 'Head chef', old: 'Old master' };
const SX = Array.from({ length: 101 }, (_, i) => `scaleX(${i / 100})`); // made once, so a moving bar makes nothing new
const LANES = `<svg viewBox="0 0 66 40" aria-hidden="true"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="M25 4h5.300L20 36H3z"/><path d="M30.300 4h5.400L46 36H20z"/><path d="M35.700 4H41l22 32H46z"/></g></svg>`;
const ARROW = `<svg class="ar" viewBox="0 0 30 30" aria-hidden="true"><path d="M13 3L2 15l11 12v-7h15V10H13z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`;
const CSS = `
#hud .bsign{position:absolute;left:50%;top:0;width:41em;margin-left:-20.5em;font:700 clamp(11.9px,1.62vh,32px)/1.15 var(--text);color:${INK};visibility:hidden;will-change:transform,opacity;transform-origin:50% 0}
#hud .bsign.on{visibility:visible}
#hud .bsign .rope{position:absolute;top:-1em;height:1.6em;width:.42em;background:#d9b36a;border:solid ${INK};border-width:0 2px}#hud .bsign .rope.l{left:7em}#hud .bsign .rope.r{right:7em}
#hud .bsign .rod{position:absolute;left:-.7em;right:-.7em;top:.35em;height:.85em;border-radius:.4em;background:#c92f18;border:3px solid ${INK};z-index:1}
#hud .bsign .in{position:relative;margin-top:.8em;border:3px solid ${INK};background:${PAPER};box-shadow:0 5px 0 rgba(43,32,48,.38)}
#hud .bsign .hd{display:flex;align-items:center;gap:.55em;padding:.62em .8em .3em;background:${INK};color:${PAPER};white-space:nowrap}
#hud .bsign .hd i{width:2.3em;height:2.3em;flex:none;padding:.18em;border-radius:50%;background:#ffd98a}#hud .bsign .hd b{font:400 1.75em/1 var(--show);color:#ffd95e}#hud .bsign .hd span{font-size:1.12em;margin-left:auto}
#hud .bsign svg{display:block;width:100%;height:100%;overflow:visible}
#hud .bsign .two{display:grid;grid-template-columns:1fr 1fr}
#hud .bsign .h{display:grid;grid-template-columns:4em 1fr;grid-template-rows:auto auto auto;column-gap:.75em;align-items:center;padding:.5em .7em .6em .9em;color:#fff;min-height:7.2em}
#hud .bsign .win{background:#2a7346}#hud .bsign .lose{background:#ab2715;border-left:3px solid ${INK}}#hud .bsign .on2{background:#a65f0c}
#hud .bsign .h em{grid-column:1/3;justify-self:start;font:700 1.12em/1 var(--text);letter-spacing:.09em;text-transform:uppercase}
#hud .bsign .h i{width:4em;height:4em;grid-row:2/4}
#hud .bsign .h b{font:400 3.5em/.95 var(--show);-webkit-text-stroke:.15em ${INK};paint-order:stroke fill;color:#fff;align-self:end}#hud .bsign .h b.m{font-size:2.7em}#hud .bsign .h b.s{font-size:2.05em}#hud .bsign .h b u{font-size:.52em;text-decoration:none;margin-right:.35em}
#hud .bsign .h small{font-size:1.1em;align-self:start;padding-top:.12em}
#hud .bsign .ft{display:grid;grid-template-columns:1fr 1fr;align-items:center;border-top:3px solid ${INK};height:2.4em;font-size:1.38em;white-space:nowrap}
#hud .bsign .yes,#hud .bsign .no{display:flex;align-items:center;gap:.5em;height:100%;padding:0 .75em}#hud .bsign .no{border-left:3px solid ${INK}}
#hud .bsign .yes>i{width:2.9em;height:1.75em;flex:none}#hud .bsign .yes i path{fill:#e3d3b0}
#hud .bsign[data-l="-1"] .yes i path:nth-child(1),#hud .bsign[data-l="0"] .yes i path:nth-child(2),#hud .bsign[data-l="1"] .yes i path:nth-child(3){fill:${GOLD}}
#hud .bsign .ar{width:1.5em;height:1.5em;flex:none;display:none}#hud .bsign[data-g="l"] .ar,#hud .bsign[data-g="r"] .ar{display:block}#hud .bsign[data-g="r"] .ar{transform:scaleX(-1)}
#hud .bsign[data-g="up"] .ar{display:block;transform:rotate(90deg)}#hud .bsign[data-l="9"] .yes>i{display:none}
#hud .bsign[data-g="in"] .yes{background:${GOLD}}#hud .bsign[data-g="in"] .no{opacity:.55}
#hud .bsign .sl{position:absolute;left:50%;top:50%;width:7.2em;margin:-1em 0 0 -3.6em;padding:.24em 0 .3em;text-align:center;font:400 2.5em/1 var(--show);color:${PAPER};background:var(--seal) center/100% 100%;opacity:0}
#hud .btag{position:absolute;left:158px;top:124px;width:19.5em;height:4.3em;font:700 clamp(13px,1.5vh,28px)/1.1 var(--text);color:${INK};background:${PAPER};border:3px solid ${INK};border-radius:.5em;box-shadow:0 4px 0 rgba(43,32,48,.38);display:grid;grid-template-columns:3.7em 1fr;visibility:hidden;will-change:transform,opacity;transform-origin:0 50%}
#hud .btag.on{visibility:visible}
#hud .btag>i{display:grid;place-items:center;background:#ffd98a;border-right:3px solid ${INK};border-radius:.2em 0 0 .2em}#hud .btag>i svg{width:3.1em;height:3.1em;overflow:visible}
#hud .btag>div{padding:.35em .7em .4em;display:flex;flex-direction:column;justify-content:space-between;white-space:nowrap;min-width:0}
#hud .btag .t{display:flex;align-items:baseline;gap:.4em}#hud .btag .t b{font:400 1.95em/1 var(--show);color:#b52713}#hud .btag .t span{font-size:1.02em}#hud .btag .t s{margin-left:auto;text-decoration:none}
#hud .btag .bar{height:.95em;border:2px solid ${INK};border-radius:.5em;background:#e3d3b0;overflow:hidden}#hud .btag .bar u{display:block;height:100%;background:#2a7346;transform-origin:0 50%;transform:scaleX(0)}
#hud .btag .ch{display:none;gap:.28em}#hud .btag .ch u{flex:1;text-align:center;text-decoration:none;border:2px solid ${INK};border-radius:.35em;background:#e3d3b0;line-height:1.25em;height:1.45em}
#hud .btag .ch u.was{background:#cdbd99;color:rgba(43,32,48,.55)}#hud .btag .ch u.now{background:${GOLD}}
#hud .btag.dust .ch,#hud .btag.trial .ch{display:flex}#hud .btag.dust .bar{display:none}
#hud .btag.trial{height:5.5em}#hud .btag.trial .ch u{height:.85em;border-radius:50% 50% 50% 14%;transform:rotate(-45deg);flex:none;width:.85em;border-width:1.5px}#hud .btag.trial .ch u.now{background:#ff7f9e}#hud .btag.trial .ch{gap:.42em}#hud .btag.trial .bar{height:.7em}
#hud .btag.alarm{background:#ffd9cf}#hud .btag.won{background:#2a7346;color:#fff}#hud .btag.won .t b{color:#ffe08a}#hud .btag.lost{background:#d9cdb8}#hud .btag.won .bar,#hud .btag.lost .bar,#hud .btag.won .ch,#hud .btag.lost .ch{display:none!important}#hud .btag.won>div,#hud .btag.lost>div{justify-content:center}
#hud .phase{position:absolute;left:18px;top:125px;width:140px;text-align:center;font:400 18px/1 var(--show);color:#ffd95e;background:${INK};border:2px solid ${PAPER};border-radius:7px;padding:3px 0 4px;white-space:nowrap}
#hud .mulx{position:absolute;right:34px;top:126px;font:400 22px/1 var(--show);color:${PAPER};background:var(--seal) center/100% 100%;padding:6px 16px 7px;white-space:nowrap;display:none}#hud .mulx.on{display:block}
#hud.offer .move,#hud.offer .call{top:calc(clamp(13px,1.5vh,28px)*16.6)}/* just under the sign */
#hud.betting .badge{top:calc(136px + clamp(13px,1.5vh,28px)*5.6)}
@media(max-width:1000px) and (min-height:621px){#hud .bsign{top:176px}#hud.offer .move,#hud.offer .call{top:42%}}
@media(orientation:portrait) and (max-width:700px){#hud .bsign{top:180px;width:calc(100vw - 20px);left:10px;margin-left:0;font-size:min(13px,3.35vw)}#hud .bsign .rope{height:1.3em}#hud .bsign .hd{padding:.6em .6em .25em}#hud .bsign .hd i{width:1.8em;height:1.8em}#hud .bsign .hd b{font-size:1.6em}#hud .bsign .hd span{font-size:1.02em}
#hud .bsign .h{grid-template-columns:2.9em 1fr;column-gap:.5em;padding:.4em .4em .45em .55em;min-height:5.9em}#hud .bsign .h i{width:2.9em;height:2.9em}#hud .bsign .h b{font-size:2.9em}#hud .bsign .h b.m{font-size:1.72em}#hud .bsign .h b.s{font-size:1.36em}#hud .bsign .h small{font-size:1em}
#hud .bsign .ft{font-size:1.04em;height:2.5em}#hud .bsign .yes,#hud .bsign .no{padding:0 .5em;gap:.4em}#hud .bsign .yes>i{width:2.6em}
#hud .btag{left:12px;top:182px;font-size:13px}#hud.offer .btag{visibility:hidden}#hud .phase,#hud .mulx.on{display:none}
#hud.betting .badge{top:246px}#hud.betting .journey:not(.sum),#hud.betting .hint.up{top:248px}#hud.betting .call{top:31%}#hud.offer .call,#hud.offer .move{top:41%}}`;

export function createBetsView(root, { calls = null, names = AGES } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const box = root.querySelector('.play') || root, make = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; box.append(e); return e; };
  const phase = make('phase', ''), mulx = make('mulx', '');
  const tag = make('btag', `<i></i><div><div class="t"><b></b><span></span><s></s></div><div class="ch"></div><div class="bar"><u></u></div></div>`); tag.setAttribute('aria-hidden', 'true');
  const half = c => `<div class="h ${c}"><em></em><i></i><b></b><small></small></div>`;
  const sign = make('bsign', `<div class="rope l"></div><div class="rope r"></div><div class="rod"></div><div class="in"><div class="hd"><i></i><b></b><span></span></div><div class="two">${half('win')}${half('lose')}</div><div class="ft"><div class="yes"><i>${LANES}</i>${ARROW}<span></span></div><div class="no"></div></div></div><div class="sl">Taken</div>`); sign.setAttribute('role', 'status');
  const $ = (e, s) => e.querySelector(s), S = { ic: $(sign, '.hd i'), nm: $(sign, '.hd b'), ru: $(sign, '.hd span'), go: $(sign, '.yes span'), no: $(sign, '.no'), sl: $(sign, '.sl'), L: $(sign, '.two').children[0], R: $(sign, '.two').children[1] };
  const T = { ic: $(tag, 'i'), b: $(tag, '.t b'), n: $(tag, '.t span'), m: $(tag, '.t s'), ch: $(tag, '.ch'), bar: $(tag, '.bar u') };
  let up = '', stake = 0, last = {}, say = null, sayT = 0, over = 0, chips = '', boils = 0, alive = new Set();
  const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), calm = () => calls?.calm ?? !!mq?.matches, set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  const play = (e, f, ms, easing = 'ease-out', fill = 'none') => { const a = e.animate(f, { duration: ms, easing, fill }); alive.add(a); a.onfinish = () => alive.delete(a); return a; }, stop = e => { for (const a of e.getAnimations()) { a.cancel(); alive.delete(a); } };
  const fill = (h, label, [big, small, img, pre]) => { const t = String(big), e = h.children; e[0].textContent = label; e[1].innerHTML = PIC[img] || ''; e[2].className = typeof big === 'number' ? pre && t.length > 2 ? 'n p' : 'n' : t.length > 9 ? 's' : 'm'; e[2].innerHTML = (pre ? `<u>${pre}</u>` : '') + t; e[3].textContent = small; };
  const drop = () => { stop(sign); stop(S.sl); sign.classList.add('on'); root.classList.add('offer'); calls?.scroll?.tuck(); play(sign, calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-130%)' }, { transform: 'translateY(3%) rotate(.6deg)', offset: .7 }, { transform: 'none' }], 260); };
  const lift = took => { // taken: a red seal, then it flies to the tag. Passed: it simply rolls away, because nothing was lost
    up = ''; root.classList.remove('offer'); last.g = last.l = undefined; const end = () => { sign.classList.remove('on'); }; stop(sign);
    if (!took) { play(sign, calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(-130%)' }], 220, 'ease-in').onfinish = end; return; }
    S.sl.textContent = took; play(S.sl, [{ opacity: 0, transform: 'scale(2.4) rotate(-16deg)' }, { opacity: 1, transform: 'scale(1) rotate(-6deg)', offset: .22 }, { opacity: 1, transform: 'scale(1) rotate(-6deg)' }], 620);
    play(sign, calm() ? [{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .68 }, { transform: 'translate(-60%,20%) scale(.2)', opacity: 0 }], 620, 'ease-in').onfinish = end;
  };
  const write = (b, sim, bank) => {
    const d = BETS[b.id]; sign.dataset.k = b.id; S.ic.innerHTML = PIC[b.id]; S.R.className = bank ? 'h on2' : 'h lose';
    if (bank) { const end = mult(b) >= 6; S.nm.textContent = end ? 'Last lantern' : 'Stop or run on?'; S.ru.textContent = end ? 'The pot is full' : 'One hit still smashes the pot'; fill(S.L, 'Take', [pays(b), 'coins, yours to keep', 'coin']); fill(S.R, end ? 'Any lane' : 'Run on', end ? ['All yours', 'just get there', 'dust'] : [next(b), 'coins at the next lantern', 'dust']); S.no.textContent = end ? 'Run past: you get it too' : 'Run past: play on'; }
    else { S.nm.textContent = d.name; S.ru.textContent = d.rule; fill(S.L, 'Win', d.win(b, sim)); fill(S.R, d.risk || 'Lose', d.lose(b, sim)); S.no.textContent = 'Run past: free'; }
  };
  const aim = (b, sim) => { set('l', b.side ? 9 : b.lane, v => { sign.dataset.l = v; }); const d = b.lane - (sim.b ? sim.b.lane : sim.lane); set('g', b.side ? 'up' : d < 0 ? 'l' : d > 0 ? 'r' : 'in', v => { sign.dataset.g = v; S.go.textContent = v === 'up' ? 'Jump: take it' : v === 'in' ? up === 'bank' ? 'This lane takes it' : 'This lane says yes' : up === 'bank' ? 'To take it' : 'To say yes'; }); };
  const cells = (n, f) => { let s = ''; for (let i = 0; i < n; i++) s += `<u>${f(i)}</u>`; return s; };
  // the tag while a bet runs: what is at stake, and how far there is to go
  const show = id => { if (chips !== id) { chips = id; T.ch.innerHTML = id === 'dust' ? cells(5, i => 'x' + (i + 2)) : id === 'trial' ? cells(10, () => '') : ''; } stop(tag); T.ic.innerHTML = PIC[id]; tag.className = 'btag on ' + id; root.classList.add('betting'); last.a = last.k = last.m = last.c = last.al = undefined; play(tag, calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.1)', offset: .6 }, { transform: 'none' }], 300); };
  const hide = () => { stop(tag); tag.className = 'btag'; root.classList.remove('betting'); last.tag = ''; };
  const bump = () => { if (!calm()) play(tag, [{ transform: 'scale(1.16) rotate(-2deg)' }, { transform: 'none' }], 260); };
  const run = (b, sim) => {
    const id = b.id; stake = b.stake; const left = Math.max(0, Math.ceil(((b.to || 0) - sim.s) / 10) * 10);
    if (id === 'dust') { set('a', pays(b), v => { T.b.textContent = v; T.n.textContent = 'coins, next lantern'; T.m.textContent = ''; }); set('c', mult(b) - 2, v => { for (let i = 0; i < 5; i++) T.ch.children[i].className = i < v ? 'was' : i === v ? 'now' : ''; }); return; }
    set('k', Math.round(Math.min(1, Math.max(0, b.k || 0)) * 100), v => { T.bar.style.transform = SX[v]; });
    if (id !== 'boss') set('m', left, v => { T.m.textContent = v ? v + ' m' : ''; });
    if (id === 'boss') set('a', b.stake, v => { T.b.textContent = v; T.n.textContent = 'coins at stake. No hits'; T.m.textContent = ''; });
    else if (id === 'blind') set('a', 1, () => { T.b.textContent = 'Double'; T.n.textContent = 'years a hit'; });
    else if (id === 'hunted') { set('a', sim.hunter?.hits || 0, v => { T.b.textContent = v ? 'No more hits' : 'Outrun him'; T.n.textContent = ''; tag.classList.toggle('alarm', v > 0); if (v) bump(); }); }
    else if (id === 'trial') { const n = Math.min(10, b.close || 0); set('c', n, v => { for (let i = 0; i < 10; i++) T.ch.children[i].className = i < v ? 'now' : ''; T.b.textContent = v >= 10 ? 'Now no hit' : 10 - v; T.n.textContent = v >= 10 ? '' : v === 9 ? 'close call left' : 'close calls left'; if (v) bump(); }); }
  };
  const later = (kind, text, sub) => { say = { kind, text, sub }; sayT = 4; };
  const result = (won, d) => { // the tag says it at once; the big words wait until the hit or the boss banner has had its turn
    const id = d.id || last.tag, w = (won ? WON : LOST)[id]?.(d, stake); if (!w) return hide(); if (up) lift(won && up === 'bank' ? 'Yours' : ''); if (last.tag !== id) { last.tag = id; show(id); } tag.className = `btag on ${id} ${won ? 'won' : 'lost'}`; root.classList.add('betting'); T.b.textContent = w[0]; T.n.textContent = T.m.textContent = '';
    const c = id === 'boss' || id === 'dust' ? won ? plain(d.prize) : plain(d.price) : 0; if (c && (!won || c > stake)) { T.b.textContent = (won ? 'Won ' : 'Lost ') + c; T.n.textContent = 'coins'; } over = 2.6; bump(); later(won ? 'betwin' : 'betlose', w[0], w[1]);
  };
  const on = { betWin: d => result(true, d), betLose: d => result(false, d), betBank: bump, boilStart: () => { if (!boils++) later('note', 'Full Boil', 'Coins pay double until you are hit'); else calls?.badge?.('Full Boil'); }, boilEnd: d => calls?.badge?.(d.why === 'break' ? `+${Math.floor(d.worth || 0)} coins` : 'Off the boil') };
  for (const k in on) bus.addEventListener(k, e => on[k](e.detail || {}));
  const api = {
    sign, tag, get up() { return up; },
    update(state, dt) {
      const sim = state.sim || state, b = sim.bet; set('ph', sim.stage, v => { phase.textContent = names[v]?.name || names[v] || AGES[v] || ''; }); set('mx', sim.stage === 'old' ? Math.round((sim.scoreX || scoreMul(sim.age)) * 10) : 0, v => { mulx.classList.toggle('on', v > 0); if (v) mulx.textContent = `Score x${v / 10}`; });
      if (say) { sayT -= dt; if (!calls) say = null; else if (calls.left <= 0 && !up || sayT <= 0) { calls.call(say.kind, say.text, say.sub); say = null; } }
      if (over > 0) { over -= dt; if (over <= 0) hide(); }
      if (!b) return; const far = b.s - sim.s, bank = b.step === 'on' && b.id === 'dust', want = b.s > 0 && far > 0 && far <= Math.max(NEAR, Math.min(FAR, (sim.speed || 0) * SECS)) ? b.step === 'offer' && BETS[b.id] ? 'offer' : bank ? 'bank' : '' : '';
      if (want && want !== up) { up = want; last.g = last.l = undefined; if (over > 0) { over = 0; hide(); } write(b, sim, want === 'bank'); aim(b, sim); drop(); } else if (want) aim(b, sim); else if (up) lift(up === 'offer' && b.step === 'on' ? 'Taken' : up === 'bank' && !b.id ? 'Yours' : '');
      if (b.step === 'on' && BETS[b.id]) { if (last.tag !== b.id) { over = 0; last.tag = b.id; show(b.id); } run(b, sim); } else if (last.tag && over <= 0) hide();
    },
    // one step a panel, for hud.warm: everything is painted once behind the loading cover
    warm() {
      const f = { s: 0, lane: 0, stage: 'old', age: 60, sk: null, hunter: { hits: 1 }, bet: null }, step = (id, st, more) => () => { f.bet = { id, step: st, s: 20, lane: 1, stake: 50, mult: 2, from: 0, to: 400, k: .4, bank: 1, close: 4, ...more }; f.lane = more?.at ?? 0; api.update(f, .016); return { frames: 6 }; };
      return [...Object.keys(BETS).flatMap(id => [step(id, 'offer', { price: id === 'boss' ? 50 : 'tail' }), step(id, 'on', { s: 900 })]), step('dust', 'on', { at: 1 }), () => { result(true, { id: 'boss', prize: 100 }); return { frames: 4 }; }, () => { result(false, { id: 'boss', price: 50 }); return { frames: 4 }; }, () => { calls?.clear(); calls?.call('betwin', 'Bet won', '+100 coins'); return { frames: 8 }; }, () => { calls?.clear(); calls?.call('betlose', 'Bet lost', '50 coins gone. There is a next boss'); return { frames: 8 }; }, () => { calls?.clear(); api.clear(); }];
    },
    clear() { for (const a of alive) a.cancel(); alive.clear(); up = ''; say = null; over = boils = 0; last = {}; sign.classList.remove('on'); root.classList.remove('offer'); hide(); mulx.classList.remove('on'); },
  };
  return api;
}
