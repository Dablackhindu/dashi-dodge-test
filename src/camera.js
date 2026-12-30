// The camera behind the chef. The run framing is the approved one: do not retune it.
// Boom 5 m, 15 degrees down, socket 1.2 m up, pivot at the middle of the capsule (0.88 m), 90 degrees wide. It stays
// straight behind him across the lanes and holds its own height, so he moves inside the picture when he jumps or slides.
import { PerspectiveCamera, MathUtils } from 'three';
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = v => { v = sat(v); return v * v * (3 - 2 * v); }, RAD = Math.PI / 180;
export const UNREAL = { boom: 5, pitch: -15, socket: 1.2, pivot: 0.88, fov: 90 };
const c15 = Math.cos(UNREAL.pitch * RAD), s15 = -Math.sin(UNREAL.pitch * RAD);
const RUN = { side: 0, up: UNREAL.pivot + UNREAL.boom * s15 + UNREAL.socket * c15, back: UNREAL.boom * c15 - UNREAL.socket * s15, pitch: UNREAL.pitch, yaw: 0, fov: UNREAL.fov };
// Every framing by name. side, up and back are metres from the chef's place on the ground; yaw + looks left; fov is the WIDTH of the view in degrees.
// To add one: write it here and call rig.shot('name', seconds). It never touches the controls.
export const SHOTS = {
  run: RUN,
  tower: { ...RUN, up: 2.1, back: 6.2, pitch: 3, yaw: 9 }, // low and looking up, so the whole bell tower stands in the picture
  drop: { ...RUN, up: RUN.up + 0.7, back: RUN.back + 0.8 },
  shrine: { ...RUN, side: -1.5, yaw: -10 },
  end: { ...RUN, up: 2.5, back: 3.9, pitch: -11 },
};
const PARTS = Object.keys(RUN), FAST = 3; // at top speed the view is 3 degrees wider, no more
// ---- side-on, after Clockwork Garden's camera: a table of shots along the stretch, blended smoothly ----
// at = how far through the stretch, yaw in degrees (90 = true side, less = from behind him), pitch, size (his share of the picture height), lift, place (how far across the picture he runs)
const SIDE = [
  [[0, 58, 11, 0.180, 2.3, 0.27], [0.24, 66, 10, 0.170, 2.2, 0.26], [0.46, 86, 7, 0.166, 2.2, 0.23], [0.70, 72, 10, 0.170, 2.3, 0.25], [1, 54, 12, 0.180, 2.3, 0.28]],
  [[0, 76, 8, 0.170, 2.2, 0.24], [0.28, 88, 6, 0.164, 2.2, 0.22], [0.52, 64, 12, 0.172, 2.4, 0.26], [0.78, 80, 7, 0.176, 2.1, 0.24], [1, 60, 11, 0.176, 2.3, 0.27]],
  [[0, 52, 13, 0.176, 2.4, 0.28], [0.30, 74, 7, 0.180, 2.1, 0.25], [0.56, 88, 5, 0.166, 2.2, 0.22], [0.80, 66, 9, 0.172, 2.2, 0.26], [1, 56, 12, 0.178, 2.3, 0.28]],
];
export const SIDE_FOV = 37;
const MOST = 0.21, AHEAD = 1.6, BACK = 0.35; // side view, screen lying down: the most of the picture height he may fill (the test allows 22%), the seconds of path in the picture (the test asks 1.4), and how fast it steps back for those
const CHEF = 1.76;
// wide = a screen lying down, tall = a phone held upright. A narrow picture sees little to its side, so there the camera comes close and low behind his
// shoulder with a taller lens instead of backing out into the wood. big = times his size in SIDE, low = the least it may turn (degrees), see = seconds of path,
// x = how long the camera takes to follow him across the path, deep = how far back a deck it allows for, left = times his place across the picture.
const WIDE = { fov: SIDE_FOV, big: 1.24, low: 46, see: 1.5, x: 0.17, deep: 2.3, left: 0.85 }, TALL = { fov: 64, big: 1, low: 17, see: 1.45, x: 0.03, deep: 4.6, left: 0.9 };
class Follow { // critically damped, the same at any frame rate
  constructor() { this.v = 0; this.d = 0; }
  to(to, time, dt) { const w = 2 / time, e = Math.exp(-w * dt), c = this.v - to, t = (this.d + w * c) * dt; this.d = (this.d - w * t) * e; this.v = to + (c + t) * e; return this.v; }
  set(v) { this.v = v; this.d = 0; }
}
// how far ahead of him the camera looks, for a turn of yaw (radians), distance d and his place across the picture
const lead = (yaw, d, th, m) => m * th * d / (Math.sin(yaw) + m * th * Math.cos(yaw));

