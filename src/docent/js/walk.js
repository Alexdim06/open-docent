// How a visitor gets from one place in the 3D hall to another. No three.js here, so it can be tested.
// A place is {x, y, z, h, v}: h turns (0 = down the hall, + = right), v tilts, both in radians.
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * k * (k * (6 * k - 15) + 10); };
/** The same angle as `a`, written so that it is less than half a turn from `near`. */
const wind = (a, near) => a - Math.PI * 2 * Math.round((a - near) / (Math.PI * 2));

/** Turn towards the way, walk, turn towards the goal. `now` skips the walk (less motion). */
export function plan(from, to, now = false) {
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz);
  const way = dist > 0.8 ? wind(Math.atan2(dx, -dz), from.h) : null;
  const h = wind(to.h, way ?? from.h);
  return { from: { ...from }, to: { ...to, h }, way, t: 0, time: now ? 1e-6 : Math.min(4.6, 1.2 + dist * 0.42) };
}

/** Where the visitor is at t = 0..1. The view turns by angle: it never passes through the visitor or dips to the floor. */
export function along({ from, to, way }, t) {
  if (t >= 1) return { x: to.x, y: to.y, z: to.z, h: wind(to.h, 0), v: to.v };
  const k = smooth(t), mix = (a, b) => a + (b - a) * k;
  const out = smooth(t / 0.6), back = smooth((t - 0.4) / 0.6);
  const h = way === null ? mix(from.h, to.h) : from.h + (way - from.h) * out + (to.h - way) * back;
  const v = way === null ? mix(from.v, to.v) : from.v * (1 - out) + to.v * back;
  return { x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z), h, v };
}
