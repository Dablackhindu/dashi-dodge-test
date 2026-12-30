// The tower bell in the bottom right corner. It fills, slams up when full, goes rampant until it is used, is held still
// with a lock when the path cannot break just now, and bursts when it is called. Everything is stamped from pictures painted
// once at the start, so a wild bell costs no more than a quiet one. Sparks and lightning only: never flames.
export const POWER_MOVE = 'PATHBREAKER'; // the name of the move: change it here and it changes everywhere
const W = 460, H = 400, REST = [382, 254], BIG = [276, 166], TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const BODY = 'M48 14c18 0 27 13 28 32 1 24 3 34 10 44v8H10v-8c7-10 9-20 10-44 1-19 10-32 28-32z', LINES = 'M21 52h54M16 82h64', LOOP = 'M41 14a7 7 0 0 1 14 0', R = 4, PAD = 14; // sprites are painted at 4 times the bell's own size
const OP = Array.from({ length: 41 }, (_, i) => (i / 40).toFixed(3)); // opacity words made once, so nothing is made per frame
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const painted = full => sheet((96 + PAD * 2) * R, (118 + PAD * 2) * R, c => {
  c.scale(R, R); c.translate(PAD, PAD); const b = new Path2D(BODY); c.lineJoin = c.lineCap = 'round';
  c.save(); c.shadowColor = 'rgba(43,32,48,.55)'; c.shadowBlur = 24; c.shadowOffsetY = 10; c.strokeStyle = '#2b2030'; c.lineWidth = full ? 9 : 5; c.stroke(b); c.stroke(new Path2D(LOOP)); c.restore();
  c.save(); c.clip(b);
  if (full) { let g = c.createLinearGradient(0, 14, 0, 98); g.addColorStop(0, '#ffe98f'); g.addColorStop(0.45, '#ffc02e'); g.addColorStop(0.78, '#f0701f'); g.addColorStop(1, '#d8391f'); c.fillStyle = g; c.fillRect(0, 0, 96, 118); g = c.createLinearGradient(14, 0, 82, 0); g.addColorStop(0, 'rgba(120,20,10,.35)'); g.addColorStop(0.3, 'rgba(255,255,235,.75)'); g.addColorStop(0.44, 'rgba(255,255,235,0)'); g.addColorStop(1, 'rgba(120,20,10,.4)'); c.fillStyle = g; c.fillRect(0, 0, 96, 118); }
  else { c.clearRect(0, 0, 96, 118); c.fillStyle = 'rgba(43,32,48,.66)'; c.fillRect(0, 0, 96, 118); }
  c.restore(); c.strokeStyle = '#fdf4e3'; c.lineWidth = 4.5; c.stroke(b); c.lineWidth = 3.5; c.stroke(new Path2D(LINES)); c.stroke(new Path2D(LOOP));
});
const orb = (n, stops) => sheet(n, n, c => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [k, v] of stops) g.addColorStop(k, v); c.fillStyle = g; c.fillRect(0, 0, n, n); });
const key = (t, gold) => sheet(200, 210, c => {
  c.fillStyle = '#2b2030'; c.beginPath(); c.roundRect(16, 16, 168, 180, 40); c.fill(); c.fillStyle = gold ? '#e8a11d' : '#d8c9ab'; c.beginPath(); c.roundRect(26, 26, 148, 160, 32); c.fill(); c.fillStyle = gold ? '#ffd66b' : '#fdf4e3'; c.beginPath(); c.roundRect(26, 26, 148, 140, 32); c.fill(); c.fillStyle = c.strokeStyle = '#2b2030';
  if (t === 'tap') { c.lineWidth = 9; for (const r of [22, 46]) { c.beginPath(); c.arc(100, 96, r, 0, TAU); c.stroke(); } c.beginPath(); c.arc(100, 96, 13, 0, TAU); c.fill(); }
  else { c.font = '400 132px "Dashi Display","Dashi Text",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(t, 100, 136); }
});
const lock = () => sheet(120, 140, c => { c.lineCap = 'round'; c.strokeStyle = '#2b2030'; c.lineWidth = 26; c.beginPath(); c.arc(60, 52, 27, Math.PI, 0); c.lineTo(87, 74); c.moveTo(33, 52); c.lineTo(33, 74); c.stroke(); c.strokeStyle = '#fdf4e3'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#2b2030'; c.beginPath(); c.roundRect(12, 62, 96, 72, 18); c.fill(); c.fillStyle = '#fdf4e3'; c.beginPath(); c.roundRect(19, 69, 82, 58, 12); c.fill(); c.fillStyle = '#2b2030'; c.beginPath(); c.arc(60, 94, 9, 0, TAU); c.fill(); c.fillRect(56, 96, 8, 18); });

export function createBell(cv, marker, edge, toll = () => {}) {
  const c = cv.getContext('2d'), m = marker.getContext('2d'), S = { empty: painted(false), full: painted(true), glow: orb(256, [[0, 'rgba(255,214,110,.95)'], [0.35, 'rgba(255,150,40,.42)'], [1, 'rgba(255,110,30,0)']]), hot: orb(256, [[0, 'rgba(255,190,60,.9)'], [0.45, 'rgba(232,80,28,.6)'], [0.75, 'rgba(216,57,31,.22)'], [1, 'rgba(216,57,31,0)']]), dot: orb(64, [[0, 'rgba(255,255,240,1)'], [0.3, 'rgba(255,214,110,.9)'], [1, 'rgba(255,170,50,0)']]), clap: sheet(64, 64, x => { x.fillStyle = '#2b2030'; x.beginPath(); x.arc(32, 32, 30, 0, TAU); x.fill(); x.fillStyle = '#ffd66b'; x.beginPath(); x.arc(32, 32, 22, 0, TAU); x.fill(); }), lock: lock(), keys: { keys: key('E'), pad: key('Y'), touch: key('tap') }, gold: { keys: key('E', 1), pad: key('Y', 1), touch: key('tap', 1) } };
  const N = 90, P = new Float32Array(N * 6), RINGS = 6, ring = new Float32Array(RINGS * 2).fill(9), ARCS = 6, PTS = 8, arcs = new Float32Array(ARCS * PTS * 2), SH = 16, shard = new Float32Array(SH * 6), st = { phase: 'fill', wild: 0, slam: 9, burst: 9, tolls: 0, slams: 0, bursts: 0, marker: 0, edge: 0, calm: false, device: 'keys', scale: 1, angle: 0, held: 0, want: false };
  const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'); st.calm = !!mq?.matches; mq?.addEventListener?.('change', () => { st.calm = mq.matches; });
  let was = 0, shown = 0, kick = 9, glint = 9, ph = 0, clap = 0, beat = 0, arcT = 0, big = 0, pi = 0, ri = 0, mk = 0, mkFor = '', eOld = -1, mOld = -1, k = 1, idle = false;
  const size = () => { const h = clamp(innerHeight * 0.3704, 170, 860), dpr = Math.min(2, devicePixelRatio || 1), px = Math.min(800, Math.round(h * dpr)); cv.style.height = h + 'px'; cv.style.width = h * W / H + 'px'; cv.height = px; cv.width = Math.round(px * W / H); k = px / H; idle = false; };
  addEventListener('resize', size); size();
  const spark = (x, y, vx, vy, life, s) => { const i = pi = (pi + 1) % N, o = i * 6; P[o] = x; P[o + 1] = y; P[o + 2] = vx; P[o + 3] = vy; P[o + 4] = life; P[o + 5] = s; };
  const wave = r => { ri = (ri + 1) % RINGS; ring[ri * 2] = 0; ring[ri * 2 + 1] = r; };
  const face = d => d === 'pad' ? 'pad' : d === 'touch' ? 'touch' : 'keys';
  const put = (img, x, y, s, rot = 0, a = 1) => { c.globalAlpha = a; c.setTransform(k * s * Math.cos(rot), k * s * Math.sin(rot), -k * s * Math.sin(rot), k * s * Math.cos(rot), k * x, k * y); c.drawImage(img, -img.width / 2, -img.height / 2); };
  const drawMarker = d => { if (mkFor === d) return; mkFor = d; m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, 320, 200); m.drawImage(S.glow, -20, -50, 300, 300); m.drawImage(S.full, 26, 12, 150, 177); m.drawImage(S.keys[d], 172, 34, 130, 136); };
  const roll = (px, py, s) => { // lightning that jumps off the rim: a new crooked line about 18 times a second
    for (let a = 0; a < ARCS; a++) { const q = -0.4 + Math.random() * (Math.PI + 0.8), r0 = 50 * s, r1 = r0 + (45 + Math.random() * 75) * (0.6 + s * 0.4); for (let j = 0; j < PTS; j++) { const t = j / (PTS - 1), r = lerp(r0, r1, t), w = (Math.random() - 0.5) * 30 * t; arcs[(a * PTS + j) * 2] = px + Math.cos(q) * r - Math.sin(q) * w; arcs[(a * PTS + j) * 2 + 1] = py + Math.sin(q) * r * 0.8 + Math.cos(q) * w; } }
  };
  // FULL BOIL (sim.boil): a plate under the swinging bell says what a Pathbreaker pays now. It hangs still, so it can be read. Painted again only when the number moves.
  const plate = sheet(600, 232, () => {}), pc = plate.getContext('2d'), TOP = 110; let paid = -1, plateK = 0;
  const price = v => { if (v === paid) return; paid = v; const most = v >= TOP; pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, 600, 232); pc.lineJoin = 'round'; pc.fillStyle = '#2b2030'; pc.beginPath(); pc.roundRect(6, 6, 588, 220, 54); pc.fill(); pc.fillStyle = most ? '#ffc93f' : '#fdf4e3'; pc.beginPath(); pc.roundRect(20, 20, 560, 192, 42); pc.fill();
    pc.fillStyle = '#2b2030'; pc.textBaseline = 'middle'; pc.textAlign = 'left'; pc.font = '700 62px "Dashi Text",sans-serif'; pc.fillText(most ? 'TOP' : 'PAYS', 48, 92); pc.fillText(most ? 'PAY' : 'NOW', 48, 152); pc.beginPath(); pc.arc(268, 116, 52, 0, TAU); pc.fill(); pc.fillStyle = '#ffc531'; pc.beginPath(); pc.arc(268, 116, 41, 0, TAU); pc.fill(); pc.fillStyle = '#b87412'; pc.fillRect(260, 92, 16, 48);
    pc.font = '400 170px "Dashi Display","Dashi Text",sans-serif'; pc.textAlign = 'center'; pc.lineWidth = 26; pc.strokeStyle = '#2b2030'; pc.fillStyle = most ? '#fff' : '#ffd95e'; pc.strokeText(v, 450, 122); pc.fillText(v, 450, 122); };
  const api = {
    state: st, W, H,
    letters() { S.keys = { keys: key('E'), pad: key('Y'), touch: key('tap') }; S.gold = { keys: key('E', 1), pad: key('Y', 1), touch: key('tap', 1) }; mkFor = ''; paid = -1; idle = false; }, // painted again once the font is there
    full() { st.slam = 0; st.wild = 0; st.slams++; mk = 0; beat = 1; if (!st.calm) { wave(1.5); for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, v = 160 + Math.random() * 300; spark(BIG[0], BIG[1] + 80, Math.cos(a) * v, Math.sin(a) * v - 60, 0.5 + Math.random() * 0.5, 0.5); } } },
    fire() { st.burst = 0; st.bursts++; st.wild = 0; st.slam = 9; for (let i = 0; i < SH; i++) { const o = i * 6, x = (i % 4 - 1.5) * 24, y = ((i >> 2) - 1.5) * 24, v = st.calm ? 1.6 : 5 + Math.random() * 3; shard[o] = 0; shard[o + 1] = 0; shard[o + 2] = x * v; shard[o + 3] = y * v - (st.calm ? 20 : 150); shard[o + 4] = (Math.random() - 0.5) * (st.calm ? 1 : 11); shard[o + 5] = 0; } if (!st.calm) { wave(1.7); for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, v = 120 + Math.random() * 420; spark(BIG[0], BIG[1] + 85, Math.cos(a) * v, Math.sin(a) * v, 0.4 + Math.random() * 0.6, 0.6); } } },
    reset() { st.burst = st.slam = 9; st.wild = st.held = 0; was = shown = beat = big = mk = 0; kick = glint = 9; P.fill(0); ring.fill(9); idle = false; },
    // is this place on the screen the bell? Only while it is full, so swipes in that corner work as always
    hit(x, y) { if (was < 1) return false; const r = cv.getBoundingClientRect(); if (!r.width) return false; const u = (x - r.left) / r.width * W, v = (y - r.top) / r.height * H; return u > 30 && u < W && v > 110 && v < H; },
    update(dt, sim, device, draw = true) {
      const v = sim.meter, full = v >= 1, d = face(device); st.device = d; st.want = full && !!sim.asked;
      if (v > was + 1e-4 && v < 1) { kick = 0; glint = 0; } was = v; shown = v < shown ? v : Math.min(v, shown + dt * 0.9);
      const held = full && !(sim.canBreak ?? sim.eventReady); st.held = clamp(st.held + (held ? dt : -dt) * 6, 0, 1); st.slam += dt; st.burst += dt; kick += dt; glint += dt;
      st.phase = st.burst < 0.9 ? 'burst' : !full ? 'fill' : st.slam < 0.75 ? 'slam' : held ? 'held' : 'ready';
      const ready = st.phase === 'ready'; if (ready) st.wild += dt;
      const go = full ? clamp(st.wild / 10, 0, 1) : 0, loose = 1 - st.held; big += ((full ? lerp(1, 0.45, st.held) : 0) - big) * (1 - Math.exp(-dt * 11)); beat *= Math.exp(-dt * 6);
      if (ready || st.phase === 'slam') { const p0 = Math.floor(ph / Math.PI + 0.5); ph += dt * TAU * (st.calm ? 0.5 : lerp(0.8, 1.45, go)); if (Math.floor(ph / Math.PI + 0.5) !== p0 && ready) { beat = 1; st.tolls++; toll(0.35 + 0.65 * go); if (!st.calm) { wave(0.75 + 0.35 * go); const side = Math.sin(ph) > 0 ? -1 : 1; for (let i = 0; i < 5 + go * 9; i++) spark(BIG[0] + side * 80, BIG[1] + 150, side * (60 + Math.random() * 260), -40 - Math.random() * 260, 0.35 + Math.random() * 0.5, 0.32 + go * 0.2); } } }
      const swing = st.calm ? 0.09 : lerp(0.26, 0.6, go), restless = !full && v >= 0.8 && !st.calm ? (v - 0.75) * 0.16 * Math.sin(st.slam * 47) : 0, nudge = kick < 1.2 ? Math.sin(kick * 13) * Math.exp(-kick * 3.4) * (st.calm ? 0.06 : 0.24) : 0;
      const ang = st.angle = full ? Math.sin(ph) * swing * loose : nudge + restless; clap += ((full ? -Math.sin(ph) * swing * 1.1 * loose : -nudge) - clap) * (1 - Math.exp(-dt * 22));
      const pop = st.slam < 0.75 ? st.slam < 0.09 ? st.slam / 0.09 : Math.exp(-(st.slam - 0.09) * 6) * Math.cos((st.slam - 0.09) * 17) : 0, s = st.scale = lerp(1, 1.6 + go * 0.16, big) * (1 + pop * (st.calm ? 0.12 : 0.42)) * (1 + beat * 0.05 * loose * (full ? 1 : 0));
      // the marker above the path and the glow on the screen's edge: about 3 s, then again every 8 s
      if (ready) mk += dt; const c8 = mk % 8, on = ready && c8 > 1.2 && c8 < 4.2; st.marker = clamp(st.marker + (on ? dt : -dt) * 5, 0, 1); st.edge = ready ? (st.calm ? 0.4 : clamp(0.16 + beat * (0.5 + 0.34 * go), 0, 1)) : st.phase === 'slam' ? 0.9 * (1 - st.slam / 0.75) : 0;
      for (let i = 0; i < N; i++) { const o = i * 6; if (P[o + 4] > 0) { P[o + 4] -= dt; P[o] += P[o + 2] * dt; P[o + 1] += P[o + 3] * dt; P[o + 3] += 620 * dt; } } for (let i = 0; i < RINGS; i++) ring[i * 2] += dt;
      if (st.burst < 0.9) for (let i = 0; i < SH; i++) { const o = i * 6; shard[o] += shard[o + 2] * dt; shard[o + 1] += shard[o + 3] * dt; shard[o + 3] += 700 * dt; shard[o + 5] += shard[o + 4] * dt; }
      const boil = full && !!sim.boil?.on; plateK = clamp(plateK + (boil ? dt : -dt) * 6, 0, 1); if (!draw) return;
      const e = Math.round(st.edge * 40), mm = Math.round(st.marker * (st.calm ? 1 : 0.82 + beat * 0.18) * 40); if (e !== eOld) { eOld = e; edge.style.opacity = OP[e]; } if (mm !== mOld) { mOld = mm; marker.style.opacity = OP[mm]; } if (mm) drawMarker(d);
      const still = !plateK && st.phase === 'fill' && kick > 1.4 && glint > 0.7 && v < 0.8 && shown === v && st.burst > 1.6 && big < 0.004; if (still && idle) return; idle = still;
      // ---- paint ----
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, cv.width, cv.height);
      const shake = full && !st.calm ? (0.6 + go * 3.4) * loose : 0, x = lerp(REST[0], BIG[0], big) + (Math.random() - 0.5) * shake, y = lerp(REST[1], BIG[1], big) + (Math.random() - 0.5) * shake, sn = Math.sin(ang), cs = Math.cos(ang), mx = x - sn * 48 * s, my = y + cs * 48 * s, room = Math.min(mx, my) / 130; // room: a glow never reaches the edge of its canvas
      const heat = full ? (0.42 + 0.3 * go + beat * 0.28) * lerp(1, 0.2, st.held) : clamp((v - 0.5) * 0.7, 0, 0.35); if (full && st.burst > 0.9) put(S.hot, mx, my, Math.min(room, (0.95 + go * 0.4 + beat * 0.22) * (0.5 + 0.5 * s)), 0, (0.35 + 0.4 * go + beat * 0.25) * loose); if (st.burst > 0.9 && heat > 0.01) { c.globalCompositeOperation = 'lighter'; put(S.glow, mx, my, Math.min(room, (full ? 1.15 + beat * 0.16 + go * 0.2 : 0.75) * (0.55 + 0.45 * s)), 0, Math.min(1, heat)); }
      if (st.burst < 0.9) { const t = st.burst / 0.9, a = 1 - t * t, cw = S.full.width / 4, ch = S.full.height / 4; for (let i = 0; i < SH; i++) { const o = i * 6, q = 1.6 / R, r = shard[o + 5]; c.globalAlpha = a; c.setTransform(k * q * Math.cos(r), k * q * Math.sin(r), -k * q * Math.sin(r), k * q * Math.cos(r), k * (BIG[0] + (i % 4 - 1.5) * cw * q + shard[o]), k * (BIG[1] + 78 + ((i >> 2) - 1.5) * ch * q + shard[o + 1])); c.drawImage(S.full, i % 4 * cw, (i >> 2) * ch, cw, ch, -cw / 2, -ch / 2, cw, ch); } if (st.burst < 0.22) { c.globalCompositeOperation = 'lighter'; put(S.glow, BIG[0], BIG[1] + 80, st.calm ? 1.1 : 1.7, 0, (1 - st.burst / 0.22) * (st.calm ? 0.5 : 1)); } }
      if (st.burst > 0.55) {
        const q = s / R, a = st.burst < 0.9 ? (st.burst - 0.55) / 0.35 : 1, ox = -(PAD + 48) * R, oy = -(PAD + 10) * R; c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.setTransform(k * q * cs, k * q * sn, -k * q * sn, k * q * cs, k * x, k * y); c.drawImage(S.empty, ox, oy);
        const fy = Math.round((PAD + 98 - shown * 84) * R); if (full) c.drawImage(S.full, ox, oy); else if (shown > 0.004) c.drawImage(S.full, 0, fy, S.full.width, S.full.height - fy, ox, oy + fy, S.full.width, S.full.height - fy);
        if (full && st.held > 0.02) { c.globalAlpha = st.held * 0.62; c.drawImage(S.empty, ox, oy); }
        if (glint < 0.7 && !full) { c.globalCompositeOperation = 'lighter'; put(S.dot, x + lerp(-24, 26, glint / 0.7), y + 88 * s - shown * 84 * s, 1.5, 0, Math.sin(glint / 0.7 * Math.PI)); c.globalCompositeOperation = 'source-over'; }
        const ca = ang + clap, cx = x - Math.sin(ang) * 88 * s - Math.sin(ca) * 14 * s, cy = y + Math.cos(ang) * 88 * s + Math.cos(ca) * 14 * s; put(S.clap, cx, cy, s * 0.26, 0, full ? a : 0.75 * a);
      }
      if (full && loose > 0.5 && !st.calm && st.burst > 0.9) { arcT -= dt; if (arcT <= 0) { arcT = 0.055; roll(mx, my, s); } c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'source-over'; c.lineJoin = 'round'; const live = 2 + Math.round(go * (ARCS - 2)); for (let w = 0; w < 3; w++) { c.strokeStyle = w === 2 ? '#fffbe6' : w ? '#ffc531' : '#d8391f'; c.lineWidth = (w === 2 ? 1.8 : w ? 4.6 : 9) * (0.75 + go * 0.45); c.globalAlpha = (w ? 1 : 0.6) * (0.45 + 0.55 * Math.max(go, beat)); c.beginPath(); for (let a = 0; a < live; a++) for (let j = 0; j < PTS; j++) { const o = (a * PTS + j) * 2; if (j) c.lineTo(arcs[o], arcs[o + 1]); else c.moveTo(arcs[o], arcs[o + 1]); } c.stroke(); } }
      c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#ffb52e'; for (let i = 0; i < RINGS; i++) { const t = ring[i * 2] / 0.7; if (t < 1) { c.globalAlpha = (1 - t) * (1 - t) * 0.8; c.lineWidth = 2 + 7 * (1 - t); c.beginPath(); c.arc(BIG[0], BIG[1] + 82, 60 + (1 - (1 - t) * (1 - t)) * 100 * Math.min(1.15, ring[i * 2 + 1]), 0, TAU); c.stroke(); } }
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < N; i++) { const o = i * 6, l = P[o + 4]; if (l > 0) put(S.dot, P[o], P[o + 1], P[o + 5] * (0.4 + Math.min(1, l * 2) * 0.6), 0, Math.min(1, l * 3)); }
      c.globalCompositeOperation = 'source-over'; if (full && st.burst > 0.9) { const h = st.held, a = clamp(st.slam / 0.3, 0, 1); if (h < 0.98 || st.want) put(st.want ? S.gold[d] : S.keys[d], lerp(66, 214, h), lerp(306, 336, h) + (st.want ? 4 : 0), (0.4 + beat * 0.07 * loose) * lerp(1, 0.72, h), 0, a * (st.want ? 1 : 1 - h)); if (h > 0.02) put(S.lock, x, y + 62 * s, 0.52, 0, h); }
      if (boil) price(Math.floor(sim.boil.worth || 20)); if (plateK > 0 && st.burst > 0.9) put(plate, 268, 352, 0.36 * (0.6 + 0.4 * plateK), 0, plateK);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    },
  };
  return api;
}
