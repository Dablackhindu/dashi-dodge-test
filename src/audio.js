// Dashi Dodge: sound. initAudio(bus) -> {start(), update(dt,state), setMuted(b)}.
// Nothing is created or played until a key has been pressed. Assets are built by tools/audio_build.py.
const DIR = new URL('../assets/audio/', import.meta.url);

// the nine music loops are the same length, start on the same sample and are only ever faded
const MUSIC = ['m_c_base', 'm_c_mel', 'm_r_base', 'm_r_mel', 'm_taiko', 'm_noh', 'm_drive', 'm_streak', 'm_tension'];
const BEDS = ['a_birds', 'a_bamboo', 'a_stream', 'a_winter'];
//                 birds bamboo stream winter   (season k 0 blossom, 1 green, 2 red maple, 3 snow)
const SEASONS = [[1, .45, 0, 0], [.7, .6, 0, 0], [.3, 1, 0, .12], [.04, .3, 0, 1]];
const SEASON_NAMES = { spring: 0, blossom: 0, summer: 1, green: 1, autumn: 2, maple: 2, red: 2, winter: 3, snow: 3 };
const COIN_STEPS = [0, 2, 5, 7, 9, 12, 14, 17];
const WOOD = /crate|barrel|basket|cart|pole|bamboo|tool/, METAL = /pan|knives|knife|board/, CLOTH = /noren|beam|cloth|lantern/, WET = /puddle|soy|water|stream|splash/;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const kindOf = d => String(d.kind ?? d.obstacle ?? d.power ?? d.type ?? d.name ?? '').toLowerCase();

