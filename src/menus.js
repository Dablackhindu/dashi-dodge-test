/* Shop, missions and settings screens, plus the row of buttons and the mission list on the title. LINES TO ADD:
 game.js, with the imports:
   import { createMissions } from './missions.js'; import { createShop, wearOn } from './shop.js'; import { createMenus } from './menus.js';
 game.js, straight after the line `const setMuted = ...`:
   const missions = createMissions(save, { food: false }), shop = createShop(save, wearOn(chef)); shop.dress(); // food: true once food is on the path
   const menus = createMenus({ hud, rig, save, missions, shop, sound: { get on() { return !muted; }, set: v => setMuted(!v) }, music: v => audio?.setMusic?.(v),
     picture: { best: q === 'high', flip() { save.data.picked = true; save.set('quality', q === 'high' ? 'low' : 'high'); const u = new URL(location.href); u.searchParams.delete('q'); location.href = u; } } });
 game.js, FIRST line inside `const word = w => {`:
   if (menus.word(w, mode)) return;
 game.js, in `grace:` just before `runs++`:   missions.bank(sim.coinsGot);
 game.js, in `const toTitle`, after hud.show('title'):   missions.stop(); menus.title();
 game.js, the pause list becomes:
   const menu = at => hud.pause([['Carry on', resume], ['Start again', again], ['Settings', () => menus.open('settings')], ['Back to the title', toTitle]], at);
 audio.js, in the returned object beside setMuted:
   setMusic(b) { musicOn = !!b; if (music) ramp(music.gain, musicOn ? 1 : 0, .1); },
 audio.js: `let musicOn = true;` beside `muted = false`, and in graph() `music = gain(musicOn ? 1 : 0, duck);`
 audio.js, line 192 (a new run turns the music back up): `ramp(music.gain, 1, .35)` becomes `ramp(music.gain, musicOn ? 1 : 0, .35)`
*/
import { bus, emit } from './bus.js'; import { metaOf } from './missions.js';
const CSS = `
#hud .meta{background:rgba(43,32,48,.62);z-index:5}#hud .meta .card{left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,94vw);max-height:94vh;overflow:auto;padding:34px 48px 38px;text-align:center}
#hud .meta h2{color:#ff5432;-webkit-text-stroke:.14em var(--ink);paint-order:stroke fill}
#hud .meta .purse,#hud .meta .note{font-size:19px;font-weight:700;margin-bottom:12px}#hud .purse .coin{display:inline-block;vertical-align:-4px;margin-right:9px}
#hud .meta .note{color:var(--red);min-height:1.3em;margin:8px 0 0}
#hud .meta button{display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;text-align:left;margin-bottom:4px}#hud .meta button.back{display:block;text-align:center}
#hud .meta .chip{width:28px;height:28px;border-radius:7px;border:3px solid var(--ink)}
#hud .ms{list-style:none;margin:0;padding:0;font-weight:700}#hud .ms li{display:grid;grid-template-columns:1fr auto;gap:2px 16px;text-align:left}#hud .ms i{grid-column:1/3;height:9px;border-radius:5px;background:rgba(43,32,48,.28);overflow:hidden}#hud .ms i::after{content:"";display:block;height:100%;width:var(--p);background:var(--gold)}#hud .ms .done{opacity:.72}
#hud .meta .ms{font-size:20px;margin-bottom:18px}#hud .meta .ms li{margin-bottom:16px}
#hud .title .ms,#hud .sum .ms{font-size:15px;margin:12px 0 4px}#hud .title .ms i,#hud .sum .ms i{height:4px}#hud .title .ms{max-width:430px}#hud .title .ms i{background:rgba(253,244,227,.3)}
#hud .tabs{display:flex;gap:10px;margin:12px 0 0 -10px}#hud .tabs button{pointer-events:auto;width:auto;color:var(--paper);font-size:20px;padding:12px 20px}#hud .tabs button.sel::before{display:none}
#hud.calm *{animation-duration:.01s!important}
@media(orientation:portrait) and (max-width:700px){#hud .meta .card{padding:30px 28px}#hud .meta button{font-size:18px;padding:13px 14px}#hud .title .ms{display:none}#hud .tabs{gap:4px}#hud .tabs button{font-size:17px;padding:13px 14px}}`;
const num = v => Math.floor(v).toLocaleString('en-GB');
export function createMenus({ hud, rig, save, missions, shop, sound, music = () => {}, picture }) {
  const m = metaOf(save), root = hud.el, q = s => root.querySelector(s), make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const box = make('div', 'screen meta'); box.setAttribute('role', 'dialog'); box.innerHTML = '<div class="card"><h2></h2><div class="purse"></div><ul class="ms"></ul><div class="menu"></div><div class="note" role="status"></div></div>'; root.append(box);
  const b = s => box.querySelector(s), tabs = make('div', 'tabs'), onTitle = make('ul', 'ms'), onSum = make('ul', 'ms'); q('.title .best').after(onTitle, tabs); q('.sum .new').after(onSum);
  const TABS = [['Shop', 'shop'], ['Missions', 'missions'], ['Settings', 'settings']];
  let name = '', sel = 0, tab = 0, rows = [], note = '';
  const move = (dir, place) => emit('menuMove', { dir, place }), yes = place => emit('menuConfirm', { place });
  const system = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, calm = () => m.calm || system;
  const settle = () => { root.classList.toggle('calm', calm()); hud.calls.calm = calm(); hud.bell.state.calm = calm(); music(m.music); };
  if (rig) for (const k of ['bump', 'punch']) { const was = rig[k]; if (was) rig[k] = (...a) => { if (!calm()) was.apply(rig, a); }; }
  const list = ul => { ul.innerHTML = missions.list().map(k => `<li class="${k.done ? 'done' : ''}"><span>${k.text}</span><span>${k.done ? 'Done, ' : ''}+${k.pays}</span><i style="--p:${k.n / k.need * 100}%"></i></li>`).join(''); };
  const button = (html, i, now, over, press) => { const e = make('button', i === now ? 'sel' : ''); e.type = 'button'; e.tabIndex = -1; e.innerHTML = html; e.setAttribute('aria-current', i === now); e.onpointerenter = v => { if (v.pointerType === 'mouse') over(i); }; e.onclick = () => press(i); return e; };
  const mark = (els, at) => [...els].forEach((e, i) => { e.classList.toggle('sel', i === at); e.setAttribute('aria-current', i === at); });
  const row = (a, c, d = '') => `<span>${d}</span><span>${a}</span><span>${c}</span>`, onOff = v => v ? 'On' : 'Off';
  const build = {
    shop: () => shop.list().map(k => [row(k.name, k.on ? 'Wearing' : k.owned ? 'Wear' : num(k.price), `<div class="chip" style="background:${k.chip || k.colour}"></div>`), () => { const r = shop.pick(k.id); note = r === 'poor' ? `You need ${num(k.price - shop.coins)} more coins` : r === 'bought' ? `${k.name} is yours` : ''; }]),
    missions: () => [],
    settings: () => [[row('Sound', onOff(sound.on)), () => sound.set(!sound.on)], [row('Music', onOff(m.music)), () => { m.music = !m.music; save.write(); settle(); }],
      [row('Picture', picture.best ? 'Best' : 'Faster'), () => picture.flip()], [row('Less motion', system ? 'On, set by your device' : onOff(m.calm)), () => { m.calm = !m.calm; save.write(); settle(); }]],
  };
  const draw = () => {
    rows = [...build[name](), ['Back', close]]; b('h2').textContent = TABS.find(t => t[1] === name)[0]; b('.purse').innerHTML = name === 'settings' ? '' : `<span class="coin"></span>${num(missions.coins)} coins`; b('.note').textContent = note;
    if (name === 'missions') list(b('.ms')); else b('.ms').innerHTML = '';
    b('.menu').replaceChildren(...rows.map(([html], i) => button(html, i, sel, j => { if (j !== sel) { move(Math.sign(j - sel), name); sel = j; mark(b('.menu').children, sel); } }, j => { sel = j; press(); }))); b('.menu').lastChild.classList.add('back');
  };
  const press = () => { yes(name); note = ''; rows[sel][1](); if (name) draw(); };
  function close() { name = ''; box.classList.remove('on'); title(); }
  const open = n => { name = n; sel = 0; note = ''; draw(); box.classList.add('on'); };
  const title = () => { list(onTitle); mark(tabs.children, tab - 1); };
  tabs.append(...TABS.map(([t, n], i) => button(t, i, -1, j => { if (tab !== j + 1) { move(Math.sign(j + 1 - tab), 'title'); tab = j + 1; title(); } }, j => { tab = j + 1; yes(n); open(n); })));
  bus.addEventListener('summary', () => list(onSum)); bus.addEventListener('restart', () => { tab = 0; }); settle(); title();
  return {
    open, close, title, settle, get at() { return name; },
    // True when the press was used here, so the game must not act on it as well.
    word(w, mode) {
      if (w === 'mute') { if (name) queueMicrotask(draw); return false; }
      const d = w === 'left' || w === 'up' ? -1 : w === 'right' || w === 'down' ? 1 : 0, ok = w === 'enter' || w === 'space';
      if (name) { if (d && rows.length > 1) { move(d, name); sel = (sel + d + rows.length) % rows.length; note = ''; b('.note').textContent = ''; mark(b('.menu').children, sel); b('.sel')?.scrollIntoView({ block: 'nearest' }); } else if (ok) press(); else if (w === 'pause' || w === 'duck') { yes(name); close(); } return true; }
      if (mode !== 'title') return false;
      if (d) { move(d, 'title'); tab = (tab + d + 4) % 4; title(); return true; } // 0 is Run
      if (ok && tab) { const n = TABS[tab - 1][1]; yes(n); open(n); return true; } return false;
    },
  };
}
