// Stage 4 sounds: boil, bets, blindfold puffs, hunter, Master's Trial, age changes. Files s4_* are built by tools/audio_stage4.py (recordings, CC0).
// audio.js calls stage4(on, a) once, before it listens to the bus, and .update(dt, state) every frame. state may carry sim.boil and sim.hunter.
import { KINDS } from './plan.js';

// tune here. Each moment: list of [sound, volume, rate, delay in s]
export const MOMENTS = {
  betOn: [['s4_bet', 1]],
  trial: [['s4_trial', 1]],
  betWin: [['s4_win', 1]],
  betLose: [['s4_lose', 1, 1, .15]],                     // just after the hit that lost it
  hunterStart: [['s4_snort', .8, .85]],
  hunterBurst: [['s4_burst', 1], ['s4_snort', .7, 1, .2]],
  hunterHit: [['s4_snort', 1, 1.08, .3]],
  hunterGone: [['s4_snort', .3, .75]],
};
export const BANK_STEPS = [0, 2, 5, 7, 9];               // half tones up for bank 1 to 5, the same ladder as the coins
export const VEIL = { rate: [.78, 1, 1.3], vol: [1, .8, 1], gap: .07 };   // left low, middle, right high
const BOIL = { full: 45, vol: [.4, .7], rate: [.92, 1.25] };            // from just boiling to the full 45 s
const STEPS = { cycle: [.66, .4], vol: [.16, 1.05], tone: [320, 7000], second: .13 };   // far to near: slow, quiet and dull to quick, loud and clear
const lerp = (r, k) => r[0] + (r[1] - r[0]) * k, unit = v => v > 1 ? 1 : v > 0 ? v : 0;

