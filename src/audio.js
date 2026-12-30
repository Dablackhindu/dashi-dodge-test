// Dashi Dodge: sound. initAudio(bus) -> {start(), update(dt,state), setMuted(b)}.
// Nothing is played until a key has been pressed: the player is built silent and suspended, so that press is answered at once. Assets are built by tools/audio_build.py, audio_calls.py, audio_extra.py and audio_stage3.py, in that order.
import { stage4 } from './audio_stage4.js';
const DIR = new URL('../assets/audio/', import.meta.url);

// the nine music loops are the same length, start on the same sample and are only ever faded
const MUSIC = ['m_c_base', 'm_c_mel', 'm_r_base', 'm_r_mel', 'm_taiko', 'm_noh', 'm_drive', 'm_streak', 'm_tension'];
const BOSS = ['barrels', 'kitchen', 'pot'], BOSS_MUSIC = BOSS.map(b => 'm_boss_' + b);   // 8 bars each, in step with the rest
const BEDS = ['a_birds', 'a_bamboo', 'a_stream', 'a_winter'];
//                 birds bamboo stream winter   (season k 0 blossom, 1 green, 2 red maple, 3 snow)
const SEASONS = [[1, .45, 0, 0], [.7, .6, 0, 0], [.3, 1, 0, .12], [.04, .3, 0, 1]];
const SEASON_NAMES = { spring: 0, blossom: 0, summer: 1, green: 1, autumn: 2, maple: 2, red: 2, winter: 3, snow: 3 };
// how loud menu drums and the long call are, in dB. Tune here. start = entering the game or carrying on from pause; quiet = shop and shrine
const MENU_DB = { start: 0, quiet: -5, menu: -3 };
const PLACES = { title: 'start', start: 'start', resume: 'start', shop: 'quiet', stall: 'quiet', shrine: 'quiet' };
// one call at a time: a call only starts over one of the same rank or lower
const RANK = { confirm: 1, streak: 2, stage: 3, gStart: 3, gClear: 4, lantern: 4, skill: 4, dish: 4, shield: 5, power: 5, special: 5, meter: 6, gate: 6, hit: 7, dragon: 7, path: 8, end: 9 };
const LONGS = ['c_long1', 'c_long2', 'c_long3', 'c_long4'], SHORTS = ['c_short1', 'c_short2', 'c_short3', 'c_short4'];
const BIGS = ['tk_big1', 'tk_big2', 'tk_big3'], TAPS = ['tk_menu1', 'tk_menu2', 'tk_menu3', 'tk_menu4'], CRACKS = ['ts_crack1', 'ts_crack2', 'ts_crack3'];
const MENU_FIRST = [...TAPS, ...LONGS];                      // unpacked before everything else, so the first key press can be answered
const POWER_LIFT = { magnet: .97, shield: .92, dash: 1.1, spring: 1.15, twin: 1.02, multi: 1.04, fortune: 1.0, purge: 1.07, cat: 1.13 };
const COIN_STEPS = [0, 2, 5, 7, 9, 12, 14, 17];
const WOOD = /crate|barrel|basket|cart|pole|bamboo|tool/, METAL = /pan|knives|knife|board/, CLOTH = /noren|beam|cloth|lantern/, WET = /puddle|soy|water|stream|splash/;
// what each background character sounds like before it throws, and what lands
const WARN = { tanuki: 'w_tanuki', macaque: 'w_macaque', monkey: 'w_macaque', crow: 'w_crow', porter: 'w_porter', gardener: 'w_gardener', cutter: 'w_cutter', boar: 'w_boar', bull: 'w_boar', kappa: 'w_kappa', frog: 'w_kappa', koi: 'w_koi' };
const LANDS = [[/barrel/, 'l_barrel'], [/splat/, 'l_splat'], [/swoop|swing/, 'l_swoop'], [/ladder/, 'l_ladder'], [/leaf|snow/, 'l_leaves'], [/cane/, 'l_cane'], [/boar|bull/, 'l_boar'], [/koi|stone_sink/, 'l_splash'], [/umbrella/, 'hit_cloth']];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const LANTERN_BLOW = 1.65;                                   // when the fifth lantern's drum lands, printed by audio_stage3.py
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const kindOf = d => String(d.kind ?? d.obstacle ?? d.power ?? d.type ?? d.name ?? '').toLowerCase();

