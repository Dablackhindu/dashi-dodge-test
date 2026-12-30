// GHOST RACE on the screen: the line on the title (whose run he races, how far it went), the small tag while he runs, and the words on the last card.
// Never a word out of the link itself: only our own sentences (ghost.js SAY) and numbers ghost.js has checked by playing the run through.
//   const view = createRaceView(hud.el, { alone });  view.title(text, wait)  view.run(ahead, over, metres)  view.clear()
import { INK, PAPER, GOLD } from './lettering.js';
const CSS = `
#hud .title .race{display:none;align-items:center;gap:14px;margin:14px 0 12px;font-size:19px;font-weight:700;color:${PAPER}}#hud .title .race.on{display:flex}#hud .title .race b{font:400 30px/1 var(--show);color:${GOLD};white-space:nowrap}#hud .title .race b:empty{display:none}
#hud .title .race button{font-size:15px;padding:6px 14px;min-width:0;width:auto;color:${PAPER};background:rgba(43,32,48,.75);border:2px solid ${PAPER};border-radius:8px;white-space:nowrap}#hud .title .race button[hidden]{display:none}
#hud .rtag{position:absolute;left:190px;bottom:32px;display:none;align-items:baseline;gap:8px;background:${INK};color:${PAPER};border:2px solid ${PAPER};border-radius:9px;padding:8px 14px 7px;font-size:16px;font-weight:700;white-space:nowrap}#hud .rtag.on{display:flex}
#hud .rtag b{font:400 25px/1 var(--show);color:#a9d2ff}#hud .rtag.lead b{color:${GOLD}}
@media(max-width:900px){#hud .rtag{left:12px;bottom:96px;font-size:13px}#hud .rtag b{font-size:19px}}`;
export const metres = n => Math.round(n).toLocaleString('en-GB') + ' m';
export function createRaceView(root, { alone = () => {} } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const line = document.createElement('div'); line.className = 'race out'; line.innerHTML = '<b></b><span></span><button type="button" hidden>Run alone</button>'; root.querySelector('.title .best').before(line); const [head, text, button] = line.children; button.onclick = () => alone();
  const tag = document.createElement('div'); tag.className = 'rtag'; tag.innerHTML = '<b></b><span></span>'; (root.querySelector('.play') || root).append(tag); const [far, what] = tag.children; let was = '', n = NaN, words = '';
  const say = s => { if (words !== s) { words = s; what.textContent = s; } };
  return {
    title(h, t = '', race = false) { const k = h + t + race; if (k === was) return; was = k; head.textContent = h; text.textContent = t; button.hidden = !race; line.classList.toggle('on', !!(h || t)); },
    run(ahead, over, end) { // whole metres, so nothing is written while nothing changes
      const v = Math.round(ahead); if (v !== n) { if (n !== n) tag.classList.add('on'); n = v; far.textContent = v ? metres(Math.abs(v)) : 'Side by side'; tag.classList.toggle('lead', v <= 0); }
      say(!v && !over ? 'with your friend' : v > 0 ? over ? `to go: your friend stopped at ${metres(end)}` : 'behind your friend' : over ? 'past your friend: you win' : 'ahead of your friend');
    },
    clear() { n = NaN; words = ''; tag.classList.remove('on', 'lead'); }, tag,
  };
}