export function stage4(on, a) {
  let boiling = false, boilT = 0, boil = null, hunting = false, near = 0, stepBus = null, stepTone = null, next = 0, foot = 0, veilAt = -9, veils = 0, smashAt = -9, turn = 0;
  const go = (name, x) => { for (const [n, v, r = 1, d = 0] of MOMENTS[name]) a.play(n, v, r, d, x); };
  const add = (type, f) => { const was = on[type]; on[type] = was ? d => { was(d); f(d); } : f; };

  // one file played twice at two speeds, so 2.5 s of boiling never repeats the same way
  function boilOn() {
    if (boil || !a.buf.s4_boil) return;
    const g = a.gain(0, a.ambDuck), t = a.ctx.currentTime;
    boil = { g, one: a.loopSource('s4_boil', g, t), two: a.loopSource('s4_boil', g, t + .9) };
  }
  function boilOff(tau = .12) {
    if (!boil) return;
    const b = boil; boil = null; a.ramp(b.g.gain, 0, tau);
    b.one.onended = () => b.g.disconnect(); a.stop(b.one, tau * 1.5); a.stop(b.two, tau * 1.5);
  }
  const calm = () => { boiling = hunting = false; near = 0; boilOff(.2); };

  add('boilStart', () => { boiling = true; boilT = 0; });
  add('boilEnd', d => { boiling = false; boilOff(d.why === 'hit' ? .04 : .12); if (d.why === 'hit') a.play('hit_splash', .5, .7, .06); });
  add('betOn', d => {
    go('betOn'); a.drum(a.BIGS, .7, .95, .02);
    if (d.id !== 'trial') return;
    go('trial'); a.dip(a.duck, .35, 1.6, 1);
    a.shout('gStart', [['tk_big1', .02, .8, 1], [a.LONGS, .7, .84, .8], ['tk_big3', 1.3, .7, 1]], .85, 1);
  });
  add('betBank', d => { const n = Math.min(5, Math.max(1, Math.round(+d.n || 1))); a.play('s4_bank', .85 + .04 * n, 2 ** (BANK_STEPS[n - 1] / 12)); a.dip(a.duck, .7, .3, .4); });
  add('betWin', () => { go('betWin'); a.drum(a.BIGS, .9); a.dip(a.duck, .5, 1.2, .8); a.shout('gClear', [['c_group', .06, 1.03]], .9, 1); });
  add('betLose', () => { go('betLose'); });
  // the puff says the lane twice, by side and by pitch, so it also works on one phone speaker. Things across the whole path puff on both sides
  const puff = side => {
    const t = a.ctx.currentTime; veils = t - veilAt < .02 ? veils + 1 : 0; if (!veils) veilAt = t;
    a.play('s4_veil', VEIL.vol[side + 1], VEIL.rate[side + 1], .001 + VEIL.gap * veils, a.now.x * .5 + side * 4.9);
  };
  add('veiled', d => { if (KINDS[d.kind]?.wide) { puff(-1); puff(1); } else puff(d.x < -.8 ? -1 : d.x > .8 ? 1 : 0); });

  add('hunterStart', () => { hunting = true; near = 0; next = .5; go('hunterStart'); a.dip(a.duck, .5, .8, .6); });
  add('hunterBurst', d => { go('hunterBurst', d.x); a.dip(a.duck, .6, .7, .5); });
  add('hunterSmash', d => {
    const t = a.ctx.currentTime; if (t - smashAt < .08) return; smashAt = t;
    turn = (turn + 1) % 3; a.play('s4_smash', .85, [1, .86, 1.16][turn], 0, d.x);
  });
  add('hunterHit', () => { go('hunterHit'); });
  add('hunterEnd', d => { hunting = false; if (d.won) go('hunterGone'); });

  add('stage', d => { const n = 's4_age_' + d.stage; if (a.buf[n]) a.play(n, .9, 1, .05); });      // then the older drum and call at 1.3 s
  add('younger', () => { a.play('s4_age_young', .8); });
  add('grace', calm); add('restart', calm);

  function update(dt, s) {
    const m = s.mode, run = m === undefined || m === 'run';
    if (s.boil) { boiling = !!s.boil.on; boilT = s.boil.t || 0; } else if (boiling && run) boilT += dt;
    if (s.hunter) { hunting = !!s.hunter.on; near = unit(s.hunter.near); }
    if (m === 'title' || m === 'summary' || m === 'grace') { if (boiling || hunting || boil) calm(); return; }
    if (boiling) {
      boilOn();
      if (boil) {
        const k = unit(boilT / BOIL.full), v = lerp(BOIL.vol, k) * (run ? 1 : .3), r = lerp(BOIL.rate, k);
        if (Math.abs(v - (boil.v || 0)) > .015) { boil.v = v; a.ramp(boil.g.gain, v, .3); }
        if (Math.abs(r - (boil.r || 0)) > .004) { boil.r = r; a.ramp(boil.one.playbackRate, r, .2); a.ramp(boil.two.playbackRate, r * .83, .2); }
      }
    } else if (boil) boilOff();
    if (!hunting || !run) return;
    if (!stepBus) {
      stepTone = a.ctx.createBiquadFilter(); stepTone.type = 'lowpass'; stepTone.Q.value = .5; stepTone.connect(a.ambDuck);
      stepBus = a.gain(0, stepTone);
    }
    if ((next -= dt) > 0) return;
    const c = lerp(STEPS.cycle, near), t = a.ctx.currentTime; next += c; if (next < 0) next = c;
    a.ramp(stepBus.gain, lerp(STEPS.vol, near), .04); a.ramp(stepTone.frequency, STEPS.tone[0] * (STEPS.tone[1] / STEPS.tone[0]) ** near, .04);
    foot ^= 1;
    a.sound(foot ? 's4_step1' : 's4_step2', stepBus, 1, .96 + .08 * foot, t);
    a.sound(foot ? 's4_step2' : 's4_step1', stepBus, .75, 1.06, t + STEPS.second * (1 - .3 * near));
  }
  return { update, get state() { return { boiling, boilT, hunting, near, loop: !!boil }; } };
}