export function initAudio(bus, opts = {}) {
  let ctx = opts.context || null, muted = false, musicOn = true, ready = false, booting = null, warned = false, manifest = null;
  let callBus, call = null, lastCall = '', lastConfirm = -9, lastMove = -9, hover = null, mode = 'title', graceAt = 0, woken = false;
  let out, master, music, duck, amb, ambDuck, sfxBus;
  const buf = {}, bytes = {}, played = {}, layer = {}, last = {}, lastAt = {};
  const target = new Float64Array(MUSIC.length + BEDS.length + BOSS.length + 1).fill(-1);
  const now = { x: 0, age: 25, speed: 8, streak: 0, route: 'corridor', season: 0 };
  let boss = '', loud, tension = false, dragonLeft = 0, voices = 0, coinCombo = 0, lastCoin = -9, lastStep = -1, woodTurn = 0, slideSrc = null, graceSrc = null, hushed = false, paused = false;
  const warn = e => { if (!warned) { warned = true; console.warn('audio unavailable:', e && e.message || e); } };

  // fetch (silently) straight away so the first key press is answered quickly
  const fetched = (async () => {
    manifest = await (await fetch(new URL('manifest.json', DIR))).json();
    const get = async n => {
      const r = await fetch(new URL(n + '.ogg', DIR));
      if (!r.ok) throw new Error(n + '.ogg ' + r.status);
      bytes[n] = await r.arrayBuffer();
    };
    const all = [...manifest.shots, ...Object.keys(manifest.loops)];
    await Promise.all(MENU_FIRST.map(async n => { await get(n); if (!opts.context) buf[n] = await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(bytes[n].slice(0)); }));
    await Promise.all(all.filter(n => !MENU_FIRST.includes(n)).map(get));
  })().catch(warn);

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const ramp = (p, v, tau, when = ctx.currentTime) => p.setTargetAtTime(v, when, tau);

  function graph() {
    out = gain(muted ? 0 : 1, ctx.destination);
    // ceiling: untouched below 0.6, never above 0.84 (-1.5 dBFS)
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const v = i / 2048 - 1, a = Math.abs(v);
      curve[i] = a <= .6 ? v : Math.sign(v) * (.6 + .24 * Math.tanh((a - .6) / .24));
    }
    shaper.curve = curve; shaper.connect(out);
    loud = gain(1, shaper);                            // PATHBREAKER only: past the limiter, still under the ceiling
    const trim = gain(0.766, shaper);                 // cancels the compressor's built-in make-up gain
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20;
    lim.attack.value = .003; lim.release.value = .2; lim.connect(trim);
    master = gain(1, lim);
    duck = gain(1, master); music = gain(musicOn ? 1 : 0, duck);
    ambDuck = gain(1, master); amb = gain(1, ambDuck);
    sfxBus = gain(.85, master);
    callBus = gain(1, lim);                            // past the pause dimming, still under the ceiling
  }

  function loopSource(name, dest, when) {
    const s = ctx.createBufferSource(), pad = manifest.pad;
    s.buffer = buf[name]; s.loop = true;
    s.loopStart = pad; s.loopEnd = pad + manifest.loops[name];
    s.connect(dest); s.start(when, pad);
    return s;
  }

  // the tower bell is made here from its own overtones, like a big temple bell: a low hum, a slow beat, a soft wooden knock
  const cast = (secs, hum) => {
    const r = 48000, n = Math.round(secs * r), b = new AudioBuffer({ length: n, sampleRate: r, numberOfChannels: 1 }), d = b.getChannelData(0), F = [[hum, 1, 1], [hum * 1.008, .5, 1], [hum * 2.01, .62, .7], [hum * 2.74, .4, .45], [hum * 3.9, .25, .3], [hum * 5.3, .16, .18], [hum * 7.1, .09, .1]]; let top = 0;
    for (const [f, a, l] of F) { const w = 2 * Math.PI * f / r, q = Math.exp(-4.6 / (secs * l * r)); let e = a; for (let i = 0; i < n; i++) { d[i] += Math.sin(w * i) * e; e *= q; } }
    let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .12; const t = i / r; d[i] = d[i] * Math.min(1, t / .004) * Math.min(1, (n - i) / 2400) + lp * 1.6 * Math.exp(-t * 60); top = Math.max(top, Math.abs(d[i])); }
    for (let i = 0; i < n; i++) d[i] *= .8 / top; return b;
  };

  // unpack every sound while the game loads: doing it on the first key press made the start of the run stutter
  const unpacked = fetched.then(async () => {
    if (opts.context || typeof OfflineAudioContext === 'undefined') return;
    buf.bell_deep = cast(3.6, 98); buf.bell_toll = cast(1.5, 131);
    const off = new OfflineAudioContext(2, 48000, 48000);
    await Promise.all(Object.keys(bytes).map(async n => { try { buf[n] ||= await off.decodeAudioData(bytes[n].slice(0)); } catch (e) { warn(n, e); } })); // one bad file must not silence the rest
  }).catch(warn);

  function boot() {
    if (booting) return booting;
    try {
      if (!ctx) ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
      if (!opts.context && !woken) ctx.suspend();
      graph();
    } catch (e) { warn(e); return (booting = Promise.resolve()); }
    booting = unpacked.then(async () => {
      await Promise.all(Object.keys(bytes).map(async n => { try { buf[n] ||= await ctx.decodeAudioData(bytes[n].slice(0)); } catch (e) { warn(n, e); } }));
      const when = ctx.currentTime + (opts.context ? 0 : .1);
      for (const n of MUSIC) { layer[n] = gain(0, music); if (buf[n]) loopSource(n, layer[n], when); }
      for (const n of [...BOSS_MUSIC, 'm_dragon']) if (buf[n]) { layer[n] = gain(0, music); loopSource(n, layer[n], when); }
      for (const n of BEDS) { layer[n] = gain(0, amb); if (buf[n]) loopSource(n, layer[n], when); }
      ready = true; mix(true);
    }).catch(warn);
    return booting;
  }

  function start() {
    if (opts.context) return boot();
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) {
      woken = true; const p = boot(); if (ctx && ctx.state === 'suspended') ctx.resume(); return p;
    }
  }
  if (!opts.context && typeof window !== 'undefined') {
    unpacked.then(() => boot());
    const wake = () => { woken = true; boot(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
    const item = e => e.target && e.target.closest && e.target.closest('button,[data-ui]');
    window.addEventListener('keydown', e => { wake(); if (!e.repeat && mode === 'shrine' && /^(Enter|NumpadEnter|Space)$/.test(e.code)) confirm('shrine'); }, true);
    window.addEventListener('pointerdown', wake, true); window.addEventListener('pointerup', wake, true);
    window.addEventListener('click', e => { if (e.isTrusted && item(e)) confirm(); }, true);
    window.addEventListener('pointerover', e => { const b = item(e); if (b !== hover) { hover = b; if (b && e.isTrusted && e.pointerType === 'mouse' && mode !== 'run') move(); } }, true);
  }

  // ---- layer mix from the state of the run (allocates nothing)
  function set(i, name, v, tau, instant) {
    if (!instant && Math.abs(target[i] - v) < .012) return;
    target[i] = v;
    if (instant) layer[name].gain.value = v; else ramp(layer[name].gain, v, tau);
  }
  function mix(instant) {
    const old = smooth(29, 60, now.age), young = 1 - old, rav = now.route === 'ravine' ? 1 : 0;
    const hi = 1 - .15 * old;                                  // the bed thins as he ages
    const calm = dragonLeft > 0 ? .3 : boss ? .55 : 1;         // the tune steps back for a boss, and further for the dragon's flute
    for (let i = 0; i < BOSS.length; i++) if (layer[BOSS_MUSIC[i]]) set(13 + i, BOSS_MUSIC[i], boss === BOSS[i] ? 1 : 0, boss ? .5 : .9, instant);
    if (layer.m_dragon) set(16, 'm_dragon', dragonLeft > 0 ? 1 : 0, dragonLeft > 0 ? .12 : .5, instant);
    set(0, 'm_c_base', (1 - rav) * hi, .8, instant);
    set(1, 'm_c_mel', calm * (1 - rav) * (.06 + .94 * young), 1.0, instant);
    set(2, 'm_r_base', rav * hi, .8, instant);
    set(3, 'm_r_mel', calm * rav * (.12 + .88 * young), 1.0, instant);
    set(4, 'm_taiko', .14 + .86 * young, 1.0, instant);        // taiko intensity: an age read-out
    set(5, 'm_noh', smooth(30, 56, now.age), 1.2, instant);
    set(6, 'm_drive', smooth(9.2, 13.5, now.speed) * (1 - .55 * old), .6, instant);
    set(7, 'm_streak', clamp((now.streak - 1) / 3, 0, 1), now.streak > 1 ? .25 : .8, instant);
    set(8, 'm_tension', tension ? (boss ? .5 : 1) : 0, .35, instant);
    const s = SEASONS[now.season];
    set(9, 'a_birds', s[0] * (rav ? .7 : 1), 1.5, instant);
    set(10, 'a_bamboo', Math.max(s[1], rav * .9), 1.5, instant);
    set(11, 'a_stream', rav * (now.season === 3 ? .45 : .9), 1.2, instant);
    set(12, 'a_winter', s[3], 1.5, instant);
  }

  // one-shot; panned by where it happened
  function play(name, vol = 1, rate = 1, delay = 0, x, low = false) {
    if (!ready || !buf[name] || (!opts.context && ctx.state !== 'running')) return null;
    const t = ctx.currentTime;
    if (t - (lastAt[name] ?? -9) < .025 && !delay) return null;       // the same sound twice in one frame is one sound
    if (voices >= (low ? 14 : 28)) return null;
    lastAt[name] = t;
    const s = ctx.createBufferSource(); s.buffer = buf[name]; s.playbackRate.value = rate;
    const g = gain(vol), dx = x === undefined ? 0 : x - now.x * .5;
    if (dx) { const p = ctx.createStereoPanner(); p.pan.value = clamp(dx / 7, -.7, .7); s.connect(g).connect(p).connect(sfxBus); }
    else s.connect(g).connect(sfxBus);
    voices++; s.onended = () => { voices--; g.disconnect(); };
    s.start(t + delay);
    played[name] = (played[name] || 0) + 1;
    return s;
  }
  function dip(node, level, hold, rel = .5, attack = .03) {
    const t = ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    ramp(node.gain, level, attack, t); ramp(node.gain, 1, rel, t + hold);
  }
  function stop(src, tau = .05) {
    if (!src) return;
    try { src.stop(ctx.currentTime + tau * 4); } catch {}
  }
  function endGrace() {
    if (!hushed) return;
    hushed = false; stop(graceSrc && graceSrc.src, .25);
    if (graceSrc) ramp(graceSrc.g.gain, 0, .25);
    graceSrc = null;
    ramp(music.gain, musicOn ? 1 : 0, .35); ramp(amb.gain, 1, .35);
  }

  // ---- recorded calls, drums and clappers
  const clock = () => opts.context ? ctx.currentTime * 1000 : performance.now();
  const db = v => 10 ** (v / 20), elder = () => smooth(29, 65, now.age);
  const live = () => ctx && callBus && (opts.context || ctx.state === 'running' || woken);
  const pick = list => { let n; do n = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && n === lastCall); return n; };
  function sound(name, dest, vol, rate, at, to, over) {        // to, over: glide to another rate in this many seconds
    if (!buf[name]) return null;
    const s = ctx.createBufferSource(); s.buffer = buf[name]; s.playbackRate.setValueAtTime(rate, at);
    if (to) s.playbackRate.linearRampToValueAtTime(to, at + over);
    const g = gain(vol, dest); s.connect(g); s.onended = () => g.disconnect(); s.start(at);
    played[name] = (played[name] || 0) + 1;
    return s;
  }
  function hush(tau = .02) {                                     // fade the running call and anything it still had to come
    if (!call) return;
    const c = call; call = null; ramp(c.g.gain, 0, tau);
    for (const s of c.src) try { s.stop(ctx.currentTime + tau * 6); } catch {}
  }
  // parts: [take or list of takes, seconds after now, rate, volume, glide to]. Drums belong to the call, so they stop with it.
  function shout(kind, parts, vol = 1, dipTo = .4) {
    if (!live()) return null;
    const t = ctx.currentTime;
    if (call && call.end > t && call.rank > RANK[kind]) return null;
    hush();
    const g = gain(vol, callBus), c = call = { kind, rank: RANK[kind], g, src: [], end: t };
    for (const [take, at, rate = 1, v = 1, to] of parts) {
      const name = Array.isArray(take) ? pick(take) : take; if (!buf[name]) continue;
      const voice = name[0] === 'c', low = voice ? 1 - .2 * elder() : 1, len = buf[name].duration / (rate * low);
      if (voice) lastCall = name;
      const s = sound(name, g, v, rate * low, t + at, to && to * low, len); if (!s) continue;
      c.src.push(s); if (voice) c.end = Math.max(c.end, t + at + len);
    }
    if (c.end > t && dipTo < 1) dip(duck, dipTo, c.end - t - .4 > .2 ? c.end - t - .4 : .2, .35, .02);
    return c;
  }
  const drum = (list, vol, rate = 1, at = 0) => live() && sound(pick(list), callBus, vol, rate, ctx.currentTime + at);
  const placeOf = p => PLACES[p || (mode === 'title' ? 'title' : mode === 'shrine' || mode === 'stall' ? mode : '')] || 'menu';
  let turn = 0;
  function move(dir = 0, place) {
    if (!live()) return; const t = clock(); if (t - lastMove < 25) return; lastMove = t;
    turn = (turn + 1 + Math.floor(Math.random() * (TAPS.length - 1))) % TAPS.length;      // never the same take twice running
    sound(TAPS[turn], callBus, .8 * db(MENU_DB[placeOf(place)]), dir < 0 ? 1.07 : dir > 0 ? .95 : 1, ctx.currentTime);
  }
  function confirm(place) {
    const t = clock(); if (t - lastConfirm < 120) return; lastConfirm = t;      // a click and its own menu action are one press
    if (!live()) return;
    const v = db(MENU_DB[placeOf(place)]), take = pick(LONGS), low = 1 - .2 * elder();
    const c = shout('confirm', [[take, 0], [TAPS[0], (manifest?.calls.drop[take] || 2) / low, .8, 1]], v, .55);
    if (c) c.from = mode; else drum(TAPS, .8 * v);
  }

  // the Noodle Dragon: a run-up and a blow, then its own music layer until powerEnd
  function dragon() {
    if (dragonLeft > 11) return;                                 // `power` and `dragon` for the same pickup are one start
    dragonLeft = 12; mix(false);                                 // 12 s is only a safety net if powerEnd never comes
    play('dragon_in', 1); dip(duck, .25, .5, .25, .02);
    shout('dragon', [['c_group', .5, 1.06], ['c_short3', 1.75, 1.15, .9]], 1.05, 1);
  }
  function dragonEnd() { if (dragonLeft > 0) { dragonLeft = 0; play('dragon_out', .9); mix(false); } }
  const noDragon = () => { dragonLeft = 0; };
  const fraction = p => clamp(p > 1 ? p / 100 : +p || 0, 0, 1);

  const vary = w => 1 - w / 2 + Math.random() * w;
  const on = {
    step(d) {
      const i = lastStep = (lastStep + 1) % 6;
      const rock = now.route === 'ravine';
      play((rock ? 'step_rock' : 'step_stone') + (i + 1), .55 * vary(.3), vary(.1), 0, d.x, true);
    },
    jump(d) { if (slideSrc) { stop(slideSrc); slideSrc = null; } play('jump', .75, vary(.08), 0, d.x); },
    land(d) { play('land', .8, vary(.08), 0, d.x); },
    slide(d) { slideSrc = play('slide', .8, vary(.08), 0, d.x); },
    lane(d) { play('lane', .6, vary(.14), 0, d.x, true); },
    fall(d) { play('lane', .8, .65, 0, d.x); },                  // fast fall
    slip(d) { play('hit_splash', .4, 1.25 * vary(.1), 0, d.x); }, // soy: a wobble, never a death
    smash(d) { play((woodTurn ^= 1) ? 'hit_wood1' : 'hit_wood2', .75, 1.12, 0, d.x); },
    shieldBreak() { play('shield_break', .9); drum(CRACKS, .8); shout('shield', [[SHORTS, .04, 1.08]]); },
    drop() { play('hit_splash', .55, .8, .55); play('land', .9, .85, .5); },
    climb(d) { play('jump', .9, .8, 0, d.x); },
    coin(d) {
      const t = ctx.currentTime;
      coinCombo = t - lastCoin < .9 ? Math.min(coinCombo + 1, COIN_STEPS.length - 1) : 0;
      lastCoin = t; lastAt.coin = -9;
      play('coin', .75, 2 ** (COIN_STEPS[coinCombo] / 12), 0, d.x);
    },
    power(d) {
      const k = kindOf(d);
      if (/dragon/.test(k)) return dragon();
      const n = /cat|lucky_cat/.test(k) ? 'lucky_cat' : /magnet/.test(k) ? 'pow_magnet' : /shield/.test(k) ? 'pow_shield' : /dash/.test(k) ? 'pow_dash' :
        /spring/.test(k) ? 'pow_spring' : /twin/.test(k) ? 'pow_twin' : /multi|coin/.test(k) ? 'pow_multi' : /purge/.test(k) ? 'pow_purge' : 'pow_fortune';
      play(n, .9); if (n === 'pow_twin') play(n, .6, 1.122, .14, now.x * .5 + 4);      // answered from the other side
      const up = POWER_LIFT[n === 'lucky_cat' ? 'cat' : n.slice(4)];
      drum(BIGS, .75, 1.25 * up); shout('power', [[SHORTS, .03, up, 1, up * 1.16]]);
    },
    powerEnd(d) { if (/dragon/.test(kindOf(d))) return dragonEnd(); play(/shield/.test(kindOf(d)) ? 'shield_break' : 'power_end', .75); },
    dragon(d) { if (d.on === false) dragonEnd(); else dragon(); },
    spring(d) { on.power({ ...d, kind: 'spring' }); },
    twin(d) { on.power({ ...d, kind: 'twin' }); },
    // high roads
    highStart() { play('high_start', .85); dip(duck, .7, .7, .6); },
    highEnd() { play('high_end', .75); },
    liftHard(d) { play('lift_hard', .95, 1, 0, d.x); drum(CRACKS, .5); },
    // the taiko comes nearer with each lantern; the fifth promises the boss
    lantern(d) {
      const n = clamp(Math.round(+d.n || 1), 1, 5);
      play('lantern' + n, n < 5 ? 1.1 : 1.3); if (n < 5) return dip(duck, .5 - .04 * n, .3 * n + .3, .6, .1);
      dip(duck, .3, 2.6, 1.6, .25); dip(ambDuck, .4, 2.6, 1.6, .25);
      shout('lantern', [[LONGS, LANTERN_BLOW + .55, .8]], .5, 1);                             // far off and low: it has heard him
    },
    // passed a breakable without enough: half a blow, then a question. The nearer he was, the higher and clearer it asks
    breakMiss(d) { const p = fraction(d.pct); play('break_miss', .8, 1, 0, d.x); play('break_tease', .45 + .45 * p, .9 + .3 * p, .22, d.x); },
    // cooking, skills, screens
    dishCooked() { play('dish_cooked', .9); dip(duck, .55, 1, .6); shout('dish', [[SHORTS, .62, 1.05, .8]], 1, 1); },
    ingredientLost(d) { play('ingredient_lost', .7, 1, .3, d.x); },                            // just after the hit that caused it
    skillGained(d) { const l = clamp(+d.level || 1, 1, 3); play('skill_gain', .9, [1, 1.122, 1.26][l - 1]); dip(duck, .5, 1, .6); shout('skill', [[SHORTS, .34, .94 + .06 * l]], .9, 1); },
    special(d) { const n = 'sp_' + d.style; play(buf[n] ? n : 'sp_blade', .95); shout('special', [[SHORTS, .1, 1.1]], 1, .55); },
    inkSweep() { play('ink_sweep', .6, vary(.1)); },
    stall() { play('stall', .85); dip(duck, .6, 1, .6); },
    near(d) { play('near', .8, 1 + .05 * Math.min(now.streak, 5), 0, d.x); drum(CRACKS, .28, 1.1); },
    streak() { play('streak', .85); if (Math.random() > .6 * elder()) shout('streak', [[SHORTS, 0, 1.12, .75]], 1, .6); },
    hit(d) {
      const k = kindOf(d);
      if (slideSrc) { stop(slideSrc); slideSrc = null; }
      if (WET.test(k)) { play('hit_splash', .85, vary(.08), 0, d.x); if (/puddle|soy/.test(k)) return; }
      else if (CLOTH.test(k)) play('hit_cloth', .9, vary(.08), 0, d.x);
      else if (WOOD.test(k)) play((woodTurn ^= 1) ? 'hit_wood1' : 'hit_wood2', .9, vary(.08), 0, d.x);
      else if (METAL.test(k)) play('hit_metal', .85, vary(.08), 0, d.x);
      else play('hit_wood1', .9, vary(.08), 0, d.x);
      // the frozen moment: everything else falls away
      if (d.end) {                                               // the last pose: clappers roll into one crack, a long falling call, then nothing
        const at = manifest.calls.crack;
        const c = shout('end', [['ts_roll', 0], ['tk_big1', at, .8, 1.1], [LONGS, at + .08, 1, 1, .72]], .8, 1);
        graceAt = c ? c.end - .5 : 0;
        const t = ctx.currentTime; duck.gain.cancelScheduledValues(t); ramp(duck.gain, 0, .02, t); ramp(duck.gain, 1, .3, t + 5);
        dip(ambDuck, .08, 3.4, .8, .02);
      } else {
        drum(CRACKS, 1); drum(BIGS, 1, .9, .03);
        shout('hit', [[SHORTS, .05, 1.04]], 1.05);
        dip(duck, 0, .55, .45, .008); dip(ambDuck, .1, .55, .45, .008);
      }
    },
    age() { play('age', .7, 1, .95); },
    stage() { play('stage', .6, 1, 1.3); shout('stage', [['tk_big1', 1.25, .75, 1.1], [LONGS, 1.3, .82]], .78, .45); },
    gauntletStart() { tension = true; play('g_start', .85); shout('gStart', [['c_short3', .1, 1.05], [BIGS, .62, 1], ['c_short2', .8, .85]], 1, .55); },
    gauntletClear() { tension = false; play('g_clear', .8); drum(BIGS, .9); shout('gClear', [['c_group', .02]]); },
    gauntletFail() { noDragon(); tension = false; boss = ''; play('g_fail', .85, 1, .5); },
    shrine(d) { play('shrine', .85, 1, 0, d.x); dip(duck, .5, 1.6, .8); },
    learn() { play('learn', .85); dip(duck, .5, 1.0); },
    meterFull() { play('meter_full', .5); play('bell_deep', 1); shout('meter', [['c_short2', .15, .9, .8], ['c_short4', .75, 1, .9], ['c_short3', 1.3, 1.12, 1]], 1, .5); },
    bellToll(d) { play('bell_toll', .13 + .2 * d.power, .98 + .1 * d.power, 0, undefined, true); },   // low, under the music, a little nearer the longer it waits
    bellBurst() {                                                // the loudest moment in the game: the music stops dead for it
      if (buf.path_blow) sound('path_blow', loud, 1.15, 1, ctx.currentTime);
      play('bell_deep', .7, 1.35); play('shield_break', .6, .8); drum(CRACKS, .9);
      shout('path', [['c_group', .1, 1.04], ['tk_big2', manifest.calls.drop.c_long1, .75, 1.2]], 1.5, 1);
      dip(duck, 0, .7, .5, .008); dip(ambDuck, .1, .7, .5, .008);
    },
    // background characters
    actorWind(d) { play(WARN[d.who] || 'w_porter', .8, vary(.08), 0, d.x); },
    actorLand(d) { const k = kindOf(d), hit = LANDS.find(l => l[0].test(k)); play(hit ? hit[1] : 'l_barrel', .7, vary(.1), 0, d.x); },
    // bosses
    bossStart(d) { boss = String(d.id || ''); },
    bossWind(d) { play('b_wind_' + (BOSS.includes(d.id) ? d.id : boss), .9, vary(.05), 0, d.x); },
    bossStrike(d) { play('b_strike_' + (BOSS.includes(d.id) ? d.id : boss), .95, vary(.06), 0, d.x); },
    bossHurt(d) { play('b_strike_' + (BOSS.includes(d.id) ? d.id : boss), 1, .75); drum(BIGS, .8, .85); },
    bossFinish(d) { boss = ''; play(d.clean ? 'b_finish_clean' : 'b_finish', .9); dip(duck, .5, 1.2, .8); },
    // breakable parts: the tower keeps its own sounds, the boss has bossHurt
    partStart(d) {
      if (d.id === 'cedar') { play('cedar_crack', 1); dip(duck, .5, 1.8, .8); }
      else if (d.id === 'wheel') { play('wheel_break', 1); dip(duck, .5, .8, .6); }
    },
    partHit(d) {
      if (d.id === 'cedar') { play('cedar_fall', 1); dip(duck, .3, 1.2, 1); }
      else if (d.id === 'wheel') { play('l_barrel', 1, .55); play('wheel_roll', .95); dip(duck, .55, 2.4, .8); }
    },
    food(d) { const k = kindOf(d); play(/tuna/.test(k) ? 'food_tuna' : 'food', .8, /maki/.test(k) ? 1.12 : /wasabi/.test(k) ? 1.5 : /tempura/.test(k) ? 1.26 : 1, 0, d.x); },
    bento() { play('bento', .95, 1, .12); dip(duck, .5, 1, .6); },
    eventWait() { play('near', .5, .7); },
    crash() { play('hit_wood1', 1, .5); play('hit_wood2', .8, .62, .07); }, // the weight of it, exactly when it lands on the path
    towerFall() { play('tower_fall', 1); dip(duck, .35, 3.2, 1.0, .2); },
    gate(d) {
      const boss = d.boss || /boss/.test(kindOf(d));
      play(boss ? 'gate_boss' : 'gate', .9); if (!boss) return dip(duck, .65, 1.2, .8, .1);
      drum(BIGS, 1.1, .8); shout('gate', [[LONGS, .05, .92], ['tk_big2', 1.9, .85]], .9, .35);
    },
    grace() {
      if (hushed) return;
      noDragon(); hushed = true; tension = false; boss = '';
      ramp(music.gain, 0, .3); ramp(amb.gain, .45, .8);
      if (!buf.grace) return;
      const src = ctx.createBufferSource(); src.buffer = buf.grace;
      const g = gain(1, master); src.connect(g); src.start(Math.max(ctx.currentTime + .35, graceAt)); graceAt = 0;     // the flute waits for the last call
      graceSrc = { src, g }; played.grace = (played.grace || 0) + 1;
    },
    summary() { play('summary', .8); },
    restart() { noDragon(); tension = false; boss = ''; now.streak = 0; endGrace(); play('restart', .85); },
  };
  const s4 = stage4(on, { play, sound, dip, ramp, gain, drum, shout, stop, loopSource, buf, now, BIGS, LONGS, get ctx() { return ctx; }, get duck() { return duck; }, get ambDuck() { return ambDuck; } }); // before the bus is listened to
  for (const type in on) bus.addEventListener(type, e => {
    if (!ready || (!opts.context && ctx.state !== 'running')) return;
    try { on[type](e.detail || {}); } catch (err) { warn(err); }
  });

  // menu sounds answer the very first press, so they do not wait for the music to be ready
  bus.addEventListener('menuMove', e => move((e.detail || {}).dir, (e.detail || {}).place));
  bus.addEventListener('menuConfirm', e => confirm((e.detail || {}).place));

  function update(dt, state) {
    if (!state) return;
    now.x = state.x || 0; now.age = state.age ?? 25; now.speed = state.speed ?? 8;
    now.streak = state.streak || 0; now.route = state.route || 'corridor';
    let k = state.season;
    if (typeof k === 'string') k = SEASON_NAMES[k.toLowerCase()];
    if (typeof k !== 'number' || !isFinite(k)) k = now.age < 35 ? 0 : now.age < 55 ? 2 : 3;
    now.season = clamp(Math.round(k), 0, 3);
    const m = state.mode, was = mode; if (m !== undefined) mode = m;
    if (was === 'pause' && (m === 'run' || m === 'grace' || m === 'shrine')) {      // carrying on from pause is as loud as starting
      if (clock() - lastConfirm > 300) confirm('resume');
      else if (call && call.kind === 'confirm' && call.from === 'pause') ramp(call.g.gain, db(MENU_DB.start), .01);
    }
    if (state.boss !== undefined) boss = state.boss && !state.boss.done ? String(state.boss.id) : '';
    if (dragonLeft > 0 && m !== 'pause' && m !== 'shrine') dragonLeft = Math.max(0, dragonLeft - dt);
    if (!ready) return;
    if (hushed && m !== undefined && m !== 'grace' && m !== 'summary') endGrace();   // left for the title without a restart
    const p = m === 'pause';
    if (p !== paused) { paused = p; ramp(master.gain, p ? .35 : 1, .12); }
    s4.update(dt, state); mix(false);
  }

  return {
    start, update,
    setMusic(b) { musicOn = !!b; if (music) ramp(music.gain, musicOn && !hushed ? 1 : 0, .1); },   // not under the lone flute
    setMuted(b) { muted = !!b; if (out) ramp(out.gain, muted ? 0 : 1, .02); },
    click(yes, place, dir) { if (yes) confirm(place); else move(dir, place); },
    unpacked, debug: { get ctx() { return ctx; }, get ready() { return ready; }, get call() { return call; }, get callBus() { return callBus; }, get master() { return master; }, buf, played, target },
  };
}
