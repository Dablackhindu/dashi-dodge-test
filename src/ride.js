// The noodle dragon's path: how high his back is at every metre, and where the chef gets off. Pure rules, nothing allocated while running.
export const RIDE = { low: 2.4, lift: 0.5, up: 0.8, off: 1.8, down: 2, clear: 2.2 }; // metres, metres, then seconds: up, off the roofs, down, and how much path is empty after he lands
const ease = k => k * k * (3 - 2 * k), N = 128;
export class Ride {
  constructor() { this.on = false; this.t = this.full = this.k = this.s0 = this.s1 = this.y = this.x = 0; this.S = new Float64Array(6); this.Y = new Float64Array(6); this.n = 0; this.trail = new Float32Array(N); }
  // from (s, y), at speed v for `secs`; `end`: where the roofs stop, 0 on the ground. The path is laid in metres, so the landing never moves
  start(s, y, x, v, secs, end = 0) {
    const S = this.S, Y = this.Y, R = RIDE; this.on = true; this.t = this.full = secs; this.k = 0; this.s0 = s; this.s1 = s + v * secs; this.y = y; this.x = x; this.trail.fill(x); let n = 0; S[n] = s; Y[n++] = y;
    if (y > 1.5) { const top = y + R.lift, off = Math.max(R.off, (top - R.low) * 0.6), last = this.s1 - (off + R.down) * v, a = Math.max(s + 0.6 * v, Math.min(end - 3, last)); S[n] = s + 0.6 * v; Y[n++] = top; S[n] = a; Y[n++] = top; S[n] = a + off * v; Y[n++] = R.low; } else { S[n] = s + R.up * v; Y[n++] = R.low; }
    S[n] = this.s1 - R.down * v; Y[n++] = R.low; S[n] = this.s1; Y[n++] = 0; this.n = n;
  }
  heightAt(s) { const S = this.S, Y = this.Y; if (s <= S[0]) return Y[0]; for (let i = 1; i < this.n; i++) if (s < S[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * ease((s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1])); return 0; }
  move(s, x, v) { this.k = Math.min(1, (s - this.s0) / (this.s1 - this.s0)); this.t = Math.max(0.001, (this.s1 - s) / Math.max(1, v)); this.y = this.heightAt(s); this.x = x; this.at = s; this.trail[Math.floor(s * 2) & N - 1] = x; }
  xAt(s) { if (s >= this.at) return this.x; const f = Math.max(this.at - 60, s) * 2, i = Math.floor(f), a = this.trail[i & N - 1], b = i + 1 > Math.floor(this.at * 2) ? this.x : this.trail[i + 1 & N - 1]; return a + (b - a) * (f - i); } // each link follows where the head went
}