export function createCamera(aspect) {
  const camera = new PerspectiveCamera(58.7, aspect, 0.15, 700); camera.rotation.order = 'YXZ';
  const now = { ...RUN }, from = { ...RUN }, view = { k: 0, yaw: 0 }, sh = [0, 0, 0, 0, 0, 0], f = { yaw: new Follow(), pitch: new Follow(), dist: new Follow(), lift: new Follow(), place: new Follow(), y: new Follow(), x: new Follow(), up: new Follow() };
  let name = 'run', t = 1, len = 1, shake = 0, punch = 0, clock = 0, fast = 0, dash = 0, was = 0, table = 0;
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches, mix = (a, b, k) => a + (b - a) * k;
  const upright = wide => MathUtils.clamp(2 * Math.atan(Math.tan(wide * RAD / 2) / Math.max(0.4, camera.aspect)) / RAD, 40, 95), lens = v => { if (Math.abs(camera.fov - v) > 0.004) { camera.fov = v; camera.updateProjectionMatrix(); } };
  let TV = 0, big = 1, low = 0, see = 0, tall = 0; const fit = () => { const k = tall = sat((1.25 - camera.aspect) / 0.5); TV = Math.tan(mix(WIDE.fov, TALL.fov, k) * RAD / 2); big = mix(WIDE.big, TALL.big, k); low = mix(WIDE.low, TALL.low, k) * RAD; see = mix(WIDE.see, TALL.see, k); };
  // Never closer than this allows, worked out in the picture itself with the storey and the deck he is on or about to land on: he fills no more than MOST of its height, and the
  // middle of the path is in it AHEAD seconds before he gets there; from a high storey the path below stays in it too, until it is 0.6 s away (very wide screens).
  const softMax = (a, b) => (a + b + Math.sqrt((a - b) * (a - b) + 0.1)) / 2;
  const room = (d, st, sim, th, m) => {
    const y = f.yaw.v, p = f.pitch.v, c = Math.cos(y), n = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), l = lead(y, 1, th, m), fl = st.floor || 0, dy = f.lift.v + fl * 0.52, dx = sim.tx, near = 1 - c * cp * l, v = Math.max(8, st.speed), a = AHEAD * v, b = 0.6 * v;
    const size = (CHEF * cp / (2 * TV * MOST) + sp * (fl + 0.88 - dy)) / near, path = (n * a - c * dx + th * (-n * cp * dx + sp * (0.6 - dy) - c * cp * a)) / (th * near + n * l);
    const below = (-n * sp * dx - cp * (0.6 - dy) - c * sp * b + TV * (-n * cp * dx + sp * (0.6 - dy) - c * cp * b)) / (TV * near - c * sp * l);
    return mix(softMax(softMax(softMax(d, size), path), below), d, tall);
  };
  const aimSide = (dt, st, sim) => {
    const i = Math.floor(st.s / 24), a = sim.sideOf(i); if (was === 0) table = Math.max(0, a) % SIDE.length;
    const T = SIDE[table], u = a >= 0 ? sat((st.s / 24 - a) / sim.sideLen(a)) : 1; let n = 0; while (n < T.length - 2 && u > T[n + 1][0]) n++; const A = T[n], B = T[n + 1], q = ease((u - A[0]) / (B[0] - A[0])); for (let j = 1; j < 6; j++) sh[j] = mix(A[j], B[j], q); sh[5] *= mix(WIDE.left, TALL.left, tall); sh[3] = mix(sh[3], 0.176, 0.8 * (1 - tall)); // on a wide screen he stays nearly the same size all the way
    const th = TV * camera.aspect, m = 1 - 2 * sh[5], need = see * Math.max(st.speed, sim.speed) + 0.6; let yaw = sh[1] * RAD, d = CHEF / (2 * TV * sh[3] * big) * (Math.sin(yaw) + m * th * Math.cos(yaw)) / Math.sin(yaw); // from him, not from the point it looks at
    // the faster he runs, the more the camera stays behind him, then steps back: the way ahead is always in the picture
    // on a deck he is further back than what stands on the path, and that leaves the picture first. Upright he turns further than the edge of the picture: then the camera must stand beside the path
    const deep = Math.max(mix(WIDE.deep, TALL.deep, tall), -sim.tx), off = w => Math.tan(Math.max(0.01, w - Math.atan(th))), back = w => Math.cos(w) - lead(w, 1, th, m), far = w => (deep + need * off(w)) / Math.max(0.05, Math.sin(w) - back(w) * off(w)); // far = the distance from which he sees enough
    if (far(yaw) > d) { let lo = Math.min(low, yaw), hi = yaw; if (far(lo) > d) { d = far(lo); yaw = lo; } else { for (let j = 0; j < 9; j++) { const h = (lo + hi) / 2; if (far(h) > d) hi = h; else lo = h; } yaw = lo; } }
    if (was === 0) { f.yaw.set(yaw); f.pitch.set(sh[2] * RAD); f.dist.set(d); f.lift.set(sh[4]); f.place.set(sh[5]); f.y.set(0); f.x.set(0); }
    if (st.air) { const e = Math.exp(-14 * dt); f.yaw.d *= e; f.pitch.d *= e; f.yaw.to(f.yaw.v, 1.3, dt); f.pitch.to(f.pitch.v, 1.3, dt); } // held still in the air: a jump slides the picture, never turns it
    else { f.yaw.to(yaw, 1.3, dt); f.pitch.to(sh[2] * RAD, 1.3, dt); }
    d = room(d, st, sim, th, 1 - 2 * f.place.v); f.dist.to(d, d > f.dist.v ? mix(BACK, 1.4, tall) : 1.4, dt); /* back quickly, in slowly */ f.lift.to(sh[4], 1.2, dt); f.place.to(sh[5], 1.4, dt); f.y.to((st.floor || 0) * 0.52 + (st.y - (st.floor || 0)) * 0.2, 0.34, dt); f.x.to(mix(sim.tx, st.x, tall), mix(WIDE.x, TALL.x, tall), dt); // he may be three storeys up: the picture follows the floor he is on, or is about to land on
  };
  const place = st => {
    fit();
    // both views are the same thing: a point to look at, an angle and a distance. The swing blends those, so it goes round him in an arc.
    let p = -now.pitch * RAD, y = now.yaw * RAD, d = UNREAL.boom, v = upright(now.fov + fast * FAST + dash * 3), tx = st.x + now.side - d * Math.sin(y) * Math.cos(p), ty = now.up + f.up.v - d * Math.sin(p), tz = now.back - d * Math.cos(y) * Math.cos(p); const k = view.k;
    if (k > 0) { const th = TV * camera.aspect, m = 1 - 2 * f.place.v; p = mix(p, f.pitch.v, k); y = mix(y, f.yaw.v, k); d = Math.exp(mix(Math.log(d), Math.log(f.dist.v), k)); v = 2 * Math.atan(mix(Math.tan(v * RAD / 2), TV, k)) / RAD; tx = mix(tx, f.x.v, k); ty = mix(ty, f.lift.v + f.y.v, k); tz = mix(tz, -lead(f.yaw.v, f.dist.v, th, m), k); }
    camera.position.set(tx + d * Math.sin(y) * Math.cos(p), ty + d * Math.sin(p), -st.s + tz + d * Math.cos(y) * Math.cos(p)); camera.rotation.set(-p, y, 0); view.yaw = y;
    if (shake > 0) { const q = shake * shake * 0.07; camera.position.x += Math.sin(clock * 71) * q; camera.position.y += Math.sin(clock * 83 + 1) * q; }
    if (punch > 0) v -= 5 * Math.sin(punch * Math.PI) * punch; // in and out within a quarter of a second, then exactly the approved view again
    lens(v); camera.updateMatrixWorld();
  };
  const rig = {
    camera, now, view, f, get name() { return name; },
    shot(to, secs = 0.8) { if (to === name || !SHOTS[to]) return; for (let i = 0; i < PARTS.length; i++) from[PARTS[i]] = now[PARTS[i]]; name = to; t = 0; len = Math.max(0.001, secs); },
    bump(k) { if (!calm) shake = Math.max(shake, k); },
    punch() { if (!calm) punch = 1; },
    snap(st) { punch = 0; name = 'run'; t = len = 1; Object.assign(now, RUN); shake = fast = dash = was = view.k = 0; f.up.set(0); place(st); },
    update(dt, st, sim) {
      clock += dt; shake = Math.max(0, shake - dt * 2.6); punch = Math.max(0, punch - dt * 4); const ev = sim.ev;
      if (st.mode === 'shrine') rig.shot('shrine', 0.9); else if (st.mode === 'grace' || st.mode === 'summary') rig.shot('end', 2.4); else if (sim.b.leap) rig.shot('drop', 0.45); else if (ev.on && !ev.leapt && !(st.fall > 1.75)) rig.shot('tower', 0.9); else rig.shot('run', 0.8);
      if (t < len) { t = Math.min(len, t + dt); const k = ease(t / len), to = SHOTS[name]; for (let i = 0; i < PARTS.length; i++) { const p = PARTS[i]; now[p] = from[p] + (to[p] - from[p]) * k; } }
      fast += (sat((st.speed - 8) / 8) - fast) * (1 - Math.exp(-2.2 * dt)); dash += ((sim.has('dash') ? 1 : 0) - dash) * (1 - Math.exp(-5 * dt));
      { const on = sim.b.on || sim.b.air && sim.goal, to = on && on.back ? sim.floor : 0; if (to || f.up.v) { f.up.to(to, 0.3, dt); if (!to && Math.abs(f.up.v) < 0.002) f.up.set(0); } } // rooftops: the same view, as much higher as the floor he is on
      view.k = ease(sim.turn); if (sim.turn > 0) aimSide(dt, st, sim); was = sim.turn; place(st);
    },
    title(at, st) { // a slow drift low behind him, looking up the corridor
      const a = calm ? 0 : Math.sin(at * 0.16) * 0.5; camera.position.set(-1.9 + a, 1.75 + Math.sin(at * 0.11) * 0.12, -st.s + 4.1); camera.lookAt(3.4, 1.9, -st.s - 6); view.k = view.yaw = 0; lens(upright(74)); camera.updateMatrixWorld();
    },
  };
  return rig;
}