export function initAudio(bus, opts = {}) {
  let ctx = opts.context || null, muted = false, ready = false, booting = null, warned = false, manifest = null;
  let out, master, music, duck, amb, ambDuck, sfxBus;
  const buf = {}, bytes = {}, played = {}, layer = {}, last = {}, lastAt = {};
  const target = new Float64Array(MUSIC.length + BEDS.length).fill(-1);
  const now = { x: 0, age: 25, speed: 8, streak: 0, route: 'corridor', season: 0 };
  let tension = false, voices = 0, coinCombo = 0, lastCoin = -9, lastStep = -1, woodTurn = 0, slideSrc = null, graceSrc = null, hushed = false, paused = false;
  const warn = e => { if (!warned) { warned = true; console.warn('audio unavailable:', e && e.message || e); } };

  // fetch (silently) straight away so the first key press is answered quickly
  const fetched = (async () => {
    manifest = await (await fetch(new URL('manifest.json', DIR))).json();
    await Promise.all([...manifest.shots, ...Object.keys(manifest.loops)].map(async n => {
      const r = await fetch(new URL(n + '.ogg', DIR));
      if (!r.ok) throw new Error(n + '.ogg ' + r.status);
      bytes[n] = await r.arrayBuffer();
    }));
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
    const trim = gain(0.766, shaper);                 // cancels the compressor's built-in make-up gain
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20;
    lim.attack.value = .003; lim.release.value = .2; lim.connect(trim);
    master = gain(1, lim);
    duck = gain(1, master); music = gain(1, duck);
    ambDuck = gain(1, master); amb = gain(1, ambDuck);
    sfxBus = gain(.85, master);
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
    await Promise.all(Object.keys(bytes).map(async n => { buf[n] = await off.decodeAudioData(bytes[n].slice(0)); }));
  }).catch(warn);

  function boot() {
    if (booting) return booting;
    try {
      if (!ctx) ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
      graph();
    } catch (e) { warn(e); return (booting = Promise.resolve()); }
    booting = unpacked.then(async () => {
      await Promise.all(Object.keys(bytes).map(async n => { buf[n] ||= await ctx.decodeAudioData(bytes[n].slice(0)); }));
      const when = ctx.currentTime + (opts.context ? 0 : .1);
      for (const n of MUSIC) { layer[n] = gain(0, music); loopSource(n, layer[n], when); }
      for (const n of BEDS) { layer[n] = gain(0, amb); loopSource(n, layer[n], when); }
      ready = true; mix(true);
    }).catch(warn);
    return booting;
  }

  function start() {
    if (opts.context) return boot();
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) {
      const p = boot(); if (ctx && ctx.state === 'suspended') ctx.resume(); return p;
    }
  }
  if (!opts.context && typeof window !== 'undefined') {
    window.addEventListener('keydown', () => { boot(); if (ctx && ctx.state === 'suspended') ctx.resume(); }, true);
    window.addEventListener('click', e => { if (e.isTrusted && e.target && e.target.closest && e.target.closest('button,[data-ui]')) play('ui'); });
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
    set(0, 'm_c_base', (1 - rav) * hi, .8, instant);
    set(1, 'm_c_mel', (1 - rav) * (.06 + .94 * young), 1.0, instant);
    set(2, 'm_r_base', rav * hi, .8, instant);
    set(3, 'm_r_mel', rav * (.12 + .88 * young), 1.0, instant);
    set(4, 'm_taiko', .14 + .86 * young, 1.0, instant);        // taiko intensity: an age read-out
    set(5, 'm_noh', smooth(30, 56, now.age), 1.2, instant);
    set(6, 'm_drive', smooth(9.2, 13.5, now.speed) * (1 - .55 * old), .6, instant);
    set(7, 'm_streak', clamp((now.streak - 1) / 3, 0, 1), now.streak > 1 ? .25 : .8, instant);
    set(8, 'm_tension', tension ? 1 : 0, .35, instant);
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
    ramp(music.gain, 1, .35); ramp(amb.gain, 1, .35);
  }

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
    shieldBreak() { play('shield_break', .9); },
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
      const n = /cat|lucky_cat/.test(k) ? 'lucky_cat' : /magnet/.test(k) ? 'pow_magnet' : /shield/.test(k) ? 'pow_shield' : /dash/.test(k) ? 'pow_dash' :
        /slow/.test(k) ? 'pow_slow' : /multi|coin/.test(k) ? 'pow_multi' : /purge/.test(k) ? 'pow_purge' : 'pow_fortune';
      play(n, .9);
      if (n === 'pow_purge' || n === 'lucky_cat') dip(duck, .55, .7);
    },
    powerEnd(d) { play(/shield/.test(kindOf(d)) ? 'shield_break' : 'power_end', .75); },
    near(d) { play('near', .8, 1 + .05 * Math.min(now.streak, 5), 0, d.x); },
    streak() { play('streak', .85); },
    hit(d) {
      const k = kindOf(d);
      if (slideSrc) { stop(slideSrc); slideSrc = null; }
      if (WET.test(k)) { play('hit_splash', .85, vary(.08), 0, d.x); if (/puddle|soy/.test(k)) return; }
      else if (CLOTH.test(k)) play('hit_cloth', .9, vary(.08), 0, d.x);
      else if (WOOD.test(k)) play((woodTurn ^= 1) ? 'hit_wood1' : 'hit_wood2', .9, vary(.08), 0, d.x);
      else if (METAL.test(k)) play('hit_metal', .85, vary(.08), 0, d.x);
      else play('hit_wood1', .9, vary(.08), 0, d.x);
      // the frozen moment: everything else falls away, clapper, clapper, drum
      play('death', 1, 1, .05);
      dip(duck, 0, .55, .45, .008); dip(ambDuck, .1, .55, .45, .008);
    },
    age() { play('age', .7, 1, .95); },
    stage() { play('stage', .85, 1, 1.3); },
    gauntletStart() { tension = true; play('g_start', .85); },
    gauntletClear() { tension = false; play('g_clear', .9); dip(duck, .45, 1.1); },
    gauntletFail() { tension = false; play('g_fail', .85, 1, .5); },
    shrine(d) { play('shrine', .85, 1, 0, d.x); dip(duck, .5, 1.6, .8); },
    learn() { play('learn', .85); dip(duck, .5, 1.0); },
    meterFull() { play('meter_full', .5); play('bell_deep', 1); dip(duck, .6, .5, .6); },
    bellToll(d) { play('bell_toll', .13 + .2 * d.power, .98 + .1 * d.power, 0, undefined, true); },   // low, under the music, a little nearer the longer it waits
    bellBurst() { play('bell_deep', .7, 1.35); play('hit_metal', .9, .62); play('shield_break', .6, .8); },
    eventWait() { play('ui', .6, .7); },
    crash() { play('hit_wood1', 1, .5); play('hit_wood2', .8, .62, .07); }, // the weight of it, exactly when it lands on the path
    towerFall() { play('tower_fall', 1); dip(duck, .35, 3.2, 1.0, .2); },
    gate(d) {
      const boss = d.boss || /boss/.test(kindOf(d));
      play(boss ? 'gate_boss' : 'gate', .9); dip(duck, boss ? .4 : .65, boss ? 2.2 : 1.2, .8, .1);
    },
    grace() {
      if (hushed) return;
      hushed = true; tension = false;
      ramp(music.gain, 0, .3); ramp(amb.gain, .45, .8);
      if (!buf.grace) return;
      const src = ctx.createBufferSource(); src.buffer = buf.grace;
      const g = gain(1, master); src.connect(g); src.start(ctx.currentTime + .35);
      graceSrc = { src, g }; played.grace = (played.grace || 0) + 1;
    },
    summary() { play('summary', .8); },
    restart() { tension = false; now.streak = 0; endGrace(); play('restart', .85); },
    ui() { play('ui', .8); },
    menu() { play('ui', .8); },
    confirm() { play('ui_confirm', .8); },
  };
  for (const type in on) bus.addEventListener(type, e => {
    if (!ready || (!opts.context && ctx.state !== 'running')) return;
    try { on[type](e.detail || {}); } catch (err) { warn(err); }
  });

  function update(dt, state) {
    if (!state) return;
    now.x = state.x || 0; now.age = state.age ?? 25; now.speed = state.speed ?? 8;
    now.streak = state.streak || 0; now.route = state.route || 'corridor';
    let k = state.season;
    if (typeof k === 'string') k = SEASON_NAMES[k.toLowerCase()];
    if (typeof k !== 'number' || !isFinite(k)) k = now.age < 35 ? 0 : now.age < 55 ? 2 : 3;
    now.season = clamp(Math.round(k), 0, 3);
    if (!ready) return;
    const m = state.mode;
    if (hushed && m !== undefined && m !== 'grace' && m !== 'summary') endGrace();   // left for the title without a restart
    const p = m === 'pause';
    if (p !== paused) { paused = p; ramp(master.gain, p ? .35 : 1, .12); }
    mix(false);
  }

  return {
    start, update,
    setMuted(b) { muted = !!b; if (out) ramp(out.gain, muted ? 0 : 1, .02); },
    click(confirm) { play(confirm ? 'ui_confirm' : 'ui', .8); },
    unpacked, debug: { get ctx() { return ctx; }, get ready() { return ready; }, get master() { return master; }, buf, played, target },
  };
}
