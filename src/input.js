// Keyboard, swipes (mouse or touch) and gamepad, all turned into the same few words.
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'space', ArrowDown: 'down', KeyS: 'down', KeyE: 'event', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', Enter: 'enter', NumpadEnter: 'enter' };
export const SWIPE = { far: 50, time: 0.5 }; // DA_RunTuning: at least 50 px within half a second
export function classify(dx, dy, sec) { if (sec > SWIPE.time || Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE.far) return ''; return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; }
export function createInput(target = window) {
  const queue = []; let first = null, id = null, x = 0, y = 0, t = 0; const pad = { x: 0, y: 0, b: 0 };
  const api = {
    device: globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys', onDevice: null, queue, bell: null, // bell(x, y): did this tap land on the full bell?
    // calls f once per waiting word, oldest first
    drain(f) { api.pad(); for (let i = 0; i < queue.length; i++) f(queue[i]); queue.length = 0; },
    clear() { queue.length = 0; }, onFirstGesture(f) { first = f; },
    pad() {
      const all = navigator.getGamepads?.(); if (!all) return; let g = null; for (let i = 0; i < all.length; i++) if (all[i]?.connected) { g = all[i]; break; } if (!g) return;
      const on = i => !!g.buttons[i]?.pressed, ax = on(14) ? -1 : on(15) ? 1 : g.axes[0] < -0.55 ? -1 : g.axes[0] > 0.55 ? 1 : 0, ay = on(12) ? -1 : on(13) ? 1 : g.axes[1] < -0.6 ? -1 : g.axes[1] > 0.6 ? 1 : 0;
      if (ax !== pad.x) { pad.x = ax; if (ax) say(ax < 0 ? 'left' : 'right', 'pad'); } if (ay !== pad.y) { pad.y = ay; if (ay) say(ay < 0 ? 'up' : 'down', 'pad'); }
      const b = (on(0) ? 1 : 0) | (on(1) || on(2) ? 2 : 0) | (on(3) ? 4 : 0) | (on(9) ? 8 : 0), fresh = b & ~pad.b; pad.b = b;
      if (fresh & 1) say('space', 'pad'); if (fresh & 2) say('duck', 'pad'); if (fresh & 4) say('event', 'pad'); if (fresh & 8) say('pause', 'pad');
    },
  };
  const wake = () => { if (first) { const f = first; first = null; f(); } };
  const say = (w, d) => { if (api.device !== d) { api.device = d; api.onDevice?.(d); } if (d !== 'pad') wake(); if (queue.length < 16) queue.push(w); };
  target.addEventListener('keydown', e => { const a = KEYS[e.code]; if (!a || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (!e.repeat) say(a, 'keys'); });
  const ui = e => e.target.closest?.('button,.card');
  target.addEventListener('mousedown', e => { if (ui(e)) e.preventDefault(); }); // a clicked button never keeps the focus, so Space stays with the game
  target.addEventListener('pointerdown', e => { wake(); if (ui(e) || id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; t = e.timeStamp; });
  // a swipe counts as soon as it is long enough, not when the finger lifts
  target.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const w = classify(e.clientX - x, e.clientY - y, (e.timeStamp - t) / 1000); if (w) { id = -1; say(w, e.pointerType === 'mouse' ? 'mouse' : 'touch'); } });
  const end = e => { if (id === null) return; if (e.type === 'pointerup' && e.pointerId === id && Math.hypot(e.clientX - x, e.clientY - y) < 12) say(api.bell?.(x, y) ? 'event' : 'tap', e.pointerType === 'mouse' ? 'mouse' : 'touch'); id = null; };
  target.addEventListener('pointerup', end); target.addEventListener('pointercancel', end); target.addEventListener('blur', () => { id = null; });
  return api;
}
